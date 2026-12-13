import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Loader2, TicketCheck, ArrowRight, CheckCircle2 } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateEmail(value: string) {
  if (!value) return 'Enter your email address.';
  if (!EMAIL_PATTERN.test(value)) return 'Enter a valid email address.';
  return undefined;
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const emailError = validateEmail(email);
    if (emailError) {
      setFieldError(emailError);
      return;
    }
    setFieldError(undefined);
    setError(null);
    setIsSubmitting(true);
    try {
      await api.post('/auth/forgot-password', { email });
      setSent(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[85svh] max-w-md flex-col justify-center px-4 py-10 sm:px-6">
      <div className="surface-strong w-full rounded-3xl p-8 sm:p-10">
        <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-on-primary shadow-lg">
          <TicketCheck className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
        </div>

        {sent ? (
          <>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-accent/10 text-accent-ink">
              <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1 className="mt-5 text-center font-display text-2xl font-semibold text-foreground">Check your email</h1>
            <p role="status" className="mt-3 text-center text-sm text-muted-foreground">
              If an account exists for {email}, we've sent a link to reset your password.
            </p>
          </>
        ) : (
          <>
            <h1 className="text-center font-display text-3xl font-semibold text-foreground">Forgot password</h1>
            <p className="mt-3 text-center text-base text-muted-foreground">
              Enter your email and we'll send you a reset link.
            </p>

            <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5" noValidate>
              <div>
                <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-foreground">
                  Email
                </label>
                <div className="relative">
                  <Mail
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-4 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground"
                  />
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldError) setFieldError(undefined);
                    }}
                    onBlur={(e) => setFieldError(validateEmail(e.target.value))}
                    aria-invalid={Boolean(fieldError)}
                    aria-describedby={fieldError ? 'email-error' : undefined}
                    className={`w-full rounded-xl border bg-muted py-3.5 pr-4 pl-11 text-base text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 ${
                      fieldError ? 'border-destructive focus:border-destructive' : 'border-border focus:border-accent'
                    }`}
                  />
                </div>
                {fieldError && (
                  <p id="email-error" className="mt-1.5 text-sm text-destructive">
                    {fieldError}
                  </p>
                )}
              </div>

              {error && (
                <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="group mt-2 flex cursor-pointer items-center justify-center gap-2 rounded-full bg-accent px-5 py-3.5 text-base font-semibold text-on-accent shadow-lg transition-all hover:-translate-y-0.5 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Sending…
                  </>
                ) : (
                  <>
                    Send reset link
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </button>
            </form>
          </>
        )}

        <p className="mt-8 text-center text-sm text-muted-foreground">
          <Link to="/login" className="font-medium text-accent-ink hover:underline">
            Back to log in
          </Link>
        </p>
      </div>
    </div>
  );
}
