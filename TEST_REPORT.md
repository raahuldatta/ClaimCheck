<div align="center">

<h1>🧪 ClaimCheck — Test Report</h1>

<img src="https://img.shields.io/badge/Backend-155%20passed-22C55E.svg?style=for-the-badge&logo=jest&logoColor=white&labelColor=1a1a2e"/>
<img src="https://img.shields.io/badge/Frontend-37%20passed-22C55E.svg?style=for-the-badge&logo=vitest&logoColor=white&labelColor=1a1a2e"/>
<img src="https://img.shields.io/badge/Suites-32%20passed-22C55E.svg?style=for-the-badge&labelColor=1a1a2e"/>
<img src="https://img.shields.io/badge/Coverage-83%25%20stmts-8B5CF6.svg?style=for-the-badge&labelColor=1a1a2e"/>

<p><i>Generated 2026-12-13, against the latest commit on <code>main</code>.</i></p>

</div>

<br/>

Reproduce locally:

```bash
cd backend  && npm test            # or npm run test:coverage for the table below
cd frontend && npm test
```

<br/>

---

## <img src="https://img.shields.io/badge/-Backend-8B5CF6?style=flat-square"/> `backend/` — Jest + Supertest, SQLite test database

```
> jest --runInBand

Test Suites: 24 passed, 24 total
Tests:       155 passed, 155 total
Snapshots:   0 total
Time:        ~13 s
```

<details>
<summary><b>All 24 suites</b></summary>
<br/>

| Suite | Covers |
|:--|:--|
| `auth.register.test.ts` | Registration — validation, duplicate email, optional ADMIN role, unverified-by-default |
| `auth.login.test.ts` | Login — success, wrong password, unknown email, missing fields |
| `auth.passwordReset.test.ts` | Forgot/reset password — emailed token, expiry, reuse, no account enumeration |
| `auth.emailVerification.test.ts` | Verify email, invalid token, resend, already-verified |
| `events.create.test.ts` | Create — admin-only, validation, duplicate event code |
| `events.list.test.ts` | List — upcoming-only, soonest-first ordering |
| `events.pagination.test.ts` | Opt-in pagination + server-side sorting on list and search |
| `events.search.test.ts` | Filter by name/venue/category/price/date range, combined filters, clean 400s |
| `events.nearby.test.ts` | Haversine geo search, radius + name/category narrowing |
| `events.update.test.ts` | Partial update, 404, event-code conflict |
| `events.delete.test.ts` | Admin-only, 404, FK-conflict-with-bookings → 409 |
| `events.addSeats.test.ts` | Validation, 404 |
| `events.seats.test.ts` | Seat map retrieval for movie/sports events |
| `events.featured.test.ts` | Public featured-events strip, movie-title dedup |
| `bookings.create.test.ts` | Seat/ticket decrement, pricing, past-event + over-booking rejection, **concurrency regression** |
| `bookings.me.test.ts` | Scoped to the calling user |
| `bookings.cancel.test.ts` | Ownership check, double-cancel conflict, post-start rejection, seat restoration |
| `payments.test.ts` | Stripe Checkout session creation, confirm (idempotent, auto-refund on sold-out), signed webhook |
| `ai.ask.test.ts` | Natural-language query → structured search filters |
| `authenticate.test.ts` | JWT middleware — valid/missing/malformed token |
| `requireAdmin.test.ts` | Role gate — admin/user/missing-user |
| `geo.test.ts` | Haversine distance calculation |
| `seatLayout.test.ts` | Seat-grid generation for movie/sports events |
| `tmdbClient.test.ts` | TMDB lookup, graceful no-match/not-configured handling |

</details>

### Coverage (`npm run test:coverage`)

