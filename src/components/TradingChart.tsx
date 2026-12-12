import React, { useRef, useEffect, useState, useMemo, useCallback } from 'react';
import { Candle, Asset, Trade, IndicatorConfig, ChartType } from '../types/trading';
import { calculateSMA, calculateBollingerBands, calculateRSI } from '../utils/indicators';
import { calculateHeikinAshi } from '../utils/assets';
import {
  TIMEFRAME_GROUPS,
  OTC_TIMEFRAMES,
  getCandleCountdown,
  formatTimeframe,
  formatChartTimeLabel,
  getNicePriceStep,
} from '../utils/otcEngine';
import {
  BarChart3,
  TrendingUp,
  SlidersHorizontal,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Clock,
  CandlestickChart,
  GitCommitHorizontal,
  Check,
  Trophy,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Search,
  Star,
  Wrench,
  MoreVertical,
} from 'lucide-react';

interface Props {
  candles: Candle[];
  asset: Asset;
  assets?: Asset[];
  onSelectAsset?: (asset: Asset) => void;
  activeTrades: Trade[];
  chartType: ChartType;
  setChartType: (type: ChartType) => void;
  timeframe: number; // in seconds (5, 10, 15, 30, 60, 120, 300, 900, 1800)
  setTimeframe: (sec: number) => void;
  indicators: IndicatorConfig;
  onOpenIndicators: () => void;
  onOpenLeaderboard?: () => void;
}

export const formatCountdown = (totalSec: number) => {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60).toString().padStart(2, '0');
  const s = (safe % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
};

interface ChartLayoutMetrics {
  isMobile: boolean;
  rsiHeight: number;
  timeAxisHeight: number;
  mainHeight: number;
  rightPadding: number;
  leftPadding: number;
  plotWidth: number;
  rightOffset: number;
  rightAnchorX: number;
  candleWidth: number;
  bodyWidth: number;
}

const getChartLayout = (
  width: number,
  height: number,
  visibleCount: number,
  isRsiActive: boolean
): ChartLayoutMetrics => {
  const isMobile = width < 640;
  const rsiHeight = isRsiActive ? Math.min(95, height * 0.22) : 0;
  const timeAxisHeight = 24;
  const mainHeight = Math.max(80, height - rsiHeight - timeAxisHeight);
  const rightPadding = isMobile ? 74 : 90;
  const leftPadding = isMobile ? 12 : 16;
  const plotWidth = Math.max(120, width - rightPadding);

  const safeCount = Math.max(1, visibleCount);
  // Keep latest active candle aligned near the right edge with a small empty future-space buffer
  const baseRightOffset = isMobile
    ? Math.min(76, Math.max(60, Math.round(plotWidth * 0.19)))
    : Math.min(108, Math.max(76, Math.round(plotWidth * 0.1)));

  const rawAvailable = Math.max(40, plotWidth - baseRightOffset - leftPadding);
  const rawCandleWidth = Math.max(2, rawAvailable / safeCount);
  const rawHalfBody = Math.max(1.5, Math.min(rawCandleWidth * 0.68, 28) / 2);

  // Reserve a small, clean empty future-space area to the right of the latest candle body & wick
  const minClearanceAfterBody = isMobile ? 52 : 64;
  const rightOffset = Math.min(
    Math.round(plotWidth * (isMobile ? 0.26 : 0.18)),
    Math.max(baseRightOffset, Math.ceil(rawHalfBody + minClearanceAfterBody))
  );

  const rightAnchorX = plotWidth - rightOffset;
  const candleWidth = Math.max(2, (rightAnchorX - leftPadding) / safeCount);
  const bodyWidth = Math.max(3, Math.min(candleWidth * 0.68, 28));

  return {
    isMobile,
    rsiHeight,
    timeAxisHeight,
    mainHeight,
    rightPadding,
    leftPadding,
    plotWidth,
    rightOffset,
    rightAnchorX,
    candleWidth,
    bodyWidth,
  };
};

