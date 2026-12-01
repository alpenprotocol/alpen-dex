import { useEffect, useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import { useRabbyProtocol } from './hooks/useRabbyProtocol';
import { HeroProtocolFlow } from './components/HeroProtocolFlow';
import { PriceChartPanel } from './components/PriceChartPanel';
import { SwapConsole } from './components/SwapConsole';
import { RebateBurnDashboard } from './components/RebateBurnDashboard';
import { TransactionHistoryPanel } from './components/TransactionHistoryPanel';
import { RoadmapSection } from './components/RoadmapSection';
import { AlpineBackdrop } from './components/AlpineBackdrop';
import { TierBenefitsModal } from './components/TierBenefitsModal';
import { ProtocolDocsModal, type DocsModalTab } from './components/ProtocolDocsModal';
import { PROTOCOL_LINKS } from './config/protocolConfig';

function shortenAddress(address: string): string {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export default function App() {
  const protocol = useRabbyProtocol();
  const [tierModalOpen, setTierModalOpen] = useState(false);
  const [docsModalOpen, setDocsModalOpen] = useState(false);
  const [docsTab, setDocsTab] = useState<DocsModalTab>('how-it-works');
  const [copiedShare, setCopiedShare] = useState(false);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const openTierBenefits = () => {
    setTierModalOpen(true);
    window.history.replaceState(null, '', '#tier-benefits');
  };

  const closeTierBenefits = () => {
    setTierModalOpen(false);
    if (window.location.hash === '#tier-benefits') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  const openDocs = (tab: DocsModalTab) => {
    setDocsTab(tab);
    setDocsModalOpen(true);
    window.history.replaceState(null, '', `#${tab}`);
  };

  const closeDocs = () => {
    setDocsModalOpen(false);
    if (window.location.hash === '#whitepaper' || window.location.hash === '#how-it-works') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  const handleShareSite = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Alpen — Elysium L2 DEX Utility Protocol',
          text: 'Tiered fee-rebate and buyback-burn DEX router on Elysium L2 (HYPE).',
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard copy if share sheet dismissed or blocked in iframe
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 1800);
    } catch {
      setCopiedShare(false);
    }
  };

  useEffect(() => {
    const syncHash = () => {
      const hash = window.location.hash;
      if (hash === '#whitepaper') {
        setDocsTab('whitepaper');
        setDocsModalOpen(true);
      } else if (hash === '#how-it-works') {
        setDocsTab('how-it-works');
        setDocsModalOpen(true);
      } else if (hash === '#tier-benefits') {
        setTierModalOpen(true);
      }
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  return (
    <div className="relative min-h-screen bg-[#07090C] text-zinc-100 flex flex-col">
      <AlpineBackdrop />

      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-[#07090C]/80 backdrop-blur-md border-b border-zinc-800/80">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Logo + Single-line Wordmark */}
          <a
            href="#overview"
            className="inline-flex items-center gap-2.5 text-base font-bold tracking-tight text-zinc-50 whitespace-nowrap shrink-0"
          >
            <img
              src="/alpen-mark.png"
              alt="Alpen logo"
              referrerPolicy="no-referrer"
              className="h-7 w-12 object-contain shrink-0"
            />
            <span>Alpen</span>
          </a>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-400">
            <a
              href="#overview"
              className="hover:text-zinc-50 transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#market"
              className="hover:text-zinc-50 transition-colors whitespace-nowrap shrink-0"
            >
              Chart &amp; Swap
            </a>
            <a
              href="#rebates"
              className="hover:text-zinc-50 transition-colors whitespace-nowrap shrink-0"
            >
              Rebates
            </a>
            <a
              href="#history"
              className="hover:text-zinc-50 transition-colors whitespace-nowrap shrink-0"
            >
              History
            </a>
            <a
              href="#roadmap"
              className="hover:text-zinc-50 transition-colors whitespace-nowrap shrink-0"
            >
              Roadmap
            </a>
          </nav>

          {/* Zone 3: 1 primary wallet / network action */}
          <div className="shrink-0">
            {!protocol.account ? (
              <button
                type="button"
                disabled={protocol.isConnecting}
                onClick={protocol.connectWallet}
                className="px-4 py-2 text-xs font-semibold text-zinc-950 bg-zinc-100 hover:bg-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {protocol.isConnecting ? 'Connecting...' : 'Connect Wallet'}
              </button>
            ) : !protocol.isCorrectNetwork ? (
              <button
                type="button"
                disabled={protocol.isSwitchingNetwork}
                onClick={protocol.switchToElysium}
                className="px-4 py-2 text-xs font-semibold text-zinc-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {protocol.isSwitchingNetwork ? 'Switching...' : 'Switch to Elysium'}
              </button>
            ) : (
              <button
                type="button"
                onClick={protocol.disconnectWallet}
                title="Click to disconnect wallet"
                className="px-4 py-2 text-xs font-mono font-medium text-emerald-300 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {protocol.walletLabel ? `${protocol.walletLabel} · ` : ''}
                {shortenAddress(protocol.account)}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-8 py-6 space-y-12">
        {protocol.walletError && (
          <div className="border border-amber-500/30 bg-amber-500/10 rounded-lg px-4 py-3 text-xs text-amber-200 flex items-center justify-between gap-4">
            <span>{protocol.walletError}</span>
            <button
              type="button"
              onClick={protocol.disconnectWallet}
              className="text-amber-300 hover:text-amber-100 font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <HeroProtocolFlow
          totalVolumeUsd={protocol.totalVolumeUsd}
          totalBurnedTokens={protocol.totalBurnedTokens}
          totalRebatesDistributedUsd={protocol.totalRebatesDistributedUsd}
          rebateShareBps={protocol.rebateShareBps}
          buybackShareBps={protocol.buybackShareBps}
          treasuryShareBps={protocol.treasuryShareBps}
          effectiveFeeBps={protocol.traderTier.effectiveFeeBps}
          onJumpToSwap={() => scrollToSection('swap')}
          onJumpToRebates={() => scrollToSection('rebates')}
          onOpenTierBenefits={openTierBenefits}
          onOpenHowItWorks={() => openDocs('how-it-works')}
          onOpenWhitepaper={() => openDocs('whitepaper')}
        />

        <div className="border-t border-zinc-800/80" />

        <PriceChartPanel
          hypePriceUsd={protocol.hypePriceUsd}
          alpenPriceUsd={protocol.alpenPriceUsd}
          kntqPriceUsd={protocol.kntqPriceUsd}
        />

        <SwapConsole
          isLiveMode={protocol.isLiveMode}
          account={protocol.account}
          isCorrectNetwork={protocol.isCorrectNetwork}
          utilityBalance={protocol.utilityBalance}
          setUtilityBalance={protocol.setUtilityBalance}
          hypeBalance={protocol.hypeBalance}
          usdcBalance={protocol.usdcBalance}
          kntqBalance={protocol.kntqBalance}
          traderTier={protocol.traderTier}
          baseFeeBps={protocol.baseFeeBps}
          rebateShareBps={protocol.rebateShareBps}
          buybackShareBps={protocol.buybackShareBps}
          treasuryShareBps={protocol.treasuryShareBps}
          waiveOnUtilityToken={protocol.waiveOnUtilityToken}
          setWaiveOnUtilityToken={protocol.setWaiveOnUtilityToken}
          computeSwapQuote={protocol.computeSwapQuote}
          executeSwap={protocol.executeSwap}
          switchToElysium={protocol.switchToElysium}
          onOpenTierBenefits={openTierBenefits}
          isExecuting={protocol.isExecuting}
          txStatus={protocol.txStatus}
          txError={protocol.txError}
        />

        <div className="border-t border-zinc-800/80" />

        <RebateBurnDashboard
          isLiveMode={protocol.isLiveMode}
          claimableWhype={protocol.claimableWhype}
          claimableUsdc={protocol.claimableUsdc}
          claimableKntq={protocol.claimableKntq}
          buybackReserveWhype={protocol.buybackReserveWhype}
          buybackReserveUsdc={protocol.buybackReserveUsdc}
          buybackReserveKntq={protocol.buybackReserveKntq}
          totalBurnedTokens={protocol.totalBurnedTokens}
          claimRebate={protocol.claimRebate}
          simulateBuybackAndBurn={protocol.simulateBuybackAndBurn}
          isExecuting={protocol.isExecuting}
        />

        <div className="border-t border-zinc-800/80" />

        <TransactionHistoryPanel txHistory={protocol.txHistory} />

        <div className="border-t border-zinc-800/80" />

        <RoadmapSection />
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 border-t border-zinc-800/80 bg-[#07090C]/75 backdrop-blur-xs py-8 mt-8">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-8 space-y-5 text-xs text-zinc-500">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <span>Alpen Utility Protocol · Elysium L2 (HYPE)</span>
          <div className="flex flex-wrap items-center gap-6">
            <a
              href="#tier-benefits"
              onClick={(e) => {
                e.preventDefault();
                openTierBenefits();
              }}
              className="hover:text-zinc-300 transition-colors cursor-pointer"
            >
              Tier Benefits
            </a>
            <a
              href={PROTOCOL_LINKS.howItWorksUrl || '#how-it-works'}
              target={PROTOCOL_LINKS.howItWorksUrl ? '_blank' : undefined}
              rel={PROTOCOL_LINKS.howItWorksUrl ? 'noopener noreferrer' : undefined}
              onClick={
                PROTOCOL_LINKS.howItWorksUrl
                  ? undefined
                  : (e) => {
                      e.preventDefault();
                      openDocs('how-it-works');
                    }
              }
              className="hover:text-zinc-300 transition-colors cursor-pointer"
            >
              How It Works
            </a>
            <a
              href={PROTOCOL_LINKS.whitepaperUrl || '#whitepaper'}
              target={PROTOCOL_LINKS.whitepaperUrl ? '_blank' : undefined}
              rel={PROTOCOL_LINKS.whitepaperUrl ? 'noopener noreferrer' : undefined}
              onClick={
                PROTOCOL_LINKS.whitepaperUrl
                  ? undefined
                  : (e) => {
                      e.preventDefault();
                      openDocs('whitepaper');
                    }
              }
              className="hover:text-zinc-300 transition-colors cursor-pointer"
            >
              Whitepaper
            </a>
            <a
              href={PROTOCOL_LINKS.montraLaunchpadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-zinc-300 transition-colors"
            >
              Montra.xyz
            </a>
            <a
              href={PROTOCOL_LINKS.explorerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-zinc-300 transition-colors"
            >
              Explorer
            </a>
            <button
              type="button"
              onClick={handleShareSite}
              className="inline-flex items-center gap-1.5 text-zinc-300 hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedShare ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copiedShare ? 'Share Link Copied' : 'Share Link'}</span>
            </button>
            </div>
          </div>

          <p className="pt-4 border-t border-zinc-800/60 text-[11px] leading-relaxed text-zinc-500">
            Disclaimer: Non-custodial Elysium L2 interface provided &ldquo;as is&rdquo;; not financial advice—always
            verify contract addresses and trading risks before signing.
          </p>
        </div>
      </footer>

      {/* Modals */}
      <TierBenefitsModal
        isOpen={tierModalOpen}
        onClose={closeTierBenefits}
        isLiveMode={protocol.isLiveMode}
        utilityBalance={protocol.utilityBalance}
        currentTierIndex={protocol.traderTier.tierIndex}
        baseFeeBps={protocol.baseFeeBps}
        rebateShareBps={protocol.rebateShareBps}
        buybackShareBps={protocol.buybackShareBps}
        waiveOnUtilityToken={protocol.waiveOnUtilityToken}
        onPreviewTierBalance={(bal) => protocol.setUtilityBalance(bal)}
      />

      <ProtocolDocsModal
        isOpen={docsModalOpen}
        activeTab={docsTab}
        onSelectTab={(tab) => openDocs(tab)}
        onClose={closeDocs}
      />
    </div>
  );
}
