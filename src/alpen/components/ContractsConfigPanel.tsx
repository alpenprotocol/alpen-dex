import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import {
  ELYSIUM_CHAIN_ID,
  KNTQ_ADDRESS,
  ROUTER_WRAPPER_ADDRESS,
  RPC_URL,
  TOKEN_ADDRESS,
  USDC_ADDRESS,
  WHYPE_ADDRESS,
  isConfiguredAddress,
} from '../config/protocolConfig';
import { CONTRACT_FILES } from '../data/contractsData';

export function ContractsConfigPanel() {
  const [activeFileId, setActiveFileId] = useState<'fee-wrapper' | 'montra-interfaces'>('fee-wrapper');
  const [copied, setCopied] = useState(false);

  const activeFile = CONTRACT_FILES.find((f) => f.id === activeFileId) ?? CONTRACT_FILES[1];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([activeFile.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = activeFile.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const configRows = [
    {
      label: 'ALPEN token',
      value: TOKEN_ADDRESS,
      configured: isConfiguredAddress(TOKEN_ADDRESS),
    },
    {
      label: 'DexFeeRouterWrapper',
      value: ROUTER_WRAPPER_ADDRESS,
      configured: isConfiguredAddress(ROUTER_WRAPPER_ADDRESS),
    },
    {
      label: 'WHYPE',
      value: WHYPE_ADDRESS,
      configured: isConfiguredAddress(WHYPE_ADDRESS),
    },
    {
      label: 'USDC',
      value: USDC_ADDRESS,
      configured: isConfiguredAddress(USDC_ADDRESS),
    },
    {
      label: 'KNTQ',
      value: KNTQ_ADDRESS,
      configured: isConfiguredAddress(KNTQ_ADDRESS),
    },
    {
      label: 'RPC_URL (Elysium L2)',
      value: RPC_URL,
      configured: true,
    },
    {
      label: 'ELYSIUM_CHAIN_ID',
      value: String(ELYSIUM_CHAIN_ID),
      configured: true,
    },
  ];

  return (
    <section id="contracts" className="space-y-6 pt-10 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-50">
            Deployment Config &amp; Smart Contracts
          </h2>
          <p className="text-sm text-zinc-400">
            Official Elysium addresses. ALPEN is the utility token. DexFeeRouterWrapper is the deployed router.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-zinc-900 border border-zinc-800 rounded-lg self-start sm:self-auto">
          {CONTRACT_FILES.map((file) => (
            <button
              key={file.id}
              type="button"
              onClick={() => setActiveFileId(file.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeFileId === file.id ? 'bg-zinc-800 text-zinc-50' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {file.filename}
            </button>
          ))}
        </div>
      </div>

      {/* Top-Level Config Variables Summary */}
      <div className="border border-zinc-800 rounded-xl bg-[#0C0F14] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-800 bg-[#11151C] text-xs font-medium text-zinc-500">
                <th className="py-2.5 px-4">Config Variable</th>
                <th className="py-2.5 px-4">Current Value</th>
                <th className="py-2.5 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80 text-xs">
              {configRows.map((row) => (
                <tr key={row.label}>
                  <td className="py-3 px-4 font-mono text-zinc-300">{row.label}</td>
                  <td className="py-3 px-4 font-mono text-zinc-400">{row.value}</td>
                  <td className="py-3 px-4 text-right font-mono">
                    <span className={row.configured ? 'text-emerald-400' : 'text-amber-400'}>
                      {row.configured ? 'Configured' : 'Placeholder (Simulation Mode)'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Contract Source Viewer */}
      <div className="border border-zinc-800 rounded-xl bg-[#0C0F14] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-zinc-400">
            <span className="font-mono text-zinc-200">{activeFile.path}</span>
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            <span>{activeFile.compiler}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Code'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-950 bg-zinc-100 hover:bg-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download {activeFile.filename}</span>
            </button>
          </div>
        </div>

        <div className="max-h-[460px] overflow-auto p-5 bg-[#07090C] font-mono text-xs leading-6 text-zinc-300">
          <pre className="whitespace-pre">{activeFile.code}</pre>
        </div>
      </div>
    </section>
  );
}
