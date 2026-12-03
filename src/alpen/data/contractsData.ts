export interface ContractFile {
  id: 'montra-interfaces' | 'fee-wrapper';
  filename: string;
  path: string;
  compiler: string;
  license: string;
  dependencies: string[];
  summary: string;
  code: string;
  anchors: { label: string; line: number }[];
}

export interface FunctionDoc {
  id: string;
  contract: 'MontraInterfaces' | 'DexFeeRouterWrapper';
  category: 'view' | 'trader' | 'admin';
  name: string;
  signature: string;
  mutability: 'view' | 'nonpayable' | 'payable' | 'onlyOwner / operator';
  purpose: string;
  uiUsage: string;
  params: { name: string; type: string; desc: string }[];
  emittedEvent?: string;
  frontendSnippet: string;
}

export const MONTRA_INTERFACES_SOL = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title IMontraUtilityToken
 * @notice Interface for the utility token deployed through the montra.xyz launchpad
 *         factory on Elysium Layer 2 (HYPE).
 * @dev Because the token is created by the montra.xyz factory (3/3 token tax),
 *      \`burn\` is optional. DexFeeRouterWrapper falls back to a permanent
 *      transfer to DEAD_ADDRESS when the factory token does not expose \`burn()\`.
 */
interface IMontraUtilityToken is IERC20 {
    function decimals() external view returns (uint8);
    function burn(uint256 value) external;
}

/**
 * @title IDexRouterSupportingFee
 * @notice Standard DEX router interface (UniswapV2-style) on Elysium L2
 *         that supports fee-on-transfer tokens (SupportingFeeOnTransferTokens).
 * @dev The \`WETH()\` selector is the standard EVM router call and returns the WHYPE address.
 */
interface IDexRouterSupportingFee {
    function WETH() external view returns (address);

    function swapExactTokensForTokensSupportingFeeOnTransferTokens(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external;

    function swapExactETHForTokensSupportingFeeOnTransferTokens(
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external payable;

    function swapExactTokensForETHSupportingFeeOnTransferTokens(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external;
}

/**
 * @title IWrappedHype
 * @notice Wrapped HYPE (WHYPE) interface, so native HYPE fees share one reserve unit.
 */
interface IWrappedHype is IERC20 {
    function deposit() external payable;
}`;

export const DEX_FEE_ROUTER_WRAPPER_SOL = `// SPDX-License-Identifier: MIT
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
 *      1. Supports fee-on-transfer tokens (\`SupportingFeeOnTransferTokens\`) by measuring the actual balance change.
 *      2. Anti-double-tax option (\`waiveWrapperFeeOnUtilityToken\`): when true, a swap that touches the utility token
 *         pays no wrapper fee (0 bps), so the trader only pays the Montra token's own 3/3 tax.
 *      3. Ordinary pairs (for example HYPE <-> USDC) still pay a tiered service fee (hard cap 1%)
 *         split transparently into the rebate pool (pull payment), buyback-and-burn reserve, and treasury.
 *      4. Buyback and burn falls back to \`DEAD_ADDRESS\` if the Montra factory token does not expose \`burn()\`.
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

    /// @notice Standard EVM dead address, used when the Montra token has no \`burn()\`.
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

    /// @notice When true, a swap that touches \`utilityToken\` (Montra 3/3 tax) skips the wrapper fee.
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
     * @param dexRouter_ Standard DEX router on Elysium L2 (\`WETH()\` returns WHYPE).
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
     * @dev Measures the actual balance change (\`actualReceived\`) and calls
     *      \`SupportingFeeOnTransferTokens\` so a transfer tax never causes a revert.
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
     * @dev The HYPE wrapper fee is wrapped into \`wrappedHype\` (WHYPE) so rebate and buyback accounting stay in one unit.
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
     * @notice Buys \`utilityToken\` with \`buybackReserves[tokenIn]\` and burns it.
     * @dev Uses \`SupportingFeeOnTransferTokens\` so the Montra 3% buy tax is measured.
     *      If the Montra token does not support \`burn()\`, the tokens are sent permanently to \`DEAD_ADDRESS\`.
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
}`;

