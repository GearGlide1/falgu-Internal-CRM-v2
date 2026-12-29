# Falgu's CRM: technical requirements

**Status:** current build and target state, 29 December 2026. Written from the server source, the database design note, the built web app and `design.md`. Where the design specification and the server disagree, the server wins; those points are stated where they arise.

## 1. Stack and why

| Layer | Choice | Why |
|---|---|---|
| API | Node 22, Express, MongoDB driver | Already built and tested; all business rules live here, so the client cannot invent them |
| Database | MongoDB Atlas, database `falgus` | Order documents carry their own copies of farmer and actor details, so screens load without joins |
| App | React 19 + Vite + TypeScript, single page app | Installs as a PWA on iPhone without a developer account; no native build chain |
| Routing | `react-router-dom` | Plain client routes, no framework lock-in |
| Styling | Tailwind on CSS custom properties in `src/styles/app.css` | One token set, no raw hex in components, light mode only |
| Components | shadcn-style primitives on Radix, `class-variance-authority` | Accessible dialog, checkbox and label behaviour without a component library theme to fight |
| Icons | `lucide-react`, 1.75 px stroke | Matches the design specification |
| QR | `qrcode` in the client | The token is rendered on the device; no server image endpoint |
| Charts | `recharts` | Composable, SVG, no canvas; imported only by the dashboard and reports routes |
| PDF | `pdfkit` on the server with Noto Sans Devanagari | One file serves the download, the email attachment and the WhatsApp link |
| Email | `nodemailer` over SMTP | Invoice copies; optional, and the UI says when it is not configured |
| Offline | A hand-written service worker | Caches the shell only; money and state always come from the network |

Rejected on purpose: React Native and Expo (no TestFlight, iOS developer mode is off), a native app shell, a server-side rendering framework, a component library theme, and any client-side store beyond one bootstrap payload.

## 2. Repository layout and environments

```
server/                 Express API, Dockerfile, tests, scripts
docs/database-design.md Collections, fields, indexes, visibility rules
app/                    React + Vite + TypeScript web app (replaces the Expo app)
render.yaml             Render blueprint: API service and static web service
```

Environment variables for the API: `MONGODB_URI`, `MONGODB_DB` (`falgus`), `JWT_SECRET` (32+ characters, required), `APP_TZ` (`Asia/Kolkata`), `CORS_ORIGINS`, `PUBLIC_API_URL` (used to build invoice links), `ADMIN_PHONE`, `ADMIN_NAME`, `ADMIN_PASSWORD`, `STAFF_PASSWORD` (override), `INVOICE_EMAIL_DEFAULT`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`.

The app takes one variable, `VITE_API_URL`, baked in at build time. In development Vite proxies `/api` to `http://localhost:8080`, so no variable is needed.

Local run: `cd server && npm install && npm start` (needs a MongoDB URI); `cd app && npm install && npm run dev`. The API listens on 8080.

## 3. Data model

Seven collections. `server/src/db.js` creates them, their schema validators and their indexes on start, so a new database needs no manual setup. All `_id` values are ObjectId hex strings stored as strings, so links between collections are plain strings. Money is rupees rounded to 2 decimals; weights are kg; times are UTC dates; calendar days are `YYYY-MM-DD` strings in `APP_TZ`.

**`users`**: `_id`, `name`, `phone` (10 digits, unique, the login ID), `team` (`sales` | `ops` | `admin`), `passwordHash` (bcrypt), `active`, `tokenVersion`, `createdAt`, `createdBy`, `resetAt`, `lastLoginAt`. Unique index on `phone`. Raising `tokenVersion` on reset or deactivation invalidates existing login tokens.

**`farmers`**: `_id`, `mobile` (unique), `name`, `village`, `district`, `createdAt`, `createdBy`, `updatedAt`, `updatedBy`. Unique index on `mobile`; index on `createdBy.id`.

