import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, TicketCheck, XCircle } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';

type Status = 'verifying' | 'success' | 'error';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const { markEmailVerified } = useAuth();
  const [status, setStatus] = useState<Status>(token ? 'verifying' : 'error');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    (async () => {
      try {
        await api.post('/auth/verify-email', { token });
        if (cancelled) return;
        markEmailVerified();
        setStatus('success');
      } catch (err) {
        if (cancelled) return;
        setError(getErrorMessage(err));
        setStatus('error');
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <div className="mx-auto flex min-h-[85svh] max-w-md flex-col justify-center px-4 py-10 sm:px-6">
      <div className="surface-strong w-full rounded-3xl p-8 text-center sm:p-10">
        <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-on-primary shadow-lg">
          <TicketCheck className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
        </div>

        {status === 'verifying' && (
          <p role="status" className="text-muted-foreground">
            Verifying your email…
          </p>
        )}

        {status === 'success' && (
          <>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-accent/10 text-accent-ink">
              <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1 className="mt-5 font-display text-2xl font-semibold text-foreground">Email verified</h1>
            <p role="status" className="mt-3 text-sm text-muted-foreground">
              Your email address is confirmed.
            </p>
            <Link
              to="/events"
              className="mt-7 inline-flex cursor-pointer rounded-full bg-accent px-6 py-3 font-semibold text-on-accent hover:opacity-90"
            >
              Browse events
            </Link>
          </>
        )}

        {status === 'error' && (
          <>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <XCircle className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1 className="mt-5 font-display text-2xl font-semibold text-foreground">Verification failed</h1>
            <p role="alert" className="mt-3 text-sm text-muted-foreground">
              {error ?? 'This verification link is missing its token.'}
            </p>
            <Link to="/events" className="mt-7 inline-flex cursor-pointer rounded-full border border-border px-6 py-3 font-semibold text-foreground hover:bg-muted">
              Go to events
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
