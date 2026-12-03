// ============================================================================
// ALPEN — ELYSIUM L2 PROTOCOL CONFIGURATION
// Replace the placeholder addresses and RPC URL below after deploying your
// Montra utility token and DexFeeRouterWrapper contract on Elysium L2.
// ============================================================================

export const TOKEN_ADDRESS = '0x0000000000000000000000000000000000000000';
export const ROUTER_WRAPPER_ADDRESS = '0x0000000000000000000000000000000000000000';
export const RPC_URL = 'https://rpc.elysium.kinetiq.xyz';

export const WHYPE_ADDRESS = '0x0000000000000000000000000000000000000000';
export const USDC_ADDRESS = '0x0000000000000000000000000000000000000000';
export const KNTQ_ADDRESS = '0xe45a355d9e9cAd2aD85F2d03E3eE3102A036acF0';
export const DEAD_ADDRESS = '0x000000000000000000000000000000000000dEaD';

/** Whole tokens. ALPEN launches at this supply. Tiers in the wrapper are token amounts, not a percent of this. */
export const ALPEN_TOTAL_SUPPLY = 1_000_000_000;

// Protocol documentation & ecosystem links (leave whitepaperUrl/howItWorksUrl empty to use built-in deep links)
export const PROTOCOL_LINKS = {
  whitepaperUrl: '',
  howItWorksUrl: '',
  montraLaunchpadUrl: 'https://montramarkets.xyz',
  explorerUrl: 'https://elyscan.live',
};

// Elysium L2 (HYPE native gas) network parameters for MetaMask / Rabby auto-switching
export const ELYSIUM_CHAIN_ID = 99901;
export const ELYSIUM_CHAIN_ID_HEX = `0x${ELYSIUM_CHAIN_ID.toString(16)}`;

export const ELYSIUM_NETWORK = {
  chainId: ELYSIUM_CHAIN_ID_HEX,
  chainName: 'Elysium L2',
  nativeCurrency: {
    name: 'HYPE',
    symbol: 'HYPE',
    decimals: 18,
  },
  rpcUrls: [RPC_URL],
  blockExplorerUrls: ['https://elyscan.live'],
};

export function isConfiguredAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address) && address !== '0x0000000000000000000000000000000000000000';
}

// ============================================================================
// CONTRACT ABIs (Aligned with MontraInterfaces.sol & DexFeeRouterWrapper.sol)
// ============================================================================

export const UTILITY_TOKEN_ABI = [
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function totalSupply() view returns (uint256)',
  'function balanceOf(address account) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function burn(uint256 value) external',
] as const;

export const ERC20_ABI = [
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function balanceOf(address account) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
] as const;

export const DEX_FEE_ROUTER_WRAPPER_ABI = [
  // Immutable & configuration views
  'function BPS_DENOMINATOR() view returns (uint256)',
  'function MAX_FEE_BPS() view returns (uint256)',
  'function DEAD_ADDRESS() view returns (address)',
  'function utilityToken() view returns (address)',
  'function wrappedHype() view returns (address)',
  'function treasury() view returns (address)',
  'function baseFeeBps() view returns (uint256)',
  'function rebateShareBps() view returns (uint256)',
  'function buybackShareBps() view returns (uint256)',
  'function treasuryShareBps() view returns (uint256)',
  'function waiveWrapperFeeOnUtilityToken() view returns (bool)',
  'function routerLocked() view returns (bool)',
  'function utilityTransferTaxBps() view returns (uint256)',
  'function tierBalance(address trader) view returns (uint256)',
  'function tierBalanceBlock(address trader) view returns (uint256)',
  'function checkpointTier() external',
  'function lockRouter() external',

  // Tier & fee preview views
  'function getDiscountTiers() view returns (tuple(uint256 minBalance, uint256 discountBps)[])',
  'function getTraderFeeProfile(address trader) view returns (uint256 tierIndex, uint256 discountBps, uint256 effectiveFeeBps)',
  'function previewFeeBreakdown(address trader, address tokenIn, address tokenOut, uint256 grossAmountIn) view returns (uint256 effectiveFeeBps, uint256 discountBps, uint256 totalFee, uint256 netSwapAmountIn, uint256 rebateAmount, uint256 buybackAmount, uint256 treasuryAmount, bool feeWaivedForTaxedToken)',

  // Rebate & reserve state
  'function claimableRebates(address trader, address token) view returns (uint256)',
  'function totalClaimableRebates(address token) view returns (uint256)',
  'function buybackReserves(address token) view returns (uint256)',

  // Swap execution (supporting Montra 3/3 fee-on-transfer tokens & HYPE native swaps)
  'function swapExactTokensForTokens(uint256 amountIn, uint256 amountOutMin, address[] calldata path, address to, uint256 deadline) external returns (uint256 amountOut)',
  'function swapExactHypeForTokens(uint256 amountOutMin, address[] calldata path, address to, uint256 deadline) external payable returns (uint256 amountOut)',
  'function swapExactTokensForHype(uint256 amountIn, uint256 amountOutMin, address[] calldata path, address to, uint256 deadline) external returns (uint256 amountOut)',

  // Pull-payment rebate claims
  'function claimRebate(address token) external',
  'function claimRebatesBatch(address[] calldata tokens) external',

  // Events
  'event SwapExecutedWithFee(address indexed trader, address indexed tokenIn, address indexed tokenOut, uint256 actualReceivedIn, uint256 swapAmountIn, uint256 amountOut, uint256 effectiveFeeBps, uint256 discountBps, uint256 rebateAmount, uint256 buybackAmount, uint256 treasuryAmount)',
  'event RebateClaimed(address indexed trader, address indexed token, uint256 amount)',
  'event BuybackAndBurnExecuted(address indexed executor, address indexed tokenIn, uint256 tokenInSpent, uint256 utilityBurned, bool usedDeadAddressFallback)',
] as const;

export const PROTOCOL_TIERS = [
  { tierIndex: 0, name: 'Standard Tier', minBalance: 0, discountBps: 0 },
  { tierIndex: 1, name: 'Bronze Holder', minBalance: 10_000, discountBps: 2_000 },
  { tierIndex: 2, name: 'Silver Holder', minBalance: 50_000, discountBps: 4_000 },
  { tierIndex: 3, name: 'Obsidian Tier', minBalance: 250_000, discountBps: 6_000 },
] as const;
