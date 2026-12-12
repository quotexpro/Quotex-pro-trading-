import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Clock,
  Copy,
  Check,
  AlertCircle,
  Wallet,
  ArrowDownRight,
  RefreshCw,
  UserCheck,
  Mail,
  ExternalLink,
  Eye,
  Camera,
  FileText,
  Lock,
  KeyRound,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import { DepositRequest, AdminActivityLog, UserAccount, WithdrawalRequest } from '../types/trading';
import { Language } from '../utils/i18n';
import { MERCHANT_EMAIL, sendDepositOrderEmail } from '../utils/emailOrderService';
import { apiService, isAuthorizedAdmin } from '../utils/apiService';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  requests: DepositRequest[];
  withdrawals?: WithdrawalRequest[];
  onApprove: (requestId: string) => Promise<void> | void;
  onReject: (requestId: string, reason?: string) => Promise<void> | void;
  onApproveWithdrawal?: (withdrawalId: string, note?: string) => Promise<void> | void;
  onRejectWithdrawal?: (withdrawalId: string, reason?: string) => Promise<void> | void;
  liveBalance: number;
  currentUser: UserAccount | null;
  onAdminAuthenticated?: (user: UserAccount, wallet?: { liveBalance: number; lockedBalance: number }) => void;
  onRefreshRequests?: () => void;
  onWalletAdjusted?: (userId: string, newBalance: number) => void;
  liveWinRate?: number;
  onSetLiveWinRate?: (rate: number) => void;
}

