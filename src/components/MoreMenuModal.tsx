import React, { useState, useEffect } from 'react';
import {
  X,
  ChevronRight,
  ChevronLeft,
  Check,
  KeyRound,
  RotateCcw,
  Sliders,
  Shield,
  HelpCircle,
  ExternalLink,
  Copy,
  TrendingUp,
  TrendingDown,
  Activity,
  Gift,
  Percent,
  Sparkles,
  LogIn,
  UserPlus,
} from 'lucide-react';
import { Trade, UserAccount } from '../types/trading';
import { isAuthorizedAdmin } from '../utils/apiService';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserAccount | null;
  isDemo: boolean;
  liveBalance: number;
  demoBalance: number;
  pendingRequestsCount?: number;
  activeTrades?: Trade[];
  closedTrades?: Trade[];
  onSelectAccountType: (isDemo: boolean) => void;
  onResetBalance: () => void;
  onOpenDeposit: (tab?: 'deposit' | 'withdraw' | 'history') => void;
  onOpenLeaderboard?: () => void;
  onOpenSignals: () => void;
  onOpenIndicators?: () => void;
  onOpenTrades?: () => void;
  onOpenGuide: () => void;
  onOpenCustomerService?: () => void;
  onOpenMerchantPortal?: () => void;
  onOpenAuth: (tab?: 'login' | 'register' | 'forgot_password' | 'change_password') => void;
  onLogout: () => void;
  onCurrencyChange?: (currency: 'USD' | 'PKR' | 'EUR') => void;
  variant?: 'header' | 'bottom';
}

type SubView = 'main' | 'market' | 'analytics' | 'trades' | 'settings' | 'install' | 'join';

/* --- Exact Quotex More Menu SVG Icons --- */
const MarketCoinsIcon = () => (
  <svg viewBox="0 0 28 28" className="w-[26px] h-[26px] shrink-0" fill="none">
    {/* Right coin stack */}
    <ellipse cx="18" cy="7" rx="5.5" ry="2.2" fill="#FFFFFF" />
    <path d="M12.5 7v3.2c0 1.2 2.46 2.2 5.5 2.2s5.5-1 5.5-2.2V7c0 1.2-2.46 2.2-5.5 2.2S12.5 8.2 12.5 7z" fill="#FFFFFF" />
    <path d="M12.5 11.4v3.2c0 1.2 2.46 2.2 5.5 2.2s5.5-1 5.5-2.2v-3.2c0 1.2-2.46 2.2-5.5 2.2s-5.5-1-5.5-2.2z" fill="#FFFFFF" />
    <path d="M12.5 15.8V19c0 1.2 2.46 2.2 5.5 2.2s5.5-1 5.5-2.2v-3.2c0 1.2-2.46 2.2-5.5 2.2s-5.5-1-5.5-2.2z" fill="#FFFFFF" />
    {/* Front dollar coin */}
    <circle cx="10.2" cy="17.8" r="6.2" fill="#FFFFFF" stroke="#242938" strokeWidth="1.6" />
    <text
      x="10.2"
      y="20.6"
      textAnchor="middle"
      fill="#242938"
      fontSize="8.8"
      fontWeight="900"
      fontFamily="Inter, system-ui, sans-serif"
    >
      $
    </text>
  </svg>
);

const AnalyticsDonutIcon = () => (
  <svg viewBox="0 0 28 28" className="w-[26px] h-[26px] shrink-0" fill="none">
    <path
      d="M14 4.5a9.5 9.5 0 1 0 9.5 9.5A9.5 9.5 0 0 0 14 4.5zm0 5.3a4.2 4.2 0 1 1-4.2 4.2A4.2 4.2 0 0 1 14 9.8z"
      fill="#FFFFFF"
    />
    {/* Crisp dark slice dividers matching Quotex Analytics icon */}
    <line x1="14" y1="3.5" x2="14" y2="10" stroke="#242938" strokeWidth="1.9" />
    <line x1="17.8" y1="16.2" x2="22.8" y2="19.8" stroke="#242938" strokeWidth="1.9" />
    <line x1="10.2" y1="16.2" x2="5.2" y2="19.8" stroke="#242938" strokeWidth="1.9" />
  </svg>
);

const TopPodiumIcon = () => (
  <svg viewBox="0 0 28 28" className="w-[26px] h-[26px] shrink-0" fill="none">
    {/* Center tall pillar */}
    <rect x="10.8" y="7" width="6.4" height="14.5" rx="1" fill="#FFFFFF" />
    {/* Left medium pillar */}
    <rect x="5" y="10.5" width="4.6" height="11" rx="1" fill="#FFFFFF" />
    {/* Right shorter pillar */}
    <rect x="18.4" y="12.5" width="4.6" height="9" rx="1" fill="#FFFFFF" />
    {/* Subtle top highlight notch */}
    <rect x="12.2" y="4.8" width="3.6" height="1.5" rx="0.6" fill="#FFFFFF" opacity="0.85" />
  </svg>
);

