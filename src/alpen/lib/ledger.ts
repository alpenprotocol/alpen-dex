import type { SwapPairId } from '../hooks/useRabbyProtocol';

export interface ExecutionReceipt {
  amountIn: number;
  amountOut: number;
  inAsset: string;
  outAsset: string;
  feeBps: number;
  discountBps: number;
  feeAmount: number;
  feeAsset: string;
  savedAmount: number;
  rebateAmount: number;
  rebateAsset: string;
  buybackAmount: number;
  treasuryAmount: number;
  transferTax: number;
  feeWaived: boolean;
  inUsd: number;
  outUsd: number;
  feeUsd: number;
  rebateUsd: number;
  savedUsd: number;
  tierName: string;
}

export interface ClaimSettlement {
  amount: number;
  asset: string;
  usd: number;
}

export function assetUsd(asset: string, amount: number, hypePrice: number, alpenPrice: number, kntqPrice = 0) {
  if (asset === 'USDC') return amount;
  if (asset === 'HYPE' || asset === 'WHYPE') return amount * hypePrice;
  if (asset === 'ALPEN') return amount * alpenPrice;
  if (asset === 'KNTQ') return amount * kntqPrice;
  return 0;
}

export function buildSwapReceipt(input: {
  pair: SwapPairId;
  amountIn: number;
  amountOut: number;
  feeBps: number;
  discountBps: number;
  feeAmount: number;
  savedAmount: number;
  rebateAmount: number;
  buybackAmount: number;
  treasuryAmount: number;
  transferTax: number;
  feeWaived: boolean;
  tierName: string;
  hypePrice: number;
  alpenPrice: number;
  kntqPrice: number;
}): ExecutionReceipt {
  const [rawIn, rawOut] = input.pair.split('_');
  const inAsset = rawIn;
  const outAsset = rawOut;
  const feeAsset = inAsset === 'HYPE' ? 'WHYPE' : inAsset;
  const rebateAsset = feeAsset;
  return {
    amountIn: input.amountIn,
    amountOut: input.amountOut,
    inAsset,
    outAsset,
    feeBps: input.feeBps,
    discountBps: input.discountBps,
    feeAmount: input.feeAmount,
    feeAsset,
    savedAmount: input.savedAmount,
    rebateAmount: input.rebateAmount,
    rebateAsset,
    buybackAmount: input.buybackAmount,
    treasuryAmount: input.treasuryAmount,
    transferTax: input.transferTax,
    feeWaived: input.feeWaived,
    inUsd: assetUsd(inAsset, input.amountIn, input.hypePrice, input.alpenPrice, input.kntqPrice),
    outUsd: assetUsd(outAsset, input.amountOut, input.hypePrice, input.alpenPrice, input.kntqPrice),
    feeUsd: assetUsd(feeAsset, input.feeAmount, input.hypePrice, input.alpenPrice, input.kntqPrice),
    rebateUsd: assetUsd(rebateAsset, input.rebateAmount, input.hypePrice, input.alpenPrice, input.kntqPrice),
    savedUsd: assetUsd(feeAsset, input.savedAmount, input.hypePrice, input.alpenPrice, input.kntqPrice),
    tierName: input.tierName,
  };
}

export function fmtAmt(value: number, digits = 4) {
  return value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: digits });
}

export function fmtUsd(value: number) {
  const sign = value < 0 ? '-' : '';
  return `${sign}$${Math.abs(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
