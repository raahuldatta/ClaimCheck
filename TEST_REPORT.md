# Test Report

Generated 2026-12-11, against the final commit of this submission. Reproduce with
`npm test` (backend) and `npm test` (frontend) from each package directory.

## Backend — `backend/` (Jest + Supertest, SQLite test database)

```
> jest --runInBand

Test Suites: 13 passed, 13 total
Tests:       66 passed, 66 total
Snapshots:   0 total
Time:        2.4 s
```

### Coverage (`npm run test:coverage`)

| File | % Stmts | % Branch | % Funcs | % Lines |
|---|---|---|---|---|
| All files | 96.16 | 88.42 | 100 | 97.11 |
| src/app.ts | 100 | 100 | 100 | 100 |
| src/controllers/* | 100 | 100 | 100 | 100 |
| src/lib/prisma.ts | 100 | 100 | 100 | 100 |
| src/middleware/authenticate.ts | 100 | 100 | 100 | 100 |
| src/middleware/errorHandler.ts | 71.4 | 50 | 100 | 71.4 |
| src/middleware/requireAdmin.ts | 100 | 100 | 100 | 100 |
| src/routes/* | 100 | 100 | 100 | 100 |
| src/services/authService.ts | 100 | 100 | 100 | 100 |
| src/services/bookingService.ts | 97.1 | 93.8 | 100 | 97.1 |
| src/services/eventService.ts | 92.5 | 88.4 | 100 | 95.2 |
| src/utils/errors.ts | 100 | 33.3 | 100 | 100 |
| src/utils/jwt.ts | 88.9 | 50 | 100 | 88.9 |
| src/utils/validation.ts | 100 | 100 | 100 | 100 |

The uncovered branches are almost entirely the generic `catch` fallback in
`errorHandler.ts` (an unexpected, non-`AppError` exception — deliberately not
unit-tested since forcing one means injecting a fake internal failure) and a
couple of defensive `jwt.ts`/`errors.ts` branches that don't have a reachable
test case given the inputs the API actually accepts.

### What's covered

- **Auth**: register (validation, duplicate email, optional ADMIN role),
  login (success, wrong password, unknown email, missing fields).
- **Middleware**: `authenticate` (valid/missing/malformed token) and
  `requireAdmin` (admin/user/missing-user) as isolated unit tests.
- **Events**: create (admin-only, validation, duplicate event code), list
  (upcoming-only, ordering), search (name/venue/category/price range/date
  range, combined filters, and — after the audit fix — clean 400s instead of
  crashes on unparseable input), update (partial updates, 404, event-code
  conflict), delete (admin-only, 404, and the FK-conflict-with-bookings case),
  add-seats (validation, 404).
- **Bookings**: create (seat decrement, totalPrice calculation, past-event
  rejection, over-booking rejection, a concurrency regression test asserting
  exactly one of two simultaneous bookings for the last seat succeeds),
  list-mine (scoped to the caller), cancel (ownership check, double-cancel
  conflict, post-event-start rejection, seat restoration).

## Frontend — `frontend/` (Vitest + React Testing Library)

```
> vitest run

Test Files  4 passed (4)
     Tests  14 passed (14)
```

Covers the interactive logic worth testing on the frontend: `EventCard`'s
disabled/label states for sold-out and already-started events,
`BookingModal`'s ticket-quantity clamping and backend-error display,
`ProtectedRoute`/`AdminRoute`'s redirect behavior for logged-out/non-admin
users, and `LoginPage`'s submit and error paths. Per the kata's own emphasis
("especially for the backend logic"), the frontend suite is intentionally
narrower than the backend's — the backend owns the business rules, so that's
where the TDD rigor (and the red/green commit history) is concentrated.

## Manual verification

Both suites above run in an isolated test database/environment and don't
prove the two servers work together. That was additionally verified with a
live end-to-end curl script against the running `backend` dev server
(register admin → create event → register user → list events → book 2
tickets → view "my bookings") — see the commit history for the exact
sequence. Interactive UI testing in an actual browser window (via the
Claude-in-Chrome extension) was later performed as well: register →
login → browse/search filters → open booking modal → confirm booking →
view "My Bookings" → admin create-event flow, confirming all of the above
also works end-to-end through the real UI, not just via curl. Screenshots
from that session are in `docs/screenshots/` and embedded in the README.
Cancel-booking and the full admin CRUD (edit/delete) weren't separately
screenshotted — worth a manual click-through before considering this
submission fully final.
