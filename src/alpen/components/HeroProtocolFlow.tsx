import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Check, Copy, ExternalLink, Flame, Layers, Shield, Wallet } from 'lucide-react';
import { AnimatedNumber } from './AnimatedNumber';
import { PROTOCOL_LINKS, TOKEN_ADDRESS, ALPEN_TOTAL_SUPPLY, isConfiguredAddress } from '../config/protocolConfig';

interface HeroProtocolFlowProps {
  totalVolumeUsd: number | null;
  totalBurnedTokens: number | null;
  totalRebatesDistributedUsd: number | null;
  rebateShareBps: number;
  buybackShareBps: number;
  treasuryShareBps: number;
  effectiveFeeBps: number;
  onJumpToSwap: () => void;
  onJumpToRebates: () => void;
  onOpenTierBenefits: () => void;
  onOpenHowItWorks: () => void;
  onOpenWhitepaper: () => void;
}

export function HeroProtocolFlow({
  totalVolumeUsd,
  totalBurnedTokens,
  totalRebatesDistributedUsd,
  rebateShareBps,
  buybackShareBps,
  treasuryShareBps,
  effectiveFeeBps,
  onJumpToSwap,
  onJumpToRebates,
  onOpenTierBenefits,
  onOpenHowItWorks,
  onOpenWhitepaper,
}: HeroProtocolFlowProps) {
  const prefersReduced = useReducedMotion();
  const [flowMode, setFlowMode] = useState<'general' | 'montra'>('general');
  const [copiedCa, setCopiedCa] = useState(false);

  const isMontraFlow = flowMode === 'montra';
  const alpenCa = isConfiguredAddress(TOKEN_ADDRESS) ? TOKEN_ADDRESS : null;

  const copyAlpenCa = async () => {
    if (!alpenCa) return;
    try {
      await navigator.clipboard.writeText(alpenCa);
      setCopiedCa(true);
      setTimeout(() => setCopiedCa(false), 1600);
    } catch {
      setCopiedCa(false);
    }
  };

  return (
    <section id="overview" className="space-y-10 pt-6 pb-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left: Editorial Hero Statement */}
        <div className="lg:col-span-5 flex flex-col justify-between space-y-6 py-2 rounded-2xl bg-[#05080A]/75 backdrop-blur-sm px-5 py-6 border border-white/5">
          <div className="space-y-4">
            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-tight leading-[1.12] text-zinc-50 text-balance">
              The wrapper fee is shown before the pool.
            </h1>
            <p className="text-[15px] leading-relaxed text-zinc-200 max-w-xl">
              DexFeeRouterWrapper takes the fee before the swap reaches the pool. It reads your ALPEN balance from the
              previous block and can cut that fee by up to 60%. You claim the rebate in WHYPE, USDC, or KNTQ. The
              buyback share is spent to burn ALPEN.
            </p>
            <div className="mt-1 rounded-lg border border-zinc-800 bg-zinc-900/70 px-4 py-3 space-y-1.5 max-w-md">
              <div className="text-xs text-zinc-400">Alpen contract address</div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-base sm:text-lg font-mono font-semibold text-zinc-100 tracking-wide truncate">
                  {alpenCa ?? 'Pre-launch'}
                </span>
                <button
                  type="button"
                  onClick={copyAlpenCa}
                  disabled={!alpenCa}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-300 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed rounded-md transition-colors shrink-0 cursor-pointer"
                >
                  {copiedCa ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCa ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <div className="pt-2 mt-1 border-t border-zinc-800 text-xs text-zinc-400">Total supply</div>
              <div className="font-mono text-base font-semibold text-zinc-100">
                {ALPEN_TOTAL_SUPPLY.toLocaleString('en-US')} ALPEN
              </div>
            </div>
          </div>

          {/* 2D Animated Mountain Crest & Alpen Emblem */}
          <div className="relative h-28 rounded-xl border border-zinc-800/90 bg-[#060C0A]/90 overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_30%,rgba(16,185,129,0.22),transparent_70%)]" />

            {/* Parallax 2D Green Mountain Ridges */}
            <motion.svg
              viewBox="0 0 600 120"
              preserveAspectRatio="none"
              className="absolute inset-x-[-6%] bottom-0 w-[112%] h-24"
              animate={
                prefersReduced
                  ? { x: '0%' }
                  : { x: ['-2.5%', '2.5%', '-2.5%'], opacity: [0.72, 1, 0.72] }
              }
              transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
            >
              <defs>
                <linearGradient id="heroRidgeFar" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10B981" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#042F24" stopOpacity="0.9" />
                </linearGradient>
                <linearGradient id="heroRidgeNear" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#059669" stopOpacity="0.72" />
                  <stop offset="100%" stopColor="#03130F" stopOpacity="0.98" />
                </linearGradient>
              </defs>
              <path
                d="M0 120 L0 74 L75 42 L155 68 L245 26 L330 62 L415 22 L505 58 L600 36 L600 120 Z"
                fill="url(#heroRidgeFar)"
              />
              <path
                d="M0 120 L0 86 L95 56 L195 82 L300 44 L405 78 L510 48 L600 72 L600 120 Z"
                fill="url(#heroRidgeNear)"
              />
              <path
                d="M0 86 L95 56 L195 82 L300 44 L405 78 L510 48 L600 72"
                fill="none"
                stroke="#34D399"
                strokeOpacity="0.55"
                strokeWidth="1.2"
              />
            </motion.svg>

            {/* Centered Floating Alpen Logo Over 2D Peaks */}
            <motion.div
              className="relative z-10 h-full flex items-center justify-between px-5"
              animate={
                prefersReduced
                  ? { y: 0 }
                  : { y: [2, -3, 2] }
              }
              transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
            >
              <div className="flex items-center gap-3">
                <img
                  src="/alpen-mark.png"
                  alt="Alpen mountain emblem"
                  referrerPolicy="no-referrer"
                  className="w-20 h-12 object-contain mix-blend-screen drop-shadow-[0_0_16px_rgba(52,211,153,0.45)]"
                />
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-zinc-100">Alpen Protocol Crest</div>
                  <div className="text-[11px] font-mono text-emerald-400">Elysium L2 · ALPEN 3/3</div>
                </div>
              </div>
              <span className="text-[11px] font-mono text-zinc-400 hidden sm:inline">0x...dEaD Burn Layer</span>
            </motion.div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <a
              href="#swap"
              onClick={(e) => {
                e.preventDefault();
                onJumpToSwap();
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-zinc-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Launch Swap</span>
              <ArrowRight className="w-4 h-4" />
            </a>
            <a
              href="#tier-benefits"
              onClick={(e) => {
                e.preventDefault();
                onOpenTierBenefits();
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Tier Benefits</span>
            </a>
            {PROTOCOL_LINKS.howItWorksUrl ? (
              <a
                href={PROTOCOL_LINKS.howItWorksUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-zinc-300 hover:text-zinc-50 bg-transparent hover:bg-zinc-900 border border-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <span>How It Works</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ) : (
              <a
                href="#how-it-works"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenHowItWorks();
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-zinc-300 hover:text-zinc-50 bg-transparent hover:bg-zinc-900 border border-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>How It Works</span>
              </a>
            )}
            {PROTOCOL_LINKS.whitepaperUrl ? (
              <a
                href={PROTOCOL_LINKS.whitepaperUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-zinc-300 hover:text-zinc-50 bg-transparent hover:bg-zinc-900 border border-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <span>Whitepaper</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ) : (
              <a
                href="#whitepaper"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenWhitepaper();
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-zinc-300 hover:text-zinc-50 bg-transparent hover:bg-zinc-900 border border-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Whitepaper</span>
              </a>
            )}
          </div>
        </div>

        {/* Right: Interactive Live Protocol Flow Visualization */}
        <div className="lg:col-span-7 border border-zinc-800/90 rounded-xl bg-[#0C0F14]/78 backdrop-blur-md p-6 flex flex-col justify-between space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">Live Protocol Execution Flow</h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Interactive routing path inside DexFeeRouterWrapper.sol
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-zinc-900 border border-zinc-800 rounded-lg">
              <button
                type="button"
                onClick={() => setFlowMode('general')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  !isMontraFlow ? 'bg-zinc-800 text-zinc-50' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                HYPE ↔ USDC
              </button>
              <button
                type="button"
                onClick={() => setFlowMode('montra')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isMontraFlow ? 'bg-zinc-800 text-zinc-50' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Montra 3/3 Pair
              </button>
            </div>
          </div>

          {/* Animated 3-Stage Flow Pipeline */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch relative">
            {/* Stage 1: User Swap */}
            <div className="border border-zinc-800 rounded-lg bg-[#11151C] p-4 flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span className="font-mono">01 · INPUT</span>
                <Wallet className="w-4 h-4 text-zinc-300" />
              </div>
              <div className="space-y-1">
                <div className="text-sm font-semibold text-zinc-100">User Swap</div>
                <div className="text-xs text-zinc-400 leading-relaxed">
                  {isMontraFlow
                    ? 'Measures actualReceived after 3% Montra transfer tax.'
                    : 'Wraps HYPE fee into WHYPE; checks holder tier balance.'}
                </div>
              </div>
              <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between text-xs">
                <span className="text-zinc-500">Wrapper Fee</span>
                <span className="font-mono tabular-nums text-emerald-400 font-medium">
                  {isMontraFlow ? '0.00% (Waived)' : `${(effectiveFeeBps / 100).toFixed(2)}%`}
                </span>
              </div>
            </div>

            {/* Stage 2: Fee Splitter */}
            <div className="border border-zinc-800 rounded-lg bg-[#11151C] p-4 flex flex-col justify-between space-y-3 relative overflow-hidden">
              {!prefersReduced && (
                <motion.div
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-emerald-400/80 to-transparent"
                  animate={{ x: ['-100%', '100%'] }}
                  transition={{ duration: 2.4, repeat: Infinity, ease: 'linear' }}
                />
              )}
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span className="font-mono">02 · ROUTER</span>
                <Layers className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="space-y-1">
                <div className="text-sm font-semibold text-zinc-100">Fee Splitter</div>
                <div className="text-xs text-zinc-400 leading-relaxed">
                  {isMontraFlow
                    ? 'Routes net swap via SupportingFeeOnTransferTokens without double tax.'
                    : 'Splits collected fee atomically into three isolated buckets.'}
                </div>
              </div>
              <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between text-xs">
                <span className="text-zinc-500">DEX Liquidity</span>
                <span className="font-mono tabular-nums text-zinc-200">
                  {isMontraFlow ? '97.00% Net' : `${(100 - effectiveFeeBps / 100).toFixed(2)}% Net`}
                </span>
              </div>
            </div>

            {/* Stage 3: Rebate & Buyback/Burn */}
            <div className="border border-zinc-800 rounded-lg bg-[#11151C] p-4 flex flex-col justify-between space-y-3 relative overflow-hidden">
              {!prefersReduced && (
                <motion.div
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-cyan-400/70 to-transparent"
                  animate={{ x: ['-100%', '100%'] }}
                  transition={{ duration: 2.4, delay: 0.8, repeat: Infinity, ease: 'linear' }}
                />
              )}
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span className="font-mono">03 · SETTLEMENT</span>
                <Flame className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="space-y-1.5">
                <div className="text-sm font-semibold text-zinc-100">Rebate &amp; Burn</div>
                <div className="space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">User Rebate</span>
                    <span className="font-mono tabular-nums text-emerald-400">
                      {isMontraFlow ? '0%' : `${rebateShareBps / 100}%`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">Buyback &amp; Burn</span>
                    <span className="font-mono tabular-nums text-cyan-400">
                      {isMontraFlow ? '0%' : `${buybackShareBps / 100}%`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">Treasury</span>
                    <span className="font-mono tabular-nums text-zinc-300">
                      {isMontraFlow ? '0%' : `${treasuryShareBps / 100}%`}
                    </span>
                  </div>
                </div>
              </div>
              <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between text-xs">
                <span className="text-zinc-500">Montra 3/3 Split</span>
                <span className="font-mono text-zinc-300">On-Token</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-500 pt-1">
            <div className="flex items-center gap-2">
              <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Hardcoded MAX_FEE_BPS = 100 (1.00% ceiling) · ReentrancyGuard + SafeERC20</span>
            </div>
            <span className="hidden sm:inline font-mono">0x...dEaD fallback enabled</span>
          </div>
        </div>
      </div>

      {/* Full-Width 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-zinc-800 rounded-xl bg-[#0C0F14]/78 backdrop-blur-md divide-y sm:divide-y-0 sm:divide-x divide-zinc-800">
        <div className="p-5 space-y-1">
          <div className="text-xs font-medium text-zinc-400">Volume Routed (Elysium L2)</div>
          <div className="text-2xl font-semibold text-zinc-50">
            {totalVolumeUsd == null ? (
              <span className="font-mono text-zinc-500">N/A</span>
            ) : (
              <AnimatedNumber value={totalVolumeUsd} prefix="$" decimals={0} />
            )}
          </div>
          <div className="text-xs text-zinc-500">HYPE native &amp; ERC-20 swaps</div>
        </div>

        <div className="p-5 space-y-1">
          <div className="text-xs font-medium text-zinc-400">Total ALPEN Burned</div>
          <div className="text-2xl font-semibold text-emerald-400">
            {totalBurnedTokens == null ? (
              <span className="font-mono text-zinc-500">N/A</span>
            ) : (
              <AnimatedNumber value={totalBurnedTokens} decimals={0} suffix=" ALPEN" />
            )}
          </div>
          <div className="text-xs text-zinc-500">
            {totalBurnedTokens == null ? 'Shown when the ALPEN token is live' : 'Verified at 0x000...dEaD'}
          </div>
        </div>

        <div className="p-5 space-y-1">
          <div className="text-xs font-medium text-zinc-400">Rebates Distributed</div>
          <div className="text-2xl font-semibold text-zinc-50">
            {totalRebatesDistributedUsd == null ? (
              <span className="font-mono text-zinc-500">N/A</span>
            ) : (
              <AnimatedNumber value={totalRebatesDistributedUsd} prefix="$" decimals={2} />
            )}
          </div>
          <div className="text-xs text-zinc-500">Pull-payment claimable vaults</div>
        </div>

        <div className="p-5 space-y-1">
          <div className="text-xs font-medium text-zinc-400">Active Wrapper Cap</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-zinc-50">1.00%</div>
          <div className="text-xs text-zinc-500">0.00% on Montra 3/3 utility swaps</div>
        </div>
      </div>
    </section>
  );
}
