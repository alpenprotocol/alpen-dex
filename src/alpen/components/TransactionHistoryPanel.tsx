import { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, Search } from 'lucide-react';
import { ELYSIUM_NETWORK } from '../config/protocolConfig';
import { ExecutionLedger } from './ExecutionLedger';
import type { ProtocolTxRecord } from '../hooks/useRabbyProtocol';

interface TransactionHistoryPanelProps {
  txHistory: ProtocolTxRecord[];
}

export function TransactionHistoryPanel({ txHistory }: TransactionHistoryPanelProps) {
  const [filterType, setFilterType] = useState<'ALL' | 'SWAP' | 'CLAIM' | 'BUYBACK_BURN'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const explorerBase = ELYSIUM_NETWORK.blockExplorerUrls[0] || 'https://explorer.elysium.network';

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return txHistory.filter((item) => {
      const matchesType = filterType === 'ALL' || item.type === filterType;
      if (!matchesType) return false;
      if (!q) return true;
      return (
        item.pairOrAsset.toLowerCase().includes(q) ||
        item.fullHash.toLowerCase().includes(q) ||
        item.txHash.toLowerCase().includes(q) ||
        item.amountLabel.toLowerCase().includes(q) ||
        item.feeLabel.toLowerCase().includes(q)
      );
    });
  }, [filterType, searchQuery, txHistory]);

  const handleCopyHash = async (id: string, fullHash: string) => {
    try {
      await navigator.clipboard.writeText(fullHash);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <section id="history" className="space-y-6 pt-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-50">
            Transaction History
          </h2>
          <p className="text-sm text-zinc-400">
            Complete audit trail of swaps, pull-payment rebate claims, and buyback-burn settlements on Elysium L2.
          </p>
        </div>

        <div className="text-xs font-mono tabular-nums text-zinc-400">
          {filteredHistory.length} of {txHistory.length} records
        </div>
      </div>

      <ExecutionLedger history={txHistory} />

      <div className="border border-zinc-800 rounded-xl bg-[#0C0F14]/78 backdrop-blur-md overflow-hidden">
        {/* Filter & Search Toolbar */}
        <div className="px-5 py-4 border-b border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-zinc-900 border border-zinc-800 rounded-lg self-start">
            {[
              { id: 'ALL', label: 'All Activity' },
              { id: 'SWAP', label: 'Swaps' },
              { id: 'CLAIM', label: 'Rebate Claims' },
              { id: 'BUYBACK_BURN', label: 'Buyback & Burn' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id as typeof filterType)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterType === tab.id ? 'bg-zinc-800 text-zinc-50' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pair, hash, or asset..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-400"
            />
          </div>
        </div>

        {/* High-Density Tabular Ledger */}
        {filteredHistory.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-2">
            <p className="text-sm font-medium text-zinc-200">No matching transactions found</p>
            <p className="text-xs text-zinc-500">
              Try clearing your search query or switching to All Activity.
            </p>
            {(filterType !== 'ALL' || searchQuery.trim() !== '') && (
              <button
                type="button"
                onClick={() => {
                  setFilterType('ALL');
                  setSearchQuery('');
                }}
                className="mt-2 px-3 py-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800 bg-[#11151C] text-xs font-medium text-zinc-500">
                  <th className="py-2.5 px-4">Block</th>
                  <th className="py-2.5 px-4">Action</th>
                  <th className="py-2.5 px-4">Pair / Asset</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                  <th className="py-2.5 px-4">Fee Applied</th>
                  <th className="py-2.5 px-4">Rebate / Settlement</th>
                  <th className="py-2.5 px-4">Tx Hash</th>
                  <th className="py-2.5 px-4 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80 text-xs">
                {filteredHistory.map((tx) => (
                  <tr key={tx.id} className="hover:bg-zinc-900/60 transition-colors">
                    <td className="py-3 px-4 font-mono tabular-nums text-zinc-500">
                      #{tx.blockNumber.toLocaleString('en-US')}
                    </td>
                    <td className="py-3 px-4 font-mono font-medium">
                      <span
                        className={
                          tx.type === 'SWAP'
                            ? 'text-emerald-400'
                            : tx.type === 'BUYBACK_BURN'
                              ? 'text-cyan-400'
                              : 'text-zinc-200'
                        }
                      >
                        {tx.type}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-medium text-zinc-100 whitespace-nowrap">{tx.pairOrAsset}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-100 whitespace-nowrap">
                      {tx.amountLabel}
                    </td>
                    <td className="py-3 px-4 text-zinc-400 whitespace-nowrap">{tx.feeLabel}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-zinc-300 whitespace-nowrap">
                      {tx.rebateLabel}
                    </td>
                    <td className="py-3 px-4 font-mono text-zinc-400 whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <span>{tx.txHash}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyHash(tx.id, tx.fullHash)}
                          aria-label={`Copy transaction hash ${tx.txHash}`}
                          className="text-zinc-500 hover:text-zinc-200 transition-colors cursor-pointer"
                        >
                          {copiedId === tx.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        {tx.mode === 'ON-CHAIN' && (
                          <a
                            href={`${explorerBase}/tx/${tx.fullHash}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="View transaction on Elysium explorer"
                            className="text-zinc-500 hover:text-emerald-400 transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right text-zinc-500 whitespace-nowrap">
                      {tx.timestamp} · {tx.status === 'CONFIRMED' ? 'Confirmed' : 'Simulated'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
