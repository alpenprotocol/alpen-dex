import { useEffect, useMemo, useState } from 'react';
import { AnimatedNumber } from './AnimatedNumber';
import { fetchHypeCandles, fetchKntqCandles, type HypeCandle } from '../lib/live-market';

export type ChartPairId = 'HYPE_USDC' | 'KNTQ_USD' | 'ALPEN_USDC' | 'ALPEN_HYPE';
type TimeframeId = '1H' | '24H' | '7D' | '30D';
type ChartType = 'AREA' | 'CANDLES';

interface PriceChartPanelProps {
  hypePriceUsd: number | null;
  alpenPriceUsd: number | null;
  kntqPriceUsd: number | null;
}

interface CandlePoint {
  index: number;
  timeLabel: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

const TIMEFRAMES = {
  '1H': { interval: '1m', span: 60 * 60 * 1000 },
  '24H': { interval: '15m', span: 24 * 60 * 60 * 1000 },
  '7D': { interval: '1h', span: 7 * 24 * 60 * 60 * 1000 },
  '30D': { interval: '4h', span: 30 * 24 * 60 * 60 * 1000 },
} as const;

function toPoints(candles: HypeCandle[], timeframe: TimeframeId, volumeIsBase = true): CandlePoint[] {
  return candles.map((candle, index) => {
    const ts = new Date(candle.t);
    const timeLabel =
      timeframe === '1H' || timeframe === '24H'
        ? ts.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
        : ts.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return {
      index,
      timeLabel,
      open: candle.o,
      high: candle.h,
      low: candle.l,
      close: candle.c,
      volume: volumeIsBase ? candle.v * candle.c : candle.v,
    };
  });
}

const KNTQ_FRAMES = {
  '1H': { timeframe: 'minute', aggregate: 1, limit: 60 },
  '24H': { timeframe: 'minute', aggregate: 15, limit: 96 },
  '7D': { timeframe: 'hour', aggregate: 1, limit: 168 },
  '30D': { timeframe: 'hour', aggregate: 4, limit: 180 },
} as const;

export function PriceChartPanel({ hypePriceUsd, alpenPriceUsd, kntqPriceUsd }: PriceChartPanelProps) {
  const [pair, setPair] = useState<ChartPairId>('HYPE_USDC');
  const [timeframe, setTimeframe] = useState<TimeframeId>('24H');
  const [chartType, setChartType] = useState<ChartType>('AREA');
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [candles, setCandles] = useState<HypeCandle[]>([]);
  const [feed, setFeed] = useState<'live' | 'wait'>('wait');

  useEffect(() => {
    let dead = false;
    const load = async () => {
      if (pair !== 'HYPE_USDC' && pair !== 'KNTQ_USD') return;
      const end = Date.now();
      try {
        const rows =
          pair === 'HYPE_USDC'
            ? await fetchHypeCandles(TIMEFRAMES[timeframe].interval, end - TIMEFRAMES[timeframe].span, end)
            : await fetchKntqCandles(KNTQ_FRAMES[timeframe].timeframe, KNTQ_FRAMES[timeframe].aggregate, KNTQ_FRAMES[timeframe].limit);
        if (dead || rows.length === 0) return;
        setCandles(rows);
        setFeed('live');
      } catch {
        if (!dead) setFeed('wait');
      }
    };
    setCandles([]);
    setFeed('wait');
    void load();
    const timer = window.setInterval(load, 20_000);
    return () => {
      dead = true;
      window.clearInterval(timer);
    };
  }, [timeframe, pair]);

  const series = useMemo(() => {
    if (pair !== 'HYPE_USDC' && pair !== 'KNTQ_USD') return [];
    const spot = pair === 'HYPE_USDC' ? hypePriceUsd : kntqPriceUsd;
    const points = toPoints(candles, timeframe, pair === 'HYPE_USDC');
    if (points.length === 0 || spot == null) return points;
    const last = points[points.length - 1];
    points[points.length - 1] = {
      ...last,
      close: spot,
      high: Math.max(last.high, spot),
      low: Math.min(last.low, spot),
    };
    return points;
  }, [candles, pair, hypePriceUsd, kntqPriceUsd, timeframe]);

  const decimals = pair === 'HYPE_USDC' ? 2 : 4;
  const spot =
    pair === 'HYPE_USDC'
      ? hypePriceUsd
      : pair === 'KNTQ_USD'
        ? kntqPriceUsd
        : pair === 'ALPEN_USDC'
          ? alpenPriceUsd
          : hypePriceUsd != null && alpenPriceUsd != null
            ? alpenPriceUsd / hypePriceUsd
            : null;
  const firstOpen = series[0]?.open ?? null;
  const latest = series[series.length - 1] ?? null;
  const activePoint = hoverIndex !== null && series[hoverIndex] ? series[hoverIndex] : latest;

  const periodHigh = useMemo(() => (series.length ? Math.max(...series.map((p) => p.high)) : null), [series]);
  const periodLow = useMemo(() => (series.length ? Math.min(...series.map((p) => p.low)) : null), [series]);
  const periodVol = useMemo(() => series.reduce((acc, p) => acc + p.volume, 0), [series]);
  const maxVol = useMemo(() => Math.max(...series.map((p) => p.volume), 1), [series]);

  const pctChange = firstOpen != null && latest && firstOpen > 0 ? ((latest.close - firstOpen) / firstOpen) * 100 : null;
  const isPositive = (pctChange ?? 0) >= 0;
  const strokeColor = isPositive ? '#34D399' : '#FB7185';

  // SVG Coordinate Geometry
  const svgWidth = 860;
  const svgHeight = 280;
  const padLeft = 12;
  const padRight = 78;
  const padTop = 18;
  const padBottom = 34;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const yMin = (periodLow ?? 1) * 0.992;
  const yMax = (periodHigh ?? 1) * 1.008;
  const ySpan = Math.max(yMax - yMin, 1e-8);

  const toX = (idx: number) =>
    padLeft + (series.length > 1 ? (idx / (series.length - 1)) * plotW : plotW / 2);
  const toY = (price: number) => padTop + ((yMax - price) / ySpan) * (plotH * 0.82);

  const linePath = useMemo(() => {
    return series
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(2)} ${toY(p.close).toFixed(2)}`)
      .join(' ');
  }, [series, yMax, ySpan]);

  const areaPath = useMemo(() => {
    if (series.length === 0) return '';
    const bottomY = padTop + plotH * 0.84;
    return `${linePath} L ${toX(series.length - 1).toFixed(2)} ${bottomY} L ${toX(0).toFixed(2)} ${bottomY} Z`;
  }, [linePath, series.length, plotH]);

  const yTicks = useMemo(() => {
    return [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const price = yMax - t * ySpan;
      const y = padTop + t * (plotH * 0.82);
      return { price, y };
    });
  }, [yMax, ySpan, plotH]);

  const handlePointerMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * svgWidth;
    const clampedX = Math.max(padLeft, Math.min(padLeft + plotW, relX));
    const idx = Math.round(((clampedX - padLeft) / plotW) * (series.length - 1));
    setHoverIndex(Math.max(0, Math.min(series.length - 1, idx)));
  };

  const pairDisplayLabel =
    pair === 'HYPE_USDC' ? 'HYPE / USDC' : pair === 'KNTQ_USD' ? 'KNTQ / USD' : pair === 'ALPEN_USDC' ? 'ALPEN / USDC' : 'ALPEN / HYPE';

  return (
    <section id="market" className="space-y-4 pt-4">
      <div className="border border-zinc-800 rounded-xl bg-[#0C0F14]/78 backdrop-blur-md overflow-hidden">
        {/* Top Market Header */}
        <div className="px-5 py-4 border-b border-zinc-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-6">
            {/* Pair Switcher */}
            <div className="inline-flex items-center gap-1 p-1 bg-zinc-900 border border-zinc-800 rounded-lg">
              {(
                [
                  { id: 'HYPE_USDC', label: 'HYPE / USDC' },
                  { id: 'KNTQ_USD', label: 'KNTQ / USD' },
                  { id: 'ALPEN_USDC', label: 'ALPEN / USDC' },
                  { id: 'ALPEN_HYPE', label: 'ALPEN / HYPE' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPair(item.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    pair === item.id ? 'bg-zinc-800 text-zinc-50' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Spot Price & Change */}
            <div className="flex items-baseline gap-3">
              <div className="text-xl sm:text-2xl font-semibold text-zinc-50">
                {spot == null ? (
                  <span className="font-mono text-zinc-500">—</span>
                ) : (
                  <AnimatedNumber
                    value={spot}
                    decimals={decimals}
                    prefix={pair === 'ALPEN_HYPE' ? '' : '$'}
                    suffix={pair === 'ALPEN_HYPE' ? ' HYPE' : ''}
                  />
                )}
              </div>
              {pctChange != null ? (
                <span
                  className={`text-xs font-mono tabular-nums font-medium ${
                    isPositive ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {isPositive ? '+' : ''}
                  {pctChange.toFixed(2)}% ({timeframe})
                </span>
              ) : (
                <span className="text-xs font-mono text-zinc-500">No live market</span>
              )}
              <span className="font-mono text-[11px] text-zinc-500">
                {pair === 'HYPE_USDC'
                  ? feed === 'live'
                    ? 'Hyperliquid'
                    : 'Connecting'
                  : pair === 'KNTQ_USD'
                    ? feed === 'live'
                      ? 'Elysium'
                      : 'Connecting'
                    : 'No pool'}
              </span>
            </div>
          </div>

          {/* Timeframe & Chart Type Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-1 bg-zinc-900 border border-zinc-800 rounded-lg">
              {(['1H', '24H', '7D', '30D'] as const).map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeframe(tf)}
                  className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    timeframe === tf ? 'bg-zinc-800 text-zinc-50' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-zinc-900 border border-zinc-800 rounded-lg">
              {(['AREA', 'CANDLES'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setChartType(type)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    chartType === type ? 'bg-zinc-800 text-emerald-400' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {type === 'AREA' ? 'Area' : 'Candles'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* OHLCV Crosshair Readout Strip */}
        <div className="px-5 py-2.5 border-b border-zinc-800/70 bg-[#0A0D12] flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-400">
          <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
            <span className="text-zinc-200 font-medium">{pairDisplayLabel}</span>
            <span aria-hidden="true">·</span>
            <span>Time: {activePoint?.timeLabel ?? '—'}</span>
            <span aria-hidden="true">·</span>
            <span>O: {activePoint ? activePoint.open.toFixed(decimals) : '—'}</span>
            <span>H: {activePoint ? activePoint.high.toFixed(decimals) : '—'}</span>
            <span>L: {activePoint ? activePoint.low.toFixed(decimals) : '—'}</span>
            <span>C: {activePoint ? activePoint.close.toFixed(decimals) : '—'}</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-zinc-400">
            <span>24h High: {periodHigh == null ? '—' : periodHigh.toFixed(decimals)}</span>
            <span aria-hidden="true">·</span>
            <span>24h Low: {periodLow == null ? '—' : periodLow.toFixed(decimals)}</span>
            <span aria-hidden="true">·</span>
            <span>Vol: ${Math.round(periodVol).toLocaleString('en-US')}</span>
          </div>
        </div>

        {/* Interactive SVG Chart Canvas */}
        <div className="p-4 bg-[#07090C]/70">
          {series.length === 0 ? (
            <div className="flex h-[260px] sm:h-[290px] items-center justify-center px-6 text-center text-sm text-zinc-500">
              {pair === 'HYPE_USDC'
                ? 'Waiting for the live Hyperliquid print.'
                : pair === 'KNTQ_USD'
                  ? 'Waiting for the live KNTQ print.'
                  : 'ALPEN has no live pool. This pair stays blank instead of using a sample price.'}
            </div>
          ) : (
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full h-[260px] sm:h-[290px] select-none overflow-visible"
            onMouseMove={handlePointerMove}
            onMouseLeave={() => setHoverIndex(null)}
            role="img"
            aria-label={`${pairDisplayLabel} ${timeframe} price chart`}
          >
            <defs>
              <linearGradient id="alpenAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
                <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Horizontal Gridlines & Right Price Labels */}
            {yTicks.map((tick, idx) => (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={tick.y}
                  x2={padLeft + plotW}
                  y2={tick.y}
                  stroke="rgba(255,255,255,0.06)"
                  strokeDasharray="3 4"
                />
                <text
                  x={padLeft + plotW + 10}
                  y={tick.y + 4}
                  fill="#71717A"
                  fontSize="11"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {tick.price.toFixed(decimals)}
                </text>
              </g>
            ))}

            {/* Volume Bars along bottom */}
            {series.map((p, idx) => {
              const barW = Math.max(4, (plotW / series.length) * 0.56);
              const x = toX(idx) - barW / 2;
              const barMaxH = plotH * 0.16;
              const barH = (p.volume / maxVol) * barMaxH;
              const baseY = padTop + plotH;
              const bullish = p.close >= p.open;
              return (
                <rect
                  key={`vol-${idx}`}
                  x={x}
                  y={baseY - barH}
                  width={barW}
                  height={barH}
                  rx={1}
                  fill={bullish ? 'rgba(52, 211, 153, 0.22)' : 'rgba(251, 113, 133, 0.22)'}
                />
              );
            })}

            {/* Area or Candlestick Series */}
            {chartType === 'AREA' ? (
              <>
                <path d={areaPath} fill="url(#alpenAreaGrad)" />
                <path
                  d={linePath}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </>
            ) : (
              series.map((p, idx) => {
                const candleW = Math.max(5, (plotW / series.length) * 0.58);
                const cx = toX(idx);
                const yOpen = toY(p.open);
                const yClose = toY(p.close);
                const yHigh = toY(p.high);
                const yLow = toY(p.low);
                const bullish = p.close >= p.open;
                const color = bullish ? '#34D399' : '#FB7185';
                const bodyTop = Math.min(yOpen, yClose);
                const bodyH = Math.max(2, Math.abs(yClose - yOpen));

                return (
                  <g key={`candle-${idx}`}>
                    <line x1={cx} y1={yHigh} x2={cx} y2={yLow} stroke={color} strokeWidth="1.2" />
                    <rect
                      x={cx - candleW / 2}
                      y={bodyTop}
                      width={candleW}
                      height={bodyH}
                      rx={1}
                      fill={color}
                    />
                  </g>
                );
              })
            )}

            {/* X-Axis Timestamps */}
            {series
              .filter((_, i) => i % 7 === 0 || i === series.length - 1)
              .map((p) => (
                <text
                  key={`ts-${p.index}`}
                  x={toX(p.index)}
                  y={svgHeight - 6}
                  textAnchor="middle"
                  fill="#71717A"
                  fontSize="10.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {p.timeLabel}
                </text>
              ))}

            {/* Hover Crosshair & Highlight Dot */}
            {hoverIndex !== null && series[hoverIndex] && (
              <g pointerEvents="none">
                <line
                  x1={toX(hoverIndex)}
                  y1={padTop}
                  x2={toX(hoverIndex)}
                  y2={padTop + plotH}
                  stroke="rgba(255,255,255,0.22)"
                  strokeDasharray="3 3"
                />
                <line
                  x1={padLeft}
                  y1={toY(series[hoverIndex].close)}
                  x2={padLeft + plotW}
                  y2={toY(series[hoverIndex].close)}
                  stroke="rgba(255,255,255,0.18)"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={toX(hoverIndex)}
                  cy={toY(series[hoverIndex].close)}
                  r={4.5}
                  fill={strokeColor}
                  stroke="#07090C"
                  strokeWidth="2"
                />
              </g>
            )}
          </svg>
          )}
        </div>
      </div>
    </section>
  );
}
