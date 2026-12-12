// Netlify Serverless Function for Resend Email API
// Routed via /api/send-email -> /.netlify/functions/send-email
// Set RESEND_API_KEY and ADMIN_EMAIL in Netlify Site Settings -> Environment Variables

interface NetlifyEvent {
  httpMethod: string;
  body: string | null;
}

export async function handler(event: NetlifyEvent) {
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, Accept',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ success: false, error: 'Method Not Allowed' }),
    };
  }

  const DEFAULT_ADMIN_EMAIL = 'tardingquotex614@gmail.com';
  const DEFAULT_FROM_EMAIL = 'Quotex Pro <onboarding@resend.dev>';

  const stripQuotes = (v: string) => v.trim().replace(/^["'`\[\s]+|["'`\]\s]+$/g, '').trim();

  const rawAdmin = stripQuotes(process.env.ADMIN_EMAIL || '');
  const recipient = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawAdmin) ? rawAdmin : DEFAULT_ADMIN_EMAIL;

  const rawFrom = stripQuotes(process.env.RESEND_FROM_EMAIL || '');
  let fromEmail = DEFAULT_FROM_EMAIL;
  if (/^[^<>]+<\s*[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+\s*>$/.test(rawFrom)) {
    fromEmail = rawFrom;
  } else if (/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(rawFrom)) {
    fromEmail = `Quotex Pro <${rawFrom}>`;
  } else if (rawFrom) {
    const safeName = rawFrom.replace(/[<>"]/g, '').trim();
    if (safeName) fromEmail = `${safeName} <onboarding@resend.dev>`;
  }

  const apiKey = stripQuotes(process.env.RESEND_API_KEY || '');

  if (!apiKey) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        success: false,
        recipient,
        error: 'RESEND_API_KEY is not configured in Netlify Environment Variables.',
      }),
    };
  }

  try {
    const parsed = event.body ? JSON.parse(event.body) : {};
    const { subject, html, text, replyTo } = parsed;

    if (!subject || (!html && !text)) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({
          success: false,
          error: 'Missing required email fields (subject and html/text).',
        }),
      };
    }

    const sendWithFrom = async (fromAddr: string) => {
      const resendPayload: Record<string, unknown> = {
        from: fromAddr,
        to: [recipient],
        subject: String(subject),
        html: html ? String(html) : undefined,
        text: text ? String(text) : undefined,
      };

      if (typeof replyTo === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(replyTo.trim())) {
        resendPayload.reply_to = replyTo.trim();
      }

      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(resendPayload),
      });

      const data = (await response.json().catch(() => ({}))) as {
        id?: string;
        message?: string;
      };

      return { response, data };
    };

    let { response: resendRes, data: resendData } = await sendWithFrom(fromEmail);
    if (!resendRes.ok && fromEmail !== DEFAULT_FROM_EMAIL && (resendRes.status === 403 || resendRes.status === 422)) {
      const fallback = await sendWithFrom(DEFAULT_FROM_EMAIL);
      resendRes = fallback.response;
      resendData = fallback.data;
    }

    if (!resendRes.ok) {
      return {
        statusCode: resendRes.status,
        headers,
        body: JSON.stringify({
          success: false,
          recipient,
          error: resendData?.message || `Resend API error (HTTP ${resendRes.status})`,
        }),
      };
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        success: true,
        id: resendData.id,
        recipient,
        message: `Email delivered to ${recipient} via Resend!`,
      }),
    };
  } catch (err: any) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        success: false,
        recipient,
        error: err?.message || 'Failed to send email via Resend.',
      }),
    };
  }
}
