# Frontend — Event Ticket Booking System

React + TypeScript SPA built with Vite, Tailwind CSS v4, and GSAP. See the
[root README](../README.md) for the full project explanation, setup
instructions for both apps together, and the API contract this talks to.

## Quick start

```bash
npm install
cp .env.example .env   # points at http://localhost:4000/api by default
npm run dev
npm test                # Vitest + React Testing Library
npm run build           # production build (tsc -b && vite build)
```

## Structure

```
src/
  context/AuthContext.tsx   Login/register/logout, persists session to localStorage
  components/               ProtectedRoute/AdminRoute guards, EventCard, BookingModal, EventFormModal, Navbar
  pages/                    LoginPage, RegisterPage, EventsPage, MyBookingsPage, AdminEventsPage
  lib/api.ts                Axios instance + auth header injection + error-message helper
  types/                    Shared TS types mirroring the backend's API shapes
design-system/               Persisted design system (palette, typography, motion) from the ui-ux-pro-max skill
```
