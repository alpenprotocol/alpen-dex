import { useCallback, useEffect, useMemo, useState } from 'react';
import { BrowserProvider, Contract, JsonRpcProvider, formatUnits, parseEther, parseUnits } from 'ethers';
import {
  DEAD_ADDRESS,
  DEX_FEE_ROUTER_WRAPPER_ABI,
  ELYSIUM_CHAIN_ID,
  ELYSIUM_CHAIN_ID_HEX,
  ELYSIUM_NETWORK,
  ERC20_ABI,
  PROTOCOL_TIERS,
  KNTQ_ADDRESS,
  ROUTER_WRAPPER_ADDRESS,
  RPC_URL,
  TOKEN_ADDRESS,
  USDC_ADDRESS,
  UTILITY_TOKEN_ABI,
  WHYPE_ADDRESS,
  isConfiguredAddress,
} from '../config/protocolConfig';
import { buildSwapReceipt, assetUsd, type ClaimSettlement, type ExecutionReceipt } from '../lib/ledger';
import { fetchAlpenUsd, fetchHypeMid, fetchKntqUsd } from '../lib/live-market';

export type SwapPairId = 'HYPE_USDC' | 'USDC_HYPE' | 'HYPE_ALPEN' | 'ALPEN_HYPE' | 'HYPE_KNTQ' | 'KNTQ_HYPE';

export interface ProtocolTxRecord {
  id: string;
  blockNumber: number;
  type: 'SWAP' | 'CLAIM' | 'BUYBACK_BURN';
  pairOrAsset: string;
  amountLabel: string;
  feeLabel: string;
  rebateLabel: string;
  txHash: string;
  fullHash: string;
  status: 'CONFIRMED' | 'SIMULATED';
  timestamp: string;
  mode: 'ON-CHAIN' | 'SIMULATION';
  receipt?: ExecutionReceipt;
  settlement?: ClaimSettlement;
}

interface Eip1193Provider {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
  isRabby?: boolean;
  isMetaMask?: boolean;
}

declare global {
  interface Window {
    ethereum?: Eip1193Provider;
  }
}

const BPS_DENOMINATOR = 10_000;
const MONTRA_TAX_BPS = 300; // 3/3 Montra factory token tax