export const CONTRACT_FILES: ContractFile[] = [
  {
    id: 'montra-interfaces',
    filename: 'MontraInterfaces.sol',
    path: '/contracts/MontraInterfaces.sol',
    compiler: 'Solidity ^0.8.24',
    license: 'MIT',
    dependencies: ['OpenZeppelin IERC20'],
    summary:
      'Standard interfaces for a montra.xyz 3/3 utility token, the Elysium SupportingFeeOnTransferTokens DEX router, and WHYPE.',
    code: MONTRA_INTERFACES_SOL,
    anchors: [
      { label: 'IMontraUtilityToken', line: 15 },
      { label: 'IDexRouterSupportingFee', line: 24 },
      { label: 'IWrappedHype', line: 54 },
    ],
  },
  {
    id: 'fee-wrapper',
    filename: 'DexFeeRouterWrapper.sol',
    path: '/contracts/DexFeeRouterWrapper.sol',
    compiler: 'Solidity ^0.8.24',
    license: 'MIT',
    dependencies: ['OpenZeppelin Ownable', 'ReentrancyGuard', 'SafeERC20'],
    summary:
      'Elysium L2 router wrapper (HYPE/WHYPE) for Montra 3/3 tokens: no double tax, fee-on-transfer support, pull-payment rebates, and buyback-and-burn with a DEAD_ADDRESS fallback.',
    code: DEX_FEE_ROUTER_WRAPPER_SOL,
    anchors: [
      { label: 'Constants & state', line: 27 },
      { label: 'View functions (UI)', line: 168 },
      { label: 'Swap functions (HYPE & ERC20)', line: 241 },
      { label: 'Pull-payment rebate', line: 376 },
      { label: 'Buyback & burn', line: 414 },
      { label: 'Restricted admin', line: 463 },
    ],
  },
];

