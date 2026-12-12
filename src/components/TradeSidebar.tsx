import React, { useState } from 'react';
import { Asset, TradeDirection } from '../types/trading';
import { Language, TRANSLATIONS } from '../utils/i18n';
import { ArrowUp, ArrowDown, Plus, Minus, DollarSign, Volume2, VolumeX, Sparkles } from 'lucide-react';
import { TradeTimePicker, TradeTimeMode, formatClockHHMM } from './TradeTimePicker';

interface Props {
  asset: Asset;
  balance: number;
  lang: Language;
  onExecuteTrade: (direction: TradeDirection, amount: number, durationSeconds: number) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  timeframe?: number;
  isBalanceLoaded?: boolean;
}

export const TradeSidebar: React.FC<Props> = ({
  asset,
  balance,
  lang,
  onExecuteTrade,
  soundEnabled,
  onToggleSound,
  timeframe = 5,
  isBalanceLoaded = true,
}) => {
  const t = TRANSLATIONS[lang];
  const [duration, setDuration] = useState<number>(60);
  const [timeMode, setTimeMode] = useState<TradeTimeMode>('timer');
  const [targetExpiryMs, setTargetExpiryMs] = useState<number | null>(null);
  const [isTimePickerOpen, setIsTimePickerOpen] = useState<boolean>(false);
  const [amount, setAmount] = useState<number>(10);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const profitAmount = (amount * (asset.payout / 100));
  const totalReturn = amount + profitAmount;

  const handleTrade = (direction: TradeDirection) => {
    if (amount <= 0 || amount > balance) return;
    setIsSubmitting(true);
    let tradeDuration = duration;
    if (timeMode === 'time' && targetExpiryMs !== null) {
      const remainingSec = Math.round((targetExpiryMs - Date.now()) / 1000);
      tradeDuration = remainingSec >= 5 ? remainingSec : duration;
    }
    onExecuteTrade(direction, amount, tradeDuration);
    setTimeout(() => setIsSubmitting(false), 200);
  };

  const handleQuickAmount = (val: number) => {
    setAmount(val);
  };

  return (
    <div className="hidden md:flex w-full md:w-80 lg:w-84 bg-[#141823] border-l border-slate-800 flex-col p-4 gap-4 select-none shrink-0 text-slate-200 overflow-y-auto">
      {/* Top Asset & Payout Banner */}
      <div className="p-3.5 rounded-xl bg-gradient-to-r from-emerald-950/40 to-slate-900 border border-emerald-500/30 flex items-center justify-between">
        <div>
          <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold block">
            {asset.symbol} {asset.isOtc ? 'OTC' : ''}
          </span>
          <span className="text-sm font-bold text-white">{t.payout}</span>
        </div>
        <div className="text-right">
          <span className="text-2xl font-black text-emerald-400 tracking-tight">+{asset.payout}%</span>
        </div>
      </div>

      {/* Trade Timer / Time Selector (Quotex Interface) */}
      <div className="pt-1.5">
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
          isOpen={isTimePickerOpen}
          onToggleOpen={() => setIsTimePickerOpen((prev) => !prev)}
          onClose={() => setIsTimePickerOpen(false)}
          labelBgClass="bg-[#141823]"
          placement="bottom"
          triggerHeightClass="h-[44px]"
        />
      </div>

      {/* Investment Amount Box */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="flex items-center gap-1.5 font-medium">
            <DollarSign size={14} className="text-emerald-400" />
            {t.investment}
          </span>
          <span className="text-[11px] text-slate-400">
            {isBalanceLoaded ? `Max: $${balance.toLocaleString()}` : 'Max: Sync...'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setAmount((prev) => Math.max(1, prev - 5))}
            className="w-10 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center font-bold transition active:scale-95 cursor-pointer"
          >
            <Minus size={16} />
          </button>
          <div className="relative flex-1">
            <span className="absolute left-3 top-3 text-slate-400 font-bold">$</span>
            <input
              type="number"
              min={1}
              max={balance}
              value={amount}
              onChange={(e) => setAmount(Math.max(1, Math.min(balance || 10000, Number(e.target.value))))}
              className="w-full h-11 pl-7 pr-3 bg-slate-900 border border-slate-700/80 rounded-xl text-white font-mono font-bold text-base focus:outline-none focus:border-emerald-500 text-center"
            />
          </div>
          <button
            onClick={() => setAmount((prev) => Math.min(balance, prev + 5))}
            className="w-10 h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center font-bold transition active:scale-95 cursor-pointer"
          >
            <Plus size={16} />
          </button>
        </div>

        {/* Quick Amount presets */}
        <div className="grid grid-cols-4 gap-1.5 pt-1">
          {[5, 10, 50, 100].map((val) => (
            <button
              key={val}
              onClick={() => handleQuickAmount(val)}
              className={`py-1 rounded-md text-[11px] font-mono font-semibold border transition cursor-pointer ${
                amount === val
                  ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                  : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-white'
              }`}
            >
              ${val}
            </button>
          ))}
        </div>
      </div>

      {/* Return Calculation Box */}
      <div className="p-3 bg-slate-900/90 rounded-xl border border-slate-800 space-y-1">
        <div className="flex justify-between text-xs text-slate-400">
          <span>{t.expectedProfit}:</span>
          <span className="text-emerald-400 font-bold font-mono">
            +${profitAmount.toFixed(2)}
          </span>
        </div>
        <div className="flex justify-between text-xs text-slate-300 font-medium">
          <span>Total Return:</span>
          <span className="text-white font-bold font-mono text-sm">
            ${totalReturn.toFixed(2)}
          </span>
        </div>
      </div>

      {/* Execution Buttons: Buy (Green) and Sell (Red) - Matching Quotex Screenshot */}
      <div className="flex flex-col gap-2.5 mt-2">
        {/* BUY BUTTON */}
        <button
          onClick={() => handleTrade('UP')}
          disabled={amount > balance || isSubmitting}
          className="relative group w-full h-12 sm:h-13 px-4 bg-[#05a84e] hover:bg-[#049444] active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none rounded-xl text-white font-bold flex items-center justify-between shadow-md transition cursor-pointer"
        >
          <span className="text-lg font-bold tracking-tight text-white">
            Buy
          </span>
          <div className="w-7.5 h-7.5 rounded-full bg-white/25 flex items-center justify-center text-white shrink-0">
            <ArrowUp size={18} className="stroke-[3]" />
          </div>
        </button>

        {/* SELL BUTTON */}
        <button
          onClick={() => handleTrade('DOWN')}
          disabled={amount > balance || isSubmitting}
          className="relative group w-full h-12 sm:h-13 px-4 bg-[#e53935] hover:bg-[#d32f2f] active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none rounded-xl text-white font-bold flex items-center justify-between shadow-md transition cursor-pointer"
        >
          <span className="text-lg font-bold tracking-tight text-white">
            Sell
          </span>
          <div className="w-7.5 h-7.5 rounded-full bg-white/25 flex items-center justify-center text-white shrink-0">
            <ArrowDown size={18} className="stroke-[3]" />
          </div>
        </button>
      </div>

      {/* Bottom utility controls */}
      <div className="mt-auto pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
        <button
          onClick={onToggleSound}
          className="flex items-center gap-1.5 hover:text-white transition p-1 rounded cursor-pointer"
        >
          {soundEnabled ? (
            <>
              <Volume2 size={15} className="text-emerald-400" />
              <span>{t.soundOn}</span>
            </>
          ) : (
            <>
              <VolumeX size={15} className="text-slate-500" />
              <span>{t.soundOff}</span>
            </>
          )}
        </button>

        <span className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
          <Sparkles size={12} className="text-amber-400" />
          {timeMode === 'time' && targetExpiryMs
            ? `Closes at ${formatClockHHMM(targetExpiryMs)}`
            : `Exact ${duration}s Execution`}
        </span>
      </div>
    </div>
  );
};
