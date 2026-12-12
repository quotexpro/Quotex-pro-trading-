import React, { useState } from 'react';
import {
  X,
  CheckCircle2,
  ShieldCheck,
  ArrowUpCircle,
  Copy,
  Check,
  AlertTriangle,
  Lock,
  History as HistoryIcon,
  Loader2,
  Sparkles,
  Mail,
  Upload,
  Camera,
  Trash2,
  Eye,
  Undo2,
  Clock,
  RefreshCw,
  Globe,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Flame,
  Wallet,
  CreditCard,
  Hexagon,
} from 'lucide-react';
import { Language } from '../utils/i18n';
import { DepositRequest, AiVerificationResult, WithdrawalRequest } from '../types/trading';
import { MERCHANT_EMAIL } from '../utils/emailOrderService';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  onSubmitDepositRequest: (
    amount: number,
    txId: string,
    method: string,
    methodId: string,
    screenshotData?: string,
    aiVerification?: AiVerificationResult,
    bonusPercent?: number
  ) => void | Promise<void>;
  onWithdrawSuccess?: (amount: number) => void;
  onRequestWithdrawal: (
    amount: number,
    method: string,
    methodId: string,
    destinationAccount: string,
    accountTitle?: string
  ) => void;
  onCancelWithdrawal: (withdrawalId: string) => void;
  withdrawals: WithdrawalRequest[];
  currentBalance: number;
  isLiveBalanceLoaded?: boolean;
  pendingDepositsTotal?: number;
  depositRequests: DepositRequest[];
  onOpenMerchantPortal?: () => void;
  onApproveDeposit?: (requestId: string) => Promise<void> | void;
  isAdmin?: boolean;
  pendingRequestsCount?: number;
  onRefreshData?: () => void;
  initialTab?: 'deposit' | 'withdraw' | 'history';
}

type PaymentMethodId =
  | 'binance'
  | 'easypaisa_p2c'
  | 'usdt_bep20'
  | 'usdt'
  | 'jazzcash_p2c'
  | 'jazzcash'
  | 'bybit'
  | 'ton'
  | 'sadapay'
  | 'nayapay'
  | 'bank_ibft'
  | 'meezan'
  | 'hbl';

type CategoryTab = 'popular' | 'epay' | 'banks' | 'crypto';

interface PaymentMethodItem {
  id: PaymentMethodId;
  name: string;
  minDisplay: string;
  minAmount: number;
  categories: CategoryTab[];
  isLocked: boolean;
  lockedReason?: string;
}

const REGIONS = [
  'Pakistan',
  'India',
  'United Arab Emirates',
  'United Kingdom',
  'United States',
  'Global (All Regions)',
];

const PAYMENT_METHODS: PaymentMethodItem[] = [
  {
    id: 'binance',
    name: 'Binance Pay',
    minDisplay: 'Min. $10.00',
    minAmount: 10,
    categories: ['popular', 'crypto'],
    isLocked: false,
  },
  {
    id: 'easypaisa_p2c',
    name: 'Easypaisa (P2C)',
    minDisplay: 'Min. $10.00',
    minAmount: 10,
    categories: ['popular', 'epay'],
    isLocked: false,
  },
  {
    id: 'usdt_bep20',
    name: 'USDT (BEP-20)',
    minDisplay: 'Min. $20.00',
    minAmount: 20,
    categories: ['popular', 'crypto'],
    isLocked: true,
    lockedReason:
      'USDT (BEP-20) is currently Payment Pending. Please select USDT (TRC-20), Binance Pay, Easypaisa, or JazzCash.',
  },
  {
    id: 'usdt',
    name: 'USDT (TRC-20)',
    minDisplay: 'Min. $15.00',
    minAmount: 10,
    categories: ['popular', 'crypto'],
    isLocked: false,
  },
  {
    id: 'jazzcash_p2c',
    name: 'Jazzcash (P2C)',
    minDisplay: 'Min. $10.00',
    minAmount: 10,
    categories: ['popular', 'epay'],
    isLocked: false,
  },
  {
    id: 'jazzcash',
    name: 'JazzCash',
    minDisplay: 'Min. $10.00',
    minAmount: 10,
    categories: ['popular', 'epay'],
    isLocked: false,
  },
  {
    id: 'bybit',
    name: 'Bybit Pay',
    minDisplay: 'Min. $10.00',
    minAmount: 10,
    categories: ['popular', 'crypto'],
    isLocked: true,
    lockedReason:
      'Bybit Pay is currently Payment Pending. Please use Binance Pay or USDT (TRC-20).',
  },
  {
    id: 'ton',
    name: 'The Open Network (TON)',
    minDisplay: 'Min. $15.00',
    minAmount: 15,
    categories: ['popular', 'crypto'],
    isLocked: true,
    lockedReason:
      'The Open Network (TON) is currently Payment Pending. Please use Binance Pay or USDT (TRC-20).',
  },
  {
    id: 'sadapay',
    name: 'SadaPay',
    minDisplay: 'Min. $10.00',
    minAmount: 10,
    categories: ['epay'],
    isLocked: true,
    lockedReason:
      'SadaPay is currently Payment Pending. Please use Binance Pay or USDT (TRC-20).',
  },
  {
    id: 'nayapay',
    name: 'NayaPay',
    minDisplay: 'Min. $10.00',
    minAmount: 10,
    categories: ['epay'],
    isLocked: true,
    lockedReason:
      'NayaPay is currently Payment Pending. Please use Binance Pay or USDT (TRC-20).',
  },
  {
    id: 'bank_ibft',
    name: 'Bank Transfer (IBFT)',
    minDisplay: 'Min. $20.00',
    minAmount: 20,
    categories: ['banks'],
    isLocked: true,
    lockedReason:
      'Bank Transfer (IBFT) is currently Payment Pending. Please use Binance Pay or USDT (TRC-20).',
  },
  {
    id: 'meezan',
    name: 'Meezan Bank',
    minDisplay: 'Min. $20.00',
    minAmount: 20,
    categories: ['banks'],
    isLocked: true,
    lockedReason:
      'Meezan Bank transfer is currently Payment Pending. Please use Binance Pay or USDT (TRC-20).',
  },
  {
    id: 'hbl',
    name: 'HBL Direct Transfer',
    minDisplay: 'Min. $20.00',
    minAmount: 20,
    categories: ['banks'],
    isLocked: true,
    lockedReason:
      'HBL Direct Transfer is currently Payment Pending. Please use Binance Pay or USDT (TRC-20).',
  },
];

const WITHDRAW_METHODS: Array<{
  id: 'binance' | 'usdt' | 'jazzcash' | 'easypaisa' | 'upi';
  name: string;
  brandId: PaymentMethodId;
  isLocked: boolean;
  lockedReason?: string;
}> = [
  {
    id: 'binance',
    name: 'Binance Pay',
    brandId: 'binance',
    isLocked: false,
  },
  {
    id: 'usdt',
    name: 'USDT (TRC-20)',
    brandId: 'usdt',
    isLocked: false,
  },
  {
    id: 'jazzcash',
    name: 'JazzCash',
    brandId: 'jazzcash',
    isLocked: true,
    lockedReason:
      'JazzCash withdrawal gateway is currently Payment Pending. Please select Binance Pay or USDT (TRC-20).',
  },
  {
    id: 'easypaisa',
    name: 'Easypaisa',
    brandId: 'easypaisa_p2c',
    isLocked: true,
    lockedReason:
      'Easypaisa withdrawal gateway is currently Payment Pending. Please select Binance Pay or USDT (TRC-20).',
  },
];

