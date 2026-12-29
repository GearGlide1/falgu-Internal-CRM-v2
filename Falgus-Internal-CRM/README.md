# Falgu's Compost — Web App

A mobile-first React 19 + Vite + TypeScript PWA for Falgu's Compost (Swadesh Agro Solution Private Limited), built at 390 px for field use on Android/iPhone and at 1024 px+ with a labelled 88 px sidebar rail, two-column home, reading columns, and dialogs for desktop.

## Run it

```bash
npm install

# The mock app is configured by .env for this tunnel:
# https://5688s3vf-8080.inc1.devtunnels.ms
npm run mock
npm run dev

# To point at the real Express API instead:
# In development Vite proxies /api to http://localhost:8080.
# For a different API host:
VITE_API_URL=http://localhost:8080 npm run dev   # http://localhost:5173

# Or run the local dev mock API (covers login, bootstrap, gate, writes, users, settings, reports):
npm run mock                                      # http://localhost:8080

# Typecheck, build, and preview
npm run typecheck
npm run build
npm run preview
```

Dev mock logins (`mock/server.mjs` only — never imported by `src/`):
- Sales: `9876543210` / `9876543210@falgus`
- Operations: `9123456780` / `9123456780@falgus`
- Admin: `8527290989` / `8527290989@falgus.com`

These passwords exist only in the local mock (`mock/server.mjs`). On the real server the rule is the
same: a login the admin creates, or resets, gets `<mobile>@falgus` (or `STAFF_PASSWORD` when that is
set). There is no forced password change.

## Install on iPhone (PWA)

1. Run `npm run build` and host `dist/` with SPA fallback (`/*` → `/index.html`). Set `VITE_API_URL` at build time to the API origin.
2. Open the site in Safari → Share → **Add to Home Screen**.
3. The service worker (`public/sw.js`) caches the app shell only; `/api/` requests always go to the network.

## Screens built

- **Login** (`/login`) — single screen accepting 10-digit mobile number or email; role comes from the login.
- **Home** (`/`) — Sales balance & recent orders; Operations approval queue & today's pickups; Admin business dashboard with Recharts and accessible tables.
- **Orders** (`/orders`) — search, status tabs, filter sheet (status, payment, pickup date), edited marker.
- **New order** (`/orders/new`) — Sales 3-step flow: Farmer → Weight stepper, `DateField`, note, live estimate → Review & send (double-tap protected).
- **Order detail** (`/orders/:id`) — role-bounded actions, Approve (date chips from `today`), Reject (quick reasons), Edit order, Assign/Update vehicle, Record payment (final, 2-decimal safe, overpayment visible), Confirm pickup (credit reason required when balance due + single checkmark animation), Cancel (reason required), Gate pass QR (`<origin>/gate/<token>`), Invoice open/resend email, History timeline.
- **WhatsApp preview** (`/orders/:id/whatsapp`) — fully editable Hindi + English message, 30-day signed invoice link when picked up, direct `wa.me` launch, Copy message fallback.
- **Farmers** (`/farmers`), **Add farmer** (`/farmers/new`, live duplicate check), **Farmer detail** (`/farmers/:id`).
- **Search** (`/search`) — 250 ms debounced search over farmers, orders, tokens, and vehicles, with session recents.
- **Gate pass** (`/pass/:token`) — bilingual labels, QR code, token (`XXX XXX`), Share & Download PNG.
- **Public gate check** (`/gate`, `/gate/:token`) — no login, calls only `GET /api/gate/:code`, displays verdict, order number, vehicle, driver details, farmer name/mobile, and pickup date with tap-to-call links. No quantity, money, or app links.
- **Scan** (`/scan`) — Operations camera QR scan (`BarcodeDetector` with lazy-loaded `jsqr` fallback for iOS Safari), torch toggle when supported, typed token fallback, recent session scans.
- **Audit log** (`/activity`) — day-grouped read-only log with actor, action, and date filters (`dayTime`).
- **Admin Reports** (`/reports`) — this month, last month, custom date range, headline totals from `GET /api/reports?from&to`, daily collections / status mix / top farmers charts with toggleable tables, and per-person Sales & Operations tables.
- **Users** (`/users`) — Admin login list, create login (password shown once), reset password (confirm + shown once), activate/deactivate (confirm, refuses self).
- **Price & settings** (`/settings`) — price per kg (with live `10 kg bag` calculation), kg limits, GST %, business & invoice details.
- **Profile** (`/me`) — identity, Hindi/English switch, navigation links, Sign out confirmation.

## Gaps to apply in the separate `server/` repo

This workspace contains the web app only (`server/`, `docs/`, and `render.yaml` are not present here). When connecting to the real API:

1. **Public gate endpoint (`GET /api/gate/:code`)** takes a 10-character token and returns `{ found: true, check: { token, id, orderNo, status, farmerName, village, mobile, pickupDate, vehicleNo, driverName, driverPhone, pickedAt } }`. No quantity, no money, no payment state.
2. **Sign-in** takes a 10-digit mobile number, or an email address for a login that has one stored (`admin@falgus.com` works in the mock). Every login created or reset from `/users` gets `<mobile>@falgus` as its password, or `STAFF_PASSWORD` when that variable is set.
3. **Dashboard aggregation:** daily collections, status breakdown, and top farmers are computed from the admin bootstrap payload (capped at 5,000 orders), while headline totals and per-person tables come straight from `GET /api/reports?from&to`.
4. **`render.yaml`:** switch the static web service build command to `npm ci && npm run build` and its env var from `EXPO_PUBLIC_API_URL` to `VITE_API_URL`.