export function useRabbyProtocol() {
  const contractsConfigured =
    isConfiguredAddress(TOKEN_ADDRESS) && isConfiguredAddress(ROUTER_WRAPPER_ADDRESS);

  // Wallet & network state
  const [account, setAccount] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [walletLabel, setWalletLabel] = useState<'Rabby' | 'MetaMask' | 'Browser Wallet' | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSwitchingNetwork, setIsSwitchingNetwork] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);

  // On-chain / simulated protocol parameters
  const [baseFeeBps, setBaseFeeBps] = useState(30);
  const [rebateShareBps, setRebateShareBps] = useState(4000);
  const [buybackShareBps, setBuybackShareBps] = useState(4000);
  const [treasuryShareBps, setTreasuryShareBps] = useState(2000);
  const [waiveOnUtilityToken, setWaiveOnUtilityToken] = useState(true);

  // User balances & protocol reserves
  const [utilityBalance, setUtilityBalance] = useState<number>(52_500);
  const [hypeBalance, setHypeBalance] = useState<number>(142.85);
  const [usdcBalance, setUsdcBalance] = useState<number>(8_400);
  const [kntqBalance, setKntqBalance] = useState<number>(0);
  const [claimableWhype, setClaimableWhype] = useState<number>(0);
  const [claimableUsdc, setClaimableUsdc] = useState<number>(0);
  const [claimableKntq, setClaimableKntq] = useState<number>(0);

  // Global protocol telemetry (live read or animated preview)
  const [buybackReserveWhype, setBuybackReserveWhype] = useState<number>(0);
  const [buybackReserveUsdc, setBuybackReserveUsdc] = useState<number>(0);
  const [buybackReserveKntq, setBuybackReserveKntq] = useState<number>(0);
  const [totalBurnedTokens, setTotalBurnedTokens] = useState<number | null>(null);
  const [totalVolumeUsd, setTotalVolumeUsd] = useState<number | null>(null);
  const [totalRebatesDistributedUsd, setTotalRebatesDistributedUsd] = useState<number | null>(null);

  // Market spot prices (updated on swaps/buybacks in preview mode)
  const [hypePriceUsd, setHypePriceUsd] = useState<number | null>(null);
  const [alpenPriceUsd, setAlpenPriceUsd] = useState<number | null>(null);
  const [kntqPriceUsd, setKntqPriceUsd] = useState<number | null>(null);
  const [simBlockNumber, setSimBlockNumber] = useState<number>(0);

  const [isExecuting, setIsExecuting] = useState(false);
  const [txStatus, setTxStatus] = useState<string | null>(null);
  const [txError, setTxError] = useState<string | null>(null);
  const [txHistory, setTxHistory] = useState<ProtocolTxRecord[]>([]);

  const isCorrectNetwork = chainId === ELYSIUM_CHAIN_ID;
  const isLiveMode = Boolean(contractsConfigured && account && isCorrectNetwork);

  useEffect(() => {
    let dead = false;
    const pull = async () => {
      try {
        const [mid, alpen, kntq] = await Promise.all([
          fetchHypeMid(),
          fetchAlpenUsd(),
          fetchKntqUsd().catch(() => null),
        ]);
        if (dead) return;
        setHypePriceUsd(mid);
        if (alpen != null) setAlpenPriceUsd(alpen);
        if (kntq != null) setKntqPriceUsd(kntq);
      } catch {
        // Keep the last print if the feed blips.
      }
    };
    void pull();
    const timer = window.setInterval(pull, 12_000);
    return () => {
      dead = true;
      window.clearInterval(timer);
    };
  }, []);

  // Detect injected wallet provider on mount
  useEffect(() => {
    const ethereum = window.ethereum;
    if (!ethereum) return;

    if (ethereum.isRabby) setWalletLabel('Rabby');
    else if (ethereum.isMetaMask) setWalletLabel('MetaMask');
    else setWalletLabel('Browser Wallet');

    const syncProvider = async () => {
      try {
        const accounts = (await ethereum.request({ method: 'eth_accounts' })) as string[];
        if (accounts && accounts.length > 0) {
          setAccount(accounts[0]);
        }
        const hexChain = (await ethereum.request({ method: 'eth_chainId' })) as string;
        if (hexChain) {
          setChainId(parseInt(hexChain, 16));
        }
      } catch {
        // Ignore silent probe errors
      }
    };

    syncProvider();

    const handleAccountsChanged = (accounts: unknown) => {
      const list = accounts as string[];
      setAccount(list && list.length > 0 ? list[0] : null);
    };

    const handleChainChanged = (hexChain: unknown) => {
      if (typeof hexChain === 'string') {
        setChainId(parseInt(hexChain, 16));
      }
    };

    ethereum.on?.('accountsChanged', handleAccountsChanged);
    ethereum.on?.('chainChanged', handleChainChanged);

    return () => {
      ethereum.removeListener?.('accountsChanged', handleAccountsChanged);
      ethereum.removeListener?.('chainChanged', handleChainChanged);
    };
  }, []);

  // Refresh live contract state when contracts are configured
  const refreshOnChainData = useCallback(async () => {
    if (!contractsConfigured) return;

    try {
      const provider = window.ethereum
        ? new BrowserProvider(window.ethereum)
        : new JsonRpcProvider(RPC_URL);

      const wrapper = new Contract(ROUTER_WRAPPER_ADDRESS, DEX_FEE_ROUTER_WRAPPER_ABI, provider);
      const token = new Contract(TOKEN_ADDRESS, UTILITY_TOKEN_ABI, provider);

      const [baseBps, rebateBps, buybackBps, treasuryBps, waived, burnedRaw] = await Promise.all([
        wrapper.baseFeeBps(),
        wrapper.rebateShareBps(),
        wrapper.buybackShareBps(),
        wrapper.treasuryShareBps(),
        wrapper.waiveWrapperFeeOnUtilityToken(),
        token.balanceOf(DEAD_ADDRESS),
      ]);

      setBaseFeeBps(Number(baseBps));
      setRebateShareBps(Number(rebateBps));
      setBuybackShareBps(Number(buybackBps));
      setTreasuryShareBps(Number(treasuryBps));
      setWaiveOnUtilityToken(Boolean(waived));
      setTotalBurnedTokens(Number(formatUnits(burnedRaw, 18)));

      if (isConfiguredAddress(WHYPE_ADDRESS)) {
        const reserveW = await wrapper.buybackReserves(WHYPE_ADDRESS);
        setBuybackReserveWhype(Number(formatUnits(reserveW, 18)));
      }
      if (isConfiguredAddress(USDC_ADDRESS)) {
        const reserveU = await wrapper.buybackReserves(USDC_ADDRESS);
        setBuybackReserveUsdc(Number(formatUnits(reserveU, 6)));
      }

      if (account) {
        const [utlBal, nativeBal] = await Promise.all([
          token.balanceOf(account),
          provider.getBalance(account),
        ]);
        setUtilityBalance(Number(formatUnits(utlBal, 18)));
        setHypeBalance(Number(formatUnits(nativeBal, 18)));

        if (isConfiguredAddress(WHYPE_ADDRESS)) {
          const rebW = await wrapper.claimableRebates(account, WHYPE_ADDRESS);
          setClaimableWhype(Number(formatUnits(rebW, 18)));
        }
        if (isConfiguredAddress(USDC_ADDRESS)) {
          const usdcContract = new Contract(USDC_ADDRESS, ERC20_ABI, provider);
          const [uBal, rebU] = await Promise.all([
            usdcContract.balanceOf(account),
            wrapper.claimableRebates(account, USDC_ADDRESS),
          ]);
          setUsdcBalance(Number(formatUnits(uBal, 6)));
          setClaimableUsdc(Number(formatUnits(rebU, 6)));
        }
      }
    } catch {
      // Keep graceful state if RPC is unreachable or contracts are on another chain
    }
  }, [account, contractsConfigured]);

  useEffect(() => {
    if (!isConfiguredAddress(TOKEN_ADDRESS)) return;
    let dead = false;
    const pull = async () => {
      try {
        const provider = new JsonRpcProvider(RPC_URL);
        const token = new Contract(TOKEN_ADDRESS, UTILITY_TOKEN_ABI, provider);
        const [burnedRaw, decimals] = await Promise.all([
          token.balanceOf(DEAD_ADDRESS),
          token.decimals().catch(() => 18),
        ]);
        if (!dead) setTotalBurnedTokens(Number(formatUnits(burnedRaw, Number(decimals))));
      } catch {
        // Token is not readable yet. Leave the figure as N/A.
      }
    };
    void pull();
    const timer = window.setInterval(pull, 20_000);
    return () => {
      dead = true;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    refreshOnChainData();
  }, [refreshOnChainData, chainId]);

  const connectWallet = useCallback(async () => {
    setWalletError(null);
    const ethereum = window.ethereum;
    if (!ethereum) {
      setWalletError('No MetaMask or Rabby wallet detected in this browser. Running in interactive preview mode.');
      return;
    }

    setIsConnecting(true);
    try {
      const accounts = (await ethereum.request({ method: 'eth_requestAccounts' })) as string[];
      if (accounts && accounts.length > 0) {
        setAccount(accounts[0]);
      }
      const hexChain = (await ethereum.request({ method: 'eth_chainId' })) as string;
      if (hexChain) {
        setChainId(parseInt(hexChain, 16));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Wallet connection rejected.';
      setWalletError(message);
    } finally {
      setIsConnecting(false);
    }
  }, []);

  const disconnectWallet = useCallback(() => {
    setAccount(null);
    setWalletError(null);
  }, []);

  const switchToElysium = useCallback(async () => {
    const ethereum = window.ethereum;
    if (!ethereum) {
      setWalletError('Install Rabby or MetaMask to switch to Elysium L2.');
      return;
    }

    setIsSwitchingNetwork(true);
    setWalletError(null);
    try {
      await ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: ELYSIUM_CHAIN_ID_HEX }],
      });
      setChainId(ELYSIUM_CHAIN_ID);
    } catch (err: unknown) {
      const code = (err as { code?: number })?.code;
      if (code === 4902) {
        try {
          await ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [ELYSIUM_NETWORK],
          });
          setChainId(ELYSIUM_CHAIN_ID);
        } catch (addErr) {
          setWalletError(addErr instanceof Error ? addErr.message : 'Failed to add Elysium L2 network.');
        }
      } else {
        setWalletError(err instanceof Error ? err.message : 'Network switch rejected.');
      }
    } finally {
      setIsSwitchingNetwork(false);
    }
  }, []);

  // Compute user's active tier strictly matching DexFeeRouterWrapper.getTraderFeeProfile
  const traderTier = useMemo(() => {
    let active: (typeof PROTOCOL_TIERS)[number] = PROTOCOL_TIERS[0];
    for (const tier of PROTOCOL_TIERS) {
      if (utilityBalance >= tier.minBalance) {
        active = tier;
      }
    }
    const effectiveFeeBps = Math.floor((baseFeeBps * (BPS_DENOMINATOR - active.discountBps)) / BPS_DENOMINATOR);
    return {
      ...active,
      effectiveFeeBps,
    };
  }, [utilityBalance, baseFeeBps]);

  const computeSwapQuote = useCallback(
    (pair: SwapPairId, grossAmountIn: number) => {
      const safeAmount = Math.max(grossAmountIn || 0, 0);
      const isUtilityPair = pair === 'HYPE_ALPEN' || pair === 'ALPEN_HYPE';
      const isSellUtility = pair === 'ALPEN_HYPE';
      const isBuyUtility = pair === 'HYPE_ALPEN';

      // Montra 3/3 token tax applied on token transfer into wrapper when selling ALPEN
      const transferTaxIn = isSellUtility ? (safeAmount * MONTRA_TAX_BPS) / BPS_DENOMINATOR : 0;
      const actualReceived = safeAmount - transferTaxIn;

      const feeWaived = waiveOnUtilityToken && isUtilityPair;
      const effectiveFeeBps = feeWaived ? 0 : traderTier.effectiveFeeBps;
      const totalWrapperFee = (actualReceived * effectiveFeeBps) / BPS_DENOMINATOR;
      const netSwapAmountIn = actualReceived - totalWrapperFee;

      const rebateAmount = (totalWrapperFee * rebateShareBps) / BPS_DENOMINATOR;
      const buybackAmount = (totalWrapperFee * buybackShareBps) / BPS_DENOMINATOR;
      const treasuryAmount = totalWrapperFee - rebateAmount - buybackAmount;

      const needsAlpen = pair === 'HYPE_ALPEN' || pair === 'ALPEN_HYPE';
      const needsKntq = pair === 'HYPE_KNTQ' || pair === 'KNTQ_HYPE';
      const quoted = hypePriceUsd != null && (!needsAlpen || alpenPriceUsd != null) && (!needsKntq || kntqPriceUsd != null);
      const priceNote = quoted
        ? null
        : hypePriceUsd == null
          ? 'Waiting for the live HYPE mid.'
          : needsKntq
            ? 'Waiting for the live KNTQ price.'
            : 'No live ALPEN market, so this pair is not priced.';
      let rawOut = 0;
      if (quoted && hypePriceUsd != null) {
        const hype = hypePriceUsd;
        const alpen = alpenPriceUsd ?? 0;
        const kntq = kntqPriceUsd ?? 0;
        if (pair === 'HYPE_USDC') rawOut = netSwapAmountIn * hype;
        else if (pair === 'USDC_HYPE') rawOut = netSwapAmountIn / hype;
        else if (pair === 'HYPE_ALPEN' && alpen > 0) rawOut = (netSwapAmountIn * hype) / alpen;
        else if (pair === 'ALPEN_HYPE' && alpen > 0) rawOut = (netSwapAmountIn * alpen) / hype;
        else if (pair === 'HYPE_KNTQ' && kntq > 0) rawOut = (netSwapAmountIn * hype) / kntq;
        else if (pair === 'KNTQ_HYPE' && kntq > 0) rawOut = (netSwapAmountIn * kntq) / hype;
      }

      // Montra 3/3 buy/sell pool tax on output when buying/selling ALPEN
      const poolTaxOut = isBuyUtility || isSellUtility ? (rawOut * MONTRA_TAX_BPS) / BPS_DENOMINATOR : 0;
      const estimatedOut = Math.max(rawOut - poolTaxOut, 0);

      return {
        safeAmount,
        isUtilityPair,
        feeWaived,
        transferTaxIn,
        actualReceived,
        effectiveFeeBps,
        totalWrapperFee,
        netSwapAmountIn,
        rebateAmount,
        buybackAmount,
        treasuryAmount,
        estimatedOut,
        quoted,
        priceNote,
      };
    },
    [waiveOnUtilityToken, traderTier.effectiveFeeBps, rebateShareBps, buybackShareBps, hypePriceUsd, alpenPriceUsd, kntqPriceUsd]
  );

  const executeSwap = useCallback(
    async (pair: SwapPairId, grossAmountIn: number, slippagePct: number) => {
      setTxError(null);
      setTxStatus(null);
      if (grossAmountIn <= 0) {
        setTxError('Enter a swap amount greater than zero.');
        return;
      }

      const quote = computeSwapQuote(pair, grossAmountIn);
      if (!quote.quoted || hypePriceUsd == null) {
        setTxError(quote.priceNote ?? 'Live price is not available.');
        return;
      }
      const hypeMark = hypePriceUsd;
      const alpenMark = alpenPriceUsd ?? 0;
      const kntqMark = kntqPriceUsd ?? 0;
      const tierFee = (quote.actualReceived * traderTier.effectiveFeeBps) / BPS_DENOMINATOR;
      const undiscountedFee = (quote.actualReceived * baseFeeBps) / BPS_DENOMINATOR;
      const savedAmount = quote.feeWaived ? tierFee : Math.max(0, undiscountedFee - quote.totalWrapperFee);
      const swapReceipt = buildSwapReceipt({
        pair,
        amountIn: grossAmountIn,
        amountOut: quote.estimatedOut,
        feeBps: quote.effectiveFeeBps,
        discountBps: quote.feeWaived ? BPS_DENOMINATOR : traderTier.discountBps,
        feeAmount: quote.totalWrapperFee,
        savedAmount,
        rebateAmount: quote.rebateAmount,
        buybackAmount: quote.buybackAmount,
        treasuryAmount: quote.treasuryAmount,
        transferTax: quote.transferTaxIn,
        feeWaived: quote.feeWaived,
        tierName: traderTier.name,
        hypePrice: hypeMark,
        alpenPrice: alpenMark,
        kntqPrice: kntqMark,
      });
      setIsExecuting(true);

      try {
        if (isLiveMode && window.ethereum) {
          const provider = new BrowserProvider(window.ethereum);
          const signer = await provider.getSigner();
          const signerAddr = await signer.getAddress();
          const wrapper = new Contract(ROUTER_WRAPPER_ADDRESS, DEX_FEE_ROUTER_WRAPPER_ABI, signer);
          const deadline = Math.floor(Date.now() / 1000) + 1200;
          const slippageMultiplier = Math.max(0, 1 - slippagePct / 100);

          let tx;
          if (pair === 'HYPE_USDC' || pair === 'HYPE_ALPEN') {
            const tokenOut = pair === 'HYPE_USDC' ? USDC_ADDRESS : TOKEN_ADDRESS;
            const outDecimals = pair === 'HYPE_USDC' ? 6 : 18;
            const minOut = parseUnits((quote.estimatedOut * slippageMultiplier).toFixed(6), outDecimals);
            setTxStatus('Awaiting confirmation in wallet...');
            tx = await wrapper.swapExactHypeForTokens(
              minOut,
              [WHYPE_ADDRESS, tokenOut],
              signerAddr,
              deadline,
              { value: parseEther(grossAmountIn.toString()) }
            );
          } else if (pair === 'USDC_HYPE' || pair === 'ALPEN_HYPE') {
            const tokenIn = pair === 'USDC_HYPE' ? USDC_ADDRESS : TOKEN_ADDRESS;
            const inDecimals = pair === 'USDC_HYPE' ? 6 : 18;
            const parsedIn = parseUnits(grossAmountIn.toString(), inDecimals);
            const minOut = parseEther((quote.estimatedOut * slippageMultiplier).toFixed(6));

            const tokenContract = new Contract(tokenIn, ERC20_ABI, signer);
            const currentAllowance = (await tokenContract.allowance(signerAddr, ROUTER_WRAPPER_ADDRESS)) as bigint;
            if (currentAllowance < parsedIn) {
              setTxStatus('Approving token allowance for DexFeeRouterWrapper...');
              const approveTx = await tokenContract.approve(ROUTER_WRAPPER_ADDRESS, parsedIn);
              await approveTx.wait();
            }

            setTxStatus('Executing swap through DexFeeRouterWrapper...');
            tx = await wrapper.swapExactTokensForHype(
              parsedIn,
              minOut,
              [tokenIn, WHYPE_ADDRESS],
              signerAddr,
              deadline
            );
          } else if (pair === 'HYPE_KNTQ' || pair === 'KNTQ_HYPE') {
            const minOut = parseUnits((quote.estimatedOut * slippageMultiplier).toFixed(6), 18);
            if (pair === 'HYPE_KNTQ') {
              setTxStatus('Awaiting confirmation in wallet...');
              tx = await wrapper.swapExactHypeForTokens(
                minOut,
                [WHYPE_ADDRESS, KNTQ_ADDRESS],
                signerAddr,
                deadline,
                { value: parseEther(grossAmountIn.toString()) }
              );
            } else {
              const parsedIn = parseUnits(grossAmountIn.toString(), 18);
              const tokenContract = new Contract(KNTQ_ADDRESS, ERC20_ABI, signer);
              const currentAllowance = (await tokenContract.allowance(signerAddr, ROUTER_WRAPPER_ADDRESS)) as bigint;
              if (currentAllowance < parsedIn) {
                setTxStatus('Approving KNTQ allowance for DexFeeRouterWrapper...');
                const approveTx = await tokenContract.approve(ROUTER_WRAPPER_ADDRESS, parsedIn);
                await approveTx.wait();
              }
              setTxStatus('Executing swap through DexFeeRouterWrapper...');
              tx = await wrapper.swapExactTokensForHype(
                parsedIn,
                minOut,
                [KNTQ_ADDRESS, WHYPE_ADDRESS],
                signerAddr,
                deadline
              );
            }
          }

          if (tx) {
            setTxStatus('Confirming transaction on Elysium L2...');
            const receipt = await tx.wait();
            const hash: string = receipt?.hash || tx.hash;
            const blockNum: number = receipt?.blockNumber ? Number(receipt.blockNumber) : simBlockNumber + 1;
            setTxStatus(`Confirmed: ${hash.slice(0, 10)}...${hash.slice(-6)}`);
            await refreshOnChainData();
            setTxHistory((prev) => [
              {
                id: `${Date.now()}`,
                blockNumber: blockNum,
                type: 'SWAP',
                pairOrAsset: pair.replace('_', ' → '),
                amountLabel: `${grossAmountIn.toLocaleString('en-US', { maximumFractionDigits: 4 })} ${pair.split('_')[0]}`,
                feeLabel: quote.feeWaived ? '0% Wrapper (Montra 3/3)' : `${(quote.effectiveFeeBps / 100).toFixed(2)}%`,
                rebateLabel: quote.rebateAmount > 0 ? `+${quote.rebateAmount.toFixed(4)} Rebate` : 'On-Token Tax',
                txHash: `${hash.slice(0, 6)}...${hash.slice(-4)}`,
                fullHash: hash,
                status: 'CONFIRMED',
                timestamp: 'Just now',
                mode: 'ON-CHAIN',
                receipt: swapReceipt,
              },
              ...prev,
            ]);
          }
        } else {
          // Interactive preview execution matching DexFeeRouterWrapper state transitions
          setTxStatus('Simulating DexFeeRouterWrapper execution...');
          await new Promise((r) => setTimeout(r, 420));

          const nextBlock = simBlockNumber + 1;
          setSimBlockNumber(nextBlock);

          if (pair === 'HYPE_USDC') {
            setHypeBalance((v) => Math.max(0, v - grossAmountIn));
            setUsdcBalance((v) => v + quote.estimatedOut);
            setClaimableWhype((v) => v + quote.rebateAmount);
            setBuybackReserveWhype((v) => v + quote.buybackAmount);
            setTotalVolumeUsd((v) => (v ?? 0) + grossAmountIn * hypeMark);
            setTotalRebatesDistributedUsd((v) => (v ?? 0) + quote.rebateAmount * hypeMark);
          } else if (pair === 'USDC_HYPE') {
            setUsdcBalance((v) => Math.max(0, v - grossAmountIn));
            setHypeBalance((v) => v + quote.estimatedOut);
            setClaimableUsdc((v) => v + quote.rebateAmount);
            setBuybackReserveUsdc((v) => v + quote.buybackAmount);
            setTotalVolumeUsd((v) => (v ?? 0) + grossAmountIn);
            setTotalRebatesDistributedUsd((v) => (v ?? 0) + quote.rebateAmount);
          } else if (pair === 'HYPE_ALPEN') {
            setHypeBalance((v) => Math.max(0, v - grossAmountIn));
            setUtilityBalance((v) => v + quote.estimatedOut);
            setTotalVolumeUsd((v) => (v ?? 0) + grossAmountIn * hypeMark);
          } else if (pair === 'ALPEN_HYPE') {
            setUtilityBalance((v) => Math.max(0, v - grossAmountIn));
            setHypeBalance((v) => v + quote.estimatedOut);
            setTotalVolumeUsd((v) => (v ?? 0) + quote.estimatedOut * hypeMark);
          } else if (pair === 'HYPE_KNTQ') {
            setHypeBalance((v) => Math.max(0, v - grossAmountIn));
            setKntqBalance((v) => v + quote.estimatedOut);
            setClaimableWhype((v) => v + quote.rebateAmount);
            setBuybackReserveWhype((v) => v + quote.buybackAmount);
            setTotalVolumeUsd((v) => (v ?? 0) + grossAmountIn * hypeMark);
            setTotalRebatesDistributedUsd((v) => (v ?? 0) + quote.rebateAmount * hypeMark);
          } else if (pair === 'KNTQ_HYPE') {
            setKntqBalance((v) => Math.max(0, v - grossAmountIn));
            setHypeBalance((v) => v + quote.estimatedOut);
            setClaimableKntq((v) => v + quote.rebateAmount);
            setBuybackReserveKntq((v) => v + quote.buybackAmount);
            setTotalVolumeUsd((v) => (v ?? 0) + grossAmountIn * kntqMark);
            setTotalRebatesDistributedUsd((v) => (v ?? 0) + quote.rebateAmount * kntqMark);
          }

          const randHex = Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
          const fullHash = `0x${randHex}`;
          const shortHash = `${fullHash.slice(0, 6)}...${fullHash.slice(-4)}`;
          const inSymbol = pair.split('_')[0];
          const rebateUnit = inSymbol === 'HYPE' ? 'WHYPE' : inSymbol;

          setTxStatus(
            contractsConfigured
              ? 'Preview mode: switch to Elysium L2 & connect wallet for on-chain execution.'
              : 'Simulated via DexFeeRouterWrapper logic. Set contract addresses in protocolConfig.ts for live execution.'
          );
          setTxHistory((prev) => [
            {
              id: `${Date.now()}`,
              blockNumber: nextBlock,
              type: 'SWAP',
              pairOrAsset: pair.replace('_', ' → '),
              amountLabel: `${grossAmountIn.toLocaleString('en-US', { maximumFractionDigits: 4 })} ${inSymbol}`,
              feeLabel: quote.feeWaived
                ? '0.00% Wrapper (Waived)'
                : `${(quote.effectiveFeeBps / 100).toFixed(2)}% (${traderTier.name})`,
              rebateLabel: quote.rebateAmount > 0 ? `+${quote.rebateAmount.toFixed(4)} ${rebateUnit}` : 'Montra 3/3 On-Token',
              txHash: shortHash,
              fullHash,
              status: 'SIMULATED',
              timestamp: 'Just now',
              mode: 'SIMULATION',
              receipt: swapReceipt,
            },
            ...prev,
          ]);
        }
      } catch (err) {
        setTxError(err instanceof Error ? err.message : 'Transaction failed.');
      } finally {
        setIsExecuting(false);
      }
    },
    [computeSwapQuote, contractsConfigured, isLiveMode, refreshOnChainData, traderTier, baseFeeBps, hypePriceUsd, alpenPriceUsd, kntqPriceUsd]
  );

  const claimRebate = useCallback(
    async (asset: 'WHYPE' | 'USDC' | 'KNTQ') => {
      setTxError(null);
      setTxStatus(null);
      const amount = asset === 'WHYPE' ? claimableWhype : asset === 'USDC' ? claimableUsdc : claimableKntq;
      if (amount <= 0) return;
      if ((asset === 'WHYPE' && hypePriceUsd == null) || (asset === 'KNTQ' && kntqPriceUsd == null)) {
        setTxError(asset === 'KNTQ' ? 'Waiting for the live KNTQ price.' : 'Waiting for the live HYPE mid.');
        return;
      }
      const settlement = {
        amount,
        asset,
        usd: assetUsd(asset, amount, hypePriceUsd ?? 0, alpenPriceUsd ?? 0, kntqPriceUsd ?? 0),
      };

      setIsExecuting(true);
      try {
        if (isLiveMode && window.ethereum) {
          const provider = new BrowserProvider(window.ethereum);
          const signer = await provider.getSigner();
          const wrapper = new Contract(ROUTER_WRAPPER_ADDRESS, DEX_FEE_ROUTER_WRAPPER_ABI, signer);
          const targetAddr = asset === 'WHYPE' ? WHYPE_ADDRESS : USDC_ADDRESS;

          setTxStatus(`Claiming ${asset} rebate from DexFeeRouterWrapper...`);
          const tx = await wrapper.claimRebate(targetAddr);
          if (tx) {
            const receipt = await tx.wait();
            const hash: string = receipt?.hash || tx.hash;
            const blockNum: number = receipt?.blockNumber ? Number(receipt.blockNumber) : simBlockNumber + 1;
            setTxStatus(`Rebate claimed: ${hash.slice(0, 10)}...${hash.slice(-6)}`);
            await refreshOnChainData();
            setTxHistory((prev) => [
              {
                id: `${Date.now()}`,
                blockNumber: blockNum,
                type: 'CLAIM',
                pairOrAsset: `${asset} Rebate`,
                amountLabel: `${amount.toFixed(4)} ${asset}`,
                feeLabel: 'Pull-Payment Claim',
                rebateLabel: 'Settled to Wallet',
                txHash: `${hash.slice(0, 6)}...${hash.slice(-4)}`,
                fullHash: hash,
                status: 'CONFIRMED',
                timestamp: 'Just now',
                mode: 'ON-CHAIN',
                settlement,
              },
              ...prev,
            ]);
          }
        } else {
          await new Promise((r) => setTimeout(r, 360));
          const nextBlock = simBlockNumber + 1;
          setSimBlockNumber(nextBlock);

          if (asset === 'WHYPE') {
            setClaimableWhype(0);
            setHypeBalance((v) => v + amount);
          } else if (asset === 'USDC') {
            setClaimableUsdc(0);
            setUsdcBalance((v) => v + amount);
          } else {
            setClaimableKntq(0);
            setKntqBalance((v) => v + amount);
          }
          const randHex = Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
          const fullHash = `0x${randHex}`;
          const shortHash = `${fullHash.slice(0, 6)}...${fullHash.slice(-4)}`;
          setTxStatus(`Simulated claimRebate(${asset}) completed.`);
          setTxHistory((prev) => [
            {
              id: `${Date.now()}`,
              blockNumber: nextBlock,
              type: 'CLAIM',
              pairOrAsset: `${asset} Rebate`,
              amountLabel: `${amount.toFixed(4)} ${asset}`,
              feeLabel: 'Pull-Payment Claim',
              rebateLabel: 'Settled to Wallet',
              txHash: shortHash,
              fullHash,
              status: 'SIMULATED',
              timestamp: 'Just now',
              mode: 'SIMULATION',
              settlement,
            },
            ...prev,
          ]);
        }
      } catch (err) {
        setTxError(err instanceof Error ? err.message : 'Claim failed.');
      } finally {
        setIsExecuting(false);
      }
    },
    [claimableUsdc, claimableWhype, claimableKntq, isLiveMode, refreshOnChainData, simBlockNumber, hypePriceUsd, alpenPriceUsd, kntqPriceUsd]
  );

  const simulateBuybackAndBurn = useCallback(async () => {
    const whypeToBurn = buybackReserveWhype;
    const usdcToBurn = buybackReserveUsdc;
    const kntqToBurn = buybackReserveKntq;
    if (whypeToBurn <= 0 && usdcToBurn <= 0 && kntqToBurn <= 0) return;
    if (hypePriceUsd == null || alpenPriceUsd == null || (kntqToBurn > 0 && kntqPriceUsd == null)) {
      setTxError('No live ALPEN price, so the burn size is not estimated.');
      return;
    }
    const hypeMark = hypePriceUsd;
    const alpenMark = alpenPriceUsd;
    const kntqMark = kntqPriceUsd ?? 0;

    setIsExecuting(true);
    setTxError(null);
    try {
      await new Promise((r) => setTimeout(r, 380));
      const nextBlock = simBlockNumber + 1;
      setSimBlockNumber(nextBlock);

      const estimatedTokens =
        (whypeToBurn * (hypeMark / alpenMark) + usdcToBurn / alpenMark + (kntqToBurn * kntqMark) / alpenMark) * 0.97;
      setBuybackReserveWhype(0);
      setBuybackReserveUsdc(0);
      setBuybackReserveKntq(0);
      setTotalBurnedTokens((v) => (v == null ? null : v + estimatedTokens));

      const randHex = Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
      const fullHash = `0x${randHex}`;
      const shortHash = `${fullHash.slice(0, 6)}...${fullHash.slice(-4)}`;

      setTxStatus(`Simulated executeBuybackAndBurn: ${estimatedTokens.toFixed(2)} ALPEN burned to 0x...dEaD.`);
      setTxHistory((prev) => [
        {
          id: `${Date.now()}`,
          blockNumber: nextBlock,
          type: 'BUYBACK_BURN',
          pairOrAsset: 'Reserves → ALPEN',
          amountLabel: `${estimatedTokens.toLocaleString('en-US', { maximumFractionDigits: 2 })} ALPEN`,
          feeLabel: 'Montra 3% Tax Paid',
          rebateLabel: 'Burned to 0x...dEaD',
          txHash: shortHash,
          fullHash,
          status: 'SIMULATED',
          timestamp: 'Just now',
          mode: 'SIMULATION',
        },
        ...prev,
      ]);
    } finally {
      setIsExecuting(false);
    }
  }, [buybackReserveUsdc, buybackReserveWhype, buybackReserveKntq, simBlockNumber, hypePriceUsd, alpenPriceUsd, kntqPriceUsd]);

  return {
    contractsConfigured,
    isLiveMode,
    account,
    chainId,
    isCorrectNetwork,
    walletLabel,
    isConnecting,
    isSwitchingNetwork,
    walletError,
    connectWallet,
    disconnectWallet,
    switchToElysium,

    // Protocol parameters
    baseFeeBps,
    rebateShareBps,
    buybackShareBps,
    treasuryShareBps,
    waiveOnUtilityToken,
    setWaiveOnUtilityToken,

    // User balances & tier
    utilityBalance,
    setUtilityBalance,
    hypeBalance,
    usdcBalance,
    kntqBalance,
    setKntqBalance,
    traderTier,

    // Rebates & burns
    claimableWhype,
    claimableUsdc,
    claimableKntq,
    buybackReserveWhype,
    buybackReserveUsdc,
    buybackReserveKntq,
    totalBurnedTokens,
    totalVolumeUsd,
    totalRebatesDistributedUsd,

    // Market spot prices
    hypePriceUsd,
    alpenPriceUsd,
    kntqPriceUsd,

    // Actions & telemetry
    computeSwapQuote,
    executeSwap,
    claimRebate,
    simulateBuybackAndBurn,
    isExecuting,
    txStatus,
    txError,
    txHistory,
  };
}
