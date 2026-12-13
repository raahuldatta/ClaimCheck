import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Loader2, ShieldCheck } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { formatCurrency, formatDate } from '../lib/eventHelpers';
import type { Event } from '../types';

interface CheckoutState {
  event: Event;
  tickets?: number;
  seatIds?: string[];
  totalPrice: number;
}

export function CheckoutPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as CheckoutState | null;
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!state?.event) navigate('/events', { replace: true });
  }, [navigate, state]);

  if (!state?.event) return null;
  const checkoutEvent = state.event;
  const checkoutTickets = state.tickets;
  const checkoutSeatIds = state.seatIds;
  const checkoutTotalPrice = state.totalPrice;

  async function handlePayment(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setIsRedirecting(true);
    try {
      const { data } = await api.post<{ url: string }>(`/events/${checkoutEvent.id}/checkout-session`, {
        ...(checkoutSeatIds ? { seatIds: checkoutSeatIds } : { tickets: checkoutTickets }),
      });
      window.location.href = data.url;
    } catch (err) {
      setError(getErrorMessage(err));
      setIsRedirecting(false);
    }
  }

  return (
    <div className="mx-auto min-h-[82svh] max-w-2xl px-4 py-10 sm:px-6">
      <button type="button" onClick={() => navigate(-1)} className="text-sm font-medium text-muted-foreground hover:text-foreground">
        ← Back
      </button>
      <h1 className="mt-4 font-display text-3xl font-semibold text-foreground">Checkout</h1>

      <form onSubmit={handlePayment} className="surface-strong mt-6 rounded-3xl p-6 sm:p-8">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Order summary</p>
        <h2 className="mt-2 font-display text-xl font-semibold text-foreground">{checkoutEvent.name}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{checkoutEvent.venue}</p>
        <p className="mt-1 text-sm text-muted-foreground">{formatDate(checkoutEvent.dateTime)}</p>
        {checkoutSeatIds && <p className="mt-3 text-sm text-muted-foreground">{checkoutSeatIds.length} selected seat(s)</p>}
        {checkoutTickets && !checkoutSeatIds && <p className="mt-3 text-sm text-muted-foreground">{checkoutTickets} ticket(s)</p>}

        <div className="mt-5 flex items-end justify-between border-t border-border pt-5">
          <span className="text-sm text-muted-foreground">Total</span>
          <span className="font-display text-2xl font-semibold text-accent-ink">{formatCurrency(checkoutTotalPrice)}</span>
        </div>

        {error && <p role="alert" className="mt-5 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}

        <button
          type="submit"
          disabled={isRedirecting}
          className="mt-6 flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-accent px-5 py-3.5 font-semibold text-on-accent shadow-lg hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isRedirecting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Redirecting to Stripe…
            </>
          ) : (
            `Pay ${formatCurrency(checkoutTotalPrice)} with Stripe`
          )}
        </button>
        <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          You'll enter your card details on Stripe's secure checkout page.
        </p>
      </form>
    </div>
  );
}
