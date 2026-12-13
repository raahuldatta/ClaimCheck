# ClaimCheck — Event Ticket Booking System

**ClaimCheck** is a full-stack event ticket booking system: register/login
(with password reset and email verification), browse and search events,
book and cancel tickets (plain ticket counts or a 3D seat picker for
movies/sports), and — as an admin — manage events and seat inventory. The
name comes from the stub you're handed to redeem something held for you — a
coat check, a claim check — which is exactly what a booking confirmation is.

- **Backend**: Node.js + TypeScript + Express 5, Prisma ORM over SQLite,
  JWT authentication, built test-first with Jest + Supertest.
- **Frontend**: React + TypeScript (Vite), Tailwind CSS v4, React Router.
  Motion is split by what each library does best: GSAP (`useGSAP`) for the
  card stagger and modal enter/exit animations, framer-motion for React
  Router page transitions and the Navbar's sliding active-tab indicator
  (a shared-layout animation GSAP doesn't do as naturally).

## Architecture

### Request flow (backend)

Every request flows through the same five layers, in order. Route code never
talks to Prisma directly, and controllers never contain business logic —
that separation is what makes the service layer unit-testable without an
HTTP server:

```
HTTP request
  │
  ▼
routes/*Routes.ts        Maps a method+path to a handler. Mounts
                          middleware (authenticate, requireAdmin) per-route.
  │
  ▼
middleware/               authenticate.ts verifies the JWT and attaches
                          req.user; requireAdmin.ts checks req.user.role.
  │
  ▼
controllers/*Controller.ts Thin: pull fields off req.body/req.query/req.params,
                          call one service function, shape the HTTP response.
                          No validation or business rules live here.
  │
  ▼
services/*Service.ts      All business logic: validation, Prisma queries,
                          transactions, and the rules that make this a
                          booking system rather than a CRUD API (seat
                          counting, race-safe booking, token hashing, etc).
  │
  ▼
lib/prisma.ts             The one shared PrismaClient instance, talking to
                          SQLite (backend/prisma/dev.db).
  │
  ▼
middleware/errorHandler.ts Catches anything a service threw (as an AppError
                          subclass) and turns it into { error: message } with
                          the right status code. Express 5 auto-forwards
                          rejected promises here, so route code just throws.
```

`backend/src/`:

| Folder | What's in it |
|---|---|
| `routes/` | `authRoutes`, `eventRoutes` (admin CRUD + search/nearby/book), `publicEventRoutes` (unauthenticated featured-events strip), `bookingRoutes` (list-mine/cancel), `aiRoutes` (Ask AI) |
| `controllers/` | One file per route group — `authController`, `eventController`, `bookingController`, `aiController` |
| `services/` | Where the actual logic lives — `authService` (register/login/password-reset/email-verification), `eventService` (CRUD, search, pagination, nearby-geo, TMDB enrichment, seat layout), `bookingService` (race-safe booking/cancellation), `aiService` (natural-language → search filters) |
| `middleware/` | `authenticate` (JWT → `req.user`), `requireAdmin` (role gate), `errorHandler` (central error→HTTP mapping) |
| `lib/` | `prisma.ts` (client singleton), `ticketMail.ts` / `accountMail.ts` (email templates), `mailer.ts` (shared SMTP transport, with an Ethereal dev fallback — see below), `tmdbClient.ts` (movie metadata), `seatLayout.ts` (generates a Seat grid for movie/sports events), `geo.ts` (haversine distance) |
| `utils/` | `errors.ts` (the `AppError` hierarchy → HTTP status codes), `validation.ts`, `pagination.ts`, `tokens.ts` (reset/verification token generation+hashing), `jwt.ts` |
| `types/` | Express `Request.user` type augmentation |

### Data model

```
User ──< Booking >── Event ──< Seat
```

- **User**: email/passwordHash/role, plus nullable fields for the account
  flows — `passwordResetTokenHash`/`passwordResetExpiresAt` and
  `emailVerified`/`emailVerificationTokenHash`. Only a *hash* of each raw
  token is ever stored (`utils/tokens.ts`), so a database read alone can't
  be replayed as a valid reset/verify link.
- **Event**: the bookable thing — name/venue/city/category/dateTime/price/
  seatsAvailable, plus optional geo coordinates (for "near me" search) and a
  large block of optional TMDB fields (poster, overview, cast, rating —
  populated automatically for `category: "movie"` by exact title match, and
  left `null` if TMDB has no match or isn't configured).
- **Booking**: links a User to an Event — ticket count, total price,
  payment method/reference, status (`CONFIRMED`/`CANCELLED`).
- **Seat**: only generated for `movie`/`sports` events (see
  `lib/seatLayout.ts`) — section/row/number/tier/price/status, optionally
  linked to the Booking that claimed it. Every other category uses the
  plain ticket-count flow and has no Seat rows at all.

### Concurrency safety

Booking, cancelling, and seat-booking all run inside a Prisma
`$transaction`, and the seat/ticket-count decrement uses an atomic
conditional `updateMany` (`seatsAvailable: { gte: tickets }` /
`status: AVAILABLE`) rather than "read the count, check it, write it back."
That's what makes it safe for two people to race for the last seat — the
loser's `updateMany` matches zero rows and gets a clean 409, instead of both
requests succeeding and overselling the event. There's a regression test
(`bookings.create.test.ts`) that actually fires two concurrent requests at
the last seat and asserts exactly one wins.

### Payments (Stripe Checkout)

Booking a ticket goes through Stripe's hosted Checkout page rather than a
custom card form. `paymentService.ts` never collects or stores card data —
it only ever talks to Stripe's API:

1. **`POST /events/:id/checkout-session`** validates the event/tickets/seats
   (same checks as the direct booking endpoint) and creates a Stripe
   Checkout Session, *without* reserving any seats yet — line items are
   priced from the event, and all the booking details travel in the
   session's `metadata` so either of the next two steps can finish the job.
2. **The customer pays on Stripe's page**, then is redirected back to
   `/checkout/success?session_id=...` or `/checkout/cancel`.
3. **Either `GET /payments/checkout-session/:id/confirm`** (called by the
   success page — works with zero webhook setup, which is what makes this
   usable in local dev) **or the `POST /payments/webhook` handler** (the
   production-grade path, signature-verified against the raw request body)
   calls the same `finalizeCheckoutSession` logic: verify the session is
   actually `paid`, then create the booking through the normal race-safe
   `bookingService` path. Whichever of the two gets there first wins -
   idempotent via `paymentReference` = the Stripe session id, so the other
   just returns the same booking instead of double-booking.

If the seats sold out while the customer was on Stripe's page, the booking
creation fails the normal way (409) and `paymentService` automatically
issues a Stripe refund rather than leaving someone charged with nothing
to show for it. Tests (`payments.test.ts`) use a hand-rolled fake Stripe
client (`tests/helpers/fakeStripe.ts`) via `setStripeClientForTesting`, so
the suite never needs a real Stripe account or network access.

### Auth, password reset & email verification

`authService.ts` owns all of this. Registration immediately returns a
usable `{ user, token }` (the account isn't blocked on verifying email —
this is a demo kata, not a product with abuse risk), but also fires off a
verification email in the background. Password reset follows the standard
pattern: a random 32-byte token is emailed, only its SHA-256 hash is stored,
it expires after 1 hour, and the "forgot password" endpoint always returns
200 whether or not the email exists (so it can't be used to enumerate
accounts).

**Email delivery** (`lib/mailer.ts`): if `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS`
are set, it sends for real. If they're not set, it automatically creates a
free, throwaway **Ethereal Email** test inbox (via `nodemailer.createTestAccount()`)
and logs a preview link to the server console — so ticket-confirmation,
password-reset, and verification emails are always actually "sent" somewhere
you can open and look at, even with zero SMTP setup. (In Jest, this fallback
is skipped entirely so the test suite never makes a live network call.)

### Pagination & sorting

`GET /api/events` and `GET /api/events/search` are backward-compatible and
**opt-in**: call them with no `page` param and you get the plain array they
always returned (what the admin event-management table still uses). Pass
`?page=1&pageSize=12&sortBy=price-asc` and you get back
`{ items, total, page, pageSize, totalPages }` instead — sorting is applied
server-side before the page is sliced, so page 2 is actually the next 12
items in sorted order, not a client-re-sorted fragment.

### Frontend

`frontend/src/`:

| Folder | What's in it |
|---|---|
| `pages/` | One component per route — `HomePage`, `EventsPage` (search/filter/sort/paginate), `LoginPage`/`RegisterPage`/`ForgotPasswordPage`/`ResetPasswordPage`/`VerifyEmailPage`, `CheckoutPage`, `MyBookingsPage`, `AdminEventsPage`, `AskAiPage` |
| `components/` | Reusable UI — `Navbar`, `EventCard`, `BookingModal`, `EventFormModal`, `Seat3DPicker` (the 3D seat map), `ThemeToggle`, `ProtectedRoute`/`AdminRoute` guards |
| `context/` | `AuthContext` — holds `{ user, token }`, persists to `localStorage`, exposes `login`/`register`/`logout`/`markEmailVerified` |
| `lib/` | `api.ts` (the shared Axios instance + error-message helper), `eventHelpers.ts`, `theme.ts`, `timeGreeting.ts`, `geolocation.ts` |
| `types/` | Shared TypeScript types mirroring the API's shapes (`Event`, `Booking`, `User`, `PaginatedEvents`, …) |

Routing and auth gating live in `App.tsx`: public routes
(`/`, `/login`, `/register`, `/forgot-password`, `/reset-password`,
`/verify-email`) plus two guard components — `ProtectedRoute` (must be
logged in: `/events`, `/my-bookings`, `/ask-ai`, `/checkout`) and
`AdminRoute` (must be an `ADMIN`: `/admin`).

### Design system

Glassmorphism throughout (`.surface` / `.surface-strong` utility classes in
`index.css`) — a translucent, blurred, bordered material used for the
floating chrome (nav, modals, the auth card) and content cards, generated
from the project's `ui-ux-pro-max` design-system skill rather than picked ad
hoc. Full light/dark support via CSS custom properties, with explicit
fallbacks for `prefers-reduced-transparency` and
`@supports not (backdrop-filter)`.

## Why these choices

- **SQLite over Postgres/Mongo**: the kata allows any of the three. SQLite
  needs no separate database server, so `git clone && npm install && npm run
  dev` just works for whoever is reviewing this — no Docker, no connection
  strings to a service that isn't running. Prisma makes swapping the
  `datasource` provider to Postgres a one-line change if that's ever needed;
  the schema and queries don't depend on SQLite-specific behavior anywhere
  except case-insensitive `contains` search, which SQLite's `LIKE` gives for
  free and Postgres would need `mode: 'insensitive'` for.
- **A monorepo with `backend/` and `frontend/`** rather than separate repos,
  so the whole system is one `git clone` and the commit history tells one
  coherent story.

## Project structure

```
backend/   Express API, Prisma schema + migrations, Jest test suite
frontend/  React SPA (Vite), Vitest test suite, persisted design system
prompts/   Raw AI chat history for this assessment (see "My AI Usage")
.github/workflows/  CI: type-check, test, and build both packages on push/PR
TEST_REPORT.md   Test results and coverage for both suites
```

## Setup & running locally

Requires Node.js 20+ (built and tested on Node 24) and npm.

### Backend

```bash
cd backend
npm install
cp .env.example .env        # defaults are fine for local dev
npm run migrate             # creates backend/prisma/dev.db and applies migrations
npm run dev                 # starts the API on http://localhost:4000
```

Run the test suite (uses a separate `test.db`, never your dev database):

```bash
npm test                    # npm run test:coverage for a coverage report
```

Optional `.env` values, all of which degrade gracefully when left blank:
`AI_API_KEY`/`AI_BASE_URL`/`AI_MODEL` (Ask AI), `TMDB_API_KEY` (movie
posters/overview/cast), `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS` (real email
delivery — see the Ethereal fallback above if you skip this),
`STRIPE_WEBHOOK_SECRET` (only needed to run the webhook locally via the
Stripe CLI). `STRIPE_SECRET_KEY` is the one exception — checkout returns a
clear 503 until you set a [test-mode key](https://dashboard.stripe.com/test/apikeys).

### Frontend

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env        # points at http://localhost:4000/api by default
npm run dev                 # starts the SPA, usually on http://localhost:5173
```

```bash
npm test                    # Vitest + React Testing Library
```

Open the printed URL, register an account (you can register directly as an
"Event organizer (admin)" from the registration form — see the design-
decision note below), and go.

## API overview

All routes are under `/api`. Every `events`/`bookings` route requires
`Authorization: Bearer <token>`; routes marked **(admin)** additionally
require the token's user to have the `ADMIN` role.

| Method | Path | Description |
|---|---|---|
| POST | `/auth/register` | Register (`{ email, password, role? }`), returns `{ user, token }`. Sends a verification email. |
| POST | `/auth/login` | Login, returns `{ user, token }` |
| POST | `/auth/forgot-password` | `{ email }` — always 200; emails a reset link if the account exists |
| POST | `/auth/reset-password` | `{ token, password }` — sets a new password |
| POST | `/auth/verify-email` | `{ token }` — marks the account's email verified |
| POST | `/auth/resend-verification` | Re-sends the verification email to the logged-in user |
| GET | `/events` | List upcoming events. Add `?page=&pageSize=&sortBy=` to paginate (see Architecture) |
| GET | `/events/search` | Filter by `name`, `venue`, `city`, `category`, `dateFrom`/`dateTo`, `minPrice`/`maxPrice` — also paginates with `?page=` |
| GET | `/events/nearby` | `?lat=&lng=&radiusKm=` geo search, optionally narrowed by `name`/`category` |
| GET | `/events/:id/seats` | The seat map for a movie/sports event (empty array otherwise) |
| POST | `/events` **(admin)** | Create an event |
| PUT | `/events/:id` **(admin)** | Partially update an event |
| DELETE | `/events/:id` **(admin)** | Delete an event (409 if it has existing bookings) |
| POST | `/events/:id/add-seats` **(admin)** | `{ seats }` — increase capacity |
| POST | `/events/:id/book` | `{ tickets }` or `{ seatIds }` — book directly (bypasses Stripe; used by seeding/tests) |
| POST | `/events/:id/checkout-session` | `{ tickets }` or `{ seatIds }` — starts a Stripe Checkout session, returns `{ url }` |
| GET | `/payments/checkout-session/:sessionId/confirm` | Finalizes a paid session into a real booking (idempotent) |
| POST | `/payments/webhook` | Stripe webhook (`checkout.session.completed`) — signature-verified, no auth header |
| GET | `/bookings/me` | List the caller's bookings |
| POST | `/bookings/:id/cancel` | Cancel a booking you own, before the event starts |
| POST | `/ai/ask` | Natural-language event search |

## Design decisions worth knowing about

- **Self-service admin registration.** `POST /api/auth/register` accepts an
  optional `role: "ADMIN"` field with no approval step. The kata doesn't
  specify an admin-provisioning flow, and adding a real one (invite codes,
  a bootstrap env secret, manual promotion) would be scope beyond what's
  asked. This is called out explicitly here, in the registration test
  suite, and in the frontend's registration form copy, because it's a
  real security tradeoff if this were a production system — anyone can mint
  an admin token for themselves. **Don't ship this as-is.**
- **Business rules enforced**: unique event codes (on create and update),
  whole-number ticket counts ≥ 1 that can't exceed `seatsAvailable`, no
  booking/cancelling of events that have already started, one cancellation
  per booking, and seat counts restored on cancellation. Booking and
  cancellation run inside Prisma transactions with atomic conditional
  updates (`updateMany` with a `seatsAvailable: { gte }` / `status:
  CONFIRMED` guard) specifically so two simultaneous requests for the last
  seat can't both succeed — this was a real bug an audit pass caught (see
  the "My AI Usage" section) and there's a regression test for it.
- **Error shape**: every failure responds `{ "error": "<message>" }` with an
  appropriate status code (400/401/403/404/409), handled by one central
  Express error-handling middleware so route code just throws.
- **Password reset & email verification don't require SMTP to work end to
  end.** The Ethereal fallback (see Architecture) means the whole flow is
  testable locally with zero email-provider setup — useful for a reviewer
  who just cloned the repo.

## Screenshots

| | |
|---|---|
| **Login** | **Register** |
| ![Login](docs/screenshots/login-v2.jpg) | ![Register](docs/screenshots/register-v2.jpg) |
| **Events dashboard** | **Search filters** |
| ![Events dashboard](docs/screenshots/events-dashboard-v2.jpg) | ![Search filters](docs/screenshots/events-search-v2.jpg) |
| **Booking modal** | **My Bookings** |
| ![Booking modal](docs/screenshots/booking-modal-v2.jpg) | ![My Bookings](docs/screenshots/my-bookings-v2.jpg) |
| **Admin: manage events** | |
| ![Admin events](docs/screenshots/admin-events-v2.jpg) | |

## My AI Usage

**Tool used**: Claude (Claude Code CLI), model Sonnet 5, for effectively the
entire build — this was built in direct collaboration with the assistant
rather than written solo and then AI-reviewed.

**How it was used:**

- **Project setup & tool choice.** Asked for help resolving a real
  dependency conflict (Prisma 7 requires driver adapters and
  `prisma.config.ts`, incompatible with the simpler `datasource url`
  approach; `typescript@7` isn't yet supported by `ts-jest`) — the AI
  diagnosed both from the actual npm error output and pinned `prisma@6` /
  `typescript@5.7` rather than guessing.
- **TDD cycle.** Every backend endpoint was built red → green, in that
  order: a Supertest integration test was written and run first (confirmed
  failing, usually against a route that returned 404 because it didn't
  exist yet), committed as `test: red - ...`, then the Express
  route/controller/service was implemented and the same tests re-run until
  green, committed as `feat: green - ...`. This is visible directly in the
  commit history, not just asserted here.
- **Self-review / bug finding.** After the backend's REST surface was
  complete, a subagent was spawned specifically to re-read the whole
  backend as an adversarial reviewer ("API doctor" / "Error Investigator")
  looking for business-rule gaps, unhandled error paths, and race
  conditions. It found three real, fixable issues:
  1. `GET /events/search` crashed with a 500 on a non-numeric
     `minPrice`/`maxPrice` or an unparseable `dateFrom`/`dateTo` instead of
     a clean 400.
  2. `DELETE /events/:id` crashed with a 500 (an uncaught SQLite
     foreign-key error) instead of a 409 when the event still had bookings.
  3. A genuine TOCTOU race in `createBooking`/`cancelBooking`/`addSeats`:
     seat counts were read, checked, then written back using the
     in-memory value, so two concurrent requests for the last seat could
     both succeed. Reproduced it with a real `Promise.all` concurrency
     test before fixing it with atomic `updateMany`/`increment` operations
     inside Prisma transactions.
  All three were fixed with their own red (reproducing test) → green
  (fix) commits, same as the rest of the backend.
- **Design & frontend.** Used the project's `ui-ux-pro-max` skill to
  generate a palette/typography/motion design system (persisted under
  `frontend/design-system/`) rather than picking colors ad hoc, and the
  `gsap-react` skill for the correct `useGSAP`/scope/cleanup pattern before
  writing any animation code. A second subagent pass reviewed the built UI
  against that design system's own pre-delivery checklist (contrast, focus
  states, `cursor-pointer`, reduced-motion, responsive layout) — see the
  findings and fixes in the commit history for anything flagged there.
- **Post-submission hardening.** A follow-up pass (same assistant, later
  session) audited the shipped app against a real-product checklist and
  closed several gaps test-first: pagination for the event list/search
  endpoints, password reset, email verification, Stripe Checkout (replacing
  the earlier mock payment form), a GitHub Actions CI workflow, and an
  Apple HIG-informed pass on the auth pages (inline field validation,
  loading states, contrast, consistent brand iconography).
- **This README, the test report, and the AI-usage reflection itself**
  were drafted by the assistant and reviewed/edited by me before
  committing, same as the code.

**Reflection:** The most valuable use of AI here wasn't code generation — it
was having a second pass, with fresh eyes and an explicit adversarial
mandate, re-read code the same assistant had just written. The concurrency
bug in particular is the kind of thing that's genuinely easy to miss while
writing the happy-path implementation and its tests at the same time,
because the tests you write right after writing the code tend to probe the
cases you were already thinking about. A dedicated "go find what's wrong
with this" pass, run after the fact, caught something a same-pass review
wouldn't have. The TDD discipline also changed the shape of the work more
than I expected going in: writing the Supertest case first, for each
endpoint, before any implementation existed, forced the business rules
(unique event codes, the "no past events" rule, cancellation ownership) to
be made explicit and testable up front rather than discovered while coding.

## Known limitations

- `PUT /api/events/:id` lets an admin set `seatsAvailable` below the number
  of tickets already booked against that event. The kata doesn't specify
  behavior here (what should happen to existing bookings that now exceed
  capacity?), so it's left as the admin's responsibility rather than guessed
  at.
- No rate limiting, request logging, or production hardening (HTTPS,
  helmet, etc.) — out of scope for a local-first kata submission.
- Stripe Checkout runs in test mode against whatever `STRIPE_SECRET_KEY`
  you configure; there's no live-mode-specific handling because this is a
  demo, not a real storefront.
