# EventSphere 2.0

Cinematic gold-on-black event platform with **three portals** — Attendee, Organizer and Admin — on one Express + MongoDB backend.

```
eventsphere/
├── backend/    Express + Mongoose API (auth, events, checkout, payments, notifications, analytics)
└── frontend/   React 19 + Vite + Tailwind 4 + three.js (landing, auth, portals, dashboards)
```

## Quick start (demo, no database needed)

```bash
# 1) API with an in-memory MongoDB and demo data
cd backend
npm install
npm run dev:demo            # http://localhost:5000

# 2) Frontend (new terminal)
cd frontend
npm install
npm run dev                 # http://localhost:5173  (proxies /api → :5000)
```

Demo logins (also one click on the sign-in page via **Fill demo login**):

| Portal    | Email                       | Password        |
|-----------|-----------------------------|-----------------|
| Admin     | admin@eventsphere.app       | Admin@123456    |
| Organizer | organizer@eventsphere.app   | Organizer@123   |
| Attendee  | attendee@eventsphere.app    | Attendee@123    |

Test cards (built-in simulated gateway): `4242 4242 4242 4242` approves · `4000 0000 0000 0002` declines · any future expiry, any CVC.

## Running against MongoDB Atlas

```bash
cd backend
cp .env.example .env        # paste MONGODB_URI, JWT_SECRET, ADMIN_SECRET …
npm run seed:admin          # creates/promotes the admin account
npm run seed:demo           # OPTIONAL — wipes and fills the DB with demo data
npm run dev
```

v1 accounts keep working: the old `user` role is upgraded to `organizer` on first sign-in.

## What each portal does

**Attendee (`/me`)** — overview with next-event countdown, wallet tickets with QR codes, add-to-calendar (.ics), refund requests, saved events, payment history, notification inbox, profile & notification preferences, one-click "Become an organizer".

**Organizer (`/organizer`)** — Backstage-style studio: revenue/ticket KPIs with deltas and sparklines, sales chart, 3D sell-through orb, ticket-mix donut, top events, recent orders. Event editor (basics, date & place, multi-tier tickets, speakers & agenda, live preview). Per-event workspace: analytics, attendee list with door check-in (QR scanner or code), CSV export, orders with refunds, announcements to attendees (in-app + email), cancel/complete/duplicate. Payments ledger and payout requests.

**Admin (`/admin`)** — platform GMV, fee revenue, sign-ups and ticket trends, members by role, category and payment-method mix, top organizers, latest transactions. Event moderation (approve/reject with note, feature, unpublish, delete), user management (role change, suspend, delete), all payments with refunds, payout approvals, broadcasts to everyone / attendees / organizers, and platform settings (fee %, fixed fee, currency, pass fees to buyer, payment methods, approval-before-publish, organizer sign-up switch).

**Notifications** are created automatically for registrations, sales, refunds, schedule changes, cancellations, moderation decisions, payouts and 24-hour reminders, and are emailed too when SMTP is configured.

## Payments

* Default: **simulated gateway** — real checkout UX, no money moves (ideal for demos/staging).
* Set `STRIPE_SECRET_KEY` to send card payments through **Stripe Checkout**; buyers return to `/checkout/return` and the order is verified server-side. The Stripe path is written against Stripe's REST API but has not been exercised against a live Stripe account — test it with Stripe test keys before going live.
* Other gateways (Moyasar, Tap, HyperPay, Razorpay…) plug in at `backend/src/services/payments.js`.
* Platform fee = `platformFeePercent`% + `platformFeeFixed` per paid order, deducted from the organizer (or added for the buyer when "pass fees to buyer" is on).

## API overview

| Area | Routes |
|------|--------|
| Auth | `POST /api/auth/register · login` (`portal` aware) · `GET /me` · `PUT /profile · /password` · `POST /upgrade` |
| Public | `GET /api/events` · `/events/meta` · `/events/:id` · `POST /events/:id/view` |
| Checkout | `POST /api/checkout` · `/checkout/:paymentId/pay` · `/checkout/:paymentId/verify` |
| Attendee | `GET /api/me/overview · tickets · payments · bookmarks` · `POST /me/bookmarks/:id` · `/me/tickets/:id/cancel` |
| Notifications | `GET /api/notifications` · `PATCH /:id/read` · `POST /read-all` · `DELETE /:id` |
| Organizer | `GET /api/organizer/overview` · CRUD `/events` · `/events/:id/{status,duplicate,analytics,attendees,checkin,orders,announce}` · `/orders/:id/refund` · `/payments` · `/payouts` |
| Admin | `GET /api/admin/overview` · `/events` · `/users` · `/payments` · `/payouts` · `POST /broadcast` · `GET/PUT /settings` |

## Production notes

* `frontend`: `npm run build` → `dist/`. Set `VITE_API_URL` if the API lives on another host, and `VITE_SHOW_DEMO_LOGINS=false`.
* `backend`: set `CLIENT_ORIGIN` (comma-separated) and `APP_URL`; or set `SERVE_CLIENT=../frontend/dist` to serve the SPA from the API server.
* Auth routes are rate-limited; Helmet is enabled; passwords must be 8+ chars with letters and numbers.

## What changed from v1

* Landing page is now public (no login wall); the intro plays once per session.
* Routes and code-splitting (react-router) — landing, auth and each portal load on demand.
* Leftover indigo/zinc styling in cards and modals moved onto the gold theme; unused three.js scenes and **~70 MB of unused video frames** were removed from `src/assets`.
* Mock events are only a fallback when the API is offline; RSVP is now real ticketing.
