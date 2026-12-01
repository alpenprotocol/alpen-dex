import { useMemo, useState } from 'react';
import type { ProtocolTxRecord } from '../hooks/useRabbyProtocol';
import { fmtAmt, fmtUsd } from '../lib/ledger';

function Row({ label, value, tone = 'text-zinc-100' }: { label: string; value: string; tone?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 text-sm">
      <span className="text-zinc-500">{label}</span>
      <span className={`font-mono tabular-nums text-right ${tone}`}>{value}</span>
    </div>
  );
}

export function ExecutionLedger({ history }: { history: ProtocolTxRecord[] }) {
  const swaps = useMemo(() => history.filter((item) => item.type === 'SWAP' && item.receipt), [history]);
  const [openId, setOpenId] = useState<string | null>(swaps[0]?.id ?? null);
  const open = swaps.find((item) => item.id === openId) ?? swaps[0];
  const slip = open?.receipt;

  const totals = useMemo(() => {
    let feeUsd = 0;
    let savedUsd = 0;
    let rebateUsd = 0;
    let claimedUsd = 0;
    let swapDelta = 0;
    for (const item of history) {
      if (item.receipt) {
        feeUsd += item.receipt.feeUsd;
        savedUsd += item.receipt.savedUsd;
        rebateUsd += item.receipt.rebateUsd;
        swapDelta += item.receipt.outUsd - item.receipt.inUsd;
      }
      if (item.settlement) claimedUsd += item.settlement.usd;
    }
    return {
      feeUsd,
      savedUsd,
      rebateUsd,
      claimedUsd,
      pendingUsd: rebateUsd - claimedUsd,
      netCostUsd: feeUsd - claimedUsd,
      realizedUsd: swapDelta + claimedUsd,
      swapDelta,
    };
  }, [history]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 lg:grid-cols-2">
        <section className="rounded-xl border border-zinc-800 bg-[#0C0F14]/78 p-5">
          <p className="font-mono text-[11px] tracking-[0.16em] text-emerald-400">REBATE & NET COST</p>
          <h3 className="mt-1 text-lg font-semibold text-zinc-50">Net cost after the discount and claims</h3>
          <div className="mt-4 space-y-2.5">
            <Row label="Wrapper fee charged" value={fmtUsd(totals.feeUsd)} />
            <Row label="Saved by tier or waiver" value={fmtUsd(totals.savedUsd)} tone="text-emerald-300" />
            <Row label="Rebate accrued" value={fmtUsd(totals.rebateUsd)} tone="text-emerald-300" />
            <Row label="Rebate claimed" value={fmtUsd(totals.claimedUsd)} tone="text-emerald-300" />
            <Row
              label="Still unclaimed"
              value={fmtUsd(totals.pendingUsd)}
              tone={totals.pendingUsd > 0 ? 'text-amber-300' : 'text-zinc-300'}
            />
            <div className="border-t border-zinc-800 pt-2.5">
              <Row
                label="Net cost (fee − claimed)"
                value={fmtUsd(totals.netCostUsd)}
                tone={totals.netCostUsd > 0 ? 'text-amber-200' : 'text-emerald-300'}
              />
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-zinc-800 bg-[#0C0F14]/78 p-5">
          <p className="font-mono text-[11px] tracking-[0.16em] text-emerald-400">REALIZED DELTA</p>
          <h3 className="mt-1 text-lg font-semibold text-zinc-50">PnL from swaps and claims</h3>
          <p className={`mt-3 font-mono text-3xl tabular-nums ${totals.realizedUsd >= 0 ? 'text-emerald-300' : 'text-amber-200'}`}>
            {fmtUsd(totals.realizedUsd)}
          </p>
          <div className="mt-4 space-y-2.5">
            <Row label="Swap value out − value in" value={fmtUsd(totals.swapDelta)} />
            <Row label="Rebates pulled to wallet" value={fmtUsd(totals.claimedUsd)} tone="text-emerald-300" />
          </div>
          <p className="mt-4 text-xs leading-relaxed text-zinc-500">
            Marked at the price when each row was written. Unclaimed rebates stay out of this number until you claim them.
          </p>
        </section>
      </div>

      <section className="rounded-xl border border-zinc-800 bg-[#0C0F14]/78 p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] tracking-[0.16em] text-emerald-400">EXECUTION RECEIPT</p>
            <h3 className="mt-1 text-lg font-semibold text-zinc-50">Execution receipt</h3>
          </div>
          {swaps.length > 1 ? (
            <label className="text-xs text-zinc-500">
              Swap
              <select
                value={open?.id ?? ''}
                onChange={(event) => setOpenId(event.target.value)}
                className="ml-2 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs text-zinc-100"
              >
                {swaps.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.pairOrAsset} · {item.amountLabel}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>

        {slip ? (
          <div className="mt-4 grid gap-6 sm:grid-cols-2">
            <div className="space-y-2.5">
              <Row label="Paid" value={`${fmtAmt(slip.amountIn)} ${slip.inAsset}`} />
              <Row label="Received" value={`${fmtAmt(slip.amountOut)} ${slip.outAsset}`} />
              <Row
                label="Wrapper fee"
                value={slip.feeWaived ? 'Waived' : `${(slip.feeBps / 100).toFixed(2)}% · ${fmtAmt(slip.feeAmount)} ${slip.feeAsset}`}
              />
              <Row label="Tier" value={slip.tierName} />
              <Row label="Discount kept" value={`${fmtAmt(slip.savedAmount)} ${slip.feeAsset}`} tone="text-emerald-300" />
              {slip.transferTax > 0 ? <Row label="Transfer tax in" value={fmtAmt(slip.transferTax)} /> : null}
            </div>
            <div className="space-y-2.5">
              <Row label="Rebate share" value={`${fmtAmt(slip.rebateAmount)} ${slip.rebateAsset}`} tone="text-emerald-300" />
              <Row label="Buyback share" value={`${fmtAmt(slip.buybackAmount)} ${slip.feeAsset}`} />
              <Row label="Treasury share" value={`${fmtAmt(slip.treasuryAmount)} ${slip.feeAsset}`} />
              <Row label="Value in" value={fmtUsd(slip.inUsd)} />
              <Row label="Value out" value={fmtUsd(slip.outUsd)} />
              <Row
                label="This swap"
                value={fmtUsd(slip.outUsd - slip.inUsd)}
                tone={slip.outUsd - slip.inUsd >= 0 ? 'text-emerald-300' : 'text-amber-200'}
              />
            </div>
          </div>
        ) : (
          <p className="mt-4 text-sm text-zinc-500">Swap once and the receipt lands here.</p>
        )}
        {open ? (
          <p className="mt-4 font-mono text-[11px] text-zinc-500">
            {open.txHash} · block #{open.blockNumber.toLocaleString('en-US')} · {open.timestamp}
          </p>
        ) : null}
      </section>
    </div>
  );
}