**`orders`**: `_id`, `orderNo` (unique, `FAL-YYYY-NNNNN`), `seq`, `farmer {mobile,name,village,district}` (a copy at order time), `kg`, `kgLoaded`, `rate`, `amount`, `paid`, `refunded`, `due`, `pickupDate`, `note`, `status`, `token`, `vehicle {number,driverName,driverPhone}`, `createdAt`, `createdBy`, `updatedAt`, `updatedBy`, `editedAt`, `approvedAt`, `approvedBy`, `rejectReason`, `cancelReason`, `pickedAt`, `pickedBy`, `dueAtPickup`, `creditNote`, `invoice {number,issuedAt,revisedAt,emailedAt,emailedTo}`. Schema validator restricts `status` to the five values and requires the core fields. Indexes: `{orderNo}` unique; `{token}` unique and partial on strings; `{createdBy.id, createdAt:-1}` for a sales person's list; `{status, pickupDate}` for the operations queue; `{status, due}` for balances; `{farmer.mobile}` for a farmer's history.

**`payments`**: `_id`, `orderId`, `orderNo`, `kind` (`pay` | `refund`), `amount`, `mode`, `ref`, `note`, `stage` (`before_pickup` | `at_pickup` | `after_pickup`, derived by the server), `at`, `by {id,name,team}`. Append-only. Indexes `{orderId, at}` and `{at:-1}`.

**`activity`**: `_id`, `at`, `by {id,name,team}`, `action`, `orderId`, `orderNo`, `detail`. Append-only. Actions: `order`, `approve`, `reject`, `cancel`, `edit`, `vehicle`, `payment`, `refund`, `picked`, `farmer_new`, `farmer_update`, `price`, `settings`, `user_new`, `user_reset`, `user_on`, `user_off`. Indexes `{at:-1}` and `{orderId, at}`.

**`settings`**: one document, `_id: "app"`, fields `pricePerKg`, `minKg`, `maxKg`, `gstPct`, `bizName`, `legalName`, `address`, `phone`, `gstin`, `payNote`, `orderPrefix`, `invoicePrefix`, `invoiceEmail`. Missing fields fall back to defaults. A price change applies to new orders only; each order keeps its own `rate`.

**`counters`**: `{_id: "order-YYYY", seq}` and `{_id: "invoice", seq}`, raised with one atomic `$inc` so two people never get the same number.

Deliberate copies: the order keeps the farmer's details and each actor's `{id,name,team}` at the time of the step. An invoice must print the name as it was, and lists must load without joins. `due` is stored as `amount − paid + refunded` and kept in step with the payments collection inside the same request.

## 4. API surface

All JSON. Login returns a JWT; every other call sends `Authorization: Bearer <token>`. Errors are `{ error: { code, message } }` with 400, 401, 403, 404, 409 or 429. Tokens last 30 days and stop working when the login is deactivated or its password is reset.

| Method and path | Who | Body | Notes |
|---|---|---|---|
| `POST /api/auth/login` | anyone | `{phone, password}` | 10-digit mobile as the ID; optional `team` is accepted for the old client but not sent by the web app; 10 wrong tries lock that mobile for 15 minutes per server instance |
| `GET /api/gate/:code` | anyone | – | Public gate check; 6-character token, upper-cased; `{found:false}` when unknown |
| `GET /api/invoice/:id.pdf?sig=` | anyone with the link | – | Signed link, 30 days, one order |
| `GET /api/me` | logged in | – | The current login |
| `GET /api/bootstrap` | logged in | – | Everything this login may see, in one response |
| `POST /api/farmers` | sales, admin | `{mobile, name, village, district}` | Returns the existing farmer with `existed:true` on a duplicate mobile |
| `PATCH /api/farmers/:mobile` | admin | `{name, village, district}` | Correction |
| `POST /api/orders` | sales, admin | `{mobile, kg, pickupDate, note}` | Requires a price above 0, an existing farmer, kg within `minKg`–`maxKg`, and a date not in the past |
| `PATCH /api/orders/:id` | ops, admin | `{kg, rate, pickupDate, note}` | Recomputes amount and due; admin only after pickup; marks the invoice revised when the amount changes |
| `POST /api/orders/:id/approve` | ops, admin | `{pickupDate?}` | Only from `requested`; mints the token if there is none |
| `POST /api/orders/:id/reject` | ops, admin | `{reason}` | Only from `requested` |
| `POST /api/orders/:id/cancel` | sales, ops, admin | `{reason}` | From `requested` by any team; from `approved` by ops and admin only |
| `POST /api/orders/:id/vehicle` | any team | `{number, driverName, driverPhone}` | While the order is open; the app shows it to Operations only |
| `POST /api/orders/:id/payments` | ops, admin | `{kind, amount, mode, ref, note, atGate}` | `refund` is admin only on the server and is not exposed in the app |
| `POST /api/orders/:id/pickup` | ops, admin | `{kgLoaded, vehicleNo, credit, creditNote}` | Only from `approved`; requires a vehicle number; requires `credit` and a note when a balance is due; creates the invoice and emails it |
| `GET /api/orders/:id/invoice.pdf` | can see the order | – | Inline PDF |
| `POST /api/orders/:id/invoice-link` | can see the order | – | `{url, fileName}`, signed for 30 days |
| `POST /api/orders/:id/invoice/email` | ops, admin | – | Needs SMTP configured |
| `GET /api/settings` | logged in | – | Price, limits, invoice details |
| `PUT /api/settings` | admin | any settings field | Logs a price change and a settings change |
| `GET /api/users` | admin | – | Logins |
| `POST /api/users` | admin | `{name, phone, team}` | Returns the generated password once |
| `POST /api/users/:id/reset-password` | admin | – | Returns the new password once; refuses your own login |
| `POST /api/users/:id/active` | admin | `{active}` | Refuses switching off your own login |
| `GET /api/reports?from&to` | admin | – | Per-person sales and operations figures for a range; the source of the dashboard and reports totals |
| `GET /api/export/:kind.csv` | admin | – | CSV of orders, payments or farmers; exists on the server, not used by this app |

