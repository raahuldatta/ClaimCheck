import { Link } from 'react-router-dom';
import { XCircle } from 'lucide-react';

export function CheckoutCancelPage() {
  return (
    <div className="flex min-h-[82svh] items-center justify-center px-4">
      <div className="surface-strong w-full max-w-md rounded-[2rem] p-8 text-center sm:p-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <XCircle className="h-8 w-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-2xl font-semibold text-foreground">Payment cancelled</h1>
        <p className="mt-3 text-sm text-muted-foreground">No charge was made. Your seats were not reserved.</p>
        <Link
          to="/events"
          className="mt-7 inline-flex cursor-pointer rounded-full bg-accent px-6 py-3 font-semibold text-on-accent hover:opacity-90"
        >
          Back to events
        </Link>
      </div>
    </div>
  );
}
