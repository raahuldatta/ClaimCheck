import crypto from 'crypto';

/** A URL-safe token to email to the user (password reset / email
    verification links). Only its hash is ever persisted - see hashToken -
    so a database read alone can't be replayed as a valid token. */
export function generateToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}
