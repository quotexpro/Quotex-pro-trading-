import React, { useState } from 'react';
import { Asset, Trade, UserAccount } from '../types/trading';
import { Language } from '../utils/i18n';
import { isAuthorizedAdmin } from '../utils/apiService';
import { MoreMenuModal } from './MoreMenuModal';
import {
  ChevronDown,
  RotateCcw,
  Zap,
  HelpCircle,
  Plus,
  Trophy,
} from 'lucide-react';

interface Props {
  assets: Asset[];
  currentAsset: Asset;
  onSelectAsset: (asset: Asset) => void;
  balance: number;
  demoBalance: number;
  liveBalance: number;
  onResetBalance: () => void;
  isDemo: boolean;
  onSelectAccountType: (isDemo: boolean) => void;
  onOpenDeposit: (tab?: 'deposit' | 'withdraw' | 'history') => void;
  onOpenMerchantPortal?: () => void;
  pendingRequestsCount?: number;
  onOpenSignals: () => void;
  onOpenIndicators?: () => void;
  onOpenTrades?: () => void;
  onOpenGuide: () => void;
  onOpenCustomerService?: () => void;
  onOpenLeaderboard?: () => void;
  lang: Language;
  currentUser: UserAccount | null;
  onOpenAuth: (tab?: 'login' | 'register' | 'forgot_password' | 'change_password') => void;
  onLogout: () => void;
  onCurrencyChange?: (currency: 'USD' | 'PKR' | 'EUR') => void;
  isLiveBalanceLoaded?: boolean;
  pendingDepositsTotal?: number;
  activeTrades?: Trade[];
  closedTrades?: Trade[];
  isMoreMenuOpen?: boolean;
  moreMenuVariant?: 'header' | 'bottom';
  onMoreMenuOpenChange?: (open: boolean, variant?: 'header' | 'bottom') => void;
}

