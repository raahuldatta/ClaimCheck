<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=6,11,20&height=180&section=header&text=ClaimCheck&fontSize=52&fontColor=ffffff&animation=fadeIn&fontAlignY=38&desc=Event%20Ticket%20Booking%20System&descAlignY=58&descSize=16" width="100%"/>

<h1 align="center">🎟️ ClaimCheck</h1>
<p align="center"><i>Event Ticket Booking System</i></p>

<img src="https://img.shields.io/badge/Node.js-20%2B-8B5CF6.svg?style=for-the-badge&logo=node.js&logoColor=white&labelColor=1a1a2e"/>
<img src="https://img.shields.io/badge/TypeScript-5.7-7C3AED.svg?style=for-the-badge&logo=typescript&logoColor=white&labelColor=1a1a2e"/>
<img src="https://img.shields.io/badge/React-19-6D28D9.svg?style=for-the-badge&logo=react&logoColor=white&labelColor=1a1a2e"/>
<img src="https://img.shields.io/badge/Express-5-4C1D95.svg?style=for-the-badge&logo=express&logoColor=white&labelColor=1a1a2e"/>
<img src="https://img.shields.io/badge/SQLite-Prisma_ORM-A78BFA.svg?style=for-the-badge&logo=sqlite&logoColor=white&labelColor=1a1a2e"/>
<img src="https://img.shields.io/badge/Stripe-Checkout-8B5CF6.svg?style=for-the-badge&logo=stripe&logoColor=white&labelColor=1a1a2e"/>
<img src="https://img.shields.io/badge/Auth-JWT-7C3AED.svg?style=for-the-badge&logo=jsonwebtokens&logoColor=white&labelColor=1a1a2e"/>

<br/><br/>

<p align="center">
<b>ClaimCheck lets people register, browse and search events, pick seats with a 3D seat map, and pay through Stripe Checkout — while every seat count stays race-safe and every password-reset token stays hashed.</b>
</p>