export const TradingChart: React.FC<Props> = ({
  candles,
  asset,
  assets = [],
  onSelectAsset,
  activeTrades,
  chartType,
  setChartType,
  timeframe,
  setTimeframe,
  indicators,
  onOpenIndicators,
  onOpenLeaderboard,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 500 });
  const [hoverInfo, setHoverInfo] = useState<{ candle: Candle; x: number; y: number } | null>(null);
  // Default 4.0x zoom level (16 candles = 4.0x zoom) as requested by user
  const [visibleCount, setVisibleCount] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('quotex_chart_zoom_level_v2');
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (!isNaN(parsed) && parsed >= 12 && parsed <= 130) return parsed;
      }
      return 16; // 4.0x Zoom by default on open!
    }
    return 16;
  });
  // Always start in live right-aligned auto-scroll mode (scrollOffset = 0)
  const [scrollOffset, setScrollOffset] = useState<number>(0);
  const [zoomToast, setZoomToast] = useState<string | null>(null);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Clean up legacy zoom data so 4.0x is always the default on fresh load
  useEffect(() => {
    try {
      localStorage.removeItem('quotex_chart_zoom_level');
      Object.keys(localStorage).forEach((k) => {
        if (k.startsWith('quotex_chart_scale_')) {
          localStorage.removeItem(k);
        }
      });
    } catch {}
  }, []);

  const [secondsRemaining, setSecondsRemaining] = useState<number>(() => {
    return getCandleCountdown(timeframe).secondsRemaining;
  });
  const [countdownFormatted, setCountdownFormatted] = useState<string>(() => {
    return getCandleCountdown(timeframe).formatted;
  });

  // Save zoom level preference across sessions
  useEffect(() => {
    try {
      localStorage.setItem('quotex_chart_zoom_level_v2', visibleCount.toString());
    } catch {
      // ignore storage errors
    }
  }, [visibleCount]);

  // Snap back to live right-aligned auto-scroll whenever asset or timeframe changes
  useEffect(() => {
    setScrollOffset(0);
  }, [asset.id, timeframe]);

  // Side Popover States (Quotex Left Sidebar Controls)
  const [isToolsOpen, setIsToolsOpen] = useState<boolean>(false);
  const [isTimeframeOpen, setIsTimeframeOpen] = useState<boolean>(false);
  const [isChartTypeOpen, setIsChartTypeOpen] = useState<boolean>(false);
  const [isMarketPickerOpen, setIsMarketPickerOpen] = useState<boolean>(false);
  const [marketSearchQuery, setMarketSearchQuery] = useState<string>('');
  const [marketCategory, setMarketCategory] = useState<string>('all');
  const toolsRef = useRef<HTMLDivElement>(null);

  // Close tools dock when clicking outside on the chart
  useEffect(() => {
    if (!isToolsOpen) return;
    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      if (toolsRef.current && !toolsRef.current.contains(e.target as Node)) {
        const targetEl = e.target as HTMLElement;
        if (targetEl.closest && targetEl.closest('.fixed')) return;
        setIsToolsOpen(false);
        setIsTimeframeOpen(false);
        setIsChartTypeOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
    };
  }, [isToolsOpen]);

  // Smooth delta-time interpolation state for live candle gliding & damped Y-axis scaling
  const animRef = useRef({
    currentClose: 0,
    currentHigh: 0,
    currentLow: 0,
    targetClose: 0,
    targetHigh: 0,
    targetLow: 0,
    viewMinPrice: 0,
    viewMaxPrice: 0,
    viewScaleReady: false,
    assetId: '',
    timeframe: 0,
    barTime: 0,
    isReady: false,
  });

  const activeIndicatorsCount =
    (indicators.bollinger.enabled ? 1 : 0) +
    (indicators.sma.enabled ? 1 : 0) +
    (indicators.rsi.enabled ? 1 : 0);

  // Resize listener
  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const w = Math.floor(rect.width || containerRef.current.clientWidth || window.innerWidth);
        const h = Math.floor(rect.height || containerRef.current.clientHeight || 360);
        if (w > 0 && h > 0) {
          setDimensions((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
        }
      }
    };

    handleResize();

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      observer = new ResizeObserver(() => handleResize());
      observer.observe(containerRef.current);
    }

    window.addEventListener('resize', handleResize);
    return () => {
      if (observer) observer.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const timeframeRef = useRef(timeframe);
  timeframeRef.current = timeframe;

  // Compute live candle seconds remaining continuously synchronized with wall clock
  useEffect(() => {
    const updateTimer = () => {
      const tf = timeframeRef.current;
      const info = getCandleCountdown(tf, Date.now());
      setSecondsRemaining(info.secondsRemaining);
      setCountdownFormatted(info.formatted);
    };

    updateTimer();
    const timer = setInterval(updateTimer, 80);
    return () => clearInterval(timer);
  }, [timeframe]);

  // Transform candles if Heikin-Ashi is selected
  const displayCandles = useMemo(() => {
    if (chartType === 'heikin_ashi') {
      return calculateHeikinAshi(candles);
    }
    return candles;
  }, [candles, chartType]);

  // Sync latest candle with interpolation target
  useEffect(() => {
    if (displayCandles.length === 0) return;
    const latest = displayCandles[displayCandles.length - 1];
    const anim = animRef.current;

    if (!anim.isReady || anim.assetId !== asset.id || anim.timeframe !== timeframe) {
      anim.currentClose = latest.close;
      anim.currentHigh = latest.high;
      anim.currentLow = latest.low;
      anim.targetClose = latest.close;
      anim.targetHigh = latest.high;
      anim.targetLow = latest.low;
      anim.viewScaleReady = false;
      anim.assetId = asset.id;
      anim.timeframe = timeframe;
      anim.barTime = latest.time;
      anim.isReady = true;
    } else if (anim.barTime !== latest.time) {
      // Snap high/low immediately on bar transition so previous candle wicks do not bleed into the new bar
      anim.currentClose = latest.open;
      anim.currentHigh = Math.max(latest.open, latest.high);
      anim.currentLow = Math.min(latest.open, latest.low);
      anim.targetClose = latest.close;
      anim.targetHigh = latest.high;
      anim.targetLow = latest.low;
      anim.barTime = latest.time;
    } else {
      anim.targetClose = latest.close;
      anim.targetHigh = Math.max(latest.high, anim.targetClose);
      anim.targetLow = Math.min(latest.low, anim.targetClose);
    }
  }, [displayCandles, asset.id, timeframe]);

  // Compute indicators
  const smaValues = useMemo(() => {
    if (!indicators.sma.enabled) return [];
    return calculateSMA(displayCandles, indicators.sma.period);
  }, [displayCandles, indicators.sma]);

  const bbValues = useMemo(() => {
    if (!indicators.bollinger.enabled) return null;
    return calculateBollingerBands(displayCandles, indicators.bollinger.period, indicators.bollinger.stdDev);
  }, [displayCandles, indicators.bollinger]);

  const rsiValues = useMemo(() => {
    if (!indicators.rsi.enabled) return [];
    return calculateRSI(displayCandles, indicators.rsi.period);
  }, [displayCandles, indicators.rsi]);

  // Interactive Zoom Feedback
  const showZoomFeedback = useCallback((text: string) => {
    setZoomToast(text);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => {
      setZoomToast(null);
    }, 1200);
  }, []);

  // Zoom controls (Responsive step, centered around 4.0x default)
  const handleZoomIn = useCallback(() => {
    setVisibleCount((prev) => {
      const next = Math.max(12, prev - 4);
      showZoomFeedback(`${next} Candles (${(64 / next).toFixed(1)}x)`);
      return next;
    });
  }, [showZoomFeedback]);

  const handleZoomOut = useCallback(() => {
    setVisibleCount((prev) => {
      const next = Math.min(130, prev + 4);
      showZoomFeedback(`${next} Candles (${(64 / next).toFixed(1)}x)`);
      return next;
    });
  }, [showZoomFeedback]);

  const handleResetZoom = useCallback(() => {
    setVisibleCount(16); // 4.0x default zoom
    setScrollOffset(0);
    showZoomFeedback('16 Candles (4.0x)');
  }, [showZoomFeedback]);

  // Dynamic state refs for continuous 60fps touch & mouse gesture handlers
  const visibleCountRef = useRef(visibleCount);
  visibleCountRef.current = visibleCount;

  const scrollOffsetRef = useRef(scrollOffset);
  scrollOffsetRef.current = scrollOffset;

  const displayCandlesRef = useRef(displayCandles);
  displayCandlesRef.current = displayCandles;

  const dimensionsRef = useRef(dimensions);
  dimensionsRef.current = dimensions;

  // Touch gesture state (multi-touch pinch & single-finger drag)
  const touchStateRef = useRef<{
    mode: 'none' | 'pinch' | 'drag';
    initialPinchDist: number;
    initialVisibleCount: number;
    lastDragX: number;
    dragDeltaAccum: number;
    lastTapTime: number;
    hasMoved: boolean;
  }>({
    mode: 'none',
    initialPinchDist: 0,
    initialVisibleCount: 40,
    lastDragX: 0,
    dragDeltaAccum: 0,
    lastTapTime: 0,
    hasMoved: false,
  });

  // Mouse drag state for desktop panning
  const mouseDragRef = useRef<{
    isDragging: boolean;
    startX: number;
    accumDelta: number;
  }>({
    isDragging: false,
    startX: 0,
    accumDelta: 0,
  });

  // Native non-passive touch listeners on canvas to guarantee browser page zoom is completely disabled
  // and 100% of pinch-to-zoom is directed to the candlestick chart
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const getTouchDist = (t1: Touch, t2: Touch) => {
      return Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
    };

    const onNativeTouchStart = (e: TouchEvent) => {
      if (e.touches.length >= 1) {
        e.preventDefault(); // Prevents browser viewport zoom & pull-to-refresh
      }

      if (e.touches.length === 2) {
        // Multi-touch Pinch to Zoom Start
        const dist = getTouchDist(e.touches[0], e.touches[1]);
        touchStateRef.current = {
          mode: 'pinch',
          initialPinchDist: dist,
          initialVisibleCount: visibleCountRef.current,
          lastDragX: 0,
          dragDeltaAccum: 0,
          lastTapTime: 0,
          hasMoved: false,
        };
      } else if (e.touches.length === 1) {
        const now = Date.now();
        const timeSinceLast = now - touchStateRef.current.lastTapTime;
        // Double-tap to reset zoom
        if (timeSinceLast < 320 && !touchStateRef.current.hasMoved) {
          handleResetZoom();
          touchStateRef.current.lastTapTime = 0;
          return;
        }

        touchStateRef.current = {
          mode: 'drag',
          initialPinchDist: 0,
          initialVisibleCount: visibleCountRef.current,
          lastDragX: e.touches[0].clientX,
          dragDeltaAccum: 0,
          lastTapTime: now,
          hasMoved: false,
        };
      }
    };

    const onNativeTouchMove = (e: TouchEvent) => {
      e.preventDefault();

      if (e.touches.length === 2 && touchStateRef.current.mode === 'pinch') {
        const dist = getTouchDist(e.touches[0], e.touches[1]);
        if (touchStateRef.current.initialPinchDist > 8) {
          const ratio = dist / touchStateRef.current.initialPinchDist;
          // Spreading fingers apart (ratio > 1) -> Zoom In (fewer candles, larger width)
          // Pinching fingers closer (ratio < 1) -> Zoom Out (more candles, smaller width)
          const target = Math.round(touchStateRef.current.initialVisibleCount / ratio);
          const clamped = Math.max(12, Math.min(130, target));
          if (clamped !== visibleCountRef.current) {
            setVisibleCount(clamped);
            showZoomFeedback(`${clamped} Candles (${(64 / clamped).toFixed(1)}x)`);
          }
        }
      } else if (e.touches.length === 1 && touchStateRef.current.mode === 'drag') {
        const currentX = e.touches[0].clientX;
        const deltaX = currentX - touchStateRef.current.lastDragX;
        touchStateRef.current.lastDragX = currentX;

        if (Math.abs(deltaX) > 1.5) {
          touchStateRef.current.hasMoved = true;
        }

        touchStateRef.current.dragDeltaAccum += deltaX;

        const dims = dimensionsRef.current;
        const liveW = containerRef.current?.clientWidth || dims.width;
        const liveH = containerRef.current?.clientHeight || dims.height;
        const count = visibleCountRef.current;
        const { candleWidth } = getChartLayout(liveW, liveH, count, false);

        if (Math.abs(touchStateRef.current.dragDeltaAccum) >= candleWidth) {
          const shift = Math.trunc(touchStateRef.current.dragDeltaAccum / candleWidth);
          touchStateRef.current.dragDeltaAccum -= shift * candleWidth;
          const maxOffset = Math.max(0, displayCandlesRef.current.length - count);
          setScrollOffset((prev) => Math.max(0, Math.min(maxOffset, prev + shift)));
        }
      }
    };

    const onNativeTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 0) {
        touchStateRef.current.mode = 'none';
      } else if (e.touches.length === 1) {
        touchStateRef.current.mode = 'drag';
        touchStateRef.current.lastDragX = e.touches[0].clientX;
        touchStateRef.current.dragDeltaAccum = 0;
      }
    };

    canvas.addEventListener('touchstart', onNativeTouchStart, { passive: false });
    canvas.addEventListener('touchmove', onNativeTouchMove, { passive: false });
    canvas.addEventListener('touchend', onNativeTouchEnd, { passive: false });
    canvas.addEventListener('touchcancel', onNativeTouchEnd, { passive: false });

    return () => {
      canvas.removeEventListener('touchstart', onNativeTouchStart);
      canvas.removeEventListener('touchmove', onNativeTouchMove);
      canvas.removeEventListener('touchend', onNativeTouchEnd);
      canvas.removeEventListener('touchcancel', onNativeTouchEnd);
    };
  }, [handleResetZoom, showZoomFeedback]);

  // Desktop Mouse Wheel Zoom
  const handleWheel = useCallback((e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const zoomDelta = e.deltaY > 0 ? 4 : -4;
    setVisibleCount((prev) => {
      const next = Math.max(12, Math.min(130, prev + zoomDelta));
      showZoomFeedback(`${next} Candles (${(64 / next).toFixed(1)}x)`);
      return next;
    });
  }, [showZoomFeedback]);

  // Desktop Mouse Drag to Pan
  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button === 0) {
      mouseDragRef.current = {
        isDragging: true,
        startX: e.clientX,
        accumDelta: 0,
      };
    }
  }, []);

  const handleMouseUp = useCallback(() => {
    mouseDragRef.current.isDragging = false;
  }, []);

  // Chart Rendering Procedure
  const drawChart = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || displayCandles.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Always sync with live container dimensions so mobile/desktop resizes never clip the right edge
    const container = containerRef.current;
    const liveW = container ? Math.floor(container.clientWidth) : 0;
    const liveH = container ? Math.floor(container.clientHeight) : 0;
    const width = liveW > 0 ? liveW : dimensions.width;
    const height = liveH > 0 ? liveH : dimensions.height;
    if (width <= 0 || height <= 0) return;

    // Handle high DPI with exact integer backing store (prevents fractional-DPR jitter & clipping)
    const dpr = window.devicePixelRatio || 1;
    const targetCanvasW = Math.max(1, Math.round(width * dpr));
    const targetCanvasH = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== targetCanvasW || canvas.height !== targetCanvasH) {
      canvas.width = targetCanvasW;
      canvas.height = targetCanvasH;
    }
    ctx.setTransform(targetCanvasW / width, 0, 0, targetCanvasH / height, 0, 0);

    // Unified responsive layout configuration
    const isRsiActive = indicators.rsi.enabled;
    const {
      isMobile,
      rsiHeight,
      timeAxisHeight,
      mainHeight,
      rightPadding,
      plotWidth,
      rightAnchorX,
      candleWidth,
      bodyWidth,
    } = getChartLayout(width, height, visibleCount, isRsiActive);

    // Quotex Deep Dark Background
    ctx.fillStyle = '#10141e';
    ctx.fillRect(0, 0, width, height);

    // Visible window of candles (supporting historical scrolling & finger panning)
    const isLive = scrollOffset === 0;
    const maxScroll = Math.max(0, displayCandles.length - visibleCount);
    const safeScrollOffset = Math.min(scrollOffset, maxScroll);
    const endIndex = displayCandles.length - safeScrollOffset;
    const count = Math.min(endIndex, visibleCount);
    const startIndex = Math.max(0, endIndex - count);
    const visibleCandles = displayCandles.slice(startIndex, endIndex);

    if (visibleCandles.length === 0) return;

    const anim = animRef.current;
    const latestVisible = visibleCandles[visibleCandles.length - 1];
    const latestClose = isLive && anim.isReady ? anim.currentClose : latestVisible.close;

    // Determine min/max price for natural dynamic auto-scaling
    let minPrice = Infinity;
    let maxPrice = -Infinity;

    visibleCandles.forEach((c, idx) => {
      const isLatest = isLive && idx === visibleCandles.length - 1;
      const lowVal = isLatest && anim.isReady ? Math.min(anim.currentLow, c.open, anim.currentClose) : c.low;
      const highVal = isLatest && anim.isReady ? Math.max(anim.currentHigh, c.open, anim.currentClose) : c.high;
      if (lowVal < minPrice) minPrice = lowVal;
      if (highVal > maxPrice) maxPrice = highVal;
    });

    // Indicators in visible range
    if (bbValues) {
      for (let i = startIndex; i < displayCandles.length; i++) {
        const u = bbValues.upper[i];
        const l = bbValues.lower[i];
        if (u !== null && u > maxPrice) maxPrice = u;
        if (l !== null && l < minPrice) minPrice = l;
      }
    }

    // Include active trade entry prices
    const assetTrades = activeTrades.filter((t) => t.assetId === asset.id);
    assetTrades.forEach((t) => {
      if (t.entryPrice > maxPrice) maxPrice = t.entryPrice;
      if (t.entryPrice < minPrice) minPrice = t.entryPrice;
    });

    const padding = (maxPrice - minPrice) * 0.14 || asset.volatility * 2.5;
    const targetMinPrice = minPrice - padding;
    const targetMaxPrice = maxPrice + padding;

    // Smoothly damp Y-axis scaling so candles glide effortlessly without abrupt vertical jumps
    if (!anim.viewScaleReady || !Number.isFinite(anim.viewMinPrice) || !Number.isFinite(anim.viewMaxPrice)) {
      anim.viewMinPrice = targetMinPrice;
      anim.viewMaxPrice = targetMaxPrice;
      anim.viewScaleReady = true;
    } else {
      anim.viewMinPrice += (targetMinPrice - anim.viewMinPrice) * 0.18;
      anim.viewMaxPrice += (targetMaxPrice - anim.viewMaxPrice) * 0.18;
    }

    minPrice = anim.viewMinPrice;
    maxPrice = anim.viewMaxPrice;
    const priceRange = maxPrice - minPrice || 1;

    // Coordinates mapping
    const getY = (price: number) => {
      return mainHeight - ((price - minPrice) / priceRange) * mainHeight;
    };

    // STABLE RIGHT-ANCHORED COORDINATE SYSTEM with guaranteed right-side empty buffer
    const lastVisibleIdx = visibleCandles.length - 1;
    const getX = (index: number) => {
      return Math.round(rightAnchorX - (lastVisibleIdx - index) * candleWidth);
    };

    // Draw Quotex Horizontal Price Grid Lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#64748b';
    ctx.font = '10px monospace';
    ctx.textAlign = 'left';

    const gridStepCount = 7;
    for (let i = 0; i <= gridStepCount; i++) {
      const p = minPrice + (priceRange / gridStepCount) * i;
      const y = Math.floor(getY(p)) + 0.5;

      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width - rightPadding, y);
      ctx.stroke();

      // Quotex price scale label
      ctx.fillStyle = '#718096';
      ctx.fillText(p.toFixed(asset.decimals), width - rightPadding + 8, y + 3.5);
    }

    // Dedicated bottom time axis strip
    ctx.fillStyle = '#0c1018';
    ctx.fillRect(0, mainHeight, width, timeAxisHeight);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, mainHeight);
    ctx.lineTo(width, mainHeight);
    ctx.stroke();

    // Cleanly spaced vertical time grid lines and accurate timestamps (Requirement 7, 8, 9)
    const candleCount = visibleCandles.length;
    const targetMarkers = isMobile ? 4 : 6;
    const timeStep = Math.max(1, Math.round(candleCount / targetMarkers));

    for (let i = 0; i < candleCount; i += timeStep) {
      const c = visibleCandles[i];
      const x = getX(i);

      // Vertical dashed grid line through the main chart
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, mainHeight);
      ctx.stroke();
      ctx.restore();

      // Tick mark on time axis
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.beginPath();
      ctx.moveTo(x, mainHeight);
      ctx.lineTo(x, mainHeight + 4);
      ctx.stroke();

      // Formatted accurate time label (HH:mm:ss for <60s, HH:mm for >=60s)
      const timeLabel = formatChartTimeLabel(c.time, timeframe);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(timeLabel, x, mainHeight + 16);
    }

    // Clip plot area strictly inside [0, plotWidth] x [0, mainHeight] so candles & overlays never bleed into axes
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, plotWidth, mainHeight);
    ctx.clip();

    // Draw Bollinger Bands if enabled
    if (bbValues) {
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.beginPath();
      let startedUpper = false;
      for (let i = 0; i < visibleCandles.length; i++) {
        const fullIdx = startIndex + i;
        const val = bbValues.upper[fullIdx];
        if (val !== null) {
          const x = getX(i);
          const y = getY(val);
          if (!startedUpper) {
            ctx.moveTo(x, y);
            startedUpper = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
      }
      ctx.stroke();

      ctx.beginPath();
      let startedLower = false;
      for (let i = 0; i < visibleCandles.length; i++) {
        const fullIdx = startIndex + i;
        const val = bbValues.lower[fullIdx];
        if (val !== null) {
          const x = getX(i);
          const y = getY(val);
          if (!startedLower) {
            ctx.moveTo(x, y);
            startedLower = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
      }
      ctx.stroke();
    }

    // Draw SMA if enabled
    if (smaValues.length > 0) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = indicators.sma.color || '#eab308';
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < visibleCandles.length; i++) {
        const fullIdx = startIndex + i;
        const val = smaValues[fullIdx];
        if (val !== null) {
          const x = getX(i);
          const y = getY(val);
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
      }
      ctx.stroke();
    }

    // Quotex Live Price Horizontal Dashed Line + Right-Side Vertical Dashed Line (near price scale)
    const priceSideLineX = Math.floor(plotWidth - (isMobile ? 5 : 8)) + 0.5;
    const latestCandleForGuides = visibleCandles[visibleCandles.length - 1];
    if (latestCandleForGuides) {
      const guideY = getY(latestClose);

      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 1.2;

      // Vertical white dashed line positioned on the right side near the price scale (clear of the candles)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.moveTo(priceSideLineX, 0);
      ctx.lineTo(priceSideLineX, mainHeight);
      ctx.stroke();

      // Smooth horizontal white dashed live-price line across chart glued to the live candle close
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.beginPath();
      ctx.moveTo(0, guideY);
      ctx.lineTo(plotWidth, guideY);
      ctx.stroke();
      ctx.restore();
    }

    // Draw Candles or Line / Bars with SMOOTH INTERPOLATION on the current candle
    if (chartType === 'area') {
      ctx.beginPath();
      visibleCandles.forEach((c, i) => {
        const isLatest = isLive && i === visibleCandles.length - 1;
        const x = getX(i);
        const y = getY(isLatest ? latestClose : c.close);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });

      const lastX = getX(visibleCandles.length - 1);
      const firstX = getX(0);
      const gradient = ctx.createLinearGradient(0, 0, 0, mainHeight);
      gradient.addColorStop(0, 'rgba(0, 230, 118, 0.38)');
      gradient.addColorStop(1, 'rgba(0, 230, 118, 0.01)');

      ctx.lineTo(lastX, mainHeight);
      ctx.lineTo(firstX, mainHeight);
      ctx.closePath();
      ctx.fillStyle = gradient;
      ctx.fill();

      // Stroke line
      ctx.beginPath();
      visibleCandles.forEach((c, i) => {
        const isLatest = isLive && i === visibleCandles.length - 1;
        const x = getX(i);
        const y = getY(isLatest ? latestClose : c.close);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = '#00e676';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    } else if (chartType === 'bars') {
      const barTick = Math.max(2, candleWidth * 0.35);

      visibleCandles.forEach((c, i) => {
        const isLatest = isLive && i === visibleCandles.length - 1;
        const cClose = isLatest ? latestClose : c.close;
        const cHigh = isLatest && anim.isReady ? Math.max(anim.currentHigh, cClose, c.open) : c.high;
        const cLow = isLatest && anim.isReady ? Math.min(anim.currentLow, cClose, c.open) : c.low;

        const x = Math.floor(getX(i)) + 0.5;
        const openY = Math.floor(getY(c.open)) + 0.5;
        const closeY = Math.floor(getY(cClose)) + 0.5;
        const highY = Math.floor(getY(cHigh)) + 0.5;
        const lowY = Math.floor(getY(cLow)) + 0.5;
        const isBullish = cClose >= c.open;

        const color = isBullish ? '#00e676' : '#ff3b30';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;

        // Vertical spine
        ctx.beginPath();
        ctx.moveTo(x, highY);
        ctx.lineTo(x, lowY);
        ctx.stroke();

        // Left open tick
        ctx.beginPath();
        ctx.moveTo(x - barTick, openY);
        ctx.lineTo(x, openY);
        ctx.stroke();

        // Right close tick
        ctx.beginPath();
        ctx.moveTo(x, closeY);
        ctx.lineTo(x + barTick, closeY);
        ctx.stroke();
      });
    } else {
      // JAPANESE CANDLESTICKS / HEIKIN ASHI (Crisp, mathematically centered wicks & smooth sub-pixel bodies)
      const bw = Math.max(3, Math.round(bodyWidth));
      const wickLineWidth = isMobile ? 1.25 : 1.45;
      const cornerRadius = bw >= 8 ? 1.5 : bw >= 5 ? 1 : 0;

      ctx.save();
      ctx.lineCap = 'round';

      visibleCandles.forEach((c, i) => {
        const isLatest = isLive && i === visibleCandles.length - 1;
        const cClose = isLatest ? latestClose : c.close;
        const cHigh = isLatest && anim.isReady ? Math.max(anim.currentHigh, cClose, c.open) : c.high;
        const cLow = isLatest && anim.isReady ? Math.min(anim.currentLow, cClose, c.open) : c.low;

        const x = getX(i);
        const bodyLeft = Math.round(x - bw / 2);
        const wickX = bodyLeft + bw / 2;

        const openY = getY(c.open);
        const closeY = getY(cClose);
        const highY = getY(cHigh);
        const lowY = getY(cLow);
        const isBullish = cClose >= c.open;

        const bodyFill = isBullish ? '#0faf59' : '#ea3943';
        const wickColor = isBullish ? '#16c768' : '#f2555d';

        const topY = Math.min(openY, closeY);
        const rawHeight = Math.abs(closeY - openY);
        const bHeight = Math.max(1.5, rawHeight);
        const bottomY = topY + bHeight;

        // 1. Draw dead-center upper & lower wicks (never bleeding through body)
        ctx.strokeStyle = wickColor;
        ctx.lineWidth = wickLineWidth;
        if (highY < topY) {
          ctx.beginPath();
          ctx.moveTo(wickX, highY);
          ctx.lineTo(wickX, topY);
          ctx.stroke();
        }
        if (lowY > bottomY) {
          ctx.beginPath();
          ctx.moveTo(wickX, bottomY);
          ctx.lineTo(wickX, lowY);
          ctx.stroke();
        }

        // 2. Draw smooth sub-pixel candle body with crisp micro-rounded corners
        ctx.fillStyle = bodyFill;
        const r = Math.min(cornerRadius, bw / 2, bHeight / 2);
        if (r > 0.2 && bHeight >= 3.5) {
          ctx.beginPath();
          ctx.moveTo(bodyLeft + r, topY);
          ctx.lineTo(bodyLeft + bw - r, topY);
          ctx.quadraticCurveTo(bodyLeft + bw, topY, bodyLeft + bw, topY + r);
          ctx.lineTo(bodyLeft + bw, bottomY - r);
          ctx.quadraticCurveTo(bodyLeft + bw, bottomY, bodyLeft + bw - r, bottomY);
          ctx.lineTo(bodyLeft + r, bottomY);
          ctx.quadraticCurveTo(bodyLeft, bottomY, bodyLeft, bottomY - r);
          ctx.lineTo(bodyLeft, topY + r);
          ctx.quadraticCurveTo(bodyLeft, topY, bodyLeft + r, topY);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(bodyLeft, topY, bw, bHeight);
        }
      });

      ctx.restore();
    }

    // End plot area clip before drawing right price scale badges
    ctx.restore();

    // Quotex Live Countdown Pill on Dashed Line + Blue Rounded Price Pill on Right Axis
    const latestCandle = visibleCandles[visibleCandles.length - 1];
    if (latestCandle) {
      const currentX = getX(visibleCandles.length - 1);
      const currentY = getY(latestClose);

      const drawRoundedRect = (x: number, y: number, w: number, h: number, r: number) => {
        const radius = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.lineTo(x + w - radius, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
        ctx.lineTo(x + w, y + h - radius);
        ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
        ctx.lineTo(x + radius, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
        ctx.lineTo(x, y + radius);
        ctx.quadraticCurveTo(x, y, x + radius, y);
        ctx.closePath();
      };

      // 1. Inline dark slate countdown pill centered in the small future space between live candle and right guide line
      const cdW = isMobile ? 42 : 48;
      const cdH = isMobile ? 21 : 23;
      const gapStart = currentX + Math.ceil(bodyWidth / 2) + 4;
      const gapEnd = priceSideLineX - 4;
      const cdX = Math.max(
        gapStart,
        Math.min(gapEnd - cdW, gapStart + (gapEnd - gapStart - cdW) / 2)
      );
      const cdY = Math.max(2, Math.min(mainHeight - cdH - 2, currentY - cdH / 2));

      ctx.save();
      drawRoundedRect(cdX, cdY, cdW, cdH, 5);
      ctx.fillStyle = '#33394a';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#e6ebf5';
      ctx.font = `600 ${isMobile ? 10.5 : 11.5}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(countdownFormatted, cdX + cdW / 2, cdY + cdH / 2 + 0.5);
      ctx.restore();

      // 2. Right Axis Blue Capsule Current Price Pill
      const pricePillX = width - rightPadding + 3;
      const pricePillW = rightPadding - 6;
      const pricePillH = isMobile ? 22 : 24;
      const pricePillY = Math.max(2, Math.min(mainHeight - pricePillH - 2, currentY - pricePillH / 2));

      ctx.save();
      drawRoundedRect(pricePillX, pricePillY, pricePillW, pricePillH, pricePillH / 2);
      ctx.fillStyle = '#2492ff';
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = `600 ${isMobile ? 10.5 : 11.5}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        latestClose.toFixed(asset.decimals),
        pricePillX + pricePillW / 2,
        pricePillY + pricePillH / 2 + 0.5
      );
      ctx.restore();
    }

    // Active Trades Overlay on Chart (Shows live countdown seconds remaining)
    assetTrades.forEach((trade) => {
      const tradeY = getY(trade.entryPrice);
      const isUp = trade.direction === 'UP';
      const isWinning = isUp ? latestClose >= trade.entryPrice : latestClose <= trade.entryPrice;
      const tradeColor = isWinning ? '#00e676' : '#ff3b30';
      const tradeSecLeft = Math.max(0, Math.ceil((trade.expireTime - Date.now()) / 1000));

      ctx.save();
      ctx.setLineDash([4, 2]);
      ctx.strokeStyle = tradeColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, tradeY);
      ctx.lineTo(width - rightPadding, tradeY);
      ctx.stroke();
      ctx.restore();

      // Quotex Trade Direction Badge with live seconds countdown
      ctx.fillStyle = tradeColor;
      ctx.fillRect(8, tradeY - 11, 132, 22);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${isUp ? '▲ CALL' : '▼ PUT'} $${trade.amount} (${tradeSecLeft}s left)`, 12, tradeY + 4);
    });

    // Draw RSI Panel if active
    if (isRsiActive && rsiValues.length > 0) {
      const rsiTop = height - rsiHeight - 20;

      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, rsiTop);
      ctx.lineTo(width, rsiTop);
      ctx.stroke();

      ctx.fillStyle = '#0b0f16';
      ctx.fillRect(0, rsiTop, width - rightPadding, rsiHeight);

      const getRsiY = (val: number) => {
        return rsiTop + rsiHeight - (val / 100) * rsiHeight;
      };

      ctx.setLineDash([2, 4]);
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.5)';
      ctx.beginPath();
      ctx.moveTo(0, getRsiY(70));
      ctx.lineTo(width - rightPadding, getRsiY(70));
      ctx.stroke();

      ctx.strokeStyle = 'rgba(16, 185, 129, 0.5)';
      ctx.beginPath();
      ctx.moveTo(0, getRsiY(30));
      ctx.lineTo(width - rightPadding, getRsiY(30));
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '9px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('RSI (14)', 8, rsiTop + 13);
      ctx.fillText('70', width - rightPadding + 6, getRsiY(70) + 3);
      ctx.fillText('30', width - rightPadding + 6, getRsiY(30) + 3);

      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      let startedRsi = false;
      for (let i = 0; i < visibleCandles.length; i++) {
        const fullIdx = startIndex + i;
        const val = rsiValues[fullIdx];
        if (val !== null) {
          const x = getX(i);
          const y = getRsiY(val);
          if (!startedRsi) {
            ctx.moveTo(x, y);
            startedRsi = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
      }
      ctx.stroke();

      const lastRsi = rsiValues[rsiValues.length - 1];
      if (lastRsi !== null && lastRsi !== undefined) {
        ctx.fillStyle = '#c084fc';
        ctx.font = 'bold 10px monospace';
        ctx.fillText(lastRsi.toFixed(1), width - rightPadding + 6, getRsiY(lastRsi) + 3);
      }
    }
  }, [
    displayCandles,
    dimensions,
    chartType,
    indicators,
    smaValues,
    bbValues,
    rsiValues,
    activeTrades,
    asset,
    visibleCount,
    scrollOffset,
    secondsRemaining,
  ]);

  // Keep latest drawChart in a ref so the 60/120fps RAF loop runs continuously without tearing down on ticks
  const drawChartRef = useRef(drawChart);
  drawChartRef.current = drawChart;

  // Continuous delta-time RequestAnimationFrame loop for buttery-smooth candle gliding on 60Hz/90Hz/120Hz displays
  useEffect(() => {
    let animId: number;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const anim = animRef.current;
      if (anim.isReady) {
        // Frame-rate-independent exponential smoothing (~12/s decay for silky Quotex tick glide)
        const alpha = 1 - Math.exp(-dt * 12);
        anim.currentClose += (anim.targetClose - anim.currentClose) * alpha;
        anim.currentHigh += (anim.targetHigh - anim.currentHigh) * alpha;
        anim.currentLow += (anim.targetLow - anim.currentLow) * alpha;
      }

      drawChartRef.current();
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, []);

  // Handle canvas mouse move (supports dragging historical candles & crosshair inspection)
  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const liveW = Math.floor(rect.width) || dimensions.width;
    const liveH = Math.floor(rect.height) || dimensions.height;
    const { rightAnchorX, candleWidth } = getChartLayout(
      liveW,
      liveH,
      visibleCount,
      indicators.rsi.enabled
    );

    // Handle mouse drag panning on desktop
    if (mouseDragRef.current.isDragging) {
      const deltaX = e.clientX - mouseDragRef.current.startX;
      mouseDragRef.current.startX = e.clientX;
      mouseDragRef.current.accumDelta += deltaX;

      if (Math.abs(mouseDragRef.current.accumDelta) >= candleWidth) {
        const shift = Math.trunc(mouseDragRef.current.accumDelta / candleWidth);
        mouseDragRef.current.accumDelta -= shift * candleWidth;
        const maxOffset = Math.max(0, displayCandles.length - visibleCount);
        setScrollOffset((prev) => Math.max(0, Math.min(maxOffset, prev + shift)));
      }
      return;
    }

    const maxScroll = Math.max(0, displayCandles.length - visibleCount);
    const safeScrollOffset = Math.min(scrollOffset, maxScroll);
    const endIndex = displayCandles.length - safeScrollOffset;
    const count = Math.min(endIndex, visibleCount);
    const startIndex = Math.max(0, endIndex - count);
    const visibleCandles = displayCandles.slice(startIndex, endIndex);
    const lastVisibleIdx = visibleCandles.length - 1;

    const idxFromRight = Math.round((rightAnchorX - x) / candleWidth);
    const candleIdx = lastVisibleIdx - idxFromRight;

    if (candleIdx >= 0 && candleIdx < visibleCandles.length) {
      setHoverInfo({
        candle: visibleCandles[candleIdx],
        x,
        y,
      });
    } else {
      setHoverInfo(null);
    }
  };

  const currentCandle = displayCandles[displayCandles.length - 1];
  const isUpNow = currentCandle ? currentCandle.close >= currentCandle.open : true;
  const changePercent = currentCandle
    ? (((currentCandle.close - currentCandle.open) / currentCandle.open) * 100).toFixed(3)
    : '0.000';

  return (
    <div ref={containerRef} className="relative w-full h-full flex flex-col select-none overflow-hidden bg-[#10141e]">
      {/* Top HUD: Desktop-only Asset Selector (Mobile uses the bottom Market selector) */}
      <div className="hidden md:flex absolute top-2.5 left-3 sm:left-4 z-20 items-center gap-2 pointer-events-none">
        <div className="flex items-center gap-1.5 sm:gap-2 bg-[#161a25]/95 backdrop-blur-md p-1 sm:p-1.5 rounded-xl border border-slate-700/80 shadow-lg pointer-events-auto">
          {/* Quotex Market Pair Selector Button (Down on the chart side) */}
          <button
            type="button"
            onClick={() => {
              setIsMarketPickerOpen((prev) => !prev);
              setIsTimeframeOpen(false);
              setIsChartTypeOpen(false);
            }}
            className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 rounded-lg bg-slate-850 hover:bg-slate-800 border border-slate-700/80 hover:border-emerald-500/60 transition cursor-pointer active:scale-95 group"
            title="Click to change market pair"
          >
            <span className="font-black text-xs sm:text-sm tracking-wide text-white group-hover:text-emerald-400 transition-colors">
              {asset.symbol}
            </span>
            <span className="text-[9px] sm:text-[10px] px-1 py-0.2 rounded bg-slate-800 text-slate-400 font-mono font-bold">
              OTC
            </span>
            <span className="text-emerald-400 font-mono font-black bg-emerald-950/70 border border-emerald-500/40 px-1.5 py-0.2 rounded text-[10px] sm:text-[11px]">
              +{asset.payout}%
            </span>
            <ChevronDown size={13} className="text-slate-400 group-hover:text-emerald-400 transition-colors" />
          </button>

          {currentCandle && (
            <div className="hidden sm:flex items-center gap-2 font-mono text-[11px] text-slate-300 border-l border-slate-700 pl-2">
              <span>O: <b className="text-white">{currentCandle.open}</b></span>
              <span>H: <b className="text-emerald-400">{currentCandle.high}</b></span>
              <span>L: <b className="text-rose-400">{currentCandle.low}</b></span>
              <span>C: <b className={isUpNow ? 'text-emerald-400' : 'text-rose-400'}>{currentCandle.close}</b></span>
              <span className={`font-bold ${isUpNow ? 'text-emerald-400' : 'text-rose-400'}`}>
                {isUpNow ? `+${changePercent}%` : `${changePercent}%`}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* CONSOLIDATED QUOTEX TOOLS DOCK (COLLAPSIBLE / EXPANDABLE) */}
      <div ref={toolsRef} className="absolute top-2.5 md:top-16 left-2 sm:left-3 z-30">
        {!isToolsOpen ? (
          <button
            type="button"
            onClick={() => setIsToolsOpen(true)}
            className="relative w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center bg-[#121622]/90 hover:bg-[#181d2c] backdrop-blur-md rounded-lg border border-slate-700/80 hover:border-emerald-500/60 shadow-lg text-slate-300 hover:text-white transition active:scale-95 cursor-pointer"
            title="Chart Tools (Timeframe, Candles, Indicators, Zoom)"
            aria-label="Chart Tools"
          >
            <MoreVertical size={15} />
            {activeIndicatorsCount > 0 && (
              <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 text-slate-950 font-black text-[8px] flex items-center justify-center leading-none">
                {activeIndicatorsCount}
              </span>
            )}
          </button>
        ) : (
          <div className="flex flex-col items-center gap-1.5 bg-[#121622]/95 backdrop-blur-md p-1.5 rounded-2xl border border-slate-700/90 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            {/* Close / Collapse Header */}
            <button
              type="button"
              onClick={() => {
                setIsToolsOpen(false);
                setIsTimeframeOpen(false);
                setIsChartTypeOpen(false);
              }}
              className="w-full flex items-center justify-between gap-1 px-1.5 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-750 text-slate-300 hover:text-white border border-slate-750 transition active:scale-95 cursor-pointer text-[9px] font-bold"
              title="Close Tools Panel"
            >
              <span className="text-[8px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Wrench size={10} className="text-blue-400" /> Tools
              </span>
              <ChevronLeft size={12} className="text-slate-400 hover:text-white" />
            </button>

            {/* 1. Side Candle Time / Timeframe Selector Button */}
            <button
              type="button"
              onClick={() => {
                setIsTimeframeOpen((prev) => !prev);
                setIsChartTypeOpen(false);
              }}
              className={`px-2 py-1.5 rounded-xl flex flex-col items-center justify-center transition cursor-pointer group active:scale-95 border min-w-[50px] sm:min-w-[56px] ${
                isTimeframeOpen
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-black shadow-lg shadow-emerald-500/25'
                  : 'bg-slate-850 hover:bg-slate-800 text-slate-300 hover:text-white border-slate-750 hover:border-emerald-500/50'
              }`}
              title="Change Candle Timeframe (5s, 10s, 15s, 30s, 1m, 2m, 5m, 15m, 30m, 1h, 4h, 1d)"
            >
              <div className="flex items-center gap-1">
                <Clock size={12} className={isTimeframeOpen ? 'text-slate-950' : 'text-emerald-400 group-hover:scale-110 transition-transform'} />
                <span className={`text-[11px] font-mono font-black ${isTimeframeOpen ? 'text-slate-950' : 'text-emerald-400'}`}>
                  {formatTimeframe(timeframe)}
                </span>
              </div>
              <span className={`text-[10px] font-mono font-bold leading-none mt-0.5 ${isTimeframeOpen ? 'text-slate-900' : 'text-amber-300'}`}>
                {countdownFormatted}
              </span>
              <span className={`text-[8px] font-bold tracking-tight uppercase ${isTimeframeOpen ? 'text-slate-900' : 'text-slate-400'}`}>
                Timeframe
              </span>
            </button>

            {/* 2. Side Chart Type Selector Button */}
            <button
              type="button"
              onClick={() => {
                setIsChartTypeOpen((prev) => !prev);
                setIsTimeframeOpen(false);
              }}
              className={`w-10 h-10 rounded-xl flex flex-col items-center justify-center transition cursor-pointer group active:scale-95 ${
                isChartTypeOpen
                  ? 'bg-blue-500 text-slate-950 font-black shadow-lg shadow-blue-500/20'
                  : 'bg-slate-850 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-750'
              }`}
              title="Chart Type (Candlesticks, Heikin-Ashi, Bars, Area)"
            >
              {chartType === 'candles' && <CandlestickChart size={14} className={isChartTypeOpen ? 'text-slate-950' : 'text-blue-400'} />}
              {chartType === 'heikin_ashi' && <BarChart3 size={14} className={isChartTypeOpen ? 'text-slate-950' : 'text-blue-400'} />}
              {chartType === 'bars' && <GitCommitHorizontal size={14} className={isChartTypeOpen ? 'text-slate-950' : 'text-blue-400'} />}
              {chartType === 'area' && <TrendingUp size={14} className={isChartTypeOpen ? 'text-slate-950' : 'text-blue-400'} />}
              <span className={`text-[8px] sm:text-[9px] font-bold leading-none mt-0.5 capitalize ${isChartTypeOpen ? 'text-slate-950' : 'text-slate-400'}`}>
                {chartType === 'heikin_ashi' ? 'H-A' : chartType}
              </span>
            </button>

            {/* 3. Side Technical Indicators Settings Button */}
            <button
              type="button"
              onClick={() => {
                setIsTimeframeOpen(false);
                setIsChartTypeOpen(false);
                onOpenIndicators();
              }}
              className="w-10 h-10 rounded-xl flex flex-col items-center justify-center bg-slate-850 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-750 transition cursor-pointer group active:scale-95 relative"
              title="Technical Indicators (Bollinger Bands, SMA, RSI)"
            >
              <SlidersHorizontal size={13} className="text-amber-400 group-hover:rotate-45 transition-transform" />
              <span className="text-[8px] sm:text-[9px] font-bold leading-none mt-0.5 text-slate-400">Ind</span>
              {activeIndicatorsCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 text-slate-950 font-black text-[9px] flex items-center justify-center border border-[#121622]">
                  {activeIndicatorsCount}
                </span>
              )}
            </button>

            {/* 4. Side Leaderboard Button (Quotex Top Traders) */}
            {onOpenLeaderboard && (
              <button
                type="button"
                onClick={() => {
                  setIsTimeframeOpen(false);
                  setIsChartTypeOpen(false);
                  onOpenLeaderboard();
                }}
                className="w-10 h-10 rounded-xl flex flex-col items-center justify-center bg-amber-500/10 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 hover:border-amber-400 transition cursor-pointer group active:scale-95 shadow-lg"
                title="Top Traders Leaderboard"
              >
                <Trophy size={13} className="text-amber-400 group-hover:scale-110 transition-transform" />
                <span className="text-[7px] sm:text-[8px] font-black uppercase text-amber-300 mt-0.5">Top</span>
              </button>
            )}

            <div className="w-5 sm:w-6 h-px bg-slate-800 my-0.5" />

            {/* 5. Zoom Controls (accessible on mobile & desktop - Touch and Click) */}
            <button
              type="button"
              onClick={handleZoomIn}
              title="Zoom In (+)"
              className="flex w-7 h-7 sm:w-8 sm:h-8 rounded-lg items-center justify-center text-slate-300 hover:text-white hover:bg-slate-800 active:bg-slate-700 active:scale-90 transition cursor-pointer"
            >
              <ZoomIn size={13} className="sm:w-3.5 sm:h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleZoomOut}
              title="Zoom Out (-)"
              className="flex w-7 h-7 sm:w-8 sm:h-8 rounded-lg items-center justify-center text-slate-300 hover:text-white hover:bg-slate-800 active:bg-slate-700 active:scale-90 transition cursor-pointer"
            >
              <ZoomOut size={13} className="sm:w-3.5 sm:h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetZoom}
              title="Fit / Reset Zoom"
              className="flex w-7 h-7 sm:w-8 sm:h-8 rounded-lg items-center justify-center text-slate-300 hover:text-white hover:bg-slate-800 active:bg-slate-700 active:scale-90 transition cursor-pointer"
            >
              <Maximize2 size={12} className="sm:w-3 sm:h-3" />
            </button>
          </div>
        )}
      </div>

      {/* Floating Timeframe Popover (Completely decoupled from toolbar to prevent clipping and button overlap) */}
      {isTimeframeOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-start justify-center sm:justify-start pointer-events-auto p-3 sm:pl-20 sm:pt-14">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            onClick={() => setIsTimeframeOpen(false)}
          />
          <div className="relative w-full max-w-[360px] bg-[#141824] border border-slate-700/90 rounded-2xl shadow-2xl p-4 space-y-3.5 z-10 animate-in fade-in zoom-in-95 duration-150">
            {/* Popover Header */}
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Clock size={16} className="text-emerald-400" />
                <span className="text-sm font-black text-white">Candle Timeframe</span>
              </div>
              <button
                type="button"
                onClick={() => setIsTimeframeOpen(false)}
                className="w-7 h-7 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center text-xs font-bold transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Active Timeframe Status Card */}
            <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-bold">Selected Timeframe</span>
                <span className="text-sm font-mono font-black text-emerald-400">{formatTimeframe(timeframe)} Candle</span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-bold">Candle Countdown</span>
                <span className="text-sm font-mono font-black text-amber-300">⏱️ {countdownFormatted}</span>
              </div>
            </div>

            {/* Timeframe Groups (Seconds, Minutes, Hours & Day) */}
            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
              {TIMEFRAME_GROUPS.map((group) => (
                <div key={group.title} className="space-y-1.5">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] uppercase font-black tracking-wider text-slate-400">
                      {group.title}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {group.items.length} options
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {group.items.map((tf) => {
                      const isSelected = timeframe === tf.sec;
                      const isOneMinute = tf.sec === 60;
                      return (
                        <button
                          key={tf.sec}
                          type="button"
                          onClick={() => {
                            setTimeframe(tf.sec);
                            setIsTimeframeOpen(false);
                          }}
                          className={`py-2 px-1 rounded-xl text-xs font-mono font-bold transition flex items-center justify-center gap-1 cursor-pointer relative active:scale-95 ${
                            isSelected
                              ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/25 font-black ring-2 ring-emerald-400'
                              : isOneMinute
                              ? 'bg-emerald-950/40 text-emerald-300 hover:bg-emerald-900/60 border border-emerald-500/50 hover:border-emerald-400'
                              : 'bg-slate-900 hover:bg-slate-800 text-slate-200 hover:text-white border border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          {isSelected && <Check size={12} className="stroke-[3]" />}
                          <span>{tf.label}</span>
                          {isOneMinute && !isSelected && (
                            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[#141824]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-800 text-[10px] text-slate-400 text-center font-medium">
              OTC market candles update in real time with wall-clock alignment
            </div>
          </div>
        </div>
      )}

      {/* Floating Chart Type Popover */}
      {isChartTypeOpen && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-start justify-center sm:justify-start pointer-events-auto p-3 sm:pl-20 sm:pt-28">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            onClick={() => setIsChartTypeOpen(false)}
          />
          <div className="relative w-full max-w-[280px] bg-[#141824] border border-slate-700/90 rounded-2xl shadow-2xl p-3 space-y-1.5 z-10 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800 px-1">
              <span className="text-xs font-black text-white">Select Chart Type</span>
              <button
                type="button"
                onClick={() => setIsChartTypeOpen(false)}
                className="w-6 h-6 rounded-lg bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center text-xs font-bold transition cursor-pointer"
              >
                ✕
              </button>
            </div>
            {(
              [
                { id: 'candles', label: 'Candlesticks', icon: CandlestickChart },
                { id: 'heikin_ashi', label: 'Heikin-Ashi', icon: BarChart3 },
                { id: 'bars', label: 'Bars (OHLC)', icon: GitCommitHorizontal },
                { id: 'area', label: 'Area / Line', icon: TrendingUp },
              ] as const
            ).map((ct) => {
              const Icon = ct.icon;
              const isSelected = chartType === ct.id;
              return (
                <button
                  key={ct.id}
                  type="button"
                  onClick={() => {
                    setChartType(ct.id);
                    setIsChartTypeOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    isSelected
                      ? 'bg-blue-500 text-slate-950 font-black shadow-md'
                      : 'hover:bg-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon size={15} />
                    <span>{ct.label}</span>
                  </div>
                  {isSelected && <Check size={14} className="stroke-[3]" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Floating Market Pair Picker Modal (20+ OTC Markets) */}
      {isMarketPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center sm:justify-start pointer-events-auto p-3 sm:pl-4 sm:pt-14">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs transition-opacity"
            onClick={() => setIsMarketPickerOpen(false)}
          />
          <div className="relative w-full max-w-[380px] bg-[#141824] border border-slate-700/90 rounded-2xl shadow-2xl p-3.5 space-y-3 z-10 animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="text-sm font-black text-white">Select OTC Market</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 font-bold font-mono">
                  {assets.length} Pairs
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsMarketPickerOpen(false)}
                className="w-7 h-7 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center text-xs font-bold transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Search */}
            <div className="relative">
              <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search market (EUR, Gold, BTC, PKR)..."
                value={marketSearchQuery}
                onChange={(e) => setMarketSearchQuery(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                autoFocus
              />
            </div>

            {/* Category tabs */}
            <div className="flex gap-1 border-b border-slate-800 pb-2 text-[11px] overflow-x-auto no-scrollbar">
              {(['all', 'currencies', 'crypto', 'commodities', 'indices'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setMarketCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg capitalize whitespace-nowrap transition cursor-pointer font-bold ${
                    marketCategory === cat
                      ? 'bg-emerald-500 text-slate-950 font-black'
                      : 'text-slate-400 hover:text-white hover:bg-slate-850'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Assets List */}
            <div className="space-y-1 max-h-[50vh] overflow-y-auto pr-1">
              {assets
                .filter((a) => {
                  const matchCat = marketCategory === 'all' || a.category === marketCategory;
                  const matchQuery =
                    a.symbol.toLowerCase().includes(marketSearchQuery.toLowerCase()) ||
                    a.name.toLowerCase().includes(marketSearchQuery.toLowerCase());
                  return matchCat && matchQuery;
                })
                .map((item) => {
                  const isCurrent = item.id === asset.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (onSelectAsset) onSelectAsset(item);
                        setIsMarketPickerOpen(false);
                      }}
                      className={`w-full flex items-center justify-between p-2 rounded-xl transition text-left cursor-pointer border ${
                        isCurrent
                          ? 'bg-emerald-500/15 border-emerald-500/60 text-white font-bold'
                          : 'bg-slate-900/80 hover:bg-slate-850 border-slate-800 hover:border-slate-700 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-black text-xs text-white">{item.symbol}</span>
                        <span className="text-[9px] px-1 py-0.2 rounded bg-slate-800 text-slate-400 font-mono">
                          OTC
                        </span>
                        <span className="text-[10px] text-slate-400 truncate max-w-[120px]">{item.name}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-mono font-black text-emerald-400">+{item.payout}%</span>
                        {isCurrent && <Check size={14} className="text-emerald-400 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      )}



      {/* Interactive Zoom Level HUD Indicator */}
      {zoomToast && (
        <div className="absolute top-12 left-1/2 -translate-x-1/2 z-30 pointer-events-none bg-slate-900/95 border border-slate-700/80 px-3.5 py-1.5 rounded-full text-xs font-mono font-bold text-emerald-400 shadow-2xl backdrop-blur-md flex items-center gap-2 animate-in fade-in duration-100">
          <span className="text-amber-400">🔍</span>
          <span>{zoomToast}</span>
        </div>
      )}

      {/* Floating Return to Live Market Button (When Scrolled in History) */}
      {scrollOffset > 0 && (
        <button
          type="button"
          onClick={() => {
            setScrollOffset(0);
            showZoomFeedback('Returned to Live Market');
          }}
          className="absolute bottom-9 right-16 sm:right-24 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow-lg shadow-emerald-500/30 transition cursor-pointer active:scale-95 animate-pulse border border-emerald-300"
          title="Return to Real-Time Market"
        >
          <span className="w-2 h-2 rounded-full bg-slate-950" />
          <span>Live Market ▶</span>
        </button>
      )}

      {/* Crosshair Inspect Tooltip */}
      {hoverInfo && (
        <div className="absolute top-10 sm:top-12 left-12 sm:left-16 z-20 bg-[#161a25]/95 border border-slate-700 rounded-lg px-2 sm:px-3 py-1 sm:py-1.5 text-[10px] sm:text-[11px] font-mono text-slate-300 flex items-center gap-2 sm:gap-3 shadow-md pointer-events-none max-w-[calc(100vw-60px)] overflow-x-auto">
          <span>O: <b className="text-white">{hoverInfo.candle.open}</b></span>
          <span>H: <b className="text-emerald-400">{hoverInfo.candle.high}</b></span>
          <span>L: <b className="text-rose-400">{hoverInfo.candle.low}</b></span>
          <span>C: <b className="text-white">{hoverInfo.candle.close}</b></span>
        </div>
      )}

      {/* Canvas with Full Multi-Touch Pinch Zoom and History Panning */}
      <canvas
        ref={canvasRef}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          handleMouseUp();
          setHoverInfo(null);
        }}
        className="block absolute inset-0 w-full h-full cursor-crosshair touch-none select-none"
      />
    </div>
  );
};
