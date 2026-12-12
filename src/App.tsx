import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { Asset, Candle, Trade, TradeDirection, IndicatorConfig, ChartType, DepositRequest, AiVerificationResult, WithdrawalRequest, UserAccount } from './types/trading';
import { ASSETS, generateInitialCandles, getNextTick } from './utils/assets';
import { soundManager } from './utils/audio';
import { Language, TRANSLATIONS } from './utils/i18n';
import { Header } from './components/Header';
import { TradingChart } from './components/TradingChart';
import { TradeSidebar } from './components/TradeSidebar';
import { MobileTradeBar } from './components/MobileTradeBar';
import { TradesDrawer } from './components/TradesDrawer';
import { QuotexInfoModal } from './components/QuotexInfoModal';
import { CustomerServiceModal } from './components/CustomerServiceModal';
import { DepositModal } from './components/DepositModal';
import { MerchantApprovalModal } from './components/MerchantApprovalModal';
import { SignalsModal } from './components/SignalsModal';
import { IndicatorModal } from './components/IndicatorModal';
import { AuthModal, AuthTab } from './components/AuthModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { AssetTabsBar } from './components/AssetTabsBar';
import {
  sendDepositOrderEmail,
  sendWithdrawalOrderEmail,
  sendDepositStatusEmail,
  sendWithdrawalStatusEmail,
  MERCHANT_EMAIL,
} from './utils/emailOrderService';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './firebase';
import { apiService, ApiError, isAuthorizedAdmin } from './utils/apiService';
import { otcChartStore, processMarketTick } from './utils/otcEngine';
import { playDepositChime } from './utils/audioNotification';

function stripDepositScreenshotsForCache(deposits: DepositRequest[]): DepositRequest[] {
  return deposits.slice(0, 80).map((d) => ({ ...d, screenshotData: undefined }));
}

