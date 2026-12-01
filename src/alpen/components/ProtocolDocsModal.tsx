import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy, ExternalLink, X } from 'lucide-react';
import { PROTOCOL_LINKS } from '../config/protocolConfig';

export type DocsModalTab = 'how-it-works' | 'whitepaper';

interface ProtocolDocsModalProps {
  isOpen: boolean;
  activeTab: DocsModalTab;
  onSelectTab: (tab: DocsModalTab) => void;
  onClose: () => void;
}

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Connect Wallet & Switch to Elysium L2',
    body: 'Connect MetaMask or Rabby Wallet. Alpen detects your chain ID automatically and prompts a one-click switch to Elysium L2 where HYPE is used for network gas.',
  },
  {
    step: '02',
    title: 'Hold ALPEN Utility Tokens for Tier Discounts',
    body: 'DexFeeRouterWrapper queries ALPEN.balanceOf(trader) in real time. Holding 10k, 50k, or 250k ALPEN reduces your service fee by 20%, 40%, or 60% on general pairs like HYPE/USDC.',
  },
  {
    step: '03',
    title: 'Execute Swaps Without Double Taxation',
    body: 'Swaps route via SupportingFeeOnTransferTokens. When trading Montra 3/3 utility pairs, the wrapper waives its own fee (0 bps) so you only pay the underlying token tax.',
  },
  {
    step: '04',
    title: 'Pull-Claim Rebates & Deflationary Burn',
    body: 'Protocol fees on general pairs split atomically into claimable user rebates (WHYPE/USDC), buyback reserves, and treasury. Claim rebates anytime via claimRebate() while reserves buy back and burn ALPEN.',
  },
];

