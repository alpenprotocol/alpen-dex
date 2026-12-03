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
    phase: '1',
    timeframe: 'Q1 · Foundation',
    status: 'Current Focus',
    title: 'Core Router & Montra 3/3 Launch',
    summary:
      'Deploy ALPEN via the Montra.xyz factory and launch the non-custodial DexFeeRouterWrapper on Elysium L2 mainnet.',
    deliverables: [
      'Deploy DexFeeRouterWrapper.sol with a 1.00% hard fee cap',
      'Read ALPEN.balanceOf() for the 20%, 40%, and 60% fee tiers',
      'Waive the wrapper fee on Montra 3/3 pairs, and pay WHYPE and USDC rebates by pull',
    ],
  },
  {
    phase: '2',
    timeframe: 'Q2 · Automation',
    status: 'In Engineering',
    title: 'Keeper Automation & On-Chain Indexing',
    summary:
      'Automate buyback-and-burn reserve execution and replace static quotes with live Elysium RPC pool & event indexing.',
    deliverables: [
      'Open-source buyback keeper with a minimum-output slippage check',
      'Index SwapExecutedWithFee and RebateClaimed events',
      'Price HYPE, USDC, and ALPEN from live AMM reserves',
    ],
  },
  {
    phase: '3',
    timeframe: 'Q3 · Liquidity Expansion',
    status: 'Planned',
    title: 'Multi-Pool Routing & Montra Partner Registry',
    summary:
      'Expand wrapper routing across additional Elysium DEX pools while onboarding partner 3/3 launchpad tokens.',
    deliverables: [
      'Route multi-hop paths across Elysium Uniswap V2 and V3 pools',
      'Allowlist partner Montra.xyz tokens that skip the wrapper fee',
      'Support EIP-2612 permit where the token implements it',
    ],
  },
  {
    phase: '4',
    timeframe: 'Q4+ · Decentralization',
    status: 'Future',
    title: 'Security Audits, Timelock & Ecosystem SDK',
    summary:
      'Harden protocol administration under timelocked multisig governance and publish a lightweight routing SDK.',
    deliverables: [
      'Independent Solidity audit and public verification',
      '48-hour timelock and a multisig for the router and fee setters',
      'TypeScript quote and swap SDK for other Elysium apps',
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
            What we plan to ship for the fee router and the ALPEN buyback on Elysium L2.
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
