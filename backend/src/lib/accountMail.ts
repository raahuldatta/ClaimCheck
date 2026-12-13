import { sendMail } from './mailer';

function frontendUrl(path: string): string {
  const base = process.env.FRONTEND_URL ?? 'http://localhost:5173';
  return `${base.replace(/\/$/, '')}${path}`;
}

export async function sendPasswordResetEmail(email: string, rawToken: string): Promise<void> {
  const resetUrl = frontendUrl(`/reset-password?token=${rawToken}`);
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;background:#fffaf5;padding:32px;border-radius:20px;color:#2e2417">
      <h1 style="margin-top:0">Reset your password</h1>
      <p>We received a request to reset the password for ${email}.</p>
      <p><a href="${resetUrl}" style="display:inline-block;margin-top:12px;padding:12px 20px;border-radius:999px;background:#c2410c;color:#fff;text-decoration:none;font-weight:600">Choose a new password</a></p>
      <p style="margin-top:24px;color:#6b5d4d">This link expires in 1 hour. If you didn't request this, you can ignore this email.</p>
    </div>
  `;
  await sendMail({
    to: email,
    subject: 'Reset your ClaimCheck password',
    text: `Reset your password: ${resetUrl} (expires in 1 hour)`,
    html,
  });
}

export async function sendVerificationEmail(email: string, rawToken: string): Promise<void> {
  const verifyUrl = frontendUrl(`/verify-email?token=${rawToken}`);
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;background:#fffaf5;padding:32px;border-radius:20px;color:#2e2417">
      <h1 style="margin-top:0">Confirm your email</h1>
      <p>Welcome to ClaimCheck. Confirm ${email} to finish setting up your account.</p>
      <p><a href="${verifyUrl}" style="display:inline-block;margin-top:12px;padding:12px 20px;border-radius:999px;background:#c2410c;color:#fff;text-decoration:none;font-weight:600">Verify email</a></p>
      <p style="margin-top:24px;color:#6b5d4d">If you didn't create this account, you can ignore this email.</p>
    </div>
  `;
  await sendMail({
    to: email,
    subject: 'Verify your ClaimCheck email',
    text: `Verify your email: ${verifyUrl}`,
    html,
  });
}
