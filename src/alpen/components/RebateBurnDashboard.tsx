import { Flame, Wallet } from 'lucide-react';
import { AnimatedNumber } from './AnimatedNumber';

interface RebateBurnDashboardProps {
  isLiveMode: boolean;
  claimableWhype: number;
  claimableUsdc: number;
  claimableKntq: number;
  buybackReserveWhype: number;
  buybackReserveUsdc: number;
  buybackReserveKntq: number;
  totalBurnedTokens: number | null;
  claimRebate: (asset: 'WHYPE' | 'USDC' | 'KNTQ') => Promise<void>;
  simulateBuybackAndBurn: () => Promise<void>;
  isExecuting: boolean;
}

export function RebateBurnDashboard({
  isLiveMode,
  claimableWhype,
  claimableUsdc,
  claimableKntq,
  buybackReserveWhype,
  buybackReserveUsdc,
  buybackReserveKntq,
  totalBurnedTokens,
  claimRebate,
  simulateBuybackAndBurn,
  isExecuting,
}: RebateBurnDashboardProps) {
  return (
    <section id="rebates" className="space-y-6 pt-10">
      <div className="space-y-1">
        <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-50">
          Rebate Vault &amp; Buyback-Burn Dashboard
        </h2>
        <p className="text-sm text-zinc-400">
          Pull-payment trader cashback via <span className="font-mono text-zinc-300">claimRebate()</span> and permanent
          token supply reduction routed to <span className="font-mono text-zinc-300">0x000...dEaD</span>.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Pull-Payment Rebate Vault */}
        <div className="border border-zinc-800 rounded-xl bg-[#0C0F14]/78 backdrop-blur-md p-6 flex flex-col justify-between space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
                <Wallet className="w-4 h-4" />
                <span>PULL-PAYMENT VAULT</span>
              </div>
              <h3 className="text-lg font-semibold text-zinc-100">Claimable Trader Rebates</h3>
              <p className="text-xs text-zinc-400">
                Accumulated on every non-Montra swap based on your active tier split.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between p-4 bg-[#11151C] border border-zinc-800 rounded-lg">
              <div>
                <div className="text-xs text-zinc-400">Wrapped HYPE (WHYPE)</div>
                <div className="text-xl font-semibold text-zinc-50">
                  <AnimatedNumber value={claimableWhype} decimals={4} suffix=" WHYPE" />
                </div>
              </div>
              <button
                type="button"
                disabled={isExecuting || claimableWhype <= 0}
                onClick={() => claimRebate('WHYPE')}
                className="px-4 py-2 text-xs font-semibold text-zinc-950 bg-emerald-400 hover:bg-emerald-300 disabled:bg-zinc-800 disabled:text-zinc-500 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Claim WHYPE
              </button>
            </div>

            <div className="flex items-center justify-between p-4 bg-[#11151C] border border-zinc-800 rounded-lg">
              <div>
                <div className="text-xs text-zinc-400">USD Coin (USDC)</div>
                <div className="text-xl font-semibold text-zinc-50">
                  <AnimatedNumber value={claimableUsdc} decimals={4} suffix=" USDC" />
                </div>
              </div>
              <button
                type="button"
                disabled={isExecuting || claimableUsdc <= 0}
                onClick={() => claimRebate('USDC')}
                className="px-4 py-2 text-xs font-semibold text-zinc-950 bg-emerald-400 hover:bg-emerald-300 disabled:bg-zinc-800 disabled:text-zinc-500 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Claim USDC
              </button>
            </div>

            <div className="flex items-center justify-between p-4 bg-[#11151C] border border-zinc-800 rounded-lg">
              <div>
                <div className="text-xs text-zinc-400">Kinetiq (KNTQ)</div>
                <div className="text-xl font-semibold text-zinc-50">
                  <AnimatedNumber value={claimableKntq} decimals={4} suffix=" KNTQ" />
                </div>
              </div>
              <button
                type="button"
                disabled={isExecuting || claimableKntq <= 0}
                onClick={() => claimRebate('KNTQ')}
                className="px-4 py-2 text-xs font-semibold text-zinc-950 bg-emerald-400 hover:bg-emerald-300 disabled:bg-zinc-800 disabled:text-zinc-500 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Claim KNTQ
              </button>
            </div>
          </div>
        </div>

        {/* Buyback & Burn Reserve Stats */}
        <div className="border border-zinc-800 rounded-xl bg-[#0C0F14]/78 backdrop-blur-md p-6 flex flex-col justify-between space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
                <Flame className="w-4 h-4" />
                <span>DEFLATIONARY ENGINE</span>
              </div>
              <h3 className="text-lg font-semibold text-zinc-100">Buyback &amp; Burn Telemetry</h3>
              <p className="text-xs text-zinc-400">
                Reserves swap to ALPEN via SupportingFeeOnTransferTokens then burn permanently.
              </p>
            </div>
          </div>

          <div className="p-4 bg-[#11151C] border border-zinc-800 rounded-lg space-y-1">
            <div className="text-xs text-zinc-400">Cumulative ALPEN Burned</div>
            <div className="text-2xl font-semibold text-cyan-400">
              {totalBurnedTokens == null ? (
                <span className="font-mono text-zinc-500">N/A</span>
              ) : (
                <AnimatedNumber value={totalBurnedTokens} decimals={2} suffix=" ALPEN" />
              )}
            </div>
            <div className="text-xs font-mono text-zinc-500">
              {totalBurnedTokens == null
                ? 'N/A until the ALPEN token can be read on Elysium'
                : 'Burn target: burn() with 0x0000...0000dEaD fallback'}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="p-3.5 bg-[#11151C] border border-zinc-800 rounded-lg space-y-1">
              <div className="text-xs text-zinc-400">WHYPE Reserve</div>
              <div className="text-sm font-semibold text-zinc-100">
                <AnimatedNumber value={buybackReserveWhype} decimals={4} suffix=" WHYPE" />
              </div>
            </div>
            <div className="p-3.5 bg-[#11151C] border border-zinc-800 rounded-lg space-y-1">
              <div className="text-xs text-zinc-400">USDC Reserve</div>
              <div className="text-sm font-semibold text-zinc-100">
                <AnimatedNumber value={buybackReserveUsdc} decimals={2} suffix=" USDC" />
              </div>
            </div>
            <div className="p-3.5 bg-[#11151C] border border-zinc-800 rounded-lg space-y-1">
              <div className="text-xs text-zinc-400">KNTQ Reserve</div>
              <div className="text-sm font-semibold text-zinc-100">
                <AnimatedNumber value={buybackReserveKntq} decimals={4} suffix=" KNTQ" />
              </div>
            </div>
          </div>

          {!isLiveMode && (
            <button
              type="button"
              disabled={isExecuting || (buybackReserveWhype <= 0 && buybackReserveUsdc <= 0 && buybackReserveKntq <= 0)}
              onClick={simulateBuybackAndBurn}
              className="w-full py-2.5 px-4 text-xs font-semibold text-zinc-100 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
            >
              Simulate Keeper executeBuybackAndBurn()
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
