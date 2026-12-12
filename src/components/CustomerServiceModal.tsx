import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Headphones,
  Send,
  Mail,
  Copy,
  Check,
  Clock,
  ChevronDown,
  ChevronUp,
  Ticket,
  HelpCircle,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { UserAccount } from '../types/trading';
import { apiService, isAuthorizedAdmin, SupportTicket } from '../utils/apiService';
import { MERCHANT_EMAIL } from '../utils/emailOrderService';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserAccount | null;
  onOpenDeposit?: (tab?: 'deposit' | 'withdraw' | 'history') => void;
}

const SUPPORT_CATEGORIES = [
  'Deposit Issue',
  'Withdrawal / Payout',
  'Account & Verification',
  'Trading / Chart Issue',
  'Bonus & Promotions',
  'Other',
];

const FAQ_ITEMS = [
  {
    q: 'How long does it take for a deposit to be credited?',
    a: 'Once you submit your deposit with a valid Transaction ID (TID) and payment screenshot, our billing desk verifies and credits your Live balance within 5 to 15 minutes.',
  },
  {
    q: 'How do withdrawals work and can I cancel a pending payout?',
    a: 'Withdrawal requests are reviewed in the order received. While a payout is in Waiting status, you can cancel it anytime from the Withdrawal or Payments tab to refund the amount immediately back to your Live balance.',
  },
  {
    q: 'Why does my account show a Demo balance and a Live balance?',
    a: 'Every account includes a free $10,000 Demo balance for practice and a separate Live Account wallet synced with the server database. You can switch between Demo and Live at any time from the balance bar at the top.',
  },
  {
    q: 'What should I include when reporting a deposit or payout issue?',
    a: 'Include your Transaction ID (TID), exact amount, payment method (Binance Pay, USDT, JazzCash, EasyPaisa, etc.), and date/time so our Customer Service team can resolve it faster.',
  },
  {
    q: 'How can I change my account password or display currency?',
    a: 'Open your Account profile from the bottom navigation bar or More menu to update your password or preferred account currency (USD, PKR, EUR).',
  },
];