/** Crisp domain-accurate SVG brand marks matching the Quotex Deposit list */
const PaymentMethodIcon: React.FC<{ id: PaymentMethodId }> = ({ id }) => {
  switch (id) {
    case 'binance':
      return (
        <svg viewBox="0 0 40 40" className="w-10 h-10 shrink-0" aria-hidden="true">
          <g fill="#F3BA2F">
            <polygon points="20,5 25.5,10.5 22.8,13.2 20,10.4 17.2,13.2 14.5,10.5" />
            <polygon points="20,35 14.5,29.5 17.2,26.8 20,29.6 22.8,26.8 25.5,29.5" />
            <polygon points="5,20 10.5,14.5 13.2,17.2 10.4,20 13.2,22.8 10.5,25.5" />
            <polygon points="35,20 29.5,25.5 26.8,22.8 29.6,20 26.8,17.2 29.5,14.5" />
            <polygon points="20,15.5 24.5,20 20,24.5 15.5,20" />
          </g>
        </svg>
      );

    case 'easypaisa_p2c':
      return (
        <svg viewBox="0 0 40 40" className="w-10 h-10 shrink-0" aria-hidden="true">
          <rect x="2" y="2" width="36" height="36" rx="10" fill="#23272F" />
          <path
            d="M11 24.5C13.8 29.5 26.2 29.5 29 24.5"
            fill="none"
            stroke="#00B14F"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <path
            d="M13 18.5C13 14.2 16 11.5 20 11.5C24.2 11.5 27 14 27 17.6C27 19.6 25.5 20.8 23.2 20.8H16.8"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          <circle cx="15.5" cy="18.2" r="1.5" fill="#FFFFFF" />
        </svg>
      );

    case 'usdt_bep20':
      return (
        <svg viewBox="0 0 44 36" className="w-10 h-9 shrink-0" aria-hidden="true">
          <circle cx="15" cy="18" r="11" fill="#26A17B" />
          <path
            d="M10.5 13.5H19.5V15.8H16.2V17.4C18.3 17.5 19.8 18 19.8 18.7C19.8 19.4 18.3 19.9 16.2 20V24H13.8V20C11.7 19.9 10.2 19.4 10.2 18.7C10.2 18 11.7 17.5 13.8 17.4V15.8H10.5V13.5Z"
            fill="#FFFFFF"
          />
          <circle cx="30" cy="18" r="10.5" fill="#FFFFFF" stroke="#E5E7EB" strokeWidth="1" />
          <g fill="#F3BA2F" transform="translate(22, 10) scale(0.4)">
            <polygon points="20,5 26,11 23,14 20,11 17,14 14,11" />
            <polygon points="20,35 14,29 17,26 20,29 23,26 26,29" />
            <polygon points="5,20 11,14 14,17 11,20 14,23 11,26" />
            <polygon points="35,20 29,26 26,23 29,20 26,17 29,14" />
            <polygon points="20,15.5 24.5,20 20,24.5 15.5,20" />
          </g>
        </svg>
      );

    case 'usdt':
      return (
        <svg viewBox="0 0 44 36" className="w-10 h-9 shrink-0" aria-hidden="true">
          <circle cx="15" cy="18" r="11" fill="#26A17B" />
          <path
            d="M10.5 13.5H19.5V15.8H16.2V17.4C18.3 17.5 19.8 18 19.8 18.7C19.8 19.4 18.3 19.9 16.2 20V24H13.8V20C11.7 19.9 10.2 19.4 10.2 18.7C10.2 18 11.7 17.5 13.8 17.4V15.8H10.5V13.5Z"
            fill="#FFFFFF"
          />
          <circle cx="30" cy="18" r="10.5" fill="#EF0027" />
          <polygon
            points="24.8,13.8 35.6,15.4 30.2,24.8"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <polyline
            points="24.8,13.8 30.8,17.2 35.6,15.4"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.2"
          />
          <line x1="30.8" y1="17.2" x2="30.2" y2="24.8" stroke="#FFFFFF" strokeWidth="1.2" />
        </svg>
      );

    case 'jazzcash_p2c':
    case 'jazzcash':
      return (
        <svg viewBox="0 0 40 40" className="w-10 h-10 shrink-0" aria-hidden="true">
          <path
            d="M7 9.5C14 9.5 19.5 14 19.5 20C19.5 26 14 30.5 7 30.5C11.5 27.5 13.2 24 13.2 20C13.2 16 11.5 12.5 7 9.5Z"
            fill="#F9B000"
          />
          <path
            d="M33 9.5C26 9.5 20.5 14 20.5 20C20.5 26 26 30.5 33 30.5C28.5 27.5 26.8 24 26.8 20C26.8 16 28.5 12.5 33 9.5Z"
            fill="#D71920"
          />
          <path
            d="M15 11.2C20.5 13.5 23 16.5 23 20C23 23.5 20.5 26.5 15 28.8C17.8 25.5 18.8 22.8 18.8 20C18.8 17.2 17.8 14.5 15 11.2Z"
            fill="#E31E24"
          />
        </svg>
      );

    case 'bybit':
      return (
        <svg viewBox="0 0 40 40" className="w-10 h-10 shrink-0" aria-hidden="true">
          <rect x="2" y="2" width="36" height="36" rx="9" fill="#17181E" />
          <text
            x="6.5"
            y="24"
            fill="#FFFFFF"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="800"
            fontSize="10.2"
            letterSpacing="-0.3"
          >
            BYB
          </text>
          <rect x="26.2" y="13.5" width="2.1" height="7" rx="0.5" fill="#F7A600" />
          <text
            x="29.4"
            y="24"
            fill="#FFFFFF"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="800"
            fontSize="10.2"
          >
            T
          </text>
        </svg>
      );

    case 'ton':
      return (
        <svg viewBox="0 0 40 40" className="w-10 h-10 shrink-0" aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="#0098EA" />
          <path
            d="M12.8 14.2H27.2C28.3 14.2 29 15.4 28.4 16.4L21.1 28.4C20.6 29.2 19.4 29.2 18.9 28.4L11.6 16.4C11 15.4 11.7 14.2 12.8 14.2Z"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <line x1="20" y1="14.5" x2="20" y2="28" stroke="#FFFFFF" strokeWidth="2.1" />
        </svg>
      );

    case 'sadapay':
      return (
        <svg viewBox="0 0 40 40" className="w-10 h-10 shrink-0" aria-hidden="true">
          <rect x="2" y="2" width="36" height="36" rx="9" fill="#0F9D8A" />
          <path
            d="M14 23.5C15.5 26 18.5 27 21.5 26C24.5 25 26 22.5 24.5 20.5C23 18.5 16.5 19.5 15.5 17C14.5 14.8 16.5 12.8 19.8 12.8C22.2 12.8 24.2 13.8 25.3 15.5"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'nayapay':
      return (
        <svg viewBox="0 0 40 40" className="w-10 h-10 shrink-0" aria-hidden="true">
          <rect x="2" y="2" width="36" height="36" rx="9" fill="#FF6B35" />
          <path
            d="M13 27V13L27 27V13"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 40 40" className="w-10 h-10 shrink-0" aria-hidden="true">
          <rect x="2" y="2" width="36" height="36" rx="9" fill="#1E293B" />
          <path
            d="M10 17L20 11L30 17M12 26H28M14 17V25M20 17V25M26 17V25"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
};

export const DepositModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onSubmitDepositRequest,
  onRequestWithdrawal,
  onCancelWithdrawal,
  withdrawals,
  currentBalance,
  isLiveBalanceLoaded = true,
  pendingDepositsTotal = 0,
  depositRequests,
  onOpenMerchantPortal,
  onApproveDeposit,
  isAdmin = false,
  pendingRequestsCount = 0,
  onRefreshData,
  initialTab = 'deposit',
}) => {
  const [tab, setTab] = useState<'deposit' | 'withdraw' | 'history'>(initialTab);
  const [historySubTab, setHistorySubTab] = useState<'all' | 'withdrawals' | 'deposits'>('all');

  // Quotex Deposit List UI State
  const [depositStep, setDepositStep] = useState<'list' | 'checkout'>('list');
  const [selectedRegion, setSelectedRegion] = useState<string>('Pakistan');
  const [isRegionMenuOpen, setIsRegionMenuOpen] = useState<boolean>(false);
  const [activeCategory, setActiveCategory] = useState<CategoryTab>('popular');

  const pendingDeposits = depositRequests.filter((d) => d.status === 'PENDING');

  // Auto-refresh deposits & withdrawals data whenever modal opens and reset to Quotex deposit list
  React.useEffect(() => {
    setShowMinWithdrawWarning(false);
    setWithdrawError(null);
    setScreenshotError(null);
    setIsVerifying(false);
    setIsScanning(false);
    setIsRegionMenuOpen(false);
    if (isOpen) {
      setTab(initialTab);
      setHistorySubTab('all');
      setDepositStep('list');
      setIsPaymentDetailsRevealed(false);
      setActiveCategory('popular');
      if (onRefreshData) onRefreshData();
    }
  }, [isOpen, initialTab]);

  // Deposit States (Minimum $10)
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodId>('binance');
  const [depositAmountInput, setDepositAmountInput] = useState<string>('10');
  const [isPaymentDetailsRevealed, setIsPaymentDetailsRevealed] = useState<boolean>(false);
  const parsedDepositAmount = parseFloat(depositAmountInput);
  const depositAmount = Number.isFinite(parsedDepositAmount) ? parsedDepositAmount : 0;
  const [applyDepositBonus, setApplyDepositBonus] = useState<boolean>(true);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const screenshotBoxRef = React.useRef<HTMLDivElement | null>(null);

  const safeDepositAmt = Number.isFinite(depositAmount) && depositAmount > 0 ? depositAmount : 0;
  const computedBonusAmount = applyDepositBonus ? Math.round(safeDepositAmt * 100) / 100 : 0;
  const computedTotalCredit = Math.round((safeDepositAmt + computedBonusAmount) * 100) / 100;

  // Screenshot Upload states
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);
  const [screenshotName, setScreenshotName] = useState<string | null>(null);
  const [screenshotSize, setScreenshotSize] = useState<string | null>(null);
  const [screenshotError, setScreenshotError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState<boolean>(false);

  // Withdrawal States (Minimum $50, Immediate PENDING, Cancel Option)
  const [withdrawMethod, setWithdrawMethod] = useState<'binance' | 'usdt' | 'jazzcash' | 'easypaisa' | 'upi'>('binance');
  const [withdrawAmountInput, setWithdrawAmountInput] = useState<string>('');
  const [withdrawDestAccount, setWithdrawDestAccount] = useState<string>('');
  const [withdrawAccountTitle, setWithdrawAccountTitle] = useState<string>('');
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [showMinWithdrawWarning, setShowMinWithdrawWarning] = useState<boolean>(false);
  const minWithdrawWarningRef = React.useRef<HTMLParagraphElement | null>(null);

  const parsedWithdrawAmount = parseFloat(withdrawAmountInput);
  const withdrawAmount = Number.isFinite(parsedWithdrawAmount) ? parsedWithdrawAmount : 0;

  if (!isOpen) return null;

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(label);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const compressImage = (file: File): Promise<{ dataUrl: string; sizeKB: number }> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Image read failed'));
      reader.onload = (e) => {
        const raw = e.target?.result as string;
        if (!raw) {
          reject(new Error('Empty image data'));
          return;
        }
        const img = new Image();
        img.onload = () => {
          try {
            const maxDimension = 760;
            let width = img.width;
            let height = img.height;
            if (width > maxDimension || height > maxDimension) {
              if (width > height) {
                height = Math.round((height * maxDimension) / width);
                width = maxDimension;
              } else {
                width = Math.round((width * maxDimension) / height);
                height = maxDimension;
              }
            }
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve({ dataUrl: raw, sizeKB: Math.round(file.size / 1024) });
              return;
            }
            ctx.drawImage(img, 0, 0, width, height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.68);
            const sizeKB = Math.round((dataUrl.length * 3) / 4 / 1024);
            resolve({ dataUrl, sizeKB });
          } catch {
            resolve({ dataUrl: raw, sizeKB: Math.round(file.size / 1024) });
          }
        };
        img.onerror = () => {
          resolve({ dataUrl: raw, sizeKB: Math.round(file.size / 1024) });
        };
        img.src = raw;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setScreenshotError('Please upload an image file only (JPG, PNG, WEBP).');
      return;
    }

    setScreenshotError(null);
    setScreenshotName(file.name);
    setIsScanning(true);

    try {
      const { dataUrl, sizeKB } = await compressImage(file);
      setScreenshotPreview(dataUrl);
      setScreenshotSize(`${sizeKB} KB (Optimized)`);
    } catch {
      const reader = new FileReader();
      reader.onload = () => {
        setScreenshotPreview(reader.result as string);
        setScreenshotSize(`${(file.size / 1024).toFixed(1)} KB`);
      };
      reader.readAsDataURL(file);
    } finally {
      setIsScanning(false);
    }
  };

  const currentMethodObj = PAYMENT_METHODS.find((m) => m.id === selectedMethod) || PAYMENT_METHODS[0];
  const isSelectedLocked = currentMethodObj.isLocked;

  const currentWithdrawMethodObj = WITHDRAW_METHODS.find((m) => m.id === withdrawMethod);
  const isWithdrawLocked = currentWithdrawMethodObj?.isLocked || false;

  const pendingWithdrawals = withdrawals.filter((w) => w.status === 'PENDING');

  const popularMethods = PAYMENT_METHODS.filter((m) => m.categories.includes('popular'));
  const epayMethods = PAYMENT_METHODS.filter((m) => m.categories.includes('epay'));
  const cryptoMethods = PAYMENT_METHODS.filter((m) => m.categories.includes('crypto'));
  const bankMethods = PAYMENT_METHODS.filter((m) => m.categories.includes('banks'));

  const handleSelectMethodRow = (method: PaymentMethodItem) => {
    setSelectedMethod(method.id);
    setScreenshotError(null);
    setStatusMsg(null);
    setIsPaymentDetailsRevealed(false);
    setDepositStep('checkout');
  };

  const handleRevealPaymentDetails = () => {
    if (isSelectedLocked) {
      setStatusMsg('This gateway is currently Payment Pending. Please select Binance Pay or USDT (TRC-20).');
      return;
    }

    if (!Number.isFinite(depositAmount) || depositAmount < 10) {
      const minMsg = 'Minimum deposit amount is $10. Please enter at least $10.';
      setScreenshotError(minMsg);
      setStatusMsg(minMsg);
      return;
    }

    setScreenshotError(null);
    setStatusMsg(null);
    setIsPaymentDetailsRevealed(true);
  };

  const handleDepositAction = async () => {
    if (isSelectedLocked) {
      setStatusMsg('This gateway is currently Payment Pending. Please select Binance Pay or USDT (TRC-20).');
      return;
    }

    // 1. Minimum Deposit Check: $10
    if (!Number.isFinite(depositAmount) || depositAmount < 10) {
      const minMsg = 'Minimum deposit amount is $10. Please enter at least $10.';
      setScreenshotError(minMsg);
      setStatusMsg(minMsg);
      return;
    }

    if (isScanning) {
      setStatusMsg('Compressing screenshot, please wait a moment...');
      return;
    }

    // 2. Mandatory Screenshot Check
    if (!screenshotPreview) {
      const shotMsg = 'Payment screenshot is mandatory. Please upload your payment slip screenshot first.';
      setScreenshotError(shotMsg);
      setStatusMsg(shotMsg);
      requestAnimationFrame(() => {
        screenshotBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }
    setScreenshotError(null);

    setIsVerifying(true);
    setStatusMsg('Submitting deposit request...');

    // Auto-generate unique order reference ID for deposit tracking
    const finalTid = `TID-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    const activeBonusPercent = applyDepositBonus ? 100 : 0;
    try {
      await onSubmitDepositRequest(
        depositAmount,
        finalTid,
        currentMethodObj.name,
        selectedMethod,
        screenshotPreview,
        undefined,
        activeBonusPercent
      );
    } catch (err: any) {
      setIsVerifying(false);
      setIsScanning(false);
      const errMsg = err?.message || 'Deposit failed. Please check your details and try again.';
      setStatusMsg(`Error: ${errMsg}`);
      return;
    }

    setIsVerifying(false);
    setIsScanning(false);

    setStatusMsg(
      activeBonusPercent > 0
        ? `Deposit ($${depositAmount.toLocaleString()} + 100% Bonus = $${computedTotalCredit.toLocaleString()}) submitted. Status: PENDING Admin Approval.`
        : `Deposit request ($${depositAmount.toLocaleString()}) submitted. Status: PENDING Admin Approval.`
    );

    setTab('history');
    setHistorySubTab('all');
    setDepositStep('list');
    setScreenshotPreview(null);

    setTimeout(() => {
      setStatusMsg(null);
    }, 4500);
  };

  const handleWithdrawAction = () => {
    if (isWithdrawLocked) {
      setShowMinWithdrawWarning(false);
      setWithdrawError('Selected gateway is currently Payment Pending. Please choose Binance Pay or USDT (TRC-20).');
      return;
    }

    // 1. Minimum Withdrawal Limit Check: $50 (shown only after clicking Withdraw)
    if (!Number.isFinite(parsedWithdrawAmount) || parsedWithdrawAmount < 50) {
      setShowMinWithdrawWarning(true);
      setWithdrawError(null);
      requestAnimationFrame(() => {
        minWithdrawWarningRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }

    setShowMinWithdrawWarning(false);

    // 2. Balance Check
    if (withdrawAmount > currentBalance) {
      setWithdrawError(`Insufficient balance. You only have $${currentBalance.toFixed(2)} in your Live Account.`);
      return;
    }

    // 3. Destination Account Check
    const trimmedDest = withdrawDestAccount.trim();
    if (!trimmedDest) {
      setWithdrawError('Please enter your destination account number or wallet address.');
      return;
    }

    setWithdrawError(null);

    onRequestWithdrawal(
      withdrawAmount,
      currentWithdrawMethodObj?.name || 'Binance Pay',
      withdrawMethod,
      trimmedDest,
      withdrawAccountTitle.trim() || undefined
    );

    setStatusMsg(
      `Withdrawal of $${withdrawAmount.toLocaleString()} submitted and is now PENDING. You can cancel anytime to resume trading.`
    );

    setWithdrawAmountInput('');
    setWithdrawDestAccount('');
    setWithdrawAccountTitle('');

    setTimeout(() => {
      setStatusMsg(null);
    }, 4500);
  };

  const handleCancelClick = (w: WithdrawalRequest) => {
    onCancelWithdrawal(w.id);
    setStatusMsg(
      `Withdrawal cancelled. $${w.amount.toLocaleString()} refunded to your Live Account.`
    );
    setTimeout(() => setStatusMsg(null), 3500);
  };

  const trc20Address = 'TJURveGCA4cxyFWmzyeY1g6CZaBQPxGDUx';
  const binancePayId = '1141707073';
  const binanceMerchantName = 'quotexpro';
  const binanceQrSrc = '/assets/aistudio/qr-image-1797065485937_ee4d18a5.png';
  const localMerchantTillId = '984317557';
  const localMerchantName = 'Danish Shop';
  const localMerchantQrSrc = '/assets/aistudio/IMG-20261031-WA0020_a4c16ee3.jpg';

  const renderMethodCard = (method: PaymentMethodItem) => (
    <button
      key={method.id}
      type="button"
      onClick={() => handleSelectMethodRow(method)}
      className="w-full bg-white hover:bg-[#f2f5f9] active:scale-[0.995] rounded-[10px] px-3.5 py-3 flex items-center justify-between gap-3 transition-all duration-150 cursor-pointer text-left shadow-sm"
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="w-10 h-10 flex items-center justify-center shrink-0">
          <PaymentMethodIcon id={method.id} />
        </div>
        <div className="min-w-0">
          <div className="text-[15px] font-semibold text-[#1e2433] leading-snug truncate">
            {method.name}
          </div>
          <div className="text-[12px] text-[#8d95a6] font-normal tabular-nums mt-0.5">
            {method.minDisplay}
          </div>
        </div>
      </div>
      <ChevronRight size={18} className="text-[#9ca3af] shrink-0" />
    </button>
  );

  const formatQuotexDateTime = (ts: number) => {
    const d = new Date(ts);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}, ${pad(
      d.getHours()
    )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  };

  const formatQuotexTxId = (rawId: string, time: number, kind: 'payout' | 'deposit') => {
    const digitsOnly = (rawId || '').replace(/\D/g, '');
    if (digitsOnly.length >= 9 && digitsOnly.length <= 12) {
      return digitsOnly;
    }
    let hash = 0;
    const seed = `${rawId || ''}_${time || 0}_${kind}`;
    for (let i = 0; i < seed.length; i++) {
      hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
    }
    const suffix = String(hash).padStart(7, '0').slice(0, 7);
    if (kind === 'payout') {
      return `4074${suffix}`;
    }
    return `135${suffix.slice(0, 6)}`;
  };

  type UnifiedTxRow =
    | {
        kind: 'payout';
        key: string;
        txDisplayId: string;
        time: number;
        amount: number;
        method: string;
        status: WithdrawalRequest['status'];
        withdrawal: WithdrawalRequest;
      }
    | {
        kind: 'deposit';
        key: string;
        txDisplayId: string;
        time: number;
        amount: number;
        method: string;
        status: DepositRequest['status'];
        deposit: DepositRequest;
      };

  const unifiedTransactions: UnifiedTxRow[] = [
    ...withdrawals.map((w): UnifiedTxRow => ({
      kind: 'payout',
      key: `w_${w.id}`,
      txDisplayId: formatQuotexTxId(w.id, w.time, 'payout'),
      time: w.time,
      amount: w.amount,
      method: w.method,
      status: w.status,
      withdrawal: w,
    })),
    ...depositRequests.map((d): UnifiedTxRow => ({
      kind: 'deposit',
      key: `d_${d.id}`,
      txDisplayId: formatQuotexTxId(d.txId || d.id, d.time, 'deposit'),
      time: d.time,
      amount: d.totalCreditAmount ?? d.amount,
      method: d.method,
      status: d.status,
      deposit: d,
    })),
  ].sort((a, b) => b.time - a.time);

  const renderQuotexTransactionsList = (rows: UnifiedTxRow[]) => (
    <div className="rounded-xl bg-[#1b1f2c] border border-[#282e40] overflow-hidden">
      {/* Header Row matching Quotex Screenshot: Transaction ID | Amount */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#282e40] text-[13px] font-medium text-[#7b8498]">
        <span>Transaction ID</span>
        <span>Amount</span>
      </div>

      {/* Transaction Rows */}
      <div className="divide-y divide-[#282e40]">
        {rows.map((row) => {
          const isPayout = row.kind === 'payout';
          const isSuccess = row.status === 'APPROVED';
          const isPending = row.status === 'PENDING';
          const statusLabel = isSuccess ? 'Successed' : isPending ? 'Waiting' : 'Failed';
          const statusColor = isSuccess
            ? 'text-[#18b35e]'
            : isPending
            ? 'text-amber-400'
            : 'text-[#e05347]';

          return (
            <div key={row.key} className="px-4 py-3.5 hover:bg-[#222737]/70 transition-colors">
              <div className="flex items-start justify-between gap-3">
                {/* Left Column: Transaction ID, DD/MM/YYYY HH:MM:SS, Status */}
                <div className="min-w-0 space-y-1">
                  <div className="text-[15px] font-medium text-[#e8ecf4] tabular-nums tracking-tight leading-snug">
                    {row.txDisplayId}
                  </div>
                  <div className="text-[13.5px] text-[#cfd5e2] tabular-nums leading-snug">
                    {formatQuotexDateTime(row.time)}
                  </div>
                  <div className={`text-[14px] font-medium leading-snug pt-0.5 ${statusColor}`}>
                    {statusLabel}
                  </div>
                </div>

                {/* Right Column: Signed Amount, Method Name, Payout / Deposit */}
                <div className="text-right shrink-0 space-y-1">
                  <div
                    className={`text-[15.5px] font-bold tabular-nums leading-snug ${
                      isPayout ? 'text-[#e05347]' : 'text-[#18b35e]'
                    }`}
                  >
                    {isPayout ? '-' : '+'}$
                    {row.amount.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </div>
                  <div className="text-[14px] font-medium text-[#e8ecf4] leading-snug">
                    {row.method}
                  </div>
                  <div className="text-[13.5px] font-normal text-[#d5dbe7] leading-snug">
                    {isPayout ? 'Payout' : 'Deposit'}
                  </div>
                </div>
              </div>

              {/* Action row for Pending Withdrawals (Cancel & Refund) */}
              {row.kind === 'payout' && isPending && (
                <div className="mt-2.5 pt-2.5 border-t border-[#282e40] flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#8d95a6] font-mono truncate">
                    To: {row.withdrawal.destinationAccount}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCancelClick(row.withdrawal)}
                    className="px-2.5 py-1 rounded-md bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-rose-300 text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                  >
                    <Undo2 size={12} />
                    <span>Cancel & Refund</span>
                  </button>
                </div>
              )}

              {/* Subtle Slip & Admin Approve Actions for Deposits when applicable */}
              {row.kind === 'deposit' && (row.deposit.screenshotData || (isPending && isAdmin && onApproveDeposit)) && (
                <div className="mt-2.5 pt-2.5 border-t border-[#282e40] flex items-center justify-between gap-2">
                  {row.deposit.screenshotData ? (
                    <button
                      type="button"
                      onClick={() => {
                        setScreenshotPreview(row.deposit.screenshotData || null);
                        setIsLightboxOpen(true);
                      }}
                      className="text-[11px] text-[#9aa2b5] hover:text-white font-medium flex items-center gap-1 cursor-pointer"
                    >
                      <Eye size={12} />
                      <span>View Payment Slip</span>
                    </button>
                  ) : (
                    <span />
                  )}

                  {isPending && isAdmin && onApproveDeposit && (
                    <button
                      type="button"
                      disabled={isVerifying}
                      onClick={async () => {
                        setIsVerifying(true);
                        try {
                          await onApproveDeposit(row.deposit.id);
                          setStatusMsg(
                            `Deposit #${row.txDisplayId} ($${row.amount.toLocaleString()}) approved and credited.`
                          );
                          if (onRefreshData) onRefreshData();
                        } catch (err: any) {
                          setStatusMsg(`Error: ${err?.message || 'Approval failed'}`);
                        } finally {
                          setIsVerifying(false);
                        }
                      }}
                      className="px-2.5 py-1 rounded-md bg-[#0faf59] hover:bg-[#0d9c4f] text-white font-semibold text-[11px] cursor-pointer disabled:opacity-50"
                    >
                      Approve & Credit
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  const isStatusError =
    statusMsg?.startsWith('Error:') ||
    statusMsg?.includes('Minimum') ||
    statusMsg?.includes('mandatory') ||
    statusMsg?.includes('Payment Pending');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full h-full sm:h-auto sm:max-h-[92vh] sm:max-w-[460px] bg-[#212634] sm:border sm:border-[#343b4e] sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden text-white">
        {/* Top Header matching Quotex Deposit Screen */}
        <div className="px-4 pt-4 pb-3 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {tab === 'deposit' && depositStep === 'checkout' && (
                <button
                  type="button"
                  onClick={() => {
                    if (isPaymentDetailsRevealed) {
                      setIsPaymentDetailsRevealed(false);
                      setScreenshotError(null);
                      setStatusMsg(null);
                    } else {
                      setDepositStep('list');
                      setScreenshotError(null);
                    }
                  }}
                  className="p-1.5 -ml-1.5 rounded-lg text-[#9aa2b5] hover:text-white hover:bg-[#2c3242] transition-colors cursor-pointer"
                  aria-label="Back to payment methods"
                >
                  <ChevronLeft size={20} />
                </button>
              )}
              <h2 className="text-[22px] font-bold text-white tracking-tight truncate">
                {tab === 'deposit'
                  ? depositStep === 'checkout'
                    ? currentMethodObj.name
                    : 'Deposit'
                  : tab === 'withdraw'
                  ? 'Withdrawal'
                  : 'Transactions'}
              </h2>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Quiet inline cashier switches so Withdraw & History remain 1 tap away */}
              <div className="flex items-center gap-1 mr-1">
                {tab !== 'deposit' && (
                  <button
                    type="button"
                    onClick={() => {
                      setTab('deposit');
                      setDepositStep('list');
                      setIsPaymentDetailsRevealed(false);
                      setShowMinWithdrawWarning(false);
                      setWithdrawError(null);
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#c4cad8] hover:text-white hover:bg-[#2c3242] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Deposit
                  </button>
                )}
                {tab !== 'withdraw' && (
                  <button
                    type="button"
                    onClick={() => {
                      setTab('withdraw');
                      setShowMinWithdrawWarning(false);
                      setWithdrawError(null);
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#c4cad8] hover:text-white hover:bg-[#2c3242] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Withdraw{pendingWithdrawals.length > 0 ? ` (${pendingWithdrawals.length})` : ''}
                  </button>
                )}
                {tab !== 'history' && (
                  <button
                    type="button"
                    onClick={() => {
                      setTab('history');
                      setHistorySubTab('all');
                      setShowMinWithdrawWarning(false);
                      setWithdrawError(null);
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#c4cad8] hover:text-white hover:bg-[#2c3242] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    History{pendingDeposits.length > 0 ? ` (${pendingDeposits.length})` : ''}
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-[#9aa2b5] hover:text-white hover:bg-[#2c3242] transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X size={22} strokeWidth={2.2} />
              </button>
            </div>
          </div>

          {/* Dashed Divider (Exact match to Quotex Deposit Screenshot) */}
          <div className="mt-3.5 border-b border-dashed border-[#3b4256]" />
        </div>

        {/* Status Toast */}
        {statusMsg && (
          <div
            className={`mx-4 mb-2 px-3 py-2.5 rounded-lg border text-xs flex items-center gap-2 ${
              isStatusError
                ? 'bg-rose-950/60 border-rose-500/50 text-rose-200'
                : 'bg-emerald-950/60 border-emerald-500/50 text-emerald-200'
            }`}
          >
            {isStatusError ? (
              <AlertTriangle size={15} className="shrink-0 text-rose-400" />
            ) : (
              <CheckCircle2 size={15} className="shrink-0 text-emerald-400" />
            )}
            <span className="font-medium leading-snug">{statusMsg}</span>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 pb-5 space-y-4">
          {/* ======================= TAB: DEPOSIT (STEP 1: QUOTEX LIST) ======================= */}
          {tab === 'deposit' && depositStep === 'list' && (
            <>
              {/* Region Dropdown Selector */}
              <div className="relative pt-1">
                <button
                  type="button"
                  onClick={() => setIsRegionMenuOpen((prev) => !prev)}
                  className="w-full h-12 px-4 rounded-[10px] bg-[#2c3242] hover:bg-[#32394b] border border-[#3a4154] flex items-center justify-between text-white transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3 text-[15px] font-medium">
                    <Globe size={18} className="text-[#8d95a6]" />
                    <span>{selectedRegion}</span>
                  </span>
                  <ChevronDown
                    size={18}
                    className={`text-[#9aa2b5] transition-transform duration-150 ${
                      isRegionMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isRegionMenuOpen && (
                  <div className="absolute left-0 right-0 top-[54px] z-20 bg-[#2a3040] border border-[#3f475e] rounded-[10px] shadow-xl overflow-hidden py-1">
                    {REGIONS.map((region) => (
                      <button
                        key={region}
                        type="button"
                        onClick={() => {
                          setSelectedRegion(region);
                          setIsRegionMenuOpen(false);
                        }}
                        className={`w-full px-4 py-2.5 text-left text-sm flex items-center justify-between transition-colors cursor-pointer ${
                          selectedRegion === region
                            ? 'bg-[#0faf59]/15 text-[#22c55e] font-semibold'
                            : 'text-[#d1d6e2] hover:bg-[#343b4e]'
                        }`}
                      >
                        <span>{region}</span>
                        {selectedRegion === region && <Check size={15} />}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* 4-Column Category Filter Buttons (POPULAR / E-PAY / BANKS / CRYPTO) */}
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    { id: 'popular', label: 'POPULAR', icon: Flame },
                    { id: 'epay', label: 'E-PAY', icon: Wallet },
                    { id: 'banks', label: 'BANKS', icon: CreditCard },
                    { id: 'crypto', label: 'CRYPTO', icon: Hexagon },
                  ] as const
                ).map((cat) => {
                  const Icon = cat.icon;
                  const isActive = activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveCategory(cat.id)}
                      className={`h-[64px] rounded-[10px] flex flex-col items-center justify-center gap-1.5 border transition-all duration-150 cursor-pointer ${
                        isActive
                          ? 'bg-[#0faf59] border-[#0faf59] text-white shadow-sm'
                          : 'bg-[#2a3040] border-[#3a4154] text-[#d6dce8] hover:bg-[#32394b] hover:text-white'
                      }`}
                    >
                      <Icon
                        size={19}
                        className={isActive ? 'text-white fill-white/90' : 'text-white'}
                      />
                      <span className="text-[11px] font-bold tracking-wide leading-none whitespace-nowrap">
                        {cat.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Pending Deposit Notice (only when user has an active pending deposit) */}
              {pendingDeposits.length > 0 && (
                <div className="p-3 rounded-[10px] bg-[#2a3040] border border-amber-500/40 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Clock size={16} className="text-amber-400 shrink-0" />
                    <span className="text-amber-200 truncate">
                      {pendingDeposits.length} deposit pending approval ($
                      {(pendingDeposits[0].totalCreditAmount ?? pendingDeposits[0].amount).toFixed(2)})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('history');
                      setHistorySubTab('deposits');
                    }}
                    className="text-amber-300 hover:text-amber-200 font-semibold shrink-0 cursor-pointer"
                  >
                    View
                  </button>
                </div>
              )}

              {/* Grouped White Payment Method Lists matching Screenshot */}
              {activeCategory === 'popular' && (
                <>
                  <section className="space-y-2.5">
                    <h3 className="text-[17px] font-bold text-white tracking-tight">
                      Popular in your region ({popularMethods.length})
                    </h3>
                    <div className="space-y-2">{popularMethods.map(renderMethodCard)}</div>
                  </section>

                  <section className="space-y-2.5 pt-2">
                    <h3 className="text-[17px] font-bold text-white tracking-tight">
                      E-Pay ({epayMethods.length})
                    </h3>
                    <div className="space-y-2">{epayMethods.map(renderMethodCard)}</div>
                  </section>

                  <section className="space-y-2.5 pt-2">
                    <h3 className="text-[17px] font-bold text-white tracking-tight">
                      Crypto ({cryptoMethods.length})
                    </h3>
                    <div className="space-y-2">{cryptoMethods.map(renderMethodCard)}</div>
                  </section>

                  <section className="space-y-2.5 pt-2">
                    <h3 className="text-[17px] font-bold text-white tracking-tight">
                      Banks ({bankMethods.length})
                    </h3>
                    <div className="space-y-2">{bankMethods.map(renderMethodCard)}</div>
                  </section>
                </>
              )}

              {activeCategory === 'epay' && (
                <section className="space-y-2.5">
                  <h3 className="text-[17px] font-bold text-white tracking-tight">
                    E-Pay ({epayMethods.length})
                  </h3>
                  <div className="space-y-2">{epayMethods.map(renderMethodCard)}</div>
                </section>
              )}

              {activeCategory === 'banks' && (
                <section className="space-y-2.5">
                  <h3 className="text-[17px] font-bold text-white tracking-tight">
                    Banks ({bankMethods.length})
                  </h3>
                  <div className="space-y-2">{bankMethods.map(renderMethodCard)}</div>
                </section>
              )}

              {activeCategory === 'crypto' && (
                <section className="space-y-2.5">
                  <h3 className="text-[17px] font-bold text-white tracking-tight">
                    Crypto ({cryptoMethods.length})
                  </h3>
                  <div className="space-y-2">{cryptoMethods.map(renderMethodCard)}</div>
                </section>
              )}
            </>
          )}

          {/* ======================= TAB: DEPOSIT (STEP 2: CHECKOUT) ======================= */}
          {tab === 'deposit' && depositStep === 'checkout' && (
            <div className="space-y-4 pt-1">
              {/* Live Balance Summary Line */}
              <div className="flex items-center justify-between text-xs text-[#9aa2b5] px-1">
                <span>
                  Live Balance:{' '}
                  <strong className="text-white font-mono tabular-nums">
                    {isLiveBalanceLoaded
                      ? `$${currentBalance.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}`
                      : 'Syncing...'}
                  </strong>
                </span>
                {pendingDepositsTotal > 0 && (
                  <span className="text-amber-300 font-mono tabular-nums">
                    Pending: ${pendingDepositsTotal.toLocaleString()}
                  </span>
                )}
              </div>

              {/* Selected Gateway & Amount Summary Header */}
              {!isSelectedLocked && !isPaymentDetailsRevealed && (
                <div className="p-3.5 rounded-xl bg-[#2a3040] border border-[#3a4154] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <PaymentMethodIcon id={selectedMethod} />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {currentMethodObj.name}
                      </div>
                      <div className="text-xs text-[#9aa2b5]">
                        Enter deposit amount below to get payment scanner
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-[#0faf59] shrink-0">
                    Active
                  </span>
                </div>
              )}

              {!isSelectedLocked && isPaymentDetailsRevealed && (
                <div className="p-3 rounded-xl bg-[#222838] border border-[#3a4154] flex items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="text-[#9aa2b5]">Selected Deposit: </span>
                    <strong className="text-white font-mono">${safeDepositAmt.toFixed(2)}</strong>
                    {applyDepositBonus && (
                      <span className="text-[#0faf59] font-mono font-semibold ml-1.5">
                        (+100% = ${computedTotalCredit.toFixed(2)})
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPaymentDetailsRevealed(false);
                      setScreenshotError(null);
                      setStatusMsg(null);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#2e3549] hover:bg-[#384058] text-white font-semibold transition-colors cursor-pointer shrink-0"
                  >
                    Edit Amount
                  </button>
                </div>
              )}

              {/* STEP 2B: PAYMENT SCANNER & DETAILS (ONLY SHOWN AFTER USER ENTERS AMOUNT & CLICKS CONTINUE) */}
              {!isSelectedLocked && isPaymentDetailsRevealed && (
                <>
                  {/* 1. BINANCE PAY CHECKOUT */}
                  {selectedMethod === 'binance' && (
                    <div className="p-4 rounded-xl bg-[#2a3040] border border-[#3a4154] flex flex-col items-center text-center space-y-3">
                      <div className="flex items-center gap-2">
                        <PaymentMethodIcon id="binance" />
                        <div className="text-left">
                          <div className="text-sm font-bold text-white">Binance Pay QR Code</div>
                          <div className="text-xs text-[#9aa2b5]">Zero Fee · Instant Verification</div>
                        </div>
                      </div>

                      <div className="p-2 bg-white rounded-xl border border-[#3a4154] max-w-[215px] shadow-md">
                        <img
                          src={binanceQrSrc}
                          alt={`Binance Pay QR Code — ${binanceMerchantName}`}
                          className="w-full h-auto rounded-lg object-contain"
                        />
                      </div>

                      <div className="w-full flex items-center justify-between p-3 rounded-lg bg-[#1d2230] border border-[#3a4154] text-xs gap-2">
                        <div className="text-left space-y-0.5 min-w-0">
                          <span className="text-[11px] text-[#9aa2b5] block">Binance Pay ID</span>
                          <span className="font-mono font-bold text-white text-base tabular-nums block">
                            {binancePayId}
                          </span>
                          <span className="text-[12px] text-emerald-400 font-semibold block">
                            Merchant: {binanceMerchantName}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(binancePayId, 'binance_id')}
                          className="px-3 py-2 rounded-lg bg-[#0faf59] hover:bg-[#0d9c4f] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                        >
                          {copiedId === 'binance_id' ? <Check size={14} /> : <Copy size={14} />}
                          <span>{copiedId === 'binance_id' ? 'Copied' : 'Copy ID'}</span>
                        </button>
                      </div>

                      <div className="text-[12px] text-[#b4bccf] text-left w-full space-y-1 bg-[#1d2230] p-3 rounded-lg border border-[#343b4e]">
                        <p className="text-white font-semibold">Instructions:</p>
                        <p>1. Open the Binance App and tap Pay or QR Scan.</p>
                        <p>
                          2. Scan the QR code or pay via ID{' '}
                          <strong className="text-white font-mono">{binancePayId}</strong>{' '}
                          (Merchant: <strong className="text-emerald-400">{binanceMerchantName}</strong>).
                        </p>
                        <p>3. Upload a screenshot of the payment slip below.</p>
                      </div>
                    </div>
                  )}

                  {/* 2. USDT (TRC-20) CHECKOUT */}
                  {selectedMethod === 'usdt' && (
                    <div className="p-4 rounded-xl bg-[#2a3040] border border-[#3a4154] flex flex-col items-center text-center space-y-3">
                      <div className="flex items-center gap-2">
                        <PaymentMethodIcon id="usdt" />
                        <div className="text-left">
                          <div className="text-sm font-bold text-white">USDT (TRC-20) Deposit</div>
                          <div className="text-xs text-[#9aa2b5]">TRON Network · Fast Confirmation</div>
                        </div>
                      </div>

                      <div className="p-2 bg-[#1a1f2c] rounded-xl border border-[#3a4154] max-w-[210px]">
                        <img
                          src="/assets/aistudio/Screenshot_20261031_170902_Binance_2b87f94c.jpg"
                          alt="USDT TRC-20 Deposit QR"
                          className="w-full h-auto rounded-lg object-contain"
                        />
                      </div>

                      <div className="w-full flex flex-col gap-2 p-3 rounded-lg bg-[#1d2230] border border-[#3a4154] text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] text-[#9aa2b5] font-medium">
                            Deposit Address (TRON / TRC-20)
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(trc20Address, 'trc20_address')}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0faf59] hover:bg-[#0d9c4f] text-white text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            {copiedId === 'trc20_address' ? <Check size={13} /> : <Copy size={13} />}
                            <span>{copiedId === 'trc20_address' ? 'Copied' : 'Copy Address'}</span>
                          </button>
                        </div>
                        <div className="p-2 rounded bg-[#161a26] border border-[#343b4e] font-mono text-emerald-300 text-xs break-all text-left">
                          {trc20Address}
                        </div>
                      </div>

                      <div className="text-[12px] text-amber-200 bg-amber-950/30 border border-amber-500/30 p-3 rounded-lg text-left w-full flex items-start gap-2">
                        <AlertTriangle size={15} className="shrink-0 mt-0.5 text-amber-400" />
                        <p>
                          <strong>Important:</strong> Send USDT strictly via the TRON (TRC-20) network.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* 3. EASYPAISA & JAZZCASH (QR SCANNER + TILL ID) CHECKOUT */}
                  {(selectedMethod === 'easypaisa_p2c' ||
                    selectedMethod === 'jazzcash_p2c' ||
                    selectedMethod === 'jazzcash') && (
                    <div className="p-4 rounded-xl bg-[#2a3040] border border-[#3a4154] flex flex-col items-center text-center space-y-3">
                      <div className="flex items-center gap-2.5">
                        <PaymentMethodIcon id={selectedMethod} />
                        <div className="text-left">
                          <div className="text-sm font-bold text-white">
                            {currentMethodObj.name} QR &amp; Till Pay
                          </div>
                          <div className="text-xs text-[#9aa2b5]">
                            Scan QR or Pay via Till ID · Instant Verification
                          </div>
                        </div>
                      </div>

                      <div className="p-2.5 bg-white rounded-xl border border-[#3a4154] max-w-[220px] shadow-md">
                        <img
                          src={localMerchantQrSrc}
                          alt={`${currentMethodObj.name} QR Code — ${localMerchantName}`}
                          className="w-full h-auto rounded-lg object-contain"
                        />
                      </div>

                      <div className="w-full flex items-center justify-between p-3 rounded-lg bg-[#1d2230] border border-[#3a4154] text-xs gap-2">
                        <div className="text-left space-y-0.5 min-w-0">
                          <span className="text-[11px] text-[#9aa2b5] block">Till ID</span>
                          <span className="font-mono font-bold text-white text-base tabular-nums block">
                            {localMerchantTillId}
                          </span>
                          <span className="text-[12px] text-emerald-400 font-semibold block">
                            Merchant Name: {localMerchantName}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(localMerchantTillId, 'till_id')}
                          className="px-3 py-2 rounded-lg bg-[#0faf59] hover:bg-[#0d9c4f] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                        >
                          {copiedId === 'till_id' ? <Check size={14} /> : <Copy size={14} />}
                          <span>{copiedId === 'till_id' ? 'Copied' : 'Copy Till ID'}</span>
                        </button>
                      </div>

                      <div className="text-[12px] text-[#b4bccf] text-left w-full space-y-1 bg-[#1d2230] p-3 rounded-lg border border-[#343b4e]">
                        <p className="text-white font-semibold">Instructions:</p>
                        <p>
                          1. Open your{' '}
                          {selectedMethod === 'easypaisa_p2c' ? 'Easypaisa' : 'JazzCash'} app and tap{' '}
                          <strong>QR Scan</strong> or <strong>Pay via Till ID</strong>.
                        </p>
                        <p>
                          2. Scan the QR code above or enter Till ID{' '}
                          <strong className="text-white font-mono">{localMerchantTillId}</strong>{' '}
                          (Merchant: <strong className="text-emerald-400">{localMerchantName}</strong>).
                        </p>
                        <p>3. Upload a screenshot of the completed payment slip below.</p>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* 4. LOCKED / PAYMENT PENDING GATEWAYS (Bybit, TON, BEP-20, SadaPay, NayaPay, Banks) */}
              {isSelectedLocked && (
                <div className="p-5 rounded-xl bg-[#2a3040] border border-[#3a4154] flex flex-col items-center text-center space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center justify-center">
                    <Lock size={26} />
                  </div>

                  <div className="space-y-1">
                    <h4 className="text-base font-bold text-white">
                      {currentMethodObj.name} — Payment Pending
                    </h4>
                    <p className="text-xs text-[#b4bccf] max-w-sm leading-relaxed">
                      {currentMethodObj.lockedReason}
                    </p>
                  </div>

                  <div className="w-full space-y-2 pt-1 text-left">
                    <p className="text-xs font-semibold text-[#9aa2b5]">Available Active Gateways:</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMethod('binance');
                        setIsPaymentDetailsRevealed(false);
                      }}
                      className="w-full bg-white hover:bg-[#f2f5f9] rounded-[10px] px-3.5 py-3 flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <PaymentMethodIcon id="binance" />
                        <div>
                          <div className="text-sm font-semibold text-[#1e2433]">Binance Pay</div>
                          <div className="text-xs text-[#0faf59] font-medium">Active · Min. $10.00</div>
                        </div>
                      </div>
                      <ChevronRight size={18} className="text-[#9ca3af]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMethod('usdt');
                        setIsPaymentDetailsRevealed(false);
                      }}
                      className="w-full bg-white hover:bg-[#f2f5f9] rounded-[10px] px-3.5 py-3 flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <PaymentMethodIcon id="usdt" />
                        <div>
                          <div className="text-sm font-semibold text-[#1e2433]">USDT (TRC-20)</div>
                          <div className="text-xs text-[#0faf59] font-medium">Active · Min. $15.00</div>
                        </div>
                      </div>
                      <ChevronRight size={18} className="text-[#9ca3af]" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 2A: Amount Selection + 100% Bonus (Shown first before revealing Scanner) */}
              {!isSelectedLocked && !isPaymentDetailsRevealed && (
                <>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <label className="font-medium text-[#b4bccf]">Deposit Amount ($ USD)</label>
                      <span className="text-[#0faf59] font-semibold tabular-nums">Min. $10.00</span>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      {[10, 50, 100, 500].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => {
                            setDepositAmountInput(String(amt));
                            if (screenshotError) setScreenshotError(null);
                            if (statusMsg) setStatusMsg(null);
                          }}
                          className={`py-2 rounded-lg text-xs font-mono font-bold tabular-nums border transition-colors cursor-pointer ${
                            depositAmount === amt
                              ? 'border-[#0faf59] bg-[#0faf59]/20 text-white'
                              : 'border-[#3a4154] bg-[#2a3040] text-[#b4bccf] hover:text-white'
                          }`}
                        >
                          ${amt}
                        </button>
                      ))}
                    </div>

                    <div className="relative">
                      <span className="absolute left-3.5 top-2.5 text-[#9aa2b5] font-bold">$</span>
                      <input
                        type="number"
                        min={10}
                        max={25000}
                        step="any"
                        placeholder="10"
                        value={depositAmountInput}
                        onChange={(e) => {
                          setDepositAmountInput(e.target.value);
                          if (screenshotError) setScreenshotError(null);
                          if (statusMsg) setStatusMsg(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleRevealPaymentDetails();
                          }
                        }}
                        className="w-full pl-8 pr-3 py-2.5 bg-[#1b202d] border border-[#3a4154] rounded-lg text-white font-mono font-bold text-sm tabular-nums focus:outline-none focus:border-[#0faf59]"
                      />
                    </div>

                    {depositAmountInput.trim() !== '' && depositAmount < 10 && (
                      <p className="text-xs text-amber-400 font-medium">
                        Minimum deposit amount is $10.00.
                      </p>
                    )}
                  </div>

                  {/* 100% Deposit Bonus Toggle */}
                  <div className="p-3.5 rounded-xl bg-[#2a3040] border border-[#3a4154] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#0faf59]/20 text-[#0faf59] flex items-center justify-center shrink-0">
                          <Sparkles size={16} />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-white">100% Deposit Bonus</div>
                          <div className="text-[11px] text-[#9aa2b5]">
                            Double your deposit credit on approval
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setApplyDepositBonus((prev) => !prev)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer shrink-0 ${
                          applyDepositBonus
                            ? 'bg-[#0faf59] text-white border-[#0faf59]'
                            : 'bg-[#1d2230] text-[#9aa2b5] border-[#3a4154] hover:text-white'
                        }`}
                      >
                        {applyDepositBonus ? 'Active' : 'Off'}
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-[#3a4154] text-center font-mono tabular-nums">
                      <div>
                        <span className="text-[10px] text-[#9aa2b5] block font-sans">Deposit</span>
                        <span className="text-xs font-bold text-white">
                          ${safeDepositAmt.toFixed(2)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#9aa2b5] block font-sans">Bonus</span>
                        <span className="text-xs font-bold text-[#0faf59]">
                          +${computedBonusAmount.toFixed(2)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[#9aa2b5] block font-sans">Total Credit</span>
                        <span className="text-xs font-bold text-amber-300">
                          ${computedTotalCredit.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* STEP 2B (Cont.): Mandatory Payment Screenshot Uploader (Shown only after amount confirmed) */}
              {!isSelectedLocked && isPaymentDetailsRevealed && (
                <div
                  ref={screenshotBoxRef}
                  className="p-3.5 rounded-xl bg-[#2a3040] border border-[#3a4154] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Camera size={16} className="text-[#0faf59]" />
                      <span className="text-xs font-bold text-white">Payment Screenshot</span>
                    </div>
                    <span className="text-[11px] text-[#0faf59] font-semibold">Required</span>
                  </div>

                  {!screenshotPreview ? (
                    <label className="border-2 border-dashed border-[#434c63] hover:border-[#0faf59] rounded-xl p-4 flex flex-col items-center justify-center gap-2 text-center bg-[#1d2230] transition-colors cursor-pointer group">
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleFileSelect}
                      />
                      <div className="w-11 h-11 rounded-xl bg-[#2a3040] group-hover:bg-[#0faf59]/20 text-[#9aa2b5] group-hover:text-[#0faf59] flex items-center justify-center transition-colors">
                        <Upload size={20} />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-white">
                          Upload Payment Slip Screenshot
                        </p>
                        <p className="text-[11px] text-[#8d95a6] mt-0.5">
                          Select from gallery or camera (JPG, PNG, WEBP)
                        </p>
                      </div>
                    </label>
                  ) : (
                    <div className="p-2.5 rounded-lg bg-[#1d2230] border border-[#3a4154] flex items-center gap-3">
                      <div
                        onClick={() => setIsLightboxOpen(true)}
                        className="w-14 h-14 rounded-lg overflow-hidden bg-[#161a26] border border-[#3a4154] shrink-0 relative group cursor-pointer"
                      >
                        <img
                          src={screenshotPreview}
                          alt="Payment Slip Preview"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <Eye size={15} className="text-white" />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {screenshotName || 'Payment_Slip.jpg'}
                        </div>
                        <div className="text-[11px] text-[#8d95a6]">
                          {screenshotSize || 'Ready'}
                        </div>
                        <div className="flex items-center gap-3 mt-1">
                          <button
                            type="button"
                            onClick={() => setIsLightboxOpen(true)}
                            className="text-xs text-[#0faf59] hover:underline font-semibold cursor-pointer"
                          >
                            View Full
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setScreenshotPreview(null);
                              setScreenshotName(null);
                              setScreenshotSize(null);
                            }}
                            className="text-xs text-rose-400 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 size={12} />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {screenshotError && (
                    <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs flex items-center gap-2">
                      <AlertTriangle size={14} className="shrink-0 text-rose-400" />
                      <span>{screenshotError}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ======================= TAB: WITHDRAW ======================= */}
          {tab === 'withdraw' && (
            <div className="space-y-4 pt-1">
              {/* Withdrawal Gateway Selector */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-[#b4bccf] block">
                  Select Withdrawal Method
                </label>
                <div className="space-y-2">
                  {WITHDRAW_METHODS.map((m) => {
                    const isSelected = withdrawMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setWithdrawMethod(m.id);
                          setShowMinWithdrawWarning(false);
                          setWithdrawError(null);
                        }}
                        className={`w-full rounded-[10px] px-3.5 py-2.5 flex items-center justify-between border transition-all cursor-pointer text-left ${
                          isSelected
                            ? 'bg-white border-[#0faf59] ring-2 ring-[#0faf59]/40'
                            : 'bg-white/95 hover:bg-white border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <PaymentMethodIcon id={m.brandId} />
                          <div>
                            <div className="text-sm font-semibold text-[#1e2433]">{m.name}</div>
                            <div
                              className={`text-xs font-medium ${
                                m.isLocked ? 'text-amber-600' : 'text-[#0faf59]'
                              }`}
                            >
                              {m.isLocked ? 'Payment Pending' : 'Active · Min. $50.00'}
                            </div>
                          </div>
                        </div>
                        {isSelected ? (
                          <CheckCircle2 size={18} className="text-[#0faf59] shrink-0" />
                        ) : m.isLocked ? (
                          <Lock size={16} className="text-amber-500 shrink-0" />
                        ) : (
                          <ChevronRight size={18} className="text-[#9ca3af] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {isWithdrawLocked && (
                <div className="p-3 rounded-lg bg-amber-950/35 border border-amber-500/40 text-amber-200 text-xs flex items-center gap-2">
                  <Lock size={15} className="shrink-0 text-amber-400" />
                  <span>{currentWithdrawMethodObj?.lockedReason}</span>
                </div>
              )}

              {!isWithdrawLocked && (
                <>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <label className="font-medium text-[#b4bccf]">Withdrawal Amount ($ USD)</label>
                      <span className="text-[#9aa2b5] tabular-nums">
                        Available:{' '}
                        <strong className="text-[#0faf59] font-mono">
                          {isLiveBalanceLoaded ? `$${currentBalance.toFixed(2)}` : 'Syncing...'}
                        </strong>
                      </span>
                    </div>

                    <div className="grid grid-cols-5 gap-1.5">
                      {[50, 100, 250, 500].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => {
                            setWithdrawAmountInput(String(amt));
                            setShowMinWithdrawWarning(false);
                            setWithdrawError(null);
                          }}
                          className={`py-2 rounded-lg text-xs font-mono font-bold tabular-nums border transition-colors cursor-pointer ${
                            withdrawAmountInput.trim() !== '' && withdrawAmount === amt
                              ? 'border-[#0faf59] bg-[#0faf59]/20 text-white'
                              : 'border-[#3a4154] bg-[#2a3040] text-[#b4bccf] hover:text-white'
                          }`}
                        >
                          ${amt}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setWithdrawAmountInput(String(Math.max(50, Math.floor(currentBalance))));
                          setShowMinWithdrawWarning(false);
                          setWithdrawError(null);
                        }}
                        className="py-2 rounded-lg text-xs font-semibold border border-[#3a4154] bg-[#2a3040] hover:bg-[#343b4e] text-amber-300 transition-colors cursor-pointer"
                      >
                        Max
                      </button>
                    </div>

                    <div className="relative">
                      <span className="absolute left-3.5 top-2.5 text-[#9aa2b5] font-bold">$</span>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        placeholder="Enter amount"
                        value={withdrawAmountInput}
                        onChange={(e) => {
                          setWithdrawAmountInput(e.target.value);
                          setShowMinWithdrawWarning(false);
                          setWithdrawError(null);
                        }}
                        className="w-full pl-8 pr-3 py-2.5 bg-[#1b202d] border border-[#3a4154] rounded-lg text-white font-mono font-bold text-sm tabular-nums focus:outline-none focus:border-[#0faf59] placeholder:text-[#687185] placeholder:font-sans placeholder:font-normal"
                      />
                    </div>

                    {showMinWithdrawWarning && (
                      <p
                        ref={minWithdrawWarningRef}
                        role="alert"
                        className="text-xs text-amber-400 font-medium flex items-center gap-1.5"
                      >
                        <AlertTriangle size={14} className="shrink-0 text-amber-400" />
                        <span>Minimum withdrawal amount is $50.</span>
                      </p>
                    )}
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#2a3040] border border-[#3a4154] space-y-2.5">
                    <label className="text-xs font-semibold text-white block">
                      {withdrawMethod === 'binance'
                        ? 'Binance Pay ID (9 or 10 Digits)'
                        : 'USDT TRC-20 Wallet Address (TRON Network)'}
                    </label>
                    <input
                      type="text"
                      placeholder={
                        withdrawMethod === 'binance'
                          ? 'e.g. 1141707073'
                          : 'e.g. TJURveGCA4cxyFWmzyeY1g6CZaBQPxGDUx'
                      }
                      value={withdrawDestAccount}
                      onChange={(e) => {
                        setWithdrawDestAccount(e.target.value);
                        setWithdrawError(null);
                      }}
                      className="w-full px-3 py-2.5 bg-[#1b202d] border border-[#3a4154] rounded-lg text-white font-mono text-xs focus:outline-none focus:border-[#0faf59]"
                    />
                  </div>
                </>
              )}

              {withdrawError && (
                <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs flex items-center gap-2">
                  <AlertTriangle size={14} className="shrink-0 text-rose-400" />
                  <span>{withdrawError}</span>
                </div>
              )}

              {/* Quotex Transactions List directly inside Withdrawal view (matching Screenshot) */}
              {unifiedTransactions.length > 0 && (
                <div className="pt-2 space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-xs font-semibold text-[#9aa2b5]">Recent Transactions</span>
                    {onRefreshData && (
                      <button
                        type="button"
                        onClick={onRefreshData}
                        className="text-[11px] text-[#8d95a6] hover:text-white flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw size={11} />
                        <span>Refresh</span>
                      </button>
                    )}
                  </div>
                  {renderQuotexTransactionsList(unifiedTransactions)}
                </div>
              )}
            </div>
          )}

          {/* ======================= TAB: TRANSACTIONS / HISTORY ======================= */}
          {tab === 'history' && (
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setHistorySubTab('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      historySubTab === 'all'
                        ? 'bg-[#0faf59] text-white'
                        : 'bg-[#2a3040] text-[#9aa2b5] hover:text-white'
                    }`}
                  >
                    All ({unifiedTransactions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistorySubTab('withdrawals')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      historySubTab === 'withdrawals'
                        ? 'bg-[#0faf59] text-white'
                        : 'bg-[#2a3040] text-[#9aa2b5] hover:text-white'
                    }`}
                  >
                    Payouts ({withdrawals.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistorySubTab('deposits')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      historySubTab === 'deposits'
                        ? 'bg-[#0faf59] text-white'
                        : 'bg-[#2a3040] text-[#9aa2b5] hover:text-white'
                    }`}
                  >
                    Deposits ({depositRequests.length})
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {onRefreshData && (
                    <button
                      type="button"
                      onClick={onRefreshData}
                      className="p-1.5 rounded-lg text-[#c4cad8] hover:text-white bg-[#2a3040] border border-[#3a4154] flex items-center cursor-pointer"
                      title="Refresh transactions"
                    >
                      <RefreshCw size={13} />
                    </button>
                  )}
                  {onOpenMerchantPortal && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenMerchantPortal();
                      }}
                      className="text-xs text-amber-300 hover:text-amber-200 font-semibold cursor-pointer"
                    >
                      Admin{pendingRequestsCount > 0 ? ` (${pendingRequestsCount})` : ''}
                    </button>
                  )}
                </div>
              </div>

              {(() => {
                const filteredRows =
                  historySubTab === 'withdrawals'
                    ? unifiedTransactions.filter((r) => r.kind === 'payout')
                    : historySubTab === 'deposits'
                    ? unifiedTransactions.filter((r) => r.kind === 'deposit')
                    : unifiedTransactions;

                if (filteredRows.length === 0) {
                  return (
                    <div className="py-12 text-center text-[#9aa2b5] space-y-3 rounded-xl bg-[#1b1f2c] border border-[#282e40]">
                      <HistoryIcon size={28} className="mx-auto text-[#687185]" />
                      <p className="text-sm font-semibold text-white">No transactions yet</p>
                      <p className="text-xs max-w-xs mx-auto leading-relaxed">
                        Your deposits and payout requests will appear here with Transaction ID, timestamp, and live status.
                      </p>
                    </div>
                  );
                }

                return renderQuotexTransactionsList(filteredRows);
              })()}
            </div>
          )}
        </div>

        {/* Sticky Footer CTA (Only on Checkout / Withdraw — clean list view matches screenshot without footer clutter!) */}
        {((tab === 'deposit' && depositStep === 'checkout' && !isSelectedLocked) ||
          tab === 'withdraw') && (
          <div className="p-4 border-t border-[#343b4e] bg-[#1c212e] shrink-0">
            {tab === 'withdraw' ? (
              <button
                type="button"
                onClick={handleWithdrawAction}
                disabled={isWithdrawLocked}
                className={`w-full py-3 rounded-[10px] font-bold text-sm transition-colors flex items-center justify-center gap-2 ${
                  isWithdrawLocked
                    ? 'bg-[#2c3242] text-[#7a8296] cursor-not-allowed'
                    : 'bg-[#0faf59] hover:bg-[#0d9c4f] text-white cursor-pointer'
                }`}
              >
                <ShieldCheck size={17} />
                <span>
                  {isWithdrawLocked
                    ? 'Payment Pending — Choose Binance Pay or USDT'
                    : withdrawAmountInput.trim() !== '' && withdrawAmount > 0
                    ? `Submit Withdrawal ($${withdrawAmount.toFixed(2)})`
                    : 'Submit Withdrawal Request'}
                </span>
              </button>
            ) : !isPaymentDetailsRevealed ? (
              <button
                type="button"
                onClick={handleRevealPaymentDetails}
                className="w-full py-3 rounded-[10px] font-bold text-sm transition-colors flex items-center justify-center gap-2 bg-[#0faf59] hover:bg-[#0d9c4f] text-white cursor-pointer"
              >
                <span>
                  {safeDepositAmt >= 10
                    ? `Deposit ($${safeDepositAmt.toLocaleString()})`
                    : 'Deposit (Min. $10.00)'}
                </span>
                <ChevronRight size={17} />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDepositAction}
                disabled={isVerifying || isScanning}
                className={`w-full py-3 rounded-[10px] font-bold text-sm transition-colors flex items-center justify-center gap-2 ${
                  isVerifying || isScanning
                    ? 'bg-amber-500 text-slate-950 cursor-wait'
                    : 'bg-[#0faf59] hover:bg-[#0d9c4f] text-white cursor-pointer'
                }`}
              >
                {isScanning ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    <span>Preparing Screenshot...</span>
                  </>
                ) : isVerifying ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    <span>Submitting Deposit Request...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck size={17} />
                    <span>
                      {!screenshotPreview
                        ? `Upload Payment Slip ($${safeDepositAmt.toLocaleString()})`
                        : applyDepositBonus
                        ? `Submit Deposit ($${safeDepositAmt.toLocaleString()} → $${computedTotalCredit.toLocaleString()})`
                        : `Submit Deposit ($${safeDepositAmt.toLocaleString()})`}
                    </span>
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Lightbox / Zoomed Screenshot Modal */}
      {isLightboxOpen && screenshotPreview && (
        <div
          className="fixed inset-0 z-[1300] flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm"
          onClick={() => setIsLightboxOpen(false)}
        >
          <div
            className="relative max-w-2xl max-h-[90vh] bg-[#1c212e] border border-[#3a4154] rounded-xl overflow-hidden p-2 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 px-2 border-b border-[#343b4e]">
              <span className="text-xs font-bold text-white">Payment Slip Preview</span>
              <button
                type="button"
                onClick={() => setIsLightboxOpen(false)}
                className="p-1 rounded-lg hover:bg-[#2a3040] text-[#9aa2b5] hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-2 flex items-center justify-center">
              <img
                src={screenshotPreview}
                alt="Enlarged Payment Slip"
                className="max-h-[75vh] w-auto rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
