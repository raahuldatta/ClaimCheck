import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../lib/api';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'USER' | 'ADMIN'>('USER');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await register(email, password, role);
      navigate('/events');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-[85vh] items-center justify-center px-4 py-12">
      <div className="glass-strong w-full max-w-xl rounded-3xl p-8 shadow-2xl sm:p-12">
        <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-2xl font-bold text-on-primary shadow-lg">
          M
        </div>
        <h1 className="text-center font-display text-4xl font-bold text-foreground">Create an account</h1>
        <p className="mt-3 text-center text-base text-muted-foreground">Register to start booking event tickets.</p>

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
              className="w-full rounded-xl border border-border bg-card/70 px-4 py-3.5 text-base text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/30"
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
              minLength={6}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-border bg-card/70 px-4 py-3.5 text-base text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/30"
            />
            <p className="mt-1.5 text-xs text-muted-foreground">At least 6 characters.</p>
          </div>

          <fieldset>
            <legend className="mb-2 block text-sm font-medium text-foreground">Account type</legend>
            <div className="grid grid-cols-2 gap-3">
              {(['USER', 'ADMIN'] as const).map((r) => (
                <label
                  key={r}
                  className={`flex cursor-pointer flex-col gap-0.5 rounded-xl border px-4 py-3 text-sm transition-colors ${
                    role === r
                      ? 'border-primary bg-primary/15 text-foreground'
                      : 'border-border bg-card/40 text-muted-foreground hover:bg-card/60'
                  }`}
                >
                  <span className="flex items-center gap-2 font-semibold">
                    <input
                      type="radio"
                      name="role"
                      className="accent-primary"
                      checked={role === r}
                      onChange={() => setRole(r)}
                    />
                    {r === 'USER' ? 'Attendee' : 'Organizer'}
                  </span>
                  <span className="pl-6 text-xs">{r === 'USER' ? 'Book tickets' : 'Manage events'}</span>
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Demo convenience: organizer accounts can create and manage events. No approval step in this build.
            </p>
          </fieldset>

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
            {isSubmitting ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="mt-8 text-center text-sm text-muted-foreground">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-primary hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
