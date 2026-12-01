import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowDownUp, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import { PROTOCOL_TIERS } from '../config/protocolConfig';
import type { SwapPairId } from '../hooks/useRabbyProtocol';

interface SwapConsoleProps {
  isLiveMode: boolean;
  account: string | null;
  isCorrectNetwork: boolean;
  utilityBalance: number;
  setUtilityBalance: (val: number) => void;
  hypeBalance: number;
  usdcBalance: number;
  kntqBalance: number;
  traderTier: {
    tierIndex: number;
    name: string;
    minBalance: number;
    discountBps: number;
    effectiveFeeBps: number;
  };
  baseFeeBps: number;
  rebateShareBps: number;
  buybackShareBps: number;
  treasuryShareBps: number;
  waiveOnUtilityToken: boolean;
  setWaiveOnUtilityToken: (val: boolean) => void;
  computeSwapQuote: (
    pair: SwapPairId,
    amountIn: number
  ) => {
    safeAmount: number;
    isUtilityPair: boolean;
    feeWaived: boolean;
    transferTaxIn: number;
    actualReceived: number;
    effectiveFeeBps: number;
    totalWrapperFee: number;
    netSwapAmountIn: number;
    rebateAmount: number;
    buybackAmount: number;
    treasuryAmount: number;
    estimatedOut: number;
    quoted: boolean;
    priceNote: string | null;
  };
  executeSwap: (pair: SwapPairId, amountIn: number, slippagePct: number) => Promise<void>;
  switchToElysium: () => Promise<void>;
  onOpenTierBenefits: () => void;
  isExecuting: boolean;
  txStatus: string | null;
  txError: string | null;
}

const PAIRS: { id: SwapPairId; label: string; inSymbol: string; outSymbol: string }[] = [
  { id: 'HYPE_USDC', label: 'HYPE → USDC', inSymbol: 'HYPE', outSymbol: 'USDC' },
  { id: 'USDC_HYPE', label: 'USDC → HYPE', inSymbol: 'USDC', outSymbol: 'HYPE' },
  { id: 'HYPE_KNTQ', label: 'HYPE → KNTQ', inSymbol: 'HYPE', outSymbol: 'KNTQ' },
  { id: 'KNTQ_HYPE', label: 'KNTQ → HYPE', inSymbol: 'KNTQ', outSymbol: 'HYPE' },
  { id: 'HYPE_ALPEN', label: 'HYPE → ALPEN (3/3)', inSymbol: 'HYPE', outSymbol: 'ALPEN' },
  { id: 'ALPEN_HYPE', label: 'ALPEN (3/3) → HYPE', inSymbol: 'ALPEN', outSymbol: 'HYPE' },
];

