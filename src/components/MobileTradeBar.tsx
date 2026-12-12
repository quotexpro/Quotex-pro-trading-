import React, { useState, useMemo, useId } from 'react';
import { Asset, TradeDirection } from '../types/trading';
import { Language } from '../utils/i18n';
import { ArrowUp, ArrowDown, Plus, Minus, ChevronDown, Search, X } from 'lucide-react';
import { TradeTimePicker, TradeTimeMode } from './TradeTimePicker';

type BottomNavTab = 'trade' | 'help' | 'profile' | 'tournaments' | 'more';

interface Props {
  asset: Asset;
  assets?: Asset[];
  onSelectAsset?: (asset: Asset) => void;
  balance: number;
  isDemo?: boolean;
  onToggleAccount?: () => void;
  onOpenDeposit?: () => void;
  lang: Language;
  onExecuteTrade: (direction: TradeDirection, amount: number, durationSeconds: number) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  activeTradesCount: number;
  onToggleTradesDrawer: () => void;
  timeframe?: number;
  onOpenLeaderboard?: () => void;
  onOpenGuide?: () => void;
  onOpenCustomerService?: () => void;
  onOpenProfile?: () => void;
  onOpenMoreMenu?: () => void;
  activeBottomTab?: BottomNavTab;
}

const FlagCircle: React.FC<{ code: string; className?: string }> = ({ code, className = '' }) => {
  const clipId = useId();
  const c = code.toUpperCase();

  if (c === 'EUR') {
    return (
      <svg viewBox="0 0 24 24" className={`w-[16px] h-[16px] rounded-full shrink-0 ${className}`}>
        <circle cx="12" cy="12" r="12" fill="#003399" />
        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
          const rad = (deg * Math.PI) / 180;
          return (
            <circle
              key={deg}
              cx={12 + Math.cos(rad) * 7.2}
              cy={12 + Math.sin(rad) * 7.2}
              r="0.95"
              fill="#FFCC00"
            />
          );
        })}
      </svg>
    );
  }

  if (c === 'USD') {
    return (
      <svg viewBox="0 0 24 24" className={`w-[16px] h-[16px] rounded-full shrink-0 ${className}`}>
        <defs>
          <clipPath id={clipId}>
            <circle cx="12" cy="12" r="12" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <rect width="24" height="24" fill="#ffffff" />
          <rect y="0" width="24" height="2.4" fill="#d32f2f" />
          <rect y="4.8" width="24" height="2.4" fill="#d32f2f" />
          <rect y="9.6" width="24" height="2.4" fill="#d32f2f" />
          <rect y="14.4" width="24" height="2.4" fill="#d32f2f" />
          <rect y="19.2" width="24" height="2.4" fill="#d32f2f" />
          <rect x="0" y="0" width="12.5" height="12" fill="#1e3a8a" />
          <circle cx="3.2" cy="3" r="0.8" fill="#ffffff" />
          <circle cx="6.4" cy="3" r="0.8" fill="#ffffff" />
          <circle cx="9.6" cy="3" r="0.8" fill="#ffffff" />
          <circle cx="4.8" cy="6" r="0.8" fill="#ffffff" />
          <circle cx="8" cy="6" r="0.8" fill="#ffffff" />
          <circle cx="3.2" cy="9" r="0.8" fill="#ffffff" />
          <circle cx="6.4" cy="9" r="0.8" fill="#ffffff" />
          <circle cx="9.6" cy="9" r="0.8" fill="#ffffff" />
        </g>
      </svg>
    );
  }

  if (c === 'GBP') {
    return (
      <svg viewBox="0 0 24 24" className={`w-[16px] h-[16px] rounded-full shrink-0 ${className}`}>
        <defs>
          <clipPath id={clipId}>
            <circle cx="12" cy="12" r="12" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <rect width="24" height="24" fill="#012169" />
          <path d="M0 0L24 24M24 0L0 24" stroke="#ffffff" strokeWidth="4.2" />
          <path d="M0 0L24 24M24 0L0 24" stroke="#C8102E" strokeWidth="2.1" />
          <path d="M12 0V24M0 12H24" stroke="#ffffff" strokeWidth="5.6" />
          <path d="M12 0V24M0 12H24" stroke="#C8102E" strokeWidth="3.2" />
        </g>
      </svg>
    );
  }

  if (c === 'JPY') {
    return (
      <svg viewBox="0 0 24 24" className={`w-[16px] h-[16px] rounded-full shrink-0 ${className}`}>
        <circle cx="12" cy="12" r="12" fill="#ffffff" />
        <circle cx="12" cy="12" r="5.5" fill="#bc002d" />
      </svg>
    );
  }

  if (c === 'PKR') {
    return (
      <svg viewBox="0 0 24 24" className={`w-[16px] h-[16px] rounded-full shrink-0 ${className}`}>
        <defs>
          <clipPath id={clipId}>
            <circle cx="12" cy="12" r="12" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <rect width="24" height="24" fill="#01411c" />
          <rect x="0" y="0" width="6.5" height="24" fill="#ffffff" />
          <circle cx="15" cy="12" r="4.6" fill="#ffffff" />
          <circle cx="16.6" cy="10.9" r="3.9" fill="#01411c" />
        </g>
      </svg>
    );
  }

  if (c === 'INR') {
    return (
      <svg viewBox="0 0 24 24" className={`w-[16px] h-[16px] rounded-full shrink-0 ${className}`}>
        <defs>
          <clipPath id={clipId}>
            <circle cx="12" cy="12" r="12" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <rect y="0" width="24" height="8" fill="#FF9933" />
          <rect y="8" width="24" height="8" fill="#ffffff" />
          <rect y="16" width="24" height="8" fill="#138808" />
          <circle cx="12" cy="12" r="2.4" fill="none" stroke="#000080" strokeWidth="1.2" />
        </g>
      </svg>
    );
  }

  if (c === 'BDT') {
    return (
      <svg viewBox="0 0 24 24" className={`w-[16px] h-[16px] rounded-full shrink-0 ${className}`}>
        <circle cx="12" cy="12" r="12" fill="#006a4e" />
        <circle cx="11" cy="12" r="5" fill="#f42a41" />
      </svg>
    );
  }

  if (c === 'CAD') {
    return (
      <svg viewBox="0 0 24 24" className={`w-[16px] h-[16px] rounded-full shrink-0 ${className}`}>
        <defs>
          <clipPath id={clipId}>
            <circle cx="12" cy="12" r="12" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <rect x="0" width="6.5" height="24" fill="#d80621" />
          <rect x="6.5" width="11" height="24" fill="#ffffff" />
          <rect x="17.5" width="6.5" height="24" fill="#d80621" />
          <circle cx="12" cy="12" r="3.2" fill="#d80621" />
        </g>
      </svg>
    );
  }

  if (c === 'AUD' || c === 'NZD') {
    return (
      <svg viewBox="0 0 24 24" className={`w-[16px] h-[16px] rounded-full shrink-0 ${className}`}>
        <circle cx="12" cy="12" r="12" fill="#00247d" />
        <path d="M2 8H12M7 3V13" stroke="#ffffff" strokeWidth="2.5" />
        <path d="M2 8H12M7 3V13" stroke="#cf142b" strokeWidth="1.3" />
        <circle cx="17" cy="9" r="1.2" fill="#ffffff" />
        <circle cx="16" cy="15.5" r="1.4" fill="#ffffff" />
      </svg>
    );
  }

  if (c === 'CHF') {
    return (
      <svg viewBox="0 0 24 24" className={`w-[16px] h-[16px] rounded-full shrink-0 ${className}`}>
        <circle cx="12" cy="12" r="12" fill="#d52b1e" />
        <rect x="10" y="6" width="4" height="12" fill="#ffffff" />
        <rect x="6" y="10" width="12" height="4" fill="#ffffff" />
      </svg>
    );
  }

  if (c === 'BTC') {
    return (
      <svg viewBox="0 0 24 24" className={`w-[16px] h-[16px] rounded-full shrink-0 ${className}`}>
        <circle cx="12" cy="12" r="12" fill="#f7931a" />
        <text x="12" y="16" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="800" fontFamily="sans-serif">
          ₿
        </text>
      </svg>
    );
  }

  if (c === 'ETH') {
    return (
      <svg viewBox="0 0 24 24" className={`w-[16px] h-[16px] rounded-full shrink-0 ${className}`}>
        <circle cx="12" cy="12" r="12" fill="#627eea" />
        <path d="M12 4.5L7.5 12L12 14.8L16.5 12L12 4.5Z" fill="#ffffff" />
        <path d="M12 16L7.5 13.3L12 19.5L16.5 13.3L12 16Z" fill="#dbe4ff" />
      </svg>
    );
  }

  const fallbackBg =
    c === 'XAU' || c === 'GOLD'
      ? '#d97706'
      : c === 'XAG' || c === 'SILVER'
      ? '#64748b'
      : '#2694ff';

  return (
    <svg viewBox="0 0 24 24" className={`w-[16px] h-[16px] rounded-full shrink-0 ${className}`}>
      <circle cx="12" cy="12" r="12" fill={fallbackBg} />
      <text x="12" y="15.5" textAnchor="middle" fill="#ffffff" fontSize="8.5" fontWeight="800" fontFamily="sans-serif">
        {c.slice(0, 3)}
      </text>
    </svg>
  );
};

