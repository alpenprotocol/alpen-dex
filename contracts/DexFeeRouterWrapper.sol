// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IMontraUtilityToken, IDexRouterSupportingFee, IWrappedHype} from "./MontraInterfaces.sol";

/**
 * @title DexFeeRouterWrapper
 * @notice Helper in front of a standard DEX router on Elysium Layer 2 (native coin: HYPE).
 * @dev Built for montra.xyz launchpad utility tokens that charge a 3/3 token tax:
 *      1. Supports fee-on-transfer tokens (`SupportingFeeOnTransferTokens`) by measuring the actual balance change.
 *      2. Anti-double-tax option (`waiveWrapperFeeOnUtilityToken`): when true, a swap that touches the utility token
 *         pays no wrapper fee (0 bps), so the trader only pays the Montra token's own 3/3 tax.
 *      3. Ordinary pairs (for example HYPE <-> USDC) still pay a tiered service fee (hard cap 1%)
 *         split transparently into the rebate pool (pull payment), buyback-and-burn reserve, and treasury.
 *      4. Buyback and burn falls back to `DEAD_ADDRESS` if the Montra factory token does not expose `burn()`.
 */
contract DexFeeRouterWrapper is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    // -------------------------------------------------------------------------
    // Constants
    // -------------------------------------------------------------------------

    /// @notice Denominator basis points (10.000 bps = 100%).
    uint256 public constant BPS_DENOMINATOR = 10_000;

    /// @notice Hard cap on the wrapper service fee: 100 bps (1.00%).
    uint256 public constant MAX_FEE_BPS = 100;

    /// @notice Standard EVM dead address, used when the Montra token has no `burn()`.
    address public constant DEAD_ADDRESS = 0x000000000000000000000000000000000000dEaD;

    // -------------------------------------------------------------------------
    // Structs
    // -------------------------------------------------------------------------

    struct DiscountTier {
        uint256 minBalance;
        uint256 discountBps;
    }

    /// @notice Fee numbers for one swap. Kept in memory so the swap functions stay under the stack limit.
    struct FeeSplit {
        uint256 swapAmountIn;
        uint256 effectiveFeeBps;
        uint256 discountBps;
        uint256 rebateAmt;
        uint256 buybackAmt;
        uint256 treasuryAmt;
    }

    // -------------------------------------------------------------------------
    // State Variables
    // -------------------------------------------------------------------------

    IMontraUtilityToken public utilityToken;
    IDexRouterSupportingFee public dexRouter;
    address public immutable wrappedHype;
    address public treasury;

    /// @notice Base wrapper fee for non-tax pairs, in bps (max MAX_FEE_BPS = 100).
    uint256 public baseFeeBps;

    /// @notice Wrapper fee split. The three shares must sum to 10,000 bps.
    uint256 public rebateShareBps;
    uint256 public buybackShareBps;
    uint256 public treasuryShareBps;

    /// @notice When true, a swap that touches `utilityToken` (Montra 3/3 tax) skips the wrapper fee.
    bool public waiveWrapperFeeOnUtilityToken;

    DiscountTier[] private _discountTiers;

    mapping(address => bool) public isBuybackOperator;
    mapping(address => mapping(address => uint256)) public claimableRebates;
    mapping(address => uint256) public totalClaimableRebates;
    mapping(address => uint256) public buybackReserves;

    /// @notice One-way freeze. After this is set, the DEX router cannot be changed.
    bool public routerLocked;

    /// @notice Transfer-tax assumption used only by previewFeeBreakdown, in bps. Swaps measure the real balance delta.
    uint256 public utilityTransferTaxBps;

    /// @notice ALPEN balance checkpointed by the trader. The fee tier ignores the current balance.
    mapping(address => uint256) public tierBalance;
    mapping(address => uint256) public tierBalanceBlock;

    // -------------------------------------------------------------------------
    // Custom Errors
    // -------------------------------------------------------------------------

    error ZeroAddress();
    error InvalidRecipient();
    error InvalidPath();
    error InvalidAmount();
    error FeeExceedsMax(uint256 requested, uint256 maxAllowed);
    error InvalidFeeSplitSum(uint256 total);
    error InvalidTierOrder();
    error InvalidDiscountBps(uint256 discountBps);
    error NothingToClaim();
    error InsufficientBuybackReserve();
    error UnauthorizedOperator();
    error ProtectedProtocolReserve();
    error RouterLocked();
    error RouterWhypeMismatch();
    error MinOutRequired();
    error TreasuryIsSelf();
    error EthTransferFailed();
    error UtilityTokenAlreadySet();
    error UtilityTokenNotSet();

    // -------------------------------------------------------------------------
    // Events
    // -------------------------------------------------------------------------

    event SwapExecutedWithFee(
        address indexed trader,
        address indexed tokenIn,
        address indexed tokenOut,
        uint256 actualReceivedIn,
        uint256 swapAmountIn,
        uint256 amountOut,
        uint256 effectiveFeeBps,
        uint256 discountBps,
        uint256 rebateAmount,
        uint256 buybackAmount,
        uint256 treasuryAmount
    );

    event RebateClaimed(address indexed trader, address indexed token, uint256 amount);

    event BuybackAndBurnExecuted(
        address indexed executor,
        address indexed tokenIn,
        uint256 tokenInSpent,
        uint256 utilityBurned,
        bool usedDeadAddressFallback
    );

    event RouterUpdated(address indexed oldRouter, address indexed newRouter);
    event TreasuryUpdated(address indexed oldTreasury, address indexed newTreasury);
    event BaseFeeUpdated(uint256 oldFeeBps, uint256 newFeeBps);
    event FeeSplitUpdated(uint256 rebateBps, uint256 buybackBps, uint256 treasuryBps);
    event DiscountTiersUpdated(uint256 tierCount);
    event BuybackOperatorUpdated(address indexed operator, bool allowed);
    event WaiveUtilityFeeUpdated(bool waived);
    event RouterLockSet();
    event UtilityTokenSet(address indexed token);
    event UtilityTransferTaxUpdated(uint256 taxBps);
    event TierCheckpointed(address indexed trader, uint256 balance, uint256 blockNumber);

    // -------------------------------------------------------------------------
    // Modifiers
    // -------------------------------------------------------------------------

    modifier onlyBuybackOperator() {
        if (msg.sender != owner() && !isBuybackOperator[msg.sender]) {
            revert UnauthorizedOperator();
        }
        _;
    }

    // -------------------------------------------------------------------------
    // Constructor
    // -------------------------------------------------------------------------

    /**
     * @param initialOwner_ Protocol admin or multisig address.
     * @param montraUtilityToken_ ALPEN token from the montra.xyz factory. Pass the zero address to deploy before launch, then call setUtilityToken once.
     * @param dexRouter_ Standard DEX router on Elysium L2 (`WETH()` returns WHYPE).
     * @param treasury_ Protocol treasury wallet.
     * @param baseFeeBps_ Base wrapper fee in bps (maximum 100 bps = 1%).
     * @param rebateShareBps_ Trader rebate pool share, in bps.
     * @param buybackShareBps_ Buyback-and-burn reserve share, in bps.
     * @param treasuryShareBps_ Protocol treasury share, in bps.
     */
    constructor(
        address initialOwner_,
        address montraUtilityToken_,
        address dexRouter_,
        address treasury_,
        uint256 baseFeeBps_,
        uint256 rebateShareBps_,
        uint256 buybackShareBps_,
        uint256 treasuryShareBps_
    ) Ownable(initialOwner_) {
        if (initialOwner_ == address(0) || dexRouter_ == address(0) || treasury_ == address(0)) {
            revert ZeroAddress();
        }
        if (treasury_ == address(this)) revert TreasuryIsSelf();

        if (baseFeeBps_ > MAX_FEE_BPS) {
            revert FeeExceedsMax(baseFeeBps_, MAX_FEE_BPS);
        }

        uint256 splitSum = rebateShareBps_ + buybackShareBps_ + treasuryShareBps_;
        if (splitSum != BPS_DENOMINATOR) {
            revert InvalidFeeSplitSum(splitSum);
        }

        utilityToken = IMontraUtilityToken(montraUtilityToken_);
        dexRouter = IDexRouterSupportingFee(dexRouter_);
        wrappedHype = IDexRouterSupportingFee(dexRouter_).WETH();
        treasury = treasury_;

        baseFeeBps = baseFeeBps_;
        rebateShareBps = rebateShareBps_;
        buybackShareBps = buybackShareBps_;
        treasuryShareBps = treasuryShareBps_;
        waiveWrapperFeeOnUtilityToken = true;
        utilityTransferTaxBps = 300;

        if (montraUtilityToken_ != address(0)) {
            _assignUtilityToken(montraUtilityToken_);
        }
    }

    receive() external payable {}

    /// @notice Records the ALPEN balance for the fee tier. It applies only from the next block, so a same-transaction borrow cannot buy the discount.
    function checkpointTier() external {
        if (address(utilityToken) == address(0)) revert UtilityTokenNotSet();
        uint256 balance = utilityToken.balanceOf(msg.sender);
        tierBalance[msg.sender] = balance;
        tierBalanceBlock[msg.sender] = block.number;
        emit TierCheckpointed(msg.sender, balance, block.number);
    }

    function _checkpointedBalance(address trader) internal view returns (uint256) {
        uint256 snapBlock = tierBalanceBlock[trader];
        if (snapBlock == 0 || snapBlock >= block.number) return 0;
        return tierBalance[trader];
    }

    // -------------------------------------------------------------------------
    // View Functions (For the frontend)
    // -------------------------------------------------------------------------

    function getDiscountTiers() external view returns (DiscountTier[] memory) {
        return _discountTiers;
    }

    /**
     * @notice Reads the trader's Montra balance and returns the discount tier and effective wrapper fee.
     */
    function getTraderFeeProfile(address trader)
        public
        view
        returns (
            uint256 tierIndex,
            uint256 discountBps,
            uint256 effectiveFeeBps
        )
    {
        uint256 balance = _checkpointedBalance(trader);
        uint256 length = _discountTiers.length;

        for (uint256 i = 0; i < length; ++i) {
            if (balance >= _discountTiers[i].minBalance) {
                tierIndex = i + 1;
                discountBps = _discountTiers[i].discountBps;
            } else {
                break;
            }
        }

        effectiveFeeBps = (baseFeeBps * (BPS_DENOMINATOR - discountBps)) / BPS_DENOMINATOR;
    }

    /**
     * @notice Previews the wrapper fee before the frontend submits the transaction.
     * @param trader Trader address.
     * @param tokenIn Input token address.
     * @param tokenOut Output token address.
     * @param grossAmountIn Gross input amount, before the fee.
     */
    function previewFeeBreakdown(
        address trader,
        address tokenIn,
        address tokenOut,
        uint256 grossAmountIn
    )
        external
        view
        returns (
            uint256 effectiveFeeBps,
            uint256 discountBps,
            uint256 totalFee,
            uint256 netSwapAmountIn,
            uint256 rebateAmount,
            uint256 buybackAmount,
            uint256 treasuryAmount,
            bool feeWaivedForTaxedToken
        )
    {
        (, discountBps, effectiveFeeBps) = getTraderFeeProfile(trader);
        feeWaivedForTaxedToken =
            waiveWrapperFeeOnUtilityToken &&
            (tokenIn == address(utilityToken) || tokenOut == address(utilityToken));

        if (feeWaivedForTaxedToken) {
            effectiveFeeBps = 0;
        }

        uint256 amountForFee = grossAmountIn;
        if (tokenIn == address(utilityToken) && utilityTransferTaxBps > 0) {
            amountForFee = grossAmountIn - (grossAmountIn * utilityTransferTaxBps) / BPS_DENOMINATOR;
        }

        totalFee = (amountForFee * effectiveFeeBps) / BPS_DENOMINATOR;
        netSwapAmountIn = amountForFee - totalFee;

        if (totalFee > 0) {
            rebateAmount = (totalFee * rebateShareBps) / BPS_DENOMINATOR;
            buybackAmount = (totalFee * buybackShareBps) / BPS_DENOMINATOR;
            treasuryAmount = totalFee - rebateAmount - buybackAmount;
        }
    }

    // -------------------------------------------------------------------------
    // Trader Swap Functions (Supporting Fee-on-Transfer / Token Tax 3/3)
    // -------------------------------------------------------------------------

    /**
     * @notice Swaps ERC-20 for ERC-20 on Elysium L2 (compatible with the Montra 3/3 token tax).
     * @dev Measures the actual balance change (`actualReceived`) and calls
     *      `SupportingFeeOnTransferTokens` so a transfer tax never causes a revert.
     */
    function swapExactTokensForTokens(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external nonReentrant returns (uint256 amountOut) {
        if (amountIn == 0) revert InvalidAmount();
        if (path.length < 2) revert InvalidPath();
        if (to == address(0) || to == address(this)) revert InvalidRecipient();

        address tokenIn = path[0];
        address tokenOut = path[path.length - 1];
        uint256 actualReceived = _collectToken(tokenIn, amountIn);
        FeeSplit memory split = _processAndSplitFee(
            msg.sender,
            tokenIn,
            actualReceived,
            tokenIn == address(utilityToken) || tokenOut == address(utilityToken)
        );

        amountOut = _swapTokensOut(tokenIn, split.swapAmountIn, amountOutMin, path, to, deadline);
        _emitSwap(tokenIn, tokenOut, actualReceived, amountOut, split);
    }

    /**
     * @notice Swaps native Elysium L2 HYPE for an ERC-20, including a Montra 3/3 token.
     * @dev The HYPE wrapper fee is wrapped into `wrappedHype` (WHYPE) so rebate and buyback accounting stay in one unit.
     */
    function swapExactHypeForTokens(
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external payable nonReentrant returns (uint256 amountOut) {
        if (msg.value == 0) revert InvalidAmount();
        if (path.length < 2 || path[0] != wrappedHype) revert InvalidPath();
        if (to == address(0) || to == address(this)) revert InvalidRecipient();

        address tokenOut = path[path.length - 1];
        FeeSplit memory split = _splitNativeFee(msg.sender, tokenOut, msg.value);
        amountOut = _swapHypeOut(split.swapAmountIn, amountOutMin, path, to, deadline);
        _emitSwap(wrappedHype, tokenOut, msg.value, amountOut, split);
    }

    /**
     * @notice Swaps an ERC-20, including a Montra 3/3 token, for native HYPE on Elysium L2.
     */
    function swapExactTokensForHype(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external nonReentrant returns (uint256 amountOut) {
        if (amountIn == 0) revert InvalidAmount();
        if (path.length < 2 || path[path.length - 1] != wrappedHype) revert InvalidPath();
        if (to == address(0) || to == address(this)) revert InvalidRecipient();

        address tokenIn = path[0];
        uint256 actualReceived = _collectToken(tokenIn, amountIn);
        FeeSplit memory split = _processAndSplitFee(
            msg.sender,
            tokenIn,
            actualReceived,
            tokenIn == address(utilityToken)
        );

        amountOut = _swapToHype(tokenIn, split.swapAmountIn, amountOutMin, path, to, deadline);
        _emitSwap(tokenIn, wrappedHype, actualReceived, amountOut, split);
    }

    // -------------------------------------------------------------------------
    // Pull-Payment Rebate Claim (Trader)
    // -------------------------------------------------------------------------

    function claimRebate(address token) external nonReentrant {
        uint256 amount = claimableRebates[msg.sender][token];
        if (amount == 0) revert NothingToClaim();

        claimableRebates[msg.sender][token] = 0;
        totalClaimableRebates[token] -= amount;

        IERC20(token).safeTransfer(msg.sender, amount);
        emit RebateClaimed(msg.sender, token, amount);
    }

    function claimRebatesBatch(address[] calldata tokens) external nonReentrant {
        uint256 len = tokens.length;
        bool claimedAny = false;

        for (uint256 i = 0; i < len; ++i) {
            address token = tokens[i];
            uint256 amount = claimableRebates[msg.sender][token];
            if (amount > 0) {
                claimedAny = true;
                claimableRebates[msg.sender][token] = 0;
                totalClaimableRebates[token] -= amount;

                IERC20(token).safeTransfer(msg.sender, amount);
                emit RebateClaimed(msg.sender, token, amount);
            }
        }

        if (!claimedAny) revert NothingToClaim();
    }

    // -------------------------------------------------------------------------
    // Buyback & Burn Execution (DEAD_ADDRESS fallback)
    // -------------------------------------------------------------------------

    /**
     * @notice Buys `utilityToken` with `buybackReserves[tokenIn]` and burns it.
     * @dev Uses `SupportingFeeOnTransferTokens` so the Montra 3% buy tax is measured.
     *      If the Montra token does not support `burn()`, the tokens are sent permanently to `DEAD_ADDRESS`.
     */
    function executeBuybackAndBurn(
        address tokenIn,
        uint256 amountToSpend,
        uint256 minUtilityOut,
        address[] calldata path,
        uint256 deadline
    ) external nonReentrant onlyBuybackOperator returns (uint256 burnedAmount) {
        if (address(utilityToken) == address(0)) revert UtilityTokenNotSet();
        uint256 available = buybackReserves[tokenIn];
        if (available == 0) revert InsufficientBuybackReserve();

        uint256 spendAmount = amountToSpend == 0 ? available : amountToSpend;
        if (spendAmount > available) revert InsufficientBuybackReserve();

        buybackReserves[tokenIn] = available - spendAmount;

        if (tokenIn == address(utilityToken)) {
            burnedAmount = spendAmount;
        } else {
            if (minUtilityOut == 0) revert MinOutRequired();
            if (path.length < 2 || path[0] != tokenIn || path[path.length - 1] != address(utilityToken)) {
                revert InvalidPath();
            }

            uint256 utilityBefore = utilityToken.balanceOf(address(this));
            IERC20(tokenIn).forceApprove(address(dexRouter), spendAmount);
            dexRouter.swapExactTokensForTokensSupportingFeeOnTransferTokens(
                spendAmount,
                minUtilityOut,
                path,
                address(this),
                deadline
            );
            IERC20(tokenIn).forceApprove(address(dexRouter), 0);
            burnedAmount = utilityToken.balanceOf(address(this)) - utilityBefore;
        }

        bool usedDeadFallback = false;
        if (burnedAmount > 0) {
            usedDeadFallback = _burnOrSendToDead(burnedAmount);
        }

        emit BuybackAndBurnExecuted(msg.sender, tokenIn, spendAmount, burnedAmount, usedDeadFallback);
    }

    // -------------------------------------------------------------------------
    // Restricted Admin Functions
    // -------------------------------------------------------------------------

    function setBaseFeeBps(uint256 newBaseFeeBps) external onlyOwner {
        if (newBaseFeeBps > MAX_FEE_BPS) {
            revert FeeExceedsMax(newBaseFeeBps, MAX_FEE_BPS);
        }
        uint256 oldFee = baseFeeBps;
        baseFeeBps = newBaseFeeBps;
        emit BaseFeeUpdated(oldFee, newBaseFeeBps);
    }

    function setFeeSplit(
        uint256 newRebateShareBps,
        uint256 newBuybackShareBps,
        uint256 newTreasuryShareBps
    ) external onlyOwner {
        uint256 sum = newRebateShareBps + newBuybackShareBps + newTreasuryShareBps;
        if (sum != BPS_DENOMINATOR) {
            revert InvalidFeeSplitSum(sum);
        }

        rebateShareBps = newRebateShareBps;
        buybackShareBps = newBuybackShareBps;
        treasuryShareBps = newTreasuryShareBps;
        emit FeeSplitUpdated(newRebateShareBps, newBuybackShareBps, newTreasuryShareBps);
    }

    function setWaiveWrapperFeeOnUtilityToken(bool waived) external onlyOwner {
        waiveWrapperFeeOnUtilityToken = waived;
        emit WaiveUtilityFeeUpdated(waived);
    }

    function setRouter(address newRouter) external onlyOwner {
        if (routerLocked) revert RouterLocked();
        if (newRouter == address(0)) revert ZeroAddress();
        if (IDexRouterSupportingFee(newRouter).WETH() != wrappedHype) revert RouterWhypeMismatch();
        address oldRouter = address(dexRouter);
        dexRouter = IDexRouterSupportingFee(newRouter);
        emit RouterUpdated(oldRouter, newRouter);
    }

    function lockRouter() external onlyOwner {
        routerLocked = true;
        emit RouterLockSet();
    }

    function setUtilityTransferTaxBps(uint256 taxBps) external onlyOwner {
        if (taxBps > 1_000) revert FeeExceedsMax(taxBps, 1_000);
        utilityTransferTaxBps = taxBps;
        emit UtilityTransferTaxUpdated(taxBps);
    }

    /// @notice Sets the ALPEN token once, after launch. Also writes the default holding tiers from the token decimals.
    function setUtilityToken(address token) external onlyOwner {
        if (address(utilityToken) != address(0)) revert UtilityTokenAlreadySet();
        _assignUtilityToken(token);
    }

    function setTreasury(address newTreasury) external onlyOwner {
        if (newTreasury == address(0)) revert ZeroAddress();
        if (newTreasury == address(this)) revert TreasuryIsSelf();
        address oldTreasury = treasury;
        treasury = newTreasury;
        emit TreasuryUpdated(oldTreasury, newTreasury);
    }

    function setDiscountTiers(DiscountTier[] calldata newTiers) external onlyOwner {
        delete _discountTiers;
        uint256 prevBalance = 0;

        for (uint256 i = 0; i < newTiers.length; ++i) {
            if (newTiers[i].minBalance == 0 || newTiers[i].minBalance <= prevBalance) {
                revert InvalidTierOrder();
            }
            if (newTiers[i].discountBps > BPS_DENOMINATOR) {
                revert InvalidDiscountBps(newTiers[i].discountBps);
            }
            prevBalance = newTiers[i].minBalance;
            _discountTiers.push(newTiers[i]);
        }

        emit DiscountTiersUpdated(newTiers.length);
    }

    function setBuybackOperator(address operator, bool allowed) external onlyOwner {
        if (operator == address(0)) revert ZeroAddress();
        isBuybackOperator[operator] = allowed;
        emit BuybackOperatorUpdated(operator, allowed);
    }

    function recoverStrayTokens(address token, address to, uint256 amount) external onlyOwner nonReentrant {
        if (to == address(0)) revert ZeroAddress();
        uint256 protectedBalance = totalClaimableRebates[token] + buybackReserves[token];
        uint256 currentBalance = IERC20(token).balanceOf(address(this));

        if (currentBalance <= protectedBalance || amount > currentBalance - protectedBalance) {
            revert ProtectedProtocolReserve();
        }

        IERC20(token).safeTransfer(to, amount);
    }

    // -------------------------------------------------------------------------
    // Internal Helpers
    // -------------------------------------------------------------------------

    function _assignUtilityToken(address token) internal {
        if (token == address(0)) revert ZeroAddress();
        utilityToken = IMontraUtilityToken(token);
        if (_discountTiers.length == 0) {
            uint256 unit = 10 ** uint256(IERC20Metadata(token).decimals());
            _discountTiers.push(DiscountTier({minBalance: 10_000 * unit, discountBps: 2_000}));
            _discountTiers.push(DiscountTier({minBalance: 50_000 * unit, discountBps: 4_000}));
            _discountTiers.push(DiscountTier({minBalance: 250_000 * unit, discountBps: 6_000}));
        }
        emit UtilityTokenSet(token);
    }

    function _collectToken(address tokenIn, uint256 amountIn) internal returns (uint256 actualReceived) {
        uint256 inBefore = IERC20(tokenIn).balanceOf(address(this));
        IERC20(tokenIn).safeTransferFrom(msg.sender, address(this), amountIn);
        actualReceived = IERC20(tokenIn).balanceOf(address(this)) - inBefore;
        if (actualReceived == 0) revert InvalidAmount();
    }

    function _swapTokensOut(
        address tokenIn,
        uint256 swapAmountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) internal returns (uint256 amountOut) {
        address tokenOut = path[path.length - 1];
        uint256 outBefore = IERC20(tokenOut).balanceOf(to);
        IERC20(tokenIn).forceApprove(address(dexRouter), swapAmountIn);
        dexRouter.swapExactTokensForTokensSupportingFeeOnTransferTokens(
            swapAmountIn,
            amountOutMin,
            path,
            to,
            deadline
        );
        IERC20(tokenIn).forceApprove(address(dexRouter), 0);
        amountOut = IERC20(tokenOut).balanceOf(to) - outBefore;
    }

    function _swapHypeOut(
        uint256 swapValue,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) internal returns (uint256 amountOut) {
        address tokenOut = path[path.length - 1];
        uint256 outBefore = IERC20(tokenOut).balanceOf(to);
        dexRouter.swapExactETHForTokensSupportingFeeOnTransferTokens{value: swapValue}(
            amountOutMin,
            path,
            to,
            deadline
        );
        amountOut = IERC20(tokenOut).balanceOf(to) - outBefore;
    }

    function _swapToHype(
        address tokenIn,
        uint256 swapAmountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) internal returns (uint256 amountOut) {
        uint256 hypeBefore = address(this).balance;
        IERC20(tokenIn).forceApprove(address(dexRouter), swapAmountIn);
        dexRouter.swapExactTokensForETHSupportingFeeOnTransferTokens(
            swapAmountIn,
            amountOutMin,
            path,
            address(this),
            deadline
        );
        IERC20(tokenIn).forceApprove(address(dexRouter), 0);
        amountOut = address(this).balance - hypeBefore;
        (bool sent,) = to.call{value: amountOut}("");
        if (!sent) revert EthTransferFailed();
    }

    function _splitNativeFee(address trader, address tokenOut, uint256 valueIn)
        internal
        returns (FeeSplit memory split)
    {
        (, split.discountBps, split.effectiveFeeBps) = getTraderFeeProfile(trader);
        if (waiveWrapperFeeOnUtilityToken && tokenOut == address(utilityToken)) {
            split.effectiveFeeBps = 0;
        }

        uint256 totalFee = (valueIn * split.effectiveFeeBps) / BPS_DENOMINATOR;
        split.swapAmountIn = valueIn - totalFee;
        if (totalFee > 0) {
            IWrappedHype(wrappedHype).deposit{value: totalFee}();
            (split.rebateAmt, split.buybackAmt, split.treasuryAmt) =
                _allocateSplitAmounts(trader, wrappedHype, totalFee);
        }
    }

    function _emitSwap(
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 amountOut,
        FeeSplit memory split
    ) internal {
        emit SwapExecutedWithFee(
            msg.sender,
            tokenIn,
            tokenOut,
            amountIn,
            split.swapAmountIn,
            amountOut,
            split.effectiveFeeBps,
            split.discountBps,
            split.rebateAmt,
            split.buybackAmt,
            split.treasuryAmt
        );
    }

    function _processAndSplitFee(
        address trader,
        address tokenIn,
        uint256 actualReceivedIn,
        bool isUtilitySwap
    ) internal returns (FeeSplit memory split) {
        (, split.discountBps, split.effectiveFeeBps) = getTraderFeeProfile(trader);

        if (waiveWrapperFeeOnUtilityToken && isUtilitySwap) {
            split.effectiveFeeBps = 0;
        }

        uint256 totalFee = (actualReceivedIn * split.effectiveFeeBps) / BPS_DENOMINATOR;
        split.swapAmountIn = actualReceivedIn - totalFee;

        if (totalFee > 0) {
            (split.rebateAmt, split.buybackAmt, split.treasuryAmt) =
                _allocateSplitAmounts(trader, tokenIn, totalFee);
        }
    }

    function _allocateSplitAmounts(
        address trader,
        address tokenIn,
        uint256 totalFee
    )
        internal
        returns (
            uint256 rebateAmt,
            uint256 buybackAmt,
            uint256 treasuryAmt
        )
    {
        rebateAmt = (totalFee * rebateShareBps) / BPS_DENOMINATOR;
        buybackAmt = (totalFee * buybackShareBps) / BPS_DENOMINATOR;
        treasuryAmt = totalFee - rebateAmt - buybackAmt;

        if (rebateAmt > 0) {
            claimableRebates[trader][tokenIn] += rebateAmt;
            totalClaimableRebates[tokenIn] += rebateAmt;
        }

        if (buybackAmt > 0) {
            buybackReserves[tokenIn] += buybackAmt;
        }

        if (treasuryAmt > 0) {
            IERC20(tokenIn).safeTransfer(treasury, treasuryAmt);
        }
    }

    function _burnOrSendToDead(uint256 amount) internal returns (bool usedDeadFallback) {
        uint256 beforeBal = IERC20(address(utilityToken)).balanceOf(address(this));
        try utilityToken.burn(amount) {} catch {}
        uint256 afterBal = IERC20(address(utilityToken)).balanceOf(address(this));
        uint256 burned = beforeBal > afterBal ? beforeBal - afterBal : 0;
        if (burned >= amount) return false;

        uint256 leftover = amount - burned;
        if (leftover > afterBal) leftover = afterBal;
        if (leftover == 0) return burned == 0;
        IERC20(address(utilityToken)).safeTransfer(DEAD_ADDRESS, leftover);
        return true;
    }
}