<p align="center">
Built test-first with <b>Jest + Supertest</b> on the backend and <b>Vitest + React Testing Library</b> on the frontend, backed by SQLite/<b>Turso</b> (via <b>Prisma ORM</b>'s libSQL driver adapter), authenticated with <b>JWT</b>, deployed on <b>Vercel</b>, and wired to <b>Stripe</b>, <b>TMDB</b>, and an OpenAI-compatible LLM for natural-language search.
</p>

<p align="center">
🔗 <b><a href="https://frontend-self-alpha-11.vercel.app">Live demo</a></b> — register, browse, book a seat, and pay with Stripe's test card <code>4242 4242 4242 4242</code> (any future expiry, any CVC)
</p>

</div>

<br/>

---

## <img src="https://img.shields.io/badge/-Overview-8B5CF6?style=flat-square"/>

ClaimCheck is a full-stack event ticket booking system built as a TDD kata, then hardened in a follow-up pass into something closer to a real product. The name comes from the stub you're handed to redeem something held for you — a coat check, a claim check — which is exactly what a booking confirmation is.

It handles the full lifecycle of a ticket: browsing and filtering events, picking seats on a real 3D seat map for movies and sports (or a plain ticket count for everything else), paying through Stripe's hosted Checkout page, and managing the resulting booking — including cancellation, which restores the seats. On the admin side, organizers create and retire events and manage seat inventory, with movie events automatically enriched with real poster/cast/rating data from TMDB.

The backend's business rules — no overselling a seat, no booking a past event, no reusing a password-reset token — are enforced with Prisma transactions and atomic conditional updates, not just application-level checks, and are proven with concurrency regression tests that actually fire simultaneous requests at the same seat.

<br/>

---

## <img src="https://img.shields.io/badge/-Core%20Principle-8B5CF6?style=flat-square"/>

<div align="center">

> **The database decides who gets the seat. The app just asks.**

| ClaimCheck does | ClaimCheck never does |
|:--|:--|
| Confirms a seat only when an atomic DB update proves it was still available | Lets two concurrent requests oversell the same seat |
| Creates the booking only after Stripe confirms the payment succeeded | Charges a card without creating a booking, or vice versa |
| Hashes every password-reset and email-verification token before storing it | Stores or logs a raw reset/verification token |
| Returns 200 from "forgot password" whether or not the account exists | Reveals whether an email address is registered |
| Refunds automatically if the seats sell out while payment is processing | Leaves a customer charged with nothing to show for it |

</div>

Every booking and cancellation runs inside a Prisma `$transaction` with an atomic conditional `updateMany`, so the loser of a race gets a clean 409 instead of a silently oversold event — there's a regression test that fires two concurrent requests at the last seat and asserts exactly one wins.

<br/>

---

## <img src="https://img.shields.io/badge/-Feature%20Breakdown-8B5CF6?style=flat-square"/>

<details>
<summary><b>🔐 Authentication & Accounts</b></summary>
<br/>

- **Register / log in** with email + password (JWT issued on both), with an optional `role: "ADMIN"` field at registration — a deliberate kata-scope tradeoff, not something to ship as-is (see [Design Decisions](#-design-decisions)).
- **Password reset** — a random 32-byte token is emailed, only its SHA-256 hash is stored, it expires after 1 hour, and `forgot-password` always returns 200 whether or not the email exists (no account enumeration).
- **Email verification** — new accounts start unverified but aren't blocked from logging in; a verification email is fired on register, with a resend endpoint for logged-in users.
- **Resilient email delivery** — if SMTP isn't configured, the app automatically creates a free, throwaway **Ethereal Email** test inbox and logs a preview link to the console, so every email-dependent flow is testable with zero setup.

</details>

<details>
<summary><b>🔎 Event Browsing & Search</b></summary>
<br/>

- **Upcoming-events list** and a **search endpoint** filtering by name, venue, city, category, date range, and price range.
- **Opt-in pagination + server-side sorting** — call either endpoint with no `page` param and get the plain array back (what the admin table still uses); pass `?page=&pageSize=&sortBy=` and get `{ items, total, page, pageSize, totalPages }`, sorted before the page is sliced.
- **Geo "near me" search** — haversine-distance filtering against a lat/lng, with an optional exact-title match for finding other showings of the same movie.
- **Ask AI** — a natural-language search box that turns a free-text query into the same structured filters, via an OpenAI-compatible chat-completions call.

</details>

<details>
<summary><b>🎬 Booking & Seats</b></summary>
<br/>

- **3D seat picker** for movie and sports events — a real generated seat grid (section/row/number/tier/price), rendered and rotatable in 3D, with standard/premium tiers.
- **Plain ticket-count booking** for every other category.
- **Cancellation** before the event starts, restoring seats/tickets atomically.
- **Race-safe by construction** — every seat/ticket decrement is an atomic conditional `updateMany`, not a read-check-write, so concurrent bookings for the last seat can't both succeed.

</details>

<details>
<summary><b>💳 Payments (Stripe Checkout)</b></summary>
<br/>

- Booking a ticket redirects to **Stripe's hosted Checkout page** — the app never collects or stores card data.
- The booking is created only **after** Stripe confirms payment, via whichever arrives first: the checkout-success page's confirm call (works with zero webhook setup) or the signature-verified webhook (the production-grade path).
- **Idempotent** — both paths key off the Stripe session id, so whichever gets there second just returns the already-created booking.
- **Automatic refund** if the seats sold out while the customer was mid-payment, instead of leaving them charged with nothing to show for it.

</details>

<details>
<summary><b>🛠️ Admin</b></summary>
<br/>

- Create, update, and delete events (409 instead of a crash if the event still has bookings).
- Add seats to an existing event.
- Movie events are auto-enriched with real **TMDB** poster, backdrop, overview, cast, rating, and genre data by exact title match — left `null` gracefully if TMDB has no match or isn't configured.

</details>

<details>
<summary><b>🎨 Design System</b></summary>
<br/>

Glassmorphism throughout (`.surface` / `.surface-strong` utility classes) — a translucent, blurred, bordered material for floating chrome (nav, modals, the auth card) and content cards, generated from a dedicated design-system skill rather than picked ad hoc. Full light/dark support via CSS custom properties, with explicit fallbacks for `prefers-reduced-transparency` and browsers without `backdrop-filter`.

</details>

<br/>

---

## <img src="https://img.shields.io/badge/-System%20Architecture-8B5CF6?style=flat-square"/>

<div align="center">

**🖱️ [Open the interactive architecture diagram →](https://claude.ai/artifact/Cfi2WwKAmWYggmzs1VrEKD)**

Click any component — client, Vercel hosting, the service layer, Stripe, the data layer — for what it does and the actual mechanism behind it (the race-safe seat booking, the two ways a Stripe payment gets confirmed). Also committed in the repo at [`docs/architecture.html`](docs/architecture.html) — open it in any browser, no server needed.

</div>

<br/>

The static version below is the same map, for anyone reading this on GitHub mobile or offline:

```
                         HTTP request
                              │
                              ▼
            ┌──────────────────────────────────┐
            │   routes/*Routes.ts                 │
            │   method + path → handler,           │
            │   mounts authenticate/requireAdmin    │
            └──────────────────────────────────┘
                              │
                              ▼
            ┌──────────────────────────────────┐
            │   middleware/                        │
            │   authenticate.ts → req.user          │
            │   requireAdmin.ts  → role gate        │
            └──────────────────────────────────┘
                              │
                              ▼
            ┌──────────────────────────────────┐
            │   controllers/*Controller.ts         │
            │   thin: body/query → one service call │
            │   → shape the HTTP response           │
            └──────────────────────────────────┘
                              │
                              ▼
            ┌──────────────────────────────────┐
            │   services/*Service.ts               │
            │   ALL business logic: validation,     │
            │   Prisma transactions, race-safe       │
            │   seat counting, token hashing         │
            └──────────────────────────────────┘
                              │
              ┌───────────────┼───────────────┐
              ▼               ▼               ▼
         Prisma/SQLite     Stripe API      TMDB / LLM
        (lib/prisma.ts)  (lib/stripe.ts)  (tmdbClient,
                                            llmClient)
                              │
                              ▼
            ┌──────────────────────────────────┐
            │   middleware/errorHandler.ts         │
            │   AppError subclass → { error } +     │
            │   status code. Express 5 auto-catches │
            │   rejected promises, so routes just    │
            │   throw.                              │
            └──────────────────────────────────┘
```

<div align="center">

| Layer | Technology | Notes |
|:--|:--|:--|
| Frontend | React 19 + Vite + Tailwind CSS v4 | SPA, React Router, GSAP + framer-motion for motion |
| Backend / API | Express 5 (TypeScript) | Routes → controllers → services → Prisma, strictly layered |
| Auth | JWT (`jsonwebtoken`) + bcrypt | Stateless bearer tokens; hashed passwords and reset/verify tokens |
| Database | SQLite via Prisma's libSQL driver adapter | A local file in dev/test, a [Turso](https://turso.tech) database in production — same adapter, same code, just a different `DATABASE_URL` |
| Payments | Stripe Checkout (`stripe` SDK) | Hosted checkout + webhook, no card data touches this app |
| Movie discovery | TMDB API | Upcoming releases across original languages, searchable by title, with country-specific release dates and TMDB source links |
| Movie metadata | TMDB API | Poster/cast/rating lookup by exact title for organizer-created events |
| AI search | Any OpenAI-compatible chat-completions API | Groq, Gemini, or a local Ollama model |
| Email | Nodemailer, real SMTP or an Ethereal dev fallback | Ticket confirmations, password reset, email verification |

</div>

<br/>

---

## <img src="https://img.shields.io/badge/-Data%20Model-8B5CF6?style=flat-square"/>

<details>
<summary><b>View all models (backend/prisma/schema.prisma)</b></summary>
<br/>

```
User ──< Booking >── Event ──< Seat
```

| Model | Purpose | Key Columns |
|:--|:--|:--|
| `User` | Account + auth | `email`, `passwordHash`, `role`, `emailVerified`, `passwordResetTokenHash` + `passwordResetExpiresAt`, `emailVerificationTokenHash` |
| `Event` | The bookable thing | `eventCode`, `name`, `venue`, `city`, `category`, `dateTime`, `price`, `seatsAvailable`, `latitude`/`longitude`, a block of optional TMDB fields (`posterUrl`, `overview`, `tmdbRating`, `tmdbCastJson`, …) |
| `Booking` | Links a User to an Event | `tickets`, `totalPrice`, `paymentMethod`, `paymentReference` (the Stripe session id when paid via Checkout), `status` |
| `Seat` | Only for `movie`/`sports` events | `section`, `row`, `number`, `tier`, `price`, `status`, `bookingId` |

**Enums:** `Role` (`USER`/`ADMIN`), `BookingStatus` (`CONFIRMED`/`CANCELLED`), `SeatStatus` (`AVAILABLE`/`BOOKED`).

Only a **hash** of each password-reset/verification token is ever stored (`utils/tokens.ts`) — a database read alone can't be replayed as a valid link.

</details>

<br/>

---

## <img src="https://img.shields.io/badge/-API%20Reference-8B5CF6?style=flat-square"/>

<details>
<summary><b>View all routes (prefixed with /api; <b>(admin)</b> requires the ADMIN role)</b></summary>
<br/>

| Method | Route | Purpose |
|:--|:--|:--|
| `POST` | `/auth/register` | Register (`{ email, password, role? }`) → `{ user, token }`, sends a verification email |
| `POST` | `/auth/login` | Login → `{ user, token }` |
| `POST` | `/auth/forgot-password` | `{ email }` — always 200; emails a reset link if the account exists |
| `POST` | `/auth/reset-password` | `{ token, password }` — sets a new password |
| `POST` | `/auth/verify-email` | `{ token }` — marks the account's email verified |
| `POST` | `/auth/resend-verification` | Re-sends the verification email to the logged-in user |
| `GET` | `/events` | List upcoming events; `?page=&pageSize=&sortBy=` to paginate |
| `GET` | `/events/search` | Filter by name/venue/city/category/date range/price range; also paginates |
| `GET` | `/events/nearby` | `?lat=&lng=&radiusKm=` geo search |
| `GET` | `/events/:id/seats` | The seat map for a movie/sports event |
| `POST` | `/events` **(admin)** | Create an event |
| `PUT` | `/events/:id` **(admin)** | Partially update an event |
| `DELETE` | `/events/:id` **(admin)** | Delete an event (409 if it has bookings) |
| `POST` | `/events/:id/add-seats` **(admin)** | `{ seats }` — increase capacity |
| `POST` | `/events/:id/book` | `{ tickets }` or `{ seatIds }` — book directly, bypassing Stripe |
| `POST` | `/events/:id/checkout-session` | Starts a Stripe Checkout session, returns `{ url }` |
| `GET` | `/payments/checkout-session/:sessionId/confirm` | Finalizes a paid session into a booking (idempotent) |
| `POST` | `/payments/webhook` | Stripe webhook (`checkout.session.completed`) — signature-verified, **public** |
| `GET` | `/bookings/me` | List the caller's bookings |
| `POST` | `/bookings/:id/cancel` | Cancel a booking you own, before the event starts |
| `POST` | `/ai/ask` | Natural-language event search |

</details>

<br/>

---

## <img src="https://img.shields.io/badge/-Project%20Directory%20Structure-8B5CF6?style=flat-square"/>

<details>
<summary><b>View full directory tree</b></summary>
<br/>

```
claimcheck/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma            # User/Event/Booking/Seat models + enums
│   │   └── migrations/              # One migration per schema change
│   ├── src/
│   │   ├── app.ts                   # Express app: middleware + route mounting
│   │   ├── server.ts                # Entry point
│   │   ├── routes/                  # authRoutes, eventRoutes, bookingRoutes,
│   │   │                            # paymentRoutes, aiRoutes, publicEventRoutes
│   │   ├── controllers/             # Thin: body/query in, service call, response out
│   │   ├── services/                # All business logic
│   │   │   ├── authService.ts       # Register/login/reset/verify
│   │   │   ├── eventService.ts      # CRUD, search, pagination, geo, TMDB
│   │   │   ├── bookingService.ts    # Race-safe booking/cancellation
│   │   │   ├── paymentService.ts    # Stripe Checkout session + confirm + webhook
│   │   │   └── aiService.ts         # Natural language → search filters
│   │   ├── middleware/              # authenticate, requireAdmin, errorHandler
│   │   ├── lib/                     # prisma, stripe, mailer, ticketMail,
│   │   │                            # accountMail, tmdbClient, llmClient,
│   │   │                            # seatLayout, geo
│   │   ├── utils/                   # errors (AppError hierarchy), validation,
│   │   │                            # pagination, tokens, jwt
│   │   └── types/                   # Express Request.user augmentation
│   └── tests/
│       ├── integration/             # Supertest suites, one per endpoint group
│       └── helpers/                 # resetDb, testAuth, fakeStripe
│
├── frontend/
│   └── src/
│       ├── pages/                   # One component per route
│       ├── components/              # Navbar, EventCard, BookingModal,
│       │                            # Seat3DPicker, EventFormModal, guards
│       ├── context/                 # AuthContext
│       ├── lib/                     # api.ts, eventHelpers, theme, geolocation
│       └── types/                   # Shared TS types mirroring the API
│
├── prompts/                         # Raw AI chat history for this assessment
├── .github/workflows/ci.yml         # CI: type-check, test, build both packages
├── docs/screenshots/                # README screenshots
└── TEST_REPORT.md                   # Test results and coverage for both suites
```

</details>

<br/>

---

## <img src="https://img.shields.io/badge/-Tech%20Stack-8B5CF6?style=flat-square"/>

<div align="center">

| Category | Technology |
|:--|:--|
| Frontend framework | React 19, Vite |
| Styling | Tailwind CSS v4 |
| Motion | GSAP (`useGSAP`) for card/modal animation, framer-motion for route transitions |
| 3D | Three.js-based 3D seat picker |
| Icons | lucide-react |
| Backend framework | Express 5 (TypeScript) |
| Database | SQLite (dev/test) or Turso (production), Prisma ORM + `@prisma/adapter-libsql` |
| Hosting | Vercel (both the frontend SPA and the backend as serverless functions) |
| Auth | `jsonwebtoken`, `bcryptjs` |
| Payments | `stripe` (Checkout Sessions + webhooks) |
| Email | `nodemailer`, with an Ethereal dev-inbox fallback |
| AI | Any OpenAI-compatible chat-completions API (Groq / Gemini / Ollama) |
| Movie metadata | TMDB API |
| Testing | Jest + Supertest (backend), Vitest + React Testing Library (frontend) |
| CI | GitHub Actions |

</div>

<br/>

---

## <img src="https://img.shields.io/badge/-Quickstart%20Guide-8B5CF6?style=flat-square"/>

**1. Prerequisites** — Node.js 20+ (built and tested on Node 24) and npm.

**2. Installation**

```bash
git clone https://github.com/raahuldatta/ClaimCheck.git
cd ClaimCheck
```

**3. Backend**

```bash
cd backend
npm install
cp .env.example .env        # defaults are fine for local dev
npm run migrate             # creates backend/prisma/dev.db and applies migrations
npm run dev                 # starts the API on http://localhost:4000
```

```bash
npm test                    # npm run test:coverage for a coverage report
```

**4. Frontend** (in a second terminal)

```bash
cd frontend
npm install
cp .env.example .env        # points at http://localhost:4000/api by default
npm run dev                 # starts the SPA, usually on http://localhost:5173
```

```bash
npm test                    # Vitest + React Testing Library
```

Open the printed URL, register an account (you can register directly as an "Event organizer" to get admin access — see [Design Decisions](#-design-decisions)), and go.

**5. Environment Variables**

<details>
<summary><b>View all backend environment variables</b></summary>
<br/>

| Variable | Required | Purpose |
|:--|:--:|:--|
| `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `PORT` | Yes | Core app config (defaults in `.env.example` work out of the box) |
| `FRONTEND_URL` | Yes | Base URL used to build email links and Stripe's redirect back into the app |
| `STRIPE_SECRET_KEY` | For checkout | A [Stripe test-mode key](https://dashboard.stripe.com/test/apikeys) — checkout returns a clear 503 until this is set |
| `STRIPE_WEBHOOK_SECRET` | Optional | Only needed to run the webhook locally via the Stripe CLI |
| `TURSO_AUTH_TOKEN` | Production only | Pair with a `DATABASE_URL` pointed at a `libsql://...` Turso database instead of a local file — see [Deployment](#-deployment) |
| `AI_API_KEY` / `AI_BASE_URL` / `AI_MODEL` | Optional | Extracts structured filters for Ask AI; defaults to Groq's free tier |
| `TAVILY_API_KEY` | Optional | Enables live, source-linked web results and advanced conference/venue research in Ask AI |
| `TMDB_API_KEY` | Optional for the rest of the app; required for `/movies` | Powers the upcoming-movie catalog, regional release dates, and movie metadata |
| `SMTP_HOST` / `SMTP_USER` / `SMTP_PASS` / `SMTP_PORT` / `SMTP_SECURE` / `MAIL_FROM` | Optional | Real email delivery — see the Ethereal fallback below if skipped |

Every optional integration degrades gracefully if left unset — nothing crashes, the feature just does less (or, for Stripe, returns a clear error instead of silently failing).

</details>

**6. Scripts**

| Command (run inside `backend/` or `frontend/`) | Purpose |
|:--|:--|
| `npm run dev` | Starts the dev server (ts-node-dev for the API, Vite for the SPA) |
| `npm test` | Runs the test suite |
| `npm run test:coverage` | Backend only — runs tests with a coverage report |
| `npm run build` | Compiles/bundles for production |
| `npm run migrate` | Backend only — applies Prisma migrations |

<br/>

---

## <img src="https://img.shields.io/badge/-Integrations%20Setup-8B5CF6?style=flat-square"/>

| Integration | What it's used for | How to configure |
|:--|:--|:--|
| **Stripe** | Hosted Checkout for ticket payments | Locally: get a [test-mode secret key](https://dashboard.stripe.com/test/apikeys) and set `STRIPE_SECRET_KEY`; optionally run `stripe listen --forward-to localhost:4000/api/payments/webhook` and set `STRIPE_WEBHOOK_SECRET` for the webhook path. On Vercel: `vercel integration add stripe` provisions a sandbox key and sets `STRIPE_SECRET_KEY` automatically — no dashboard visit needed (this is how the live demo is wired up) |
| **TMDB** | Upcoming movies across original languages, search by title, release dates by country/region, and movie metadata | Get an API key at [themoviedb.org](https://www.themoviedb.org/settings/api) and set `TMDB_API_KEY` in the backend environment. `/movies` uses the TMDB discover/search and regional release-date APIs; cinema addresses and showtimes are not provided. |
| **Ask AI** | Natural-language local event search plus external event listings, conference deadlines, and venue research | Set `AI_API_KEY`/`AI_BASE_URL`/`AI_MODEL` for structured local filters and `TAVILY_API_KEY` for source-linked web search. Without Tavily, the local ClaimCheck catalog remains available and the page explains that web research is not configured. |
| **Email (SMTP)** | Real delivery of ticket/reset/verification emails | Set `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS`; if left unset, the app automatically falls back to a free Ethereal test inbox and logs a preview link instead |
| **Turso** | Production database (Vercel's serverless functions can't hold a local SQLite file) | Locally: `turso db create claimcheck`, then `turso db show claimcheck --url` and `turso db tokens create claimcheck` for `DATABASE_URL`/`TURSO_AUTH_TOKEN`. On Vercel: `vercel integration add turso` + `vercel storage connect <db-name>` provisions it and sets `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN` automatically (schema still needs `backend/scripts/applyMigrationsToTurso.ts` — see below) |

<br/>

---

## <img src="https://img.shields.io/badge/-Deployment-8B5CF6?style=flat-square"/>

Both halves deploy to **Vercel**, but users only need the frontend URL. The frontend is a static Vite build; its `/api/*` requests are proxied by `frontend/vercel.json` to the separately deployed backend's Node serverless function (`backend/api/index.ts` wraps the same Express app used locally). The browser therefore uses one origin for both the UI and API; the backend remains a separate upstream deployment. The only thing that changes between local dev and production is where Prisma's libSQL driver adapter points: a local SQLite file in dev/test, a [Turso](https://turso.tech) database in production — same code path either way (`src/lib/prisma.ts`).

**Currently deployed at:**

| | |
|:--|:--|
| Public app (frontend + proxied API) | https://frontend-self-alpha-11.vercel.app |
| Backend upstream (used by the Vercel rewrite) | https://backend-ten-mocha-99.vercel.app |
| Database | Turso (provisioned via Vercel's Storage Marketplace) |
| Payments | Stripe, test mode (provisioned via Vercel's Marketplace) |

**1. Create the Turso database.** Easiest via Vercel's own Storage Marketplace, which also sets the env vars for you:

```bash
cd backend
vercel link                                   # first time only
vercel integration add turso                  # provisions a free-tier database
vercel storage connect <db-name> --yes        # connects it, sets TURSO_DATABASE_URL + TURSO_AUTH_TOKEN
```

(Or create one directly with the Turso CLI — `turso db create claimcheck`, `turso db show claimcheck --url`, `turso db tokens create claimcheck` — and set `DATABASE_URL`/`TURSO_AUTH_TOKEN` on Vercel yourself instead.)

**Apply the schema to it once.** `npx prisma migrate deploy` doesn't work here — Prisma's CLI rejects any datasource URL that isn't a local `file:` path for a `sqlite`-provider schema (error `P1012`), even though the libSQL driver adapter handles a remote Turso URL fine at runtime. Use the included script instead, which applies each `prisma/migrations/*/migration.sql` directly via `@libsql/client`:

```bash
vercel env pull .env.turso --environment production --yes
set -a && source .env.turso && set +a
npx tsx scripts/applyMigrationsToTurso.ts
rm .env.turso
```

**2. Set the remaining env vars and deploy the backend project.** In Vercel, set its Root Directory to `backend`:

```bash
vercel env add JWT_SECRET production
vercel env add FRONTEND_URL production         # https://frontend-self-alpha-11.vercel.app
vercel env add TAVILY_API_KEY production       # enables Ask AI web research
vercel integration add stripe                  # provisions a sandbox key, sets STRIPE_SECRET_KEY
vercel --prod
```

**3. Deploy the frontend project.** In Vercel, set its Root Directory to `frontend`, Build Command to `npm run build`, and Output Directory to `dist`. Its rewrite sends `/api/*` requests to the backend upstream above; update `frontend/vercel.json` if that backend URL changes. No production `VITE_API_URL` is needed:

```bash
cd frontend
vercel link       # first time only
vercel --prod
```

Local dev is unaffected by any of this — `DATABASE_URL="file:./dev.db"` with no `TURSO_AUTH_TOKEN` keeps using a local SQLite file, exactly as before.

<br/>

---

## <img src="https://img.shields.io/badge/-Design%20Decisions-8B5CF6?style=flat-square"/>

- **Self-service admin registration.** `POST /api/auth/register` accepts an optional `role: "ADMIN"` field with no approval step. Adding a real admin-provisioning flow (invite codes, a bootstrap env secret, manual promotion) would be scope beyond this kata. Called out here, in the registration tests, and in the frontend's own copy, because it's a real security tradeoff in a production system — anyone can mint an admin token for themselves. **Don't ship this as-is.**
- **Business rules enforced in the database, not just in application code**: unique event codes, whole-number ticket counts ≥ 1 that can't exceed `seatsAvailable`, no booking/cancelling of events that have already started, one cancellation per booking, seat counts restored on cancellation — all via Prisma transactions with atomic conditional `updateMany` calls so concurrent requests for the last seat can't both succeed.
- **Error shape**: every failure responds `{ "error": "<message>" }` with an appropriate status code (400/401/403/404/409), via one central Express error-handling middleware — route code just throws.
- **Payments never touch card data.** Stripe's hosted Checkout page collects it; ClaimCheck only ever sees a session id and a payment status.
- **Password reset & email verification don't require SMTP to work end to end** — the Ethereal fallback means the whole flow is testable locally with zero email-provider setup.

<br/>

---

## <img src="https://img.shields.io/badge/-Testing-8B5CF6?style=flat-square"/>

155 backend tests (Jest + Supertest) and 37 frontend tests (Vitest + React Testing Library), all passing — full numbers and coverage in [`TEST_REPORT.md`](TEST_REPORT.md). Highlights:

- A concurrency regression test that fires two simultaneous booking requests at the last seat and asserts exactly one succeeds.
- The full Stripe Checkout flow (session creation → pay → confirm → idempotent replay → auto-refund on sold-out-mid-payment) tested against a hand-rolled fake Stripe client (`tests/helpers/fakeStripe.ts`) — no real Stripe account needed.
- Password-reset and email-verification token expiry, reuse, and no-enumeration behavior.

<br/>

---

## <img src="https://img.shields.io/badge/-Screenshots-8B5CF6?style=flat-square"/>

<div align="center">

| | |
|:--|:--|
| **Login** | **Register** |
| ![Login](docs/screenshots/login-v2.jpg) | ![Register](docs/screenshots/register-v2.jpg) |
| **Events dashboard** | **Search filters** |
| ![Events dashboard](docs/screenshots/events-dashboard-v2.jpg) | ![Search filters](docs/screenshots/events-search-v2.jpg) |
| **Booking (3D seat picker)** | **My Bookings** |
| ![Booking modal](docs/screenshots/booking-modal-v2.jpg) | ![My Bookings](docs/screenshots/my-bookings-v2.jpg) |
| **Admin: manage events** | |
| ![Admin events](docs/screenshots/admin-events-v2.jpg) | |

</div>

<br/>

---

## <img src="https://img.shields.io/badge/-My%20AI%20Usage-8B5CF6?style=flat-square"/>

**Tool used**: Claude (Claude Code CLI), model Sonnet 5, for effectively the entire build — this was built in direct collaboration with the assistant rather than written solo and then AI-reviewed.

<details>
<summary><b>How it was used</b></summary>
<br/>

- **Project setup & tool choice.** Asked for help resolving a real dependency conflict (Prisma 7 requires driver adapters and `prisma.config.ts`, incompatible with the simpler `datasource url` approach; `typescript@7` isn't yet supported by `ts-jest`) — the AI diagnosed both from the actual npm error output and pinned `prisma@6` / `typescript@5.7` rather than guessing.
- **TDD cycle.** Every backend endpoint was built red → green: a Supertest integration test written and run first (confirmed failing), committed as `test: red - ...`, then implemented and re-run until green, committed as `feat: green - ...` — visible directly in the commit history, not just asserted here.
- **Self-review / bug finding.** After the backend's REST surface was complete, a subagent was spawned specifically to re-read the whole backend as an adversarial reviewer looking for business-rule gaps, unhandled error paths, and race conditions. It found three real, fixable issues:
  1. `GET /events/search` crashed with a 500 on a non-numeric `minPrice`/`maxPrice` or an unparseable date, instead of a clean 400.
  2. `DELETE /events/:id` crashed with a 500 (uncaught SQLite FK error) instead of a 409 when the event still had bookings.
  3. A genuine TOCTOU race in `createBooking`/`cancelBooking`/`addSeats` — seat counts were read, checked, then written back with the in-memory value, so two concurrent requests for the last seat could both succeed. Reproduced with a real `Promise.all` concurrency test, then fixed with atomic `updateMany`/`increment` operations inside Prisma transactions.
  All three were fixed with their own red → green commits.
- **Design & frontend.** Used Claude Code's `ui-ux-pro-max` skill to generate a palette/typography/motion design system rather than picking colors ad hoc (persisted under `frontend/design-system/`), and the `gsap-react`/`gsap-scrolltrigger` skills for the correct `useGSAP`/scope/cleanup pattern and scroll-driven animation before writing any animation code.
- **Quality passes.** Ran the `ponytail-review` skill (simplicity/over-engineering review) and the `unslop` skill (de-genericizing a UI that was starting to look like default AI output) against the frontend; fixes from both are visible in the commit history. Used `run` to actually launch the app and click through flows after changes, rather than trusting type-checks and unit tests alone.
- **Post-submission hardening.** A follow-up pass audited the shipped app against a real-product checklist and closed several gaps test-first: pagination for event list/search, password reset, email verification, Stripe Checkout (replacing an earlier mock payment form), a GitHub Actions CI workflow, and a pass on the login/register pages driven by Claude Code's `apple-design` skill (Apple HIG review → inline validation, loading states, contrast, consistent brand iconography).
- **Live deployment.** Migrated Prisma to libSQL (`@prisma/adapter-libsql`) so the same code runs against a local SQLite file or a remote Turso database, deployed both halves to Vercel, and provisioned both Turso and a Stripe sandbox key through Vercel's own Marketplace integrations rather than hand-copying API keys between dashboards. Verified it wasn't just "deployed" but actually working — register/login round-tripped against the live database, a real Stripe test-mode Checkout session was created end-to-end, and the Ask AI filters were confirmed against the live LLM call — before calling it done.
- **This README, the test report, and this reflection itself** were drafted by the assistant and reviewed/edited before committing, same as the code.

</details>

<details>
<summary><b>Claude Code skills used</b></summary>
<br/>

| Skill | Used for |
|:--|:--|
| `ui-ux-pro-max` | Generating the palette/typography/motion design system, and guidance for the glassmorphism (`.surface`/`.surface-strong`) material used throughout |
| `apple-design` | Apple HIG-grounded review of the login/register pages — inline validation, loading states, contrast, brand-icon consistency |
| `gsap-react` | Correct `useGSAP` hook usage, scope, and cleanup before writing any GSAP animation |
| `gsap-scrolltrigger` | Scroll-driven animation patterns |
| `ponytail-review` | Simplicity / over-engineering review of frontend code |
| `unslop` | De-genericizing UI that was drifting toward default "AI-generated" look |
| `run` | Launching the app to verify changes against the real running UI, not just tests |

</details>

**Reflection:** The most valuable use of AI here wasn't code generation — it was having a second pass, with fresh eyes and an explicit adversarial mandate, re-read code the same assistant had just written. The concurrency bug in particular is the kind of thing that's genuinely easy to miss while writing the happy-path implementation and its tests at the same time, because the tests you write right after writing the code tend to probe the cases you were already thinking about. A dedicated "go find what's wrong with this" pass, run after the fact, caught something a same-pass review wouldn't have. The TDD discipline also changed the shape of the work more than expected going in: writing the Supertest case first, for each endpoint, before any implementation existed, forced the business rules to be made explicit and testable up front rather than discovered while coding.

<br/>

---

## <img src="https://img.shields.io/badge/-Known%20Limitations%20%2F%20Roadmap-8B5CF6?style=flat-square"/>

- **`PUT /api/events/:id`** lets an admin set `seatsAvailable` below the number of tickets already booked against that event — the kata doesn't specify what should happen to existing bookings that now exceed capacity, so it's left as the admin's responsibility rather than guessed at.
- **No rate limiting, request logging, or production hardening** (HTTPS, helmet, etc.) — out of scope for a local-first kata submission.
- **Stripe runs in test mode only**, by design — the live demo's `STRIPE_SECRET_KEY` is a Stripe sandbox key, and there's no live-mode-specific handling because this is a demo, not a real storefront. The webhook path (`/payments/webhook`) also isn't configured on the live deployment (no `STRIPE_WEBHOOK_SECRET`) — the checkout-success page's confirm call is the one that finalizes a booking there, which is the path every real checkout actually takes.
- **New auth pages lack dedicated component tests** — ForgotPassword/ResetPassword/VerifyEmail/CheckoutSuccess/CheckoutCancel were verified manually in-browser rather than with Vitest, unlike the rest of the frontend.

<br/>

---

## <img src="https://img.shields.io/badge/-License-8B5CF6?style=flat-square"/>

No license file is currently included in this repository. Add a `LICENSE` file (e.g. MIT) if you intend for this project to be reused by others.

<br/>

<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=20,11,6&height=120&section=footer" width="100%"/>

</div>
