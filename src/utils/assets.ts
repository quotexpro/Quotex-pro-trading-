import { Asset, Candle } from '../types/trading';

export const ASSETS: Asset[] = [
  // --- Major & Exotic OTC Currencies ---
  {
    id: 'eur_usd_otc',
    name: 'EUR/USD (OTC)',
    symbol: 'EUR/USD',
    category: 'currencies',
    payout: 93,
    basePrice: 1.08450,
    decimals: 5,
    isOtc: true,
    volatility: 0.00015,
  },
  {
    id: 'gbp_usd_otc',
    name: 'GBP/USD (OTC)',
    symbol: 'GBP/USD',
    category: 'currencies',
    payout: 92,
    basePrice: 1.29320,
    decimals: 5,
    isOtc: true,
    volatility: 0.00018,
  },
  {
    id: 'usd_pkr_otc',
    name: 'USD/PKR (OTC)',
    symbol: 'USD/PKR',
    category: 'currencies',
    payout: 89,
    basePrice: 278.45,
    decimals: 2,
    isOtc: true,
    volatility: 0.08,
  },
  {
    id: 'usd_inr_otc',
    name: 'USD/INR (OTC)',
    symbol: 'USD/INR',
    category: 'currencies',
    payout: 90,
    basePrice: 84.15,
    decimals: 2,
    isOtc: true,
    volatility: 0.03,
  },
  {
    id: 'usd_bdt_otc',
    name: 'USD/BDT (OTC)',
    symbol: 'USD/BDT',
    category: 'currencies',
    payout: 88,
    basePrice: 119.80,
    decimals: 2,
    isOtc: true,
    volatility: 0.05,
  },
  {
    id: 'usd_jpy_otc',
    name: 'USD/JPY (OTC)',
    symbol: 'USD/JPY',
    category: 'currencies',
    payout: 91,
    basePrice: 153.250,
    decimals: 3,
    isOtc: true,
    volatility: 0.045,
  },
  {
    id: 'aud_cad_otc',
    name: 'AUD/CAD (OTC)',
    symbol: 'AUD/CAD',
    category: 'currencies',
    payout: 89,
    basePrice: 0.91240,
    decimals: 5,
    isOtc: true,
    volatility: 0.00014,
  },
  {
    id: 'eur_jpy_otc',
    name: 'EUR/JPY (OTC)',
    symbol: 'EUR/JPY',
    category: 'currencies',
    payout: 91,
    basePrice: 166.210,
    decimals: 3,
    isOtc: true,
    volatility: 0.048,
  },
  {
    id: 'gbp_jpy_otc',
    name: 'GBP/JPY (OTC)',
    symbol: 'GBP/JPY',
    category: 'currencies',
    payout: 92,
    basePrice: 198.150,
    decimals: 3,
    isOtc: true,
    volatility: 0.055,
  },
  {
    id: 'usd_chf_otc',
    name: 'USD/CHF (OTC)',
    symbol: 'USD/CHF',
    category: 'currencies',
    payout: 88,
    basePrice: 0.86650,
    decimals: 5,
    isOtc: true,
    volatility: 0.00012,
  },
  {
    id: 'nzd_usd_otc',
    name: 'NZD/USD (OTC)',
    symbol: 'NZD/USD',
    category: 'currencies',
    payout: 87,
    basePrice: 0.59680,
    decimals: 5,
    isOtc: true,
    volatility: 0.00013,
  },
  {
    id: 'eur_gbp_otc',
    name: 'EUR/GBP (OTC)',
    symbol: 'EUR/GBP',
    category: 'currencies',
    payout: 89,
    basePrice: 0.83850,
    decimals: 5,
    isOtc: true,
    volatility: 0.00011,
  },
  {
    id: 'usd_try_otc',
    name: 'USD/TRY (OTC)',
    symbol: 'USD/TRY',
    category: 'currencies',
    payout: 86,
    basePrice: 34.28,
    decimals: 2,
    isOtc: true,
    volatility: 0.03,
  },
  {
    id: 'usd_brl_otc',
    name: 'USD/BRL (OTC)',
    symbol: 'USD/BRL',
    category: 'currencies',
    payout: 85,
    basePrice: 5.764,
    decimals: 3,
    isOtc: true,
    volatility: 0.005,
  },

  // --- Crypto Markets ---
  {
    id: 'btc_usdt',
    name: 'Bitcoin (BTC/USDT OTC)',
    symbol: 'BTC/USDT',
    category: 'crypto',
    payout: 88,
    basePrice: 68420.0,
    decimals: 1,
    isOtc: true,
    volatility: 25.0,
  },
  {
    id: 'eth_usdt',
    name: 'Ethereum (ETH/USDT OTC)',
    symbol: 'ETH/USDT',
    category: 'crypto',
    payout: 87,
    basePrice: 2540.5,
    decimals: 2,
    isOtc: true,
    volatility: 1.8,
  },
  {
    id: 'sol_usdt_otc',
    name: 'Solana (SOL/USDT OTC)',
    symbol: 'SOL/USDT',
    category: 'crypto',
    payout: 88,
    basePrice: 178.60,
    decimals: 2,
    isOtc: true,
    volatility: 0.35,
  },
  {
    id: 'xrp_usdt_otc',
    name: 'Ripple (XRP/USDT OTC)',
    symbol: 'XRP/USDT',
    category: 'crypto',
    payout: 86,
    basePrice: 0.5215,
    decimals: 4,
    isOtc: true,
    volatility: 0.0018,
  },
  {
    id: 'doge_usdt_otc',
    name: 'Dogecoin (DOGE/USDT OTC)',
    symbol: 'DOGE/USDT',
    category: 'crypto',
    payout: 85,
    basePrice: 0.1625,
    decimals: 4,
    isOtc: true,
    volatility: 0.0012,
  },

  // --- Commodities ---
  {
    id: 'gold_otc',
    name: 'Gold (XAU/USD OTC)',
    symbol: 'XAU/USD',
    category: 'commodities',
    payout: 93,
    basePrice: 2742.60,
    decimals: 2,
    isOtc: true,
    volatility: 0.85,
  },
  {
    id: 'silver_otc',
    name: 'Silver (XAG/USD OTC)',
    symbol: 'XAG/USD',
    category: 'commodities',
    payout: 88,
    basePrice: 33.75,
    decimals: 3,
    isOtc: true,
    volatility: 0.035,
  },
  {
    id: 'crude_oil_otc',
    name: 'US Crude Oil (WTI OTC)',
    symbol: 'US Crude',
    category: 'commodities',
    payout: 87,
    basePrice: 69.45,
    decimals: 2,
    isOtc: true,
    volatility: 0.08,
  },
  {
    id: 'brent_oil_otc',
    name: 'UK Brent Oil (OTC)',
    symbol: 'UK Brent',
    category: 'commodities',
    payout: 88,
    basePrice: 73.12,
    decimals: 2,
    isOtc: true,
    volatility: 0.08,
  },

  // --- Indices ---
  {
    id: 'us_tech_100_otc',
    name: 'US Tech 100 (Nasdaq OTC)',
    symbol: 'US Tech 100',
    category: 'indices',
    payout: 90,
    basePrice: 20435.5,
    decimals: 1,
    isOtc: true,
    volatility: 12.0,
  },
  {
    id: 'wall_street_30_otc',
    name: 'Wall Street 30 (Dow OTC)',
    symbol: 'Wall Street 30',
    category: 'indices',
    payout: 89,
    basePrice: 42180.0,
    decimals: 1,
    isOtc: true,
    volatility: 18.0,
  },
  {
    id: 'germany_40_otc',
    name: 'Germany 40 (DAX OTC)',
    symbol: 'Germany 40',
    category: 'indices',
    payout: 88,
    basePrice: 19525.0,
    decimals: 1,
    isOtc: true,
    volatility: 10.0,
  },
];

