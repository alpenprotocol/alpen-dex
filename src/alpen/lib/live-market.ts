const INFO = 'https://api.hyperliquid.xyz/info';
const KNTQ = '0xe45a355d9e9cAd2aD85F2d03E3eE3102A036acF0';
const KNTQ_POOL = '0xa3f234a829d1c4a980e9776ccddf4b0c12070e03a0558d1eed2e9c0090d3cd7a';

export interface HypeCandle {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

async function postInfo(body: unknown) {
  const res = await fetch(INFO, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Hyperliquid ${res.status}`);
  return res.json();
}

export async function fetchHypeMid() {
  const data = (await postInfo({ type: 'allMids' })) as Record<string, string>;
  const mid = Number(data.HYPE);
  if (!Number.isFinite(mid) || mid <= 0) throw new Error('HYPE mid missing');
  return mid;
}

/** Real ALPEN print only. Unrelated tokens that merely share the ticker are ignored. */
export async function fetchAlpenUsd() {
  const res = await fetch('https://api.dexscreener.com/latest/dex/search?q=ALPEN');
  if (!res.ok) return null;
  const data = (await res.json()) as {
    pairs?: Array<{
      chainId?: string;
      priceUsd?: string;
      liquidity?: { usd?: number };
      baseToken?: { symbol?: string };
    }>;
  };
  const allowed = new Set(['elysium', 'hyperliquid', 'hyperevm']);
  const live = (data.pairs ?? [])
    .map((pair) => ({
      chain: String(pair.chainId ?? '').toLowerCase(),
      symbol: String(pair.baseToken?.symbol ?? '').toUpperCase(),
      price: Number(pair.priceUsd),
      liquidity: Number(pair.liquidity?.usd ?? 0),
    }))
    .filter(
      (pair) =>
        pair.symbol === 'ALPEN' &&
        allowed.has(pair.chain) &&
        pair.liquidity >= 1_000 &&
        Number.isFinite(pair.price) &&
        pair.price > 0,
    )
    .sort((a, b) => b.liquidity - a.liquidity);
  return live[0]?.price ?? null;
}

export async function fetchHypeCandles(interval: string, startTime: number, endTime: number) {
  const data = (await postInfo({
    type: 'candleSnapshot',
    req: { coin: 'HYPE', interval, startTime, endTime },
  })) as Array<Record<string, string | number>>;
  return data.map((row) => ({
    t: Number(row.t),
    o: Number(row.o),
    h: Number(row.h),
    l: Number(row.l),
    c: Number(row.c),
    v: Number(row.v),
  }));
}

export async function fetchKntqUsd() {
  const res = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${KNTQ}`);
  if (!res.ok) throw new Error(`Dexscreener ${res.status}`);
  const data = (await res.json()) as {
    pairs?: Array<{
      chainId?: string;
      priceUsd?: string;
      liquidity?: { usd?: number };
      baseToken?: { symbol?: string };
    }>;
  };
  const live = (data.pairs ?? [])
    .map((pair) => ({
      chain: String(pair.chainId ?? '').toLowerCase(),
      symbol: String(pair.baseToken?.symbol ?? '').toUpperCase(),
      price: Number(pair.priceUsd),
      liquidity: Number(pair.liquidity?.usd ?? 0),
    }))
    .filter(
      (pair) =>
        pair.chain === 'elysium' &&
        pair.symbol === 'KNTQ' &&
        pair.liquidity > 0 &&
        Number.isFinite(pair.price) &&
        pair.price > 0,
    )
    .sort((a, b) => b.liquidity - a.liquidity);
  if (!live[0]) throw new Error('KNTQ mid missing');
  return live[0].price;
}

export async function fetchKntqCandles(timeframe: 'minute' | 'hour', aggregate: number, limit: number) {
  const url = `https://api.geckoterminal.com/api/v2/networks/elysium/pools/${KNTQ_POOL}/ohlcv/${timeframe}?aggregate=${aggregate}&limit=${limit}`;
  const res = await fetch(url, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`GeckoTerminal ${res.status}`);
  const data = (await res.json()) as { data?: { attributes?: { ohlcv_list?: number[][] } } };
  const rows = data.data?.attributes?.ohlcv_list ?? [];
  return rows
    .map((row) => ({
      t: Number(row[0]) * 1000,
      o: Number(row[1]),
      h: Number(row[2]),
      l: Number(row[3]),
      c: Number(row[4]),
      v: Number(row[5]) * Number(row[4]),
    }))
    .filter((row) => row.c > 0)
    .reverse();
}
