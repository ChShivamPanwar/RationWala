import nodemailer from 'nodemailer';

function getBrevoKey() {
  return process.env.BREVO_API_KEY?.trim() || '';
}

function getResendKey() {
  return process.env.RESEND_API_KEY?.trim() || '';
}

function getWebhookUrl() {
  return process.env.EMAIL_WEBHOOK_URL?.trim() || '';
}

function getSmtpConfig() {
  const user = process.env.SMTP_USER?.trim() || '';
  const pass = process.env.SMTP_PASS?.replace(/\s+/g, '') || '';
  return user && pass ? { user, pass } : null;
}

export function isEmailConfigured() {
  return Boolean(getBrevoKey() || getResendKey() || getWebhookUrl() || getSmtpConfig());
}

export function maskEmail(email) {
  const [local = '', domain = ''] = String(email).split('@');
  if (!domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

function buildOtpMessage(otp, userName, purpose) {
  const isReset = purpose === 'password_reset';
  const subject = isReset
    ? `${otp} is your RationWala password reset OTP`
    : `${otp} is your RationWala login OTP`;
  const heading = isReset ? 'Password Reset Verification' : 'Your Login Verification Code';
  const intro = isReset
    ? `Hi ${userName}, enter this 6-digit OTP to reset your RationWala password:`
    : `Hi ${userName}, enter this 6-digit OTP to sign in to your account:`;
  const text = isReset
    ? `Hi ${userName},\n\nYour RationWala password reset OTP is ${otp}. It expires in 5 minutes.\n\nIf you did not request a password reset, please ignore this email.`
    : `Hi ${userName},\n\nYour RationWala login OTP is ${otp}. It expires in 5 minutes.\n\nIf you did not request this, please ignore this email.`;
  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#0A0A0B;color:#F5F2EB;border-radius:16px;border:1px solid #2A2A32;">
      <p style="margin:0;color:#D4AF37;font-size:12px;letter-spacing:2px;text-transform:uppercase;font-weight:700;">RationWala</p>
      <h2 style="margin:12px 0 8px;font-size:20px;color:#F5F2EB;">${heading}</h2>
      <p style="margin:0 0 20px;color:#9E9A90;font-size:14px;">${intro}</p>
      <div style="background:#141417;border:1px solid #D4AF37;border-radius:12px;padding:16px;text-align:center;font-size:32px;font-weight:700;letter-spacing:8px;color:#D4AF37;">
        ${otp}
      </div>
      <p style="margin:18px 0 0;color:#9E9A90;font-size:12px;">This code expires in 5 minutes. Never share your OTP with anyone.</p>
    </div>
  `;
  return { subject, text, html };
}

/**
 * Sends via Brevo Transactional Email HTTPS API (port 443).
 * Works on Railway Free/Trial/Hobby plans where outbound SMTP (465/587) is blocked.
 */
async function sendViaBrevo({ toEmail, userName, subject, text, html }) {
  const apiKey = getBrevoKey();
  const senderEmail = process.env.EMAIL_FROM?.trim() || process.env.SMTP_USER?.trim();
  if (!senderEmail) {
    const err = new Error('Set EMAIL_FROM or SMTP_USER alongside BREVO_API_KEY.');
    err.statusCode = 503;
    throw err;
  }

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-key': apiKey,
    },
    body: JSON.stringify({
      sender: { name: 'RationWala', email: senderEmail },
      to: [{ email: toEmail, name: userName }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const err = new Error(`Brevo email API failed (${res.status}): ${body.slice(0, 160)}`);
    err.statusCode = 502;
    throw err;
  }
}

/**
 * Sends via Resend HTTPS API (port 443).
 */
async function sendViaResend({ toEmail, subject, text, html }) {
  const apiKey = getResendKey();
  const from = process.env.EMAIL_FROM?.trim() || 'RationWala <onboarding@resend.dev>';

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ from, to: [toEmail], subject, text, html }),
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const err = new Error(`Resend email API failed (${res.status}): ${body.slice(0, 160)}`);
    err.statusCode = 502;
    throw err;
  }
}

/**
 * Sends via a custom HTTPS webhook (e.g., free Google Apps Script Web App calling MailApp.sendEmail).
 */
async function sendViaWebhook({ toEmail, subject, text, html }) {
  const url = getWebhookUrl();
  const secret = process.env.EMAIL_WEBHOOK_SECRET?.trim() || '';

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to: toEmail, subject, text, html, secret }),
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const err = new Error(`Email webhook failed (${res.status}): ${body.slice(0, 160)}`);
    err.statusCode = 502;
    throw err;
  }
}

/**
 * Sends a real 6-digit OTP to the user's registered email.
 * Automatically uses HTTPS email APIs (port 443, Railway Free/Hobby compatible) when configured,
 * and falls back to Gmail SMTP (works locally and on Railway Pro+).
 */
export async function sendOtpEmail(toEmail, otp, userName = 'Customer', purpose = 'login') {
  const msg = buildOtpMessage(otp, userName, purpose);

  if (getBrevoKey()) {
    await sendViaBrevo({ toEmail, userName, ...msg });
    return;
  }

  if (getResendKey()) {
    await sendViaResend({ toEmail, ...msg });
    return;
  }

  if (getWebhookUrl()) {
    await sendViaWebhook({ toEmail, ...msg });
    return;
  }

  const smtp = getSmtpConfig();
  if (!smtp) {
    const err = new Error(
      'Email OTP service is not configured yet. Add BREVO_API_KEY (for Railway Free/Hobby) or SMTP_USER & SMTP_PASS.'
    );
    err.statusCode = 503;
    throw err;
  }

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    family: 4,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    auth: { user: smtp.user, pass: smtp.pass },
  });

  try {
    await transporter.sendMail({
      from: `"RationWala" <${smtp.user}>`,
      to: toEmail,
      subject: msg.subject,
      text: msg.text,
      html: msg.html,
    });
  } catch (smtpErr) {
    if (smtpErr?.code === 'ETIMEDOUT' || /timeout/i.test(smtpErr?.message || '')) {
      const err = new Error(
        'Cloud host blocked outbound SMTP (port 465). Add free BREVO_API_KEY or EMAIL_WEBHOOK_URL in Railway Variables to send Email OTP over HTTPS.'
      );
      err.statusCode = 503;
      throw err;
    }
    throw smtpErr;
  }
}
