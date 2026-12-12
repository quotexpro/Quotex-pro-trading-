import React, { useState, useEffect, useMemo } from 'react';
import { Trade, UserAccount } from '../types/trading';
import { Language } from '../utils/i18n';
import { ChevronLeft, X } from 'lucide-react';

export type CountryCode = 'PK' | 'BD' | 'IN' | 'IQ' | 'BR' | 'AE' | 'TR' | 'ID' | 'NG' | 'GB';

export interface LeaderboardTrader {
  id: string;
  rank: number;
  name: string;
  country: string;
  countryCode: CountryCode;
  flag: string;
  avatarVariant: 'default-blue' | 'photo-dark' | 'photo-gold' | 'photo-slate' | 'photo-emerald' | 'photo-crimson';
  avatarInitials?: string;
  profit: number;
  winRate: number;
  tradesCount: number;
  favouriteAsset: string;
  isCurrentUser?: boolean;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  closedTrades: Trade[];
  currentUser: UserAccount | null;
  liveBalance: number;
  demoBalance: number;
}

interface CountryPoolEntry {
  country: string;
  countryCode: CountryCode;
  flag: string;
  handles: string[];
  favs: string[];
}

const LEADERBOARD_STORAGE_TRADERS_KEY = 'quotex_leaderboard_v3_traders';
const LEADERBOARD_STORAGE_META_KEY = 'quotex_leaderboard_v3_meta';
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

const AVATAR_PHOTO_VARIANTS: Array<Exclude<LeaderboardTrader['avatarVariant'], 'default-blue'>> = [
  'photo-crimson',
  'photo-slate',
  'photo-gold',
  'photo-dark',
  'photo-emerald',
];

