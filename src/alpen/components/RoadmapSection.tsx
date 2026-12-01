interface RoadmapPhase {
  phase: string;
  timeframe: string;
  status: string;
  title: string;
  summary: string;
  deliverables: string[];
}

const ROADMAP_PHASES: RoadmapPhase[] = [
  {
    phase: 'Phase 01',
    timeframe: 'Q1 · Foundation',
    status: 'Current Focus',
    title: 'Core Router & Montra 3/3 Launch',
    summary:
      'Deploy ALPEN via the Montra.xyz factory and launch the non-custodial DexFeeRouterWrapper on Elysium L2 mainnet.',
    deliverables: [
      'DexFeeRouterWrapper.sol deployment with 1.00% hard fee cap',
      'Live ALPEN balanceOf() tier discounts (20% / 40% / 60%)',
      'Anti-double-tax waiver & WHYPE/USDC pull-payment rebates',
    ],
  },
  {
    phase: 'Phase 02',
    timeframe: 'Q2 · Automation',
    status: 'In Engineering',
    title: 'Keeper Automation & On-Chain Indexing',
    summary:
      'Automate buyback-and-burn reserve execution and replace static quotes with live Elysium RPC pool & event indexing.',
    deliverables: [
      'Open-source buyback keeper with min-output slippage guards',
      'Live SwapExecutedWithFee & RebateClaimed event indexer',
      'Real-time AMM reserve pricing for HYPE, USDC, and ALPEN',
    ],
  },
  {
    phase: 'Phase 03',
    timeframe: 'Q3 · Liquidity Expansion',
    status: 'Planned',
    title: 'Multi-Pool Routing & Montra Partner Registry',
    summary:
      'Expand wrapper routing across additional Elysium DEX pools while onboarding partner 3/3 launchpad tokens.',
    deliverables: [
      'Multi-hop path routing across Elysium UniswapV2/V3 pools',
      'Partner fee-waiver allowlist for vetted Montra.xyz tokens',
      'EIP-2612 gasless permit approvals where supported by tokens',
    ],
  },
  {
    phase: 'Phase 04',
    timeframe: 'Q4+ · Decentralization',
    status: 'Future',
    title: 'Security Audits, Timelock & Ecosystem SDK',
    summary:
      'Harden protocol administration under timelocked multisig governance and publish a lightweight routing SDK.',
    deliverables: [
      'Independent third-party Solidity audit & public verification',
      '48-hour Timelock + multisig control for router & fee setters',
      'TypeScript quote & swap SDK for external Elysium dApps',
    ],
  },
];

export function RoadmapSection() {
  return (
    <section id="roadmap" className="space-y-6 pt-10 pb-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-50">
            Alpen Development Roadmap
          </h2>
          <p className="text-sm text-zinc-400">
            Realistic engineering milestones for scaling fee-rebate routing and deflationary liquidity on Elysium L2.
          </p>
        </div>
        <div className="text-xs font-mono text-emerald-400">Elysium L2 · Iterative Rollout</div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {ROADMAP_PHASES.map((item) => (
          <div
            key={item.phase}
            className="border border-zinc-800/90 rounded-xl bg-[#0C0F14]/78 backdrop-blur-md p-5 flex flex-col justify-between space-y-4"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-emerald-400">{item.phase}</span>
                <span className="text-zinc-400">{item.timeframe}</span>
              </div>

              <div className="space-y-1">
                <div className="text-xs text-zinc-500">{item.status}</div>
                <h3 className="text-sm font-semibold text-zinc-100 leading-snug">{item.title}</h3>
              </div>

              <p className="text-xs leading-relaxed text-zinc-400">{item.summary}</p>
            </div>

            <ul className="pt-3 border-t border-zinc-800/80 space-y-1.5 text-xs text-zinc-300">
              {item.deliverables.map((del) => (
                <li key={del} className="flex items-start gap-2">
                  <span className="text-emerald-400 mt-0.5 shrink-0">·</span>
                  <span className="leading-relaxed text-zinc-400">{del}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