export function SwapConsole({
  isLiveMode,
  account,
  isCorrectNetwork,
  utilityBalance,
  setUtilityBalance,
  hypeBalance,
  usdcBalance,
  kntqBalance,
  traderTier,
  baseFeeBps,
  rebateShareBps,
  buybackShareBps,
  treasuryShareBps,
  waiveOnUtilityToken,
  setWaiveOnUtilityToken,
  computeSwapQuote,
  executeSwap,
  switchToElysium,
  onOpenTierBenefits,
  isExecuting,
  txStatus,
  txError,
}: SwapConsoleProps) {
  const [pairId, setPairId] = useState<SwapPairId>('HYPE_USDC');
  const [amountInput, setAmountInput] = useState<string>('25');
  const [slippagePct, setSlippagePct] = useState<number>(0.5);

  const activePair = PAIRS.find((p) => p.id === pairId) ?? PAIRS[0];
  const numericAmount = Math.max(0, Number(amountInput) || 0);
  const quote = computeSwapQuote(pairId, numericAmount);

  const availableInBalance =
    activePair.inSymbol === 'HYPE'
      ? hypeBalance
      : activePair.inSymbol === 'USDC'
        ? usdcBalance
        : activePair.inSymbol === 'KNTQ'
          ? kntqBalance
          : utilityBalance;

  const handleSelectPair = (nextPair: SwapPairId) => {
    setPairId(nextPair);
    if (nextPair === 'HYPE_ALPEN' || nextPair === 'ALPEN_HYPE') {
      setSlippagePct(3.5);
    } else if (slippagePct === 3.5) {
      setSlippagePct(0.5);
    }
  };

  const handleFlipPair = () => {
    if (pairId === 'HYPE_USDC') handleSelectPair('USDC_HYPE');
    else if (pairId === 'USDC_HYPE') handleSelectPair('HYPE_USDC');
    else if (pairId === 'HYPE_KNTQ') handleSelectPair('KNTQ_HYPE');
    else if (pairId === 'KNTQ_HYPE') handleSelectPair('HYPE_KNTQ');
    else if (pairId === 'HYPE_ALPEN') handleSelectPair('ALPEN_HYPE');
    else handleSelectPair('HYPE_ALPEN');
  };

  const handleMax = () => {
    const safeMax = activePair.inSymbol === 'HYPE' ? Math.max(0, availableInBalance - 0.05) : availableInBalance;
    setAmountInput(safeMax > 0 ? Number(safeMax.toFixed(4)).toString() : '0');
  };

  return (
    <section id="swap" className="space-y-6 pt-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-50">
            Interactive Swap &amp; Tier Rebate Simulator
          </h2>
          <p className="text-sm text-zinc-400">
            Reads live ALPEN token holdings via <span className="font-mono text-zinc-300">balanceOf()</span>, calculates
            active fee tier, and executes swaps through <span className="font-mono text-zinc-300">DexFeeRouterWrapper</span>.
          </p>
        </div>

        <div className="text-xs font-mono text-zinc-400">
          Execution Mode:{' '}
          <span className={isLiveMode ? 'text-emerald-400' : 'text-zinc-200'}>
            {isLiveMode ? 'On-Chain (Elysium L2)' : 'Interactive Simulation'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Swap & Fee Breakdown Panel */}
        <div className="lg:col-span-7 border border-zinc-800 rounded-xl bg-[#0C0F14]/78 backdrop-blur-md divide-y divide-zinc-800">
          {/* Pair Selector */}
          <div className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-zinc-900 border border-zinc-800 rounded-lg">
                {PAIRS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPair(p.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      pairId === p.id ? 'bg-zinc-800 text-zinc-50' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center gap-1 p-1 bg-zinc-900 border border-zinc-800 rounded-lg">
                {[0.5, 1.0, 3.5].map((slip) => (
                  <button
                    key={slip}
                    type="button"
                    onClick={() => setSlippagePct(slip)}
                    className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      slippagePct === slip ? 'bg-zinc-800 text-emerald-400' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {slip}%
                  </button>
                ))}
              </div>
            </div>

            {/* Input Box */}
            <div className="border border-zinc-800 rounded-lg bg-[#11151C] p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Pay ({activePair.inSymbol})</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono tabular-nums">
                    Balance: {availableInBalance.toLocaleString('en-US', { maximumFractionDigits: 4 })}{' '}
                    {activePair.inSymbol}
                  </span>
                  <button
                    type="button"
                    onClick={handleMax}
                    className="text-emerald-400 hover:text-emerald-300 font-mono font-medium cursor-pointer"
                  >
                    MAX
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-4">
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  aria-label="Swap input amount"
                  className="w-full bg-transparent text-2xl font-semibold font-mono tabular-nums text-zinc-50 focus:outline-none"
                  placeholder="0.00"
                />
                <span className="text-sm font-semibold font-mono text-zinc-200 shrink-0">{activePair.inSymbol}</span>
              </div>
            </div>

            <div className="flex justify-center -my-2 relative z-10">
              <button
                type="button"
                onClick={handleFlipPair}
                aria-label="Invert swap pair"
                className="p-2 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-300 hover:text-emerald-400 hover:border-zinc-600 transition-colors cursor-pointer"
              >
                <ArrowDownUp className="w-4 h-4" />
              </button>
            </div>

            {/* Output Box */}
            <div className="border border-zinc-800 rounded-lg bg-[#11151C] p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Receive Estimated ({activePair.outSymbol})</span>
                <span className="font-mono tabular-nums">
                  {quote.quoted
                    ? `Min out (${slippagePct}% slip): ${(quote.estimatedOut * (1 - slippagePct / 100)).toLocaleString('en-US', {
                        maximumFractionDigits: 4,
                      })}`
                    : (quote.priceNote ?? 'Live price unavailable')}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <div className="text-2xl font-semibold font-mono tabular-nums text-zinc-100">
                  {quote.quoted
                    ? quote.estimatedOut.toLocaleString('en-US', { maximumFractionDigits: 4 })
                    : '—'}
                </div>
                <span className="text-sm font-semibold font-mono text-zinc-200 shrink-0">{activePair.outSymbol}</span>
              </div>
            </div>
          </div>

          {/* Real-time previewFeeBreakdown telemetry */}
          <div className="p-5 space-y-3 text-xs">
            {quote.transferTaxIn > 0 && (
              <div className="flex items-center justify-between text-amber-300">
                <span>Montra 3/3 Transfer Tax (on tokenIn)</span>
                <span className="font-mono tabular-nums">
                  -{quote.transferTaxIn.toLocaleString('en-US', { maximumFractionDigits: 4 })} ALPEN
                </span>
              </div>
            )}

            <div className="flex items-center justify-between text-zinc-400">
              <span>Wrapper Service Fee ({traderTier.name})</span>
              <span className="font-mono tabular-nums text-zinc-100">
                {quote.feeWaived
                  ? '0.00% (Waived · Anti-Double-Tax)'
                  : `${(quote.effectiveFeeBps / 100).toFixed(2)}% (${quote.totalWrapperFee.toLocaleString('en-US', {
                      maximumFractionDigits: 4,
                    })} ${activePair.inSymbol === 'HYPE' ? 'WHYPE' : activePair.inSymbol})`}
              </span>
            </div>

            <div className="flex items-center justify-between text-zinc-400">
              <span>Net Routed to Elysium DEX</span>
              <span className="font-mono tabular-nums text-zinc-100 font-medium">
                {quote.netSwapAmountIn.toLocaleString('en-US', { maximumFractionDigits: 4 })} {activePair.inSymbol}
              </span>
            </div>

            <div className="pt-2 border-t border-zinc-800/80 grid grid-cols-3 gap-3">
              <div>
                <div className="text-zinc-500">User Rebate ({rebateShareBps / 100}%)</div>
                <div className="font-mono tabular-nums text-emerald-400 font-medium">
                  +{quote.rebateAmount.toLocaleString('en-US', { maximumFractionDigits: 4 })}
                </div>
              </div>
              <div>
                <div className="text-zinc-500">Buyback &amp; Burn ({buybackShareBps / 100}%)</div>
                <div className="font-mono tabular-nums text-cyan-400 font-medium">
                  +{quote.buybackAmount.toLocaleString('en-US', { maximumFractionDigits: 4 })}
                </div>
              </div>
              <div>
                <div className="text-zinc-500">Treasury ({treasuryShareBps / 100}%)</div>
                <div className="font-mono tabular-nums text-zinc-300 font-medium">
                  +{quote.treasuryAmount.toLocaleString('en-US', { maximumFractionDigits: 4 })}
                </div>
              </div>
            </div>
          </div>

          {/* Action Footer */}
          <div className="p-5 space-y-3">
            {account && !isCorrectNetwork ? (
              <button
                type="button"
                onClick={switchToElysium}
                className="w-full py-3 px-4 text-sm font-semibold text-zinc-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors cursor-pointer"
              >
                Switch Network to Elysium L2 (HYPE)
              </button>
            ) : (
              <motion.button
                type="button"
                whileTap={{ scale: 0.99 }}
                disabled={isExecuting || numericAmount <= 0 || !quote.quoted}
                onClick={() => executeSwap(pairId, numericAmount, slippagePct)}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold text-zinc-950 bg-emerald-400 hover:bg-emerald-300 disabled:bg-zinc-800 disabled:text-zinc-500 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
              >
                {isExecuting && <RefreshCw className="w-4 h-4 animate-spin" />}
                <span>
                  {isExecuting
                    ? 'Executing Transaction...'
                    : !quote.quoted
                      ? 'Waiting for a live price'
                      : isLiveMode
                        ? `Execute ${activePair.label} via DexFeeRouterWrapper`
                        : `Simulate ${activePair.label} via DexFeeRouterWrapper`}
                </span>
              </motion.button>
            )}

            {txStatus && (
              <div className="flex items-center gap-2 text-xs text-emerald-400 font-mono">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{txStatus}</span>
              </div>
            )}
            {txError && (
              <div className="flex items-center gap-2 text-xs text-rose-400 font-mono">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{txError}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Real-Time Utility Token Balance & Tier Matrix */}
        <div className="lg:col-span-5 border border-zinc-800 rounded-xl bg-[#0C0F14]/78 backdrop-blur-md divide-y divide-zinc-800">
          <div className="p-5 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-zinc-100">Your Alpen Fee Tier</h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  On-chain, the discount uses an ALPEN balance checkpointed in an earlier block, so a same-transaction borrow does not qualify.
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={onOpenTierBenefits}
                  className="px-2.5 py-1 text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Tier Benefits
                </button>
              </div>
            </div>

            <div className="p-4 bg-[#11151C] border border-zinc-800 rounded-lg space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400">Active Tier</span>
                <span className="text-sm font-semibold text-zinc-100">{traderTier.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400">UtilityToken Balance</span>
                <span className="text-sm font-mono tabular-nums text-zinc-100">
                  {utilityBalance.toLocaleString('en-US', { maximumFractionDigits: 2 })} ALPEN
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400">Base Fee → Effective Fee</span>
                <span className="text-sm font-mono tabular-nums text-emerald-400">
                  {(baseFeeBps / 100).toFixed(2)}% → {(traderTier.effectiveFeeBps / 100).toFixed(2)}%
                </span>
              </div>
            </div>

            {!isLiveMode && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>Simulate ALPEN Balance</span>
                  <span className="font-mono tabular-nums text-zinc-200">
                    {utilityBalance.toLocaleString('en-US')} ALPEN
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={300_000}
                  step={5_000}
                  value={Math.min(utilityBalance, 300_000)}
                  onChange={(e) => setUtilityBalance(Number(e.target.value))}
                  aria-label="Simulate Alpen token balance"
                  className="w-full accent-emerald-400 cursor-pointer"
                />
              </div>
            )}

            <label className="flex items-center justify-between gap-3 pt-2 cursor-pointer">
              <div className="text-xs text-zinc-400">
                Anti-Double-Tax (<span className="font-mono text-zinc-300">waiveWrapperFeeOnUtilityToken</span>)
              </div>
              <input
                type="checkbox"
                checked={waiveOnUtilityToken}
                onChange={(e) => setWaiveOnUtilityToken(e.target.checked)}
                disabled={isLiveMode}
                className="w-4 h-4 accent-emerald-400 cursor-pointer"
              />
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800 bg-[#11151C] text-xs font-medium text-zinc-500">
                  <th className="py-2.5 px-4">Tier</th>
                  <th className="py-2.5 px-4 text-right">Min Holding</th>
                  <th className="py-2.5 px-4 text-right">Discount</th>
                  <th className="py-2.5 px-4 text-right">Net Fee</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80 text-xs">
                {PROTOCOL_TIERS.map((tier) => {
                  const isCurrent = tier.tierIndex === traderTier.tierIndex;
                  const netBps = Math.floor((baseFeeBps * (10_000 - tier.discountBps)) / 10_000);
                  return (
                    <tr
                      key={tier.tierIndex}
                      className={isCurrent ? 'bg-emerald-500/10 text-zinc-50' : 'text-zinc-400'}
                    >
                      <td className="py-3 px-4 font-medium">
                        {tier.name}
                        {isCurrent && <span className="ml-2 text-emerald-400 font-mono">· Active</span>}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {tier.minBalance.toLocaleString('en-US')}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-400">
                        {tier.discountBps / 100}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{(netBps / 100).toFixed(2)}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