export const MerchantApprovalModal: React.FC<Props> = ({
  isOpen,
  onClose,
  lang,
  requests,
  withdrawals = [],
  onApprove,
  onReject,
  onApproveWithdrawal,
  onRejectWithdrawal,
  liveBalance,
  currentUser,
  onAdminAuthenticated,
  onRefreshRequests,
  onWalletAdjusted,
  liveWinRate = 55,
  onSetLiveWinRate,
}) => {
  const [activeTab, setActiveTab] = useState<'orders' | 'withdrawals' | 'users' | 'logs'>('orders');
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [withdrawalFilter, setWithdrawalFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [previewScreenshot, setPreviewScreenshot] = useState<string | null>(null);
  const [rejectingWithdrawalId, setRejectingWithdrawalId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState<string>('Incorrect account details / verification required');
  const [rejectingDepositId, setRejectingDepositId] = useState<string | null>(null);
  const [depositRejectReason, setDepositRejectReason] = useState<string>('Payment unverified / invalid transaction slip');

  // Admin Users & Wallets state
  const [adminUsers, setAdminUsers] = useState<
    Array<{
      id: string;
      email: string;
      role: 'CUSTOMER' | 'ADMIN';
      currency: 'USD' | 'PKR' | 'EUR';
      liveBalance: number;
      lockedBalance: number;
      pendingDepositsAmount: number;
      approvedDepositsAmount: number;
      registeredAt: number;
      lastLoginAt: number;
    }>
  >([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState<boolean>(false);
  const [userSearch, setUserSearch] = useState<string>('');
  const [adjustingUserId, setAdjustingUserId] = useState<string | null>(null);
  const [adjustBalanceInput, setAdjustBalanceInput] = useState<string>('');
  const [adjustReasonInput, setAdjustReasonInput] = useState<string>('Admin manual deposit / balance credit');

  // Admin Activity Logs state
  const [auditLogs, setAuditLogs] = useState<AdminActivityLog[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState<boolean>(false);

  // Admin Auth Gate State (Only tardingquotex614@gmail.com is authorized Admin)
  const [adminEmailInput, setAdminEmailInput] = useState<string>(MERCHANT_EMAIL);
  const [adminKeyInput, setAdminKeyInput] = useState<string>('');
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);
  const [isAdminLoggingIn, setIsAdminLoggingIn] = useState<boolean>(false);

  // Resend Email Test Status
  const [isSendingTestEmail, setIsSendingTestEmail] = useState<boolean>(false);
  const [emailStatusMsg, setEmailStatusMsg] = useState<string | null>(null);

  const handleSendTestEmail = async () => {
    setIsSendingTestEmail(true);
    setEmailStatusMsg(null);
    try {
      const res = await apiService.sendTestEmail();
      if (res.success) {
        setEmailStatusMsg(
          res.activationRequired
            ? `📧 ${res.message}`
            : `✓ ${res.message || `Delivered alert to ${res.recipient}!`}`
        );
      } else {
        setEmailStatusMsg(`⚠️ ${res.error || 'Failed to send'}`);
      }
    } catch (err: any) {
      setEmailStatusMsg(`⚠️ ${err.message || 'Error sending test'}`);
    } finally {
      setIsSendingTestEmail(false);
      setTimeout(() => setEmailStatusMsg(null), 9000);
    }
  };


  const isAdmin = isAuthorizedAdmin(currentUser);

  // Auto-refresh orders every 3 seconds while modal is open so screenshots & deposits appear immediately
  useEffect(() => {
    if (!isOpen || !isAdmin) return;
    loadAuditLogs();
    loadAdminUsers();
    if (onRefreshRequests) onRefreshRequests();

    const interval = setInterval(() => {
      if (onRefreshRequests) onRefreshRequests();
    }, 3000);

    return () => clearInterval(interval);
  }, [isOpen, isAdmin]);

  const loadAdminUsers = async () => {
    setIsLoadingUsers(true);
    try {
      const res = await apiService.getAdminUsers();
      if (res.success && Array.isArray(res.users)) {
        setAdminUsers(res.users);
      }
    } catch (err: any) {
      console.warn('Could not load admin users:', err?.message);
    } finally {
      setIsLoadingUsers(false);
    }
  };

  const handleAdjustUserBalance = async (userId: string, userEmail: string) => {
    if (!isAdmin) return;
    const parsedBalance = Number(adjustBalanceInput);
    if (!Number.isFinite(parsedBalance) || parsedBalance < 0) {
      setErrorMsg('Please enter a valid positive balance ($0 or greater).');
      return;
    }

    setIsProcessing(true);
    setErrorMsg(null);
    try {
      const res = await apiService.adjustUserBalance(
        userId,
        parsedBalance,
        adjustReasonInput.trim() || 'Admin manual wallet adjustment'
      );
      if (res.success) {
        setActionMsg(
          `✅ Wallet Updated! ${userEmail}'s Live Balance has been saved at $${res.wallet.liveBalance.toFixed(2)}.`
        );
        setAdjustingUserId(null);
        if (onWalletAdjusted) {
          onWalletAdjusted(userId, res.wallet.liveBalance);
        }
        await loadAdminUsers();
        await loadAuditLogs();
        if (onRefreshRequests) onRefreshRequests();
        setTimeout(() => setActionMsg(null), 4000);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Wallet update failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  const loadAuditLogs = async () => {
    setIsLoadingLogs(true);
    try {
      const res = await apiService.getAdminAuditLogs();
      if (res.success && res.logs) {
        setAuditLogs(res.logs);
      }
    } catch (err: any) {
      console.warn('Could not load audit logs:', err?.message);
    } finally {
      setIsLoadingLogs(false);
    }
  };

  if (!isOpen || !isAdmin) return null;

  const handleAdminAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminAuthError(null);
    setIsAdminLoggingIn(true);

    try {
      const res = await apiService.adminLogin(adminEmailInput.trim(), undefined, adminKeyInput.trim() || undefined);
      if (res.success && res.user) {
        if (onAdminAuthenticated) {
          onAdminAuthenticated(res.user, res.wallet);
        }
        setActionMsg('👑 Admin authorization verified! You now have full approval privileges.');
        setTimeout(() => setActionMsg(null), 3000);
        loadAuditLogs();
      }
    } catch (err: any) {
      setAdminAuthError(err.message || 'Invalid Admin credentials or secret key.');
    } finally {
      setIsAdminLoggingIn(false);
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const pendingRequests = requests.filter((r) => r.status === 'PENDING');
  const approvedRequests = requests.filter((r) => r.status === 'APPROVED');
  const rejectedRequests = requests.filter((r) => r.status === 'REJECTED');

  const filteredRequests =
    filter === 'pending'
      ? pendingRequests
      : filter === 'approved'
      ? approvedRequests
      : filter === 'rejected'
      ? rejectedRequests
      : requests;

  const pendingWithdrawals = withdrawals.filter((w) => w.status === 'PENDING');
  const approvedWithdrawals = withdrawals.filter((w) => w.status === 'APPROVED');
  const rejectedWithdrawals = withdrawals.filter((w) => w.status === 'REJECTED');

  const filteredWithdrawals =
    withdrawalFilter === 'pending'
      ? pendingWithdrawals
      : withdrawalFilter === 'approved'
      ? approvedWithdrawals
      : withdrawalFilter === 'rejected'
      ? rejectedWithdrawals
      : withdrawals;

  const handleConfirmAction = async (requestId: string, amount: number, customerEmail?: string) => {
    if (!isAdmin) {
      setErrorMsg('Unauthorized: Only Admin accounts can approve deposits.');
      return;
    }

    setIsProcessing(true);
    setErrorMsg(null);
    try {
      await onApprove(requestId);
      setActionMsg(`✅ Success! Deposit #${requestId} ($${amount.toLocaleString()}) approved and credited immediately to ${customerEmail || 'trader'}'s wallet!`);
      loadAdminUsers();
      loadAuditLogs();
      setTimeout(() => setActionMsg(null), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Approval failed');
    } finally {
      setIsProcessing(false);
    }
  };

  // Inline Deposit Rejection (No window.prompt to avoid iframe blocks)
  const handleStartRejectDeposit = (requestId: string) => {
    setRejectingDepositId(requestId);
    setDepositRejectReason('Payment unverified / invalid transaction slip');
  };

  const handleConfirmRejectDeposit = async (requestId: string) => {
    if (!isAdmin) {
      setErrorMsg('Unauthorized: Only Admin accounts can reject deposits.');
      return;
    }

    setIsProcessing(true);
    setErrorMsg(null);
    try {
      await onReject(requestId, depositRejectReason.trim() || 'Payment unverified or rejected by broker');
      setActionMsg(`❌ Deposit order #${requestId} has been rejected.`);
      setRejectingDepositId(null);
      loadAuditLogs();
      if (onRefreshRequests) onRefreshRequests();
      setTimeout(() => setActionMsg(null), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Rejection failed');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteDeposit = async (requestId: string) => {
    if (!isAdmin) return;
    setIsProcessing(true);
    setErrorMsg(null);
    try {
      const res = await apiService.deleteDeposit(requestId);
      if (res.success) {
        setActionMsg(`🗑 Deposit #${requestId} record permanently deleted.`);
        if (onRefreshRequests) onRefreshRequests();
        setTimeout(() => setActionMsg(null), 3000);
      } else {
        setErrorMsg(res.message || 'Could not delete deposit');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to delete');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleApproveWithdrawalClick = async (withdrawalId: string, amount: number, customerEmail?: string) => {
    if (!isAdmin) {
      setErrorMsg('Unauthorized: Only Admin accounts can approve withdrawals.');
      return;
    }
    if (!onApproveWithdrawal) return;

    setIsProcessing(true);
    setErrorMsg(null);
    try {
      await onApproveWithdrawal(withdrawalId);
      setActionMsg(`✅ Success! Withdrawal #${withdrawalId} ($${amount.toLocaleString()}) approved and marked as SUCCESS!`);
      loadAuditLogs();
      if (onRefreshRequests) onRefreshRequests();
      setTimeout(() => setActionMsg(null), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Withdrawal approval failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Inline Withdrawal Rejection (No window.prompt to avoid iframe blocks)
  const handleStartRejectWithdrawal = (withdrawalId: string) => {
    setRejectingWithdrawalId(withdrawalId);
    setRejectReason('Incorrect account details / verification required');
  };

  const handleConfirmRejectWithdrawal = async (withdrawalId: string) => {
    if (!isAdmin) {
      setErrorMsg('Unauthorized: Only Admin accounts can reject withdrawals.');
      return;
    }
    if (!onRejectWithdrawal) return;

    setIsProcessing(true);
    setErrorMsg(null);
    try {
      await onRejectWithdrawal(withdrawalId, rejectReason.trim() || 'Incorrect account details / rejected by broker');
      setActionMsg(`❌ Withdrawal #${withdrawalId} rejected and refunded back to the customer's Live Balance!`);
      setRejectingWithdrawalId(null);
      loadAuditLogs();
      if (onRefreshRequests) onRefreshRequests();
      setTimeout(() => setActionMsg(null), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Withdrawal rejection failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteWithdrawal = async (withdrawalId: string) => {
    if (!isAdmin) return;
    setIsProcessing(true);
    setErrorMsg(null);
    try {
      const res = await apiService.deleteWithdrawal(withdrawalId);
      if (res.success) {
        setActionMsg(`🗑 Withdrawal #${withdrawalId} record deleted.`);
        if (onRefreshRequests) onRefreshRequests();
        setTimeout(() => setActionMsg(null), 3000);
      } else {
        setErrorMsg(res.message || 'Could not delete withdrawal');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to delete');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-[1100] flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-sm animate-in fade-in">
        <div className="relative w-full max-w-2xl max-h-[92vh] bg-[#141824] border-2 border-amber-500/50 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
          
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-[#10141f]">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center justify-center font-black">
                👑
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-black text-sm sm:text-base text-white">
                    Broker Admin Control Center
                  </h3>
                  {pendingRequests.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 font-black text-[10px] animate-pulse">
                      {pendingRequests.length} PENDING
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400">
                  Admin Permissions & Deposit Wallet Authorization
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          {/* ADMIN SECURITY GATE (If user is not logged in as Admin) */}
          {!isAdmin ? (
            <div className="p-6 flex flex-col items-center justify-center text-center space-y-4 my-auto">
              <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border-2 border-rose-500/40 text-rose-400 flex items-center justify-center shadow-lg">
                <ShieldAlert size={32} />
              </div>

              <div>
                <h4 className="font-black text-base text-white">
                  🔒 Restricted Admin Access
                </h4>
                <p className="text-xs text-slate-400 max-w-md mt-1">
                  Customers cannot access deposit approvals or change wallet balances.
                  Please enter the Admin Security Key or Login with the authorized Admin Email (<strong>{MERCHANT_EMAIL}</strong>).
                </p>
              </div>

              {adminAuthError && (
                <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/50 text-rose-300 text-xs w-full max-w-sm">
                  ⚠️ {adminAuthError}
                </div>
              )}

              <form onSubmit={handleAdminAuthSubmit} className="w-full max-w-sm space-y-3 text-left">
                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">
                    Admin Email:
                  </label>
                  <input
                    type="email"
                    value={adminEmailInput}
                    onChange={(e) => setAdminEmailInput(e.target.value)}
                    placeholder="tardingquotex614@gmail.com"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500"
                    required
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">
                    Admin Secret Key / PIN:
                  </label>
                  <input
                    type="password"
                    value={adminKeyInput}
                    onChange={(e) => setAdminKeyInput(e.target.value)}
                    placeholder="Enter Admin Secret Key"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs font-mono focus:outline-none focus:border-amber-500"
                    required
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block">
                    Default key: QUOTEX_ADMIN_786 (or your custom admin password)
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={isAdminLoggingIn}
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-lg shadow-amber-500/20"
                >
                  <KeyRound size={14} />
                  <span>{isAdminLoggingIn ? 'Verifying Admin...' : 'Unlock Admin Portal'}</span>
                </button>
              </form>
            </div>
          ) : (
            <>
              {/* LIVE ACCOUNT WIN RATE CONTROL BAR */}
              <div className="mx-3 sm:mx-5 mt-3 p-3 rounded-xl bg-gradient-to-r from-slate-900 to-[#181d2f] border border-amber-500/40 shadow-inner flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-amber-400 font-black text-xs flex items-center gap-1.5">
                      <span>🎯</span>
                      <span>Live Account Trade Win Rate:</span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-mono font-black text-xs shadow-sm ${
                        liveWinRate >= 100
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-amber-500 text-slate-950'
                      }`}
                    >
                      {liveWinRate}% ({liveWinRate >= 100 ? '100% Win Active' : liveWinRate >= 50 ? 'High' : 'Reduced'})
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5 leading-tight">
                    Live Account trade win rate is set to <strong>{liveWinRate}%</strong> (
                    {liveWinRate >= 100
                      ? 'guaranteed 100% winning mode active for all Live trades'
                      : liveWinRate >= 50
                      ? 'high win rate active'
                      : 'reduced win rate active'}
                    ). Demo account remains natural.
                  </p>
                </div>

                {onSetLiveWinRate && (
                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                    <span className="text-[10px] text-slate-400 font-bold uppercase mr-0.5">Presets:</span>
                    {[10, 15, 20, 25, 30, 45, 55, 75, 80, 100].map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => {
                          onSetLiveWinRate(rate);
                          setActionMsg(
                            rate === 100
                              ? '🏆 Live Account 100% Win Mode ACTIVATED! All Live trades will now win.'
                              : `🎯 Live Account trade win rate set to ${rate}%!`
                          );
                          setTimeout(() => setActionMsg(null), 3500);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer active:scale-95 ${
                          liveWinRate === rate
                            ? rate === 100
                              ? 'bg-emerald-500 text-slate-950 font-black shadow-md shadow-emerald-500/35 ring-1 ring-white/50'
                              : 'bg-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/30 ring-1 ring-white/40'
                            : rate === 100
                            ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/30 hover:text-white border border-emerald-500/50'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white border border-slate-700'
                        }`}
                      >
                        {rate === 100 ? '100% Win' : `${rate}%${rate === 55 ? ' (Default)' : ''}`}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Top Navigation Tabs: Deposits vs Withdrawals vs Users & Wallets vs Activity Logs */}
              <div className="grid grid-cols-4 gap-1 px-3 sm:px-5 pt-3 bg-slate-900 border-b border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className={`py-2 rounded-t-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 transition cursor-pointer ${
                    activeTab === 'orders'
                      ? 'bg-[#141824] text-amber-300 border-t-2 border-amber-500'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>📋 Deposits ({requests.length})</span>
                  {pendingRequests.length > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black animate-pulse">
                      {pendingRequests.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('withdrawals')}
                  className={`py-2 rounded-t-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 transition cursor-pointer ${
                    activeTab === 'withdrawals'
                      ? 'bg-[#141824] text-emerald-400 border-t-2 border-emerald-500'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>💸 Withdraws ({withdrawals.length})</span>
                  {pendingWithdrawals.length > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-black animate-pulse">
                      {pendingWithdrawals.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('users');
                    loadAdminUsers();
                  }}
                  className={`py-2 rounded-t-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 transition cursor-pointer ${
                    activeTab === 'users'
                      ? 'bg-[#141824] text-emerald-300 border-t-2 border-emerald-400'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Users size={13} />
                  <span>Wallets ({adminUsers.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('logs');
                    loadAuditLogs();
                  }}
                  className={`py-2 rounded-t-xl text-[11px] sm:text-xs font-black flex items-center justify-center gap-1 transition cursor-pointer ${
                    activeTab === 'logs'
                      ? 'bg-[#141824] text-blue-400 border-t-2 border-blue-500'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <FileText size={13} />
                  <span>Logs</span>
                </button>
              </div>

              {/* Toast & Error Banners */}
              {actionMsg && (
                <div className="mx-5 mt-2.5 p-2.5 rounded-xl bg-emerald-950/70 border border-emerald-500/60 text-emerald-300 text-xs font-bold flex items-center justify-between animate-in fade-in">
                  <span>{actionMsg}</span>
                  <button onClick={() => setActionMsg(null)} className="text-emerald-400 hover:text-white">✕</button>
                </div>
              )}

              {errorMsg && (
                <div className="mx-5 mt-2.5 p-2.5 rounded-xl bg-rose-950/70 border border-rose-500/60 text-rose-300 text-xs font-bold flex items-center justify-between animate-in fade-in">
                  <span>⚠️ {errorMsg}</span>
                  <button onClick={() => setErrorMsg(null)} className="text-rose-400 hover:text-white">✕</button>
                </div>
              )}

              {/* TAB 1: ORDERS LIST */}
              {activeTab === 'orders' ? (
                <>
                  {/* Filter Pills and Refresh button */}
                  <div className="px-5 pt-3 pb-2 flex items-center justify-between gap-1.5 border-b border-slate-800 text-xs overflow-x-auto">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setFilter('all')}
                        className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                          filter === 'all'
                            ? 'bg-slate-700 text-white'
                            : 'bg-slate-850 text-slate-400 hover:text-white'
                        }`}
                      >
                        All Orders ({requests.length})
                      </button>
                      <button
                        onClick={() => setFilter('pending')}
                        className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer flex items-center gap-1 ${
                          filter === 'pending'
                            ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                            : 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                        }`}
                      >
                        <span>Pending ({pendingRequests.length})</span>
                      </button>
                      <button
                        onClick={() => setFilter('approved')}
                        className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                          filter === 'approved'
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-slate-850 text-slate-400 hover:text-white'
                        }`}
                      >
                        Approved ({approvedRequests.length})
                      </button>
                      <button
                        onClick={() => setFilter('rejected')}
                        className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                          filter === 'rejected'
                            ? 'bg-rose-500 text-white'
                            : 'bg-slate-850 text-slate-400 hover:text-white'
                        }`}
                      >
                        Rejected ({rejectedRequests.length})
                      </button>
                    </div>

                    {onRefreshRequests && (
                      <button
                        onClick={onRefreshRequests}
                        title="Real-time order refresh"
                        className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-emerald-400 font-bold flex items-center gap-1 shrink-0 cursor-pointer transition border border-slate-700 text-xs"
                      >
                        <RefreshCw size={12} />
                        <span>Refresh Orders</span>
                      </button>
                    )}
                  </div>

                  {/* List of Requests */}
                  <div className="flex-1 overflow-y-auto px-5 py-3 space-y-3">
                    {filteredRequests.length === 0 ? (
                      <div className="py-12 text-center text-slate-400 space-y-2">
                        <div className="w-12 h-12 rounded-2xl bg-slate-850 flex items-center justify-center mx-auto text-slate-500">
                          <Clock size={24} />
                        </div>
                        <p className="text-xs font-semibold text-white">
                          {filter === 'pending'
                            ? 'No pending deposit requests at this time.'
                            : 'No requests found in this category.'}
                        </p>
                      </div>
                    ) : (
                      filteredRequests.map((req) => {
                        const isPending = req.status === 'PENDING';
                        const isApproved = req.status === 'APPROVED';

                        return (
                          <div
                            key={req.id}
                            className={`p-3.5 rounded-2xl border transition flex flex-col gap-2.5 ${
                              isPending
                                ? 'bg-gradient-to-br from-amber-950/30 to-slate-900 border-amber-500/60 shadow-lg shadow-amber-500/5'
                                : isApproved
                                ? 'bg-slate-900 border-emerald-500/40'
                                : 'bg-slate-900/60 border-slate-800 opacity-75'
                            }`}
                          >
                            {/* Top: Customer Email, Method, Amount, Status */}
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-sm font-black">
                                  {req.methodId === 'jazzcash' ? '💳' : req.methodId === 'binance' ? '⚡' : '₮'}
                                </div>
                                <div>
                                  <span className="font-bold text-white text-xs block leading-tight">
                                    {req.method}
                                  </span>
                                  <span className="text-[11px] text-amber-300 font-mono font-bold">
                                    Customer: {req.userEmail || 'Client Account'}
                                  </span>
                                </div>
                              </div>

                              <div className="text-right">
                                <span className="font-mono font-black text-emerald-400 text-base block leading-tight">
                                  +${(req.totalCreditAmount ?? req.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                                {(req.bonusAmount || 0) > 0 && (
                                  <span className="text-[10px] font-mono text-amber-300 font-bold block">
                                    Deposit ${req.amount.toFixed(2)} + {req.bonusPercent ?? 100}% Bonus (${req.bonusAmount!.toFixed(2)})
                                  </span>
                                )}
                                <span
                                  className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full inline-block mt-0.5 ${
                                    isPending
                                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                      : isApproved
                                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                  }`}
                                >
                                  {isPending
                                    ? '⏳ Awaiting Admin Approval'
                                    : isApproved
                                    ? `✓ Approved & Credited by ${req.reviewedBy || 'Admin'}`
                                    : '✕ Rejected'}
                                </span>
                              </div>
                            </div>

                            {/* Transaction ID Box with Copy */}
                            <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs">
                              <div>
                                <span className="text-[10px] text-slate-500 uppercase font-bold block">
                                  Customer Transaction ID (TID):
                                </span>
                                <span className="font-mono font-black text-amber-300 text-xs sm:text-sm tracking-wider">
                                  {req.txId}
                                </span>
                              </div>
                              <button
                                onClick={() => handleCopy(req.txId, req.id)}
                                className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs flex items-center gap-1 transition cursor-pointer"
                              >
                                {copiedId === req.id ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                                <span className="text-[11px]">{copiedId === req.id ? 'Copied' : 'Copy TID'}</span>
                              </button>
                            </div>

                            {/* Screenshot preview with visible thumbnail & zoom */}
                            {req.screenshotData ? (
                              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-3">
                                <img
                                  src={req.screenshotData}
                                  alt="Payment Slip Preview"
                                  className="w-14 h-14 object-cover rounded-lg border border-slate-700 cursor-pointer hover:opacity-90 shrink-0 transition hover:scale-105"
                                  onClick={() => setPreviewScreenshot(req.screenshotData || null)}
                                />
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                                    <Camera size={14} className="text-amber-400 shrink-0" />
                                    <span>Payment Slip Attached</span>
                                  </div>
                                  <p className="text-[10px] text-slate-400 mt-0.5 truncate">
                                    Click thumbnail or button to zoom
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => setPreviewScreenshot(req.screenshotData || null)}
                                    className="text-xs text-emerald-400 hover:text-emerald-300 font-bold flex items-center gap-1 mt-1 cursor-pointer"
                                  >
                                    <Eye size={13} />
                                    <span>Bari Tasweer Dekhein (Zoom Full Size)</span>
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="p-2 rounded-lg bg-slate-950/60 border border-slate-800/80 text-[11px] text-slate-500 italic">
                                No payment slip attached with this order
                              </div>
                            )}

                            {/* Timestamps & Actions */}
                            <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5 font-mono">
                              <span>Order ID: #{req.id}</span>
                              <div className="flex items-center gap-2">
                                <span>{new Date(req.time).toLocaleString()}</span>
                                {!isPending && (
                                  <button
                                    type="button"
                                    disabled={isProcessing}
                                    onClick={() => handleDeleteDeposit(req.id)}
                                    className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 transition cursor-pointer"
                                    title="Delete this processed record from history"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* STRICT ADMIN-ONLY APPROVE & REJECT BUTTONS (Rule 3 & 4) */}
                            {isPending && (
                              <div className="pt-2 border-t border-slate-800">
                                {rejectingDepositId === req.id ? (
                                  <div className="p-2.5 rounded-xl bg-rose-950/30 border border-rose-500/40 space-y-2 animate-in fade-in">
                                    <div className="flex items-center justify-between text-xs font-bold text-rose-300">
                                      <span>Deposit Reject Karne Ki Wajah (Reason):</span>
                                      <span className="text-[10px] text-slate-400">Order #{req.id}</span>
                                    </div>
                                    <input
                                      type="text"
                                      value={depositRejectReason}
                                      onChange={(e) => setDepositRejectReason(e.target.value)}
                                      className="w-full px-2.5 py-1.5 bg-slate-950 border border-rose-500/50 rounded-lg text-white text-xs focus:outline-none focus:border-rose-400"
                                      placeholder="e.g. Invalid TID or slip unverified"
                                    />
                                    <div className="flex gap-2">
                                      <button
                                        type="button"
                                        disabled={isProcessing}
                                        onClick={() => handleConfirmRejectDeposit(req.id)}
                                        className="flex-1 py-1.5 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-black text-xs transition flex items-center justify-center gap-1 cursor-pointer active:scale-95 disabled:opacity-50"
                                      >
                                        <XCircle size={14} />
                                        <span>Confirm Reject</span>
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isProcessing}
                                        onClick={() => setRejectingDepositId(null)}
                                        className="py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="grid grid-cols-2 gap-2">
                                    <button
                                      disabled={isProcessing}
                                      onClick={() => handleConfirmAction(req.id, req.totalCreditAmount ?? req.amount, req.userEmail)}
                                      className="py-2.5 px-3 rounded-xl bg-[#00e676] hover:bg-[#00c853] text-slate-950 font-black text-xs transition flex items-center justify-center gap-1.5 shadow-md shadow-emerald-500/20 cursor-pointer active:scale-95 disabled:opacity-50"
                                    >
                                      <CheckCircle2 size={15} className="stroke-[2.5]" />
                                      <span>Approve & Credit ${(req.totalCreditAmount ?? req.amount).toLocaleString()}</span>
                                    </button>

                                    <button
                                      disabled={isProcessing}
                                      onClick={() => handleStartRejectDeposit(req.id)}
                                      className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-rose-950/60 hover:text-rose-300 text-slate-300 font-bold text-xs transition flex items-center justify-center gap-1.5 border border-slate-700 hover:border-rose-500/50 cursor-pointer active:scale-95 disabled:opacity-50"
                                    >
                                      <XCircle size={15} />
                                      <span>Reject Order</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </>
              ) : activeTab === 'withdrawals' ? (
                /* TAB 2: COMPLETE WITHDRAWAL MANAGEMENT SYSTEM */
                <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
                  {/* Status Filter Bar */}
                  <div className="px-5 py-2.5 bg-[#121622] border-b border-slate-800 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar shrink-0">
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <span className="text-slate-400 text-[11px] mr-1">Status:</span>
                      {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => {
                        const count =
                          st === 'all'
                            ? withdrawals.length
                            : st === 'pending'
                            ? pendingWithdrawals.length
                            : st === 'approved'
                            ? approvedWithdrawals.length
                            : rejectedWithdrawals.length;
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setWithdrawalFilter(st)}
                            className={`px-2.5 py-1 rounded-lg capitalize transition cursor-pointer text-xs font-black ${
                              withdrawalFilter === st
                                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                                : 'bg-slate-800/80 hover:bg-slate-750 text-slate-300 hover:text-white'
                            }`}
                          >
                            <span>{st}</span>
                            <span className="ml-1 opacity-80">({count})</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="text-[11px] font-mono font-bold text-amber-300 shrink-0">
                      Pending: ${pendingWithdrawals.reduce((sum, w) => sum + w.amount, 0).toFixed(2)}
                    </div>
                  </div>

                  {/* Withdrawals List */}
                  <div className="flex-1 overflow-y-auto px-5 py-3 space-y-3">
                    {filteredWithdrawals.length === 0 ? (
                      <div className="py-16 text-center text-slate-500 text-xs">
                        <AlertCircle size={24} className="mx-auto mb-2 opacity-40 text-amber-400" />
                        <p className="font-semibold text-slate-300">No withdrawal requests found under this filter.</p>
                        <p className="text-[11px] mt-1 text-slate-500">When users submit withdrawals, they will appear here immediately in real time.</p>
                      </div>
                    ) : (
                      filteredWithdrawals.map((w) => {
                        const isPending = w.status === 'PENDING';
                        const isApproved = w.status === 'APPROVED';
                        const isRejected = w.status === 'REJECTED';

                        return (
                          <div
                            key={w.id}
                            className={`p-4 rounded-2xl border transition ${
                              isPending
                                ? 'bg-slate-900/90 border-amber-500/60 shadow-lg shadow-amber-500/5'
                                : isApproved
                                ? 'bg-slate-900/60 border-emerald-500/40'
                                : 'bg-slate-900/40 border-rose-500/40 opacity-80'
                            }`}
                          >
                            {/* Card Header: ID, Time & Status */}
                            <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-black text-xs text-white">#{w.id}</span>
                                <span className="text-[10px] text-slate-400 font-mono">
                                  {new Date(w.time).toLocaleString()}
                                </span>
                              </div>

                              <div>
                                {isPending && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-black uppercase flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                                    <span>Pending Approval</span>
                                  </span>
                                )}
                                {isApproved && (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-black uppercase flex items-center gap-1">
                                    <Check size={11} className="stroke-[3]" />
                                    <span>Success / Approved</span>
                                  </span>
                                )}
                                {isRejected && (
                                  <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[10px] font-black uppercase">
                                    Rejected & Refunded
                                  </span>
                                )}
                                {w.status === 'CANCELLED' && (
                                  <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700 text-[10px] font-bold uppercase">
                                    Cancelled by User
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Card Body: User Info & Amount */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-3">
                              <div className="space-y-1.5 text-xs">
                                <div>
                                  <span className="text-slate-400 text-[11px] block">Customer:</span>
                                  <span className="font-bold text-white break-all">{w.userEmail || 'Trader'}</span>
                                  {w.userId && (
                                    <span className="text-[10px] font-mono text-slate-500 block">ID: {w.userId}</span>
                                  )}
                                </div>

                                <div>
                                  <span className="text-slate-400 text-[11px] block">Payment Gateway:</span>
                                  <span className="font-extrabold text-amber-400">{w.method}</span>
                                </div>
                              </div>

                              <div className="space-y-1.5 text-xs sm:text-right">
                                <div>
                                  <span className="text-slate-400 text-[11px] block">Withdrawal Amount:</span>
                                  <span className="font-mono font-black text-xl text-emerald-400">
                                    ${w.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </span>
                                </div>

                                <div>
                                  <span className="text-slate-400 text-[11px] block">Destination Account / Wallet:</span>
                                  <div className="flex items-center gap-1 sm:justify-end">
                                    <span className="font-mono font-bold text-white bg-slate-950 px-2 py-0.5 rounded border border-slate-800 break-all text-[11px]">
                                      {w.destinationAccount}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleCopy(w.destinationAccount, w.id)}
                                      className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
                                      title="Copy account address"
                                    >
                                      {copiedId === w.id ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                                    </button>
                                  </div>
                                  {w.accountTitle && (
                                    <span className="text-[10px] text-slate-400 block mt-0.5">
                                      Title: <b className="text-slate-200">{w.accountTitle}</b>
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Note / Audit info */}
                            {w.note && (
                              <div className="p-2 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-300 mb-2">
                                <span className="text-slate-500">Note: </span>
                                <span>{w.note}</span>
                              </div>
                            )}

                            {/* Timestamps & Actions */}
                            <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5 font-mono mb-2">
                              <span>Withdrawal ID: #{w.id}</span>
                              <div className="flex items-center gap-2">
                                <span>{new Date(w.time).toLocaleString()}</span>
                                {!isPending && (
                                  <button
                                    type="button"
                                    disabled={isProcessing}
                                    onClick={() => handleDeleteWithdrawal(w.id)}
                                    className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 transition cursor-pointer"
                                    title="Delete this processed withdrawal from history"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Actions (if Pending) */}
                            {isPending && (
                              <div className="pt-2 border-t border-slate-800">
                                {rejectingWithdrawalId === w.id ? (
                                  <div className="p-2.5 rounded-xl bg-rose-950/30 border border-rose-500/40 space-y-2 animate-in fade-in">
                                    <div className="flex items-center justify-between text-xs font-bold text-rose-300">
                                      <span>Withdrawal Reject Karne Ki Wajah (Reason):</span>
                                      <span className="text-[10px] text-slate-400">ID #{w.id}</span>
                                    </div>
                                    <input
                                      type="text"
                                      value={rejectReason}
                                      onChange={(e) => setRejectReason(e.target.value)}
                                      className="w-full px-2.5 py-1.5 bg-slate-950 border border-rose-500/50 rounded-lg text-white text-xs focus:outline-none focus:border-rose-400"
                                      placeholder="e.g. Incorrect account details / verification required"
                                    />
                                    <div className="flex gap-2">
                                      <button
                                        type="button"
                                        disabled={isProcessing}
                                        onClick={() => handleConfirmRejectWithdrawal(w.id)}
                                        className="flex-1 py-1.5 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-black text-xs transition flex items-center justify-center gap-1 cursor-pointer active:scale-95 disabled:opacity-50"
                                      >
                                        <XCircle size={14} />
                                        <span>Confirm Reject & Refund</span>
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isProcessing}
                                        onClick={() => setRejectingWithdrawalId(null)}
                                        className="py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex gap-2">
                                    <button
                                      type="button"
                                      disabled={isProcessing}
                                      onClick={() => handleApproveWithdrawalClick(w.id, w.amount, w.userEmail)}
                                      className="flex-1 py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-md shadow-emerald-500/20 active:scale-95 disabled:opacity-50"
                                    >
                                      <CheckCircle2 size={15} className="stroke-[2.5]" />
                                      <span>Approve (Mark Success)</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isProcessing}
                                      onClick={() => handleStartRejectWithdrawal(w.id)}
                                      className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-rose-950/60 hover:text-rose-300 text-slate-300 font-bold text-xs transition border border-slate-700 hover:border-rose-500/50 cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-50"
                                    >
                                      <XCircle size={15} />
                                      <span>Reject & Refund</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              ) : activeTab === 'users' ? (
                /* TAB 3: REGISTERED USERS & WALLETS MANAGEMENT */
                <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
                  <div className="px-5 py-2.5 bg-[#121622] border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search by email or Trader ID..."
                      className="flex-1 px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={loadAdminUsers}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 border border-slate-700"
                    >
                      <RefreshCw size={12} className={isLoadingUsers ? 'animate-spin' : ''} />
                      <span>Refresh</span>
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto px-5 py-3 space-y-2.5">
                    {adminUsers
                      .filter((u) => {
                        const q = userSearch.trim().toLowerCase();
                        if (!q) return true;
                        return u.email.toLowerCase().includes(q) || u.id.toLowerCase().includes(q);
                      })
                      .map((u) => {
                        const isAdjusting = adjustingUserId === u.id;
                        return (
                          <div
                            key={u.id}
                            className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-white text-xs truncate">{u.email}</span>
                                  <span
                                    className={`text-[9px] font-mono font-black px-1.5 py-0.2 rounded ${
                                      u.role === 'ADMIN'
                                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                        : 'bg-slate-800 text-slate-300'
                                    }`}
                                  >
                                    {u.role}
                                  </span>
                                </div>
                                <span className="text-[10px] font-mono text-slate-400 block mt-0.5">
                                  Trader ID: {u.id}
                                </span>
                              </div>

                              <div className="text-right shrink-0">
                                <span className="font-mono font-black text-emerald-400 text-base block leading-tight">
                                  ${u.liveBalance.toFixed(2)}
                                </span>
                                <span className="text-[10px] text-slate-400">
                                  Approved: ${u.approvedDepositsAmount.toFixed(2)}
                                  {u.pendingDepositsAmount > 0 && (
                                    <span className="text-amber-300 font-bold ml-1">
                                      • ⏳ ${u.pendingDepositsAmount.toFixed(2)} Pending
                                    </span>
                                  )}
                                </span>
                              </div>
                            </div>

                            {isAdjusting ? (
                              <div className="p-2.5 rounded-xl bg-slate-950 border border-emerald-500/40 space-y-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[10px] text-slate-400 font-bold">Quick Add:</span>
                                  {[10, 50, 100, 500].map((addAmt) => (
                                    <button
                                      key={addAmt}
                                      type="button"
                                      onClick={() => {
                                        const base = Number.isFinite(Number(adjustBalanceInput))
                                          ? Number(adjustBalanceInput)
                                          : u.liveBalance;
                                        setAdjustBalanceInput((Math.round((base + addAmt) * 100) / 100).toString());
                                      }}
                                      className="px-2 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-mono font-bold text-[10px] cursor-pointer"
                                    >
                                      +${addAmt}
                                    </button>
                                  ))}
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <div>
                                    <label className="text-[10px] text-slate-400 block mb-0.5">
                                      New Live Balance ($ USD):
                                    </label>
                                    <input
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      value={adjustBalanceInput}
                                      onChange={(e) => setAdjustBalanceInput(e.target.value)}
                                      className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white font-mono text-xs focus:outline-none focus:border-emerald-500"
                                    />
                                  </div>
                                  <div>
                                    <label className="text-[10px] text-slate-400 block mb-0.5">
                                      Reason / Note:
                                    </label>
                                    <input
                                      type="text"
                                      value={adjustReasonInput}
                                      onChange={(e) => setAdjustReasonInput(e.target.value)}
                                      className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs focus:outline-none focus:border-emerald-500"
                                    />
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={isProcessing}
                                    onClick={() => handleAdjustUserBalance(u.id, u.email)}
                                    className="flex-1 py-1.5 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition cursor-pointer disabled:opacity-50"
                                  >
                                    Save New Balance
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isProcessing}
                                    onClick={() => setAdjustingUserId(null)}
                                    className="py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-center justify-between pt-1.5 border-t border-slate-800/80">
                                <span className="text-[10px] text-slate-500 font-mono">
                                  Last Login: {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : 'N/A'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAdjustingUserId(u.id);
                                    setAdjustBalanceInput(u.liveBalance.toString());
                                    setAdjustReasonInput('Admin manual wallet credit');
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-bold text-[11px] transition cursor-pointer flex items-center gap-1"
                                >
                                  <Wallet size={12} />
                                  <span>Adjust / Credit Balance</span>
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    {adminUsers.length === 0 && !isLoadingUsers && (
                      <div className="py-12 text-center text-slate-500 text-xs">
                        No registered users found.
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* TAB 4: COMPLETE ADMIN ACTIVITY AUDIT LOG (Rule 9) */
                <div className="flex-1 overflow-y-auto px-5 py-3 space-y-2.5">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800 text-xs">
                    <span className="text-slate-400">Admin Activity Audit Trail:</span>
                    <button
                      onClick={loadAuditLogs}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-400 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw size={12} className={isLoadingLogs ? 'animate-spin' : ''} />
                      <span>Refresh Logs</span>
                    </button>
                  </div>

                  {auditLogs.length === 0 ? (
                    <div className="py-12 text-center text-slate-500 text-xs">
                      No admin activity logged yet.
                    </div>
                  ) : (
                    auditLogs.map((log) => {
                      const isApproved = log.action === 'DEPOSIT_APPROVED';
                      const isRejected = log.action === 'DEPOSIT_REJECTED';

                      return (
                        <div
                          key={log.id}
                          className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                                isApproved
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  : isRejected
                                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                              }`}
                            >
                              {log.action}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              {new Date(log.timestamp).toLocaleString()}
                            </span>
                          </div>

                          <p className="text-slate-200 font-semibold">{log.details}</p>

                          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 pt-1">
                            <span>Admin: <strong className="text-amber-300">{log.adminEmail}</strong></span>
                            {log.previousBalance !== undefined && log.newBalance !== undefined && (
                              <span>
                                Balance: ${log.previousBalance.toFixed(2)} ➔{' '}
                                <strong className="text-emerald-400">${log.newBalance.toFixed(2)}</strong>
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </>
          )}

          {/* Footer with Resend Email Indicator */}
          <div className="p-3.5 border-t border-slate-800 bg-[#10141f] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="flex items-center gap-1.5 text-[11px]">
                <ShieldCheck size={14} className="text-amber-400" />
                <span>Admin: {currentUser?.email || MERCHANT_EMAIL}</span>
              </span>

              {isAdmin && (
                <div className="flex items-center gap-1.5 pl-2 border-l border-slate-800">
                  <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Static Mode: Active
                  </span>

                  <button
                    type="button"
                    onClick={handleSendTestEmail}
                    disabled={isSendingTestEmail}
                    className="px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[10px] font-bold transition flex items-center gap-1 cursor-pointer"
                    title="Send an automated test alert to verified Admin Gmail"
                  >
                    <Mail size={11} className={isSendingTestEmail ? 'animate-bounce text-emerald-400' : ''} />
                    <span>{isSendingTestEmail ? 'Sending...' : 'Test Alert'}</span>
                  </button>

                  {emailStatusMsg && (
                    <span className="text-[10px] font-semibold text-emerald-400 animate-fade-in">
                      {emailStatusMsg}
                    </span>
                  )}
                </div>
              )}
            </div>

            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>

      {/* Screenshot Modal Lightbox */}
      {previewScreenshot && (
        <div className="fixed inset-0 z-[1300] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md animate-in fade-in">
          <div className="relative max-w-2xl max-h-[90vh] bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden p-3 flex flex-col">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <span className="text-xs font-bold text-white">Payment Receipt Inspection</span>
              <button
                onClick={() => setPreviewScreenshot(null)}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-auto p-2 flex items-center justify-center">
              <img
                src={previewScreenshot}
                alt="Enlarged Slip"
                className="max-h-[75vh] w-auto rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