`GET /api/bootstrap` returns `{user, settings, today, mailReady, orders, payments, farmers}` and, for admin, `users` and the last 2000 activity entries; for ops, the activity of its own orders (500). Farmers come back only for sales and admin; ops receives an empty list. The app refreshes bootstrap after every write, and every screen reads from it. There is no per-screen fetch and no pagination.

**The one gate change.** `GET /api/gate/:code` today returns `{found, check:{token,id,orderNo,status,farmerName,village,mobileEnd,kg,kgLoaded,pickupDate,vehicleNo,paidInFull,due,pickedAt}}`. The product needs the guard to be able to call the farmer and the driver, so the response becomes:

```
{ found: true,
  check: { token, id, orderNo, status, farmerName, village,
           mobile, pickupDate, vehicleNo, driverName,
           driverPhone, pickedAt } }
```

`mobile` is the full 10-digit number and replaces `mobileEnd`; `driverName` and `driverPhone` come from the order's `vehicle`; `kg`, `kgLoaded`, `due` and `paidInFull` are removed so the endpoint returns no quantity, money or payment state. `{found:false}` and the 6-character validation stay. Nothing else in the server changes. One server test asserts the old contract (`mobileEnd` present, full number absent) and must be updated with the change.

## 5. Permissions matrix

Enforced on the server by `allow(...)` per route and by the visibility filter in `orders.js`. The app renders controls to match, and is stricter than the server on Admin.

| Action | Sales | Operations | Admin | No login |
|---|---|---|---|---|
| Log in | yes | yes | yes | – |
| See an order | own only | current only (requested, approved, picked with due, picked today) | all | one, by token |
| Create farmer / order | yes | no | server allows; app does not | no |
| Edit order | no | yes | server allows (after pickup admin only); app does not | no |
| Approve / reject | no | yes | server allows; app does not | no |
| Assign vehicle | no | yes | server allows; app does not | no |
| Record payment | no | yes | server allows; app does not | no |
| Confirm pickup | no | yes | server allows; app does not | no |
| Cancel | requested only | requested, approved | server allows; app does not | no |
| Invoice, email it | open once picked | yes | open; email yes | signed link only |
| Audit log | no | own orders | full | no |
| Users, settings | no | no | yes | no |

## 6. State machines

### 6.1 Order status (stored)

