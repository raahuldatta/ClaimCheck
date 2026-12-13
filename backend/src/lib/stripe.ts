import Stripe from 'stripe';
import { ServiceUnavailableError } from '../utils/errors';

let client: Stripe | null = null;

/** Lazily constructed so a missing key doesn't crash the whole server at
    boot (every other feature works fine without Stripe configured) - it
    only becomes a problem when someone actually tries to check out. */
export function getStripeClient(): Stripe {
  if (client) return client;

  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new ServiceUnavailableError('Payments are not configured on this server yet');
  }

  client = new Stripe(secretKey);
  return client;
}

/** Test-only hook: lets tests inject a fake Stripe client without faking
    an API key. */
export function setStripeClientForTesting(fake: Stripe | null): void {
  client = fake;
}
