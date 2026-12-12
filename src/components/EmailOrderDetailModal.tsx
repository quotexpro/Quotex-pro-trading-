import React, { useState } from 'react';
import { X, Mail, CheckCircle2, XCircle, ExternalLink, Copy, Check, Send, Sparkles } from 'lucide-react';
import { DepositRequest } from '../types/trading';
import { MERCHANT_EMAIL, buildApprovalLinks, formatEmailContent, getMailLinks } from '../utils/emailOrderService';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  request: DepositRequest | null;
  onApproveViaEmailReply: (requestId: string) => void;
  onRejectViaEmailReply: (requestId: string) => void;
}

export const EmailOrderDetailModal: React.FC<Props> = ({
  isOpen,
  onClose,
  request,
  onApproveViaEmailReply,
  onRejectViaEmailReply,
}) => {
  const [copied, setCopied] = useState<string | null>(null);
  const [replyInput, setReplyInput] = useState<string>('ACCEPT');

  if (!isOpen || !request) return null;

  const { approveUrl, rejectUrl } = buildApprovalLinks(request);
  const { subject, body } = formatEmailContent(request, approveUrl, rejectUrl);
  const { mailtoUrl, webGmailUrl } = getMailLinks(subject, body, MERCHANT_EMAIL);

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleSimulateReply = () => {
    const val = replyInput.trim().toUpperCase();
    if (val.includes('ACCEPT') || val.includes('OK') || val.includes('APPROVE') || val.includes('YES')) {
      onApproveViaEmailReply(request.id);
      onClose();
    } else if (val.includes('REJECT') || val.includes('NO') || val.includes('CANCEL')) {
      onRejectViaEmailReply(request.id);
      onClose();
    } else {
      setReplyInput('');
    }
  };

  return (
    <div className="fixed inset-0 z-[1200] flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-sm animate-in fade-in">
      <div className="relative w-full max-w-lg max-h-[92vh] bg-[#141824] border-2 border-emerald-500/50 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-[#10141f]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center">
              <Mail size={18} />
            </div>
            <div>
              <h3 className="font-black text-sm sm:text-base text-white flex items-center gap-1.5">
                <span>Gmail Order Alert</span>
                <span className="px-2 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 font-mono text-[10px]">
                  {request.id}
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                To: <span className="text-amber-300 font-mono font-bold">{MERCHANT_EMAIL}</span>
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

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
          {/* Email Info Card */}
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-slate-400">
              <span>Merchant Email:</span>
              <span className="text-emerald-400 font-mono font-bold">{MERCHANT_EMAIL}</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Amount:</span>
              <span className="text-emerald-400 font-mono font-black text-sm">
                +${request.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Payment Method:</span>
              <span className="text-white font-bold">{request.method}</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Transaction ID (TID):</span>
              <span className="text-amber-300 font-mono font-bold">{request.txId}</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Current Status:</span>
              <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                request.status === 'PENDING'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : request.status === 'APPROVED'
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                  : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
              }`}>
                {request.status}
              </span>
            </div>
          </div>

          {/* Quick External Gmail Open Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <a
              href={webGmailUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="py-2.5 px-3 rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-red-300 font-bold text-xs flex items-center justify-center gap-1.5 transition text-center"
            >
              <ExternalLink size={14} />
              <span>Open in Gmail Web</span>
            </a>

            <a
              href={mailtoUrl}
              className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-750 border border-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition text-center"
            >
              <Mail size={14} />
              <span>Open Email App</span>
            </a>
          </div>

          {/* Action Links Embedded in Email */}
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              1-Click Approval Links (Sent inside Email):
            </span>

            {/* Direct Approve Link */}
            <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-emerald-950/30 border border-emerald-500/30">
              <div className="min-w-0">
                <span className="text-[10px] uppercase font-bold text-emerald-400 block">Accept Link:</span>
                <span className="text-[11px] font-mono text-slate-300 truncate block">{approveUrl}</span>
              </div>
              <div className="flex gap-1 shrink-0">
                <button
                  onClick={() => handleCopy(approveUrl, 'approve_url')}
                  className="px-2 py-1 rounded bg-slate-800 text-slate-300 hover:text-white text-[11px]"
                >
                  {copied === 'approve_url' ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                </button>
                <a
                  href={approveUrl}
                  className="px-2 py-1 rounded bg-emerald-500 text-slate-950 font-black text-[11px] flex items-center gap-1"
                >
                  <ExternalLink size={12} />
                  <span>Test Accept</span>
                </a>
              </div>
            </div>

            {/* Direct Reject Link */}
            <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-rose-950/30 border border-rose-500/30">
              <div className="min-w-0">
                <span className="text-[10px] uppercase font-bold text-rose-400 block">Reject Link:</span>
                <span className="text-[11px] font-mono text-slate-300 truncate block">{rejectUrl}</span>
              </div>
              <div className="flex gap-1 shrink-0">
                <button
                  onClick={() => handleCopy(rejectUrl, 'reject_url')}
                  className="px-2 py-1 rounded bg-slate-800 text-slate-300 hover:text-white text-[11px]"
                >
                  {copied === 'reject_url' ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                </button>
                <a
                  href={rejectUrl}
                  className="px-2 py-1 rounded bg-rose-600 text-white font-bold text-[11px] flex items-center gap-1"
                >
                  <ExternalLink size={12} />
                  <span>Test Reject</span>
                </a>
              </div>
            </div>
          </div>

          {/* Email Reply Simulator (Per user: "mai Accept or reject ka massage krdu ga osi gmail ky reply mai") */}
          <div className="p-3.5 rounded-xl bg-gradient-to-br from-amber-950/30 to-slate-900 border border-amber-500/40 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                <span>💬 Process Email Reply</span>
                <span className="text-[10px] text-slate-400 font-mono">(tardingquotex614@gmail.com)</span>
              </span>
            </div>

            <p className="text-[11px] text-slate-300 leading-relaxed">
              If you have reviewed this payment in Gmail, click <strong>ACCEPT</strong> or <strong>REJECT</strong> below to update the payment status:
            </p>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  onApproveViaEmailReply(request.id);
                  onClose();
                }}
                disabled={request.status === 'APPROVED'}
                className="flex-1 py-2.5 rounded-xl bg-[#00e676] hover:bg-[#00c853] disabled:opacity-50 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 transition cursor-pointer shadow-md shadow-emerald-500/20"
              >
                <CheckCircle2 size={15} />
                <span>Reply: ACCEPT & DEPOSIT ${request.amount}</span>
              </button>

              <button
                onClick={() => {
                  onRejectViaEmailReply(request.id);
                  onClose();
                }}
                disabled={request.status === 'REJECTED'}
                className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-rose-950 text-rose-300 border border-rose-500/40 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <XCircle size={15} />
                <span>Reply: REJECT</span>
              </button>
            </div>
          </div>

          {/* Full Email Raw Text Preview */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-slate-400 uppercase font-bold">Email Message Preview:</span>
              <button
                onClick={() => handleCopy(body, 'email_body')}
                className="text-[11px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
              >
                {copied === 'email_body' ? 'Copied Full Email!' : 'Copy Email Text'}
              </button>
            </div>
            <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[10px] font-mono text-slate-300 whitespace-pre-wrap max-h-40 overflow-y-auto select-all">
              {body}
            </pre>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-800 bg-[#10141f] flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition cursor-pointer"
          >
            Band Karein (Close)
          </button>
        </div>
      </div>
    </div>
  );
};