const COUNTRY_TRADER_POOLS: CountryPoolEntry[] = [
  {
    country: 'Bangladesh',
    countryCode: 'BD',
    flag: '🇧🇩',
    handles: [
      'RL_Binary', 'Sabbir A...', 'Loss tra...', 'Shuvo_FX', 'Rafi_OTC',
      'Mehedi...', 'Kabir_T...', 'Tanvir_Q', 'Nabil_B...', 'Sakib_Pro',
      'Fahim_FX', 'Ariful_T...', 'Joy_Binary', 'Mizan_99',
    ],
    favs: ['EUR/USD (OTC)', 'GBP/USD (OTC)', 'USD/JPY (OTC)', 'EUR/GBP (OTC)'],
  },
  {
    country: 'India',
    countryCode: 'IN',
    flag: '🇮🇳',
    handles: [
      'JJ_TRADR', 'Financia...', 'Arjun_T...', 'Rohan_FX', 'Vikram_S',
      'Deepak_Q', 'Ankit_Pro', 'Rahul_99', 'Karan_M...', 'Aditya_X',
      'Suresh_T', 'Yash_OTC', 'Manish_B...', 'Nikhil_FX',
    ],
    favs: ['USD/INR (OTC)', 'EUR/USD (OTC)', 'Bitcoin (OTC)', 'Gold (OTC)'],
  },
  {
    country: 'Pakistan',
    countryCode: 'PK',
    flag: '🇵🇰',
    handles: [
      'Hamza_FX', 'RizwanPro', 'Bilal_Tr...', 'Zeeshan_X', 'Farhan_P...',
      'Tariq_Q...', 'Usman_B...', 'Ahsan_99', 'Salman_FX', 'Adeel_OTC',
      'Faisal_T', 'Danish_K', 'Noman_Pro', 'Kamran_S',
    ],
    favs: ['USD/PKR (OTC)', 'Gold (OTC)', 'EUR/USD (OTC)', 'GBP/USD (OTC)'],
  },
  {
    country: 'Iraq',
    countryCode: 'IQ',
    flag: '🇮🇶',
    handles: [
      'Akram', 'Kareem_A', 'Mustafa...', 'Zaid_FX', 'Hassan_T',
      'Ali_OTC', 'Sarmad_Q', 'Yasser_P...',
    ],
    favs: ['Gold (OTC)', 'EUR/USD (OTC)', 'US Crude (OTC)'],
  },
  {
    country: 'Brazil',
    countryCode: 'BR',
    flag: '🇧🇷',
    handles: [
      'Lucas_Br', 'Matheus...', 'Gabriel_X', 'Felipe_FX', 'Bruno_OTC',
      'Rafael_T', 'Thiago_99', 'Diego_Pro', 'Enzo_Bin',
    ],
    favs: ['USD/BRL (OTC)', 'Bitcoin (OTC)', 'EUR/USD (OTC)'],
  },
  {
    country: 'UAE',
    countryCode: 'AE',
    flag: '🇦🇪',
    handles: [
      'Zayed_VIP', 'Omar_FX', 'Khalid_T', 'Mansoor...', 'Sami_Pro',
      'Fahad_Q', 'Rashid_X', 'Sultan_99',
    ],
    favs: ['Gold (OTC)', 'US Crude (OTC)', 'Bitcoin (OTC)'],
  },
  {
    country: 'Turkey',
    countryCode: 'TR',
    flag: '🇹🇷',
    handles: [
      'Emre_OTC', 'Kerem_FX', 'Burak_Tr', 'Murat_99', 'Arda_Pro',
      'Deniz_Q', 'Tolga_FX', 'Can_Binary',
    ],
    favs: ['EUR/USD (OTC)', 'USD/TRY (OTC)', 'Gold (OTC)'],
  },
  {
    country: 'Indonesia',
    countryCode: 'ID',
    flag: '🇮🇩',
    handles: [
      'Budi_Tr...', 'Rizky_P...', 'Dimas_FX', 'Bayu_OTC', 'Hendra_Q',
      'Ilham_99', 'Agus_Pro', 'Wahyu_FX',
    ],
    favs: ['USD/IDR (OTC)', 'EUR/USD (OTC)', 'Gold (OTC)'],
  },
  {
    country: 'Nigeria',
    countryCode: 'NG',
    flag: '🇳🇬',
    handles: [
      'Tunde_FX', 'Femi_Pro', 'Chidi_Tr', 'Emeka_Q', 'Obinna_X',
      'Segun_99', 'Kelechi...', 'Adebayo...',
    ],
    favs: ['US Crude (OTC)', 'Bitcoin (OTC)', 'GBP/USD (OTC)'],
  },
  {
    country: 'UK',
    countryCode: 'GB',
    flag: '🇬🇧',
    handles: [
      'Oliver_T', 'Liam_FX', 'Ethan_Q', 'Jack_OTC', 'Daniel_P...',
      'Noah_Pro', 'Harry_99', 'Mason_FX',
    ],
    favs: ['GBP/USD (OTC)', 'EUR/USD (OTC)', 'Gold (OTC)'],
  },
];

function getLocalDayKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getInitials(handle: string): string {
  const clean = handle.replace(/[^a-zA-Z0-9]/g, '');
  return (clean.slice(0, 2) || 'TR').toUpperCase();
}

