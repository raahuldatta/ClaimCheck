import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Lock, Eye, EyeOff, Loader2, TicketCheck, ArrowRight, CheckCircle2 } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';

function validatePassword(value: string) {
  if (!value) return 'Choose a new password.';
  if (value.length < 6) return 'Choose a password with at least 6 characters.';
  return undefined;
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const passwordError = validatePassword(password);
    if (passwordError) {
      setFieldError(passwordError);
      return;
    }
    setFieldError(undefined);
    setError(null);
    setIsSubmitting(true);
    try {
      await api.post('/auth/reset-password', { token, password });
      setDone(true);
      window.setTimeout(() => navigate('/login'), 2000);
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

        {!token ? (
          <>
            <h1 className="text-center font-display text-2xl font-semibold text-foreground">Invalid link</h1>
            <p className="mt-3 text-center text-sm text-muted-foreground">
              This password reset link is missing its token. Request a new one below.
            </p>
            <Link
              to="/forgot-password"
              className="mt-6 flex items-center justify-center gap-2 rounded-full bg-accent px-5 py-3.5 text-base font-semibold text-on-accent shadow-lg transition-opacity hover:opacity-90"
            >
              Request a new link
            </Link>
          </>
        ) : done ? (
          <>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-accent/10 text-accent-ink">
              <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1 className="mt-5 text-center font-display text-2xl font-semibold text-foreground">Password updated</h1>
            <p role="status" className="mt-3 text-center text-sm text-muted-foreground">
              Taking you to log in…
            </p>
          </>
        ) : (
          <>
            <h1 className="text-center font-display text-3xl font-semibold text-foreground">Choose a new password</h1>
            <p className="mt-3 text-center text-base text-muted-foreground">
              Enter a new password for your account.
            </p>

            <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5" noValidate>
              <div>
                <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-foreground">
                  New password
                </label>
                <div className="relative">
                  <Lock
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-4 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground"
                  />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldError) setFieldError(undefined);
                    }}
                    onBlur={(e) => setFieldError(validatePassword(e.target.value))}
                    aria-invalid={Boolean(fieldError)}
                    aria-describedby={fieldError ? 'password-error' : 'password-hint'}
                    className={`w-full rounded-xl border bg-muted py-3.5 pr-11 pl-11 text-base text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 ${
                      fieldError ? 'border-destructive focus:border-destructive' : 'border-border focus:border-accent'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? 'Hide typed characters' : 'Show typed characters'}
                    className="absolute top-1/2 right-3 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-card hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {fieldError ? (
                  <p id="password-error" className="mt-1.5 text-sm text-destructive">
                    {fieldError}
                  </p>
                ) : (
                  <p id="password-hint" className="mt-1.5 text-sm text-muted-foreground">
                    At least 6 characters.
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
                    Updating…
                  </>
                ) : (
                  <>
                    Update password
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
