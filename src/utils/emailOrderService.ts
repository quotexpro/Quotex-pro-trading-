import type { DepositRequest, WithdrawalRequest } from '../types/trading';
import { resolveApiUrl } from './apiService';

export const MERCHANT_EMAIL = 'tardingquotex614@gmail.com';
const RESEND_PROXY_ENDPOINT = '/api/send-email';

export interface EmailDeliveryResult {
  delivered: boolean;
  activationRequired: boolean;
  emailId?: string;
  message: string;
}

export interface EmailOrderNotification {
  id: string;
  orderType?: 'DEPOSIT' | 'WITHDRAWAL' | 'DEPOSIT_STATUS' | 'WITHDRAWAL_STATUS';
  depositId: string;
  recipient: string;
  amount: number;
  method: string;
  txId: string;
  timestamp: number;
  reviewUrl: string;
  approveUrl: string;
  rejectUrl: string;
  subject: string;
  body: string;
  status: 'SENT' | 'OPENED' | 'PROCESSED' | 'ACTIVATION_REQUIRED' | 'FAILED';
  deliveryMessage?: string;
}

function escapeHtml(input: string): string {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildStyledEmailHtml(params: {
  badgeText: string;
  badgeColor: string;
  heading: string;
  intro: string;
  rows: Array<{ label: string; value: string; highlight?: boolean }>;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
}): string {
  const rowsHtml = params.rows
    .map(
      (r) => `
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #262c3d;color:#94a3b8;font-size:13px;width:42%;">${escapeHtml(r.label)}</td>
          <td style="padding:10px 14px;border-bottom:1px solid #262c3d;color:${
            r.highlight ? '#10b981' : '#f1f5f9'
          };font-size:13px;font-weight:${r.highlight ? '700' : '600'};text-align:right;">${escapeHtml(r.value)}</td>
        </tr>`
    )
    .join('');

  const ctaHtml =
    params.ctaLabel && params.ctaUrl
      ? `<div style="margin-top:22px;text-align:center;">
          <a href="${escapeHtml(params.ctaUrl)}" style="display:inline-block;padding:12px 24px;background:#10b981;color:#020617;text-decoration:none;border-radius:8px;font-weight:700;font-size:14px;">${escapeHtml(
            params.ctaLabel
          )}</a>
        </div>`
      : '';

  return `<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#0f131d;font-family:Arial,Helvetica,sans-serif;color:#e2e8f0;">
  <div style="max-width:560px;margin:0 auto;background:#181d2b;border:1px solid #283044;border-radius:14px;overflow:hidden;">
    <div style="padding:20px 24px;background:#131824;border-bottom:1px solid #262c3d;">
      <div style="display:inline-block;padding:4px 10px;border-radius:6px;background:${params.badgeColor};color:#ffffff;font-size:11px;font-weight:700;letter-spacing:0.5px;text-transform:uppercase;">
        ${escapeHtml(params.badgeText)}
      </div>
      <h2 style="margin:12px 0 4px;font-size:20px;color:#ffffff;">${escapeHtml(params.heading)}</h2>
      <p style="margin:0;font-size:13px;color:#94a3b8;line-height:1.5;">${escapeHtml(params.intro)}</p>
    </div>
    <div style="padding:20px 24px;">
      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#131824;border-radius:10px;overflow:hidden;border:1px solid #262c3d;">
        ${rowsHtml}
      </table>
      ${ctaHtml}
      <p style="margin:20px 0 0;font-size:11px;color:#64748b;text-align:center;line-height:1.5;">
        ${escapeHtml(params.footerNote || `Automated Admin Notification · Sent via Resend API to ${MERCHANT_EMAIL}`)}
      </p>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Dispatches an email through the secure server-side Resend API proxy (/api/send-email).
 * Works on both AI Studio preview (server.ts) and Netlify (netlify/functions/send-email.ts).
 */
async function dispatchViaResendProxy(params: {
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}): Promise<EmailDeliveryResult> {
  if (typeof fetch === 'undefined') {
    return {
      delivered: false,
      activationRequired: false,
      message: 'Browser fetch unavailable for email dispatch.',
    };
  }

  try {
    const primaryUrl = resolveApiUrl(RESEND_PROXY_ENDPOINT);
    const payloadBody = JSON.stringify({
      subject: params.subject,
      html: params.html,
      text: params.text,
      replyTo: params.replyTo,
    });
    const fetchOpts: RequestInit = {
      method: 'POST',
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: payloadBody,
    };

    let response: Response;
    try {
      response = await fetch(primaryUrl, fetchOpts);
    } catch {
      response = await fetch('/.netlify/functions/send-email', fetchOpts);
    }

    const data = (await response.json().catch(() => ({}))) as {
      success?: boolean;
      id?: string;
      message?: string;
      error?: string;
      recipient?: string;
    };

    if (response.ok && data.success) {
      return {
        delivered: true,
        activationRequired: false,
        emailId: data.id,
        message: data.message || `Email delivered to ${MERCHANT_EMAIL} via Resend!`,
      };
    }

    return {
      delivered: false,
      activationRequired: false,
      message: data.error || `Resend email proxy returned HTTP ${response.status}.`,
    };
  } catch (err: any) {
    return {
      delivered: false,
      activationRequired: false,
      message: err?.message || 'Failed to reach /api/send-email endpoint.',
    };
  }
}

function getSafeBaseUrl(): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}${window.location.pathname}`;
}

/**
 * Builds the secure admin review links for the deposit request.
 */
export function buildApprovalLinks(req: DepositRequest) {
  const baseUrl = getSafeBaseUrl();
  const q = new URLSearchParams({
    adminAction: 'review',
    depositId: req.id,
    email: req.userEmail || '',
    amount: String(req.amount),
    bonus: String(req.bonusPercent ?? 100),
    method: req.method || 'Payment Gateway',
    methodId: req.methodId || 'binance',
    txId: req.txId || '',
    time: String(req.time || Date.now()),
  });

  const reviewUrl = `${baseUrl}?${q.toString()}`;
  const approveUrl = `${baseUrl}?adminAction=approve&depositId=${encodeURIComponent(req.id)}`;
  const rejectUrl = `${baseUrl}?adminAction=reject&depositId=${encodeURIComponent(req.id)}`;

  return { reviewUrl, approveUrl, rejectUrl };
}

/**
 * Formats plain-text deposit request email content for tardingquotex614@gmail.com
 */
export function formatEmailContent(req: DepositRequest, reviewUrl: string, _optionalRejectUrl?: string) {
  const bonusAmt = req.bonusAmount || 0;
  const totalCredit = req.totalCreditAmount ?? req.amount + bonusAmt;
  const subject = `[QUOTEX DEPOSIT REQUEST] $${req.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${
    bonusAmt > 0 ? ` (+100% Bonus = $${totalCredit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })})` : ''
  } via ${req.method} - TID: ${req.txId}`;

  const formattedDate = new Date(req.time).toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  });

  const body = `QUOTEX PRO - NEW DEPOSIT REQUEST
==================================================
Admin Gmail: ${MERCHANT_EMAIL}

Order ID:        ${req.id}
Customer Email:  ${req.userEmail || 'Customer Account'}
Deposit Amount:  $${req.amount.toFixed(2)} USD${
    bonusAmt > 0
      ? `\nDeposit Bonus:   +$${bonusAmt.toFixed(2)} USD (${req.bonusPercent ?? 100}%)\nTotal Credit:    $${totalCredit.toFixed(2)} USD`
      : ''
  }
Payment Gateway: ${req.method}
Transaction ID:  ${req.txId}
Date & Time:     ${formattedDate}
Status:          PENDING ADMIN APPROVAL

Admin Review Link:
${reviewUrl}
==================================================`;

  return { subject, body };
}

