# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Sales staff** (primary): Standing, between phone calls, on mid-range Android phones with patchy 4G and sunlight. They register farmers, place orders in kg with a pickup date, track approvals and balances, and send Hindi/English WhatsApp messages to farmers.
- **Operations staff** (primary): At the yard and gate, phone in hand, often one-handed. They review, approve or reject orders, adjust kg/rate/pickup date/note, assign trucks and drivers, record final payments, scan or check gate passes, and confirm pickups (including credit release with a reason).
- **The owner / Admin** (primary): On phone and desktop. Read-only on order/farmer records by design. Reviews business performance across periods with dashboard charts and per-person reports, manages logins (create, reset password, activate/deactivate), sets price per kg and business/invoice settings, and reads the full audit log.
- **Gate guard** (secondary, no login): Checks one truck against one order using a 6-character token or QR scan at the gate. Sees only load identity and the farmer/driver phone numbers to call.
- **Farmer** (recipient): Does not log in. Receives prefilled Hindi and English WhatsApp messages with approval details, pickup token, balance, and a 30-day signed invoice PDF link after pickup.

## Product Purpose

Falgu's CRM runs the order-to-pickup-to-invoice workflow for Falgu's Compost (Swadesh Agro Solution Private Limited), a compost business selling by weight from Bihar. It replaces phone-call agreements, unrecorded quantity edits, notebook payment tracking, trust-based gate checks, and late manual bills with one shared ledger and role-bounded actions. Success means every order walks cleanly from request → approval with gate token → vehicle assignment → public gate check → pickup with invoice → WhatsApp share, with clear audit history and accurate period reporting.

## Positioning

A calm, field-ready operational ledger built specifically for Falgu's compost yard and gate workflow — combining strict role separation (Admin is intentionally read-only on operational records), dual-script Hindi/English clarity across staff UI and WhatsApp messages, and a minimal zero-login guard check that lets a gate guard verify and call the farmer/driver without exposing quantities or money.

## Operating Context

- Mid-range Android phones in sunlight, patchy 4G, one-handed use; installable on iPhone via Safari Add to Home Screen as a PWA (no native app / TestFlight).
- Desktop browser for the owner/Admin (88 px labelled sidebar rail, two-column home, 720 px reading column, dialogs).
- Invoices are server-generated A4 PDF bills (Noto Sans Devanagari) emailed via SMTP when configured and shared via 30-day signed links in WhatsApp.
- WhatsApp opens the farmer's own chat (`wa.me/91<mobile>?text=...`) with editable bilingual text prefilled; staff taps send.

## Capabilities and Constraints

- **Auth:** Single login screen accepting a 10-digit mobile number or email (user decision overriding the mobile-only contract for Admin email sign-in; requires corresponding server support when paired with the live API). Role comes from the login (`sales`, `ops`, `admin`); no role picker.
- **Visibility:** Sales sees only its own orders. Operations sees current orders only (requested, approved, picked with due, today's pickups). Admin sees everything. Public gate view sees one order by 6-character token.
- **Order statuses:** `requested`, `approved`, `picked`, `rejected`, `cancelled` (no separate "ready for pickup" status).
- **Gate token:** 6 characters displayed as `XXX XXX`, minted once on approval. QR encodes `<origin>/gate/<token>`.
- **Payments:** Final when recorded (`UPI`, `Cash`, `Bank`, `Cheque`). Derived balance = `amount − paid + refunded`. No verification step, no OCR, no refunds anywhere in the UI.
- **Pricing:** `settings.pricePerKg` (default ₹12/kg; 10 kg bag = ₹120). Rate = 0 blocks new orders.
- **Edits:** Server overwrites `kg`, `rate`, `pickupDate`, `note` on edit. Show a "Changed after approval" banner when `editedAt > approvedAt` and log changes in History.
- **Pickup:** Requires vehicle number; balance due never blocks the truck but requires `credit: true` and a `creditNote` reason.
- **Offline:** Shell service worker caches app shell only. API calls always go to the network. Commits require internet and show an offline banner when disconnected.
- **Bootstrap:** Single `GET /api/bootstrap` load refreshed after every write (no pagination).
- **Dashboard & reports:** Admin home is a period dashboard and `/reports` shows any date range, with Recharts visualizations backed by matching accessible tables.
- **One server gap:** The separate `server/` repo is not in this workspace. `GET /api/gate/:code` must be updated there to return `{ token, id, orderNo, status, farmerName, village, mobile, pickupDate, vehicleNo, driverName, driverPhone, pickedAt }` (replacing `mobileEnd` and removing `kg`, `kgLoaded`, `due`, `paidInFull`).
- **Out of scope:** Onboarding carousel, account switcher, CSV exports, notifications, dark mode, OCR, payment verification, refunds, invoice PDF redesign.

## Brand Commitments

- Name: **Falgu's Compost** (`Swadesh Agro Solution Private Limited`).
- Existing assets in `public/icons/`: `logo.png`, `favicon-64.png`, `icon-180.png`, `icon-192.png`, `icon-512.png`, `maskable-512.png`.
- Bundled fonts in `public/fonts/`: Noto Sans and Noto Sans Devanagari.
- Dual language: Hindi and English (`src/lib/i18n.ts`), with Hindi lines given 1.6 line height.
- Existing calm neutral + navy + blue + green token system in `src/styles/app.css` and `design.md`. Light mode only; no gradients, no dark mode, no illustration, no decorative motion (only the single pickup success animation).

## Evidence on Hand

- `prd.md`, `trd.md`, `design.md`, `README.md` defining product requirements, technical API contract, and design tokens/specs.
- Incumbent milestone 1 web app in `src/` with Login, Home (Sales/Ops), and OrderDetail + sheets.
- `mock/server.mjs` dev stand-in API (extended for local verification of all screens; never imported by app code).
- Real `server/` API, `docs/`, and `render.yaml` live outside this workspace.

## Product Principles

1. **The next action is obvious.** One filled primary button in the bottom third, scoped strictly to what the current role can do.
2. **Money and truth are never blurred.** Balance due is separate from total and received; edits after approval are always visibly flagged; WhatsApp never claims delivery.
3. **Strict role separation.** Admin sees everything and manages settings/users but never sees operational commit buttons; public gate view reveals only truck identity and phone numbers to call.
4. **Remove before you shrink.** Keep comfortable touch targets, legible tabular numerals, and generous spacing for sunlight and one-handed Android use.
5. **Works honestly on patchy networks.** Cached shell opens fast, live reads always go to the network, and offline commits are blocked with a plain reason.

## Accessibility & Inclusion

- Minimum 48 × 48 dp touch targets with 8 px spacing.
- Status always uses word + shape, never colour alone.
- Charts on Admin dashboard/reports always include matching data tables and named legends/axes.
- Bilingual Hindi/English UI with proper Devanagari font bundling and line height.
- Keyboard focus rings, labelled icon buttons, font scaling to 200% without clipping, reduced motion support, and a non-drag alternative for confirmations.
