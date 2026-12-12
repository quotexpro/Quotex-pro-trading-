import React, { useState } from 'react';
import { X, ShieldAlert, DollarSign, Award, AlertTriangle, CheckCircle2, TrendingUp, HelpCircle } from 'lucide-react';
import { Language } from '../utils/i18n';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
}

export const QuotexInfoModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'howItWorks' | 'deposit' | 'strategies' | 'risks'>('overview');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl max-h-[90vh] bg-[#171b26] border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-[#121620]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-bold text-lg">
              Q
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight text-white flex items-center gap-2">
                Everything You Need to Know About Quotex
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                  Verified Guide
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Complete overview, mechanics, deposit methods & risk management guide
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X size={20} />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex overflow-x-auto border-b border-slate-800 bg-[#131722] px-4 gap-2 text-sm font-medium">
          <button
            onClick={() => setActiveTab('overview')}
            className={`py-3 px-4 border-b-2 flex items-center gap-2 whitespace-nowrap transition ${
              activeTab === 'overview'
                ? 'border-emerald-500 text-emerald-400 font-semibold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <HelpCircle size={16} />
            Overview
          </button>
          <button
            onClick={() => setActiveTab('howItWorks')}
            className={`py-3 px-4 border-b-2 flex items-center gap-2 whitespace-nowrap transition ${
              activeTab === 'howItWorks'
                ? 'border-emerald-500 text-emerald-400 font-semibold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <TrendingUp size={16} />
            How It Works
          </button>
          <button
            onClick={() => setActiveTab('deposit')}
            className={`py-3 px-4 border-b-2 flex items-center gap-2 whitespace-nowrap transition ${
              activeTab === 'deposit'
                ? 'border-emerald-500 text-emerald-400 font-semibold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <DollarSign size={16} />
            Deposit & Withdraw
          </button>
          <button
            onClick={() => setActiveTab('strategies')}
            className={`py-3 px-4 border-b-2 flex items-center gap-2 whitespace-nowrap transition ${
              activeTab === 'strategies'
                ? 'border-emerald-500 text-emerald-400 font-semibold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Award size={16} />
            Strategies
          </button>
          <button
            onClick={() => setActiveTab('risks')}
            className={`py-3 px-4 border-b-2 flex items-center gap-2 whitespace-nowrap transition ${
              activeTab === 'risks'
                ? 'border-rose-500 text-rose-400 font-semibold'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <AlertTriangle size={16} />
            Risks & Reality
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-sm text-slate-300">
          {activeTab === 'overview' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/30">
                <h3 className="text-base font-semibold text-emerald-400 mb-2">
                  Quick Summary of Quotex:
                </h3>
                <p className="leading-relaxed">
                  Quotex is an online digital / binary options trading platform launched in 2019. Traders predict whether the price of an asset (currencies, cryptocurrencies, commodities, indices, OTC) will move UP (Call) or DOWN (Put) within a selected expiry time ranging from 5 seconds to several hours.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/60">
                  <h4 className="text-sm font-semibold text-white mb-2 flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-emerald-400" />
                    Key Highlights
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    <li>• <strong>High Return:</strong> Fixed payout of 80% to 95% on winning trades.</li>
                    <li>• <strong>$10,000 Demo Account:</strong> Free virtual balance to practice risk-free.</li>
                    <li>• <strong>Low Minimum Deposit:</strong> Start trading from just $10.</li>
                    <li>• <strong>Fast Expiry:</strong> Trade durations from 5 seconds up to 4 hours.</li>
                    <li>• <strong>Built-in Indicators:</strong> RSI, Moving Averages, Bollinger Bands, and MACD.</li>
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/60">
                  <h4 className="text-sm font-semibold text-white mb-2 flex items-center gap-2">
                    <ShieldAlert size={16} className="text-amber-400" />
                    Regulation & Operations
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    <li>• <strong>Operator:</strong> Operated under Maxbit LLC / Awesomo LTD.</li>
                    <li>• <strong>Registration:</strong> Saint Vincent & the Grenadines.</li>
                    <li>• <strong>Regulation:</strong> Holds IFMRRC certification; not regulated by FCA, SEC, or local central banks.</li>
                    <li>• <strong>OTC Markets:</strong> Weekend and off-hours trading runs on OTC (Over-The-Counter) price feeds.</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'howItWorks' && (
            <div className="space-y-4">
              <h3 className="text-base font-semibold text-white">
                How Fixed-Time Trading Works Step-by-Step
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-800/70 border border-slate-700">
                  <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold mb-2">1</div>
                  <h5 className="font-semibold text-white mb-1">Select Asset</h5>
                  <p className="text-slate-400">Pick a currency, crypto, or commodity pair with a high payout (up to 95%).</p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-800/70 border border-slate-700">
                  <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold mb-2">2</div>
                  <h5 className="font-semibold text-white mb-1">Choose Expiry</h5>
                  <p className="text-slate-400">Set trade duration (e.g. 5s, 1m, 5m). Countdown starts as soon as you enter.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-800/70 border border-slate-700">
                  <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold mb-2">3</div>
                  <h5 className="font-semibold text-white mb-1">Set Investment</h5>
                  <p className="text-slate-400">Enter your investment amount (e.g. $10). Practice strict money management.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-800/70 border border-slate-700">
                  <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold mb-2">4</div>
                  <h5 className="font-semibold text-white mb-1">Click UP / DOWN</h5>
                  <p className="text-slate-400">If price closes in your predicted direction, you receive capital + payout!</p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                <h4 className="font-semibold text-white text-sm mb-2">Profit / Loss Calculation Example:</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-emerald-950/30 rounded-lg border border-emerald-500/30">
                    <p className="font-medium text-emerald-400 mb-1">✅ Winning Trade ($10 Investment, 90% Payout):</p>
                    <p className="text-slate-300">You receive <strong>$19.00</strong> back ($10 capital + $9.00 net profit).</p>
                  </div>
                  <div className="p-3 bg-rose-950/30 rounded-lg border border-rose-500/30">
                    <p className="font-medium text-rose-400 mb-1">❌ Losing Trade ($10 Investment):</p>
                    <p className="text-slate-300">If price closes even 1 pip against your prediction, the <strong>$10</strong> stake is lost.</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'deposit' && (
            <div className="space-y-4">
              <h3 className="text-base font-semibold text-white">
                Supported Payment & Withdrawal Methods
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700">
                  <div className="text-emerald-400 font-bold mb-1">⚡ Binance Pay</div>
                  <ul className="space-y-1.5 text-slate-300 mt-2">
                    <li>• <strong>Binance Pay QR:</strong> Instant zero-fee transfer</li>
                    <li>• <strong>Pay ID:</strong> Direct transfer via Binance App</li>
                    <li>• <strong>100% Bonus:</strong> Eligible on deposits</li>
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700">
                  <div className="text-emerald-400 font-bold mb-1">₮ USDT (TRC-20)</div>
                  <ul className="space-y-1.5 text-slate-300 mt-2">
                    <li>• <strong>Network:</strong> TRON (TRC-20)</li>
                    <li>• <strong>Fast Confirmation:</strong> Low network fees</li>
                    <li>• <strong>100% Bonus:</strong> Eligible on deposits</li>
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700">
                  <div className="text-emerald-400 font-bold mb-1">🌐 Limits</div>
                  <ul className="space-y-1.5 text-slate-300 mt-2">
                    <li>• <strong>Minimum Deposit:</strong> $10</li>
                    <li>• <strong>Minimum Withdrawal:</strong> $50</li>
                    <li>• <strong>Cancel Anytime:</strong> Pending withdrawals can be cancelled to resume trading</li>
                  </ul>
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-start gap-2">
                <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                <p>
                  <strong>Important Note:</strong> Always double-check your wallet address or Binance Pay ID before transferring funds. Deposits are credited to your Live Account after admin verification.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'strategies' && (
            <div className="space-y-4">
              <h3 className="text-base font-semibold text-white">
                Popular Trading Strategies
              </h3>

              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700">
                  <h4 className="font-semibold text-emerald-400 text-sm mb-1">1. Support & Resistance (S&R) Level Trading</h4>
                  <p className="text-slate-300 leading-relaxed">
                    Price action around key Support and Resistance levels is one of the most reliable setups. Enter UP trades when price bounces off strong support, and DOWN trades when price rejects resistance. Bollinger Bands and SMA indicators help confirm these zones.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700">
                  <h4 className="font-semibold text-emerald-400 text-sm mb-1">2. RSI Divergence & Overbought/Oversold</h4>
                  <p className="text-slate-300 leading-relaxed">
                    When RSI climbs above 70, the market is considered overbought with higher pullback potential (DOWN signal). When RSI drops below 30, the market is oversold with higher bounce potential (UP signal).
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700">
                  <h4 className="font-semibold text-emerald-400 text-sm mb-1">3. Candlestick Psychology & Wick Rejections</h4>
                  <p className="text-slate-300 leading-relaxed">
                    Pay attention to candle bodies and wicks. Long wicks show strong buying or selling rejection at a price level. Always trade in line with the broader trend rather than fighting it.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-500/40">
                  <h4 className="font-semibold text-amber-400 text-sm mb-1">⚠️ Martingale Strategy Risk</h4>
                  <p className="text-slate-300 leading-relaxed">
                    Doubling your stake after every loss (Martingale) can wipe out an entire balance after just 4–5 consecutive losing trades. Stick to fixed 1–2% risk per trade.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'risks' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-rose-950/30 border border-rose-500/40">
                <h3 className="text-base font-bold text-rose-400 flex items-center gap-2 mb-2">
                  <AlertTriangle size={18} />
                  The Reality of Binary Options
                </h3>
                <p className="text-xs text-rose-200 leading-relaxed">
                  Binary options trading carries significant financial risk. When you win, you receive 80–95% payout, but when you lose, you lose 100% of the trade stake. Consistent discipline and over 55–60% accuracy are required to remain profitable.
                </p>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-start gap-2 p-3 bg-slate-800/60 rounded-lg border border-slate-700">
                  <span className="text-rose-400 font-bold shrink-0">🚫 Avoid Fake Signals:</span>
                  <p>Be cautious of groups promising "100% guaranteed VIP signals". Always rely on your own chart analysis and risk limits.</p>
                </div>
                <div className="flex items-start gap-2 p-3 bg-slate-800/60 rounded-lg border border-slate-700">
                  <span className="text-amber-400 font-bold shrink-0">📉 OTC Market Volatility:</span>
                  <p>Over-The-Counter (OTC) charts can move rapidly during weekends and off-hours. Manage position sizes carefully.</p>
                </div>
                <div className="flex items-start gap-2 p-3 bg-slate-800/60 rounded-lg border border-slate-700">
                  <span className="text-emerald-400 font-bold shrink-0">💡 Best Practice:</span>
                  <p>Master price action, candlestick patterns, and risk management on the $10,000 Demo Account before trading with live funds.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 border-t border-slate-800 bg-[#121620]">
          <div className="text-xs text-slate-400">
            Test strategies risk-free on Quotex Pro Demo Account ($10,000).
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition shadow-lg shadow-emerald-500/20"
          >
            Got it / Start Trading
          </button>
        </div>
      </div>
    </div>
  );
};
