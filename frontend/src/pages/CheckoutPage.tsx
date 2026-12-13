import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Check, CreditCard, Landmark, Smartphone, WalletCards } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { formatCurrency, formatDate } from '../lib/eventHelpers';
import type { Event } from '../types';

type PaymentMethod = 'Credit Card' | 'Debit Card' | 'UPI' | 'Net Banking';

interface CheckoutState {
  event: Event;
  tickets?: number;
  seatIds?: string[];
  totalPrice: number;
}

const METHODS: { name: PaymentMethod; icon: typeof CreditCard }[] = [
  { name: 'Credit Card', icon: CreditCard },
  { name: 'Debit Card', icon: WalletCards },
  { name: 'UPI', icon: Smartphone },
  { name: 'Net Banking', icon: Landmark },
];

export function CheckoutPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as CheckoutState | null;
  const [method, setMethod] = useState<PaymentMethod>('UPI');
  const [isPaying, setIsPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const successRef = useRef<HTMLDivElement>(null);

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
    setIsPaying(true);
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 900));
      const reference = `CC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      await api.post(`/events/${checkoutEvent.id}/book`, {
        ...(checkoutSeatIds ? { seatIds: checkoutSeatIds } : { tickets: checkoutTickets }),
        paymentMethod: method,
        paymentReference: reference,
      });
      setConfirmed(true);
      window.setTimeout(() => successRef.current?.focus(), 50);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsPaying(false);
    }
  }

  if (confirmed) {
    return (
      <div className="relative flex min-h-[82svh] items-center justify-center overflow-hidden px-4 py-12">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {Array.from({ length: 38 }, (_, index) => (
            <span
              key={index}
              className="checkout-confetti"
              style={{
                left: `${(index * 29) % 100}%`,
                animationDelay: `${(index % 12) * 0.08}s`,
                backgroundColor: ['#c2410c', '#2e86ab', '#f2672b', '#1e5b74', '#f2a65c'][index % 5],
              }}
            />
          ))}
        </div>
        <div
          ref={successRef}
          tabIndex={-1}
          role="status"
          aria-live="polite"
          className="surface-strong relative z-10 w-full max-w-md rounded-[2rem] p-8 text-center sm:p-10"
        >
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-accent text-on-accent shadow-xl">
            <Check className="h-10 w-10" strokeWidth={2.5} />
          </div>
          <h1 className="mt-6 font-display text-3xl font-semibold text-foreground">Ticket bought successfully</h1>
          <p className="mt-3 text-muted-foreground">
            {checkoutEvent.name} · {formatDate(checkoutEvent.dateTime)}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Your confirmation and ticket details have been sent to your account email.
          </p>
          <Link
            to="/my-bookings"
            className="mt-7 inline-flex cursor-pointer rounded-full bg-accent px-6 py-3 font-semibold text-on-accent hover:opacity-90"
          >
            View my tickets
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto min-h-[82svh] max-w-5xl px-4 py-10 sm:px-6">
      <button type="button" onClick={() => navigate(-1)} className="text-sm font-medium text-muted-foreground hover:text-foreground">
        ← Back
      </button>
      <h1 className="mt-4 font-display text-3xl font-semibold text-foreground">Checkout</h1>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <form onSubmit={handlePayment} className="surface-strong rounded-3xl p-6 sm:p-8">
          <h2 className="font-display text-xl font-semibold text-foreground">Choose payment method</h2>
          <div className="mt-5 grid grid-cols-2 gap-3">
            {METHODS.map(({ name, icon: Icon }) => (
              <button
                key={name}
                type="button"
                onClick={() => setMethod(name)}
                className={`flex items-center gap-3 rounded-2xl border p-4 text-left text-sm font-semibold transition-colors ${
                  method === name ? 'border-accent bg-accent/10 text-accent-ink' : 'border-border text-foreground hover:bg-muted'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                {name}
              </button>
            ))}
          </div>

          {method === 'UPI' && (
            <label className="mt-6 block">
              <span className="text-sm font-medium text-foreground">UPI ID</span>
              <input required placeholder="name@bank" className="mt-2 w-full rounded-xl border border-border bg-muted px-4 py-3 text-foreground" />
            </label>
          )}

          {(method === 'Credit Card' || method === 'Debit Card') && (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <label className="sm:col-span-2">
                <span className="text-sm font-medium text-foreground">Card number</span>
                <input required inputMode="numeric" placeholder="1234 5678 9012 3456" className="mt-2 w-full rounded-xl border border-border bg-muted px-4 py-3 text-foreground" />
              </label>
              <label>
                <span className="text-sm font-medium text-foreground">Expiry</span>
                <input required placeholder="MM/YY" className="mt-2 w-full rounded-xl border border-border bg-muted px-4 py-3 text-foreground" />
              </label>
              <label>
                <span className="text-sm font-medium text-foreground">CVV</span>
                <input required type="password" inputMode="numeric" placeholder="•••" className="mt-2 w-full rounded-xl border border-border bg-muted px-4 py-3 text-foreground" />
              </label>
            </div>
          )}

          {method === 'Net Banking' && (
            <label className="mt-6 block">
              <span className="text-sm font-medium text-foreground">Bank</span>
              <select className="mt-2 w-full rounded-xl border border-border bg-muted px-4 py-3 text-foreground">
                <option>HDFC Bank</option>
                <option>ICICI Bank</option>
                <option>State Bank of India</option>
                <option>Axis Bank</option>
              </select>
            </label>
          )}

          {error && <p role="alert" className="mt-5 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}

          <button
            type="submit"
            disabled={isPaying}
            className="mt-6 w-full cursor-pointer rounded-full bg-accent px-5 py-3.5 font-semibold text-on-accent shadow-lg hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPaying ? 'Processing payment…' : `Pay ${formatCurrency(checkoutTotalPrice)}`}
          </button>
        </form>

        <aside className="surface h-fit rounded-3xl p-6">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Order summary</p>
          <h2 className="mt-2 font-display text-xl font-semibold text-foreground">{checkoutEvent.name}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{checkoutEvent.venue}</p>
          <p className="mt-1 text-sm text-muted-foreground">{formatDate(checkoutEvent.dateTime)}</p>
          {checkoutSeatIds && (
            <p className="mt-3 text-sm text-muted-foreground">{checkoutSeatIds.length} selected seat(s)</p>
          )}
          <div className="mt-5 flex items-end justify-between border-t border-border pt-5">
            <span className="text-sm text-muted-foreground">Total</span>
            <span className="font-display text-2xl font-semibold text-accent-ink">{formatCurrency(checkoutTotalPrice)}</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
