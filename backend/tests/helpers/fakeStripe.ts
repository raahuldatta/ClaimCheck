import type Stripe from 'stripe';

/** A minimal stand-in for the Stripe SDK, covering only the methods
    paymentService actually calls. Installed via setStripeClientForTesting
    so tests never need a real Stripe account or network access. */
export function createFakeStripe() {
  const sessions = new Map<string, Stripe.Checkout.Session>();
  let nextSessionId = 1;
  const refundCalls: string[] = [];

  const fake = {
    checkout: {
      sessions: {
        create: jest.fn(async (params: Stripe.Checkout.SessionCreateParams) => {
          const id = `cs_test_${nextSessionId++}`;
          const session = {
            id,
            url: `https://checkout.stripe.com/test/${id}`,
            payment_status: 'unpaid',
            payment_intent: `pi_test_${id}`,
            metadata: params.metadata ?? {},
          } as unknown as Stripe.Checkout.Session;
          sessions.set(id, session);
          return session;
        }),
        retrieve: jest.fn(async (id: string) => {
          const session = sessions.get(id);
          if (!session) throw new Error(`No such test session: ${id}`);
          return session;
        }),
      },
    },
    refunds: {
      create: jest.fn(async ({ payment_intent }: { payment_intent: string }) => {
        refundCalls.push(payment_intent);
        return { id: `re_test_${refundCalls.length}` };
      }),
    },
    webhooks: {
      constructEvent: jest.fn((rawBody: Buffer, signature: string) => {
        if (signature !== 'valid-signature') {
          throw new Error('Invalid signature');
        }
        return JSON.parse(rawBody.toString()) as Stripe.Event;
      }),
    },
  };

  return {
    stripe: fake as unknown as Stripe,
    createSessionMock: fake.checkout.sessions.create,
    refundMock: fake.refunds.create,
    /** Test-only helper: marks a session as paid, as if Stripe had
        processed the payment. */
    markPaid(sessionId: string) {
      const session = sessions.get(sessionId);
      if (!session) throw new Error(`No such test session: ${sessionId}`);
      (session as unknown as { payment_status: string }).payment_status = 'paid';
    },
    getSession(sessionId: string) {
      return sessions.get(sessionId);
    },
    refundCalls,
  };
}
