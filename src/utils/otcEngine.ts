import { Asset, Candle, Trade } from '../types/trading';

export interface TimeframeOption {
  label: string;
  sec: number;
  category: 'seconds' | 'minutes' | 'extended';
  isDefault?: boolean;
}

// 1. Full Quotex-Standard Timeframes (5s, 10s, 15s, 30s, 1m, 2m, 5m, 15m, 30m)
export const OTC_TIMEFRAMES: TimeframeOption[] = [
  // Seconds
  { label: '5s', sec: 5, category: 'seconds', isDefault: true },
  { label: '10s', sec: 10, category: 'seconds' },
  { label: '15s', sec: 15, category: 'seconds' },
  { label: '30s', sec: 30, category: 'seconds' },
  // Minutes
  { label: '1m', sec: 60, category: 'minutes', isDefault: true },
  { label: '2m', sec: 120, category: 'minutes' },
  { label: '5m', sec: 300, category: 'minutes' },
  { label: '15m', sec: 900, category: 'minutes' },
  { label: '30m', sec: 1800, category: 'minutes' },
  // Extended
  { label: '1h', sec: 3600, category: 'extended' },
  { label: '4h', sec: 14400, category: 'extended' },
  { label: '1d', sec: 86400, category: 'extended' },
];

export const TIMEFRAME_GROUPS = [
  {
    title: 'Seconds (Turbo)',
    items: [
      { label: '5s', sec: 5 },
      { label: '10s', sec: 10 },
      { label: '15s', sec: 15 },
      { label: '30s', sec: 30 },
    ],
  },
  {
    title: 'Minutes (Standard)',
    items: [
      { label: '1m', sec: 60 },
      { label: '2m', sec: 120 },
      { label: '5m', sec: 300 },
      { label: '15m', sec: 900 },
      { label: '30m', sec: 1800 },
    ],
  },
  {
    title: 'Hours & Day (Swing)',
    items: [
      { label: '1h', sec: 3600 },
      { label: '4h', sec: 14400 },
      { label: '1d', sec: 86400 },
    ],
  },
];

/**
 * Get canonical wall-clock opening time for any timeframe.
 * E.g., for 5s: 00:00:00, 00:00:05, 00:00:10...
 * For 1m: 00:01:00, 00:02:00...
 */
export function getCanonicalBarOpenTime(nowMs: number, timeframeSec: number): number {
  const tfMs = timeframeSec * 1000;
  return Math.floor(nowMs / tfMs) * tfMs;
}

/**
 * Get accurate candle live countdown timer information.
 * Always synchronized with the wall clock.
 */
export function getCandleCountdown(timeframeSec: number, nowMs: number = Date.now()) {
  const tfMs = timeframeSec * 1000;
  const currentBarOpen = Math.floor(nowMs / tfMs) * tfMs;
  const nextBarOpen = currentBarOpen + tfMs;
  const msRemaining = Math.max(0, nextBarOpen - nowMs);
  const secondsRemaining = Math.max(0, Math.ceil(msRemaining / 1000));

  let formatted: string;
  if (secondsRemaining >= 3600) {
    const hh = Math.floor(secondsRemaining / 3600).toString().padStart(2, '0');
    const mm = Math.floor((secondsRemaining % 3600) / 60).toString().padStart(2, '0');
    const ss = (secondsRemaining % 60).toString().padStart(2, '0');
    formatted = `${hh}:${mm}:${ss}`;
  } else {
    const mm = Math.floor(secondsRemaining / 60).toString().padStart(2, '0');
    const ss = (secondsRemaining % 60).toString().padStart(2, '0');
    formatted = `${mm}:${ss}`;
  }

  return {
    currentBarOpen,
    nextBarOpen,
    msRemaining,
    secondsRemaining,
    formatted,
    progressRatio: Math.min(1, Math.max(0, (nowMs - currentBarOpen) / tfMs)),
  };
}

/**
 * Format timeframe label (e.g. 5s, 1m, 15m, 1h, 4h, 1d)
 */