| File | % Stmts | % Branch | % Funcs | % Lines |
|:--|--:|--:|--:|--:|
| **All files** | **83.23** | **66.20** | **87.94** | **86.10** |
| `src/controllers/*` | 100 | 85.71 | 100 | 100 |
| `src/routes/*` | 100 | 100 | 100 | 100 |
| `src/middleware/*` | 92.3 | 87.5 | 100 | 92.3 |
| `src/utils/*` | 96.82 | 76.92 | 100 | 96.77 |
| `src/services/authService.ts` | 92.95 | 93.33 | 100 | 92.75 |
| `src/services/bookingService.ts` | 92.64 | 89.74 | 100 | 92.42 |
| `src/services/eventService.ts` | 89.95 | 82.55 | 89.65 | 94.32 |
| `src/services/paymentService.ts` | 68.75 | 56.14 | 60 | 72 |
| `src/services/aiService.ts` | 75.19 | 63.55 | 100 | 83.8 |
| `src/lib/mailer.ts`, `accountMail.ts`, `stripe.ts` | 60–73 | 25–50 | 60–100 | 56–73 |
| `src/lib/tmdbClient.ts`, `llmClient.ts` | 21–28 | 0–6 | 0–30 | 23–29 |

> **Why overall coverage reads lower than a pure-CRUD backend's would:** every business rule and every happy path added in this project — including the hardening pass (pagination, password reset, email verification, Stripe Checkout) — is covered. What drags the percentage down are the *error/edge branches* of three external integrations (Stripe, TMDB, the LLM client): network failures, missing API keys, and Stripe's own unreachable/misconfigured paths. Those are deliberately lower priority to chase to 100% than the logic they wrap, since forcing them means faking a third-party outage rather than testing this app's own code. `errorHandler.ts`'s one uncovered branch is the generic non-`AppError` catch-all, left deliberately untriggered.

<br/>

---

## <img src="https://img.shields.io/badge/-Frontend-8B5CF6?style=flat-square"/> `frontend/` — Vitest + React Testing Library

```
> vitest run

Test Files  8 passed (8)
     Tests  37 passed (37)
```

<details>
<summary><b>All 8 suites</b></summary>
<br/>

| Suite | Covers |
|:--|:--|
| `EventCard.test.tsx` | Disabled/label states for sold-out and already-started events |
| `BookingModal.test.tsx` | Ticket-quantity clamping, backend-error display |
| `Navbar.test.tsx` | Rendering and active-route state |
| `ProtectedRoute.test.tsx` | Redirect behavior for logged-out / non-admin users |
| `LoginPage.test.tsx` | Submit flow, backend-error display |
| `HomePage.test.tsx` | Hero/search rendering |
| `AskAiPage.test.tsx` | Query submit, response rendering |
| `seatGeometry.test.ts` | 3D seat-layout math |

</details>

Per the kata's own emphasis ("especially for the backend logic"), the frontend suite is intentionally narrower than the backend's — the backend owns the business rules, so that's where the TDD rigor (and the red/green commit history) is concentrated. The newer ForgotPassword/ResetPassword/VerifyEmail/CheckoutSuccess/CheckoutCancel pages don't have dedicated component tests yet (manually verified in-browser instead — see below); closing that gap is the next thing worth doing before calling this fully final.

<br/>

---

## <img src="https://img.shields.io/badge/-Manual%20Verification-8B5CF6?style=flat-square"/>

Both automated suites above run in an isolated test database/environment and don't prove the two servers work together. That was additionally verified live, in an actual browser (via the Claude-in-Chrome extension), against the real running dev servers:

- Register (as an organizer) → browse the paginated events list → filter/search → sort
- Open the 3D seat picker, select seats, see the price update live
- Book directly → view the booking in **My Bookings**
- Manage events as admin — the full CRUD table, add-seats
- The full Stripe Checkout flow (create session → pay → confirm → idempotent replay → auto-refund on sold-out-mid-payment) — verified via the automated `payments.test.ts` suite against a hand-rolled fake Stripe client rather than a screenshot, since the real flow leaves the app for Stripe's own hosted page

Screenshots from the in-browser session are in [`docs/screenshots/`](docs/screenshots/) and embedded in the [README](README.md#-screenshots). Cancel-booking and the admin edit/delete flows weren't separately screenshotted — worth a manual click-through before considering this submission fully final.

<br/>

<div align="center">
<sub>Full architecture, API reference, and setup instructions are in the <a href="README.md">README</a>.</sub>
</div>