// Generate initial realistic candles
export function generateInitialCandles(asset: Asset, count: number = 80, candleIntervalSeconds: number = 5): Candle[] {
  const candles: Candle[] = [];
  const now = Date.now();
  let currentPrice = asset.basePrice;

  const intervalMs = candleIntervalSeconds * 1000;
  const startTime = now - (count - 1) * intervalMs;

  for (let i = 0; i < count; i++) {
    const time = startTime + i * intervalMs;
    // random walk with mean reversion
    const drift = (asset.basePrice - currentPrice) * 0.02;
    const delta = (Math.random() - 0.495) * asset.volatility * 2.5 + drift;
    
    const open = currentPrice;
    const close = Math.max(open + delta, open * 0.5);
    const body = Math.abs(close - open);
    const maxWick = Math.max(body * 0.5, asset.volatility * 0.35);
    const wick1 = Math.min(maxWick, Math.random() * Math.max(body * 0.35, asset.volatility * 0.25));
    const wick2 = Math.min(maxWick, Math.random() * Math.max(body * 0.35, asset.volatility * 0.25));
    const high = Math.max(open, close) + wick1;
    const low = Math.min(open, close) - wick2;
    const volume = Math.floor(Math.random() * 500) + 50;

    candles.push({
      time,
      open: Number(open.toFixed(asset.decimals)),
      high: Number(high.toFixed(asset.decimals)),
      low: Number(low.toFixed(asset.decimals)),
      close: Number(close.toFixed(asset.decimals)),
      volume,
    });

    currentPrice = close;
  }

  return candles;
}

// Generate the next micro-tick
export function getNextTick(currentCandle: Candle, asset: Asset): { newCandle: Candle; isNewBar: boolean } {
  const delta = (Math.random() - 0.495) * (asset.volatility * 0.4);
  const newClose = Number((currentCandle.close + delta).toFixed(asset.decimals));
  const newHigh = Number(Math.max(currentCandle.high, newClose).toFixed(asset.decimals));
  const newLow = Number(Math.min(currentCandle.low, newClose).toFixed(asset.decimals));

  const updated: Candle = {
    ...currentCandle,
    high: newHigh,
    low: newLow,
    close: newClose,
    volume: currentCandle.volume + 1,
  };

  return { newCandle: updated, isNewBar: false };
}

// Compute Heikin-Ashi smoothed candles
export function calculateHeikinAshi(candles: Candle[]): Candle[] {
  if (candles.length === 0) return [];
  const result: Candle[] = [];

  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const haClose = (c.open + c.high + c.low + c.close) / 4;
    const haOpen = i === 0 ? (c.open + c.close) / 2 : (result[i - 1].open + result[i - 1].close) / 2;
    const haHigh = Math.max(c.high, haOpen, haClose);
    const haLow = Math.min(c.low, haOpen, haClose);

    result.push({
      time: c.time,
      open: haOpen,
      high: haHigh,
      low: haLow,
      close: haClose,
      volume: c.volume,
    });
  }

  return result;
}

