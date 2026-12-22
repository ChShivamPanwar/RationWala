import nodemailer from 'nodemailer';

export function isEmailConfigured() {
  return Boolean(process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim());
}

export function maskEmail(email) {
  const [local = '', domain = ''] = String(email).split('@');
  if (!domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

/**
 * Sends a real 6-digit OTP to the user's registered email via Gmail SMTP.
 * Supports both login and password_reset purposes.
 */
export async function sendOtpEmail(toEmail, otp, userName = 'Customer', purpose = 'login') {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.replace(/\s+/g, '');

  if (!user || !pass) {
    const err = new Error(
      'Email OTP service is not configured yet. Add SMTP_USER & SMTP_PASS to use Email OTP.'
    );
    err.statusCode = 503;
    throw err;
  }

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    auth: { user, pass },
  });

  const isReset = purpose === 'password_reset';
  const subject = isReset
    ? `${otp} is your RationWala password reset OTP`
    : `${otp} is your RationWala login OTP`;
  const heading = isReset ? 'Password Reset Verification' : 'Your Login Verification Code';
  const intro = isReset
    ? `Hi ${userName}, enter this 6-digit OTP to reset your RationWala password:`
    : `Hi ${userName}, enter this 6-digit OTP to sign in to your account:`;
  const textBody = isReset
    ? `Hi ${userName},\n\nYour RationWala password reset OTP is ${otp}. It expires in 5 minutes.\n\nIf you did not request a password reset, please ignore this email.`
    : `Hi ${userName},\n\nYour RationWala login OTP is ${otp}. It expires in 5 minutes.\n\nIf you did not request this, please ignore this email.`;

  await transporter.sendMail({
    from: `"RationWala" <${user}>`,
    to: toEmail,
    subject,
    text: textBody,
    html: `
      <div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#0A0A0B;color:#F5F2EB;border-radius:16px;border:1px solid #2A2A32;">
        <p style="margin:0;color:#D4AF37;font-size:12px;letter-spacing:2px;text-transform:uppercase;font-weight:700;">RationWala</p>
        <h2 style="margin:12px 0 8px;font-size:20px;color:#F5F2EB;">${heading}</h2>
        <p style="margin:0 0 20px;color:#9E9A90;font-size:14px;">${intro}</p>
        <div style="background:#141417;border:1px solid #D4AF37;border-radius:12px;padding:16px;text-align:center;font-size:32px;font-weight:700;letter-spacing:8px;color:#D4AF37;">
          ${otp}
        </div>
        <p style="margin:18px 0 0;color:#9E9A90;font-size:12px;">This code expires in 5 minutes. Never share your OTP with anyone.</p>
      </div>
    `,
  });
}
