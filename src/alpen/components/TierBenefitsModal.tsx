import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy, X } from 'lucide-react';
import { PROTOCOL_TIERS } from '../config/protocolConfig';

interface TierBenefitsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isLiveMode: boolean;
  utilityBalance: number;
  currentTierIndex: number;
  baseFeeBps: number;
  rebateShareBps: number;
  buybackShareBps: number;
  waiveOnUtilityToken: boolean;
  onPreviewTierBalance: (balance: number) => void;
}

export function TierBenefitsModal({
  isOpen,
  onClose,
  isLiveMode,
  utilityBalance,
  currentTierIndex,
  baseFeeBps,
  rebateShareBps,
  buybackShareBps,
  waiveOnUtilityToken,
  onPreviewTierBalance,
}: TierBenefitsModalProps) {
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleCopyLink = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#tier-benefits`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1600);
    } catch {
      setCopiedLink(false);
    }
  };

  const nextTier = PROTOCOL_TIERS.find((t) => t.tierIndex === currentTierIndex + 1);
  const tokensNeeded = nextTier ? Math.max(0, nextTier.minBalance - utilityBalance) : 0;

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tier-benefits-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={onClose}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-4xl border border-zinc-800 rounded-xl bg-[#0C0F14] text-zinc-100 overflow-hidden shadow-2xl"
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-zinc-800 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 id="tier-benefits-title" className="text-lg font-semibold text-zinc-50">
                  Alpen Tier Benefits &amp; Fee-Rebate Matrix
                </h2>
                <p className="text-xs text-zinc-400">
                  Fee discounts and pull-payment rebate allocations are verified on-chain via{' '}
                  <span className="font-mono text-zinc-300">UtilityToken.balanceOf(trader)</span>.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-zinc-50 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? 'Link Copied' : 'Copy Link'}</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Tier Benefits modal"
                  className="p-2 -mr-2 text-zinc-400 hover:text-zinc-100 rounded-lg hover:bg-zinc-800/70 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Active Standing Strip */}
            <div className="px-6 py-3.5 border-b border-zinc-800 bg-[#11151C] flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-zinc-400">Your Holding:</span>
                <span className="font-mono tabular-nums font-semibold text-zinc-100">
                  {utilityBalance.toLocaleString('en-US', { maximumFractionDigits: 2 })} ALPEN
                </span>
                <span aria-hidden="true" className="text-zinc-600">
                  ·
                </span>
                <span className="text-emerald-400 font-medium">
                  {PROTOCOL_TIERS.find((t) => t.tierIndex === currentTierIndex)?.name ?? 'Standard Tier'}
                </span>
              </div>

              <div className="font-mono tabular-nums text-zinc-400">
                {nextTier
                  ? `${tokensNeeded.toLocaleString('en-US', { maximumFractionDigits: 0 })} ALPEN to unlock ${nextTier.name}`
                  : 'Maximum Tier Reached (60% Fee Discount)'}
              </div>
            </div>

            {/* Comparison Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-800 bg-[#0A0D12] text-xs font-medium text-zinc-500">
                    <th className="py-3 px-5">Tier Level</th>
                    <th className="py-3 px-4 text-right">Holding Threshold</th>
                    <th className="py-3 px-4 text-right">Fee Discount</th>
                    <th className="py-3 px-4 text-right">Effective Swap Fee</th>
                    <th className="py-3 px-4 text-right">Rebate Cashback</th>
                    <th className="py-3 px-4 text-right">Buyback Share</th>
                    <th className="py-3 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/80 text-xs">
                  {PROTOCOL_TIERS.map((tier) => {
                    const isActive = tier.tierIndex === currentTierIndex;
                    const effectiveBps = Math.floor((baseFeeBps * (10_000 - tier.discountBps)) / 10_000);
                    const rebateEffectiveBps = (effectiveBps * rebateShareBps) / 10_000;
                    const buybackEffectiveBps = (effectiveBps * buybackShareBps) / 10_000;

                    return (
                      <tr
                        key={tier.tierIndex}
                        className={isActive ? 'bg-emerald-500/10 text-zinc-50' : 'text-zinc-300 hover:bg-zinc-900/50'}
                      >
                        <td className="py-3.5 px-5 font-medium whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span>{tier.name}</span>
                            {isActive && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          {tier.minBalance === 0 ? '0 ALPEN' : `${tier.minBalance.toLocaleString('en-US')} ALPEN`}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-400 font-medium">
                          {tier.discountBps / 100}%
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                          {(effectiveBps / 100).toFixed(2)}% ({effectiveBps} bps)
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-300">
                          {rebateShareBps / 100}% of fee ({(rebateEffectiveBps / 100).toFixed(4)}%)
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-cyan-300">
                          {buybackShareBps / 100}% of fee ({(buybackEffectiveBps / 100).toFixed(4)}%)
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          {isLiveMode ? (
                            <span className="font-mono text-zinc-500">{isActive ? 'Current' : 'Hold to unlock'}</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                onPreviewTierBalance(tier.minBalance);
                                onClose();
                              }}
                              className="px-2.5 py-1 text-xs font-medium text-zinc-200 bg-zinc-800 hover:bg-zinc-700 rounded-md transition-colors cursor-pointer"
                            >
                              {isActive ? 'Active' : 'Preview'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Footer Note */}
            <div className="px-6 py-4 border-t border-zinc-800 bg-[#0A0D12] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-zinc-400">
              <span>
                Montra 3/3 Token Policy:{' '}
                <span className="text-zinc-200">
                  {waiveOnUtilityToken
                    ? '0.00% wrapper fee on ALPEN pairs (anti-double-tax enabled).'
                    : 'Standard tier discount applies to all pairs.'}
                </span>
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 text-xs font-medium text-zinc-950 bg-zinc-100 hover:bg-white rounded-lg transition-colors self-end sm:self-auto cursor-pointer"
              >
                Close
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