export default function App() {
  const lang: Language = 'en';
  const t = TRANSLATIONS[lang];

  // Email Action Banner (When merchant approves/rejects via email link or deposit is submitted)
  const [emailActionBanner, setEmailActionBanner] = useState<{
    type: 'success' | 'reject' | 'info';
    title: string;
    message: string;
  } | null>(null);

  // Assets & Active Asset
  const [assets] = useState<Asset[]>(ASSETS);
  const [currentAsset, setCurrentAsset] = useState<Asset>(() => {
    if (typeof window !== 'undefined') {
      const savedAssetId = localStorage.getItem('quotex_selected_asset_id');
      if (savedAssetId) {
        const found = ASSETS.find((a) => a.id === savedAssetId);
        if (found) return found;
      }
    }
    return ASSETS[0];
  });

  // Quotex Multi-Asset Pinned Tabs
  const [pinnedAssetIds, setPinnedAssetIds] = useState<string[]>(() => {
    const saved = localStorage.getItem('quotex_pinned_assets_v2');
    return saved
      ? JSON.parse(saved)
      : ['eur_usd_otc', 'usd_pkr_otc', 'gbp_usd_otc', 'btc_usdt', 'gold_otc'];
  });

  useEffect(() => {
    localStorage.setItem('quotex_pinned_assets_v2', JSON.stringify(pinnedAssetIds));
  }, [pinnedAssetIds]);

  const handleTogglePinAsset = (assetId: string) => {
    setPinnedAssetIds((prev) => {
      if (prev.includes(assetId)) {
        return prev.length > 1 ? prev.filter((id) => id !== assetId) : prev;
      }
      return [...prev, assetId];
    });
  };

  const handleCloseTab = (assetId: string) => {
    setPinnedAssetIds((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((id) => id !== assetId);
      if (currentAsset.id === assetId && next.length > 0) {
        const fallback = assets.find((a) => a.id === next[0]);
        if (fallback) setCurrentAsset(fallback);
      }
      return next;
    });
  };

  // Account State: Demo if not logged in; otherwise restore saved selection
  const [isDemo, setIsDemo] = useState<boolean>(() => {
    const saved = localStorage.getItem('quotex_account_mode_v2');
    if (saved) return saved === 'demo';
    // If not logged in, default to Demo Account so user can trade safely with practice funds
    return !apiService.getStoredUser() || !apiService.getToken();
  });

  const [demoBalance, setDemoBalance] = useState<number>(() => {
    const saved = localStorage.getItem('quotex_demo_balance');
    return saved ? Number(saved) : 10000;
  });

  // Live balance ALWAYS comes from the server database (never from cached/stale localStorage values)
  const [liveBalance, setLiveBalance] = useState<number>(0);
  const [isBalanceLoaded, setIsBalanceLoaded] = useState<boolean>(false);
  const [balanceError, setBalanceError] = useState<string | null>(null);

  // Clean up any legacy unsafe/unscoped cached keys once on mount
  useEffect(() => {
    try {
      localStorage.removeItem('quotex_last_live_balance');
      localStorage.removeItem('quotex_cached_customer_deposits');
      localStorage.removeItem('quotex_cached_customer_withdrawals');
    } catch {}
  }, []);

  // Broker House Edge: Live Account Trade Win Rate (Default 55%, synced with Admin Portal / server DB)
  const [liveWinRate, setLiveWinRate] = useState<number>(() => {
    const saved = localStorage.getItem('quotex_live_win_rate');
    return saved ? Math.min(100, Math.max(5, Number(saved))) : 55;
  });
  const liveWinRateRef = useRef<number>(liveWinRate);
  useEffect(() => {
    liveWinRateRef.current = liveWinRate;
  }, [liveWinRate]);

  const handleSetLiveWinRate = (rate: number) => {
    const clamped = Math.min(100, Math.max(5, Math.round(rate)));
    setLiveWinRate(clamped);
    liveWinRateRef.current = clamped;
    try {
      localStorage.setItem('quotex_live_win_rate', clamped.toString());
    } catch {}
    if (isAuthorizedAdmin(currentUserRef.current)) {
      apiService.setLiveWinRate(clamped).catch(() => {
        // Non-fatal if offline; local setting stays active immediately
      });
    }
  };

  // Auth state with server session token (getStoredUser returns null if token is missing)
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => {
    return apiService.getStoredUser();
  });
  const isAdminUser = isAuthorizedAdmin(currentUser);
  const currentUserRef = useRef<UserAccount | null>(currentUser);
  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  const inFlightLiveOpsRef = useRef<number>(0);
  const liveBalanceEpochRef = useRef<number>(0);
  const pendingCreateTradePromisesRef = useRef<Map<string, Promise<boolean>>>(new Map());
  const activeSettlementRequestsRef = useRef<Set<string>>(new Set());
  const settledOrSettlingLiveIdsRef = useRef<Set<string>>(new Set());
  const liveBalanceRef = useRef<number>(liveBalance);
  const demoBalanceRef = useRef<number>(demoBalance);
  useEffect(() => {
    liveBalanceRef.current = liveBalance;
  }, [liveBalance]);
  useEffect(() => {
    demoBalanceRef.current = demoBalance;
  }, [demoBalance]);

  const setAuthoritativeLiveBalance = (nextBalance: number) => {
    const clean = Math.max(0, Math.round(nextBalance * 100) / 100);
    liveBalanceEpochRef.current += 1;
    liveBalanceRef.current = clean;
    setLiveBalance(clean);
    setIsBalanceLoaded(true);
    setBalanceError(null);
  };

  type PendingLiveSettlement = {
    trade: Trade;
    status: 'WON' | 'LOST';
    closePrice: number;
    closeTime: number;
  };

  const getPendingSettlementStorageKey = (userId: string) =>
    `quotex_pending_live_settlements_${userId}`;

  const loadPendingLiveSettlements = (userId: string): PendingLiveSettlement[] => {
    try {
      const raw = localStorage.getItem(getPendingSettlementStorageKey(userId));
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const savePendingLiveSettlements = (userId: string, items: PendingLiveSettlement[]) => {
    try {
      if (items.length === 0) {
        localStorage.removeItem(getPendingSettlementStorageKey(userId));
      } else {
        localStorage.setItem(getPendingSettlementStorageKey(userId), JSON.stringify(items));
      }
    } catch {}
  };

  const upsertPendingLiveSettlement = (userId: string, item: PendingLiveSettlement) => {
    const existing = loadPendingLiveSettlements(userId);
    const filtered = existing.filter((p) => p.trade?.id !== item.trade.id);
    savePendingLiveSettlements(userId, [...filtered, item]);
  };

  const removePendingLiveSettlement = (userId: string, tradeId: string) => {
    const existing = loadPendingLiveSettlements(userId);
    const filtered = existing.filter((p) => p.trade?.id !== tradeId);
    savePendingLiveSettlements(userId, filtered);
  };

  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(() => {
    return !apiService.getStoredUser();
  });
  const [authModalTab, setAuthModalTab] = useState<AuthTab>('login');
  const firebaseRecoveryPromiseRef = useRef<Promise<boolean> | null>(null);

  const tryRecoverFirebaseSession = async (): Promise<boolean> => {
    if (firebaseRecoveryPromiseRef.current) {
      return firebaseRecoveryPromiseRef.current;
    }
    firebaseRecoveryPromiseRef.current = (async () => {
      try {
        await auth.authStateReady();
      } catch {
        // Ignore authStateReady errors
      }
      const fbUser = auth.currentUser;
      if (!fbUser) return false;
      try {
        const res = await apiService.syncFirebaseUser(fbUser);
        if (res.success && res.user) {
          handleLoginUser(res.user, res.wallet);
          return true;
        }
        return false;
      } catch {
        return false;
      }
    })().finally(() => {
      firebaseRecoveryPromiseRef.current = null;
    });
    return firebaseRecoveryPromiseRef.current;
  };

  const clearExpiredSessionUI = () => {
    liveBalanceEpochRef.current += 1;
    apiService.removeToken();
    setCurrentUser(null);
    currentUserRef.current = null;
    liveBalanceRef.current = 0;
    setLiveBalance(0);
    setIsBalanceLoaded(false);
    setBalanceError(null);
    setIsDepositOpen(false);
    setIsMerchantPortalOpen(false);
    setAuthModalTab('login');
    setIsAuthModalOpen(true);
  };

  const handleSessionExpired = () => {
    void tryRecoverFirebaseSession().then((recovered) => {
      if (!recovered) {
        clearExpiredSessionUI();
      }
    });
  };

  const refreshWalletFromServer = async (force = false) => {
    const token = apiService.getToken();
    if (!token) return;
    const reqUid = currentUserRef.current?.id;
    const hasPendingQueue = reqUid ? loadPendingLiveSettlements(reqUid).length > 0 : false;
    if (!force && (inFlightLiveOpsRef.current > 0 || hasPendingQueue)) return;

    const reqEpoch = liveBalanceEpochRef.current;

    try {
      const res = await apiService.getWallet();
      const currentUid = currentUserRef.current?.id;
      const isSameSession = apiService.getToken() === token && currentUid === reqUid;
      if (!isSameSession) return;

      // Sync authoritative user role (e.g. if Admin rights were granted or revoked in DB)
      if (res.user && currentUserRef.current && res.user.role !== currentUserRef.current.role) {
        const syncedUser: UserAccount = {
          ...currentUserRef.current,
          role: res.user.role,
        };
        currentUserRef.current = syncedUser;
        setCurrentUser(syncedUser);
        apiService.setStoredUser(syncedUser);
        if (syncedUser.role !== 'ADMIN') {
          setAdminDeposits([]);
          setAdminWithdrawals([]);
          setLiveDepositNotification(null);
          setLiveWithdrawalNotification(null);
          try {
            localStorage.removeItem('quotex_cached_admin_deposits');
            localStorage.removeItem('quotex_cached_admin_withdrawals');
          } catch {}
        }
      }

      if (res.success && typeof res.wallet?.liveBalance === 'number') {
        const stillHasPending = currentUid ? loadPendingLiveSettlements(currentUid).length > 0 : false;
        const noConcurrentMutation =
          reqEpoch === liveBalanceEpochRef.current &&
          inFlightLiveOpsRef.current === 0 &&
          !stillHasPending;

        if (force ? inFlightLiveOpsRef.current === 0 && !stillHasPending : noConcurrentMutation) {
          liveBalanceRef.current = res.wallet.liveBalance;
          setLiveBalance(res.wallet.liveBalance);
          setIsBalanceLoaded(true);
          setBalanceError(null);
        }
      }
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 401) {
        handleSessionExpired();
      } else {
        // NEVER overwrite existing liveBalance with 0 when DB/network fails!
        setBalanceError(err?.message || 'Database sync error. Retrying balance verification...');
      }
    }
  };

  const handleLoginUser = (user: UserAccount, wallet?: { liveBalance: number; lockedBalance: number }) => {
    liveBalanceEpochRef.current += 1;
    pendingCreateTradePromisesRef.current.clear();
    settledOrSettlingLiveIdsRef.current.clear();
    activeSettlementRequestsRef.current.clear();
    knownPendingIdsRef.current.clear();
    knownPendingWithdrawalIdsRef.current.clear();

    setCurrentUser(user);
    currentUserRef.current = user;
    apiService.setStoredUser(user);
    apiService.setRegisteredEmail(user.email);
    setIsAuthModalOpen(false);
    setBalanceError(null);
    setLowBalanceAlert(null);
    setEmailActionBanner(null);
    setLiveDepositNotification(null);
    setLiveWithdrawalNotification(null);

    // Clear previous session state immediately before hydrating this user's scoped data
    activeTradesRef.current = [];
    setActiveTrades([]);
    setClosedTrades([]);
    setCustomerDeposits([]);
    setCustomerWithdrawals([]);
    setAdminDeposits([]);
    setAdminWithdrawals([]);

    // Load per-user scoped Demo active trades & closed trades; authoritative Live OPEN trades come from server DB
    try {
      const savedActive = localStorage.getItem(`quotex_active_trades_${user.id}`);
      const parsedActive: Trade[] = savedActive ? JSON.parse(savedActive) : [];
      const demoOnlyActive = Array.isArray(parsedActive)
        ? parsedActive.filter((t) => (t.accountType ? t.accountType === 'demo' : Boolean(t.isDemo)))
        : [];
      activeTradesRef.current = demoOnlyActive;
      setActiveTrades(demoOnlyActive);

      const savedClosed = localStorage.getItem(`quotex_closed_trades_${user.id}`);
      setClosedTrades(savedClosed ? JSON.parse(savedClosed) : []);

      const cachedDeps = localStorage.getItem(`quotex_cached_customer_deposits_${user.id}`);
      if (cachedDeps) setCustomerDeposits(JSON.parse(cachedDeps));

      const cachedWiths = localStorage.getItem(`quotex_cached_customer_withdrawals_${user.id}`);
      if (cachedWiths) setCustomerWithdrawals(JSON.parse(cachedWiths));
    } catch {
      activeTradesRef.current = [];
      setActiveTrades([]);
      setClosedTrades([]);
    }

    // Apply authoritative wallet balance immediately from database response
    if (wallet && typeof wallet.liveBalance === 'number') {
      liveBalanceRef.current = wallet.liveBalance;
      setLiveBalance(wallet.liveBalance);
      setIsBalanceLoaded(true);
    } else {
      setIsBalanceLoaded(false);
    }

    const targetUid = user.id;

    apiService.getMyDeposits().then((res) => {
      if (currentUserRef.current?.id !== targetUid) return;
      if (res.success && res.deposits) {
        setCustomerDeposits(res.deposits);
        try {
          localStorage.setItem(`quotex_cached_customer_deposits_${targetUid}`, JSON.stringify(stripDepositScreenshotsForCache(res.deposits)));
        } catch {}
      }
    }).catch(() => {});

    apiService.getMyWithdrawals().then((res) => {
      if (currentUserRef.current?.id !== targetUid) return;
      if (res.success && res.withdrawals) {
        setCustomerWithdrawals(res.withdrawals);
        try {
          localStorage.setItem(`quotex_cached_customer_withdrawals_${targetUid}`, JSON.stringify(res.withdrawals));
        } catch {}
      }
    }).catch(() => {});

    // Reconcile pending live settlements, restore OPEN live trades, and sync closed trades from DB
    syncUserTradesFromServer(targetUid).then(() => {
      if (currentUserRef.current?.id === targetUid) {
        refreshWalletFromServer();
      }
    });

    if (user.role === 'ADMIN') {
      apiService.getAdminDeposits().then((res) => {
        if (currentUserRef.current?.id !== targetUid) return;
        if (res.success && res.deposits) {
          setAdminDeposits(res.deposits);
          try {
            localStorage.setItem('quotex_cached_admin_deposits', JSON.stringify(stripDepositScreenshotsForCache(res.deposits)));
          } catch {}
        }
      }).catch(() => {});

      apiService.getAdminWithdrawals().then((res) => {
        if (currentUserRef.current?.id !== targetUid) return;
        if (res.success && res.withdrawals) {
          setAdminWithdrawals(res.withdrawals);
          try {
            localStorage.setItem('quotex_cached_admin_withdrawals', JSON.stringify(res.withdrawals));
          } catch {}
        }
      }).catch(() => {});
    }
  };

  const handleLogoutUser = () => {
    liveBalanceEpochRef.current += 1;
    pendingCreateTradePromisesRef.current.clear();
    settledOrSettlingLiveIdsRef.current.clear();
    activeSettlementRequestsRef.current.clear();
    knownPendingIdsRef.current.clear();
    knownPendingWithdrawalIdsRef.current.clear();
    void apiService.logout();
    setCurrentUser(null);
    currentUserRef.current = null;
    // Clear only active session UI state on logout — NEVER delete or reset database user, wallet, or histories!
    setLiveBalance(0);
    liveBalanceRef.current = 0;
    setIsBalanceLoaded(false);
    setBalanceError(null);
    setLowBalanceAlert(null);
    setEmailActionBanner(null);
    setLiveDepositNotification(null);
    setLiveWithdrawalNotification(null);
    activeTradesRef.current = [];
    setActiveTrades([]);
    setClosedTrades([]);
    setCustomerDeposits([]);
    setAdminDeposits([]);
    setCustomerWithdrawals([]);
    setAdminWithdrawals([]);
    setAuthModalTab('login');
    setIsAuthModalOpen(true);
  };

  const handleOpenAuth = (initialTab: AuthTab = 'login') => {
    setAuthModalTab(initialTab);
    setIsAuthModalOpen(true);
  };

  const handleCurrencyChange = async (currency: 'USD' | 'PKR' | 'EUR') => {
    await apiService.updateCurrency(currency);
    if (currentUserRef.current) {
      const updatedUser: UserAccount = {
        ...currentUserRef.current,
        currency,
      };
      currentUserRef.current = updatedUser;
      setCurrentUser(updatedUser);
      apiService.setStoredUser(updatedUser);
    }
  };

  const activeBalance = isDemo ? demoBalance : liveBalance;
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // Chart configuration
  const [chartType, setChartType] = useState<ChartType>('candles');
  const [timeframe, setTimeframe] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const savedTf = localStorage.getItem('quotex_selected_timeframe');
      if (savedTf) {
        const parsed = parseInt(savedTf, 10);
        if (!isNaN(parsed) && parsed > 0) return parsed;
      }
    }
    return 5; // 5s candles default for fast action
  });

  // Candlestick data per asset - synchronized with real wall-clock intervals via otcChartStore
  const [candles, setCandles] = useState<Candle[]>(() => {
    const initialAsset = (() => {
      if (typeof window !== 'undefined') {
        const savedAssetId = localStorage.getItem('quotex_selected_asset_id');
        if (savedAssetId) {
          const found = ASSETS.find((a) => a.id === savedAssetId);
          if (found) return found;
        }
      }
      return ASSETS[0];
    })();
    const initialTf = (() => {
      if (typeof window !== 'undefined') {
        const savedTf = localStorage.getItem('quotex_selected_timeframe');
        if (savedTf) {
          const parsed = parseInt(savedTf, 10);
          if (!isNaN(parsed) && parsed > 0) return parsed;
        }
      }
      return 5;
    })();
    return otcChartStore.getCandles(initialAsset, initialTf);
  });

  // Current real-time prices map
  const [currentPrices, setCurrentPrices] = useState<Record<string, number>>(() => {
    const initialAsset = (() => {
      if (typeof window !== 'undefined') {
        const savedAssetId = localStorage.getItem('quotex_selected_asset_id');
        if (savedAssetId) {
          const found = ASSETS.find((a) => a.id === savedAssetId);
          if (found) return found;
        }
      }
      return ASSETS[0];
    })();
    return {
      [initialAsset.id]: initialAsset.basePrice,
    };
  });
  const currentPricesRef = useRef<Record<string, number>>(currentPrices);
  useEffect(() => {
    currentPricesRef.current = currentPrices;
  }, [currentPrices]);

  const getLiveClosePrice = (trade: Trade): number => {
    const targetAsset = ASSETS.find((a) => a.id === trade.assetId);
    const decimals = targetAsset?.decimals ?? 5;
    const minWinningOffset = targetAsset
      ? Math.max(Math.pow(10, -decimals) * 2, targetAsset.volatility * 0.28)
      : 0.00025;

    let closePrice: number;
    if (trade.assetId === currentAsset.id && typeof currentPricesRef.current[trade.assetId] === 'number') {
      closePrice = currentPricesRef.current[trade.assetId];
    } else if (targetAsset) {
      const series = otcChartStore.getCandles(targetAsset, 5);
      const result = processMarketTick(series, targetAsset, 5, Date.now(), [trade], liveWinRateRef.current);
      otcChartStore.updateCandles(targetAsset.id, 5, result.candles);
      closePrice = result.latestPrice;
    } else {
      closePrice = currentPricesRef.current[trade.assetId] || trade.entryPrice;
    }

    // When Admin Portal sets Live Account to 100% Win, guarantee closePrice finishes on the winning side
    if (liveWinRateRef.current >= 100) {
      const alreadyWinning =
        trade.direction === 'UP'
          ? closePrice > trade.entryPrice
          : closePrice < trade.entryPrice;
      if (!alreadyWinning) {
        const rawWinning =
          trade.direction === 'UP'
            ? trade.entryPrice + minWinningOffset
            : Math.max(trade.entryPrice - minWinningOffset, Math.pow(10, -decimals));
        closePrice = Number(rawWinning.toFixed(decimals));

        // Keep live chart candle visually aligned with the winning settlement price
        currentPricesRef.current = {
          ...currentPricesRef.current,
          [trade.assetId]: closePrice,
        };
        if (trade.assetId === currentAsset.id) {
          setCurrentPrices((prev) => ({ ...prev, [trade.assetId]: closePrice }));
          setCandles((prev) => {
            if (!prev || prev.length === 0) return prev;
            const last = prev[prev.length - 1];
            const updatedLast: Candle = {
              ...last,
              close: closePrice,
              high: Math.max(last.high, closePrice),
              low: Math.min(last.low, closePrice),
            };
            const nextSeries = [...prev.slice(0, -1), updatedLast];
            otcChartStore.updateCandles(trade.assetId, timeframe, nextSeries);
            return nextSeries;
          });
        }
      }
    }

    return closePrice;
  };

  // Persist asset and timeframe selections across page refresh
  useEffect(() => {
    try {
      localStorage.setItem('quotex_selected_asset_id', currentAsset.id);
    } catch {}
  }, [currentAsset.id]);

  useEffect(() => {
    try {
      localStorage.setItem('quotex_selected_timeframe', timeframe.toString());
    } catch {}
  }, [timeframe]);

  // Trades (strictly scoped per userId)
  const [activeTrades, setActiveTrades] = useState<Trade[]>(() => {
    const uid = apiService.getStoredUser()?.id;
    if (!uid) return [];
    try {
      const saved = localStorage.getItem(`quotex_active_trades_${uid}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [closedTrades, setClosedTrades] = useState<Trade[]>(() => {
    const uid = apiService.getStoredUser()?.id;
    if (!uid) return [];
    try {
      const saved = localStorage.getItem(`quotex_closed_trades_${uid}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Brief trade placement popup: appears once when trade is executed, then disappears automatically
  const [placedTradeAlert, setPlacedTradeAlert] = useState<{
    id: string;
    assetName: string;
    direction: TradeDirection;
    amount: number;
    duration: number;
  } | null>(null);

  // Indicators config - Default all OFF so user can enable whichever they want
  const [indicators, setIndicators] = useState<IndicatorConfig>(() => {
    const saved = localStorage.getItem('quotex_user_indicators_v2');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // fallback
      }
    }
    return {
      sma: { enabled: false, period: 14, color: '#eab308' },
      ema: { enabled: false, period: 20, color: '#38bdf8' },
      bollinger: { enabled: false, period: 20, stdDev: 2, color: '#38bdf8' }, // Disabled by default
      rsi: { enabled: false, period: 14 },
      macd: { enabled: false, fast: 12, slow: 26, signal: 9 },
    };
  });

  const handleUpdateIndicators = (newConfig: IndicatorConfig) => {
    setIndicators(newConfig);
    try {
      localStorage.setItem('quotex_user_indicators_v2', JSON.stringify(newConfig));
    } catch {}
  };

  // Modals
  const [isGuideOpen, setIsGuideOpen] = useState<boolean>(false);
  const [isCustomerServiceOpen, setIsCustomerServiceOpen] = useState<boolean>(false);
  const [isDepositOpen, setIsDepositOpen] = useState<boolean>(false);
  const [depositInitialTab, setDepositInitialTab] = useState<'deposit' | 'withdraw' | 'history'>('deposit');
  const [isMerchantPortalOpen, setIsMerchantPortalOpen] = useState<boolean>(false);
  const [isSignalsOpen, setIsSignalsOpen] = useState<boolean>(false);
  const [isIndicatorsOpen, setIsIndicatorsOpen] = useState<boolean>(false);
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState<boolean>(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState<boolean>(false);
  const [moreMenuVariant, setMoreMenuVariant] = useState<'header' | 'bottom'>('header');
  const [isMobileTradesOpen, setIsMobileTradesOpen] = useState<boolean>(false);
  const [lowBalanceAlert, setLowBalanceAlert] = useState<string | null>(null);

  const openDepositModal = (tab: 'deposit' | 'withdraw' | 'history' = 'deposit') => {
    setDepositInitialTab(tab);
    setIsDepositOpen(true);
  };

  // Real-Time Admin Deposit Notification System
  const [liveDepositNotification, setLiveDepositNotification] = useState<DepositRequest | null>(null);
  const knownPendingIdsRef = useRef<Set<string>>(new Set());
  const knownPendingWithdrawalIdsRef = useRef<Set<string>>(new Set());
  const isInitialLoadRef = useRef<boolean>(true);
  const isInitialWithdrawalLoadRef = useRef<boolean>(true);

  const [liveWithdrawalNotification, setLiveWithdrawalNotification] = useState<WithdrawalRequest | null>(null);
  const activeTradesRef = useRef<Trade[]>([]);

  // Customer's OWN deposit history (Strictly scoped per userId so accounts never leak into each other)
  const [customerDeposits, setCustomerDeposits] = useState<DepositRequest[]>(() => {
    const uid = apiService.getStoredUser()?.id;
    if (!uid) return [];
    try {
      const saved = localStorage.getItem(`quotex_cached_customer_deposits_${uid}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Admin Deposits Queue (Only populated if current stored user is ADMIN)
  const [adminDeposits, setAdminDeposits] = useState<DepositRequest[]>(() => {
    const user = apiService.getStoredUser();
    if (user?.role !== 'ADMIN') return [];
    try {
      const saved = localStorage.getItem('quotex_cached_admin_deposits');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Admin Withdrawals Queue (Only populated if current stored user is ADMIN)
  const [adminWithdrawals, setAdminWithdrawals] = useState<WithdrawalRequest[]>(() => {
    const user = apiService.getStoredUser();
    if (user?.role !== 'ADMIN') return [];
    try {
      const saved = localStorage.getItem('quotex_cached_admin_withdrawals');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const pendingDepositsCount = adminDeposits.filter((r) => r.status === 'PENDING').length;
  const pendingWithdrawalsCount = adminWithdrawals.filter((w) => w.status === 'PENDING').length;
  const pendingRequestsCount = pendingDepositsCount + pendingWithdrawalsCount;

  // Trader Withdrawals Queue (Strictly scoped per userId)
  const [customerWithdrawals, setCustomerWithdrawals] = useState<WithdrawalRequest[]>(() => {
    const uid = apiService.getStoredUser()?.id;
    if (!uid) return [];
    try {
      const saved = localStorage.getItem(`quotex_cached_customer_withdrawals_${uid}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const pendingDepositsTotal = customerDeposits
    .filter((d) => d.status === 'PENDING' && (!currentUser || d.userId === currentUser.id))
    .reduce((sum, d) => sum + (Number(d.totalCreditAmount ?? d.amount) || 0), 0);

  // Server Session Initializer & Balance Fetcher
  useEffect(() => {
    async function fetchMeWithRetry() {
      let lastErr: any;
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          return await apiService.getMe();
        } catch (err: any) {
          lastErr = err;
          if (err instanceof ApiError && err.status === 401) {
            throw err;
          }
          if (attempt < 3) {
            await new Promise((r) => setTimeout(r, 500 * attempt));
          }
        }
      }
      throw lastErr;
    }

    async function initSession() {
      const initialToken = apiService.getToken();
      if (initialToken) {
        try {
          const meRes = await fetchMeWithRetry();
          if (apiService.getToken() !== initialToken) return;
          if (meRes.success && meRes.user) {
            const uid = meRes.user.id;
            setCurrentUser(meRes.user);
            currentUserRef.current = meRes.user;
            if (typeof meRes.wallet?.liveBalance === 'number') {
              liveBalanceRef.current = meRes.wallet.liveBalance;
              setLiveBalance(meRes.wallet.liveBalance);
              setIsBalanceLoaded(true);
              setBalanceError(null);
            }
            apiService.setStoredUser(meRes.user);
            apiService.setRegisteredEmail(meRes.user.email);
            setIsAuthModalOpen(false);

            const myDeps = await apiService.getMyDeposits();
            if (currentUserRef.current?.id === uid && myDeps.success && Array.isArray(myDeps.deposits)) {
              setCustomerDeposits(myDeps.deposits);
              try { localStorage.setItem(`quotex_cached_customer_deposits_${uid}`, JSON.stringify(stripDepositScreenshotsForCache(myDeps.deposits))); } catch {}
            }

            const myWiths = await apiService.getMyWithdrawals();
            if (currentUserRef.current?.id === uid && myWiths.success && Array.isArray(myWiths.withdrawals)) {
              setCustomerWithdrawals(myWiths.withdrawals);
              try { localStorage.setItem(`quotex_cached_customer_withdrawals_${uid}`, JSON.stringify(myWiths.withdrawals)); } catch {}
            }

            await syncUserTradesFromServer(uid);
            if (currentUserRef.current?.id === uid) {
              await refreshWalletFromServer();
              apiService
                .getTradingSettings()
                .then((s) => {
                  if (s.success && typeof s.liveWinRate === 'number' && Number.isFinite(s.liveWinRate)) {
                    const clamped = Math.min(100, Math.max(5, Math.round(s.liveWinRate)));
                    setLiveWinRate(clamped);
                    liveWinRateRef.current = clamped;
                    try {
                      localStorage.setItem('quotex_live_win_rate', clamped.toString());
                    } catch {}
                  }
                })
                .catch(() => {});
            }

            if (meRes.user.role === 'ADMIN' && currentUserRef.current?.id === uid) {
              const allDeps = await apiService.getAdminDeposits();
              if (currentUserRef.current?.id === uid && allDeps.success && Array.isArray(allDeps.deposits)) {
                setAdminDeposits(allDeps.deposits);
                try { localStorage.setItem('quotex_cached_admin_deposits', JSON.stringify(stripDepositScreenshotsForCache(allDeps.deposits))); } catch {}
                const pending = allDeps.deposits.filter((d) => d.status === 'PENDING');
                if (pending.length > 0) {
                  setLiveDepositNotification(pending[0]);
                }
              }

              const allWiths = await apiService.getAdminWithdrawals();
              if (currentUserRef.current?.id === uid && allWiths.success && Array.isArray(allWiths.withdrawals)) {
                setAdminWithdrawals(allWiths.withdrawals);
                try { localStorage.setItem('quotex_cached_admin_withdrawals', JSON.stringify(allWiths.withdrawals)); } catch {}
                const pendingW = allWiths.withdrawals.filter((w) => w.status === 'PENDING');
                if (pendingW.length > 0) {
                  setLiveWithdrawalNotification(pendingW[0]);
                }
              }
            }
          }
        } catch (err: any) {
          if (err instanceof ApiError && err.status === 401) {
            const recovered = await tryRecoverFirebaseSession();
            if (!recovered) {
              clearExpiredSessionUI();
            }
          } else {
            // Do NOT zero balance on temporary DB/network error!
            setBalanceError(err?.message || 'Unable to verify Live balance from database. Retrying...');
          }
        }
      } else {
        await tryRecoverFirebaseSession();
      }
    }
    initSession();

    // Auto-restore persistent Firebase Auth session across reloads & container restarts
    const unsubscribeFirebaseAuth = onAuthStateChanged(auth, (fbUser) => {
      if (!fbUser) return;
      if (!apiService.getToken() || !currentUserRef.current) {
        void tryRecoverFirebaseSession();
      }
    });

    // Real-time server sync polling (checks database every 2.5 seconds)
    const syncInterval = setInterval(() => {
      const pollToken = apiService.getToken();
      if (pollToken) {
        const activeUser = currentUserRef.current;
        const activeUid = activeUser?.id;
        if (activeUid) {
          const pendingQueue = loadPendingLiveSettlements(activeUid);
          if (pendingQueue.length > 0) {
            for (const item of pendingQueue) {
              if (!activeSettlementRequestsRef.current.has(item.trade.id)) {
                settleLiveTradeWithRetry(item.trade, item.status, item.closePrice, item.closeTime);
              }
            }
          }
        }

        const hasActiveLiveTrades = activeTradesRef.current.some(
          (t) => !t.isDemo && t.accountType !== 'demo'
        );
        const hasPendingQueue = activeUid ? loadPendingLiveSettlements(activeUid).length > 0 : false;
        if (!hasActiveLiveTrades && !hasPendingQueue && inFlightLiveOpsRef.current === 0) {
          refreshWalletFromServer();
        }

        if (activeUid) {
          apiService
            .getTradingSettings()
            .then((s) => {
              if (currentUserRef.current?.id !== activeUid || apiService.getToken() !== pollToken) return;
              if (s.success && typeof s.liveWinRate === 'number' && Number.isFinite(s.liveWinRate)) {
                const clamped = Math.min(100, Math.max(5, Math.round(s.liveWinRate)));
                if (clamped !== liveWinRateRef.current) {
                  setLiveWinRate(clamped);
                  liveWinRateRef.current = clamped;
                  try {
                    localStorage.setItem('quotex_live_win_rate', clamped.toString());
                  } catch {}
                }
              }
            })
            .catch(() => {});

          apiService.getMyDeposits().then((res) => {
            if (currentUserRef.current?.id !== activeUid || apiService.getToken() !== pollToken) return;
            if (res.success && Array.isArray(res.deposits)) {
              const reconciledBalance =
                typeof res.liveBalance === 'number' && Number.isFinite(res.liveBalance)
                  ? res.liveBalance
                  : null;
              setCustomerDeposits((prev) => {
                const newlyApproved = res.deposits.find(
                  (d) =>
                    d.status === 'APPROVED' &&
                    prev.some((old) => old.id === d.id && old.status === 'PENDING')
                );
                if (newlyApproved) {
                  const creditedAmt = newlyApproved.totalCreditAmount ?? newlyApproved.amount;
                  if (reconciledBalance !== null) {
                    setAuthoritativeLiveBalance(reconciledBalance);
                  } else {
                    refreshWalletFromServer(true);
                  }
                  setIsDemo(false);
                  playDepositChime();
                  setEmailActionBanner({
                    type: 'success',
                    title: '✅ DEPOSIT APPROVED & BALANCE ADDED!',
                    message:
                      (newlyApproved.bonusAmount || 0) > 0
                        ? `+$${creditedAmt.toLocaleString(undefined, { minimumFractionDigits: 2 })} ($${newlyApproved.amount.toFixed(2)} + $${newlyApproved.bonusAmount!.toFixed(2)} [100% Bonus]) have been credited to your Live Account!`
                        : `+$${creditedAmt.toLocaleString(undefined, { minimumFractionDigits: 2 })} has been credited to your Live Account!`,
                  });
                } else if (
                  reconciledBalance !== null &&
                  reconciledBalance !== liveBalanceRef.current &&
                  inFlightLiveOpsRef.current === 0 &&
                  !hasPendingQueue &&
                  !hasActiveLiveTrades
                ) {
                  setAuthoritativeLiveBalance(reconciledBalance);
                }
                return res.deposits;
              });
              try {
                localStorage.setItem(`quotex_cached_customer_deposits_${activeUid}`, JSON.stringify(stripDepositScreenshotsForCache(res.deposits)));
              } catch {}
            }
          }).catch(() => {});

          apiService.getMyWithdrawals().then((res) => {
            if (currentUserRef.current?.id !== activeUid || apiService.getToken() !== pollToken) return;
            if (res.success && Array.isArray(res.withdrawals)) {
              setCustomerWithdrawals(res.withdrawals);
              try {
                localStorage.setItem(`quotex_cached_customer_withdrawals_${activeUid}`, JSON.stringify(res.withdrawals));
              } catch {}
            }
          }).catch(() => {});
        }

        const storedUser = apiService.getStoredUser();
        if (storedUser?.role === 'ADMIN' && activeUser?.role === 'ADMIN') {
          // Poll Admin Deposits
          apiService.getAdminDeposits().then((res) => {
            if (currentUserRef.current?.id !== activeUid || apiService.getToken() !== pollToken) return;
            if (res.success && Array.isArray(res.deposits)) {
              setAdminDeposits(res.deposits);
              try {
                localStorage.setItem('quotex_cached_admin_deposits', JSON.stringify(stripDepositScreenshotsForCache(res.deposits)));
              } catch {}

              const pending = res.deposits.filter((d) => d.status === 'PENDING');
              if (pending.length > 0) {
                setLiveDepositNotification((curr) => {
                  if (curr && pending.some((p) => p.id === curr.id)) return curr;
                  return pending[0];
                });
              } else {
                setLiveDepositNotification(null);
              }
            }
          }).catch(() => {});

          // Poll Admin Withdrawals
          apiService.getAdminWithdrawals().then((res) => {
            if (currentUserRef.current?.id !== activeUid || apiService.getToken() !== pollToken) return;
            if (res.success && Array.isArray(res.withdrawals)) {
              setAdminWithdrawals(res.withdrawals);
              try {
                localStorage.setItem('quotex_cached_admin_withdrawals', JSON.stringify(res.withdrawals));
              } catch {}

              const pendingW = res.withdrawals.filter((w) => w.status === 'PENDING');
              if (pendingW.length > 0) {
                setLiveWithdrawalNotification((curr) => {
                  if (curr && pendingW.some((w) => w.id === curr.id)) return curr;
                  return pendingW[0];
                });
              } else {
                setLiveWithdrawalNotification(null);
              }
            }
          }).catch(() => {});
        }
      }
    }, 2500);

    return () => {
      clearInterval(syncInterval);
      unsubscribeFirebaseAuth();
    };
  }, []);

  // Sync mode, demo balance, and per-user trades to localStorage (never cache fake liveBalance!)
  useEffect(() => {
    localStorage.setItem('quotex_account_mode_v2', isDemo ? 'demo' : 'live');
  }, [isDemo]);

  useEffect(() => {
    localStorage.setItem('quotex_demo_balance', demoBalance.toString());
  }, [demoBalance]);

  useEffect(() => {
    activeTradesRef.current = activeTrades;
    if (currentUser?.id) {
      try {
        localStorage.setItem(`quotex_active_trades_${currentUser.id}`, JSON.stringify(activeTrades));
      } catch {}
    }
  }, [activeTrades, currentUser?.id]);

  useEffect(() => {
    if (currentUser?.id) {
      try {
        localStorage.setItem(`quotex_closed_trades_${currentUser.id}`, JSON.stringify(closedTrades));
      } catch {}
    }
  }, [closedTrades, currentUser?.id]);

  // When asset or timeframe changes, load synchronized continuous series from store
  useEffect(() => {
    const series = otcChartStore.getCandles(currentAsset, timeframe);
    setCandles(series);
    if (series.length > 0) {
      const lastPrice = series[series.length - 1].close;
      setCurrentPrices((prev) => ({
        ...prev,
        [currentAsset.id]: lastPrice,
      }));
    }
  }, [currentAsset, timeframe]);

  // Market Tick Simulation Loop - Quotex OTC engine with zero-drift wall-clock alignment
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setCandles((prev) => {
        if (!prev || prev.length === 0) return prev;
        const result = processMarketTick(prev, currentAsset, timeframe, now, activeTrades, liveWinRate);
        otcChartStore.updateCandles(currentAsset.id, timeframe, result.candles);
        setCurrentPrices((curr) => ({
          ...curr,
          [currentAsset.id]: result.latestPrice,
        }));
        return result.candles;
      });
    }, 180);

    return () => clearInterval(interval);
  }, [currentAsset, timeframe, activeTrades, liveWinRate]);

  // Settle a live trade reliably with create-ordering, persistent retry queue & in-flight sync lock
  const settleLiveTradeWithRetry = async (
    trade: Trade,
    status: 'WON' | 'LOST',
    closePrice: number,
    closeTime = Date.now()
  ) => {
    const uid = currentUserRef.current?.id;
    if (uid) {
      upsertPendingLiveSettlement(uid, { trade, status, closePrice, closeTime });
    }
    if (activeSettlementRequestsRef.current.has(trade.id)) {
      return;
    }

    activeSettlementRequestsRef.current.add(trade.id);
    inFlightLiveOpsRef.current += 1;
    liveBalanceEpochRef.current += 1;

    try {
      // Wait for any in-flight createTrade for this trade so settle never races ahead of create
      const pendingCreate = pendingCreateTradePromisesRef.current.get(trade.id);
      if (pendingCreate) {
        const createSucceeded = await pendingCreate;
        if (!createSucceeded) {
          if (uid) removePendingLiveSettlement(uid, trade.id);
          return;
        }
      }

      for (let attempt = 1; attempt <= 4; attempt++) {
        try {
          const res = await apiService.settleTrade({
            tradeId: trade.id,
            status,
            closePrice,
            closeTime,
            amount: trade.amount,
            payoutPercent: trade.payoutPercent,
            accountType: 'live',
            assetId: trade.assetId,
            assetName: trade.assetName,
            direction: trade.direction,
            openPrice: trade.entryPrice,
            openTime: trade.entryTime,
            duration: trade.durationSeconds,
          });

          if (uid) {
            removePendingLiveSettlement(uid, trade.id);
          }

          if (res.success && typeof res.liveBalance === 'number') {
            if (!uid || currentUserRef.current?.id === uid) {
              setAuthoritativeLiveBalance(res.liveBalance);
            }
          }
          return;
        } catch (err: any) {
          if (err instanceof ApiError && err.status === 401) {
            setBalanceError('Session expired while settling trade. Please sign in to verify your Live balance.');
            handleSessionExpired();
            return;
          }
          if (err instanceof ApiError && err.status === 400) {
            // Terminal validation error (already settled or invalid): clear queue and sync authoritative DB wallet
            if (uid) removePendingLiveSettlement(uid, trade.id);
            setBalanceError(err?.message || 'Trade verification error. Syncing wallet from database...');
            return;
          }
          if (attempt < 4) {
            await new Promise((r) => setTimeout(r, 1000 * attempt));
          } else {
            setBalanceError(err?.message || 'Trade settlement sync delayed. Retrying wallet verification...');
          }
        }
      }
    } finally {
      activeSettlementRequestsRef.current.delete(trade.id);
      inFlightLiveOpsRef.current = Math.max(0, inFlightLiveOpsRef.current - 1);
    }
  };

  // Reconcile pending live settlements, restore active DB OPEN trades, and load closed trade history from DB
  const syncUserTradesFromServer = async (userId: string) => {
    try {
      if (currentUserRef.current?.id !== userId) return;

      // 1. Flush any unconfirmed live settlements left in localStorage before refresh
      const pendingItems = loadPendingLiveSettlements(userId);
      for (const item of pendingItems) {
        if (currentUserRef.current?.id !== userId) return;
        if (!activeSettlementRequestsRef.current.has(item.trade.id)) {
          settledOrSettlingLiveIdsRef.current.add(item.trade.id);
          await settleLiveTradeWithRetry(item.trade, item.status, item.closePrice, item.closeTime);
        }
      }

      if (currentUserRef.current?.id !== userId) return;

      // 2. Fetch authoritative trade ledger from server
      const res = await apiService.getUserTrades();
      if (currentUserRef.current?.id !== userId) return;
      if (!res.success || !Array.isArray(res.trades)) return;

      const now = Date.now();
      const restoredOpenTrades: Trade[] = [];
      const expiredOpenTrades: Trade[] = [];
      const serverSettledIds = new Set<string>();

      for (const t of res.trades) {
        if (t.status !== 'OPEN') {
          serverSettledIds.add(t.id);
          continue;
        }
        if (t.status === 'OPEN' && t.accountType === 'live') {
          if (settledOrSettlingLiveIdsRef.current.has(t.id)) continue;
          const mapped: Trade = {
            id: t.id,
            assetId: t.assetId,
            assetName: t.assetName,
            direction: t.direction,
            amount: t.amount,
            payoutPercent: t.payoutPercent,
            entryPrice: t.openPrice,
            entryTime: t.openTime,
            durationSeconds: t.duration,
            expireTime: t.openTime + t.duration * 1000,
            status: 'ACTIVE',
            payoutAmount: 0,
            accountType: 'live',
            isDemo: false,
          };
          if (now < mapped.expireTime) {
            restoredOpenTrades.push(mapped);
          } else {
            expiredOpenTrades.push(mapped);
          }
        }
      }

      // 3. Reconcile activeTrades cleanly: restore DB OPEN live trades & prune any already-settled live trades
      const serverOpenIds = new Set(restoredOpenTrades.map((tr) => tr.id));
      setActiveTrades((prev) => {
        if (currentUserRef.current?.id !== userId) return prev;
        const kept = prev.filter((tr) => {
          const isDemoTr = tr.accountType ? tr.accountType === 'demo' : (tr.isDemo ?? false);
          if (isDemoTr) return true;
          if (serverSettledIds.has(tr.id)) return false;
          if (pendingCreateTradePromisesRef.current.has(tr.id)) return true;
          return serverOpenIds.has(tr.id);
        });
        const existingIds = new Set(kept.map((tr) => tr.id));
        const merged = [...kept, ...restoredOpenTrades.filter((tr) => !existingIds.has(tr.id))];
        activeTradesRef.current = merged;
        try {
          localStorage.setItem(`quotex_active_trades_${userId}`, JSON.stringify(merged));
        } catch {}
        return merged;
      });

      // 4. Settle any DB OPEN live trades whose expiration elapsed while browser was closed/reloading
      for (const trade of expiredOpenTrades) {
        if (currentUserRef.current?.id !== userId) return;
        if (settledOrSettlingLiveIdsRef.current.has(trade.id)) continue;
        settledOrSettlingLiveIdsRef.current.add(trade.id);

        const closePrice = getLiveClosePrice(trade);
        const isWin =
          trade.direction === 'UP'
            ? closePrice > trade.entryPrice
            : closePrice < trade.entryPrice;
        const status: 'WON' | 'LOST' = isWin ? 'WON' : 'LOST';
        const profit = isWin ? Math.round(trade.amount * (trade.payoutPercent / 100) * 100) / 100 : 0;

        await settleLiveTradeWithRetry(trade, status, closePrice, trade.expireTime);

        if (currentUserRef.current?.id !== userId) return;
        const resolved: Trade = {
          ...trade,
          closePrice,
          status,
          payoutAmount: profit,
          accountType: 'live',
          isDemo: false,
        };
        setClosedTrades((prev) => {
          if (prev.some((p) => p.id === resolved.id)) return prev;
          const next = [resolved, ...prev];
          try {
            localStorage.setItem(`quotex_closed_trades_${userId}`, JSON.stringify(next));
          } catch {}
          return next;
        });
      }

      // 5. Re-fetch latest trades after settling expired OPEN trades so closedTrades reflects DB truth
      const latestRes = expiredOpenTrades.length > 0 ? await apiService.getUserTrades() : res;
      if (currentUserRef.current?.id !== userId) return;
      if (latestRes.success && Array.isArray(latestRes.trades)) {
        setClosedTrades((prev) => {
          const serverMap = new Map(latestRes.trades.map((t: any) => [t.id, t]));
          const formattedServerTrades: Trade[] = latestRes.trades
            .filter((t: any) => t.status !== 'OPEN')
            .map((t: any) => ({
              id: t.id,
              assetId: t.assetId,
              assetName: t.assetName,
              direction: t.direction,
              amount: t.amount,
              payoutPercent: t.payoutPercent,
              entryPrice: t.openPrice,
              entryTime: t.openTime,
              durationSeconds: t.duration,
              expireTime: t.openTime + t.duration * 1000,
              closePrice: t.closePrice,
              status: t.status,
              payoutAmount:
                t.status === 'WON' && typeof t.netPnL === 'number'
                  ? t.netPnL
                  : t.status === 'WON'
                  ? Math.round(t.amount * (t.payoutPercent / 100) * 100) / 100
                  : 0,
              accountType: t.accountType,
              isDemo: t.accountType === 'demo',
            }));

          const pendingIds = new Set(loadPendingLiveSettlements(userId).map((p) => p.trade.id));
          // Keep Demo closed trades and unconfirmed pending live settlements; discard stale unrecorded local live ghosts
          const localOnly = prev.filter((t) => {
            if (serverMap.has(t.id)) return false;
            const isDemoTr = t.accountType ? t.accountType === 'demo' : (t.isDemo ?? false);
            return isDemoTr || pendingIds.has(t.id);
          });
          const merged = [...formattedServerTrades, ...localOnly];
          try {
            localStorage.setItem(`quotex_closed_trades_${userId}`, JSON.stringify(merged));
          } catch {}
          return merged;
        });
      }
    } catch {
      // Never zero balance or wipe local state on transient read failure
    }
  };

  // Active Trade Resolution Loop
  useEffect(() => {
    const checkInterval = setInterval(() => {
      const currentActive = activeTradesRef.current;
      if (!currentActive || currentActive.length === 0) return;

      const now = Date.now();
      const expiredList: Trade[] = [];
      const remainingList: Trade[] = [];

      currentActive.forEach((trade) => {
        if (now >= trade.expireTime) {
          expiredList.push(trade);
        } else {
          remainingList.push(trade);
        }
      });

      if (expiredList.length > 0) {
        activeTradesRef.current = remainingList;
        setActiveTrades(remainingList);

        expiredList.forEach((trade) => {
          const isThisTradeDemo = trade.accountType
            ? trade.accountType === 'demo'
            : trade.isDemo !== undefined
            ? trade.isDemo
            : isDemo;

          if (!isThisTradeDemo && (!currentUserRef.current || !apiService.getToken())) {
            return;
          }
          if (!isThisTradeDemo && settledOrSettlingLiveIdsRef.current.has(trade.id)) {
            return;
          }
          if (!isThisTradeDemo) {
            settledOrSettlingLiveIdsRef.current.add(trade.id);
          }

          const closePrice = isThisTradeDemo
            ? currentPricesRef.current[trade.assetId] || trade.entryPrice
            : getLiveClosePrice(trade);
          let status: Trade['status'] = 'LOST';
          let payout = 0;

          if (trade.direction === 'UP') {
            if (closePrice > trade.entryPrice) {
              status = 'WON';
              payout = Math.round(trade.amount * (trade.payoutPercent / 100) * 100) / 100;
            } else {
              status = 'LOST';
              payout = 0;
            }
          } else {
            if (closePrice < trade.entryPrice) {
              status = 'WON';
              payout = Math.round(trade.amount * (trade.payoutPercent / 100) * 100) / 100;
            } else {
              status = 'LOST';
              payout = 0;
            }
          }

          if (status === 'WON') {
            if (isThisTradeDemo) {
              setDemoBalance((prev) => {
                const next = prev + trade.amount + payout;
                try { localStorage.setItem('quotex_demo_balance', next.toString()); } catch {}
                return next;
              });
            } else {
              // Persist settlement locally immediately & update live balance, then lock in DB atomically
              const optimisticWinBalance =
                Math.round((liveBalanceRef.current + trade.amount + payout) * 100) / 100;
              setAuthoritativeLiveBalance(optimisticWinBalance);
              settleLiveTradeWithRetry(trade, 'WON', closePrice, now);
            }
            soundManager.playTradeWon();
            confetti({
              particleCount: 50,
              spread: 60,
              origin: { y: 0.7 },
              colors: isThisTradeDemo
                ? ['#38bdf8', '#0ea5e9', '#93c5fd', '#ffffff']
                : ['#00e676', '#10b981', '#fbbf24', '#ffffff'],
            });
          } else {
            if (!isThisTradeDemo) {
              liveBalanceEpochRef.current += 1;
              settleLiveTradeWithRetry(trade, 'LOST', closePrice, now);
            }
            soundManager.playTradeLost();
          }

          const resolvedTrade: Trade = {
            ...trade,
            closePrice,
            status,
            payoutAmount: payout,
            accountType: isThisTradeDemo ? 'demo' : 'live',
            isDemo: isThisTradeDemo,
          };

          setClosedTrades((prev) => [resolvedTrade, ...prev]);
        });
      }
    }, 80);

    return () => clearInterval(checkInterval);
  }, [isDemo, currentAsset.id, liveWinRate]);

  // Execute Trade Handler
  const handleExecuteTrade = (direction: TradeDirection, amount: number, durationSeconds: number) => {
    if (!currentUser || !apiService.getToken()) {
      setLowBalanceAlert('Registration required! Please Register or Log in to trade.');
      setTimeout(() => setLowBalanceAlert(null), 4000);
      setAuthModalTab('register');
      setIsAuthModalOpen(true);
      return;
    }

    if (!isDemo && !isBalanceLoaded) {
      setLowBalanceAlert('Verifying your Live Account balance from the database. Please wait a moment and retry.');
      setTimeout(() => setLowBalanceAlert(null), 3500);
      refreshWalletFromServer();
      return;
    }

    const latestAvailableBalance = isDemo ? demoBalanceRef.current : liveBalanceRef.current;

    if (latestAvailableBalance < amount) {
      if (!isDemo && latestAvailableBalance === 0) {
        setLowBalanceAlert('Live Balance is $0.00! Please Deposit or switch to Demo Account ($10,000) to practice.');
      } else {
        setLowBalanceAlert(`Insufficient balance! You only have $${latestAvailableBalance.toFixed(2)}.`);
      }
      setTimeout(() => setLowBalanceAlert(null), 4000);
      return;
    }

    const currentPrice = currentPrices[currentAsset.id] || currentAsset.basePrice;
    const now = Date.now();

    const newTrade: Trade = {
      id: `trade-${now}-${Math.random().toString(36).substr(2, 5)}`,
      assetId: currentAsset.id,
      assetName: currentAsset.name,
      direction,
      amount,
      payoutPercent: currentAsset.payout,
      entryPrice: currentPrice,
      entryTime: now,
      durationSeconds,
      expireTime: now + durationSeconds * 1000,
      status: 'ACTIVE',
      payoutAmount: 0,
      accountType: isDemo ? 'demo' : 'live',
      isDemo: isDemo,
    };

    if (isDemo) {
      const nextDemo = Math.max(0, demoBalanceRef.current - amount);
      demoBalanceRef.current = nextDemo;
      setDemoBalance(nextDemo);
      try { localStorage.setItem('quotex_demo_balance', nextDemo.toString()); } catch {}
    } else {
      const nextLive = Math.max(0, Math.round((liveBalanceRef.current - amount) * 100) / 100);
      liveBalanceEpochRef.current += 1;
      liveBalanceRef.current = nextLive;
      setLiveBalance(nextLive);
      inFlightLiveOpsRef.current += 1;

      const createPromise = apiService
        .createTrade({
          id: newTrade.id,
          assetId: currentAsset.id,
          assetName: currentAsset.name,
          direction,
          amount,
          openPrice: currentPrice,
          openTime: now,
          duration: durationSeconds,
          payoutPercent: currentAsset.payout,
          accountType: 'live',
        })
        .then((res) => {
          if (res.success && typeof res.liveBalance === 'number') {
            // Only apply createTrade balance if this trade has NOT already entered settlement
            if (!settledOrSettlingLiveIdsRef.current.has(newTrade.id)) {
              setAuthoritativeLiveBalance(res.liveBalance);
            }
          }
          return true;
        })
        .catch((err: any) => {
          // Revert optimistic local trade and re-sync authoritative balance from DB
          settledOrSettlingLiveIdsRef.current.add(newTrade.id);
          const uid = currentUserRef.current?.id;
          if (uid) removePendingLiveSettlement(uid, newTrade.id);
          setActiveTrades((prev) => prev.filter((t) => t.id !== newTrade.id));
          setClosedTrades((prev) => prev.filter((t) => t.id !== newTrade.id));
          liveBalanceEpochRef.current += 1;
          if (err instanceof ApiError && err.status === 401) {
            handleSessionExpired();
          } else {
            setLowBalanceAlert(err?.message || 'Trade could not be saved to database.');
            setTimeout(() => setLowBalanceAlert(null), 4000);
            refreshWalletFromServer(true);
          }
          return false;
        })
        .finally(() => {
          inFlightLiveOpsRef.current = Math.max(0, inFlightLiveOpsRef.current - 1);
          pendingCreateTradePromisesRef.current.delete(newTrade.id);
        });

      pendingCreateTradePromisesRef.current.set(newTrade.id, createPromise);
    }

    soundManager.playTradePlaced();
    setActiveTrades((prev) => {
      const next = [...prev, newTrade];
      activeTradesRef.current = next;
      return next;
    });

    // Show temporary trade placement toast once, then automatically disappear from screen
    setPlacedTradeAlert({
      id: newTrade.id,
      assetName: currentAsset.name,
      direction,
      amount,
      duration: durationSeconds,
    });
    setTimeout(() => {
      setPlacedTradeAlert((curr) => (curr?.id === newTrade.id ? null : curr));
    }, 2500);
  };

  // Reset Demo Balance only
  const handleResetBalance = () => {
    setDemoBalance(10000);
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    soundManager.soundEnabled = next;
  };

  // Broker Merchant / Admin Handlers (Strict Server-Side Authorization!)
  const handleSubmitDepositRequest = async (
    amount: number,
    txId: string,
    method: string,
    methodId: string,
    screenshotData?: string,
    aiVerification?: AiVerificationResult,
    bonusPercent: number = 100
  ) => {
    const cleanTxId = txId.trim().toUpperCase();
    if (!cleanTxId || cleanTxId === 'TID-FAILED') {
      throw new Error('Please enter an authentic Transaction ID.');
    }

    const activeUid = currentUserRef.current?.id;
    if (!activeUid || !apiService.getToken()) {
      handleSessionExpired();
      throw new Error('Your session expired. Please sign in again to submit your deposit.');
    }

    try {
      const res = await apiService.submitDeposit({
        amount,
        txId: cleanTxId,
        method,
        methodId,
        screenshotData,
        aiVerification,
        bonusPercent,
      });

      if (res.success && res.deposit) {
        setCustomerDeposits((prev) => {
          const exists = prev.some((d) => d.id === res.deposit.id);
          const updated = exists ? prev.map((d) => (d.id === res.deposit.id ? res.deposit : d)) : [res.deposit, ...prev];
          try {
            const lightweight = updated.map(({ screenshotData: _s, ...rest }) => rest);
            localStorage.setItem(`quotex_cached_customer_deposits_${activeUid}`, JSON.stringify(lightweight));
          } catch {}
          return updated;
        });

        // Send Resend email alert to Admin Gmail in background so deposit submits instantaneously
        sendDepositOrderEmail(res.deposit).catch(() => {});

        // Keep current balance unchanged until Admin approves
        if (currentUserRef.current?.role === 'ADMIN') {
          setAdminDeposits((prev) => {
            const exists = prev.some((d) => d.id === res.deposit.id);
            const updated = exists ? prev.map((d) => (d.id === res.deposit.id ? res.deposit : d)) : [res.deposit, ...prev];
            try {
              const lightweight = updated.map(({ screenshotData: _s, ...rest }) => rest);
              localStorage.setItem('quotex_cached_admin_deposits', JSON.stringify(lightweight));
            } catch {}
            return updated;
          });
          setLiveDepositNotification(res.deposit);
        }

        const totalWithBonus = res.deposit.totalCreditAmount ?? res.deposit.amount;
        const hasBonus = (res.deposit.bonusAmount || 0) > 0;
        setEmailActionBanner({
          type: 'info',
          title: hasBonus
            ? '🎁 100% BONUS DEPOSIT SUBMITTED (PENDING ADMIN APPROVAL)'
            : '⏳ DEPOSIT REQUEST SUBMITTED (PENDING ADMIN APPROVAL)',
          message: hasBonus
            ? `Your deposit request of $${amount.toLocaleString(undefined, { minimumFractionDigits: 2 })} + $${(res.deposit.bonusAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })} (100% Bonus) = $${totalWithBonus.toLocaleString(undefined, { minimumFractionDigits: 2 })} has been sent to Admin (${MERCHANT_EMAIL}). The full $${totalWithBonus.toLocaleString(undefined, { minimumFractionDigits: 2 })} will be credited to your Live Account after approval.`
            : `Your deposit request of $${amount.toLocaleString(undefined, { minimumFractionDigits: 2 })} has been sent to Admin (${MERCHANT_EMAIL}). Your balance will be credited to your Live Account after approval.`,
        });
      }
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 401) {
        handleSessionExpired();
      }
      throw err;
    }
  };

  const handleApproveDeposit = async (requestId: string) => {
    try {
      const res = await apiService.approveDeposit(requestId);
      if (res.success) {
        // Refresh admin deposits & customer deposits immediately
        const depsRes = await apiService.getAdminDeposits();
        if (depsRes.success && Array.isArray(depsRes.deposits)) {
          setAdminDeposits(depsRes.deposits);
          try {
            localStorage.setItem('quotex_cached_admin_deposits', JSON.stringify(stripDepositScreenshotsForCache(depsRes.deposits)));
          } catch {}
          const nextPending = depsRes.deposits.find((d) => d.status === 'PENDING') || null;
          setLiveDepositNotification(nextPending);
        } else if (res.deposit) {
          setLiveDepositNotification((curr) => (curr?.id === requestId ? null : curr));
        }

        const uid = currentUserRef.current?.id;
        if (res.deposit) {
          setCustomerDeposits((prev) => {
            const updated = prev.some((d) => d.id === res.deposit.id)
              ? prev.map((d) => (d.id === res.deposit.id ? res.deposit : d))
              : prev;
            if (uid) {
              try {
                localStorage.setItem(`quotex_cached_customer_deposits_${uid}`, JSON.stringify(stripDepositScreenshotsForCache(updated)));
              } catch {}
            }
            return updated;
          });
        }

        // Update current user's live wallet balance cleanly (match by userId OR email)
        const activeUser = currentUserRef.current;
        const isCurrentUserDeposit =
          Boolean(activeUser) &&
          (res.deposit?.userId === activeUser?.id ||
            (Boolean(res.deposit?.userEmail) &&
              res.deposit.userEmail!.toLowerCase() === activeUser!.email.toLowerCase()));
        if (isCurrentUserDeposit && typeof res.customerNewBalance === 'number') {
          setAuthoritativeLiveBalance(res.customerNewBalance);
          setIsDemo(false);
        } else {
          await refreshWalletFromServer(true);
        }
        setLowBalanceAlert(null);
        playDepositChime();

        confetti({
          particleCount: 100,
          spread: 80,
          origin: { y: 0.6 },
        });

        if (res.deposit) {
          sendDepositStatusEmail(res.deposit, 'APPROVED').catch(() => {});
        }

        setEmailActionBanner({
          type: 'success',
          title: '✅ DEPOSIT APPROVED & CREDITED (ADMIN VERIFIED)!',
          message: res.message,
        });
      }
    } catch (err: any) {
      setEmailActionBanner({
        type: 'reject',
        title: '⚠️ APPROVAL ERROR',
        message: err?.message || 'Approval failed.',
      });
      throw err;
    }
  };

  const handleRejectDeposit = async (requestId: string, reason?: string) => {
    try {
      const res = await apiService.rejectDeposit(requestId, reason);
      if (res.success) {
        const depsRes = await apiService.getAdminDeposits();
        if (depsRes.success && Array.isArray(depsRes.deposits)) {
          setAdminDeposits(depsRes.deposits);
          try {
            localStorage.setItem('quotex_cached_admin_deposits', JSON.stringify(stripDepositScreenshotsForCache(depsRes.deposits)));
          } catch {}
          const nextPending = depsRes.deposits.find((d) => d.status === 'PENDING') || null;
          setLiveDepositNotification(nextPending);
        } else {
          setLiveDepositNotification((curr) => (curr?.id === requestId ? null : curr));
        }

        const uid = currentUserRef.current?.id;
        if (res.deposit) {
          setCustomerDeposits((prev) => {
            const updated = prev.some((d) => d.id === res.deposit.id)
              ? prev.map((d) => (d.id === res.deposit.id ? res.deposit : d))
              : prev;
            if (uid) {
              try {
                localStorage.setItem(`quotex_cached_customer_deposits_${uid}`, JSON.stringify(stripDepositScreenshotsForCache(updated)));
              } catch {}
            }
            return updated;
          });
        }

        if (res.deposit) {
          sendDepositStatusEmail(res.deposit, 'REJECTED', reason).catch(() => {});
        }

        setEmailActionBanner({
          type: 'reject',
          title: '❌ DEPOSIT ORDER REJECTED',
          message: res.message,
        });
      }
    } catch (err: any) {
      console.warn('Rejection error:', err);
      setEmailActionBanner({
        type: 'reject',
        title: '⚠️ REJECTION NOTICE',
        message: err.message || 'Deposit rejection failed.',
      });
      throw err;
    }
  };

  // User Withdrawal Handlers: Minimum $50, Enters PENDING immediately on server
  const handleRequestWithdrawal = async (
    amount: number,
    method: string,
    methodId: string,
    destinationAccount: string,
    accountTitle?: string
  ) => {
    if (amount < 50) {
      setEmailActionBanner({
        type: 'reject',
        title: '⚠️ WITHDRAWAL ERROR',
        message: 'Minimum withdrawal amount is $50.',
      });
      return;
    }
    if (amount > liveBalance) {
      setEmailActionBanner({
        type: 'reject',
        title: '⚠️ INSUFFICIENT BALANCE',
        message: `⚠️ Insufficient balance! You only have $${liveBalance.toFixed(2)}.`,
      });
      return;
    }

    const activeUid = currentUserRef.current?.id;
    try {
      const res = await apiService.requestWithdrawal({
        amount,
        method,
        methodId,
        destinationAccount,
        accountTitle,
      });

      if (res.success) {
        setCustomerWithdrawals((prev) => {
          const exists = prev.some((w) => w.id === res.withdrawal.id);
          const updated = exists ? prev.map((w) => (w.id === res.withdrawal.id ? res.withdrawal : w)) : [res.withdrawal, ...prev];
          try {
            if (activeUid) {
              localStorage.setItem(`quotex_cached_customer_withdrawals_${activeUid}`, JSON.stringify(updated));
            }
          } catch {}
          return updated;
        });

        if (currentUser?.role === 'ADMIN') {
          setAdminWithdrawals((prev) => {
            const exists = prev.some((w) => w.id === res.withdrawal.id);
            const updated = exists ? prev.map((w) => (w.id === res.withdrawal.id ? res.withdrawal : w)) : [res.withdrawal, ...prev];
            try {
              localStorage.setItem('quotex_cached_admin_withdrawals', JSON.stringify(updated));
            } catch {}
            return updated;
          });
          setLiveWithdrawalNotification(res.withdrawal);
        }
        if (typeof res.liveBalance === 'number') {
          setAuthoritativeLiveBalance(res.liveBalance);
        }

        const withdrawMailNotice = await sendWithdrawalOrderEmail(res.withdrawal);
        const withdrawActivationHint =
          withdrawMailNotice.status === 'ACTIVATION_REQUIRED'
            ? ` (Note: Open ${MERCHANT_EMAIL} Inbox/Spam and click "Activate Form" once to enable automatic Gmail alerts.)`
            : '';

        setEmailActionBanner({
          type: 'success',
          title: '⏳ WITHDRAWAL PENDING!',
          message: `Your withdrawal request of $${amount.toLocaleString(undefined, { minimumFractionDigits: 2 })} (${method}) is now pending and an email alert has been sent to Admin (${MERCHANT_EMAIL}).${withdrawActivationHint}`,
        });
      }
    } catch (err: any) {
      setEmailActionBanner({
        type: 'reject',
        title: '⚠️ WITHDRAWAL FAILED',
        message: err?.message || 'Withdrawal request failed.',
      });
    }
  };

  const handleCancelWithdrawal = async (withdrawalId: string) => {
    try {
      const res = await apiService.cancelWithdrawal(withdrawalId);
      if (res.success) {
        if (typeof res.liveBalance === 'number') {
          setAuthoritativeLiveBalance(res.liveBalance);
        }
        const updatedWiths = await apiService.getMyWithdrawals();
        if (updatedWiths.success) setCustomerWithdrawals(updatedWiths.withdrawals);

        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });

        setEmailActionBanner({
          type: 'success',
          title: '✅ WITHDRAWAL CANCELLED!',
          message: res.message,
        });
      }
    } catch (err: any) {
      setEmailActionBanner({
        type: 'reject',
        title: '⚠️ CANCELLATION FAILED',
        message: err?.message || 'Withdrawal cancellation failed.',
      });
    }
  };

  // Admin Withdrawal Handlers: Approve (Status -> Success/Approved) or Reject (Refunds locked funds)
  const handleApproveWithdrawal = async (withdrawalId: string, note?: string) => {
    try {
      const res = await apiService.approveWithdrawal(withdrawalId, note);
      if (res.success) {
        const withsRes = await apiService.getAdminWithdrawals();
        if (withsRes.success) setAdminWithdrawals(withsRes.withdrawals);

        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });

        if (res.withdrawal) {
          sendWithdrawalStatusEmail(res.withdrawal, 'APPROVED', note).catch(() => {});
        }

        setEmailActionBanner({
          type: 'success',
          title: '✅ WITHDRAWAL APPROVED & SUCCESSFUL!',
          message: res.message || 'Withdrawal request approved successfully.',
        });
      }
    } catch (err: any) {
      setEmailActionBanner({
        type: 'reject',
        title: '⚠️ APPROVAL FAILED',
        message: err?.message || 'Withdrawal approval failed.',
      });
      throw err;
    }
  };

  const handleRejectWithdrawal = async (withdrawalId: string, reason?: string) => {
    try {
      const res = await apiService.rejectWithdrawal(withdrawalId, reason);
      if (res.success) {
        const withsRes = await apiService.getAdminWithdrawals();
        if (withsRes.success) setAdminWithdrawals(withsRes.withdrawals);

        // Also refresh user balance in case admin rejected current user's withdrawal
        await refreshWalletFromServer(true);

        if (res.withdrawal) {
          sendWithdrawalStatusEmail(res.withdrawal, 'REJECTED', reason).catch(() => {});
        }

        setEmailActionBanner({
          type: 'reject',
          title: '❌ WITHDRAWAL REJECTED & REFUNDED',
          message: res.message || 'Withdrawal rejected and amount refunded to customer live balance.',
        });
      }
    } catch (err: any) {
      setEmailActionBanner({
        type: 'reject',
        title: '⚠️ REJECTION FAILED',
        message: err?.message || 'Withdrawal rejection failed.',
      });
      throw err;
    }
  };

  // Pending deposit and withdrawal notifications stay visible until approved, rejected, or action is taken by admin

  // Listen for Email Review / Admin Action Links (?adminAction=review&depositId=... or ?action=approve)
  // SECURITY FIX: Never directly mutate balance from URL parameters! Require Admin authentication!
  useEffect(() => {
    if (window.location.pathname === '/quotex-pro-trading-partner') {
      window.history.replaceState({}, document.title, `/${window.location.search}${window.location.hash}`);
    }

    const params = new URLSearchParams(window.location.search);
    const adminAction = params.get('adminAction');
    const action = params.get('action');
    const depositId = params.get('depositId') || params.get('id');

    if (adminAction || action === 'approve' || action === 'reject' || depositId) {
      if (depositId) {
        apiService.importDepositFromReviewLink({
          depositId,
          email: params.get('email') || undefined,
          amount: params.get('amount') ? Number(params.get('amount')) : undefined,
          bonusPercent: params.get('bonus') ? Number(params.get('bonus')) : undefined,
          method: params.get('method') || undefined,
          methodId: params.get('methodId') || undefined,
          txId: params.get('txId') || undefined,
          time: params.get('time') ? Number(params.get('time')) : undefined,
        });
      }

      if (isAuthorizedAdmin(currentUserRef.current)) {
        apiService.getAdminDeposits().then((res) => {
          if (res.success && res.deposits) setAdminDeposits(res.deposits);
        }).catch(() => {});
        // Open the Admin Deposit Control Center ONLY if the current user is the authorized Admin
        setIsMerchantPortalOpen(true);
      }

      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  // Live cross-tab sync so deposits submitted in one browser tab appear immediately in Admin Portal in another tab
  useEffect(() => {
    const handleStorageSync = (e: StorageEvent) => {
      if (e.key !== 'quotex_static_db_v1') return;
      if (currentUserRef.current?.role === 'ADMIN') {
        apiService.getAdminDeposits().then((res) => {
          if (res.success && res.deposits) setAdminDeposits(res.deposits);
        }).catch(() => {});
        apiService.getAdminWithdrawals().then((res) => {
          if (res.success && res.withdrawals) setAdminWithdrawals(res.withdrawals);
        }).catch(() => {});
      }
      if (currentUserRef.current) {
        refreshWalletFromServer(true);
      }
    };
    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, []);

  return (
    <div className="flex flex-col h-[100dvh] w-full max-w-full bg-[#0d111a] text-slate-100 overflow-hidden font-sans select-none fixed inset-0">
      {/* Top Header */}
      <Header
        assets={assets}
        currentAsset={currentAsset}
        onSelectAsset={(a) => setCurrentAsset(a)}
        balance={activeBalance}
        demoBalance={demoBalance}
        liveBalance={liveBalance}
        onResetBalance={handleResetBalance}
        isDemo={isDemo}
        onSelectAccountType={(demo) => setIsDemo(demo)}
        onOpenDeposit={openDepositModal}
        onOpenMerchantPortal={isAdminUser ? () => setIsMerchantPortalOpen(true) : undefined}
        pendingRequestsCount={isAdminUser ? pendingRequestsCount : 0}
        onOpenSignals={() => setIsSignalsOpen(true)}
        onOpenIndicators={() => setIsIndicatorsOpen(true)}
        onOpenTrades={() => setIsMobileTradesOpen(true)}
        onOpenLeaderboard={() => setIsLeaderboardOpen(true)}
        onOpenGuide={() => setIsGuideOpen(true)}
        lang={lang}
        currentUser={currentUser}
        onOpenAuth={handleOpenAuth}
        onLogout={handleLogoutUser}
        onCurrencyChange={handleCurrencyChange}
        isLiveBalanceLoaded={!currentUser || isBalanceLoaded}
        pendingDepositsTotal={pendingDepositsTotal}
        activeTrades={activeTrades}
        closedTrades={closedTrades}
        onOpenCustomerService={() => setIsCustomerServiceOpen(true)}
        isMoreMenuOpen={isMoreMenuOpen}
        moreMenuVariant={moreMenuVariant}
        onMoreMenuOpenChange={(open, variant) => {
          if (variant) setMoreMenuVariant(variant);
          setIsMoreMenuOpen(open);
        }}
      />

      {/* Database Balance Verification Error Banner (Never drops balance to $0 on failure) */}
      {balanceError && currentUser && (
        <div className="bg-rose-950/90 border-b border-rose-500/60 px-4 py-2 flex items-center justify-between text-xs text-rose-200 z-50">
          <span>⚠️ {balanceError}</span>
          <button
            type="button"
            onClick={() => refreshWalletFromServer()}
            className="px-2.5 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 font-bold text-[11px] cursor-pointer ml-3 shrink-0"
          >
            Retry Sync
          </button>
        </div>
      )}

      {/* Email Approval/Rejection Banner (Triggered via tardingquotex614@gmail.com link) */}
      {emailActionBanner && (
        <div
          className={`px-4 py-3 border-b flex items-center justify-between text-xs animate-in slide-in-from-top-2 shadow-lg z-50 ${
            emailActionBanner.type === 'success'
              ? 'bg-emerald-950/95 border-emerald-500 text-emerald-200'
              : emailActionBanner.type === 'info'
              ? 'bg-amber-950/95 border-amber-500 text-amber-200'
              : 'bg-rose-950/95 border-rose-500 text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="text-xl">
              {emailActionBanner.type === 'success' ? '🎉' : emailActionBanner.type === 'info' ? '⏳' : '❌'}
            </span>
            <div>
              <div className="font-black text-xs sm:text-sm text-white tracking-wide">
                {emailActionBanner.title}
              </div>
              <div className="text-[11px] sm:text-xs opacity-90 mt-0.5">{emailActionBanner.message}</div>
            </div>
          </div>
          <button
            onClick={() => setEmailActionBanner(null)}
            className="px-2.5 py-1 rounded-lg bg-black/40 hover:bg-black/60 text-white font-bold text-xs cursor-pointer ml-3 shrink-0 border border-white/20"
          >
            ✕ Dismiss
          </button>
        </div>
      )}

      {/* Low balance alert notification */}
      {lowBalanceAlert && (
        <div className="bg-amber-500/20 border-b border-amber-500/40 px-4 py-2 flex items-center justify-between text-xs text-amber-300 animate-in fade-in">
          <span>⚠️ {lowBalanceAlert}</span>
          <div className="flex items-center gap-2">
            {!isDemo && (
              <button
                onClick={() => {
                  setIsDemo(true);
                  setLowBalanceAlert(null);
                }}
                className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-bold text-[11px]"
              >
                Switch to Demo ($10,000)
              </button>
            )}
            <button
              onClick={() => openDepositModal('deposit')}
              className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-bold text-[11px]"
            >
              Deposit Now
            </button>
          </div>
        </div>
      )}

      {/* Live Real-Time Deposit Alert Notification Card for Admin */}
      {isAdminUser && liveDepositNotification && (
        <div className="fixed top-14 sm:top-16 right-2 sm:right-6 z-[9999] max-w-sm w-[92vw] sm:w-96 bg-[#121622]/95 border-2 border-emerald-500 rounded-2xl shadow-2xl p-3.5 backdrop-blur-md animate-in slide-in-from-top-4 duration-300">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shrink-0">
              <span className="text-xl animate-bounce">💰</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] uppercase font-black tracking-wider text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-500/30">
                  New Deposit Received
                </span>
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
              </div>
              <p className="font-mono font-black text-white text-base mt-1">
                +${(liveDepositNotification.totalCreditAmount ?? liveDepositNotification.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                {(liveDepositNotification.bonusAmount || 0) > 0 && (
                  <span className="ml-1.5 text-[10px] font-bold text-emerald-400">
                    (+{liveDepositNotification.bonusPercent ?? 100}% Bonus)
                  </span>
                )}
              </p>
              <p className="text-xs text-slate-300 font-semibold truncate">
                Via {liveDepositNotification.method} • TID: <span className="font-mono text-amber-300">{liveDepositNotification.txId}</span>
              </p>
              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                Customer: {liveDepositNotification.userEmail || 'Client Account'}
              </p>
              <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={async () => {
                    await handleApproveDeposit(liveDepositNotification.id);
                  }}
                  className="flex-1 py-1.5 px-2.5 rounded-xl bg-[#00e676] hover:bg-[#00c853] text-slate-950 font-black text-xs transition cursor-pointer text-center shadow-md shadow-emerald-500/20 active:scale-95"
                >
                  ✓ Approve & Credit
                </button>
                <button
                  onClick={async () => {
                    await handleRejectDeposit(liveDepositNotification.id, 'Payment slip unverified');
                  }}
                  className="py-1.5 px-2.5 rounded-xl bg-slate-800 hover:bg-rose-950/60 hover:text-rose-300 text-slate-300 font-bold text-xs border border-slate-700 transition cursor-pointer"
                >
                  ✕ Reject
                </button>
                <button
                  onClick={() => setIsMerchantPortalOpen(true)}
                  className="py-1.5 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs border border-slate-700 transition cursor-pointer"
                  title="View full slip and details in admin portal"
                >
                  Slip →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Live Real-Time Withdrawal Alert Notification Card for Admin */}
      {isAdminUser && liveWithdrawalNotification && (
        <div className="fixed top-14 sm:top-16 right-2 sm:right-6 z-[9999] max-w-sm w-[92vw] sm:w-96 bg-[#16131f]/95 border-2 border-amber-500 rounded-2xl shadow-2xl p-3.5 backdrop-blur-md animate-in slide-in-from-top-4 duration-300">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0">
              <span className="text-xl animate-pulse">💸</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] uppercase font-black tracking-wider text-amber-400 bg-amber-500/15 px-2 py-0.5 rounded-full border border-amber-500/30">
                  New Withdrawal Request
                </span>
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
              </div>
              <p className="font-mono font-black text-white text-base mt-1">
                -${liveWithdrawalNotification.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </p>
              <p className="text-xs text-slate-300 font-semibold truncate">
                Via {liveWithdrawalNotification.method}
              </p>
              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                To Account: <span className="font-mono text-amber-300">{liveWithdrawalNotification.destinationAccount}</span>
              </p>
              <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={async () => {
                    await handleApproveWithdrawal(liveWithdrawalNotification.id);
                  }}
                  className="flex-1 py-1.5 px-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition cursor-pointer text-center shadow-md shadow-emerald-500/20 active:scale-95"
                >
                  ✓ Approve Payout
                </button>
                <button
                  onClick={async () => {
                    await handleRejectWithdrawal(liveWithdrawalNotification.id, 'Account verification required');
                  }}
                  className="py-1.5 px-2.5 rounded-xl bg-slate-800 hover:bg-rose-950/60 hover:text-rose-300 text-slate-300 font-bold text-xs border border-slate-700 transition cursor-pointer"
                >
                  ✕ Reject
                </button>
                <button
                  onClick={() => setIsMerchantPortalOpen(true)}
                  className="py-1.5 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-white font-bold text-xs transition cursor-pointer"
                >
                  Details →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Workspace: Chart + Trade Sidebar */}
      <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden relative">
        {/* Left / Center Area: Candlestick Chart + Trades Drawer */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          <div className="flex-1 min-h-0 relative">
            <TradingChart
              candles={currentUser ? candles : []}
              asset={currentAsset}
              assets={assets}
              onSelectAsset={(a) => setCurrentAsset(a)}
              activeTrades={activeTrades}
              chartType={chartType}
              setChartType={setChartType}
              timeframe={timeframe}
              setTimeframe={setTimeframe}
              indicators={indicators}
              onOpenIndicators={() => setIsIndicatorsOpen(true)}
              onOpenLeaderboard={() => setIsLeaderboardOpen(true)}
            />

            {/* Registration Required Market Gate Overlay - Market & Candles locked until registered */}
            {!currentUser && (
              <div className="absolute inset-0 z-40 bg-[#0c0f17]/95 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center select-none animate-in fade-in">
                <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border-2 border-emerald-500/40 flex items-center justify-center mb-4 shadow-xl shadow-emerald-500/10">
                  <span className="text-3xl">🔒</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-black text-white tracking-wide mb-2">
                  Market Locked • Registration Required
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 max-w-md leading-relaxed mb-6 font-medium">
                  Registration is required before accessing the live market and candles. Create your free account to start trading on Demo ($10,000) or Live.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    onClick={() => {
                      setAuthModalTab('register');
                      setIsAuthModalOpen(true);
                    }}
                    className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 hover:from-emerald-400 hover:to-emerald-300 text-slate-950 font-black text-sm transition shadow-xl shadow-emerald-500/25 active:scale-95 cursor-pointer flex items-center gap-2"
                  >
                    <span>🚀 Free Registration (Sign Up)</span>
                  </button>
                  <button
                    onClick={() => {
                      setAuthModalTab('login');
                      setIsAuthModalOpen(true);
                    }}
                    className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-700 transition active:scale-95 cursor-pointer"
                  >
                    Login (Sign In)
                  </button>
                </div>
              </div>
            )}

            {/* Brief Trade Placement Alert: Pops up once when trade is executed, then disappears automatically after 2.5s */}
            {placedTradeAlert && (
              <div className="absolute bottom-3 right-3 sm:bottom-12 sm:right-24 z-30 pointer-events-none max-w-[85vw] animate-in slide-in-from-bottom-2 fade-in duration-200">
                <div className="flex items-center gap-2.5 bg-[#121622]/95 border border-emerald-500/70 px-3.5 py-2 rounded-xl shadow-2xl backdrop-blur-md">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                  <span className="font-bold text-white text-xs">{placedTradeAlert.assetName}</span>
                  <span className={`text-xs font-black ${placedTradeAlert.direction === 'UP' ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {placedTradeAlert.direction === 'UP' ? '▲ CALL' : '▼ PUT'} ${placedTradeAlert.amount}
                  </span>
                  <div className="flex items-center gap-1 font-mono font-bold text-emerald-300 bg-emerald-500/20 px-2 py-0.5 rounded-lg text-[11px] border border-emerald-500/30">
                    <span>✓ Placed ({placedTradeAlert.duration}s)</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Active Trades & History Drawer */}
          <TradesDrawer
            activeTrades={activeTrades}
            closedTrades={closedTrades}
            lang={lang}
            currentPrices={currentPrices}
            isOpenMobile={isMobileTradesOpen}
            onCloseMobile={() => setIsMobileTradesOpen(false)}
          />
        </div>

        {/* Right Sidebar: Execution Panel (Desktop Only) */}
        <TradeSidebar
          asset={currentAsset}
          balance={activeBalance}
          lang={lang}
          onExecuteTrade={handleExecuteTrade}
          soundEnabled={soundEnabled}
          onToggleSound={toggleSound}
          timeframe={timeframe}
          isBalanceLoaded={!currentUser || isDemo || isBalanceLoaded}
        />
      </div>

      {/* Quotex Mobile Dock: Execution Controls at Bottom of Mobile Screen */}
      <MobileTradeBar
        asset={currentAsset}
        assets={assets}
        onSelectAsset={(a) => setCurrentAsset(a)}
        balance={activeBalance}
        isDemo={isDemo}
        onToggleAccount={() => setIsDemo(!isDemo)}
        onOpenDeposit={() => openDepositModal('deposit')}
        lang={lang}
        onExecuteTrade={handleExecuteTrade}
        soundEnabled={soundEnabled}
        onToggleSound={toggleSound}
        activeTradesCount={activeTrades.length}
        onToggleTradesDrawer={() => setIsMobileTradesOpen(true)}
        onOpenLeaderboard={() => setIsLeaderboardOpen(true)}
        onOpenGuide={() => setIsGuideOpen(true)}
        onOpenCustomerService={() => setIsCustomerServiceOpen(true)}
        onOpenProfile={() => {
          setAuthModalTab('login');
          setIsAuthModalOpen(true);
        }}
        onOpenMoreMenu={() => {
          setMoreMenuVariant('bottom');
          setIsMoreMenuOpen(true);
        }}
        activeBottomTab={
          isCustomerServiceOpen
            ? 'help'
            : isAuthModalOpen
            ? 'profile'
            : isLeaderboardOpen
            ? 'tournaments'
            : isMoreMenuOpen
            ? 'more'
            : 'trade'
        }
        timeframe={timeframe}
      />

      {/* Modals */}
      <QuotexInfoModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
        lang={lang}
      />

      <CustomerServiceModal
        isOpen={isCustomerServiceOpen}
        onClose={() => setIsCustomerServiceOpen(false)}
        currentUser={currentUser}
        onOpenDeposit={openDepositModal}
      />

      <DepositModal
        isOpen={isDepositOpen}
        onClose={() => setIsDepositOpen(false)}
        initialTab={depositInitialTab}
        lang={lang}
        onSubmitDepositRequest={handleSubmitDepositRequest}
        onRequestWithdrawal={handleRequestWithdrawal}
        onCancelWithdrawal={handleCancelWithdrawal}
        withdrawals={isAdminUser ? (adminWithdrawals.length > 0 ? adminWithdrawals : customerWithdrawals) : customerWithdrawals}
        currentBalance={liveBalance}
        isLiveBalanceLoaded={!currentUser || isBalanceLoaded}
        pendingDepositsTotal={pendingDepositsTotal}
        depositRequests={isAdminUser ? (adminDeposits.length > 0 ? adminDeposits : customerDeposits) : customerDeposits}
        onOpenMerchantPortal={isAdminUser ? () => setIsMerchantPortalOpen(true) : undefined}
        onApproveDeposit={isAdminUser ? handleApproveDeposit : undefined}
        isAdmin={isAdminUser}
        pendingRequestsCount={isAdminUser ? pendingRequestsCount : 0}
        onRefreshData={() => {
          const uid = currentUserRef.current?.id;
          refreshWalletFromServer(true);
          apiService.getMyDeposits().then((res) => {
            if (currentUserRef.current?.id !== uid) return;
            if (res.success && res.deposits) {
              setCustomerDeposits(res.deposits);
              try {
                if (uid) localStorage.setItem(`quotex_cached_customer_deposits_${uid}`, JSON.stringify(stripDepositScreenshotsForCache(res.deposits)));
              } catch {}
            }
          }).catch(() => {});
          apiService.getMyWithdrawals().then((res) => {
            if (currentUserRef.current?.id !== uid) return;
            if (res.success && res.withdrawals) {
              setCustomerWithdrawals(res.withdrawals);
              try {
                if (uid) localStorage.setItem(`quotex_cached_customer_withdrawals_${uid}`, JSON.stringify(res.withdrawals));
              } catch {}
            }
          }).catch(() => {});
          if (currentUserRef.current?.role === 'ADMIN') {
            apiService.getAdminDeposits().then((res) => {
              if (currentUserRef.current?.id !== uid) return;
              if (res.success && res.deposits) {
                setAdminDeposits(res.deposits);
                try {
                  localStorage.setItem('quotex_cached_admin_deposits', JSON.stringify(stripDepositScreenshotsForCache(res.deposits)));
                } catch {}
              }
            }).catch(() => {});
            apiService.getAdminWithdrawals().then((res) => {
              if (currentUserRef.current?.id !== uid) return;
              if (res.success && res.withdrawals) {
                setAdminWithdrawals(res.withdrawals);
                try {
                  localStorage.setItem('quotex_cached_admin_withdrawals', JSON.stringify(res.withdrawals));
                } catch {}
              }
            }).catch(() => {});
          }
        }}
      />

      {/* Broker Merchant / Admin Control Center Modal (Strictly Admin Only) */}
      {isAdminUser && (
        <MerchantApprovalModal
          isOpen={isMerchantPortalOpen}
          onClose={() => setIsMerchantPortalOpen(false)}
          lang={lang}
          requests={adminDeposits}
          withdrawals={adminWithdrawals}
          onApprove={handleApproveDeposit}
          onReject={handleRejectDeposit}
          onApproveWithdrawal={handleApproveWithdrawal}
          onRejectWithdrawal={handleRejectWithdrawal}
          liveBalance={liveBalance}
          currentUser={currentUser}
          onRefreshRequests={() => {
            apiService.getAdminDeposits().then((res) => {
              if (res.success && res.deposits) setAdminDeposits(res.deposits);
            }).catch(() => {});
            apiService.getAdminWithdrawals().then((res) => {
              if (res.success && res.withdrawals) setAdminWithdrawals(res.withdrawals);
            }).catch(() => {});
          }}
          onWalletAdjusted={(uid, newBalance) => {
            if (uid === currentUserRef.current?.id) {
              setAuthoritativeLiveBalance(newBalance);
            } else {
              refreshWalletFromServer(true);
            }
          }}
          onAdminAuthenticated={(adminUser, adminWallet) => {
            handleLoginUser(adminUser, adminWallet);
          }}
          liveWinRate={liveWinRate}
          onSetLiveWinRate={handleSetLiveWinRate}
        />
      )}

      <SignalsModal
        isOpen={isSignalsOpen}
        onClose={() => setIsSignalsOpen(false)}
        lang={lang}
        assets={assets}
        onApplySignal={(assetId, dir, dur) => {
          const target = assets.find((a) => a.id === assetId);
          if (target) {
            setCurrentAsset(target);
          }
          handleExecuteTrade(dir, 10, dur);
        }}
      />

      <IndicatorModal
        isOpen={isIndicatorsOpen}
        onClose={() => setIsIndicatorsOpen(false)}
        config={indicators}
        onChange={handleUpdateIndicators}
        lang={lang}
      />

      {/* Quotex Top Traders Leaderboard Modal */}
      <LeaderboardModal
        isOpen={isLeaderboardOpen}
        onClose={() => setIsLeaderboardOpen(false)}
        lang={lang}
        closedTrades={closedTrades}
        currentUser={currentUser}
        liveBalance={liveBalance}
        demoBalance={demoBalance}
      />

      {/* Quotex Registration and Login Modal - Locked until registered */}
      <AuthModal
        isOpen={isAuthModalOpen || !currentUser}
        onClose={() => {
          if (currentUser) {
            setIsAuthModalOpen(false);
          }
        }}
        currentUser={currentUser}
        onLogin={handleLoginUser}
        onLogout={handleLogoutUser}
        onCurrencyChange={handleCurrencyChange}
        onProfileUpdated={(updatedUser) => {
          setCurrentUser(updatedUser);
          currentUserRef.current = updatedUser;
          apiService.setStoredUser(updatedUser);
        }}
        onOpenCustomerService={() => {
          setIsAuthModalOpen(false);
          setIsCustomerServiceOpen(true);
        }}
        onOpenLeaderboard={() => {
          setIsAuthModalOpen(false);
          setIsLeaderboardOpen(true);
        }}
        onOpenMoreMenu={() => {
          setIsAuthModalOpen(false);
          setMoreMenuVariant('bottom');
          setIsMoreMenuOpen(true);
        }}
        initialTab={authModalTab}
        allowGuestClose={!!currentUser}
      />
    </div>
  );
}