export const FUNCTION_DOCS: FunctionDoc[] = [
  {
    id: 'getTraderFeeProfile',
    contract: 'DexFeeRouterWrapper',
    category: 'view',
    name: 'getTraderFeeProfile',
    signature:
      'getTraderFeeProfile(address trader) external view returns (uint256 tierIndex, uint256 discountBps, uint256 effectiveFeeBps)',
    mutability: 'view',
    purpose:
      'Reads the trader Montra balance with balanceOf() and returns the discount tier and the effective wrapper fee.',
    uiUsage:
      'Called when a wallet connects, so the swap page can show the active discount tier.',
    params: [{ name: 'trader', type: 'address', desc: 'User wallet address on Elysium L2.' }],
    frontendSnippet: `const [tierIndex, discountBps, effectiveFeeBps] =
  await wrapper.getTraderFeeProfile(userAddress);`,
  },
  {
    id: 'previewFeeBreakdown',
    contract: 'DexFeeRouterWrapper',
    category: 'view',
    name: 'previewFeeBreakdown',
    signature:
      'previewFeeBreakdown(address trader, address tokenIn, address tokenOut, uint256 grossAmountIn) external view returns (uint256 effectiveFeeBps, uint256 discountBps, uint256 totalFee, uint256 netSwapAmountIn, uint256 rebateAmount, uint256 buybackAmount, uint256 treasuryAmount, bool feeWaivedForTaxedToken)',
    mutability: 'view',
    purpose:
      'Quotes the wrapper fee and tells the UI whether the fee is waived (feeWaivedForTaxedToken = true) because the pair includes a Montra 3/3 token.',
    uiUsage:
      'Called before the transaction so the UI can say that a Montra pair pays only the 3/3 token tax, while an ordinary pair (HYPE/USDC) uses the tiered splitter.',
    params: [
      { name: 'trader', type: 'address', desc: 'Trader wallet address.' },
      { name: 'tokenIn', type: 'address', desc: 'Input token address (or WHYPE).' },
      { name: 'tokenOut', type: 'address', desc: 'Output token address (or WHYPE).' },
      { name: 'grossAmountIn', type: 'uint256', desc: 'Gross input amount, before the fee.' },
    ],
    frontendSnippet: `const preview = await wrapper.previewFeeBreakdown(
  userAddress, tokenIn, tokenOut, ethers.parseUnits(inputAmount, decimals)
);`,
  },
  {
    id: 'swapExactTokensForTokens',
    contract: 'DexFeeRouterWrapper',
    category: 'trader',
    name: 'swapExactTokensForTokens',
    signature:
      'swapExactTokensForTokens(uint256 amountIn, uint256 amountOutMin, address[] path, address to, uint256 deadline) external returns (uint256 amountOut)',
    mutability: 'nonpayable',
    purpose:
      'Swaps ERC-20 for ERC-20 using the actual received balance and SupportingFeeOnTransferTokens, so a Montra 3/3 tax does not break the route.',
    uiUsage:
      'Called by the main Swap button after the ERC-20 allowance is approved for DexFeeRouterWrapper.',
    params: [
      { name: 'amountIn', type: 'uint256', desc: 'Input token amount sent by the trader.' },
      { name: 'amountOutMin', type: 'uint256', desc: 'Minimum net output after slippage and the token tax.' },
      { name: 'path', type: 'address[]', desc: 'Token route [tokenIn, ..., tokenOut].' },
      { name: 'to', type: 'address', desc: 'Recipient. Must not be the zero address or the wrapper.' },
      { name: 'deadline', type: 'uint256', desc: 'Unix time after which the transaction expires.' },
    ],
    emittedEvent: 'SwapExecutedWithFee',
    frontendSnippet: `await tokenInContract.approve(wrapperAddress, amountIn);
const tx = await wrapper.swapExactTokensForTokens(
  amountIn, amountOutMin, [tokenIn, tokenOut], userAddress, deadline
);`,
  },
  {
    id: 'swapExactHypeForTokens',
    contract: 'DexFeeRouterWrapper',
    category: 'trader',
    name: 'swapExactHypeForTokens',
    signature:
      'swapExactHypeForTokens(uint256 amountOutMin, address[] path, address to, uint256 deadline) external payable returns (uint256 amountOut)',
    mutability: 'payable',
    purpose:
      'Swaps native HYPE on Elysium L2 for an ERC-20. The HYPE wrapper fee is wrapped into WHYPE for the rebate, buyback, and treasury.',
    uiUsage: 'Called when a trader swaps native HYPE for USDC or the Montra token.',
    params: [
      { name: 'amountOutMin', type: 'uint256', desc: 'Minimum output tokens the trader will accept.' },
      { name: 'path', type: 'address[]', desc: 'Swap route. path[0] must be WHYPE.' },
      { name: 'to', type: 'address', desc: 'Recipient of the swap output.' },
      { name: 'deadline', type: 'uint256', desc: 'Unix time after which the transaction expires.' },
    ],
    emittedEvent: 'SwapExecutedWithFee',
    frontendSnippet: `const tx = await wrapper.swapExactHypeForTokens(
  amountOutMin, [whypeAddress, tokenOut], userAddress, deadline,
  { value: ethers.parseEther(hypeAmount) }
);`,
  },
  {
    id: 'claimRebate',
    contract: 'DexFeeRouterWrapper',
    category: 'trader',
    name: 'claimRebate / claimRebatesBatch',
    signature: 'claimRebate(address token) external / claimRebatesBatch(address[] tokens) external',
    mutability: 'nonpayable',
    purpose:
      'Pull payment that lets a trader withdraw accrued WHYPE or ERC-20 rebates.',
    uiUsage:
      'Called from the rebate panel after reading claimableRebates(userAddress, tokenAddress).',
    params: [
      { name: 'token / tokens', type: 'address | address[]', desc: 'Token to claim, for example WHYPE or USDC.' },
    ],
    emittedEvent: 'RebateClaimed',
    frontendSnippet: `const claimable = await wrapper.claimableRebates(userAddress, whypeAddress);
if (claimable > 0n) {
  await wrapper.claimRebate(whypeAddress);
}`,
  },
  {
    id: 'executeBuybackAndBurn',
    contract: 'DexFeeRouterWrapper',
    category: 'admin',
    name: 'executeBuybackAndBurn',
    signature:
      'executeBuybackAndBurn(address tokenIn, uint256 amountToSpend, uint256 minUtilityOut, address[] path, uint256 deadline) external returns (uint256 burnedAmount)',
    mutability: 'onlyOwner / operator',
    purpose:
      'Swaps WHYPE or USDC reserves into the Montra token via SupportingFeeOnTransferTokens, then calls burn() or sends the tokens to DEAD_ADDRESS.',
    uiUsage:
      'Called by an operator or keeper. minUtilityOut protects the buy from a sandwich.',
    params: [
      { name: 'tokenIn', type: 'address', desc: 'Buyback reserve token, for example WHYPE or USDC.' },
      { name: 'amountToSpend', type: 'uint256', desc: 'Reserve amount to spend. 0 spends the full balance.' },
      { name: 'minUtilityOut', type: 'uint256', desc: 'Minimum Montra tokens required after the 3% buy tax. Zero is rejected.' },
      { name: 'path', type: 'address[]', desc: 'Route from tokenIn to the Montra token.' },
      { name: 'deadline', type: 'uint256', desc: 'Unix time after which the call expires.' },
    ],
    emittedEvent: 'BuybackAndBurnExecuted',
    frontendSnippet: `await wrapper.executeBuybackAndBurn(
  whypeAddress, 0, minUtilityOut, [whypeAddress, montraTokenAddress], deadline
);`,
  },
  {
    id: 'adminSetters',
    contract: 'DexFeeRouterWrapper',
    category: 'admin',
    name: 'setBaseFeeBps / setWaiveWrapperFeeOnUtilityToken',
    signature:
      'setBaseFeeBps(uint256 newBaseFeeBps) / setWaiveWrapperFeeOnUtilityToken(bool waived) / setFeeSplit(...)',
    mutability: 'onlyOwner / operator',
    purpose:
      'Sets the base service fee (hard cap 100 bps = 1%), the Montra double-tax waiver, and the three-way fee split. setRouter only accepts a router whose WETH() is the original WHYPE, and lockRouter freezes that address.',
    uiUsage: 'Used by the admin multisig to update protocol parameters.',
    params: [
      { name: 'newBaseFeeBps', type: 'uint256', desc: 'Base service fee in bps (max 100).' },
      { name: 'waived', type: 'bool', desc: 'True skips the wrapper fee on Montra swaps (no double tax).' },
    ],
    emittedEvent: 'BaseFeeUpdated / WaiveUtilityFeeUpdated / FeeSplitUpdated',
    frontendSnippet: `await wrapper.setWaiveWrapperFeeOnUtilityToken(true);
await wrapper.setBaseFeeBps(30);`,
  },
];
