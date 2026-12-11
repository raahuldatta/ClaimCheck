# ClaimCheck — Event Ticket Booking System

**ClaimCheck** is a full-stack event ticket booking system built as a TDD
kata: register/login, browse and search events, book and cancel tickets, and
(as an admin) manage events and seat inventory. The name comes from the stub
you're handed to redeem something held for you — a coat check, a claim
check — which is exactly what a booking confirmation is.

- **Backend**: Node.js + TypeScript + Express 5, Prisma ORM over SQLite,
  JWT authentication, built test-first with Jest + Supertest.
- **Frontend**: React + TypeScript (Vite), Tailwind CSS v4, React Router.
  Motion is split by what each library does best: GSAP (`useGSAP`) for the
  card stagger and modal enter/exit animations, framer-motion for React
  Router page transitions and the Navbar's sliding active-tab indicator
  (a shared-layout animation GSAP doesn't do as naturally).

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
| POST | `/auth/register` | Register (`{ email, password, role? }`), returns `{ user, token }` |
| POST | `/auth/login` | Login, returns `{ user, token }` |
| GET | `/events` | List upcoming events |
| GET | `/events/search` | Filter by `name`, `venue`, `category`, `dateFrom`/`dateTo`, `minPrice`/`maxPrice` |
| POST | `/events` **(admin)** | Create an event |
| PUT | `/events/:id` **(admin)** | Partially update an event |
| DELETE | `/events/:id` **(admin)** | Delete an event (409 if it has existing bookings) |
| POST | `/events/:id/add-seats` **(admin)** | `{ seats }` — increase capacity |
| POST | `/events/:id/book` | `{ tickets }` — book tickets |
| GET | `/bookings/me` | List the caller's bookings |
| POST | `/bookings/:id/cancel` | Cancel a booking you own, before the event starts |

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

## Screenshots

| | |
|---|---|
| **Login** | **Register** |
| ![Login](docs/screenshots/login.jpg) | ![Register](docs/screenshots/register.jpg) |
| **Events dashboard** | **Search filters** |
| ![Events dashboard](docs/screenshots/events-dashboard.jpg) | ![Search filters](docs/screenshots/events-search.jpg) |
| **Booking modal** | **My Bookings** |
| ![Booking modal](docs/screenshots/booking-modal.jpg) | ![My Bookings](docs/screenshots/my-bookings.jpg) |
| **Admin: manage events** | |
| ![Admin events](docs/screenshots/admin-events.jpg) | |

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