export const Header: React.FC<Props> = ({
  balance,
  demoBalance,
  liveBalance,
  onResetBalance,
  isDemo,
  onSelectAccountType,
  onOpenDeposit,
  onOpenMerchantPortal,
  pendingRequestsCount = 0,
  onOpenSignals,
  onOpenIndicators,
  onOpenTrades,
  onOpenGuide,
  onOpenCustomerService,
  onOpenLeaderboard,
  currentUser,
  onOpenAuth,
  onLogout,
  onCurrencyChange,
  isLiveBalanceLoaded = true,
  pendingDepositsTotal = 0,
  activeTrades = [],
  closedTrades = [],
  isMoreMenuOpen,
  moreMenuVariant = 'header',
  onMoreMenuOpenChange,
}) => {
  const [isAccountDropdownOpen, setIsAccountDropdownOpen] = useState(false);
  const [internalMenuOpen, setInternalMenuOpen] = useState(false);
  const isMenuOpen = isMoreMenuOpen !== undefined ? isMoreMenuOpen : internalMenuOpen;
  const setIsMenuOpen = (open: boolean, variant: 'header' | 'bottom' = 'header') => {
    setInternalMenuOpen(open);
    onMoreMenuOpenChange?.(open, variant);
  };

  return (
    <header className="h-14 sm:h-16 bg-[#121622] border-b border-slate-800 px-2 sm:px-4 flex items-center justify-between select-none shrink-0 relative z-40 w-full">
      {/* Left: Logo & Asset Selector */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
        {/* Quotex Pro Official Logo */}
        <div className="flex items-center gap-2 shrink-0 select-none py-0.5">
          <img
            src="/assets/aistudio/Screenshot_20261107_180739_Chrome_e9c5d30a.jpg"
            alt="Quotex Pro Logo"
            className="h-9 sm:h-11 w-auto max-w-[50px] sm:max-w-[58px] object-contain rounded-lg shadow-md shadow-black/60 border border-slate-750 hover:border-emerald-500/60 transition"
          />
          <div className="hidden lg:flex flex-col leading-none">
            <span className="font-black tracking-wider text-white text-sm sm:text-base flex items-center gap-1">
              QUOTEX <span className="text-emerald-400 text-[10px] font-mono font-bold bg-emerald-950/60 border border-emerald-500/40 px-1 py-0.2 rounded">PRO</span>
            </span>
            <span className="text-[9px] text-slate-400 font-medium">OTC Trading</span>
          </div>
        </div>

        {/* DOLLARS / BALANCE BOX (Placed on Left next to Logo Icon) */}
        <div className="relative">
          <div className="flex items-center gap-1 sm:gap-1.5 bg-[#171b26] border border-slate-750 hover:border-slate-600 p-1 sm:p-1.5 rounded-xl transition shrink-0 shadow-inner">
            {/* Direct 1-Click Switch Button: Tapping this instantly flips between Live & Demo */}
            <button
              type="button"
              onClick={() => onSelectAccountType(!isDemo)}
              title={`1-Click Switch: Live ($${liveBalance.toLocaleString()}) ⇄ Demo ($10,000)`}
              className={`px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg text-[9px] sm:text-[10px] font-black uppercase flex items-center gap-1 transition cursor-pointer select-none active:scale-95 ${
                isDemo
                  ? 'bg-amber-500/25 text-amber-300 border border-amber-500/40 hover:bg-amber-500/35'
                  : 'bg-emerald-500/25 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/35'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  isDemo ? 'bg-amber-400' : 'bg-emerald-400 animate-pulse'
                }`}
              />
              <span>{isDemo ? 'DEMO' : 'LIVE'}</span>
              <span className="text-[10px] text-white/70 font-mono font-bold">⇄</span>
            </button>

            {/* Click Balance to Open Account Dialog */}
            <button
              type="button"
              onClick={() => setIsAccountDropdownOpen(true)}
              title="Click to view Account Switcher details"
              className="text-right leading-none px-1 py-0.5 hover:opacity-90 flex items-center gap-1 cursor-pointer"
            >
              <div>
                <div
                  className={`text-xs sm:text-sm font-black font-mono tracking-tight ${
                    isDemo ? 'text-amber-300' : 'text-emerald-400'
                  }`}
                >
                  {!isDemo && currentUser && !isLiveBalanceLoaded
                    ? 'Sync...'
                    : `$${balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                </div>
                {!isDemo && currentUser && pendingDepositsTotal > 0 && (
                  <div className="text-[9px] font-mono font-bold text-amber-300 leading-tight">
                    ⏳ ${pendingDepositsTotal.toLocaleString()} Pending
                  </div>
                )}
              </div>
              <ChevronDown size={11} className="text-slate-400 shrink-0" />
            </button>

            {/* Quick Demo Reload Icon if in Demo */}
            {isDemo && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onResetBalance();
                }}
                title="Reset $10,000 Balance"
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <RotateCcw size={11} />
              </button>
            )}
          </div>

          {/* Quotex Account Switcher Modal / Overlay (NEVER CLIPPED) */}
          {isAccountDropdownOpen && (
            <>
              {/* Dark blur backdrop */}
              <div
                className="fixed inset-0 bg-black/70 backdrop-blur-xs z-[999]"
                onClick={() => setIsAccountDropdownOpen(false)}
              />

              {/* Floating account selector card */}
              <div className="fixed top-14 sm:top-16 left-2 sm:left-4 w-[94vw] sm:w-80 max-w-sm bg-[#161a25] border border-slate-700 rounded-2xl shadow-2xl p-3.5 z-[1000] animate-in fade-in zoom-in-95">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800 mb-2.5">
                  <span className="text-[11px] uppercase tracking-wider text-slate-400 font-black">
                    Switch Trading Account
                  </span>
                  <button
                    onClick={() => setIsAccountDropdownOpen(false)}
                    className="text-slate-400 hover:text-white text-xs font-bold px-1.5 py-0.5 rounded-md hover:bg-slate-800 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                {/* 1. LIVE ACCOUNT OPTION ($0.00 default) */}
                <div
                  onClick={() => {
                    onSelectAccountType(false);
                    setIsAccountDropdownOpen(false);
                  }}
                  className={`w-full p-3 rounded-xl flex items-center justify-between transition cursor-pointer mb-2.5 ${
                    !isDemo
                      ? 'bg-emerald-500/15 border-2 border-emerald-500 shadow-md shadow-emerald-500/20 text-white'
                      : 'bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-1.5 font-black text-xs text-white">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                      <span>Live Account (Real)</span>
                      {!isDemo && (
                        <span className="ml-1 text-[9px] bg-emerald-500 text-slate-950 font-black px-1.5 py-0.2 rounded-full">
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Real trading balance
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="font-mono font-black text-emerald-400 text-sm block">
                      {currentUser && !isLiveBalanceLoaded
                        ? 'Sync...'
                        : `$${liveBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                    </span>
                    {currentUser && pendingDepositsTotal > 0 && (
                      <span className="text-[10px] font-mono font-bold text-amber-300 block">
                        ⏳ +${pendingDepositsTotal.toLocaleString()} Pending Approval
                      </span>
                    )}
                    <span className="text-[9px] text-slate-400 font-bold uppercase">
                      {!isDemo ? 'In Use' : 'Tap to Switch'}
                    </span>
                  </div>
                </div>

                {/* 2. DEMO ACCOUNT OPTION ($10,000) */}
                <div
                  onClick={() => {
                    onSelectAccountType(true);
                    setIsAccountDropdownOpen(false);
                  }}
                  className={`w-full p-3 rounded-xl flex items-center justify-between transition cursor-pointer mb-3 ${
                    isDemo
                      ? 'bg-amber-500/15 border-2 border-amber-500 shadow-md shadow-amber-500/20 text-white'
                      : 'bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-1.5 font-black text-xs text-white">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
                      <span>Demo Account (Practice)</span>
                      {isDemo && (
                        <span className="ml-1 text-[9px] bg-amber-500 text-slate-950 font-black px-1.5 py-0.2 rounded-full">
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      $10,000 virtual balance
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="font-mono font-black text-amber-300 text-sm block">
                      ${demoBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    <span className="text-[9px] text-slate-400 font-bold uppercase">
                      {isDemo ? 'In Use' : 'Tap to Switch'}
                    </span>
                  </div>
                </div>

                {/* Quick actions inside popup */}
                <div className="pt-2 border-t border-slate-800 flex gap-2">
                  <button
                    onClick={() => {
                      setIsAccountDropdownOpen(false);
                      onOpenDeposit();
                    }}
                    className="flex-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition cursor-pointer text-center shadow-md shadow-emerald-500/20"
                  >
                    + Deposit Funds
                  </button>
                  <button
                    onClick={() => {
                      onResetBalance();
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
                    title="Reset Demo balance to $10,000"
                  >
                    Reset $10k
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Right: Deposit Button & Desktop Quick Actions */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {/* Desktop-only Quick Buttons: Leaderboard, Signals & Guide */}
        {onOpenLeaderboard && (
          <button
            onClick={onOpenLeaderboard}
            className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 hover:bg-amber-500/25 text-xs font-bold transition cursor-pointer shadow-sm group"
            title="Top Traders Leaderboard"
          >
            <Trophy size={14} className="text-amber-400 group-hover:scale-110 transition-transform" />
            <span>Leaderboard</span>
          </button>
        )}

        <button
          onClick={onOpenSignals}
          className="hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 hover:bg-amber-500/20 text-xs font-bold transition cursor-pointer"
        >
          <Zap size={13} className="animate-bounce" />
          <span>Signals</span>
        </button>

        <button
          onClick={onOpenGuide}
          className="hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold transition cursor-pointer"
        >
          <HelpCircle size={13} className="text-emerald-400" />
          <span>Guide</span>
        </button>

        {/* DEPOSIT BUTTON (Pinned at Top-Right Corner) */}
        <button
          onClick={() => onOpenDeposit('deposit')}
          className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-[#00e676] hover:bg-[#00c853] text-slate-950 font-black text-xs transition shadow-md shadow-emerald-500/20 cursor-pointer shrink-0"
        >
          <Plus size={14} className="stroke-[3]" />
          <span className="font-black tracking-wide">Deposit</span>
        </button>

        <MoreMenuModal
          isOpen={isMenuOpen}
          onClose={() => setIsMenuOpen(false, moreMenuVariant)}
          currentUser={currentUser}
          isDemo={isDemo}
          liveBalance={liveBalance}
          demoBalance={demoBalance}
          pendingRequestsCount={pendingRequestsCount}
          activeTrades={activeTrades}
          closedTrades={closedTrades}
          onSelectAccountType={onSelectAccountType}
          onResetBalance={onResetBalance}
          onOpenDeposit={onOpenDeposit}
          onOpenLeaderboard={onOpenLeaderboard}
          onOpenSignals={onOpenSignals}
          onOpenIndicators={onOpenIndicators}
          onOpenTrades={onOpenTrades}
          onOpenGuide={onOpenGuide}
          onOpenCustomerService={onOpenCustomerService}
          onOpenMerchantPortal={onOpenMerchantPortal}
          onOpenAuth={onOpenAuth}
          onLogout={onLogout}
          onCurrencyChange={onCurrencyChange}
          variant={moreMenuVariant}
        />
      </div>
    </header>
  );
};
