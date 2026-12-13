import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { Search, Zap, Undo2, Mail, Lock, Eye, EyeOff, ArrowRight, Loader2, TicketCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../lib/api';

const HIGHLIGHTS = [
  { icon: Search, text: 'Find events by name, venue, category, date, or price.' },
  { icon: Zap, text: 'Book in a few taps - seats update the moment you confirm.' },
  { icon: Undo2, text: "Change your mind and cancel anytime before it starts." },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateEmail(value: string) {
  if (!value) return 'Enter your email address.';
  if (!EMAIL_PATTERN.test(value)) return 'Enter a valid email address.';
  return undefined;
}

function validatePassword(value: string) {
  if (!value) return 'Enter your password.';
  return undefined;
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline();
        tl.fromTo('.auth-in', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.4, stagger: 0.06, ease: 'power2.out' }).fromTo(
          '.auth-highlight',
          { opacity: 0, x: -10 },
          { opacity: 1, x: 0, duration: 0.35, stagger: 0.08, ease: 'power2.out' },
          '-=0.15',
        );
        tl.fromTo(
          '.auth-card',
          { opacity: 0, scale: 0.96, y: 14 },
          { opacity: 1, scale: 1, y: 0, duration: 0.4, ease: 'power2.out' },
          '-=0.3',
        );
      });
      return () => mm.revert();
    },
    { scope: pageRef },
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const emailError = validateEmail(email);
    const passwordError = validatePassword(password);
    if (emailError || passwordError) {
      setFieldErrors({ email: emailError, password: passwordError });
      return;
    }
    setFieldErrors({});
    setError(null);
    setIsSubmitting(true);
    try {
      await login(email, password);
      navigate('/events');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      ref={pageRef}
      className="mx-auto flex min-h-[85svh] max-w-6xl flex-col items-center gap-10 px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-16 lg:py-16"
    >
      <div className="w-full max-w-lg text-center lg:w-1/2 lg:text-left">
        <span className="auth-in surface inline-flex items-center gap-2 rounded-full border-border px-4 py-1.5 text-sm text-muted-foreground">
          Concerts · Conferences · Sports · Theatre · Movies
        </span>

        <h1 className="auth-in mt-6 font-display text-4xl font-semibold leading-[1.1] text-foreground sm:text-5xl">
          Welcome back to the show.
        </h1>
        <p className="auth-in mx-auto mt-4 max-w-md text-base text-muted-foreground lg:mx-0">
          Log in to pick up where you left off - search what's on, book more seats, or manage the events you're
          running.
        </p>

        <ul className="mt-8 flex flex-col gap-4">
          {HIGHLIGHTS.map((item) => (
            <li key={item.text} className="auth-highlight flex items-center justify-center gap-3 lg:justify-start">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-accent-ink">
                <item.icon className="h-[16px] w-[16px]" strokeWidth={1.5} />
              </span>
              <span className="text-left text-sm text-muted-foreground">{item.text}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="auth-card surface-strong w-full max-w-md rounded-3xl p-8 sm:p-10">
        <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-on-primary shadow-lg">
          <TicketCheck className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
        </div>
        <h2 className="text-center font-display text-3xl font-semibold text-foreground">Log in</h2>
        <p className="mt-3 text-center text-base text-muted-foreground">
          Enter your details to access your account.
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
                  if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }}
                onBlur={(e) => setFieldErrors((prev) => ({ ...prev, email: validateEmail(e.target.value) }))}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                className={`w-full rounded-xl border bg-muted py-3.5 pr-4 pl-11 text-base text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 ${
                  fieldErrors.email ? 'border-destructive focus:border-destructive' : 'border-border focus:border-accent'
                }`}
              />
            </div>
            {fieldErrors.email && (
              <p id="email-error" className="mt-1.5 text-sm text-destructive">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="password" className="block text-sm font-medium text-foreground">
                Password
              </label>
              <Link to="/forgot-password" className="text-sm font-medium text-accent-ink hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-4 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground"
              />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }}
                onBlur={(e) => setFieldErrors((prev) => ({ ...prev, password: validatePassword(e.target.value) }))}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? 'password-error' : undefined}
                className={`w-full rounded-xl border bg-muted py-3.5 pr-11 pl-11 text-base text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 ${
                  fieldErrors.password ? 'border-destructive focus:border-destructive' : 'border-border focus:border-accent'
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
            {fieldErrors.password && (
              <p id="password-error" className="mt-1.5 text-sm text-destructive">
                {fieldErrors.password}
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
                Logging in…
              </>
            ) : (
              <>
                Log in
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </>
            )}
          </button>
        </form>

        <p className="mt-8 text-center text-sm text-muted-foreground">
          No account yet?{' '}
          <Link to="/register" className="font-medium text-accent-ink hover:underline">
            Register
          </Link>
        </p>
      </div>
    </div>
  );
}