| From | To | Trigger | Actor | Preconditions |
|---|---|---|---|---|
| – | `requested` | `POST /orders` | Sales | Price above 0, farmer exists, kg within limits, date not past |
| `requested` | `approved` | `POST /approve` | Operations | Token minted if absent; optional new pickup date |
| `requested` | `rejected` | `POST /reject` | Operations | Reason recorded |
| `requested` | `cancelled` | `POST /cancel` | Sales, Operations | Reason recorded |
| `approved` | `cancelled` | `POST /cancel` | Operations | Reason recorded |
| `approved` | `picked` | `POST /pickup` | Operations | Vehicle number; `credit` plus note when a balance is due; invoice created |
| `rejected` | – | terminal | – | No reopen, no undo |
| `cancelled` | – | terminal | – | No reopen, no undo |
| `picked` | `picked` | `PATCH /orders/:id` | Admin | Corrects loaded kg, rate or note; invoice marked revised and re-emailed |

Vehicle assignment and payments are allowed while the order is `requested` or `approved`; payments are also allowed after pickup. Edits are refused on `rejected` and `cancelled`.

### 6.2 Payment status (derived, not stored)

The server stores `amount`, `paid`, `refunded` and `due`, where `due = amount − paid + refunded`. The app derives one of four states for display:

| State | Condition | Shown as |
|---|---|---|
| Pending | `paid − refunded ≤ 0` and `due > 0` | Pending |
| Partially paid | `paid − refunded > 0` and `due > 0` | Partially paid |
| Fully paid | `due ≤ 0.001` and `paid − refunded ≤ amount + 0.001` | Fully paid (green) |
| Overpaid | `due ≤ 0.001` and `paid − refunded > amount` | Fully paid, with the excess visible in Received |

Transitions are driven by four events: a payment recorded (`paid` up, `due` down), a refund recorded (`refunded` up, `due` up; server-only, not exposed), an amount change from an edit (`due` recomputed), and pickup (`amount` recomputed from loaded kg, `due` recomputed). There is no stored payment status field and no verification step, so no state can be "submitted but unverified".

## 7. Dashboard and reports

Admin's home is a dashboard, and `/reports` shows the same figures for any period. This overrides `design.md` decision 8 ("no charts, no dashboard metric grids"); the dark-mode, illustration, gradient and decorative-motion halves of that decision still stand.

**Where every figure comes from.** Nothing on these screens is invented in the client. Totals come from `GET /api/reports?from&to`; series and breakdowns the endpoint does not aggregate come from the orders and payments the admin bootstrap already carries, and the screen says which is which.

| Figure | Computed from |
|---|---|
| Billed | Σ `sales[].sales` from `/api/reports` for the range: the `amount` of orders created in the range that have been picked |
| Collected | Σ `sales[].collected`: `paid − refunded` on those orders |
| Outstanding | Σ `sales[].due`: the positive balance on those orders |
| Money received per day | The payment log: payments with `kind = pay` minus refunds, grouped by the day of `at` in `APP_TZ` |
| Orders by status | Orders whose `createdAt` falls in the range, counted by `status` |
| Top farmers by value | Those orders grouped by `farmer.mobile` and summed by `amount` (`kgLoaded × rate` once picked) |
| Top farmers by volume | The same grouping, summed by `kgLoaded` for picked orders and `kg` otherwise |
| Per-person rows | `sales[]` and `ops[]` exactly as the endpoint returns them |

Two facts about the endpoint the UI must state, because the tables answer different questions: sales rows attribute an order by its `createdAt`, while operations rows count approvals and pickups by `approvedAt` and `pickedAt` and payments by the person who recorded them. A range can therefore show a sale in one month and its pickup in the next.

**Charts.** Recharts, and only Recharts: one chart library, imported only by the dashboard and reports routes so the staff phone bundle does not carry it. A line or bar for money over time, horizontal bars for status counts and top farmers. Colours come from the existing tokens; every series is named in a legend or an axis label, so colour is never the only signal. No pie charts, no gradients, no 3D, no count-up animation; reduced motion turns the entrance fade off. Ticks and tooltips use the caption and label styles with Indian grouping. Each chart carries a table of the same numbers, which is both the accessible alternative and the check that the shape matches the figures.

**Range.** Defaults to this month. Quick choices this month and last month, plus a custom `from` and `to` passed to the endpoint as `YYYY-MM-DD`, inclusive. A range with no orders shows an empty state, not a zero-filled chart.