const PairFlagBadge: React.FC<{ symbol: string }> = ({ symbol }) => {
  const parts = symbol.split('/');
  if (parts.length === 2) {
    return (
      <div className="flex items-center shrink-0">
        <FlagCircle code={parts[0]} />
        <FlagCircle code={parts[1]} className="-ml-1.5 ring-[1.5px] ring-[#1f2330]" />
      </div>
    );
  }
  return <FlagCircle code={symbol.slice(0, 3)} />;
};

function formatNumberClean(val: number): string {
  const rounded = Math.round(val * 100) / 100;
  return Number.isInteger(rounded)
    ? rounded.toLocaleString('en-US')
    : rounded.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

export const MobileTradeBar: React.FC<Props> = ({
  asset,
  assets = [],
  onSelectAsset,
  balance,
  onExecuteTrade,
  onToggleTradesDrawer,
  onOpenLeaderboard,
  onOpenGuide,
  onOpenCustomerService,
  onOpenProfile,
  onOpenMoreMenu,
  activeBottomTab = 'trade',
}) => {
  const [duration, setDuration] = useState<number>(60); // 00:01:00 default
  const [timeMode, setTimeMode] = useState<TradeTimeMode>('timer');
  const [targetExpiryMs, setTargetExpiryMs] = useState<number | null>(null);
  const [amount, setAmount] = useState<number>(10);
  const [percentMode, setPercentMode] = useState<boolean>(false);
  const [percentValue, setPercentValue] = useState<number>(5);
  const [isEditingAmount, setIsEditingAmount] = useState<boolean>(false);
  const [showTimePicker, setShowTimePicker] = useState<boolean>(false);
  const [showMarketPicker, setShowMarketPicker] = useState<boolean>(false);
  const [marketSearch, setMarketSearch] = useState<string>('');
  const [marketCategory, setMarketCategory] = useState<string>('all');
  const [isPendingTrade, setIsPendingTrade] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const effectiveAmount = percentMode
    ? Math.max(1, Math.round((Math.max(0, balance) * (percentValue / 100)) * 100) / 100)
    : amount;

  const profitAmount = effectiveAmount * (asset.payout / 100);
  const totalPayout = effectiveAmount + profitAmount;

  const filteredAssets = useMemo(() => {
    const q = marketSearch.trim().toLowerCase();
    return assets.filter((item) => {
      const catMatch = marketCategory === 'all' || item.category === marketCategory;
      const qMatch =
        !q ||
        item.symbol.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q);
      return catMatch && qMatch;
    });
  }, [assets, marketSearch, marketCategory]);

  const handleTrade = (dir: TradeDirection) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    let tradeDuration = duration;
    if (timeMode === 'time' && targetExpiryMs !== null) {
      const remainingSec = Math.round((targetExpiryMs - Date.now()) / 1000);
      tradeDuration = remainingSec >= 5 ? remainingSec : duration;
    }
    onExecuteTrade(dir, effectiveAmount, tradeDuration);
    setTimeout(() => setIsSubmitting(false), 250);
  };

  const handleDecrement = () => {
    if (percentMode) {
      setPercentValue((prev) => Math.max(1, prev - 1));
    } else {
      setAmount((prev) => {
        if (prev > 100) return Math.max(1, prev - 50);
        if (prev > 20) return Math.max(1, prev - 5);
        return Math.max(1, prev - 1);
      });
    }
  };

  const handleIncrement = () => {
    if (percentMode) {
      setPercentValue((prev) => Math.min(100, prev + 1));
    } else {
      setAmount((prev) => {
        if (prev >= 100) return prev + 50;
        if (prev >= 20) return prev + 5;
        return prev + 1;
      });
    }
  };

  return (
    <div className="md:hidden w-full bg-[#1f2330] border-t border-white/[0.06] shrink-0 select-none shadow-2xl z-30 relative">
      {/* Market Pair Picker Popover */}
      {showMarketPicker && (
        <div className="absolute bottom-full left-0 right-0 z-50 bg-[#181c28] border-t border-x border-[#2f364b] rounded-t-2xl shadow-2xl max-h-[60vh] flex flex-col animate-in slide-in-from-bottom-2 duration-150">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#272d40]">
            <span className="text-sm font-bold text-white">Select Market</span>
            <button
              type="button"
              onClick={() => setShowMarketPicker(false)}
              className="p-1 rounded-lg text-[#7e879c] hover:text-white hover:bg-[#252a3b] cursor-pointer"
              aria-label="Close Market Selector"
            >
              <X size={18} />
            </button>
          </div>

          <div className="px-3.5 pt-2.5 pb-2 space-y-2 border-b border-[#272d40]">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6f768a]" />
              <input
                type="text"
                value={marketSearch}
                onChange={(e) => setMarketSearch(e.target.value)}
                placeholder="Search pair (EUR/USD, BTC...)"
                className="w-full pl-8.5 pr-3 py-2 rounded-lg bg-[#222634] border border-[#31384c] text-xs text-white placeholder-[#6f768a] focus:outline-none focus:border-[#2d8cff]"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {[
                { id: 'all', label: 'All' },
                { id: 'currencies', label: 'Currencies' },
                { id: 'crypto', label: 'Crypto' },
                { id: 'commodities', label: 'Commodities' },
                { id: 'stocks', label: 'Stocks' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setMarketCategory(cat.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                    marketCategory === cat.id
                      ? 'bg-[#2d8cff] text-white'
                      : 'bg-[#222634] text-[#9aa3b8] hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#252b3d]">
            {filteredAssets.map((item) => {
              const isSelected = item.id === asset.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectAsset?.(item);
                    setShowMarketPicker(false);
                  }}
                  className={`w-full flex items-center justify-between px-4 py-3 text-left transition cursor-pointer ${
                    isSelected ? 'bg-[#2694ff]/12' : 'hover:bg-[#222634]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PairFlagBadge symbol={item.symbol} />
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-bold text-white truncate">
                        {item.symbol}
                        {item.isOtc && (
                          <span className="ml-1.5 text-[10px] font-semibold text-[#8c95ab]">(OTC)</span>
                        )}
                      </p>
                    </div>
                  </div>
                  <span className="text-[13.5px] font-bold text-[#e89132] tabular-nums shrink-0">
                    {item.payout}%
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Trading Controls Wrapper */}
      <div className="w-full max-w-xl mx-auto px-3 sm:px-3.5 pt-1.5 pb-2 flex flex-col gap-1.5">

        {/* Row 1: Market Selector (Left) & PENDING TRADE Toggle (Right) */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setShowTimePicker(false);
              setShowMarketPicker((prev) => !prev);
            }}
            className="flex items-center gap-1.5 min-w-0 cursor-pointer active:opacity-80 transition"
          >
            <PairFlagBadge symbol={asset.symbol} />
            <span className="text-[13px] font-bold text-white tracking-tight truncate">
              {asset.symbol}
            </span>
            <span className="text-[12.5px] font-bold text-[#e89132] tabular-nums shrink-0">
              {asset.payout}%
            </span>
            <ChevronDown
              size={13}
              strokeWidth={2.5}
              className={`text-white/90 shrink-0 transition-transform ${showMarketPicker ? 'rotate-180' : ''}`}
            />
          </button>

          <button
            type="button"
            onClick={() => setIsPendingTrade((prev) => !prev)}
            className="flex items-center gap-1.5 shrink-0 cursor-pointer"
            aria-pressed={isPendingTrade}
          >
            <span className="text-[10px] font-bold uppercase tracking-wide text-[#2d8cff]">
              PENDING TRADE
            </span>
            <span
              className={`w-[30px] h-[17px] rounded-full border border-[#2d8cff] p-[1.5px] flex items-center transition-colors ${
                isPendingTrade ? 'bg-[#2d8cff]/20' : 'bg-[#192030]'
              }`}
            >
              <span
                className={`w-[12px] h-[12px] rounded-full bg-[#2690ff] shadow-sm transition-transform duration-150 ${
                  isPendingTrade ? 'translate-x-[13px]' : 'translate-x-0'
                }`}
              />
            </span>
          </button>
        </div>

        {/* Optional compact indicator when PENDING TRADE is switched ON */}
        {isPendingTrade && (
          <div className="flex items-center justify-between px-2.5 py-1 rounded-md bg-[#2694ff]/10 border border-[#2694ff]/30 text-[10px] text-[#7cb8ff]">
            <span className="font-semibold">Pending order mode active</span>
            <span className="font-mono text-white">Executes at next tick</span>
          </div>
        )}

        {/* Row 2: Floating-Label Outlined Timer & Investment (with SWITCH) */}
        <div className="grid grid-cols-2 gap-2.5 pt-1.5">
          {/* Left: Timer / Time Outlined Box with Quotex Popover */}
          <TradeTimePicker
            mode={timeMode}
            onModeChange={(nextMode) => {
              setTimeMode(nextMode);
              if (nextMode === 'time' && !targetExpiryMs) {
                const d = new Date();
                d.setSeconds(0, 0);
                d.setMinutes(d.getMinutes() + 1);
                setTargetExpiryMs(d.getTime());
              }
            }}
            durationSeconds={duration}
            onSelectDuration={(sec) => {
              setTimeMode('timer');
              setDuration(sec);
            }}
            targetExpiryMs={targetExpiryMs}
            onSelectTargetExpiry={(ts) => {
              setTimeMode('time');
              setTargetExpiryMs(ts);
            }}
            isOpen={showTimePicker}
            onToggleOpen={() => {
              setShowMarketPicker(false);
              setShowTimePicker((prev) => !prev);
            }}
            onClose={() => setShowTimePicker(false)}
            labelBgClass="bg-[#1f2330]"
            placement="top"
            triggerHeightClass="h-[40px]"
          />

          {/* Right: Investment Outlined Box with - / + and bottom SWITCH */}
          <div className="relative h-[40px] rounded-[6px] border border-[#434a5d] bg-transparent flex items-center justify-between px-1.5">
            <span className="absolute -top-[7px] left-2 bg-[#1f2330] px-1 text-[10px] font-medium text-[#7e879c] leading-none">
              Investment
            </span>

            <button
              type="button"
              onClick={handleDecrement}
              aria-label="Decrease investment"
              className="w-[22px] h-[22px] rounded-full bg-[#363c4e] hover:bg-[#464e64] active:scale-90 text-white flex items-center justify-center shrink-0 transition cursor-pointer"
            >
              <Minus size={12} strokeWidth={2.5} />
            </button>

            <div className="flex-1 min-w-0 flex items-center justify-center px-1">
              {isEditingAmount ? (
                <input
                  type="number"
                  autoFocus
                  min={1}
                  max={percentMode ? 100 : Math.max(100000, balance)}
                  value={percentMode ? percentValue : amount}
                  onBlur={() => setIsEditingAmount(false)}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (percentMode) {
                      setPercentValue(Math.max(1, Math.min(100, val || 1)));
                    } else {
                      setAmount(Math.max(1, val || 1));
                    }
                  }}
                  className="w-full bg-transparent text-center text-[14px] font-medium text-white tabular-nums focus:outline-none"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setIsEditingAmount(true)}
                  className="w-full text-center text-[14px] font-medium text-white tabular-nums truncate cursor-text"
                >
                  {percentMode
                    ? `${percentValue} %`
                    : `${formatNumberClean(amount)} $`}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleIncrement}
              aria-label="Increase investment"
              className="w-[22px] h-[22px] rounded-full bg-[#363c4e] hover:bg-[#464e64] active:scale-90 text-white flex items-center justify-center shrink-0 transition cursor-pointer"
            >
              <Plus size={12} strokeWidth={2.5} />
            </button>

            <button
              type="button"
              onClick={() => {
                setIsEditingAmount(false);
                setPercentMode((prev) => !prev);
              }}
              className="absolute -bottom-[6px] left-1/2 -translate-x-1/2 bg-[#1f2330] px-1.5 text-[9.5px] font-extrabold tracking-wide uppercase text-[#2d8cff] hover:text-[#5ba7ff] leading-none cursor-pointer"
            >
              SWITCH
            </button>
          </div>
        </div>

        {/* Row 3: Payout Dotted Leader Line + Total Return */}
        <div className="flex items-baseline justify-between pt-0.5">
          <span className="text-[12px] font-normal text-[#7e879c] shrink-0">Payout</span>
          <div className="flex-1 mx-2 border-b border-dashed border-[#383f52] -translate-y-[2.5px]" />
          <span className="text-[13px] font-bold text-white tabular-nums shrink-0">
            {formatNumberClean(totalPayout)} $
          </span>
        </div>

        {/* Row 4: Side-by-Side Buy / Sell Execution Buttons */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          {/* BUY BUTTON */}
          <button
            onClick={() => handleTrade('UP')}
            className="h-12 sm:h-12.5 bg-[#05a84e] hover:bg-[#049444] active:scale-[0.98] rounded-xl text-white font-bold flex items-center justify-between px-3.5 sm:px-4 shadow-md transition cursor-pointer"
          >
            <span className="text-base sm:text-lg font-bold tracking-tight text-white">
              Buy
            </span>
            <div className="w-7 h-7 rounded-full bg-white/25 flex items-center justify-center text-white shrink-0">
              <ArrowUp size={17} className="stroke-[3]" />
            </div>
          </button>

          {/* SELL BUTTON */}
          <button
            onClick={() => handleTrade('DOWN')}
            className="h-12 sm:h-12.5 bg-[#e53935] hover:bg-[#d32f2f] active:scale-[0.98] rounded-xl text-white font-bold flex items-center justify-between px-3.5 sm:px-4 shadow-md transition cursor-pointer"
          >
            <span className="text-base sm:text-lg font-bold tracking-tight text-white">
              Sell
            </span>
            <div className="w-7 h-7 rounded-full bg-white/25 flex items-center justify-center text-white shrink-0">
              <ArrowDown size={17} className="stroke-[3]" />
            </div>
          </button>
        </div>
      </div>

      {/* Row 5: Quotex Bottom Navigation Bar directly beneath Buy / Sell */}
      <nav
        aria-label="Bottom Navigation"
        className="w-full bg-[#1c202e] border-t border-white/[0.06] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="w-full max-w-xl mx-auto grid grid-cols-5 h-[52px]">
          {/* 1. Trade / Chart */}
          <button
            type="button"
            onClick={onToggleTradesDrawer}
            aria-label="Trade"
            className={`h-full flex items-center justify-center transition active:scale-95 cursor-pointer ${
              activeBottomTab === 'trade' ? 'text-white' : 'text-[#6e7588] hover:text-slate-200'
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-[24px] h-[24px]" fill="none">
              <rect x="2.75" y="3.5" width="18.5" height="17" rx="3" stroke="currentColor" strokeWidth="2.3" />
              <path
                d="M3.5 18.6V15.4L8.1 11.7L10.8 14L15.1 8.3L20.5 13.7V18.6C20.5 19.35 19.9 19.8 19.1 19.8H4.9C4.1 19.8 3.5 19.35 3.5 18.6Z"
                fill="currentColor"
              />
            </svg>
          </button>

          {/* 2. Customer Service (?) */}
          <button
            type="button"
            onClick={() => (onOpenCustomerService ? onOpenCustomerService() : onOpenGuide?.())}
            aria-label="Customer Service"
            className={`h-full flex items-center justify-center transition active:scale-95 cursor-pointer ${
              activeBottomTab === 'help' ? 'text-white' : 'text-[#6e7588] hover:text-slate-200'
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-[25px] h-[25px]" fill="none">
              <path
                d="M12 2.6C6.8 2.6 2.6 6.45 2.6 11.2C2.6 13.18 3.32 15 4.55 16.45L3.25 20.5C3.12 20.92 3.52 21.3 3.94 21.14L7.95 19.52C9.2 19.98 10.56 20.24 12 20.24C17.2 20.24 21.4 16.38 21.4 11.42C21.4 6.45 17.2 2.6 12 2.6Z"
                fill="currentColor"
              />
              <path
                d="M9.75 9.25C9.88 8.15 10.82 7.38 12.1 7.38C13.45 7.38 14.35 8.18 14.35 9.3C14.35 10.14 13.9 10.68 13.08 11.16C12.44 11.54 12.2 11.88 12.2 12.55V12.95"
                stroke="#1c202e"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
              <circle cx="12.15" cy="15.55" r="1.1" fill="#1c202e" />
            </svg>
          </button>

          {/* 3. Account / Profile */}
          <button
            type="button"
            onClick={() => onOpenProfile?.()}
            aria-label="Account Profile"
            className={`h-full flex items-center justify-center transition active:scale-95 cursor-pointer ${
              activeBottomTab === 'profile' ? 'text-white' : 'text-[#6e7588] hover:text-slate-200'
            }`}
          >
            <svg viewBox="0 0 24 24" className="w-[25px] h-[25px]" fill="none">
              <circle cx="12" cy="7.8" r="4" fill="currentColor" />
              <path
                d="M4.6 19.6C4.6 16.05 7.65 13.5 12 13.5C16.35 13.5 19.4 16.05 19.4 19.6C19.4 20.38 18.78 21 18 21H6C5.22 21 4.6 20.38 4.6 19.6Z"
                fill="currentColor"
              />
            </svg>
          </button>

          {/* 4. Tournaments / Leaderboard with badge 6 */}
          <button
            type="button"
            onClick={() => onOpenLeaderboard?.()}
            aria-label="Leaderboard"
            className={`h-full flex items-center justify-center transition active:scale-95 cursor-pointer ${
              activeBottomTab === 'tournaments' ? 'text-white' : 'text-[#6e7588] hover:text-slate-200'
            }`}
          >
            <div className="relative inline-flex items-center justify-center">
              <svg viewBox="0 0 24 24" className="w-[24px] h-[24px]" fill="none">
                <path
                  d="M7 4H17V10.1C17 13 14.76 15.3 12 15.3C9.24 15.3 7 13 7 10.1V4Z"
                  fill="currentColor"
                />
                <path
                  d="M7 6H4.2C4.2 9.35 5.45 11.35 7.7 11.75"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M17 6H19.8C19.8 9.35 18.55 11.35 16.3 11.75"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path d="M12 15.1V18.3" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M8.5 19.8H15.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
              <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#2694ff] text-white text-[11px] font-bold leading-none flex items-center justify-center shadow-sm">
                6
              </span>
            </div>
          </button>

          {/* 5. More Menu (...) with badge 4 */}
          <button
            type="button"
            onClick={() => onOpenMoreMenu?.()}
            aria-label="More Menu"
            className={`h-full flex items-center justify-center transition active:scale-95 cursor-pointer ${
              activeBottomTab === 'more' ? 'text-white' : 'text-[#6e7588] hover:text-slate-200'
            }`}
          >
            <div className="relative inline-flex items-center justify-center">
              <svg viewBox="0 0 24 24" className="w-[24px] h-[24px]" fill="none">
                <rect x="3" y="3.5" width="18" height="17" rx="4.5" fill="currentColor" />
                <circle cx="8" cy="12" r="1.45" fill="#1c202e" />
                <circle cx="12" cy="12" r="1.45" fill="#1c202e" />
                <circle cx="16" cy="12" r="1.45" fill="#1c202e" />
              </svg>
              <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#2694ff] text-white text-[11px] font-bold leading-none flex items-center justify-center shadow-sm">
                4
              </span>
            </div>
          </button>
        </div>
      </nav>
    </div>
  );
};


