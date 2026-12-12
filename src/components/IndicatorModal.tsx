import React from 'react';
import { X, Sliders, Check, EyeOff, Sparkles, Activity } from 'lucide-react';
import { IndicatorConfig } from '../types/trading';
import { Language } from '../utils/i18n';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  config: IndicatorConfig;
  onChange: (config: IndicatorConfig) => void;
  lang: Language;
}

export const IndicatorModal: React.FC<Props> = ({
  isOpen,
  onClose,
  config,
  onChange,
  lang,
}) => {
  if (!isOpen) return null;

  const activeCount =
    (config.bollinger.enabled ? 1 : 0) +
    (config.sma.enabled ? 1 : 0) +
    (config.ema.enabled ? 1 : 0) +
    (config.rsi.enabled ? 1 : 0) +
    (config.macd.enabled ? 1 : 0);

  const handleTurnOffAll = () => {
    onChange({
      sma: { ...config.sma, enabled: false },
      ema: { ...config.ema, enabled: false },
      bollinger: { ...config.bollinger, enabled: false },
      rsi: { ...config.rsi, enabled: false },
      macd: { ...config.macd, enabled: false },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
      <div className="relative w-full max-w-md bg-[#141824] border border-slate-700/90 rounded-2xl shadow-2xl p-4 sm:p-6 text-slate-100 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30">
              <Sliders size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-sm sm:text-base text-white">
                  Technical Indicators
                </h3>
                {activeCount > 0 ? (
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 text-[10px] font-bold">
                    {activeCount} Active
                  </span>
                ) : (
                  <span className="px-1.5 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700 text-[10px] font-bold">
                    All Off
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Enable or disable indicators on your chart
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-800/80 hover:bg-slate-750 text-slate-400 hover:text-white flex items-center justify-center transition cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable Indicator List */}
        <div className="mt-4 space-y-3 overflow-y-auto pr-1 flex-1">
          {/* Quick Notice if active */}
          {activeCount > 0 && (
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold">
                <Activity size={14} className="text-amber-400" />
                <span>
                  {activeCount} indicator(s) currently active on chart
                </span>
              </div>
              <button
                type="button"
                onClick={handleTurnOffAll}
                className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
              >
                <EyeOff size={12} />
                <span>Turn Off All</span>
              </button>
            </div>
          )}

          {/* 1. Bollinger Bands */}
          <div
            className={`p-3.5 rounded-xl border transition ${
              config.bollinger.enabled
                ? 'bg-blue-950/20 border-blue-500/40'
                : 'bg-slate-900/60 border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-sm text-white">Bollinger Bands</h4>
                  {config.bollinger.enabled && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-mono font-bold">
                      (20, 2)
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400">Volatility & Reversal envelope lines</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.bollinger.enabled}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      bollinger: { ...config.bollinger, enabled: e.target.checked },
                    })
                  }
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500" />
              </label>
            </div>
            {config.bollinger.enabled && (
              <div className="mt-3 pt-3 border-t border-slate-800/80 grid grid-cols-2 gap-2.5 text-xs animate-in fade-in">
                <div>
                  <label className="text-slate-400 block mb-1">Period (Bars):</label>
                  <input
                    type="number"
                    min={5}
                    max={100}
                    value={config.bollinger.period}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        bollinger: { ...config.bollinger, period: Number(e.target.value) || 20 },
                      })
                    }
                    className="w-full bg-slate-800 px-2.5 py-1.5 rounded-lg border border-slate-700 text-white font-mono focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Std Deviation:</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={config.bollinger.stdDev}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        bollinger: { ...config.bollinger, stdDev: Number(e.target.value) || 2 },
                      })
                    }
                    className="w-full bg-slate-800 px-2.5 py-1.5 rounded-lg border border-slate-700 text-white font-mono focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 2. SMA (Simple Moving Average) */}
          <div
            className={`p-3.5 rounded-xl border transition ${
              config.sma.enabled
                ? 'bg-amber-950/20 border-amber-500/40'
                : 'bg-slate-900/60 border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-sm text-white">SMA (Simple Moving Average)</h4>
                  {config.sma.enabled && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono font-bold">
                      ({config.sma.period})
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400">Baseline price trend direction line</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.sma.enabled}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      sma: { ...config.sma, enabled: e.target.checked },
                    })
                  }
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500" />
              </label>
            </div>
            {config.sma.enabled && (
              <div className="mt-3 pt-3 border-t border-slate-800/80 text-xs animate-in fade-in">
                <label className="text-slate-400 block mb-1">SMA Period:</label>
                <input
                  type="number"
                  min={2}
                  max={200}
                  value={config.sma.period}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      sma: { ...config.sma, period: Number(e.target.value) || 14 },
                    })
                  }
                  className="w-full bg-slate-800 px-2.5 py-1.5 rounded-lg border border-slate-700 text-white font-mono focus:border-emerald-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* 3. RSI (Relative Strength Index) */}
          <div
            className={`p-3.5 rounded-xl border transition ${
              config.rsi.enabled
                ? 'bg-purple-950/20 border-purple-500/40'
                : 'bg-slate-900/60 border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-sm text-white">RSI (Relative Strength Index)</h4>
                  {config.rsi.enabled && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-mono font-bold">
                      ({config.rsi.period})
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400">Overbought (70) & Oversold (30) oscillator strip</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.rsi.enabled}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      rsi: { ...config.rsi, enabled: e.target.checked },
                    })
                  }
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500" />
              </label>
            </div>
            {config.rsi.enabled && (
              <div className="mt-3 pt-3 border-t border-slate-800/80 text-xs animate-in fade-in">
                <label className="text-slate-400 block mb-1">RSI Period:</label>
                <input
                  type="number"
                  min={2}
                  max={50}
                  value={config.rsi.period}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      rsi: { ...config.rsi, period: Number(e.target.value) || 14 },
                    })
                  }
                  className="w-full bg-slate-800 px-2.5 py-1.5 rounded-lg border border-slate-700 text-white font-mono focus:border-emerald-500 focus:outline-none"
                />
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="mt-4 pt-3.5 border-t border-slate-800 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={handleTurnOffAll}
            className="px-3 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            Disable All
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition cursor-pointer active:scale-95 shadow-md shadow-emerald-500/20"
          >
            Save & Close
          </button>
        </div>
      </div>
    </div>
  );
};