/**
 * Formats plain-text withdrawal request email content for tardingquotex614@gmail.com
 */
export function formatWithdrawalEmailContent(req: WithdrawalRequest) {
  const baseUrl = getSafeBaseUrl();
  const formattedDate = new Date(req.time).toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  });

  const subject = `[QUOTEX WITHDRAWAL REQUEST] $${req.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} via ${req.method} - ${req.id}`;

  const body = `QUOTEX PRO - NEW WITHDRAWAL REQUEST
==================================================
Admin Gmail: ${MERCHANT_EMAIL}

Request ID:       ${req.id}
Customer Email:   ${req.userEmail || 'Customer Account'}
Withdraw Amount:  $${req.amount.toFixed(2)} USD
Payment Gateway:  ${req.method}
Account / Wallet: ${req.destinationAccount}${req.accountTitle ? `\nAccount Title:    ${req.accountTitle}` : ''}
Date & Time:      ${formattedDate}
Status:           PENDING ADMIN PAYOUT

Admin Portal Link:
${baseUrl}
==================================================`;

  return { subject, body, reviewUrl: baseUrl };
}

/**
 * Generates direct mailto and webmail URLs for Gmail
 */
export function getMailLinks(subject: string, body: string, recipient: string = MERCHANT_EMAIL) {
  const encSubject = encodeURIComponent(subject);
  const encBody = encodeURIComponent(body);
  const encTo = encodeURIComponent(recipient);

  const mailtoUrl = `mailto:${encTo}?subject=${encSubject}&body=${encBody}`;
  const webGmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encTo}&su=${encSubject}&body=${encBody}`;

  return { mailtoUrl, webGmailUrl };
}

function saveNotificationLocally(notification: EmailOrderNotification) {
  if (typeof window === 'undefined') return;
  try {
    const existing = localStorage.getItem('quotex_email_notifications');
    const list: EmailOrderNotification[] = existing ? JSON.parse(existing) : [];
    const updated = [notification, ...list.slice(0, 49)];
    localStorage.setItem('quotex_email_notifications', JSON.stringify(updated));
  } catch (err) {
    console.error('Failed to save email notification to localStorage:', err);
  }
}

/**
 * 1. NEW DEPOSIT REQUEST EMAIL -> Admin Gmail via Resend
 */
export async function sendDepositOrderEmail(req: DepositRequest): Promise<EmailOrderNotification> {
  const { reviewUrl, approveUrl, rejectUrl } = buildApprovalLinks(req);
  const { subject, body } = formatEmailContent(req, reviewUrl);
  const bonusAmt = req.bonusAmount || 0;
  const totalCredit = req.totalCreditAmount ?? req.amount + bonusAmt;
  const formattedDate = new Date(req.time).toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  });

  const rows: Array<{ label: string; value: string; highlight?: boolean }> = [
    { label: 'Order ID', value: req.id },
    { label: 'Customer Email', value: req.userEmail || 'Customer Account' },
    { label: 'Deposit Amount', value: `$${req.amount.toFixed(2)} USD` },
  ];
  if (bonusAmt > 0) {
    rows.push({
      label: `Deposit Bonus (${req.bonusPercent ?? 100}%)`,
      value: `+$${bonusAmt.toFixed(2)} USD`,
      highlight: true,
    });
    rows.push({
      label: 'Total Credit on Approval',
      value: `$${totalCredit.toFixed(2)} USD`,
      highlight: true,
    });
  }
  rows.push(
    { label: 'Payment Gateway', value: req.method },
    { label: 'Transaction ID', value: req.txId },
    { label: 'Date & Time', value: formattedDate },
    { label: 'Status', value: 'PENDING ADMIN APPROVAL' }
  );

  const html = buildStyledEmailHtml({
    badgeText: 'New Deposit Request',
    badgeColor: '#0284c7',
    heading: `Deposit $${req.amount.toFixed(2)} USD`,
    intro: 'A customer submitted a new deposit request awaiting your review and approval.',
    rows,
    ctaLabel: 'Review Deposit in Admin Portal',
    ctaUrl: reviewUrl,
  });

  const delivery = await dispatchViaResendProxy({
    subject,
    html,
    text: body,
    replyTo: req.userEmail,
  });

  const notification: EmailOrderNotification = {
    id: `MAIL-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    orderType: 'DEPOSIT',
    depositId: req.id,
    recipient: MERCHANT_EMAIL,
    amount: req.amount,
    method: req.method,
    txId: req.txId,
    timestamp: Date.now(),
    reviewUrl,
    approveUrl,
    rejectUrl,
    subject,
    body,
    status: delivery.delivered ? 'SENT' : 'FAILED',
    deliveryMessage: delivery.message,
  };

  saveNotificationLocally(notification);
  return notification;
}

