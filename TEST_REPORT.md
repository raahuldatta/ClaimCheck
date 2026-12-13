# Test Report

Generated 2026-12-13, against the final commit of this submission. Reproduce with
`npm test` (backend) and `npm test` (frontend) from each package directory.

## Backend — `backend/` (Jest + Supertest, SQLite test database)

```
> jest --runInBand

Test Suites: 24 passed, 24 total
Tests:       155 passed, 155 total
Snapshots:   0 total
Time:        ~13 s
```

### Coverage (`npm run test:coverage`)

| File | % Stmts | % Branch | % Funcs | % Lines |
|---|---|---|---|---|
| All files | 83.23 | 66.20 | 87.94 | 86.10 |
| src/controllers/* | 100 | 100 | 100 | 100 |
| src/routes/* | 100 | 100 | 100 | 100 |
| src/middleware/* | 92.3 | 87.5 | 100 | 92.3 |
| src/services/authService.ts | 92.95 | 93.33 | 100 | 92.75 |
| src/services/bookingService.ts | 92.64 | 89.74 | 100 | 92.42 |
| src/services/eventService.ts | 89.95 | 82.55 | 89.65 | 94.32 |
| src/services/paymentService.ts | 68.75 | 56.14 | 60 | 72 |
| src/services/aiService.ts | 75.19 | 63.55 | 100 | 83.8 |
| src/utils/* | 96.82 | 76.92 | 100 | 96.77 |
| src/lib/mailer.ts, accountMail.ts, stripe.ts | 60–73 | 25–50 | 60–100 | 56–73 |
| src/lib/tmdbClient.ts, llmClient.ts | 21–28 | 0–6 | 0–30 | 23–29 |

The overall percentage dropped from the original submission's 96% as this
hardening pass added real external integrations (Stripe, TMDB, an LLM
client) whose *error and edge-case* branches — network failures, missing
API keys, Stripe's unreachable/misconfigured paths — are deliberately
lower priority to chase down to 100% than the business logic they wrap.
Every **happy path and every business rule** added in this pass (pagination
bounds, password-reset token expiry/reuse, email-verification, Stripe
Checkout session creation/confirmation/idempotency/auto-refund) has a
passing integration test — see `payments.test.ts`,
`auth.passwordReset.test.ts`, `auth.emailVerification.test.ts`, and
`events.pagination.test.ts`. `errorHandler.ts`'s uncovered branch is still
the generic non-`AppError` catch-all, deliberately not forced.

### What's covered

- **Auth**: register (validation, duplicate email, optional ADMIN role,
  unverified-by-default with a verification email sent), login (success,
  wrong password, unknown email, missing fields), password reset
  (request → emailed token → reset, expiry, reuse, no email enumeration),
  email verification (verify, invalid token, resend, already-verified).
- **Middleware**: `authenticate` (valid/missing/malformed token) and
  `requireAdmin` (admin/user/missing-user) as isolated unit tests.
- **Events**: create (admin-only, validation, duplicate event code), list
  (upcoming-only, ordering, **opt-in pagination + server-side sorting**),
  search (name/venue/category/price range/date range, combined filters,
  clean 400s on unparseable input, pagination), update (partial updates,
  404, event-code conflict), delete (admin-only, 404, FK-conflict case),
  add-seats (validation, 404).
- **Bookings**: create (seat decrement, totalPrice calculation, past-event
  rejection, over-booking rejection, a concurrency regression test asserting
  exactly one of two simultaneous bookings for the last seat succeeds),
  list-mine (scoped to the caller), cancel (ownership check, double-cancel
  conflict, post-event-start rejection, seat restoration).
- **Payments (Stripe Checkout)**: session creation (ticket/seat pricing,
  capacity validation, 404), confirm-after-payment (creates the booking,
  idempotent on a second confirm, rejects unpaid/other-user sessions,
  **automatic refund when seats sold out mid-payment**), and the signed
  webhook path (`checkout.session.completed`, invalid-signature rejection)
  — all against a hand-rolled fake Stripe client
  (`tests/helpers/fakeStripe.ts`), no real Stripe account needed.

## Frontend — `frontend/` (Vitest + React Testing Library)

```
> vitest run

Test Files  8 passed (8)
     Tests  37 passed (37)
```

Covers the interactive logic worth testing on the frontend: `EventCard`'s
disabled/label states for sold-out and already-started events,
`BookingModal`'s ticket-quantity clamping and backend-error display,
`ProtectedRoute`/`AdminRoute`'s redirect behavior for logged-out/non-admin
users, `LoginPage`/`HomePage`/`AskAiPage` submit and error paths, and the
`Navbar`. Per the kata's own emphasis ("especially for the backend logic"),
the frontend suite is intentionally narrower than the backend's — the
backend owns the business rules, so that's where the TDD rigor (and the
red/green commit history) is concentrated. The new ForgotPassword/
ResetPassword/VerifyEmail/CheckoutSuccess/CheckoutCancel pages don't have
dedicated component tests yet (manually verified in-browser instead — see
below); that's a gap worth closing before treating this as fully final.

## Manual verification

Both suites above run in an isolated test database/environment and don't
prove the two servers work together. That was verified live, in an actual
browser (via the Claude-in-Chrome extension), against the real running
dev servers: register (as an organizer) → browse the paginated events
list → filter/search → open the 3D seat picker and select seats → book
directly → view the booking in "My Bookings" → manage events as admin.
Screenshots from that session are in `docs/screenshots/` and embedded in
the README. The Stripe Checkout redirect itself wasn't screenshotted (it
leaves the app for Stripe's own hosted page) — verified instead via the
automated `payments.test.ts` suite's full create → pay → confirm →
idempotent-replay flow against a fake Stripe client. Cancel-booking and
the full admin CRUD (edit/delete) weren't separately screenshotted either —
worth a manual click-through before considering this submission fully
final.
