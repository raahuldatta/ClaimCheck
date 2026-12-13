import nodemailer, { Transporter } from 'nodemailer';

interface MailOptions {
  to: string;
  subject: string;
  text: string;
  html: string;
}

let cachedTransport: Promise<{ transport: Transporter; isEthereal: boolean } | null> | null = null;

async function buildTransport(): Promise<{ transport: Transporter; isEthereal: boolean } | null> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (host && user && pass) {
    return {
      transport: nodemailer.createTransport({
        host,
        port: Number(process.env.SMTP_PORT ?? 587),
        secure: process.env.SMTP_SECURE === 'true',
        auth: { user, pass },
      }),
      isEthereal: false,
    };
  }

  // Jest tests never configure SMTP and run with no network guarantee - stay
  // on the old "log and skip" behavior there so every test suite that books
  // a ticket doesn't make a live HTTP call to Ethereal's account API.
  if (process.env.NODE_ENV === 'test') return null;

  // No real SMTP configured - fall back to a free, real-but-throwaway inbox
  // (Ethereal Email, nodemailer's own test SMTP service) so local/dev email
  // actually sends somewhere viewable instead of silently going nowhere.
  try {
    const testAccount = await nodemailer.createTestAccount();
    return {
      transport: nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: { user: testAccount.user, pass: testAccount.pass },
      }),
      isEthereal: true,
    };
  } catch (error) {
    console.error('[mailer] Could not create an Ethereal test account (no network?); emails will not be sent:', error);
    return null;
  }
}

/** Sends through real SMTP when configured, otherwise through a throwaway
    Ethereal inbox in dev (logging a preview link), otherwise - in tests, or
    if even Ethereal is unreachable - just logs and returns. Never throws:
    callers treat mail delivery as best-effort and shouldn't fail the
    booking/account action it's attached to. */
export async function sendMail(options: MailOptions): Promise<void> {
  if (!cachedTransport) cachedTransport = buildTransport();
  const resolved = await cachedTransport;

  if (!resolved) {
    console.log(`[mailer] No mail transport available; "${options.subject}" for ${options.to} was not sent.`);
    return;
  }

  const from = process.env.MAIL_FROM ?? 'ClaimCheck <tickets@claimcheck.local>';
  const info = await resolved.transport.sendMail({ from, ...options });
  if (resolved.isEthereal) {
    console.log(`[mailer] No SMTP configured - sent to a throwaway test inbox. Preview: ${nodemailer.getTestMessageUrl(info)}`);
  }
}