function formatTicketTime(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export const CustomerServiceModal: React.FC<Props> = ({
  isOpen,
  onClose,
  currentUser,
  onOpenDeposit,
}) => {
  const [activeTab, setActiveTab] = useState<'contact' | 'tickets' | 'faq'>('contact');
  const [category, setCategory] = useState<string>(SUPPORT_CATEGORIES[0]);
  const [subject, setSubject] = useState<string>('');
  const [message, setMessage] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdTicket, setCreatedTicket] = useState<SupportTicket | null>(null);

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [isLoadingTickets, setIsLoadingTickets] = useState<boolean>(false);
  const [copiedEmail, setCopiedEmail] = useState<boolean>(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  // Admin inline reply state
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyStatuses, setReplyStatuses] = useState<Record<string, 'IN_PROGRESS' | 'RESOLVED'>>({});
  const [sendingReplyId, setSendingReplyId] = useState<string | null>(null);

  const isAdminUser = isAuthorizedAdmin(currentUser);

  const loadTickets = useCallback(async () => {
    if (!currentUser || !apiService.getToken()) {
      setTickets([]);
      return;
    }
    setIsLoadingTickets(true);
    try {
      const res = await apiService.getSupportTickets();
      if (res.success && Array.isArray(res.tickets)) {
        setTickets(res.tickets);
      }
    } catch {
      // Keep existing list on transient error
    } finally {
      setIsLoadingTickets(false);
    }
  }, [currentUser]);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      setCreatedTicket(null);
      loadTickets();
    }
  }, [isOpen, loadTickets]);

  if (!isOpen) return null;

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setCreatedTicket(null);

    if (!currentUser || !apiService.getToken()) {
      setErrorMsg('Please log in to submit a Customer Service request.');
      return;
    }
    if (subject.trim().length < 3) {
      setErrorMsg('Please enter a short subject (at least 3 characters).');
      return;
    }
    if (message.trim().length < 5) {
      setErrorMsg('Please describe your issue in detail (at least 5 characters).');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiService.createSupportTicket({
        category,
        subject: subject.trim(),
        message: message.trim(),
      });
      if (res.success && res.ticket) {
        setCreatedTicket(res.ticket);
        setTickets((prev) => [res.ticket, ...prev]);
        setSubject('');
        setMessage('');
      } else {
        setErrorMsg('Could not submit support request. Please try again.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to submit support request right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminReply = async (ticketId: string) => {
    const text = (replyDrafts[ticketId] || '').trim();
    if (!text) return;
    setSendingReplyId(ticketId);
    try {
      const targetStatus = replyStatuses[ticketId] || 'RESOLVED';
      const res = await apiService.replySupportTicket(ticketId, text, targetStatus);
      if (res.success && res.ticket) {
        setTickets((prev) => prev.map((t) => (t.id === ticketId ? res.ticket : t)));
        setReplyDrafts((prev) => ({ ...prev, [ticketId]: '' }));
      }
    } catch {
      // Keep draft so admin can retry
    } finally {
      setSendingReplyId(null);
    }
  };

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(MERCHANT_EMAIL);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92vh] sm:max-h-[88vh] bg-[#171a24] border-t sm:border border-[#282e40] rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-[#1c202e] border-b border-[#282e40] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#2694ff]/15 border border-[#2694ff]/35 flex items-center justify-center text-[#2694ff] shrink-0">
              <Headphones size={20} />
            </div>
            <div>
              <h2 className="text-[17px] font-bold text-white leading-tight">
                Customer Service
              </h2>
              <p className="text-[11.5px] text-[#848da3] mt-0.5 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#18b35e]" />
                <span>24/7 Support Center</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6e7588] hover:text-white hover:bg-[#252a3b] transition cursor-pointer"
            aria-label="Close Customer Service"
          >
            <X size={21} />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="grid grid-cols-3 bg-[#1b1f2c] border-b border-[#282e40] px-3 pt-2 gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('contact')}
            className={`py-2.5 text-xs font-bold rounded-t-lg border-b-2 transition cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'contact'
                ? 'border-[#2694ff] text-white bg-[#222634]/70'
                : 'border-transparent text-[#848da3] hover:text-slate-200'
            }`}
          >
            <Send size={13} />
            <span>Contact Us</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('tickets');
              loadTickets();
            }}
            className={`py-2.5 text-xs font-bold rounded-t-lg border-b-2 transition cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'tickets'
                ? 'border-[#2694ff] text-white bg-[#222634]/70'
                : 'border-transparent text-[#848da3] hover:text-slate-200'
            }`}
          >
            <Ticket size={13} />
            <span>{isAdminUser ? 'All Tickets' : 'My Tickets'}</span>
            {tickets.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-[#2694ff] text-white text-[10px] font-bold">
                {tickets.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('faq')}
            className={`py-2.5 text-xs font-bold rounded-t-lg border-b-2 transition cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'faq'
                ? 'border-[#2694ff] text-white bg-[#222634]/70'
                : 'border-transparent text-[#848da3] hover:text-slate-200'
            }`}
          >
            <HelpCircle size={13} />
            <span>FAQ</span>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* ===================== TAB 1: CONTACT SUPPORT ===================== */}
          {activeTab === 'contact' && (
            <>
              {/* Direct Support Email Card */}
              <div className="p-3.5 rounded-xl bg-[#222634] border border-[#2d3347] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#18b35e]/15 border border-[#18b35e]/30 flex items-center justify-center text-[#18b35e] shrink-0">
                    <Mail size={17} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] text-[#848da3] font-medium">Official Support Email</p>
                    <p className="text-xs sm:text-[13px] font-semibold text-white truncate">
                      {MERCHANT_EMAIL}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="px-2.5 py-1.5 rounded-lg bg-[#2c3246] hover:bg-[#363d54] text-xs font-semibold text-white flex items-center gap-1.5 shrink-0 transition cursor-pointer"
                >
                  {copiedEmail ? <Check size={13} className="text-[#18b35e]" /> : <Copy size={13} />}
                  <span>{copiedEmail ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              {/* Account Reference Banner */}
              {currentUser && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#1b1f2c] border border-[#282e40] flex items-center justify-between text-xs">
                  <span className="text-[#848da3] truncate pr-2">{currentUser.email}</span>
                  <span className="font-mono text-[#a3acc2] shrink-0">ID: {currentUser.id}</span>
                </div>
              )}

              {/* Success Confirmation */}
              {createdTicket && (
                <div className="p-3.5 rounded-xl bg-[#18b35e]/12 border border-[#18b35e]/40 flex items-start gap-2.5">
                  <CheckCircle2 size={18} className="text-[#18b35e] shrink-0 mt-0.5" />
                  <div className="text-xs space-y-1 flex-1">
                    <p className="font-bold text-white">
                      Support Ticket #{createdTicket.id} Submitted
                    </p>
                    <p className="text-slate-300 leading-relaxed">
                      Our Customer Service team has received your message and will reply shortly. You can track replies in the <strong>My Tickets</strong> tab.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('tickets')}
                      className="mt-1 inline-block text-[#2694ff] hover:text-[#55acff] font-semibold cursor-pointer"
                    >
                      View My Tickets →
                    </button>
                  </div>
                </div>
              )}

              {/* Error Alert */}
              {errorMsg && (
                <div className="p-3 rounded-xl bg-[#e05347]/15 border border-[#e05347]/40 flex items-center gap-2 text-xs text-rose-200">
                  <AlertCircle size={15} className="text-[#e05347] shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Support Request Form */}
              <form onSubmit={handleSubmitTicket} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#a3acc2] mb-2">
                    Select Issue Category
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {SUPPORT_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`px-3 py-2 rounded-lg text-xs font-semibold text-left transition cursor-pointer border ${
                          category === cat
                            ? 'bg-[#2694ff]/15 border-[#2694ff] text-white'
                            : 'bg-[#222634] border-[#2d3347] text-[#a3acc2] hover:text-white hover:bg-[#292e3f]'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="cs-subject" className="block text-xs font-semibold text-[#a3acc2] mb-1.5">
                    Subject
                  </label>
                  <input
                    id="cs-subject"
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    maxLength={120}
                    placeholder="e.g. Deposit confirmation or withdrawal status"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#222634] border border-[#2d3347] text-sm text-white placeholder-[#62697d] focus:outline-none focus:border-[#2694ff]"
                  />
                </div>

                <div>
                  <label htmlFor="cs-message" className="block text-xs font-semibold text-[#a3acc2] mb-1.5">
                    Message
                  </label>
                  <textarea
                    id="cs-message"
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    maxLength={2000}
                    placeholder="Describe your question or include your Transaction ID (TID) and amount..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#222634] border border-[#2d3347] text-sm text-white placeholder-[#62697d] focus:outline-none focus:border-[#2694ff] resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 rounded-xl bg-[#05a84e] hover:bg-[#049444] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition active:scale-[0.99] cursor-pointer shadow-md"
                >
                  <Send size={15} />
                  <span>{isSubmitting ? 'Submitting Request...' : 'Send to Customer Service'}</span>
                </button>
              </form>

              {/* Quick Shortcuts */}
              {onOpenDeposit && (
                <div className="pt-1 flex items-center justify-between gap-2 text-xs text-[#848da3]">
                  <span className="flex items-center gap-1.5">
                    <Clock size={13} className="text-[#2694ff]" />
                    <span>Avg. response: 5–15 min</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenDeposit('history');
                    }}
                    className="text-[#2694ff] hover:text-[#55acff] font-semibold cursor-pointer"
                  >
                    Check Payments History →
                  </button>
                </div>
              )}
            </>
          )}

          {/* ===================== TAB 2: MY TICKETS ===================== */}
          {activeTab === 'tickets' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#848da3]">
                  {isAdminUser
                    ? 'Viewing all customer support requests'
                    : 'Your submitted support requests & replies'}
                </p>
                <button
                  type="button"
                  onClick={loadTickets}
                  disabled={isLoadingTickets}
                  className="px-2.5 py-1 rounded-lg bg-[#222634] hover:bg-[#2a2f40] border border-[#2d3347] text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer transition"
                >
                  <RefreshCw size={12} className={isLoadingTickets ? 'animate-spin' : ''} />
                  <span>Refresh</span>
                </button>
              </div>

              {isLoadingTickets && tickets.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#848da3]">Loading tickets...</div>
              ) : tickets.length === 0 ? (
                <div className="py-10 px-4 rounded-xl bg-[#222634] border border-[#2d3347] text-center space-y-2">
                  <Ticket size={28} className="mx-auto text-[#5e6578]" />
                  <p className="text-sm font-semibold text-white">No support tickets yet</p>
                  <p className="text-xs text-[#848da3]">
                    Need help with a deposit, withdrawal, or your account? Send a request from the Contact Us tab.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('contact')}
                    className="mt-2 px-4 py-2 rounded-lg bg-[#2694ff] hover:bg-[#1f83e6] text-white text-xs font-bold cursor-pointer transition"
                  >
                    New Support Request
                  </button>
                </div>
              ) : (
                tickets.map((ticket) => {
                  const statusColor =
                    ticket.status === 'RESOLVED'
                      ? 'text-[#18b35e] bg-[#18b35e]/15 border-[#18b35e]/30'
                      : ticket.status === 'IN_PROGRESS'
                      ? 'text-[#2694ff] bg-[#2694ff]/15 border-[#2694ff]/30'
                      : 'text-amber-400 bg-amber-500/15 border-amber-500/30';

                  const statusLabel =
                    ticket.status === 'RESOLVED'
                      ? 'Resolved'
                      : ticket.status === 'IN_PROGRESS'
                      ? 'In Progress'
                      : 'Open';

                  return (
                    <div
                      key={ticket.id}
                      className="p-3.5 rounded-xl bg-[#222634] border border-[#2d3347] space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-bold text-[#2694ff]">
                              #{ticket.id}
                            </span>
                            <span className="text-[11px] text-[#848da3]">• {ticket.category}</span>
                          </div>
                          <h4 className="text-sm font-bold text-white mt-0.5 break-words">
                            {ticket.subject}
                          </h4>
                          {isAdminUser && (
                            <p className="text-[11px] text-[#848da3] mt-0.5">
                              From: {ticket.userEmail} ({ticket.userId})
                            </p>
                          )}
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-bold shrink-0 ${statusColor}`}
                        >
                          {statusLabel}
                        </span>
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap bg-[#191d29] p-2.5 rounded-lg border border-[#282e40]">
                        {ticket.message}
                      </p>

                      <p className="text-[11px] text-[#6d7488]">{formatTicketTime(ticket.createdAt)}</p>

                      {/* Support Replies */}
                      {ticket.replies && ticket.replies.length > 0 && (
                        <div className="space-y-2 pt-1 border-t border-[#2d3347]">
                          {ticket.replies.map((rep) => (
                            <div
                              key={rep.id}
                              className="p-2.5 rounded-lg bg-[#18b35e]/10 border border-[#18b35e]/25 space-y-1"
                            >
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-bold text-[#18b35e]">Customer Service Reply</span>
                                <span className="text-[#848da3]">{formatTicketTime(rep.createdAt)}</span>
                              </div>
                              <p className="text-xs text-slate-100 whitespace-pre-wrap leading-relaxed">
                                {rep.text}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Admin Reply Controls */}
                      {isAdminUser && (
                        <div className="pt-2 border-t border-[#2d3347] space-y-2">
                          <textarea
                            rows={2}
                            value={replyDrafts[ticket.id] || ''}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                            }
                            placeholder="Write Customer Service reply..."
                            className="w-full px-3 py-2 rounded-lg bg-[#171a24] border border-[#2d3347] text-xs text-white placeholder-[#62697d] focus:outline-none focus:border-[#2694ff] resize-none"
                          />
                          <div className="flex items-center justify-between gap-2">
                            <select
                              value={replyStatuses[ticket.id] || 'RESOLVED'}
                              onChange={(e) =>
                                setReplyStatuses((prev) => ({
                                  ...prev,
                                  [ticket.id]: e.target.value as 'IN_PROGRESS' | 'RESOLVED',
                                }))
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-[#171a24] border border-[#2d3347] text-xs text-slate-200 focus:outline-none"
                            >
                              <option value="IN_PROGRESS">Mark In Progress</option>
                              <option value="RESOLVED">Mark Resolved</option>
                            </select>
                            <button
                              type="button"
                              disabled={sendingReplyId === ticket.id || !(replyDrafts[ticket.id] || '').trim()}
                              onClick={() => handleAdminReply(ticket.id)}
                              className="px-3.5 py-1.5 rounded-lg bg-[#2694ff] hover:bg-[#1d83e6] disabled:opacity-50 text-white text-xs font-bold transition cursor-pointer"
                            >
                              {sendingReplyId === ticket.id ? 'Sending...' : 'Send Reply'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ===================== TAB 3: FAQ ===================== */}
          {activeTab === 'faq' && (
            <div className="space-y-2.5">
              {FAQ_ITEMS.map((item, idx) => {
                const isExpanded = openFaqIndex === idx;
                return (
                  <div
                    key={item.q}
                    className="rounded-xl bg-[#222634] border border-[#2d3347] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isExpanded ? null : idx)}
                      className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left cursor-pointer hover:bg-[#282d3e] transition"
                    >
                      <span className="text-[13.5px] font-semibold text-white leading-snug">
                        {item.q}
                      </span>
                      {isExpanded ? (
                        <ChevronUp size={16} className="text-[#848da3] shrink-0" />
                      ) : (
                        <ChevronDown size={16} className="text-[#848da3] shrink-0" />
                      )}
                    </button>
                    {isExpanded && (
                      <div className="px-4 pb-3.5 pt-0.5 text-xs text-[#a9b2c6] leading-relaxed border-t border-[#2a3044]">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => setActiveTab('contact')}
                  className="text-xs font-semibold text-[#2694ff] hover:text-[#55acff] cursor-pointer"
                >
                  Still need help? Contact Customer Service →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
