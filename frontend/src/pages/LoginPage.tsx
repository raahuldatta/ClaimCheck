import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../lib/api';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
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
    <div className="flex min-h-[85vh] items-center justify-center px-4 py-12">
      <div className="surface-strong w-full max-w-xl rounded-3xl p-8 sm:p-12">
        <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-2xl font-semibold text-on-accent shadow-lg">
          C
        </div>
        <h1 className="text-center font-display text-4xl font-semibold text-foreground">Welcome back</h1>
        <p className="mt-3 text-center text-base text-muted-foreground">
          Log in to book tickets for upcoming events.
        </p>

        <form onSubmit={handleSubmit} className="mt-10 flex flex-col gap-5" noValidate>
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-foreground">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-border bg-muted px-4 py-3.5 text-base text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/30"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-foreground">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-border bg-muted px-4 py-3.5 text-base text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring/30"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 cursor-pointer rounded-xl bg-accent px-4 py-3.5 text-base font-semibold text-on-accent shadow-lg transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Logging in…' : 'Log in'}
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