export function formatTimeframe(sec: number): string {
  if (sec < 60) return `${sec}s`;
  if (sec < 3600) return `${Math.floor(sec / 60)}m`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h`;
  return `${Math.floor(sec / 86400)}d`;
}

/**
 * Format bottom X-axis time label based on timeframe.
 * Seconds timeframes (5s, 10s, 15s, 30s) display HH:mm:ss.
 * Minutes / Hours timeframes display HH:mm.
 * Day timeframes display MM/DD.
 */
export function formatChartTimeLabel(timestamp: number, timeframeSec: number): string {
  const d = new Date(timestamp);
  const hh = d.getHours().toString().padStart(2, '0');
  const mm = d.getMinutes().toString().padStart(2, '0');
  const ss = d.getSeconds().toString().padStart(2, '0');

  if (timeframeSec < 60) {
    return `${hh}:${mm}:${ss}`;
  }
  if (timeframeSec >= 86400) {
    const mon = (d.getMonth() + 1).toString().padStart(2, '0');
    const day = d.getDate().toString().padStart(2, '0');
    return `${mon}/${day}`;
  }
  return `${hh}:${mm}`;
}

/**
 * Calculate clean rounded price step for chart grid lines (Quotex standard)
 */
export function getNicePriceStep(range: number, targetSteps: number = 6): number {
  if (range <= 0) return 0.001;
  const rawStep = range / targetSteps;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const residual = rawStep / magnitude;
  let niceFactor = 1;
  if (residual > 5) niceFactor = 10;
  else if (residual > 2) niceFactor = 5;
  else if (residual > 1) niceFactor = 2;
  return niceFactor * magnitude;
}

function getEffectiveVolatility(asset: Asset, timeframeSec: number): number {
  const timeScale = Math.sqrt(Math.max(1, timeframeSec / 5));
  return asset.volatility * Math.min(5, Math.max(1, timeScale));
}

function clampNaturalCandleWicks(
  open: number,
  high: number,
  low: number,
  close: number,
  effectiveVol: number,
  decimals: number
): { high: number; low: number } {
  const bodyTop = Math.max(open, close);
  const bodyBottom = Math.min(open, close);
  const body = bodyTop - bodyBottom;
  const maxWick = Math.max(body * 0.55, effectiveVol * 0.35);

  const rawUpper = Math.max(0, high - bodyTop);
  const rawLower = Math.max(0, bodyBottom - low);

  const clampedHigh = bodyTop + Math.min(rawUpper, maxWick);
  const clampedLow = bodyBottom - Math.min(rawLower, maxWick);

  return {
    high: Number(clampedHigh.toFixed(decimals)),
    low: Number(Math.max(0, clampedLow).toFixed(decimals)),
  };
}

function generateNaturalWicks(
  open: number,
  close: number,
  effectiveVol: number,
  decimals: number
): { high: number; low: number } {
  const bodyTop = Math.max(open, close);
  const bodyBottom = Math.min(open, close);
  const body = bodyTop - bodyBottom;
  const wickScale = Math.max(body * 0.35, effectiveVol * 0.24);
  const maxWick = Math.max(body * 0.5, effectiveVol * 0.32);

  const upperWick = Math.min(maxWick, (0.06 + Math.random() * 0.34) * wickScale);
  const lowerWick = Math.min(maxWick, (0.06 + Math.random() * 0.34) * wickScale);

  return {
    high: Number((bodyTop + upperWick).toFixed(decimals)),
    low: Number(Math.max(0, bodyBottom - lowerWick).toFixed(decimals)),
  };
}

type OtcRegime = 'BULL_TREND' | 'BEAR_TREND' | 'RANGE' | 'PULLBACK';

interface OtcMarketState {
  regime: OtcRegime;
  barsRemaining: number;
  rangeCenter: number;
  prevBarDir: number;
  barTime: number;
  vel: number;
  barBias: number;
}

const otcMarketStates: Record<string, OtcMarketState> = {};

function pickNextRegime(current: OtcRegime, priceVsSwing: number): { regime: OtcRegime; bars: number } {
  const r = Math.random();
  if (current === 'BULL_TREND') {
    if (priceVsSwing > 0.78 && r < 0.7) {
      return { regime: 'PULLBACK', bars: 1 + Math.floor(Math.random() * 2) };
    }
    if (r < 0.55) return { regime: 'PULLBACK', bars: 1 + Math.floor(Math.random() * 2) };
    if (r < 0.85) return { regime: 'RANGE', bars: 3 + Math.floor(Math.random() * 3) };
    return { regime: 'BEAR_TREND', bars: 2 + Math.floor(Math.random() * 3) };
  }
  if (current === 'BEAR_TREND') {
    if (priceVsSwing < 0.22 && r < 0.7) {
      return { regime: 'PULLBACK', bars: 1 + Math.floor(Math.random() * 2) };
    }
    if (r < 0.55) return { regime: 'PULLBACK', bars: 1 + Math.floor(Math.random() * 2) };
    if (r < 0.85) return { regime: 'RANGE', bars: 3 + Math.floor(Math.random() * 3) };
    return { regime: 'BULL_TREND', bars: 2 + Math.floor(Math.random() * 3) };
  }
  if (current === 'PULLBACK') {
    if (r < 0.42) return { regime: 'BULL_TREND', bars: 2 + Math.floor(Math.random() * 3) };
    if (r < 0.84) return { regime: 'BEAR_TREND', bars: 2 + Math.floor(Math.random() * 3) };
    return { regime: 'RANGE', bars: 3 + Math.floor(Math.random() * 3) };
  }
  // From RANGE -> Gentle transition into Bull or Bear wave
  return r < 0.5
    ? { regime: 'BULL_TREND', bars: 2 + Math.floor(Math.random() * 3) }
    : { regime: 'BEAR_TREND', bars: 2 + Math.floor(Math.random() * 3) };
}

function getSwingPosition(candles: Candle[], price: number): number {
  const recent = candles.slice(-24);
  if (recent.length === 0) return 0.5;
  let hi = -Infinity;
  let lo = Infinity;
  for (const c of recent) {
    if (c.high > hi) hi = c.high;
    if (c.low < lo) lo = c.low;
  }
  const span = hi - lo;
  if (span <= 0) return 0.5;
  return Math.max(0, Math.min(1, (price - lo) / span));
}

function getOrAdvanceBarBias(
  key: string,
  candles: Candle[],
  currentPrice: number,
  basePrice: number,
  effectiveVol: number
): number {
  let st = otcMarketStates[key];
  const priceVsSwing = getSwingPosition(candles, currentPrice);

  if (!st) {
    const startRegime: OtcRegime = Math.random() < 0.5 ? 'BULL_TREND' : 'BEAR_TREND';
    st = {
      regime: startRegime,
      barsRemaining: 3 + Math.floor(Math.random() * 4),
      rangeCenter: currentPrice,
      prevBarDir: startRegime === 'BULL_TREND' ? 1 : -1,
      barTime: 0,
      vel: 0,
      barBias: 0,
    };
    otcMarketStates[key] = st;
  } else {
    st.barsRemaining -= 1;
    if (st.barsRemaining <= 0) {
      const next = pickNextRegime(st.regime, priceVsSwing);
      st.regime = next.regime;
      st.barsRemaining = next.bars;
      if (next.regime === 'RANGE') {
        st.rangeCenter = currentPrice;
      }
    }
  }

  // Gentle long-term anchor so asset doesn't drift wildly away from realistic level
  const macroRevert = Math.max(-0.1, Math.min(0.1, ((basePrice - currentPrice) / Math.max(effectiveVol * 16, basePrice * 0.01)) * 0.15));

  let bias = macroRevert;
  if (st.regime === 'BULL_TREND') {
    bias += Math.random() < 0.66 ? 0.12 : -0.1;
  } else if (st.regime === 'BEAR_TREND') {
    bias += Math.random() < 0.66 ? -0.12 : 0.1;
  } else if (st.regime === 'PULLBACK') {
    bias += st.prevBarDir > 0 ? -0.12 : 0.12;
  } else {
    // RANGE: bounce off local consolidation boundaries
    const offset = (st.rangeCenter - currentPrice) / Math.max(effectiveVol * 2.5, 1e-9);
    bias += Math.max(-0.14, Math.min(0.14, offset * 0.35)) + (Math.random() - 0.5) * 0.08;
  }

  st.prevBarDir = bias >= 0 ? 1 : -1;
  st.barBias = Math.max(-0.18, Math.min(0.18, bias));
  return st.barBias;
}

/**
 * Generate accurate initial candles strictly aligned with wall-clock time intervals,
 * following realistic OTC market regimes (trends, pullbacks, support/resistance ranges, and breakouts).
 */
export function generateSynchronizedCandles(
  asset: Asset,
  timeframeSec: number,
  count: number = 95,
  anchorPrice?: number
): Candle[] {
  const now = Date.now();
  const tfMs = timeframeSec * 1000;
  const currentBarOpen = Math.floor(now / tfMs) * tfMs;

  const timeScale = Math.sqrt(Math.max(1, timeframeSec / 5));
  const effectiveVol = getEffectiveVolatility(asset, timeframeSec);

  const targetEndPrice = anchorPrice && anchorPrice > 0 ? anchorPrice : asset.basePrice;
  const basePrice = asset.basePrice;

  // Generate OTC regime-driven wave series backwards from anchor so current price stays seamless
  const prices: number[] = [targetEndPrice];
  let current = targetEndPrice;
  let simRegime: OtcRegime = Math.random() < 0.5 ? 'BULL_TREND' : 'BEAR_TREND';
  let simBarsLeft = 3 + Math.floor(Math.random() * 4);
  let simRangeCenter = current;
  let prevDir = simRegime === 'BULL_TREND' ? 1 : -1;

  for (let i = 1; i < count; i++) {
    simBarsLeft -= 1;
    if (simBarsLeft <= 0) {
      const next = pickNextRegime(simRegime, 0.5);
      simRegime = next.regime;
      simBarsLeft = next.bars;
      if (next.regime === 'RANGE') simRangeCenter = current;
    }

    let regimeDrift = 0;
    if (simRegime === 'BULL_TREND') {
      regimeDrift = Math.random() < 0.66 ? 0.16 : -0.12;
    } else if (simRegime === 'BEAR_TREND') {
      regimeDrift = Math.random() < 0.66 ? -0.16 : 0.12;
    } else if (simRegime === 'PULLBACK') {
      regimeDrift = prevDir > 0 ? -0.14 : 0.14;
    } else {
      const pull = (simRangeCenter - current) / Math.max(effectiveVol * 2.5, 1e-9);
      regimeDrift = Math.max(-0.14, Math.min(0.14, pull * 0.35));
    }

    const meanReversion = (basePrice - current) * 0.02;
    const rawStep = ((Math.random() - 0.5) * 1.25 + regimeDrift) * effectiveVol * 0.95 + meanReversion;
    prevDir = rawStep >= 0 ? 1 : -1;
    current = Math.max(basePrice * 0.5, current - rawStep);
    prices.unshift(current);
  }

  const candles: Candle[] = [];
  for (let i = 0; i < count; i++) {
    // Canonical, exact wall-clock interval
    const time = currentBarOpen - (count - 1 - i) * tfMs;
    const open = prices[i];
    const close = i < count - 1 ? prices[i + 1] : targetEndPrice;

    const { high, low } = generateNaturalWicks(open, close, effectiveVol, asset.decimals);
    const volume = Math.floor(Math.random() * 500 * timeScale) + 50;

    candles.push({
      time,
      open: Number(open.toFixed(asset.decimals)),
      high,
      low,
      close: Number(close.toFixed(asset.decimals)),
      volume,
    });
  }

  return candles;
}

/**
 * Process live tick against current candle series with authentic OTC market rhythm:
 * trend waves, pullbacks, support/resistance reactions, micro-pauses, and impulse ticks.
 */
export function processMarketTick(
  currentCandles: Candle[],
  asset: Asset,
  timeframeSec: number,
  nowMs: number = Date.now(),
  activeTrades?: Trade[],
  liveWinRate: number = 55
): {
  candles: Candle[];
  latestPrice: number;
  isNewBar: boolean;
} {
  if (!currentCandles || currentCandles.length === 0) {
    const fresh = generateSynchronizedCandles(asset, timeframeSec, 95);
    return {
      candles: fresh,
      latestPrice: fresh[fresh.length - 1].close,
      isNewBar: false,
    };
  }

  // Calculate market-maker directional guidance for active Live trades (Demo stays 100% natural)
  let bias = 0;
  let guaranteedLiveTarget: { direction: 'UP' | 'DOWN'; entryPrice: number; urgency: number } | null = null;
  if (activeTrades && activeTrades.length > 0) {
    const relevantTrades = activeTrades.filter((t) => t.assetId === asset.id);
    let soonestLiveExpire = Infinity;
    for (const trade of relevantTrades) {
      const isDemoTrade = trade.accountType ? trade.accountType === 'demo' : (trade.isDemo ?? false);
      if (isDemoTrade) {
        // Demo mode: 100% Pure, authentic OTC market price action (Zero artificial bias)
        continue;
      }

      if (liveWinRate >= 100) {
        const remainingMs = Math.max(0, trade.expireTime - nowMs);
        const totalMs = Math.max(1000, trade.durationSeconds * 1000);
        const urgency = Math.min(1, Math.max(0.25, 1 - remainingMs / totalMs));
        if (trade.expireTime < soonestLiveExpire) {
          soonestLiveExpire = trade.expireTime;
          guaranteedLiveTarget = {
            direction: trade.direction,
            entryPrice: trade.entryPrice,
            urgency,
          };
        }
        bias += trade.direction === 'UP' ? 0.34 + urgency * 0.24 : -(0.34 + urgency * 0.24);
      } else {
        // Live mode: scaled win-rate bias (below 50% favors house, above 50% favors trader)
        const houseEdgeFactor = ((50 - liveWinRate) / 50) * 0.14;
        bias += trade.direction === 'UP' ? -houseEdgeFactor : houseEdgeFactor;
      }
    }
    bias = Math.max(-0.55, Math.min(0.55, bias));
  }

  const tfMs = timeframeSec * 1000;
  const currentBarTime = Math.floor(nowMs / tfMs) * tfMs;
  const lastCandle = currentCandles[currentCandles.length - 1];
  const effectiveVol = getEffectiveVolatility(asset, timeframeSec);
  const stateKey = `${asset.id}_${timeframeSec}`;

  // 1. Check if period has ended and new bar should be opened
  if (currentBarTime > lastCandle.time) {
    const open = lastCandle.close;
    const regimeBias = getOrAdvanceBarBias(stateKey, currentCandles, open, asset.basePrice, effectiveVol);
    // Gentle bar-open step (or directional winning step in 100% Live Win mode)
    const rawInitialDir = guaranteedLiveTarget
      ? (Math.random() * 0.35 + 0.22) * (guaranteedLiveTarget.direction === 'UP' ? 1 : -1)
      : (Math.random() - 0.5) * 0.85 + regimeBias * 0.3 + bias;
    const initialDir = Math.min(0.55, Math.max(-0.55, rawInitialDir));
    const delta = initialDir * (asset.volatility * 0.26);
    const close = Number(Math.max(open + delta, open * 0.5).toFixed(asset.decimals));
    const high = Number(Math.max(open, close).toFixed(asset.decimals));
    const low = Number(Math.min(open, close).toFixed(asset.decimals));

    const st = otcMarketStates[stateKey];
    if (st) {
      st.barTime = currentBarTime;
      st.vel = initialDir * 0.35;
    }

    const newBar: Candle = {
      time: currentBarTime,
      open,
      high,
      low,
      close,
      volume: 1,
    };

    const updated = [...currentCandles.slice(1), newBar];
    return {
      candles: updated,
      latestPrice: close,
      isNewBar: true,
    };
  }

  // 2. Organic OTC intra-bar micro-tick rhythm
  let st = otcMarketStates[stateKey];
  if (!st || st.barTime !== currentBarTime) {
    getOrAdvanceBarBias(stateKey, currentCandles, lastCandle.close, asset.basePrice, effectiveVol);
    st = otcMarketStates[stateKey];
    st.barTime = currentBarTime;
    st.vel = 0;
  }

  const barProgress = Math.max(0, Math.min(1, (nowMs - currentBarTime) / tfMs));
  const ticksPerBar = Math.max(20, timeframeSec / 0.18);
  // Scale per-tick directional bias inversely with sqrt(ticksPerBar) so longer timeframes never runaway-pump
  const scaledBarBias = (st.barBias / Math.sqrt(ticksPerBar)) * 1.4;

  // Early bar: subtle counter-test; mid-bar: gentle directional drift; late bar: balanced micro-flow
  const phaseBias =
    barProgress < 0.22
      ? -scaledBarBias * 0.35
      : barProgress < 0.82
        ? scaledBarBias
        : scaledBarBias * 0.2;

  // Prevent single candle from pumping excessively beyond realistic OTC body size
  const barExcursion = (lastCandle.close - lastCandle.open) / Math.max(effectiveVol, 1e-9);
  const elasticPull =
    Math.abs(barExcursion) > 0.85 ? -Math.sign(barExcursion) * Math.min(0.18, (Math.abs(barExcursion) - 0.85) * 0.22) : 0;

  // Balanced OTC tick pacing: micro-hesitation (~20%), steady ticks (~65%), modest pulse (~15%)
  const rPace = Math.random();
  const pulseMult = rPace < 0.2 ? 0.32 : rPace > 0.85 ? 1.25 : 0.88;

  const rawImpulse = Math.min(0.65, Math.max(-0.65, (Math.random() - 0.5) * 1.05 + phaseBias + elasticPull + bias));
  const nextVel = Math.max(-0.55, Math.min(0.55, st.vel * 0.42 + rawImpulse * 0.58));
  st.vel = nextVel;

  let delta = nextVel * pulseMult * (asset.volatility * 0.28);

  // In 100% Live Win mode, smoothly ensure the live candle moves cleanly onto the winning side before expiry
  if (guaranteedLiveTarget) {
    const minWinMargin = Math.max(Math.pow(10, -asset.decimals) * 3, asset.volatility * 0.35);
    const desiredPrice =
      guaranteedLiveTarget.direction === 'UP'
        ? guaranteedLiveTarget.entryPrice + minWinMargin
        : guaranteedLiveTarget.entryPrice - minWinMargin;
    const isCurrentlyWinning =
      guaranteedLiveTarget.direction === 'UP'
        ? lastCandle.close + delta > guaranteedLiveTarget.entryPrice + minWinMargin * 0.35
        : lastCandle.close + delta < guaranteedLiveTarget.entryPrice - minWinMargin * 0.35;

    if (!isCurrentlyWinning) {
      const gap = desiredPrice - lastCandle.close;
      const pullStrength = 0.22 + guaranteedLiveTarget.urgency * 0.48;
      delta = gap * pullStrength;
    }
  }

  const newClose = Number(Math.max(lastCandle.close + delta, asset.basePrice * 0.5).toFixed(asset.decimals));
  const rawHigh = Math.max(lastCandle.high, newClose);
  const rawLow = Math.min(lastCandle.low, newClose);
  const { high: newHigh, low: newLow } = clampNaturalCandleWicks(
    lastCandle.open,
    rawHigh,
    rawLow,
    newClose,
    effectiveVol,
    asset.decimals
  );

  const updatedBar: Candle = {
    ...lastCandle,
    high: newHigh,
    low: newLow,
    close: newClose,
    volume: lastCandle.volume + 1,
  };

  const updated = [...currentCandles.slice(0, -1), updatedBar];
  return {
    candles: updated,
    latestPrice: newClose,
    isNewBar: false,
  };
}

/**
 * Multi-Asset & Multi-Timeframe Chart Memory Store
 * Guarantees that switching assets or timeframes preserves previous prices and positions,
 * and refreshing the page restores the exact previous candle history without random regeneration!
 */
class OTCChartStore {
  private cache: Record<string, Candle[]> = {};
  private activePrices: Record<string, number> = {};
  private lastStorageSave: Record<string, number> = {};

  private getKey(assetId: string, timeframeSec: number): string {
    return `${assetId}_${timeframeSec}`;
  }

  private loadFromStorage(asset: Asset, timeframeSec: number): Candle[] | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem(`quotex_otc_candles_${asset.id}_${timeframeSec}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length >= 30) {
          const effectiveVol = getEffectiveVolatility(asset, timeframeSec);
          // Normalize any oversized historical wicks saved before the wick fix without shifting open/close prices
          return parsed.map((c: Candle) => {
            const { high, low } = clampNaturalCandleWicks(
              c.open,
              c.high,
              c.low,
              c.close,
              effectiveVol,
              asset.decimals
            );
            return { ...c, high, low };
          });
        }
      }
    } catch {}
    return null;
  }

  private saveToStorage(assetId: string, timeframeSec: number, candles: Candle[]) {
    if (typeof window === 'undefined') return;
    try {
      const key = this.getKey(assetId, timeframeSec);
      const now = Date.now();
      // Throttle storage writes to once every 2 seconds
      if (this.lastStorageSave[key] && now - this.lastStorageSave[key] < 2000) {
        return;
      }
      this.lastStorageSave[key] = now;
      const toSave = candles.slice(-95);
      localStorage.setItem(`quotex_otc_candles_${assetId}_${timeframeSec}`, JSON.stringify(toSave));
      if (candles.length > 0) {
        localStorage.setItem(`quotex_otc_price_${assetId}`, candles[candles.length - 1].close.toString());
      }
    } catch {}
  }

  public getPrice(asset: Asset): number {
    if (this.activePrices[asset.id] !== undefined) {
      return this.activePrices[asset.id];
    }
    if (typeof window !== 'undefined') {
      try {
        const savedPrice = localStorage.getItem(`quotex_otc_price_${asset.id}`);
        if (savedPrice) {
          const parsed = parseFloat(savedPrice);
          if (!isNaN(parsed) && parsed > 0) {
            this.activePrices[asset.id] = parsed;
            return parsed;
          }
        }
      } catch {}
    }
    this.activePrices[asset.id] = asset.basePrice;
    return asset.basePrice;
  }

  public setPrice(assetId: string, price: number) {
    this.activePrices[assetId] = price;
  }

  public getCandles(asset: Asset, timeframeSec: number): Candle[] {
    const key = this.getKey(asset.id, timeframeSec);
    let existing = this.cache[key];
    if (!existing || existing.length === 0) {
      const stored = this.loadFromStorage(asset, timeframeSec);
      if (stored && stored.length > 0) {
        existing = stored;
        this.cache[key] = stored;
      }
    }

    const currentPrice = this.getPrice(asset);

    if (existing && existing.length > 0) {
      const now = Date.now();
      const tfMs = timeframeSec * 1000;
      const currentBarTime = Math.floor(now / tfMs) * tfMs;
      const lastBar = existing[existing.length - 1];

      // Exact current bar: return existing without changes
      if (currentBarTime === lastBar.time) {
        return existing;
      }

      // Elapsed time: append missing bars smoothly from previous close without resetting history!
      if (currentBarTime > lastBar.time) {
        const missingBars = Math.floor((currentBarTime - lastBar.time) / tfMs);
        if (missingBars <= 100) {
          let updated = [...existing];
          let prevClose = lastBar.close;
          const effectiveVol = getEffectiveVolatility(asset, timeframeSec);

          for (let b = 1; b <= missingBars; b++) {
            const barTime = lastBar.time + b * tfMs;
            const delta = (Math.random() - 0.498) * effectiveVol * 0.9;
            const open = prevClose;
            const close = Number(Math.max(open + delta, asset.basePrice * 0.5).toFixed(asset.decimals));
            const { high, low } = generateNaturalWicks(open, close, effectiveVol, asset.decimals);

            updated.push({
              time: barTime,
              open,
              high,
              low,
              close,
              volume: Math.floor(Math.random() * 100) + 10,
            });
            prevClose = close;
          }
          if (updated.length > 95) {
            updated = updated.slice(updated.length - 95);
          }
          this.cache[key] = updated;
          this.setPrice(asset.id, prevClose);
          this.saveToStorage(asset.id, timeframeSec, updated);
          return updated;
        }
      }
    }

    // Generate fresh continuous series anchored to asset's current price
    const fresh = generateSynchronizedCandles(asset, timeframeSec, 95, currentPrice);
    this.cache[key] = fresh;
    this.setPrice(asset.id, fresh[fresh.length - 1].close);
    this.saveToStorage(asset.id, timeframeSec, fresh);
    return fresh;
  }

  public updateCandles(assetId: string, timeframeSec: number, candles: Candle[]) {
    const key = this.getKey(assetId, timeframeSec);
    this.cache[key] = candles;
    if (candles.length > 0) {
      const lastClose = candles[candles.length - 1].close;
      this.activePrices[assetId] = lastClose;
      this.saveToStorage(assetId, timeframeSec, candles);
    }
  }
}

export const otcChartStore = new OTCChartStore();