/**
 * 2. NEW WITHDRAWAL REQUEST EMAIL -> Admin Gmail via Resend
 */
export async function sendWithdrawalOrderEmail(req: WithdrawalRequest): Promise<EmailOrderNotification> {
  const { subject, body, reviewUrl } = formatWithdrawalEmailContent(req);
  const formattedDate = new Date(req.time).toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  });

  const rows: Array<{ label: string; value: string; highlight?: boolean }> = [
    { label: 'Request ID', value: req.id },
    { label: 'Customer Email', value: req.userEmail || 'Customer Account' },
    { label: 'Withdrawal Amount', value: `$${req.amount.toFixed(2)} USD`, highlight: true },
    { label: 'Payment Gateway', value: req.method },
    { label: 'Destination Account / Wallet', value: req.destinationAccount },
  ];
  if (req.accountTitle) {
    rows.push({ label: 'Account Title', value: req.accountTitle });
  }
  rows.push(
    { label: 'Date & Time', value: formattedDate },
    { label: 'Status', value: 'PENDING ADMIN PAYOUT' }
  );

  const html = buildStyledEmailHtml({
    badgeText: 'New Withdrawal Request',
    badgeColor: '#d97706',
    heading: `Withdrawal $${req.amount.toFixed(2)} USD`,
    intro: 'A customer submitted a new withdrawal request awaiting payout approval.',
    rows,
    ctaLabel: 'Open Admin Portal',
    ctaUrl: reviewUrl,
  });

  const delivery = await dispatchViaResendProxy({
    subject,
    html,
    text: body,
    replyTo: req.userEmail,
  });

  const notification: EmailOrderNotification = {
    id: `MAIL-WTH-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    orderType: 'WITHDRAWAL',
    depositId: req.id,
    recipient: MERCHANT_EMAIL,
    amount: req.amount,
    method: req.method,
    txId: req.destinationAccount,
    timestamp: Date.now(),
    reviewUrl,
    approveUrl: reviewUrl,
    rejectUrl: reviewUrl,
    subject,
    body,
    status: delivery.delivered ? 'SENT' : 'FAILED',
    deliveryMessage: delivery.message,
  };

  saveNotificationLocally(notification);
  return notification;
}

/**
 * 3. DEPOSIT APPROVAL / REJECTION EMAIL -> Admin Gmail via Resend
 */
export async function sendDepositStatusEmail(
  req: DepositRequest,
  decision: 'APPROVED' | 'REJECTED',
  reason?: string
): Promise<EmailDeliveryResult> {
  const isApproved = decision === 'APPROVED';
  const bonusAmt = req.bonusAmount || 0;
  const totalCredit = req.totalCreditAmount ?? req.amount + bonusAmt;
  const nowStr = new Date().toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  });

  const subject = isApproved
    ? `[QUOTEX DEPOSIT APPROVED] $${totalCredit.toFixed(2)} Credited - ${req.id}`
    : `[QUOTEX DEPOSIT REJECTED] $${req.amount.toFixed(2)} Rejected - ${req.id}`;

  const rows: Array<{ label: string; value: string; highlight?: boolean }> = [
    { label: 'Decision', value: isApproved ? 'APPROVED & CREDITED' : 'REJECTED', highlight: isApproved },
    { label: 'Order ID', value: req.id },
    { label: 'Customer Email', value: req.userEmail || 'Customer Account' },
    { label: 'Deposit Amount', value: `$${req.amount.toFixed(2)} USD` },
  ];

  if (isApproved && bonusAmt > 0) {
    rows.push({ label: 'Bonus Credited', value: `+$${bonusAmt.toFixed(2)} USD`, highlight: true });
    rows.push({ label: 'Total Credited', value: `$${totalCredit.toFixed(2)} USD`, highlight: true });
  }
  rows.push(
    { label: 'Payment Gateway', value: req.method },
    { label: 'Transaction ID', value: req.txId },
    { label: 'Processed At', value: nowStr }
  );
  if (!isApproved && reason) {
    rows.push({ label: 'Rejection Reason', value: reason });
  }

  const text = `QUOTEX PRO - DEPOSIT ${decision}
Order ID: ${req.id}
Customer: ${req.userEmail || 'Customer Account'}
Amount: $${req.amount.toFixed(2)} USD${isApproved && bonusAmt > 0 ? ` (+$${bonusAmt.toFixed(2)} bonus = $${totalCredit.toFixed(2)})` : ''}
Gateway: ${req.method}
Transaction ID: ${req.txId}
${!isApproved && reason ? `Reason: ${reason}\n` : ''}Processed At: ${nowStr}`;

  const html = buildStyledEmailHtml({
    badgeText: isApproved ? 'Deposit Approved' : 'Deposit Rejected',
    badgeColor: isApproved ? '#059669' : '#dc2626',
    heading: isApproved
      ? `Deposit Approved ($${totalCredit.toFixed(2)})`
      : `Deposit Rejected ($${req.amount.toFixed(2)})`,
    intro: isApproved
      ? 'This deposit has been approved and credited to the customer Live Account.'
      : 'This deposit request has been rejected by Admin.',
    rows,
  });

  const delivery = await dispatchViaResendProxy({
    subject,
    html,
    text,
    replyTo: req.userEmail,
  });

  saveNotificationLocally({
    id: `MAIL-DEP-${decision}-${Date.now()}`,
    orderType: 'DEPOSIT_STATUS',
    depositId: req.id,
    recipient: MERCHANT_EMAIL,
    amount: req.amount,
    method: req.method,
    txId: req.txId,
    timestamp: Date.now(),
    reviewUrl: getSafeBaseUrl(),
    approveUrl: getSafeBaseUrl(),
    rejectUrl: getSafeBaseUrl(),
    subject,
    body: text,
    status: delivery.delivered ? 'SENT' : 'FAILED',
    deliveryMessage: delivery.message,
  });

  return delivery;
}

/**
 * 4. WITHDRAWAL APPROVAL / REJECTION EMAIL -> Admin Gmail via Resend
 */
export async function sendWithdrawalStatusEmail(
  req: WithdrawalRequest,
  decision: 'APPROVED' | 'REJECTED',
  noteOrReason?: string
): Promise<EmailDeliveryResult> {
  const isApproved = decision === 'APPROVED';
  const nowStr = new Date().toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  });

  const subject = isApproved
    ? `[QUOTEX WITHDRAWAL APPROVED] $${req.amount.toFixed(2)} Paid - ${req.id}`
    : `[QUOTEX WITHDRAWAL REJECTED] $${req.amount.toFixed(2)} Refunded - ${req.id}`;

  const rows: Array<{ label: string; value: string; highlight?: boolean }> = [
    { label: 'Decision', value: isApproved ? 'APPROVED & COMPLETED' : 'REJECTED & REFUNDED', highlight: isApproved },
    { label: 'Request ID', value: req.id },
    { label: 'Customer Email', value: req.userEmail || 'Customer Account' },
    { label: 'Withdrawal Amount', value: `$${req.amount.toFixed(2)} USD`, highlight: isApproved },
    { label: 'Payment Gateway', value: req.method },
    { label: 'Destination Account / Wallet', value: req.destinationAccount },
  ];
  if (req.accountTitle) {
    rows.push({ label: 'Account Title', value: req.accountTitle });
  }
  if (noteOrReason) {
    rows.push({ label: isApproved ? 'Admin Note' : 'Rejection Reason', value: noteOrReason });
  }
  rows.push({ label: 'Processed At', value: nowStr });

  const text = `QUOTEX PRO - WITHDRAWAL ${decision}
Request ID: ${req.id}
Customer: ${req.userEmail || 'Customer Account'}
Amount: $${req.amount.toFixed(2)} USD
Gateway: ${req.method}
Destination: ${req.destinationAccount}
${noteOrReason ? `Note/Reason: ${noteOrReason}\n` : ''}Processed At: ${nowStr}`;

  const html = buildStyledEmailHtml({
    badgeText: isApproved ? 'Withdrawal Approved' : 'Withdrawal Rejected',
    badgeColor: isApproved ? '#059669' : '#dc2626',
    heading: isApproved
      ? `Withdrawal Approved ($${req.amount.toFixed(2)})`
      : `Withdrawal Rejected ($${req.amount.toFixed(2)})`,
    intro: isApproved
      ? 'This withdrawal payout has been marked as approved and completed.'
      : 'This withdrawal request was rejected and the locked amount was refunded to the customer Live Account.',
    rows,
  });

  const delivery = await dispatchViaResendProxy({
    subject,
    html,
    text,
    replyTo: req.userEmail,
  });

  saveNotificationLocally({
    id: `MAIL-WTH-${decision}-${Date.now()}`,
    orderType: 'WITHDRAWAL_STATUS',
    depositId: req.id,
    recipient: MERCHANT_EMAIL,
    amount: req.amount,
    method: req.method,
    txId: req.destinationAccount,
    timestamp: Date.now(),
    reviewUrl: getSafeBaseUrl(),
    approveUrl: getSafeBaseUrl(),
    rejectUrl: getSafeBaseUrl(),
    subject,
    body: text,
    status: delivery.delivered ? 'SENT' : 'FAILED',
    deliveryMessage: delivery.message,
  });

  return delivery;
}

/**
 * 5. ADMIN TEST EMAIL -> Admin Gmail via Resend
 */
export async function sendTestAdminEmail(recipient: string = MERCHANT_EMAIL): Promise<EmailDeliveryResult> {
  const nowStr = new Date().toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  });

  const subject = '[QUOTEX PRO] Resend Email API Connected Successfully';
  const text = `Resend Email API Test Alert\nRecipient: ${recipient}\nTime: ${nowStr}\nStatus: Connected! Deposit & Withdrawal requests and approval/rejection notifications will arrive automatically.`;

  const html = buildStyledEmailHtml({
    badgeText: 'Resend API Connected',
    badgeColor: '#059669',
    heading: 'Email Notifications Active',
    intro: 'Your Resend Email API is connected and delivering automatic alerts to your Admin Gmail.',
    rows: [
      { label: 'Admin Gmail', value: recipient, highlight: true },
      { label: 'New Deposit Alerts', value: 'Enabled', highlight: true },
      { label: 'New Withdrawal Alerts', value: 'Enabled', highlight: true },
      { label: 'Approval / Rejection Alerts', value: 'Enabled', highlight: true },
      { label: 'Tested At', value: nowStr },
    ],
  });

  return dispatchViaResendProxy({ subject, html, text });
}