**Known gaps.** There is no server endpoint for a daily series, a per-farmer ranking or a status breakdown over a range, so those three are computed from the bootstrap payload, which caps admin orders at 5000. Past that cap the client series can disagree with `/api/reports`; the durable fix is a server aggregation endpoint, and it is outside this change.

## 8. Token, QR and the gate

- The token is 6 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (31 characters, no `I`, `L`, `O`, `0`, `1`), generated with `crypto.randomBytes` and retried until unique. It is minted at approval, stored on the order, and never regenerated. A unique partial index on `token` guarantees no two orders share one.
- Display groups it as three and three: `K7M 2QX`.
- The QR encodes the public gate address for the token (`<origin>/gate/<token>`), not the bare token, so any phone camera opens the guard view. The token is also shown as text beside the QR for typing.
- The public view reads only `GET /api/gate/:code`. A signed-in Operations scan resolves the same token to the full order. The scan screen accepts a raw token or a URL containing one, and validates 6 characters from `A-Z0-9` before calling the server.
- The public response carries the identity of the load and the two phone numbers, and nothing else. That is the deliberate exposure discussed in section 14.

## 9. Invoice and its signed link

- The invoice is created inside the pickup request, from the `invoice` counter, numbered `FAL/INV/NNNN` by default. It exists whether or not the order is paid, and once only.
- The PDF is generated by `server/src/invoice.js` with pdfkit on A4: a coloured header band with logo, business name and contact lines; the invoice number and date; order number, order date, pickup date and vehicle; the farmer block with mobile and village; a single item line with kg ordered, kg loaded, rate and amount; totals with optional GST split; a paid, part paid or unpaid stamp; the payments list; a credit note line when the load left before payment; and a footer. Fonts are Noto Sans Devanagari so Hindi names print correctly. It is a normal bill, not a tax invoice, and it is not redesigned.
- Every invoice is emailed to `invoiceEmail` at pickup, and again when a revision changes the amount. Email is optional: when SMTP is not configured, `mailReady` is false and the app disables the resend action with that reason.
- `POST /api/orders/:id/invoice-link` signs a JWT `{inv: <orderId>}` valid 30 days and returns an absolute URL built from `PUBLIC_API_URL`. The same URL is what goes into the WhatsApp message, so the farmer can open the PDF without a login. The link is one order and expires; an expired link returns 404 with a plain message.

## 10. WhatsApp message

- The text is assembled in the client (`waText` in `src/lib/orders.ts`): a Hindi line, the English line beneath it, then the token, the quantity with the rate, the total, any received and balance figures, the pickup date, and the invoice number and link once picked up.
- Staff can edit the whole text, not just an appended note. Nothing in it is locked.
- Open in WhatsApp builds `https://wa.me/91<mobile>?text=<encoded text>`, which opens that farmer's chat with the text in the box. The browser cannot send it; the staff member taps send in WhatsApp.
- The app records nothing about the message: the server has no endpoint for it, so no activity entry exists and none should be implied. The UI must not claim the message was delivered.

## 11. PWA and offline

- `public/manifest.webmanifest`: standalone display, portrait, theme `#003C64`, 192/512 icons plus a maskable icon. `index.html` carries the Apple meta tags, the 180 px touch icon and the title.
- `public/sw.js` caches the shell (`/`, `index.html`, manifest, two icons) and serves cached assets for same-origin GETs. Requests under `/api/` always go to the network, and navigations fall back to `index.html` when offline, which is what makes an installed SPA route work without a server.
- Install path on iPhone: build, host `dist/` with an SPA rewrite, open in Safari, Share, Add to Home Screen. No developer mode and no TestFlight.
- Commits need the network. The app shows an offline banner, disables the commit controls and keeps typed input while the screen is open. Cached data is read-only and marked as possibly old.

## 12. Deployment

`render.yaml` defines two services. `falgus-compost-api` is a Docker service from `server/` (node:22-alpine, port 8080, health check `/api/health`). `falgus-compost-web` is a static site from `app/`.

The static service must change with this app, and it is the only line in `render.yaml` that does:

| Now | Becomes |
|---|---|
| `buildCommand: npm ci && npx expo export --platform web` | `buildCommand: npm ci && npm run build` |
| `staticPublishPath: dist` | unchanged (Vite also outputs `dist`) |
| `EXPO_PUBLIC_API_URL` | `VITE_API_URL`, set to the API address at build time |
| rewrite `/*` to `/index.html` | unchanged; required for client routes |

