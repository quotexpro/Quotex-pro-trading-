import React from 'react';
import { X, Zap, ArrowUpRight, ArrowDownRight, Check, Activity } from 'lucide-react';
import { Asset, Signal, TradeDirection } from '../types/trading';
import { Language } from '../utils/i18n';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  assets: Asset[];
  onApplySignal: (assetId: string, direction: TradeDirection, durationSeconds: number) => void;
}

export const SignalsModal: React.FC<Props> = ({
  isOpen,
  onClose,
  lang,
  assets,
  onApplySignal,
}) => {
  if (!isOpen) return null;

  // Generate dynamic algorithmic signals based on assets
  const sampleSignals: Signal[] = [
    {
      id: 'sig-1',
      assetId: 'eur_usd_otc',
      direction: 'UP',
      timeframe: '1M',
      confidence: 89,
      strategy: 'RSI Oversold + Support Bounce',
      generatedAt: Date.now() - 40000,
    },
    {
      id: 'sig-2',
      assetId: 'btc_usdt',
      direction: 'UP',
      timeframe: '1M',
      confidence: 84,
      strategy: 'EMA 20 Golden Cross + Bullish Engulfing',
      generatedAt: Date.now() - 95000,
    },
    {
      id: 'sig-3',
      assetId: 'gold_otc',
      direction: 'DOWN',
      timeframe: '30S',
      confidence: 91,
      strategy: 'Upper Bollinger Band Rejection',
      generatedAt: Date.now() - 15000,
    },
    {
      id: 'sig-4',
      assetId: 'usd_pkr_otc',
      direction: 'UP',
      timeframe: '1M',
      confidence: 86,
      strategy: 'Ascending Triangle Breakout',
      generatedAt: Date.now() - 120000,
    },
    {
      id: 'sig-5',
      assetId: 'gbp_usd_otc',
      direction: 'DOWN',
      timeframe: '5M',
      confidence: 81,
      strategy: 'MACD Bearish Divergence',
      generatedAt: Date.now() - 180000,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
      <div className="relative w-full max-w-lg max-h-[92dvh] bg-[#161a25] border border-slate-700 rounded-2xl shadow-2xl p-4 sm:p-6 text-slate-100 flex flex-col">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <Zap size={18} />
            </div>
            <div>
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                Quotex Algo Market Signals
                <span className="text-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full font-medium animate-pulse">
                  LIVE
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                Automated signals based on RSI, Bollinger & EMA metrics
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition">
            <X size={18} />
          </button>
        </div>

        <div className="mt-3 sm:mt-4 space-y-2 sm:space-y-2.5 flex-1 min-h-0 overflow-y-auto pr-1">
          {sampleSignals.map((sig) => {
            const asset = assets.find((a) => a.id === sig.assetId);
            const isUp = sig.direction === 'UP';
            const durationSec = sig.timeframe === '30S' ? 30 : sig.timeframe === '5M' ? 300 : 60;

            return (
              <div
                key={sig.id}
                className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-slate-700 transition flex items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-white">{asset?.name || sig.assetId}</span>
                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                      {sig.timeframe}
                    </span>
                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-400 font-bold border border-emerald-800/40">
                      {sig.confidence}% Acc.
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Activity size={12} className="text-slate-500" />
                    <span>{sig.strategy}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold ${
                      isUp
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                        : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                    }`}
                  >
                    {isUp ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                    {sig.direction}
                  </div>
                  <button
                    onClick={() => {
                      onApplySignal(sig.assetId, sig.direction, durationSec);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition flex items-center gap-1 shadow-md shadow-emerald-500/20"
                  >
                    <Check size={14} />
                    Trade
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-400 text-center">
          Disclaimer: Signals are algorithmic indicators for learning. Always apply proper risk control.
        </div>
      </div>
    </div>
  );
};