export function ProtocolDocsModal({
  isOpen,
  activeTab,
  onSelectTab,
  onClose,
}: ProtocolDocsModalProps) {
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleCopyShareLink = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#${activeTab}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1600);
    } catch {
      setCopiedLink(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="protocol-docs-title"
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
            className="relative z-10 w-full max-w-4xl max-h-[88vh] flex flex-col border border-zinc-800 rounded-xl bg-[#0C0F14] text-zinc-100 overflow-hidden shadow-2xl"
          >
            {/* Modal Header with Tab Switcher */}
            <div className="px-6 py-4 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-4">
                <h2 id="protocol-docs-title" className="text-base font-semibold text-zinc-50">
                  Alpen Protocol Documentation
                </h2>
                <div className="inline-flex items-center gap-1 p-1 bg-zinc-900 border border-zinc-800 rounded-lg">
                  <button
                    type="button"
                    onClick={() => onSelectTab('how-it-works')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTab === 'how-it-works' ? 'bg-zinc-800 text-zinc-50' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    How It Works
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectTab('whitepaper')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTab === 'whitepaper' ? 'bg-zinc-800 text-zinc-50' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Whitepaper
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-zinc-50 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? 'Link Copied' : 'Copy Link'}</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close documentation modal"
                  className="p-2 -mr-2 text-zinc-400 hover:text-zinc-100 rounded-lg hover:bg-zinc-800/70 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="p-6 overflow-y-auto space-y-6 text-sm leading-relaxed text-zinc-300">
              {activeTab === 'how-it-works' ? (
                <div className="space-y-5">
                  <p className="text-zinc-400">
                    Alpen wraps standard AMM liquidity on Elysium L2 to deliver automated fee rebates and deflationary
                    buyback-and-burn mechanics without external orderbook dependencies.
                  </p>

                  <div className="border border-zinc-800 rounded-xl divide-y divide-zinc-800 bg-[#11151C]">
                    {HOW_IT_WORKS_STEPS.map((item) => (
                      <div key={item.step} className="p-4 flex gap-4 items-start">
                        <span className="font-mono text-xs text-emerald-400 pt-0.5 shrink-0">{item.step}</span>
                        <div className="space-y-1">
                          <h3 className="text-sm font-semibold text-zinc-100">{item.title}</h3>
                          <p className="text-xs leading-relaxed text-zinc-400">{item.body}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <article className="space-y-7">
                  {/* Whitepaper Title Header */}
                  <div className="space-y-2 pb-4 border-b border-zinc-800">
                    <div className="text-xs font-mono text-emerald-400">
                      ALPEN-WP-01 · Technical &amp; Strategic Whitepaper · Elysium L2 (HYPE)
                    </div>
                    <h3 className="text-xl sm:text-2xl font-semibold text-zinc-50 tracking-tight">
                      Alpen: Non-Custodial Fee-Rebate, Buyback-Burn &amp; Tax-Aware DEX Routing Layer for Elysium L2
                    </h3>
                    <p className="text-xs text-zinc-400">
                      Version 1.2 · Network: Elysium Layer 2 (Native HYPE) · Launchpad Standard: Montra.xyz 3/3 ·
                      Solidity ^0.8.24
                    </p>
                  </div>

                  {/* 1. Executive Summary & Abstract */}
                  <section className="space-y-2">
                    <h4 className="text-sm font-semibold text-zinc-100">1. Executive Summary &amp; Abstract</h4>
                    <p className="text-xs leading-relaxed text-zinc-400">
                      Alpen introduces a lightweight, non-custodial execution and fee-routing protocol layered directly
                      above standard UniswapV2-compatible AMM liquidity pools on Elysium L2. Rather than fragmenting
                      ecosystem depth into isolated orderbooks or proprietary AMM vaults, Alpen deploys a deterministic
                      Solidity <span className="font-mono text-zinc-300">^0.8.24</span> intermediary router (
                      <span className="font-mono text-zinc-300">DexFeeRouterWrapper.sol</span>) that evaluates trader
                      balances of the <span className="font-mono text-zinc-300">ALPEN</span> utility token in real
                      time and enforces transparent fee discounts, pull-payment cashback rebates, and automated
                      buyback-and-burn reserves directly on-chain.
                    </p>
                  </section>

                  {/* 2. Problem Statement & Elysium L2 Liquidity Dynamics */}
                  <section className="space-y-2.5">
                    <h4 className="text-sm font-semibold text-zinc-100">
                      2. Problem Statement &amp; Elysium L2 Liquidity Dynamics
                    </h4>
                    <p className="text-xs leading-relaxed text-zinc-400">
                      Emerging Layer 2 ecosystems powered by native gas tokens such as{' '}
                      <span className="font-mono text-zinc-300">HYPE</span> on Elysium typically face three structural
                      inefficiencies as on-chain spot volume accelerates:
                    </p>
                    <ul className="space-y-1.5 text-xs text-zinc-400 list-disc pl-4">
                      <li>
                        <span className="text-zinc-200 font-medium">Unaligned Fee Leakage:</span> Standard AMM swaps
                        extract fees passively without returning measurable loyalty discounts or direct protocol value
                        to frequent traders.
                      </li>
                      <li>
                        <span className="text-zinc-200 font-medium">Taxed Launchpad Friction:</span> Tokens launched via{' '}
                        <span className="font-mono text-zinc-300">montra.xyz</span> enforce native 3/3 buy-and-sell
                        transfer taxes. Naive router wrappers fail due to balance mismatch reverts or unfairly levy an
                        additional wrapper surcharge on top of the token tax.
                      </li>
                      <li>
                        <span className="text-zinc-200 font-medium">Inflated Liquidity Mining:</span> Protocols that
                        subsidize trading volume via inflationary token emissions suffer persistent sell pressure once
                        incentives taper off.
                      </li>
                    </ul>
                  </section>

                  {/* 3. Vision & Mission */}
                  <section className="space-y-3">
                    <h4 className="text-sm font-semibold text-zinc-100">3. Vision &amp; Mission</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="p-4 bg-[#11151C] border border-zinc-800 rounded-lg space-y-1.5">
                        <div className="text-xs font-mono text-emerald-400">VISION</div>
                        <p className="text-xs leading-relaxed text-zinc-300">
                          To establish the canonical fee-efficiency and value-capture routing layer for Elysium L2—where
                          non-custodial spot execution delivers centralized-grade fee competitiveness while keeping
                          accounting, rebates, and supply deflation 100% verifiable on-chain.
                        </p>
                      </div>
                      <div className="p-4 bg-[#11151C] border border-zinc-800 rounded-lg space-y-1.5">
                        <div className="text-xs font-mono text-cyan-400">MISSION</div>
                        <p className="text-xs leading-relaxed text-zinc-300">
                          Align active traders, long-term token holders, and Elysium launchpad creators by converting
                          real swap fees into claimable WHYPE/USDC rebates, programmatic ALPEN buyback-burns, and
                          zero-double-tax routing for Montra.xyz 3/3 assets.
                        </p>
                      </div>
                    </div>
                  </section>

                  {/* 4. Strategic Value for the Elysium Ecosystem */}
                  <section className="space-y-2.5">
                    <h4 className="text-sm font-semibold text-zinc-100">
                      4. Why Alpen Is Valuable for Elysium L2
                    </h4>
                    <div className="border border-zinc-800 rounded-lg divide-y divide-zinc-800 bg-[#11151C]">
                      <div className="p-3.5 space-y-1">
                        <div className="text-xs font-semibold text-zinc-100">
                          A. Preserves Deep Unified AMM Liquidity
                        </div>
                        <p className="text-xs leading-relaxed text-zinc-400">
                          Alpen routes orders directly into established Elysium AMM pools (
                          <span className="font-mono text-zinc-300">WHYPE/USDC</span>,{' '}
                          <span className="font-mono text-zinc-300">WHYPE/ALPEN</span>) rather than splitting TVL
                          across competing pools. LPs retain full volume while traders gain tier cashback.
                        </p>
                      </div>
                      <div className="p-3.5 space-y-1">
                        <div className="text-xs font-semibold text-zinc-100">
                          B. Native HYPE &amp; WHYPE Fee Velocity
                        </div>
                        <p className="text-xs leading-relaxed text-zinc-400">
                          Native <span className="font-mono text-zinc-300">HYPE</span> swap fees wrap seamlessly into{' '}
                          <span className="font-mono text-zinc-300">WHYPE</span>, anchoring rebates and buybacks in the
                          ecosystem&apos;s primary gas and liquidity asset rather than illiquid reward points.
                        </p>
                      </div>
                      <div className="p-3.5 space-y-1">
                        <div className="text-xs font-semibold text-zinc-100">
                          C. Seamless Infrastructure for Montra.xyz 3/3 Launches
                        </div>
                        <p className="text-xs leading-relaxed text-zinc-400">
                          By measuring <span className="font-mono text-zinc-300">actualReceived</span> balance deltas
                          and waiving wrapper fees when <span className="font-mono text-zinc-300">ALPEN</span> is in
                          the path, Alpen serves as a clean execution rail for Montra-launched tokens on Elysium.
                        </p>
                      </div>
                      <div className="p-3.5 space-y-1">
                        <div className="text-xs font-semibold text-zinc-100">
                          D. Real-Yield Deflation Without Token Printing
                        </div>
                        <p className="text-xs leading-relaxed text-zinc-400">
                          Zero inflationary staking emissions: rebates are funded solely by actual collected swap fees,
                          paired with deterministic open-market <span className="font-mono text-zinc-300">ALPEN</span>{' '}
                          buybacks routed permanently to <span className="font-mono text-zinc-300">burn()</span> or{' '}
                          <span className="font-mono text-zinc-300">0x000...dEaD</span>.
                        </p>
                      </div>
                    </div>
                  </section>

                  {/* 5. Execution Lifecycle & Technology Stack */}
                  <section className="space-y-3">
                    <h4 className="text-sm font-semibold text-zinc-100">
                      5. Technology Stack &amp; End-to-End Execution Lifecycle
                    </h4>
                    <div className="p-4 bg-[#11151C] border border-zinc-800 rounded-lg space-y-2 text-xs text-zinc-400">
                      <div className="font-semibold text-zinc-100">On-Chain Swap Lifecycle</div>
                      <ol className="list-decimal pl-4 space-y-1.5 leading-relaxed">
                        <li>
                          <span className="text-zinc-200 font-medium">Input &amp; Delta Verification:</span> Trader
                          submits native <span className="font-mono text-zinc-300">HYPE</span> or ERC-20 tokens. For
                          ERC-20 inputs, <span className="font-mono text-zinc-300">DexFeeRouterWrapper</span> records{' '}
                          <span className="font-mono text-zinc-300">actualReceived = balanceAfter - balanceBefore</span>{' '}
                          to account accurately for Montra 3% transfer taxes.
                        </li>
                        <li>
                          <span className="text-zinc-200 font-medium">Tier Lookup &amp; Anti-Double-Tax Check:</span>{' '}
                          Contract evaluates <span className="font-mono text-zinc-300">ALPEN.balanceOf(trader)</span>.
                          If <span className="font-mono text-zinc-300">waiveWrapperFeeOnUtilityToken</span> is active
                          and <span className="font-mono text-zinc-300">ALPEN</span> is in the path, wrapper fee drops
                          to <span className="font-mono text-zinc-300">0 bps</span>.
                        </li>
                        <li>
                          <span className="text-zinc-200 font-medium">Atomic 3-Way Fee Splitter:</span> Wrapper fee is
                          partitioned into <span className="font-mono text-zinc-300">claimableRebates[trader]</span>,{' '}
                          <span className="font-mono text-zinc-300">buybackReserves</span>, and immediate transfer to{' '}
                          <span className="font-mono text-zinc-300">treasury</span>.
                        </li>
                        <li>
                          <span className="text-zinc-200 font-medium">DEX Settlement &amp; Allowance Reset:</span> Net
                          input routes via <span className="font-mono text-zinc-300">SupportingFeeOnTransferTokens</span>{' '}
                          with <span className="font-mono text-zinc-300">forceApprove(dexRouter, 0)</span> immediately
                          after settlement.
                        </li>
                      </ol>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="p-4 bg-[#11151C] border border-zinc-800 rounded-lg space-y-2">
                        <div className="text-xs font-semibold text-zinc-100">Smart Contract Layer</div>
                        <ul className="space-y-1.5 text-xs text-zinc-400 list-disc pl-4">
                          <li>
                            <span className="text-zinc-200 font-medium">Solidity ^0.8.24 &amp; OpenZeppelin v5:</span>{' '}
                            <span className="font-mono text-zinc-300">Ownable</span>,{' '}
                            <span className="font-mono text-zinc-300">ReentrancyGuard</span>, and{' '}
                            <span className="font-mono text-zinc-300">SafeERC20</span>.
                          </li>
                          <li>
                            <span className="text-zinc-200 font-medium">Pull-Payment Claims:</span>{' '}
                            <span className="font-mono text-zinc-300">claimRebate()</span> and{' '}
                            <span className="font-mono text-zinc-300">claimRebatesBatch()</span> prevent gas griefing
                            and reentrancy across multi-user swaps.
                          </li>
                          <li>
                            <span className="text-zinc-200 font-medium">Dual-Path Burn:</span> Attempts{' '}
                            <span className="font-mono text-zinc-300">try burn()</span> and automatically falls back to
                            immutable <span className="font-mono text-zinc-300">0x000...dEaD</span> transfer.
                          </li>
                        </ul>
                      </div>

                      <div className="p-4 bg-[#11151C] border border-zinc-800 rounded-lg space-y-2">
                        <div className="text-xs font-semibold text-zinc-100">Frontend &amp; Web3 Layer</div>
                        <ul className="space-y-1.5 text-xs text-zinc-400 list-disc pl-4">
                          <li>
                            <span className="text-zinc-200 font-medium">React 19 + TypeScript + Vite:</span> Modular,
                            zero-backend SPA architecture deployable on static edge CDNs.
                          </li>
                          <li>
                            <span className="text-zinc-200 font-medium">ethers.js v6 &amp; EIP-1193:</span> Direct
                            MetaMask &amp; Rabby Wallet integration with automatic Elysium L2 chain switching.
                          </li>
                          <li>
                            <span className="text-zinc-200 font-medium">Tailwind CSS v4 &amp; Motion:</span> High
                            contrast telemetry UI with hardware-accelerated atmospheric visuals.
                          </li>
                        </ul>
                      </div>
                    </div>
                  </section>

                  {/* 6. Tokenomics, Holding Tiers & Mathematical Specification */}
                  <section className="space-y-2.5">
                    <h4 className="text-sm font-semibold text-zinc-100">
                      6. Tokenomics, Holding Tiers &amp; Mathematical Fee Specification
                    </h4>
                    <p className="text-xs leading-relaxed text-zinc-400">
                      The <span className="font-mono text-zinc-300">ALPEN</span> utility token is deployed via{' '}
                      <span className="font-mono text-zinc-300">montra.xyz</span> with a native 3/3 transfer tax
                      supporting launchpad sustainability and liquidity growth. Inside{' '}
                      <span className="font-mono text-zinc-300">DexFeeRouterWrapper</span>, holding{' '}
                      <span className="font-mono text-zinc-300">ALPEN</span> unlocks progressive fee reductions on all
                      standard pairs (<span className="font-mono text-zinc-300">HYPE ↔ USDC</span>, etc.): Standard (0
                      ALPEN → 0% discount), Bronze (10,000 ALPEN → 20% discount), Silver (50,000 ALPEN → 40% discount),
                      and Obsidian (250,000 ALPEN → 60% discount).
                    </p>
                    <div className="p-3.5 bg-[#07090C] border border-zinc-800 rounded-lg font-mono text-xs text-zinc-300 space-y-1">
                      <div>effectiveFeeBps = baseFeeBps * (10_000 - discountBps) / 10_000</div>
                      <div>totalFee = actualReceived * effectiveFeeBps / 10_000</div>
                      <div>rebateAmount = totalFee * rebateShareBps / 10_000   // Default: 40% (4,000 bps)</div>
                      <div>buybackAmount = totalFee * buybackShareBps / 10_000 // Default: 40% (4,000 bps)</div>
                      <div>treasuryAmount = totalFee - rebateAmount - buybackAmount // Default: 20%</div>
                    </div>
                    <p className="text-xs leading-relaxed text-zinc-400">
                      An immutable upper bound <span className="font-mono text-zinc-300">MAX_FEE_BPS = 100</span>{' '}
                      guarantees that wrapper service fees can never exceed 1.00% under any admin configuration.
                    </p>
                  </section>

                  {/* 7. Realistic Development Roadmap */}
                  <section className="space-y-2.5">
                    <h4 className="text-sm font-semibold text-zinc-100">7. Realistic Engineering Roadmap</h4>
                    <div className="border border-zinc-800 rounded-lg divide-y divide-zinc-800 bg-[#11151C]">
                      <div className="p-3.5 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-zinc-100">Phase 01 · Core Mainnet Deployment</span>
                          <span className="font-mono text-emerald-400">Q1 (Current)</span>
                        </div>
                        <p className="text-xs leading-relaxed text-zinc-400">
                          Launch ALPEN via Montra.xyz, deploy DexFeeRouterWrapper on Elysium L2, verify contract
                          parameters, and activate live wallet switching, tier discounts, and WHYPE/USDC pull claims.
                        </p>
                      </div>
                      <div className="p-3.5 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-zinc-100">
                            Phase 02 · Automated Buyback Keeper &amp; RPC Indexing
                          </span>
                          <span className="font-mono text-zinc-400">Q2</span>
                        </div>
                        <p className="text-xs leading-relaxed text-zinc-400">
                          Release an open-source keeper script enforcing TWAP/slippage bounds for{' '}
                          <span className="font-mono text-zinc-300">executeBuybackAndBurn()</span> and integrate live
                          Elysium RPC event indexing for historical volume, burn counters, and real-time AMM pricing.
                        </p>
                      </div>
                      <div className="p-3.5 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-zinc-100">
                            Phase 03 · Multi-Pool Routing &amp; Montra Partner Allowlist
                          </span>
                          <span className="font-mono text-zinc-400">Q3</span>
                        </div>
                        <p className="text-xs leading-relaxed text-zinc-400">
                          Add multi-hop routing across additional Elysium DEX pools, expand anti-double-tax waivers to
                          vetted partner 3/3 Montra launches, and introduce EIP-2612 permit approvals to cut gas steps.
                        </p>
                      </div>
                      <div className="p-3.5 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-zinc-100">
                            Phase 04 · Security Audits, Timelock &amp; Routing SDK
                          </span>
                          <span className="font-mono text-zinc-400">Q4+</span>
                        </div>
                        <p className="text-xs leading-relaxed text-zinc-400">
                          Complete independent third-party Solidity security review, migrate owner privileges behind a
                          48-hour Timelock multisig, and publish a lightweight TypeScript SDK for third-party Elysium
                          frontends.
                        </p>
                      </div>
                    </div>
                  </section>

                  {/* 8. Security Model & Protocol Invariants */}
                  <section className="space-y-2">
                    <h4 className="text-sm font-semibold text-zinc-100">
                      8. Security Model &amp; Protocol Invariants
                    </h4>
                    <p className="text-xs leading-relaxed text-zinc-400">
                      All external state-changing functions enforce Checks-Effects-Interactions under OpenZeppelin{' '}
                      <span className="font-mono text-zinc-300">ReentrancyGuard</span>. Stray token recovery (
                      <span className="font-mono text-zinc-300">recoverStrayTokens</span>) explicitly isolates{' '}
                      <span className="font-mono text-zinc-300">totalClaimableRebates + buybackReserves</span> so user
                      rebates and pending burn liquidity can never be withdrawn by governance. Every execution emits
                      indexed events (<span className="font-mono text-zinc-300">SwapExecutedWithFee</span>,{' '}
                      <span className="font-mono text-zinc-300">RebateClaimed</span>,{' '}
                      <span className="font-mono text-zinc-300">BuybackAndBurnExecuted</span>) for verifiable explorer
                      auditing.
                    </p>
                  </section>

                  {/* 9. Comprehensive Legal Disclaimer & Risk Disclosures */}
                  <section className="space-y-2 pt-2">
                    <h4 className="text-sm font-semibold text-zinc-100">
                      9. Legal Disclaimer &amp; Risk Disclosures
                    </h4>
                    <div className="p-4 bg-[#11151C] border border-zinc-800 rounded-lg space-y-2.5 text-xs leading-relaxed text-zinc-400">
                      <p>
                        <span className="text-zinc-200 font-medium">Informational Purpose Only:</span> This whitepaper
                        is provided strictly for technical documentation and informational discussion. Nothing herein
                        constitutes investment, financial, legal, accounting, or tax advice, nor an offer, solicitation,
                        or recommendation to purchase, hold, or sell <span className="font-mono text-zinc-300">ALPEN</span>,{' '}
                        <span className="font-mono text-zinc-300">HYPE</span>, or any digital asset.
                      </p>
                      <p>
                        <span className="text-zinc-200 font-medium">Utility Scope &amp; No Profit Expectation:</span>{' '}
                        <span className="font-mono text-zinc-300">ALPEN</span> is designed solely as an on-chain
                        utility token enabling fee-tier verification inside{' '}
                        <span className="font-mono text-zinc-300">DexFeeRouterWrapper</span>. Holding{' '}
                        <span className="font-mono text-zinc-300">ALPEN</span> grants no equity, ownership, governance
                        claim over third-party protocols, or guaranteed yield. Rebates depend entirely on organic
                        on-chain swap volume on general pairs.
                      </p>
                      <p>
                        <span className="text-zinc-200 font-medium">Smart Contract, AMM &amp; Tax Risks:</span>{' '}
                        Non-custodial interaction with Elysium L2 smart contracts, decentralized liquidity pools, and
                        Montra.xyz 3/3 taxed tokens carries substantial risk—including undiscovered smart contract bugs,
                        RPC outages, oracle or price impact slippage, network congestion, and irreversible 3% buy/sell
                        transfer taxes deducted on-chain.
                      </p>
                      <p>
                        <span className="text-zinc-200 font-medium">Forward-Looking Roadmap Notice:</span> All
                        roadmap phases, timelines, and future integrations outlined in Section 7 represent current
                        engineering priorities and are subject to modification, reprioritization, security audit
                        findings, and broader Elysium L2 ecosystem readiness without prior notice. Users bear sole
                        responsibility for verifying contract addresses, transaction parameters, and local regulatory
                        compliance before interacting with the protocol.
                      </p>
                    </div>
                  </section>
                </article>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-3.5 border-t border-zinc-800 bg-[#0A0D12] flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500 shrink-0">
              <div className="flex items-center gap-4">
                <span>Alpen · Elysium L2 · Solidity ^0.8.24</span>
                <a
                  href={PROTOCOL_LINKS.montraLaunchpadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-zinc-400 hover:text-emerald-400 transition-colors"
                >
                  <span>Montra.xyz</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 text-xs font-medium text-zinc-950 bg-zinc-100 hover:bg-white rounded-lg transition-colors cursor-pointer"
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