Also set `CORS_ORIGINS` on the API to the web app's address, and `PUBLIC_API_URL` to the API's own address so invoice links point at the right host. Because `VITE_API_URL` is baked in at build, a change of API address needs a rebuild of the static site, not a restart.

## 13. Testing

- The server ships 10 end-to-end API tests (`server/test/api.test.js`) running against an in-memory stand-in for MongoDB (`test/fake-db.js`): login and lockout, visibility per role, order creation and limits, approve and token, reject, cancel, vehicle, payments and balance, pickup with credit, invoice and gate. They must pass, including the updated gate test.
- The app has no browser test suite. Its gates are `npm run typecheck` (TypeScript) and `npm run build` (Vite production build).
- The dashboard and reports are checked against `/api/reports` for the same range, at 390 px and 1440 px, with an empty range and a range with data.
- Manual matrix before handover: three logins walked screen by screen at 390 × 844 and 1440 × 900; one order end to end through approve, vehicle, public scan signed out, pickup with a balance, invoice and WhatsApp; install on the iPhone; confirm no server file changed except the gate endpoint and its test.
- Known gaps in coverage: no automated UI test, camera scanning untested on a real device (and unavailable in iOS Safari without a library), and the mock server in the reference build serves only login and bootstrap, so gate, invoice, pickup and every write need the real API.

## 14. Risks and open issues

**The guard endpoint exposing the full mobile number.** This is the deliberate change in section 4, and it is the main new risk.

- *Anyone with a token can read a farmer's and a driver's phone number.* The token is printed on a pass and travels in WhatsApp messages, so it is not secret for long.
- *Tokens can be guessed.* 6 characters from a 31-character alphabet is about 887 million combinations, and a partial unique index means a valid token always resolves to a real order. The endpoint is limited to 60 requests a minute per IP, which makes bulk enumeration slow but not impossible across rotating addresses.
- *Bulk exposure would be a contact-list leak, not a money leak.* The response deliberately carries no quantity, money or payment state, so a guessed token cannot reveal what a farmer owes.
- *Mitigations available without reopening the server:* keep the rate limit, log gate reads in `activity` if a record is wanted later, watch for abnormal scan volume, and keep the QR pointing at the guard page rather than embedding personal data. If the owner later wants more protection, the options are a longer token, a per-token expiry, or a one-time code shown to the guard by the farmer. Each is a small change and each is his call.
- *The residual exposure is accepted:* the guard's ability to call the farmer is the reason for the change.

Other risks:

- *No idempotency keys on writes.* A double tap or a retried request can create two payments or two orders. The app blocks double submits at the button, which is the current mitigation; a server-side key is the durable fix.
- *Login lockout is per server instance,* so it weakens with more than one API instance.
- *Staff passwords are the owner's policy:* `<mobile>@falgus` for every login, restored by an admin reset, with `STAFF_PASSWORD` as the override. This is a deliberate choice for a three-person internal app. What the server does enforce: bcrypt hashes only, a per-login lock after five wrong tries, and every token invalidated on a reset or a switch-off.
- *The server is more permissive than the product.* Admin can approve, pay, release and refund through the API even though the app does not offer it, and the refund endpoint stays reachable. The app is the guardrail, not the API.
- *Edits after approval destroy the requested values.* The app shows a banner and a history line, but the original request is gone from the order document.
- *One bootstrap payload grows with the data.* Admin loads up to 5000 orders and 2000 activity entries per refresh; there is no pagination. Fine at a few hundred orders a month, worth watching later.
- *Offline reads can be stale.* Cached shell plus network-only API means the app opens with no data offline unless the last response is still in memory; the UI says so rather than pretending.
- *Dashboard figures can disagree with the reports endpoint at scale.* The daily series, the status breakdown and the farmer ranking are computed from the bootstrap payload, which caps admin orders at 5000; `/api/reports` has no such cap. On a large dataset the two can differ, and the durable fix is server-side aggregation.
- *The reference build's mock drifts from the server.* It covers login and bootstrap only, so a screen developed against it can pass locally and fail on the real API. Treat the server as the only contract.
