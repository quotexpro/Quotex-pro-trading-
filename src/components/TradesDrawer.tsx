import React, { useState } from 'react';
import { Trade } from '../types/trading';
import { Language, TRANSLATIONS } from '../utils/i18n';
import { Clock, ArrowUpRight, ArrowDownRight, CheckCircle2, XCircle, MinusCircle, History, Activity, X } from 'lucide-react';

interface Props {
  activeTrades: Trade[];
  closedTrades: Trade[];
  lang: Language;
  currentPrices: Record<string, number>;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
}

export const TradesDrawer: React.FC<Props> = ({
  activeTrades,
  closedTrades,
  lang,
  currentPrices,
  isOpenMobile = false,
  onCloseMobile,
}) => {
  const t = TRANSLATIONS[lang];
  const [tab, setTab] = useState<'active' | 'closed'>('active');

  // Stats calculation
  const totalTrades = closedTrades.length;
  const wonTrades = closedTrades.filter((tr) => tr.status === 'WON').length;
  const winRate = totalTrades > 0 ? Math.round((wonTrades / totalTrades) * 100) : 0;
  const netPnL = closedTrades.reduce((acc, tr) => {
    if (tr.status === 'WON') return acc + tr.payoutAmount;
    if (tr.status === 'LOST') return acc - tr.amount;
    return acc;
  }, 0);

  // If on mobile and not open, don't render on mobile (handled by classes)
  return (
    <>
      {/* Mobile Drawer Overlay */}
      {isOpenMobile && (
        <div className="md:hidden fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex flex-col justify-end">
          <div className="bg-[#141824] border-t border-slate-700 rounded-t-2xl max-h-[75vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom">
            {/* Mobile Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-[#161a26]">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setTab('active')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                    tab === 'active' ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  Active ({activeTrades.length})
                </button>
                <button
                  onClick={() => setTab('closed')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                    tab === 'closed' ? 'bg-slate-700 text-white' : 'text-slate-400'
                  }`}
                >
                  History ({closedTrades.length})
                </button>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs font-mono text-emerald-400 font-bold">
                  Win: {winRate}%
                </span>
                {onCloseMobile && (
                  <button
                    onClick={onCloseMobile}
                    className="p-1 rounded-lg text-slate-400 hover:text-white"
                  >
                    <X size={18} />
                  </button>
                )}
              </div>
            </div>

            {/* List */}
            <div className="overflow-y-auto p-3 max-h-[60vh]">
              {tab === 'active' ? (
                activeTrades.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500">
                    {t.noActiveTrades}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {activeTrades.map((trade) => {
                      const now = Date.now();
                      const remainingSec = Math.max(0, Math.ceil((trade.expireTime - now) / 1000));
                      const currentPrice = currentPrices[trade.assetId] || trade.entryPrice;
                      const isUp = trade.direction === 'UP';
                      const isWinning = isUp ? currentPrice > trade.entryPrice : currentPrice < trade.entryPrice;

                      const isDemoTrade = trade.accountType ? trade.accountType === 'demo' : (trade.isDemo ?? false);

                      return (
                        <div
                          key={trade.id}
                          className={`p-3 rounded-xl border ${
                            isWinning ? 'bg-emerald-950/20 border-emerald-500/40' : 'bg-rose-950/20 border-rose-500/40'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="font-bold text-white flex items-center gap-1.5">
                              {isUp ? <ArrowUpRight size={14} className="text-emerald-400" /> : <ArrowDownRight size={14} className="text-rose-400" />}
                              <span>{trade.assetName}</span>
                              <span className={`px-1.5 py-0.2 rounded text-[9px] font-mono font-bold ${
                                isDemoTrade
                                  ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30'
                                  : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                              }`}>
                                {isDemoTrade ? 'DEMO' : 'LIVE'}
                              </span>
                            </span>
                            <span className="font-mono text-amber-300 font-bold flex items-center gap-1 text-[11px]">
                              <Clock size={11} /> {remainingSec}s
                            </span>
                          </div>
                          <div className="grid grid-cols-2 text-[11px] font-mono text-slate-300">
                            <div>Entry: {trade.entryPrice}</div>
                            <div>Current: <span className={isWinning ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>{currentPrice}</span></div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : closedTrades.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  {t.noClosedTrades}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {closedTrades.map((tr) => {
                    const isTrDemo = tr.accountType ? tr.accountType === 'demo' : (tr.isDemo ?? false);
                    return (
                      <div
                        key={tr.id}
                        className="p-2 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between text-xs font-mono"
                      >
                        <div className="flex items-center gap-2">
                          {tr.status === 'WON' ? <CheckCircle2 size={14} className="text-emerald-400" /> : <XCircle size={14} className="text-rose-400" />}
                          <span className="font-bold text-white">{tr.assetName}</span>
                          <span className={`px-1 py-0.2 rounded text-[9px] font-mono font-bold ${
                            isTrDemo
                              ? 'bg-sky-500/20 text-sky-400'
                              : 'bg-emerald-500/20 text-emerald-400'
                          }`}>
                            {isTrDemo ? 'DEMO' : 'LIVE'}
                          </span>
                          <span className={tr.direction === 'UP' ? 'text-emerald-400' : 'text-rose-400'}>
                            {tr.direction}
                          </span>
                        </div>
                        <span className={tr.status === 'WON' ? 'text-emerald-400 font-bold' : 'text-rose-400'}>
                          {tr.status === 'WON' ? `+$${tr.payoutAmount.toFixed(2)}` : `-$${tr.amount}`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Desktop Inline Drawer (Hidden on Mobile) */}
      <div className="hidden md:flex w-full bg-[#121622] border-t border-slate-800 flex-col text-slate-200">
        <div className="flex flex-wrap items-center justify-between px-4 py-2 border-b border-slate-800 bg-[#161a26]">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTab('active')}
              className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                tab === 'active'
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Activity size={13} />
              <span>{t.activeTrades}</span>
              {activeTrades.length > 0 && (
                <span className="w-4 h-4 rounded-full bg-emerald-500 text-slate-950 font-bold text-[9px] flex items-center justify-center animate-pulse">
                  {activeTrades.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setTab('closed')}
              className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                tab === 'closed'
                  ? 'bg-slate-700 text-white border border-slate-600'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <History size={13} />
              <span>{t.closedTrades}</span>
              <span className="text-[11px] text-slate-400">({closedTrades.length})</span>
            </button>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono">
            <div>
              <span className="text-slate-400 mr-1.5">{t.winRate}:</span>
              <span className={`font-bold ${winRate >= 50 ? 'text-emerald-400' : 'text-slate-300'}`}>
                {winRate}%
              </span>
            </div>
            <div>
              <span className="text-slate-400 mr-1.5">{t.netProfit}:</span>
              <span className={`font-bold ${netPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {netPnL >= 0 ? `+$${netPnL.toFixed(2)}` : `-$${Math.abs(netPnL).toFixed(2)}`}
              </span>
            </div>
          </div>
        </div>

        <div className="max-h-36 overflow-y-auto p-2.5">
          {tab === 'active' ? (
            activeTrades.length === 0 ? (
              <div className="py-4 text-center text-xs text-slate-500">
                {t.noActiveTrades}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {activeTrades.map((trade) => {
                  const now = Date.now();
                  const remainingSec = Math.max(0, Math.ceil((trade.expireTime - now) / 1000));
                  const currentPrice = currentPrices[trade.assetId] || trade.entryPrice;
                  const isUp = trade.direction === 'UP';
                  const isWinning = isUp ? currentPrice > trade.entryPrice : currentPrice < trade.entryPrice;
                  const isDemoTrade = trade.accountType ? trade.accountType === 'demo' : (trade.isDemo ?? false);

                  return (
                    <div
                      key={trade.id}
                      className={`p-2.5 rounded-xl border ${
                        isWinning
                          ? 'bg-emerald-950/20 border-emerald-500/40'
                          : 'bg-rose-950/20 border-rose-500/40'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-bold text-white flex items-center gap-1">
                          {isUp ? (
                            <ArrowUpRight size={14} className="text-emerald-400" />
                          ) : (
                            <ArrowDownRight size={14} className="text-rose-400" />
                          )}
                          <span>{trade.assetName}</span>
                          <span className={`px-1.5 py-0.2 rounded text-[9px] font-mono font-bold ${
                            isDemoTrade
                              ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30'
                              : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          }`}>
                            {isDemoTrade ? 'DEMO' : 'LIVE'}
                          </span>
                        </span>
                        <span className="font-mono text-xs px-1.5 py-0.2 rounded bg-slate-800 text-amber-300 font-bold flex items-center gap-1">
                          <Clock size={11} />
                          {remainingSec}s
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-1 text-[11px] font-mono text-slate-300">
                        <div>Entry: <span className="text-white">{trade.entryPrice}</span></div>
                        <div>Current: <span className={isWinning ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>{currentPrice}</span></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : closedTrades.length === 0 ? (
            <div className="py-4 text-center text-xs text-slate-500">
              {t.noClosedTrades}
            </div>
          ) : (
            <div className="space-y-1">
              {closedTrades.slice(0, 10).map((tr) => {
                const isTrDemo = tr.accountType ? tr.accountType === 'demo' : (tr.isDemo ?? false);
                return (
                  <div
                    key={tr.id}
                    className="flex items-center justify-between p-2 rounded-lg bg-slate-900/60 border border-slate-800 text-xs font-mono"
                  >
                    <div className="flex items-center gap-2">
                      {tr.status === 'WON' ? (
                        <CheckCircle2 size={14} className="text-emerald-400" />
                      ) : tr.status === 'TIE' ? (
                        <MinusCircle size={14} className="text-slate-400" />
                      ) : (
                        <XCircle size={14} className="text-rose-400" />
                      )}
                      <span className="font-bold text-white">{tr.assetName}</span>
                      <span className={`px-1.5 py-0.2 rounded text-[9px] font-mono font-bold ${
                        isTrDemo
                          ? 'bg-sky-500/20 text-sky-400'
                          : 'bg-emerald-500/20 text-emerald-400'
                      }`}>
                        {isTrDemo ? 'DEMO' : 'LIVE'}
                      </span>
                      <span
                        className={`px-1 py-0.2 rounded text-[10px] font-bold ${
                          tr.direction === 'UP'
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : 'bg-rose-500/20 text-rose-400'
                        }`}
                      >
                        {tr.direction}
                      </span>
                    </div>

                    <span
                      className={`font-bold ${
                        tr.status === 'WON'
                          ? 'text-emerald-400'
                          : tr.status === 'TIE'
                          ? 'text-slate-300'
                          : 'text-rose-400'
                      }`}
                    >
                      {tr.status === 'WON' ? `+$${tr.payoutAmount.toFixed(2)}` : tr.status === 'TIE' ? '$0.00' : `-$${tr.amount.toFixed(2)}`}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
};