export function generateRandomLeaderboardTraders(
  count: number = 20,
  excludeNames?: Set<string>
): Omit<LeaderboardTrader, 'rank'>[] {
  // Build candidate named entries excluding yesterday's names so names visibly change every 24h
  const namedCandidates: Array<{
    name: string;
    country: string;
    countryCode: CountryCode;
    flag: string;
    fav: string;
  }> = [];

  for (const pool of COUNTRY_TRADER_POOLS) {
    for (const handle of pool.handles) {
      if (excludeNames && excludeNames.has(handle)) continue;
      namedCandidates.push({
        name: handle,
        country: pool.country,
        countryCode: pool.countryCode,
        flag: pool.flag,
        fav: pool.favs[Math.floor(Math.random() * pool.favs.length)],
      });
    }
  }

  // Fisher-Yates shuffle
  for (let i = namedCandidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [namedCandidates[i], namedCandidates[j]] = [namedCandidates[j], namedCandidates[i]];
  }

  // Generate realistic Quotex-style profits: #1 between $6,200 - $8,800 descending smoothly to ~$1,050
  let currentProfit = 6200 + Math.random() * 2600;
  const usedNames = new Set<string>();
  const traders: Omit<LeaderboardTrader, 'rank'>[] = [];
  let candidateIdx = 0;

  for (let i = 0; i < count; i++) {
    // Mix ~30% authentic Quotex numeric IDs (#389984...) with named handles, avoiding rank #1/#2 numeric
    const useNumericId = i >= 2 && Math.random() < 0.32;
    let name: string;
    let country: string;
    let countryCode: CountryCode;
    let flag: string;
    let fav: string;
    let avatarVariant: LeaderboardTrader['avatarVariant'];

    if (useNumericId || candidateIdx >= namedCandidates.length) {
      const pool = COUNTRY_TRADER_POOLS[Math.floor(Math.random() * COUNTRY_TRADER_POOLS.length)];
      let numericHandle = `#${Math.floor(210000 + Math.random() * 680000)}...`;
      while (usedNames.has(numericHandle) || excludeNames?.has(numericHandle)) {
        numericHandle = `#${Math.floor(210000 + Math.random() * 680000)}...`;
      }
      name = numericHandle;
      country = pool.country;
      countryCode = pool.countryCode;
      flag = pool.flag;
      fav = pool.favs[Math.floor(Math.random() * pool.favs.length)];
      avatarVariant = Math.random() < 0.78
        ? 'default-blue'
        : AVATAR_PHOTO_VARIANTS[Math.floor(Math.random() * AVATAR_PHOTO_VARIANTS.length)];
    } else {
      const chosen = namedCandidates[candidateIdx++];
      name = chosen.name;
      country = chosen.country;
      countryCode = chosen.countryCode;
      flag = chosen.flag;
      fav = chosen.fav;
      avatarVariant = Math.random() < 0.32
        ? 'default-blue'
        : AVATAR_PHOTO_VARIANTS[Math.floor(Math.random() * AVATAR_PHOTO_VARIANTS.length)];
    }

    usedNames.add(name);

    if (i > 0) {
      const drop = 140 + Math.random() * 440;
      currentProfit = Math.max(1050 + (count - i) * 35, currentProfit - drop);
    }

    const profit = Math.round(currentProfit * 100) / 100;

    traders.push({
      id: `lb-${Date.now().toString(36)}-${i + 1}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      country,
      countryCode,
      flag,
      avatarVariant,
      avatarInitials: avatarVariant === 'default-blue' ? undefined : getInitials(name),
      profit,
      winRate: Number((81 + Math.random() * 14).toFixed(1)),
      tradesCount: Math.floor(24 + profit / 110),
      favouriteAsset: fav,
    });
  }

  traders.sort((a, b) => b.profit - a.profit);
  return traders;
}

function loadOrRotateDailyTraders(): Omit<LeaderboardTrader, 'rank'>[] {
  if (typeof window === 'undefined') {
    return generateRandomLeaderboardTraders(20);
  }

  const now = Date.now();
  const todayKey = getLocalDayKey(now);

  try {
    const rawMeta = localStorage.getItem(LEADERBOARD_STORAGE_META_KEY);
    const rawData = localStorage.getItem(LEADERBOARD_STORAGE_TRADERS_KEY);
    let previousNames: Set<string> | undefined;

    if (rawMeta && rawData) {
      const meta = JSON.parse(rawMeta) as { dayKey?: string; generatedAt?: number };
      const parsed = JSON.parse(rawData) as Omit<LeaderboardTrader, 'rank'>[];

      const isValidList = Array.isArray(parsed) && parsed.length >= 10 && Boolean(parsed[0]?.countryCode);
      const within24Hours =
        typeof meta?.generatedAt === 'number' &&
        now - meta.generatedAt >= 0 &&
        now - meta.generatedAt < TWENTY_FOUR_HOURS_MS;
      const isSameDay = meta?.dayKey === todayKey;

      if (isValidList && isSameDay && within24Hours) {
        return parsed;
      }

      if (isValidList) {
        previousNames = new Set(parsed.map((t) => t.name));
      }
    }

    const fresh = generateRandomLeaderboardTraders(20, previousNames);
    localStorage.setItem(
      LEADERBOARD_STORAGE_META_KEY,
      JSON.stringify({ dayKey: todayKey, generatedAt: now })
    );
    localStorage.setItem(LEADERBOARD_STORAGE_TRADERS_KEY, JSON.stringify(fresh));
    return fresh;
  } catch {
    return generateRandomLeaderboardTraders(20);
  }
}

/**
 * Crisp circular SVG country flags matching Quotex's dark leaderboard aesthetic
 */
const CountryFlagCircle: React.FC<{ code: CountryCode; size?: number }> = ({ code, size = 22 }) => {
  const renderFlagGraphic = () => {
    switch (code) {
      case 'PK':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="24" fill="#01411C" />
            <rect width="6.5" height="24" fill="#FFFFFF" />
            <circle cx="15.2" cy="12" r="5" fill="#FFFFFF" />
            <circle cx="16.5" cy="11.1" r="4.2" fill="#01411C" />
            <polygon
              points="17.2,8.5 17.7,9.9 19.1,9.9 18,10.8 18.4,12.1 17.2,11.3 16,12.1 16.4,10.8 15.3,9.9 16.7,9.9"
              fill="#FFFFFF"
            />
          </svg>
        );
      case 'BD':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="24" fill="#006A4E" />
            <circle cx="11" cy="12" r="5.5" fill="#F42A41" />
          </svg>
        );
      case 'IN':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="8" y="0" fill="#FF9933" />
            <rect width="24" height="8" y="8" fill="#FFFFFF" />
            <rect width="24" height="8" y="16" fill="#138808" />
            <circle cx="12" cy="12" r="2.6" fill="none" stroke="#000080" strokeWidth="1" />
            <circle cx="12" cy="12" r="0.8" fill="#000080" />
          </svg>
        );
      case 'IQ':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="8" y="0" fill="#CE1126" />
            <rect width="24" height="8" y="8" fill="#FFFFFF" />
            <rect width="24" height="8" y="16" fill="#111111" />
            <rect x="7" y="11" width="10" height="2" rx="1" fill="#007A3D" />
          </svg>
        );
      case 'BR':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="24" fill="#009C3B" />
            <polygon points="12,4 21,12 12,20 3,12" fill="#FFDF00" />
            <circle cx="12" cy="12" r="4" fill="#002776" />
            <path d="M8.5 11.4 Q12 10.2 15.5 12.6" stroke="#FFFFFF" strokeWidth="0.9" fill="none" />
          </svg>
        );
      case 'AE':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="8" y="0" fill="#00732F" />
            <rect width="24" height="8" y="8" fill="#FFFFFF" />
            <rect width="24" height="8" y="16" fill="#111111" />
            <rect width="6.5" height="24" x="0" fill="#FF0000" />
          </svg>
        );
      case 'TR':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="24" fill="#E30A17" />
            <circle cx="10.8" cy="12" r="4.8" fill="#FFFFFF" />
            <circle cx="12.1" cy="12" r="3.8" fill="#E30A17" />
            <polygon
              points="16.2,10 16.6,11.3 18,11.3 16.9,12.1 17.3,13.4 16.2,12.6 15.1,13.4 15.5,12.1 14.4,11.3 15.8,11.3"
              fill="#FFFFFF"
            />
          </svg>
        );
      case 'ID':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="12" y="0" fill="#CE1126" />
            <rect width="24" height="12" y="12" fill="#FFFFFF" />
          </svg>
        );
      case 'NG':
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="8" height="24" x="0" fill="#008751" />
            <rect width="8" height="24" x="8" fill="#FFFFFF" />
            <rect width="8" height="24" x="16" fill="#008751" />
          </svg>
        );
      case 'GB':
      default:
        return (
          <svg viewBox="0 0 24 24" className="w-full h-full">
            <rect width="24" height="24" fill="#012169" />
            <path d="M0 0 L24 24 M24 0 L0 24" stroke="#FFFFFF" strokeWidth="4" />
            <path d="M0 0 L24 24 M24 0 L0 24" stroke="#C8102E" strokeWidth="2" />
            <path d="M12 0 V24 M0 12 H24" stroke="#FFFFFF" strokeWidth="6" />
            <path d="M12 0 V24 M0 12 H24" stroke="#C8102E" strokeWidth="3.5" />
          </svg>
        );
    }
  };

  return (
    <span
      className="rounded-full overflow-hidden shrink-0 inline-flex items-center justify-center ring-1 ring-black/30 bg-[#2a2f42]"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {renderFlagGraphic()}
    </span>
  );
};

/**
 * Overlapping circular trader avatar matching Quotex's default blue silhouette & styled trader avatars
 */
const TraderAvatarCircle: React.FC<{
  variant: LeaderboardTrader['avatarVariant'];
  initials?: string;
}> = ({ variant, initials }) => {
  if (variant === 'default-blue') {
    return (
      <span
        className="w-[22px] h-[22px] -ml-1.5 rounded-full overflow-hidden shrink-0 inline-flex items-center justify-center ring-[1.5px] ring-[#1c1f2d] bg-[#dce9f9]"
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="w-full h-full">
          <rect width="24" height="24" fill="#DCE9F9" />
          <circle cx="12" cy="9.2" r="4.1" fill="#1D8FE1" />
          <path d="M4.2 22 C4.8 16.8 8 14.6 12 14.6 C16 14.6 19.2 16.8 19.8 22 Z" fill="#1D8FE1" />
        </svg>
      </span>
    );
  }

  const paletteMap: Record<Exclude<LeaderboardTrader['avatarVariant'], 'default-blue'>, string> = {
    'photo-crimson': 'from-[#f43f5e] via-[#e11d48] to-[#881337] text-white',
    'photo-slate': 'from-[#64748b] via-[#334155] to-[#0f172a] text-slate-100',
    'photo-gold': 'from-[#eab308] via-[#a16207] to-[#422006] text-amber-100',
    'photo-dark': 'from-[#475569] via-[#1e293b] to-[#020617] text-white',
    'photo-emerald': 'from-[#10b981] via-[#047857] to-[#064e3b] text-emerald-50',
  };

  return (
    <span
      className={`w-[22px] h-[22px] -ml-1.5 rounded-full overflow-hidden shrink-0 inline-flex items-center justify-center ring-[1.5px] ring-[#1c1f2d] bg-gradient-to-br ${paletteMap[variant]} text-[9px] font-bold tracking-tight`}
      aria-hidden="true"
    >
      {initials || 'TR'}
    </span>
  );
};

/**
 * 3-bar stepped podium icon for "How does this rating work?"
 */
const PodiumBarsIcon: React.FC = () => (
  <svg width="20" height="17" viewBox="0 0 20 17" fill="none" aria-hidden="true" className="shrink-0">
    {/* Left silver bar */}
    <rect x="0.5" y="5" width="5.2" height="11.5" rx="1.4" fill="#D5DCE6" />
    {/* Center tall gold bar */}
    <rect x="7.4" y="1" width="5.2" height="15.5" rx="1.4" fill="#FACC15" />
    {/* Right orange-gold bar */}
    <rect x="14.3" y="4" width="5.2" height="12.5" rx="1.4" fill="#F59E0B" />
  </svg>
);

/**
 * Metallic rank medal for Top 3, clean muted tabular number for 4+
 */
const RankIndicator: React.FC<{ rank: number }> = ({ rank }) => {
  if (rank === 1) {
    return (
      <span className="w-[22px] h-[22px] rounded-full bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#ca8a04] text-[#451a03] text-[12px] font-extrabold inline-flex items-center justify-center shadow-sm tabular-nums">
        1
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="w-[22px] h-[22px] rounded-full bg-gradient-to-b from-[#f8fafc] via-[#cbd5e1] to-[#94a3b8] text-[#1e293b] text-[12px] font-extrabold inline-flex items-center justify-center shadow-sm tabular-nums">
        2
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="w-[22px] h-[22px] rounded-full bg-gradient-to-b from-[#fed7aa] via-[#fb923c] to-[#c2410c] text-[#431407] text-[12px] font-extrabold inline-flex items-center justify-center shadow-sm tabular-nums">
        3
      </span>
    );
  }
  return (
    <span className="text-[13px] font-medium text-[#7b849b] tabular-nums">
      {rank}
    </span>
  );
};

const formatDollarProfit = (val: number): string =>
  `$${Math.max(0, val).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const LeaderboardModal: React.FC<Props> = ({
  isOpen,
  onClose,
  lang,
  closedTrades,
  currentUser,
}) => {
  const [showRatingInfo, setShowRatingInfo] = useState(false);

  // Daily auto-rotating leaderboard traders (changes automatically every 24 hours / new day)
  const [traders, setTraders] = useState<Omit<LeaderboardTrader, 'rank'>[]>(() =>
    loadOrRotateDailyTraders()
  );

  // Check for 24-hour / daily rollover whenever modal opens and every 60s in the background
  useEffect(() => {
    const syncDailyRotation = () => {
      const latest = loadOrRotateDailyTraders();
      setTraders((prev) => {
        if (prev.length === latest.length && prev[0]?.id === latest[0]?.id) {
          return prev;
        }
        return latest;
      });
    };

    if (isOpen) {
      syncDailyRotation();
    }

    const dailyCheckTimer = setInterval(syncDailyRotation, 60_000);
    return () => clearInterval(dailyCheckTimer);
  }, [isOpen]);

  // Reset info view whenever modal opens/closes & support Escape key
  useEffect(() => {
    if (!isOpen) {
      setShowRatingInfo(false);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showRatingInfo) {
          setShowRatingInfo(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, showRatingInfo, onClose]);

  // Subtle live profit updates while open (persisted within the current 24h cycle)
  useEffect(() => {
    if (!isOpen) return;
    const interval = setInterval(() => {
      setTraders((prev) => {
        if (!prev || prev.length === 0) return prev;
        const targetIdx = Math.floor(Math.random() * Math.min(prev.length, 10));
        const boost = Math.round((Math.random() * 65 + 14) * 100) / 100;
        const updated = [...prev];
        updated[targetIdx] = {
          ...updated[targetIdx],
          profit: Math.round((updated[targetIdx].profit + boost) * 100) / 100,
          tradesCount: updated[targetIdx].tradesCount + 1,
        };
        updated.sort((a, b) => b.profit - a.profit);
        try {
          localStorage.setItem(LEADERBOARD_STORAGE_TRADERS_KEY, JSON.stringify(updated));
        } catch {}
        return updated;
      });
    }, 14000);
    return () => clearInterval(interval);
  }, [isOpen]);

  // Compute current user's exact Live Account daily net profit & display handle
  const userSummary = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayTs = startOfToday.getTime();

    // Strictly include only Live Account trades settled today (exclude Demo trades & previous days)
    const seenIds = new Set<string>();
    const todaysLiveTrades: Trade[] = [];
    for (const t of closedTrades) {
      if (!t || !t.id || seenIds.has(t.id)) continue;
      const isLiveTrade = t.accountType ? t.accountType === 'live' : t.isDemo === false;
      if (!isLiveTrade) continue;
      const settledAt = t.expireTime || t.entryTime;
      if (settledAt < todayTs) continue;
      seenIds.add(t.id);
      todaysLiveTrades.push(t);
    }

    const wonProfit = todaysLiveTrades
      .filter((t) => t.status === 'WON')
      .reduce((acc, t) => {
        const profit =
          typeof t.payoutAmount === 'number' && t.payoutAmount > 0
            ? t.payoutAmount
            : Math.round(t.amount * (t.payoutPercent / 100) * 100) / 100;
        return acc + profit;
      }, 0);

    const lostAmount = todaysLiveTrades
      .filter((t) => t.status === 'LOST')
      .reduce((acc, t) => acc + Math.max(0, t.amount), 0);

    const netProfit = Math.round(Math.max(0, wonProfit - lostAmount) * 100) / 100;
    const liveWins = todaysLiveTrades.filter((t) => t.status === 'WON').length;
    const liveWinRate =
      todaysLiveTrades.length > 0 ? Math.round((liveWins / todaysLiveTrades.length) * 100) : 0;

    const rawHandle = currentUser?.email
      ? currentUser.email.split('@')[0]
      : 'Trader512';
    const displayHandle = rawHandle.startsWith('#') ? rawHandle : `#${rawHandle}`;

    return {
      handle: displayHandle,
      profit: netProfit,
      tradesCount: todaysLiveTrades.length,
      winRate: liveWinRate,
      countryCode: 'PK' as CountryCode,
    };
  }, [closedTrades, currentUser]);

  // Build sorted Top 20 leaderboard & compute real user position from Live Account daily profit
  const { topTraders, userPosition, progressPercent } = useMemo(() => {
    const baseList = [...traders].sort((a, b) => b.profit - a.profit);
    const twentiethProfit = baseList[baseList.length - 1]?.profit || 1000;

    // If user's Live Account daily profit qualifies for Top 20, insert them in their true spot
    if (userSummary.profit >= twentiethProfit && userSummary.profit > 0) {
      const userEntry: Omit<LeaderboardTrader, 'rank'> = {
        id: 'current-user',
        name: userSummary.handle,
        country: 'Pakistan',
        countryCode: userSummary.countryCode,
        flag: '🇵🇰',
        avatarVariant: 'photo-emerald',
        avatarInitials: userSummary.handle.replace(/^#/, '').slice(0, 2).toUpperCase(),
        profit: userSummary.profit,
        winRate: userSummary.winRate,
        tradesCount: userSummary.tradesCount,
        favouriteAsset: 'EUR/USD (OTC)',
        isCurrentUser: true,
      };
      const merged = [...baseList, userEntry].sort((a, b) => b.profit - a.profit);
      const ranked = merged.slice(0, 20).map((t, idx) => ({ ...t, rank: idx + 1 }));
      const myRank = merged.findIndex((t) => t.isCurrentUser) + 1;
      return {
        topTraders: ranked,
        userPosition: String(myRank),
        progressPercent: 100,
      };
    }

    // Otherwise display Top 20 traders and compute user's daily rank from their exact Live profit
    const ranked = baseList.slice(0, 20).map((t, idx) => ({ ...t, rank: idx + 1 }));
    if (userSummary.profit <= 0) {
      return {
        topTraders: ranked,
        userPosition: '—',
        progressPercent: 0,
      };
    }

    const ratio = twentiethProfit > 0 ? Math.min(1, userSummary.profit / twentiethProfit) : 0;
    const computedRank = Math.max(21, Math.round(145 - ratio * 124));

    return {
      topTraders: ranked,
      userPosition: String(computedRank),
      progressPercent: Math.min(100, Math.max(10, Math.round(ratio * 100))),
    };
  }, [traders, userSummary]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center sm:p-4 bg-black/70 backdrop-blur-[2px] animate-in fade-in duration-150 select-none"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Leader Board of the Day"
        className="w-full sm:w-[420px] h-full sm:h-[88vh] sm:max-h-[820px] bg-[#1c1f2d] sm:rounded-xl sm:border sm:border-white/[0.08] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-4 pt-4 pb-3 flex items-start justify-between shrink-0">
          <div className="flex items-start gap-2.5">
            <button
              type="button"
              onClick={() => (showRatingInfo ? setShowRatingInfo(false) : onClose())}
              className="mt-0.5 p-1 -ml-1 rounded-lg text-[#9ca3b8] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
              aria-label={showRatingInfo ? 'Back to Leader Board' : 'Close Leader Board'}
            >
              <ChevronLeft size={20} strokeWidth={2.2} />
            </button>
            <div>
              <h2 className="text-[21px] font-bold text-white tracking-tight leading-tight">
                {showRatingInfo ? 'How rating works' : 'Leader Board'}
              </h2>
              <p className="text-[13px] font-medium text-[#6c758d] mt-0.5 leading-none">
                {showRatingInfo ? 'Daily Profit Ranking' : 'of the Day'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 -mr-1 -mt-0.5 rounded-lg text-[#6c758d] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X size={20} strokeWidth={1.8} />
          </button>
        </div>

        {showRatingInfo ? (
          /* Rating Info View */
          <div className="flex-1 overflow-y-auto px-4 pb-5 pt-1 space-y-4">
            <div className="bg-[#25293a] rounded-lg p-4 space-y-3 border border-white/[0.04]">
              <div className="flex items-center gap-2.5">
                <PodiumBarsIcon />
                <h3 className="text-[15px] font-semibold text-white">
                  Daily Leader Board Rules
                </h3>
              </div>
              <p className="text-[13px] text-[#a5aec4] leading-relaxed">
                The Leader Board ranks traders strictly by their net profit earned on their Live Account during the current trading day. Demo Account trades are not included.
              </p>
              <div className="h-px bg-white/[0.06]" />
              <ul className="space-y-2.5 text-[13px] text-[#c3cadc]">
                <li className="flex items-start gap-2.5">
                  <span className="text-[#0faf59] font-bold tabular-nums">1.</span>
                  <span>
                    Positions update automatically in real time as your winning trades close.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-[#0faf59] font-bold tabular-nums">2.</span>
                  <span>
                    Rankings reset every 24 hours at 00:00 UTC for a fresh daily competition.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-[#0faf59] font-bold tabular-nums">3.</span>
                  <span>
                    The top 20 traders of the day are featured on the main Leader Board list.
                  </span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={() => setShowRatingInfo(false)}
              className="w-full py-3 px-4 rounded-lg bg-[#1f2c46] hover:bg-[#263656] text-[#3b82f6] text-[13.5px] font-semibold transition-colors cursor-pointer"
            >
              Back to Leader Board
            </button>
          </div>
        ) : (
          /* Main Leader Board View */
          <>
            {/* Top Pinned Section: Current User Card + Info Button */}
            <div className="px-4 pb-3 shrink-0 space-y-2.5">
              {/* Current User Position Card */}
              <div className="bg-[#25293a] rounded-lg px-3.5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CountryFlagCircle code={userSummary.countryCode} size={22} />
                    <span className="text-[15px] font-medium text-[#e6e9f2] truncate">
                      {userSummary.handle}
                    </span>
                  </div>
                  <span className="text-[15.5px] font-bold text-[#0faf59] tabular-nums shrink-0">
                    {formatDollarProfit(userSummary.profit)}
                  </span>
                </div>

                {/* Crisp Emerald Horizontal Progress Bar */}
                <div className="w-full h-[2.5px] bg-[#33384d] rounded-full overflow-hidden mt-2.5 mb-2.5">
                  <div
                    className="h-full bg-[#0faf59] rounded-full transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>

                <div className="flex items-center gap-1.5 text-[12.5px]">
                  <span className="text-[#7b849b] font-medium">Your position:</span>
                  <span className="text-white font-bold tabular-nums">{userPosition}</span>
                </div>
              </div>

              {/* "How does this rating work?" Action Button */}
              <button
                type="button"
                onClick={() => setShowRatingInfo(true)}
                className="w-full py-3 px-4 rounded-lg bg-[#1e2a44] hover:bg-[#243354] border border-[#2a395c]/50 flex items-center justify-center gap-2.5 transition-colors cursor-pointer active:scale-[0.99]"
              >
                <PodiumBarsIcon />
                <span className="text-[13.5px] font-semibold text-[#3b82f6]">
                  How does this rating work?
                </span>
              </button>
            </div>

            {/* Scrollable Traders List */}
            <div className="flex-1 overflow-y-auto px-4 pb-4">
              <div className="divide-y divide-white/[0.06]">
                {topTraders.map((trader) => (
                  <div
                    key={trader.id}
                    className={`py-3.5 flex items-center justify-between gap-3 transition-colors ${
                      trader.isCurrentUser
                        ? 'bg-[#0faf59]/[0.08] -mx-2 px-2 rounded-lg'
                        : 'hover:bg-white/[0.02]'
                    }`}
                  >
                    {/* Left: Rank + Overlapping Flag/Avatar + Name */}
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-6 flex items-center justify-center shrink-0">
                        <RankIndicator rank={trader.rank} />
                      </div>

                      <div className="flex items-center shrink-0">
                        <CountryFlagCircle code={trader.countryCode} size={22} />
                        <TraderAvatarCircle
                          variant={trader.avatarVariant}
                          initials={trader.avatarInitials}
                        />
                      </div>

                      <span
                        className={`text-[14px] font-medium truncate ml-0.5 ${
                          trader.isCurrentUser ? 'text-white font-semibold' : 'text-[#e2e6f0]'
                        }`}
                      >
                        {trader.name}
                      </span>
                    </div>

                    {/* Right: Green Profit Value */}
                    <span className="text-[14.5px] font-semibold text-[#0faf59] tabular-nums shrink-0">
                      {formatDollarProfit(trader.profit)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