const SignalsRadarIcon = () => (
  <svg viewBox="0 0 28 28" className="w-[26px] h-[26px] shrink-0" fill="none">
    <circle cx="14" cy="14.5" r="2.2" fill="#FFFFFF" />
    <path
      d="M10.1 18.4a5.5 5.5 0 1 1 7.8 0"
      stroke="#FFFFFF"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    <path
      d="M7.3 21.2a9.5 9.5 0 1 1 13.4 0"
      stroke="#FFFFFF"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
  </svg>
);

const SettingsGearIcon = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="currentColor">
    <path d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96a7.03 7.03 0 0 0-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84a.48.48 0 0 0-.48.41l-.36 2.54c-.59.24-1.13.56-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87a.48.48 0 0 0 .12.61l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.48-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z" />
  </svg>
);

const LogoutDoorIcon = () => (
  <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8" />
    <path d="M10 12h10" />
    <path d="M17 9l3 3-3 3" />
  </svg>
);

const AndroidBotIcon = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="#2da5ff">
    <path d="M17.6 11.48 19.44 8.3a.63.63 0 0 0-1.09-.63l-1.88 3.24a11.43 11.43 0 0 0-8.94 0L5.65 7.67a.63.63 0 0 0-1.09.63l1.84 3.18A10.8 10.8 0 0 0 1 20h22a10.8 10.8 0 0 0-5.4-8.52zM7 16.25a1.25 1.25 0 1 1 1.25-1.25A1.25 1.25 0 0 1 7 16.25zm10 0a1.25 1.25 0 1 1 1.25-1.25A1.25 1.25 0 0 1 17 16.25z" />
  </svg>
);

const JoinChatIcon = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="none" stroke="#2da5ff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4c0-1.1.9-2 2-2h8a2 2 0 0 1 2 2v5z" />
    <path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1" />
  </svg>
);

const MARKET_ITEMS = [
  {
    id: 'bonus_100',
    title: '100% Deposit Bonus',
    subtitle: 'Double your deposit balance automatically on $10+ deposits.',
    badge: 'ACTIVE',
    code: 'QUOTEX100',
  },
  {
    id: 'cashback_10',
    title: 'Weekly 10% Cashback',
    subtitle: 'Automatic cashback on live OTC trading turnover.',
    badge: 'AVAILABLE',
    code: 'CASHBACK10',
  },
  {
    id: 'risk_free',
    title: 'Risk-Free Trade Shield',
    subtitle: 'Recover your stake on eligible losing trades.',
    badge: 'VIP',
    code: 'RISKFREE',
  },
  {
    id: 'turnover_boost',
    title: 'Payout Booster (+5%)',
    subtitle: 'Higher payout percentages on EUR/USD & BTC/USDT OTC.',
    badge: 'NEW',
    code: 'BOOST5',
  },
];

