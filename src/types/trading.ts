export type AssetCategory = 'currencies' | 'crypto' | 'commodities' | 'indices';

export interface Asset {
  id: string;
  name: string;
  symbol: string;
  category: AssetCategory;
  payout: number; // e.g. 87 for 87%
  basePrice: number;
  decimals: number;
  isOtc?: boolean;
  volatility: number;
}

export interface Candle {
  time: number; // timestamp ms
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type ChartType = 'candles' | 'heikin_ashi' | 'bars' | 'area';
export type TradeDirection = 'UP' | 'DOWN';

export type TradeStatus = 'ACTIVE' | 'WON' | 'LOST' | 'TIE';

export interface Trade {
  id: string;
  assetId: string;
  assetName: string;
  direction: TradeDirection;
  amount: number;
  payoutPercent: number;
  entryPrice: number;
  entryTime: number;
  durationSeconds: number;
  expireTime: number;
  closePrice?: number;
  status: TradeStatus;
  payoutAmount: number; // profit if won, 0 if lost, amount if tie
  accountType?: 'demo' | 'live';
  isDemo?: boolean;
}

export interface IndicatorConfig {
  sma: { enabled: boolean; period: number; color: string };
  ema: { enabled: boolean; period: number; color: string };
  bollinger: { enabled: boolean; period: number; stdDev: number; color: string };
  rsi: { enabled: boolean; period: number };
  macd: { enabled: boolean; fast: number; slow: number; signal: number };
}

export interface Signal {
  id: string;
  assetId: string;
  direction: TradeDirection;
  timeframe: string;
  confidence: number;
  strategy: string;
  generatedAt: number;
}

export type DepositStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type ReviewSource = 'ADMIN_PANEL' | 'EMAIL_LINK' | 'EMAIL_REPLY' | 'ADMIN_PORTAL';

export interface AiVerificationResult {
  isValid: boolean;
  isPaymentVisible: boolean;
  isTimeValid: boolean;
  extractedAmount?: number | null;
  extractedCurrency?: string | null;
  extractedTxId?: string | null;
  extractedDateTime?: string | null;
  confidenceScore: number;
  status: 'APPROVED' | 'REJECTED' | 'MANUAL_REVIEW';
  reasonUrdu: string;
  reasonEnglish: string;
}

export interface DepositRequest {
  id: string;
  userId?: string;
  userEmail?: string;
  amount: number;
  bonusPercent?: number;
  bonusAmount?: number;
  totalCreditAmount?: number;
  txId: string;
  method: string;
  methodId: string;
  time: number;
  status: DepositStatus;
  reviewedAt?: number;
  reviewedBy?: string;
  reviewedVia?: ReviewSource | 'AI_SCREENSHOT_VERIFIER';
  note?: string;
  emailSentTo?: string;
  screenshotUrl?: string;
  screenshotData?: string;
  aiVerification?: AiVerificationResult;
  credited?: boolean;
}

export type WithdrawalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface WithdrawalRequest {
  id: string;
  userId?: string;
  userEmail?: string;
  amount: number;
  method: string;
  methodId: string;
  destinationAccount: string;
  accountTitle?: string;
  time: number;
  status: WithdrawalStatus;
  reviewedAt?: number;
  cancelledAt?: number;
  note?: string;
}

export type UserRole = 'CUSTOMER' | 'ADMIN';

export interface UserPersonalProfile {
  nickname?: string;
  firstName?: string;
  lastName?: string;
  dateOfBirth?: string;
  country?: string;
  address?: string;
  avatarDataUrl?: string;
  emailVerified?: boolean;
}

export interface UserAccount {
  id: string;
  email: string;
  role: UserRole;
  currency: 'USD' | 'PKR' | 'EUR';
  registeredAt: number;
  lastLoginAt: number;
  token?: string;
  profile?: UserPersonalProfile;
}

export interface AdminActivityLog {
  id: string;
  timestamp: number;
  adminEmail: string;
  action: 'DEPOSIT_APPROVED' | 'DEPOSIT_REJECTED' | 'ADMIN_LOGIN' | 'BALANCE_ADJUSTED';
  targetDepositId?: string;
  targetUserId?: string;
  targetUserEmail?: string;
  amount?: number;
  previousBalance?: number;
  newBalance?: number;
  details: string;
  ip?: string;
}
