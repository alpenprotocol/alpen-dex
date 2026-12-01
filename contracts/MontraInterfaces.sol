// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title IMontraUtilityToken
 * @notice Interface for the utility token deployed through the montra.xyz launchpad
 *         factory on Elysium Layer 2 (HYPE).
 * @dev Because the token is created by the montra.xyz factory (3/3 token tax),
 *      `burn` is optional. DexFeeRouterWrapper falls back to a permanent
 *      transfer to DEAD_ADDRESS when the factory token does not expose `burn()`.
 */
interface IMontraUtilityToken is IERC20 {
    function decimals() external view returns (uint8);
    function burn(uint256 value) external;
}

/**
 * @title IDexRouterSupportingFee
 * @notice Standard DEX router interface (UniswapV2-style) on Elysium L2
 *         that supports fee-on-transfer tokens (SupportingFeeOnTransferTokens).
 * @dev The `WETH()` selector is the standard EVM router call and returns the WHYPE address.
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
}