export const MoreMenuModal: React.FC<Props> = ({
  isOpen,
  onClose,
  currentUser,
  isDemo,
  liveBalance,
  demoBalance,
  pendingRequestsCount = 0,
  activeTrades = [],
  closedTrades = [],
  onSelectAccountType,
  onResetBalance,
  onOpenDeposit,
  onOpenLeaderboard,
  onOpenSignals,
  onOpenIndicators,
  onOpenTrades,
  onOpenGuide,
  onOpenCustomerService,
  onOpenMerchantPortal,
  onOpenAuth,
  onLogout,
  onCurrencyChange,
  variant = 'header',
}) => {
  const [subView, setSubView] = useState<SubView>('main');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [installMessage, setInstallMessage] = useState<string | null>(null);
  const isAdminUser = isAuthorizedAdmin(currentUser);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setSubView('main');
      setInstallMessage(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Analytics calculations
  const totalTrades = closedTrades.length;
  const wonTrades = closedTrades.filter((t) => t.status === 'WON').length;
  const lostTrades = closedTrades.filter((t) => t.status === 'LOST').length;
  const winRate = totalTrades > 0 ? Math.round((wonTrades / totalTrades) * 100) : 0;
  const totalVolume = closedTrades.reduce((sum, t) => sum + t.amount, 0);
  const netProfit = closedTrades.reduce((sum, t) => {
    if (t.status === 'WON') return sum + t.payoutAmount;
    if (t.status === 'LOST') return sum - t.amount;
    return sum;
  }, 0);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(text);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          setInstallMessage('App installation started.');
        }
        setDeferredPrompt(null);
        return;
      } catch {
        // Fallback to install instructions view
      }
    }
    setSubView('install');
  };

  const handleTradesClick = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768 && onOpenTrades) {
      onClose();
      onOpenTrades();
    } else {
      setSubView('trades');
    }
  };

  const subViewTitle: Record<SubView, string> = {
    main: 'More',
    market: 'Market',
    analytics: 'Analytics',
    trades: 'Trades',
    settings: 'Settings',
    install: 'Install App',
    join: 'Join Us',
  };

  return (
    <div className="fixed inset-0 z-[120] flex justify-end bg-black/65 backdrop-blur-[2px] animate-in fade-in duration-150">
      {/* Clickable backdrop on desktop */}
      <div className="flex-1 hidden sm:block" onClick={onClose} />

      {/* Main Quotex "More" Panel */}
      <div
        className={`w-full sm:w-[410px] h-full text-white flex flex-col shadow-2xl sm:border-l sm:border-[#2a3042] overflow-hidden ${
          variant === 'bottom' ? 'bg-[#171a24]' : 'bg-[#1c202c]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-3.5 shrink-0">
          <div className="flex items-center gap-2.5">
            {subView !== 'main' && (
              <button
                type="button"
                onClick={() => setSubView('main')}
                className="p-1.5 -ml-1.5 rounded-lg bg-[#242938] hover:bg-[#2d3346] text-slate-300 hover:text-white transition cursor-pointer"
                aria-label="Back to More"
              >
                <ChevronLeft size={18} />
              </button>
            )}
            <h2 className="text-[22px] font-bold tracking-tight text-white leading-none">
              {subViewTitle[subView]}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-lg transition cursor-pointer ${
              variant === 'bottom'
                ? 'text-[#353b4d] hover:text-white hover:bg-[#222634]'
                : 'text-[#6a7288] hover:text-white hover:bg-[#242938]'
            }`}
            aria-label="Close More Menu"
          >
            <X size={24} strokeWidth={1.8} />
          </button>
        </div>

        {/* Scrollable Content Area */}
        <div className="flex-1 flex flex-col overflow-y-auto">
        {/* ===================== BOTTOM THREE-DOT MORE SCREEN ===================== */}
        {subView === 'main' && variant === 'bottom' && (
          <div className="flex-1 flex flex-col px-4 pt-2 pb-6">
            {/* Dynamic Registered Account Email */}
            <p className="text-[15px] font-normal text-[#6d7488] mb-4 px-0.5 truncate">
              {currentUser?.email || 'Not signed in'}
            </p>

            {/* 8 Dark Rounded Action Rows */}
            <div className="space-y-2.5">
              {[
                {
                  label: 'Deposit',
                  onClick: () => {
                    onClose();
                    onOpenDeposit('deposit');
                  },
                },
                {
                  label: 'Withdrawal',
                  onClick: () => {
                    onClose();
                    onOpenDeposit('withdraw');
                  },
                },
                {
                  label: 'Payments',
                  onClick: () => {
                    onClose();
                    onOpenDeposit('history');
                  },
                },
                {
                  label: 'Trades',
                  onClick: handleTradesClick,
                },
                {
                  label: 'Account',
                  onClick: () => {
                    onClose();
                    onOpenAuth('login');
                  },
                },
                {
                  label: 'Analytics',
                  onClick: () => setSubView('analytics'),
                },
                {
                  label: 'Tournaments',
                  onClick: () => {
                    onClose();
                    if (onOpenLeaderboard) onOpenLeaderboard();
                  },
                },
                {
                  label: 'Market',
                  onClick: () => setSubView('market'),
                },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.onClick}
                  className="w-full flex items-center justify-between px-4 py-[15px] rounded-[9px] bg-[#222634] hover:bg-[#2a2f40] active:scale-[0.99] transition cursor-pointer"
                >
                  <span className="text-[15.5px] font-semibold text-white tracking-normal">
                    {item.label}
                  </span>
                  <ChevronRight size={17} strokeWidth={2} className="text-[#5e6578]" />
                </button>
              ))}
              {isAdminUser && onOpenMerchantPortal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenMerchantPortal();
                  }}
                  className="w-full flex items-center justify-between px-4 py-[15px] rounded-[9px] bg-[#222634] hover:bg-[#2a2f40] border border-amber-500/35 active:scale-[0.99] transition cursor-pointer"
                >
                  <span className="text-[15.5px] font-semibold text-amber-300 tracking-normal flex items-center gap-2">
                    <span>Admin Portal</span>
                    {pendingRequestsCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10.5px] font-bold">
                        {pendingRequestsCount} Pending
                      </span>
                    )}
                  </span>
                  <ChevronRight size={17} strokeWidth={2} className="text-amber-400/80" />
                </button>
              )}
            </div>

            {/* Logout Row */}
            <div className="mt-6 px-3">
              {currentUser ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onLogout();
                  }}
                  className="inline-flex items-center gap-2.5 text-[#df5547] hover:text-[#f16658] text-[15.5px] font-semibold transition cursor-pointer"
                >
                  <LogoutDoorIcon />
                  <span>Logout</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth('login');
                  }}
                  className="inline-flex items-center gap-2.5 text-[#2694ff] hover:text-[#55acff] text-[15.5px] font-semibold transition cursor-pointer"
                >
                  <LogIn size={18} />
                  <span>Login</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* ===================== MAIN MORE SCREEN (HEADER VARIANT) ===================== */}
        {subView === 'main' && variant === 'header' && (
          <div className="flex-1 flex flex-col px-4 pb-6">
            {/* Top 4 Raised Feature Cards */}
            <div className="space-y-3">
              {/* 1. Market */}
              <button
                type="button"
                onClick={() => setSubView('market')}
                className="w-full flex items-center justify-between px-4 py-4 rounded-[10px] bg-[#242938] hover:bg-[#2b3143] active:scale-[0.99] transition cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <MarketCoinsIcon />
                  <span className="text-[15.5px] font-semibold text-white tracking-normal">
                    Market
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="w-[23px] h-[23px] rounded-full bg-[#2492ff] text-white text-[12px] font-bold flex items-center justify-center leading-none">
                    4
                  </span>
                  <ChevronRight size={17} strokeWidth={2.2} className="text-white/90" />
                </div>
              </button>

              {/* 2. Analytics */}
              <button
                type="button"
                onClick={() => setSubView('analytics')}
                className="w-full flex items-center justify-between px-4 py-4 rounded-[10px] bg-[#242938] hover:bg-[#2b3143] active:scale-[0.99] transition cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <AnalyticsDonutIcon />
                  <span className="text-[15.5px] font-semibold text-white tracking-normal">
                    Analytics
                  </span>
                </div>
                <ChevronRight size={17} strokeWidth={2.2} className="text-white/90" />
              </button>

              {/* 3. TOP */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onOpenLeaderboard) onOpenLeaderboard();
                }}
                className="w-full flex items-center justify-between px-4 py-4 rounded-[10px] bg-[#242938] hover:bg-[#2b3143] active:scale-[0.99] transition cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <TopPodiumIcon />
                  <span className="text-[15.5px] font-semibold text-white tracking-normal">
                    TOP
                  </span>
                </div>
                <ChevronRight size={17} strokeWidth={2.2} className="text-white/90" />
              </button>

              {/* 4. Signals */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSignals();
                }}
                className="w-full flex items-center justify-between px-4 py-4 rounded-[10px] bg-[#242938] hover:bg-[#2b3143] active:scale-[0.99] transition cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <SignalsRadarIcon />
                  <span className="text-[15.5px] font-semibold text-white tracking-normal">
                    Signals
                  </span>
                </div>
                <ChevronRight size={17} strokeWidth={2.2} className="text-white/90" />
              </button>
            </div>

            {/* Plain Text Financial & Trading Links */}
            <div className="mt-3 px-2 divide-y divide-transparent">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDeposit('deposit');
                }}
                className="w-full text-left py-3 text-[15.5px] font-medium text-[#e6eaf2] hover:text-white transition cursor-pointer"
              >
                Deposit
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDeposit('withdraw');
                }}
                className="w-full text-left py-3 text-[15.5px] font-medium text-[#e6eaf2] hover:text-white transition cursor-pointer"
              >
                Withdrawal
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDeposit('history');
                }}
                className="w-full text-left py-3 text-[15.5px] font-medium text-[#e6eaf2] hover:text-white transition cursor-pointer"
              >
                Payments
              </button>

              <button
                type="button"
                onClick={handleTradesClick}
                className="w-full text-left py-3 text-[15.5px] font-medium text-[#e6eaf2] hover:text-white transition cursor-pointer flex items-center justify-between"
              >
                <span>Trades</span>
                {activeTrades.length > 0 && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400">
                    {activeTrades.length} Live
                  </span>
                )}
              </button>

              {/* Admin Control Center shortcut (visible only to authorized Admin) */}
              {isAdminUser && onOpenMerchantPortal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenMerchantPortal();
                  }}
                  className="w-full text-left py-3 text-[15px] font-semibold text-amber-300 hover:text-amber-200 transition cursor-pointer flex items-center justify-between"
                >
                  <span>Admin Portal</span>
                  {pendingRequestsCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-bold">
                      {pendingRequestsCount} Pending
                    </span>
                  )}
                </button>
              )}
            </div>

            {/* Subtle Horizontal Divider */}
            <div className="border-t border-[#2c3244] my-2" />

            {/* Settings & Logout Row */}
            <div className="flex items-center justify-between px-1.5 py-3">
              <button
                type="button"
                onClick={() => setSubView('settings')}
                className="flex items-center gap-2.5 text-[#1f78d8] hover:text-[#3b96f5] text-[15.5px] font-medium transition cursor-pointer"
              >
                <SettingsGearIcon />
                <span>Settings</span>
              </button>

              {currentUser ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onLogout();
                  }}
                  className="flex items-center gap-2 text-[#cc4c3b] hover:text-[#e65e4c] text-[15.5px] font-medium transition cursor-pointer"
                >
                  <LogoutDoorIcon />
                  <span>Logout</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth('login');
                  }}
                  className="flex items-center gap-2 text-[#2492ff] hover:text-[#55acff] text-[15.5px] font-medium transition cursor-pointer"
                >
                  <LogIn size={17} />
                  <span>Login</span>
                </button>
              )}
            </div>

            {/* Bottom 2-Column Action Buttons */}
            <div className="grid grid-cols-2 gap-3 mt-2">
              <button
                type="button"
                onClick={handleInstallClick}
                className="flex items-center justify-center gap-2.5 py-3.5 px-3 rounded-[8px] bg-[#17365d] hover:bg-[#1e4576] active:scale-[0.98] text-white font-semibold text-[14.5px] transition cursor-pointer"
              >
                <AndroidBotIcon />
                <span>Install App</span>
              </button>

              <button
                type="button"
                onClick={() => setSubView('join')}
                className="flex items-center justify-center gap-2.5 py-3.5 px-3 rounded-[8px] bg-[#17365d] hover:bg-[#1e4576] active:scale-[0.98] text-white font-semibold text-[14.5px] transition cursor-pointer"
              >
                <JoinChatIcon />
                <span>Join Us</span>
              </button>
            </div>
          </div>
        )}

        {/* ===================== MARKET SUBVIEW (4 OFFERS) ===================== */}
        {subView === 'market' && (
          <div className="flex-1 px-4 pb-6 space-y-3">
            <p className="text-xs text-slate-400 px-1">
              4 active trading bonuses and promo codes available for your account.
            </p>
            {MARKET_ITEMS.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-[10px] bg-[#242938] border border-[#2f3649] space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-[#2492ff]/15 text-[#2492ff] flex items-center justify-center shrink-0">
                      {item.id === 'bonus_100' ? (
                        <Gift size={18} />
                      ) : item.id === 'cashback_10' ? (
                        <Percent size={18} />
                      ) : (
                        <Sparkles size={18} />
                      )}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">{item.title}</h3>
                      <p className="text-xs text-slate-400 mt-0.5">{item.subtitle}</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#2492ff]/20 text-[#55acff] shrink-0">
                    {item.badge}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleCopy(item.code)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1c202c] border border-[#343c52] text-xs font-mono font-bold text-slate-200 hover:border-[#2492ff] transition cursor-pointer"
                  >
                    {copiedCode === item.code ? (
                      <>
                        <Check size={13} className="text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy size={13} className="text-slate-400" />
                        <span>{item.code}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenDeposit('deposit');
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-[#0faf59] hover:bg-[#12c264] text-white text-xs font-bold transition cursor-pointer"
                  >
                    Activate
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ===================== ANALYTICS SUBVIEW ===================== */}
        {subView === 'analytics' && (
          <div className="flex-1 px-4 pb-6 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-[10px] bg-[#242938] border border-[#2f3649]">
                <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                  Trades Closed
                </p>
                <p className="text-xl font-black font-mono text-white mt-1">{totalTrades}</p>
              </div>
              <div className="p-3.5 rounded-[10px] bg-[#242938] border border-[#2f3649]">
                <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                  Profitability
                </p>
                <p className="text-xl font-black font-mono text-[#0faf59] mt-1">{winRate}%</p>
              </div>
              <div className="p-3.5 rounded-[10px] bg-[#242938] border border-[#2f3649]">
                <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                  Trading Volume
                </p>
                <p className="text-lg font-black font-mono text-white mt-1">
                  ${totalVolume.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
              <div className="p-3.5 rounded-[10px] bg-[#242938] border border-[#2f3649]">
                <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                  Net P&amp;L
                </p>
                <p
                  className={`text-lg font-black font-mono mt-1 ${
                    netProfit >= 0 ? 'text-[#0faf59]' : 'text-rose-400'
                  }`}
                >
                  {netProfit >= 0 ? '+' : '-'}$
                  {Math.abs(netProfit).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-[10px] bg-[#242938] border border-[#2f3649] space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-emerald-400">Won: {wonTrades}</span>
                <span className="text-rose-400">Lost: {lostTrades}</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#1c202c] overflow-hidden flex">
                <div
                  className="bg-[#0faf59] h-full transition-all"
                  style={{ width: `${totalTrades > 0 ? winRate : 50}%` }}
                />
                <div
                  className="bg-rose-500 h-full transition-all"
                  style={{ width: `${totalTrades > 0 ? 100 - winRate : 50}%` }}
                />
              </div>
            </div>

            {onOpenIndicators && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenIndicators();
                }}
                className="w-full py-3.5 px-4 rounded-[10px] bg-[#242938] hover:bg-[#2b3143] border border-[#2f3649] flex items-center justify-between text-sm font-semibold text-white transition cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Sliders size={16} className="text-[#2492ff]" />
                  <span>Chart Technical Indicators</span>
                </span>
                <ChevronRight size={16} className="text-slate-400" />
              </button>
            )}
          </div>
        )}

        {/* ===================== TRADES SUBVIEW (DESKTOP) ===================== */}
        {subView === 'trades' && (
          <div className="flex-1 px-4 pb-6 space-y-3">
            <div className="flex items-center justify-between px-1 text-xs text-slate-400 font-semibold">
              <span>Active: {activeTrades.length}</span>
              <span>Closed: {closedTrades.length}</span>
            </div>

            {activeTrades.length === 0 && closedTrades.length === 0 ? (
              <div className="p-8 rounded-[10px] bg-[#242938] text-center space-y-2">
                <Activity size={28} className="mx-auto text-slate-500" />
                <p className="text-sm font-semibold text-slate-300">No trades yet</p>
                <p className="text-xs text-slate-400">
                  Place a UP or DOWN trade on the chart to view your history here.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {activeTrades.map((tr) => (
                  <div
                    key={tr.id}
                    className="p-3 rounded-[10px] bg-[#242938] border border-emerald-500/30 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      {tr.direction === 'UP' ? (
                        <TrendingUp size={16} className="text-emerald-400" />
                      ) : (
                        <TrendingDown size={16} className="text-rose-400" />
                      )}
                      <div>
                        <p className="text-xs font-bold text-white">{tr.assetName}</p>
                        <p className="text-[11px] text-emerald-400 font-semibold">Active Trade</p>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold text-white">
                      ${tr.amount.toFixed(2)}
                    </span>
                  </div>
                ))}

                {closedTrades.slice(0, 20).map((tr) => (
                  <div
                    key={tr.id}
                    className="p-3 rounded-[10px] bg-[#242938] border border-[#2f3649] flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      {tr.direction === 'UP' ? (
                        <TrendingUp size={16} className="text-emerald-400" />
                      ) : (
                        <TrendingDown size={16} className="text-rose-400" />
                      )}
                      <div>
                        <p className="text-xs font-bold text-white">{tr.assetName}</p>
                        <p className="text-[11px] text-slate-400">
                          {new Date(tr.entryTime).toLocaleTimeString()}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p
                        className={`font-mono text-xs font-bold ${
                          tr.status === 'WON' ? 'text-[#0faf59]' : 'text-rose-400'
                        }`}
                      >
                        {tr.status === 'WON'
                          ? `+$${tr.payoutAmount.toFixed(2)}`
                          : `-$${tr.amount.toFixed(2)}`}
                      </p>
                      <p className="text-[10px] text-slate-400 uppercase">{tr.status}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ===================== SETTINGS SUBVIEW ===================== */}
        {subView === 'settings' && (
          <div className="flex-1 px-4 pb-6 space-y-3.5">
            {/* Account Summary Card */}
            {currentUser ? (
              <div className="p-4 rounded-[10px] bg-[#242938] border border-[#2f3649] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-400 truncate">
                    {currentUser.email}
                  </span>
                  {isAdminUser && (
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-300">
                      ADMIN
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                  <span>Trader ID: {currentUser.id}</span>
                  <span className="text-amber-300 font-bold">{currentUser.currency}</span>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth('login');
                  }}
                  className="py-3 rounded-[10px] bg-[#242938] hover:bg-[#2b3143] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogIn size={14} className="text-[#2492ff]" />
                  <span>Login</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth('register');
                  }}
                  className="py-3 rounded-[10px] bg-[#0faf59] hover:bg-[#12c264] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <UserPlus size={14} />
                  <span>Registration</span>
                </button>
              </div>
            )}

            {/* Account Mode Switch */}
            <div className="p-4 rounded-[10px] bg-[#242938] border border-[#2f3649] space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Trading Account
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onSelectAccountType(false)}
                  className={`py-2.5 px-3 rounded-lg text-xs font-bold border transition cursor-pointer ${
                    !isDemo
                      ? 'bg-[#0faf59]/20 border-[#0faf59] text-emerald-300'
                      : 'bg-[#1c202c] border-[#31384c] text-slate-400 hover:text-white'
                  }`}
                >
                  Live (${liveBalance.toLocaleString()})
                </button>
                <button
                  type="button"
                  onClick={() => onSelectAccountType(true)}
                  className={`py-2.5 px-3 rounded-lg text-xs font-bold border transition cursor-pointer ${
                    isDemo
                      ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                      : 'bg-[#1c202c] border-[#31384c] text-slate-400 hover:text-white'
                  }`}
                >
                  Demo (${demoBalance.toLocaleString()})
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  onResetBalance();
                  onClose();
                }}
                className="w-full py-2 rounded-lg bg-[#1c202c] hover:bg-[#2b3143] border border-[#31384c] text-xs font-semibold text-slate-300 flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <RotateCcw size={13} />
                <span>Top Up Demo ($10,000)</span>
              </button>
            </div>

            {/* Currency Selection */}
            {currentUser && onCurrencyChange && (
              <div className="p-4 rounded-[10px] bg-[#242938] border border-[#2f3649] space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Account Currency
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(['USD', 'PKR', 'EUR'] as const).map((curr) => (
                    <button
                      key={curr}
                      type="button"
                      onClick={() => onCurrencyChange(curr)}
                      className={`py-2 rounded-lg text-xs font-bold border transition cursor-pointer ${
                        currentUser.currency === curr
                          ? 'border-[#2492ff] bg-[#2492ff]/20 text-white'
                          : 'border-[#31384c] bg-[#1c202c] text-slate-400 hover:text-white'
                      }`}
                    >
                      {curr}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Security & Platform Actions */}
            <div className="space-y-2">
              {currentUser && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth('change_password');
                  }}
                  className="w-full p-3.5 rounded-[10px] bg-[#242938] hover:bg-[#2b3143] flex items-center justify-between text-sm font-medium text-white cursor-pointer transition"
                >
                  <span className="flex items-center gap-2.5">
                    <KeyRound size={16} className="text-amber-400" />
                    <span>Change Password</span>
                  </span>
                  <ChevronRight size={16} className="text-slate-400" />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenGuide();
                }}
                className="w-full p-3.5 rounded-[10px] bg-[#242938] hover:bg-[#2b3143] flex items-center justify-between text-sm font-medium text-white cursor-pointer transition"
              >
                <span className="flex items-center gap-2.5">
                  <HelpCircle size={16} className="text-emerald-400" />
                  <span>Trading Guide &amp; Help</span>
                </span>
                <ChevronRight size={16} className="text-slate-400" />
              </button>

              {isAdminUser && onOpenMerchantPortal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenMerchantPortal();
                  }}
                  className="w-full p-3.5 rounded-[10px] bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 flex items-center justify-between text-sm font-bold text-amber-300 cursor-pointer transition"
                >
                  <span className="flex items-center gap-2.5">
                    <Shield size={16} />
                    <span>Admin Control Center</span>
                  </span>
                  {pendingRequestsCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-bold">
                      {pendingRequestsCount}
                    </span>
                  )}
                </button>
              )}
            </div>
          </div>
        )}

        {/* ===================== INSTALL APP SUBVIEW ===================== */}
        {subView === 'install' && (
          <div className="flex-1 px-4 pb-6 space-y-4">
            <div className="p-5 rounded-[12px] bg-[#242938] border border-[#2f3649] text-center space-y-3">
              <div className="w-12 h-12 rounded-xl bg-[#17365d] mx-auto flex items-center justify-center">
                <AndroidBotIcon />
              </div>
              <h3 className="text-base font-bold text-white">Install Quotex Pro App</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Add Quotex Pro directly to your home screen for full-screen mobile trading, faster
                chart updates, and instant cashier access.
              </p>
              {installMessage && (
                <p className="text-xs text-emerald-400 font-semibold">{installMessage}</p>
              )}
            </div>

            <div className="p-4 rounded-[10px] bg-[#242938] border border-[#2f3649] space-y-2.5 text-xs text-slate-300">
              <p className="font-bold text-white text-sm">Android (Chrome)</p>
              <p>1. Tap the browser menu (⋮) in the top right corner.</p>
              <p>2. Select &ldquo;Install app&rdquo; or &ldquo;Add to Home screen&rdquo;.</p>
              <p>3. Tap &ldquo;Install&rdquo; to launch directly from your home screen.</p>
            </div>

            <div className="p-4 rounded-[10px] bg-[#242938] border border-[#2f3649] space-y-2.5 text-xs text-slate-300">
              <p className="font-bold text-white text-sm">iPhone / iPad (Safari)</p>
              <p>1. Tap the Share icon at the bottom of Safari.</p>
              <p>2. Scroll down and select &ldquo;Add to Home Screen&rdquo;.</p>
            </div>
          </div>
        )}

        {/* ===================== JOIN US SUBVIEW ===================== */}
        {subView === 'join' && (
          <div className="flex-1 px-4 pb-6 space-y-3.5">
            <div className="p-5 rounded-[12px] bg-[#242938] border border-[#2f3649] text-center space-y-2">
              <div className="w-12 h-12 rounded-xl bg-[#17365d] mx-auto flex items-center justify-center">
                <JoinChatIcon />
              </div>
              <h3 className="text-base font-bold text-white">Join Our Trading Community</h3>
              <p className="text-xs text-slate-400">
                Get live market updates, deposit support, and exclusive signal alerts.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSignals();
              }}
              className="w-full p-4 rounded-[10px] bg-[#242938] hover:bg-[#2b3143] border border-[#2f3649] flex items-center justify-between cursor-pointer transition"
            >
              <div className="text-left">
                <p className="text-sm font-bold text-white">VIP Trading Signals</p>
                <p className="text-xs text-slate-400 mt-0.5">Live OTC signal alerts &amp; accuracy tracker</p>
              </div>
              <ExternalLink size={16} className="text-[#2da5ff]" />
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenGuide();
              }}
              className="w-full p-4 rounded-[10px] bg-[#242938] hover:bg-[#2b3143] border border-[#2f3649] flex items-center justify-between cursor-pointer transition"
            >
              <div className="text-left">
                <p className="text-sm font-bold text-white">24/7 Support &amp; Guide</p>
                <p className="text-xs text-slate-400 mt-0.5">Deposit, withdrawal &amp; platform assistance</p>
              </div>
              <ExternalLink size={16} className="text-[#2da5ff]" />
            </button>
          </div>
        )}
        </div>

        {/* Bottom 5-Icon Bar for Bottom More Screen */}
        {variant === 'bottom' && (
          <nav
            aria-label="More Bottom Navigation"
            className="shrink-0 w-full bg-[#171a24] border-t border-white/[0.04] pb-[env(safe-area-inset-bottom)]"
          >
            <div className="grid grid-cols-5 h-[56px]">
              {/* 1. Customer Service (?) */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onOpenCustomerService) {
                    onOpenCustomerService();
                  } else {
                    onOpenGuide();
                  }
                }}
                aria-label="Customer Service"
                className="h-full flex items-center justify-center text-[#4f566a] hover:text-slate-200 transition active:scale-95 cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-[23px] h-[23px]" fill="none">
                  <path
                    d="M12 2.8C6.9 2.8 2.8 6.55 2.8 11.2C2.8 13.15 3.5 14.95 4.7 16.38L3.45 20.35C3.32 20.76 3.72 21.14 4.12 20.98L8.05 19.38C9.28 19.84 10.6 20.1 12 20.1C17.1 20.1 21.2 16.35 21.2 11.45C21.2 6.55 17.1 2.8 12 2.8Z"
                    fill="currentColor"
                  />
                  <path
                    d="M9.8 9.3C9.92 8.2 10.84 7.45 12.1 7.45C13.42 7.45 14.3 8.24 14.3 9.35C14.3 10.16 13.86 10.68 13.06 11.15C12.44 11.52 12.2 11.85 12.2 12.5V12.9"
                    stroke="#171a24"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                  />
                  <circle cx="12.15" cy="15.45" r="1.05" fill="#171a24" />
                </svg>
              </button>

              {/* 2. Chart / Trade */}
              <button
                type="button"
                onClick={onClose}
                aria-label="Trade Chart"
                className="h-full flex items-center justify-center text-[#4f566a] hover:text-slate-200 transition active:scale-95 cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-[22px] h-[22px]" fill="none">
                  <rect x="3" y="4" width="18" height="16" rx="2.8" stroke="currentColor" strokeWidth="1.9" />
                  <path
                    d="M6.2 15.2L9.8 11.4L12.6 13.8L16.5 9.2L18.2 11"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>

              {/* 3. Account / Profile */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth('login');
                }}
                aria-label="Account Profile"
                className="h-full flex items-center justify-center text-[#4f566a] hover:text-slate-200 transition active:scale-95 cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-[23px] h-[23px]" fill="none">
                  <circle cx="12" cy="7.8" r="3.9" fill="currentColor" />
                  <path
                    d="M4.8 19.5C4.8 16.05 7.75 13.5 12 13.5C16.25 13.5 19.2 16.05 19.2 19.5C19.2 20.28 18.58 20.9 17.8 20.9H6.2C5.42 20.9 4.8 20.28 4.8 19.5Z"
                    fill="currentColor"
                  />
                </svg>
              </button>

              {/* 4. Settings */}
              <button
                type="button"
                onClick={() => setSubView('settings')}
                aria-label="Settings"
                className={`h-full flex items-center justify-center transition active:scale-95 cursor-pointer ${
                  subView === 'settings' ? 'text-white' : 'text-[#4f566a] hover:text-slate-200'
                }`}
              >
                <svg viewBox="0 0 24 24" className="w-[22px] h-[22px]" fill="currentColor">
                  <path d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96a7.03 7.03 0 0 0-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84a.48.48 0 0 0-.48.41l-.36 2.54c-.59.24-1.13.56-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87a.48.48 0 0 0 .12.61l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.48-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z" />
                </svg>
              </button>

              {/* 5. More (...) Active White */}
              <button
                type="button"
                onClick={() => {
                  if (subView !== 'main') {
                    setSubView('main');
                  } else {
                    onClose();
                  }
                }}
                aria-label="More"
                className={`h-full flex items-center justify-center transition active:scale-95 cursor-pointer ${
                  subView === 'main' ? 'text-white' : 'text-[#4f566a] hover:text-slate-200'
                }`}
              >
                <svg viewBox="0 0 24 24" className="w-[23px] h-[23px]" fill="none">
                  <rect x="3" y="3.5" width="18" height="17" rx="4.5" fill="currentColor" />
                  <circle cx="8" cy="12" r="1.4" fill="#171a24" />
                  <circle cx="12" cy="12" r="1.4" fill="#171a24" />
                  <circle cx="16" cy="12" r="1.4" fill="#171a24" />
                </svg>
              </button>
            </div>
          </nav>
        )}
      </div>
    </div>
  );
};
