# Falgu's CRM — what I changed and what I found

This is the third pass. The password rule is back as you wanted it; the token is 10 characters; a
price change no longer touches an existing order; the guard page can scan; and the bill is now a
spacing pass on the layout he approved, with no refund on it at all. Section 1 lists exactly what
changed, and section 2 keeps the full list of defects and fixes from the first pass.

Server tests: **22 of 22 pass** (`cd server && npm test`), including the bill's arithmetic.
App: `npm run typecheck` clean, `npm run build` clean, no secret in the built bundle.

---

## 1. This pass

### 1.1 The password rule is restored exactly as it was

- `server/src/auth.js` — `defaultPassword = phone => process.env.STAFF_PASSWORD || \`${phone}@falgus\``
  is back, unchanged, and `POST /api/users` and `POST /api/users/:id/reset-password` use it again for
  every login including admin. `STAFF_PASSWORD` is a working override again, documented in
  `server/.env.example`, and its production boot refusal is gone.
- Removed completely: the one-time password generator, the weak-password checker, `mustChangePassword`,
  `passwordSetAt`, the `POST /api/auth/password` route, the `mustSetPassword` middleware, the forced
  set-password screen (`src/screens/SetPassword.tsx`, its route, its Profile link and its session
  method), and `server/scripts/retire-default-passwords.js`.
- **Nothing forces a password change anywhere.** A created or reset login signs in with
  `<mobile>@falgus` and lands straight on the home screen.
- **Your existing logins keep working.** The rule is the same string it always was, so the three
  user IDs and passwords you already have are unchanged. `admin@falgus.com` also still works: sign-in
  accepts an email address and matches the `email` field on the login. `POST /api/users` now accepts
  an optional `email`, so you can store one on a login from the API (the mock already has it on the
  admin). The login screen accepts a mobile number or an email again, as it did before I touched it.
- Kept from the hardening: bcrypt only, cost 10; `tokenVersion` raised on every reset and switch-off
  so live tokens end; the per-login lockout (below); one dummy bcrypt compare for an unknown login so
  a missing user and a wrong password take the same time; all the rate limits; the boot checks on
  `JWT_SECRET`, `CORS_ORIGINS` and `PUBLIC_API_URL`.

**The risk, stated once, because it is yours to carry:** anyone who knows a staff member's mobile
number can sign in as that person, and an admin reset puts the same password back. For three staff on
an internal app that may be exactly the trade you want; the lockout and the token invalidation are
what stand between that and a casual attempt.

### 1.2 Lockout: 5 tries, 5 minutes

`server/src/app.js`, login route. Five wrong passwords on one login sets `lockedUntil` to now plus
five minutes and answers `429 locked` / `Too many wrong tries. Wait 5 minutes.`; the lock is checked
before bcrypt runs, a correct password clears the count, and the count lives on the login record so it
survives a restart and is shared by every instance. Test 15 asserts the lock is five minutes.

### 1.3 Tokens are 10 characters

- `server/src/orders.js` — `TOKEN_LEN = 10`, minted from `crypto.randomBytes(10)`, same alphabet
  `ABCDEFGHJKMNPQRSTUVWXYZ23456789`. **Confirmed: the alphabet still excludes `I`, `O`, `0` and `1`**,
  so a token survives being read aloud or typed by someone who mishears. 31^10 is about 8.2 × 10^14.
- `server/src/app.js` — the gate lookup accepts `^[A-Z0-9]{10}$` and says "Enter the 10-character
  token".
- The app: one `TOKEN_LEN = 10` in `src/lib/format.ts` drives `extractToken` (the QR URL parser and
  the typed-token cleaner), `tokenGroups` (every place a token is displayed) and the activity log
  formatter. The guard page's typed fallback now has ten boxes in two rows of five, and the scanner's
  manual field and its example token are 10 characters. The QR still encodes the full URL
  (`origin + /gate/<token>`), which is what makes a phone camera open the page directly.
- The local mock (`mock/server.mjs`) issues 10-character tokens and its gate route checks for ten.
- Test 8 asserts the token is 10 characters and contains no lookalike; test 12 asserts the gate
  refuses a 6-character token and accepts a 10-character one.

Verified in a browser at 390×844: the gate page shows ten boxes and the pass shows `K7M2QX9A1B`
under a QR that points at `/gate/K7M2QX9A1B`.

### 1.4 Approving a different quantity (unchanged from the first pass, kept)

`approve()` takes `kg` and an optional `reason`, and recomputes `amount` and `due` from the order's
own rate. `originalKg` keeps what the farmer asked for, so the screen can show "Requested 500 kg /
Approved 480 kg".

### 1.5 A price change never touches an existing order

Checked every place an amount is computed or shown:

| Place | What it uses | Result |
|---|---|---|
| `createOrder` (`server/src/orders.js:60-88`) | `settings.pricePerKg` **once, at creation**, and stores it on the order as `rate` and `amount` | A new order takes the new price. |
| `approve` (`orders.js:91-120`) | `o.rate` | Recomputes from the order's own rate. |
| `edit` (`orders.js:136-168`) | `set.rate ?? o.rate` | Only changes when the edit itself sends a rate. |
| `markPicked` (`orders.js:206-224`) | `o.rate` | Amount follows kilos loaded at the order's rate. |
| `addPayment` (`orders.js:171-205`) | the order's `amount`, `paid`, `refunded` | No settings read. |
| `invoice.js` | `o.rate`, `o.amount`, `o.kgLoaded` | No settings read. |
| `reports.js` | `o.amount`, `o.paid`, `o.refunded` | No settings read. |
| `readSettings` in `approve` / `markPicked` | only `invoicePrefix` | Invoice numbering, not money. |

The only reads of `pricePerKg` outside creation are the settings screen itself and the "set a price
first" check. **Test 6** proves it: an order is created at ₹12/kg (500 kg, ₹6,000), the setting is
changed to ₹15/kg, and the old order still reads rate 12 / amount 6000 / due 6000, a new order reads
rate 15 / amount 7500, and approving the old order at 480 kg gives ₹5,760 at ₹12.

### 1.6 The guard page can scan, and it reads better

**Scanning** (`src/screens/PublicGate.tsx`). A big "QR स्कैन करें · Scan QR" button opens the phone's
camera in the browser. No app install, no login, no session. It uses the browser's `BarcodeDetector`
where it exists and the bundled `jsqr` decoder everywhere else, loaded on demand, which is the path
iPhone Safari takes because it has no `BarcodeDetector`. Typed entry stays underneath as the fallback,
and scanning works whether the page was opened from a QR, from a typed URL with no token, or from
`/gate` itself.

The four real cases are handled on the page:

| Case | What the guard sees |
|---|---|
| Camera refused | "कैमरा की अनुमति नहीं मिली / Camera access was refused", and a button to type the token instead |
| No camera, or the browser has no camera API | "इस फ़ोन पर कैमरा नहीं चला / No camera here", and the same button |
| A QR that is not one of ours | "यह Falgu's का पास नहीं है / This QR isn't a Falgu's gate pass", with "फिर स्कैन करें" and "टोकन डालें" |
| A real QR with a token that matches no order | "इस टोकन का कोई ऑर्डर नहीं मिला / No order found for this token" on the typed-entry card |

A QR counts as ours only when it carries `/gate/<10 characters>` or is exactly ten characters;
anything else is refused rather than guessed at.

Verified end to end in a real browser with a simulated camera: with `BarcodeDetector` **absent**
(the iPhone case), pointing the camera at a QR for `…/gate/K7M2QX9A1B` decoded through the bundled
fallback, loaded that pass and showed the verdict and the vehicle. A QR for a foreign URL showed the
"not ours" message. The refused-permission state was checked too.

**The design**, on this page only. Bigger type throughout, one verdict band at the top with the Hindi
line large and the English line under it, then clean rows for vehicle (as the biggest figure on the
page), order number with the token, and pickup date, then farmer and driver cards each with their own
full-width tap-to-call button, and generous spacing between sections. Hindi and English labels sit
together on every row, so the page needs no language switch. The staff app is untouched.

### 1.7 The bill is redesigned to match his reference

`server/src/invoice.js` is rewritten to the layout he sent, then refined against two design reviews.
Nothing of the other project's ledger or snapshot system came with it: same fields, same numbers, same
rules, new page.

**A small layout layer, not hand-placed strings.** The page size and margins are defined once and the
content width derived from them; the four item columns live in one list (`ITEM_COLS`) that the header
row and every item row both read, so a header can never drift from its column; the spacing of each
block is a named constant rather than a per-line offset; `divider()` draws every rule and `amountRow()`
every label-left / amount-right row; and the footer is measured, then placed from the page height. No
number, field or rule changed in the process.

- **Page**: 840 × 650 pt, zero margins, 38 pt side margins, 16 pt at the foot. A 5 pt blue bar across
  the top; the logo clipped to a 48 pt circle at 38, 28.
- **Header**: company name 14 bold at 100, its line box centred on the logo box (measured on the
  render: the name's cap centre 51.7 pt, the logo's 51.7 pt), the yard line 11 muted 21 pt below it,
  address, phone and GSTIN at 10 in the lighter muted 40 pt below. "Bill" 20 bold in blue right
  aligned at 802, its line ending on 73.2 so the metadata starts at 74.
- **Metadata**: four rows at 74, 94, 114, 134, all one 20 pt height, one label column at x 474, every
  value on one right edge at x 802, label and value both 11 pt so the rows are identical in height and
  share a baseline. The four values were read back out of the PDF's own text layer: 802.00, 802.00,
  802.00, 802.00.
- **Billed to** at 168, name 14 bold at 190, then village and district, the state line and the mobile
  on a 17.6 pt step (12% tighter than the 20 pt it was), all three in the lighter muted so the name
  leads. The mobile now sits 18 pt above the table band instead of 22.
- **Items**: the filled `#EAF3FB` band carries the four headers at 269.8 on the same column edges as
  the row below (46 left, 450.46 centre, 665.92 right, 802 right). The row is at 306.8; "HSN 3101" at
  9 pt in the lighter muted sits 31 pt under the description, five points more air than before, and the
  rule follows at 352.8.
- **In words** at 371.8, the amount 13 bold wrapped to 385 pt.
- **Totals**: the vertical rule at x 445 starts at 372. Total 15 bold at 384, the received figure at
  410, then the payment lines from 428 on a 12 pt step, the label indented 12 pt from the block's label
  column, amount in the same value column as every other figure (x 802). No fill, no panel.
- **Balance**: its rule sits 25 pt below the last payment line, 9 points more than before, so the
  outstanding figure separates from the breakdown; the balance is 10 pt under that at 14 bold, and the
  closing rule 34 pt under it. On a cancelled bill there is no balance row and no closing rule: the
  bill stops at the received block.
- **Rules**: the vertical rule, the rule above Balance due and the rule above the footer are one
  hairline, 0.75 pt in `#DCE4E9`. Every other rule is 1 pt in `#D1DBE0`.
- **Footer**: measured, then placed from the page height: `top = 650 − 16 − height`, where the height
  is the rule gap plus the left column plus the disclaimer. Checked on every page of six renders: the
  disclaimer sits 16.00 pt above the page bottom in every one, on a one-item bill and a six-item bill
  alike.
- **Payment history**: when there is more than one payment, as many rows a page as fit above the
  footer (19 at this row height), with columns for date, method, reference, who recorded it and the
  amount. Every amount positive.
- **Colours** exactly as given: ink `#172B3D`, muted `#506275`, blue `#1D78B5`, band `#EAF3FB`, rules
  `#D1DBE0`, hairline `#DCE4E9`, cancelled `#b32926`, plus one lighter muted `#6E7E8E` for secondary
  lines. No colour was added.

**No refund appears on the bill.** Falgu's does not refund: a cancelled order is simply cancelled, so
the bill neither computes nor prints one. `billPayments()` drops any refund row before the page is
drawn, the received figure is the order's `paid`, and there is no "To be refunded" row, no negative
line and no "net of refunds" label. A cancelled bill carries the heading, the replaces line, the
reason, and the line **"Amount paid is non-refundable as per policy."** in the lighter muted at 10 pt
directly under the reason, plus Total and the received breakdown, and nothing below that. An active
bill whose received figure exceeds its total prints **Balance ₹0**: no credit, no minus sign, nowhere
on the document.

**The lines under the received figure always add up to it.** `receivedLines(rows, figure)` builds that
list, and the rule is enforced in the code rather than followed by hand:

```
Received across 4 payments              ₹8,000
    + 2 more                            ₹6,000
    Bank · 29 Dec 2026                  ₹1,000
    Cash · 29 Dec 2026                  ₹1,000
```

- Up to three lines, newest kept. More rows than fit: the oldest fold into one `+ N more` line whose
  amount is their remainder, and it counts against the three-line limit.
- Money the order records with no payment row of its own appears as `Recorded earlier · ₹X` rather
  than silently going missing, so the figure can never be printed without the lines explaining it.
- Rows that would ever sum past the figure collapse to a single line for the figure itself: the block
  reconciles and no minus sign is invented.
- One payment falls back to "Advance received" with a single line; none prints ₹0 with no lines.

Checked on the renders, adding the figures on the page each time:

| Case | Lines | Printed | Balance |
|---|---|---|---|
| Plain, one payment | 5,000 | ₹5,000 | Balance due ₹7,000 (12,000 − 5,000) |
| Cancelled, four payments | 6,000 + 1,000 + 1,000 | ₹8,000 | none, cancelled |
| Order records more than its rows explain | 6,000 + 5,000 + 3,000 | ₹14,000 | ₹0 (14,000 received against 12,000) |
| Six-item bill | 5,000 + 5,000 | ₹10,000 | Balance due ₹8,380 (18,380 − 10,000) |

`server/test/invoice.test.js` holds those rules as tests (the sum always equals the figure, no negative
line, a refund row never reaches the page), so `npm test` now runs 22 tests over the two files.

**Fonts and copyable text, checked not assumed.** Noto Sans for Latin and Noto Sans Devanagari for
Hindi and the rupee sign, regular and bold, mixed run by run — each run of a string is measured and
drawn in its own face, so a Hindi word inside an English line renders correctly. The four **TTF** files
are in `server/assets/fonts/` (not WOFF), and `pdffonts` reports all four embedded as CID TrueType with
`uni` present, so the ToUnicode mapping is carried. Extracted with `pdftotext`, the Hindi comes out as
real Devanagari — `कंप्यूटर से बना बिल; यह कर बिल नहीं है।`, `रद्द किया गया`, `गलत मात्रा`, `के बदले है` —
and the amounts extract as `₹12,000`, so the bill is copyable and searchable. One detail worth knowing:
in "बिल" the i-matra extracts before its consonant, because the glyph is drawn before it and `pdftotext`
orders by position. That is the drawing order of an unshaped Indic cluster, not a missing mapping; every
character is present and the printed shape is correct.

Two corrections after the first render: amounts print with the rupee sign (`₹12,000`, not `Rs 12,000`),
and the farmer's mobile prints as `+91 98234 56781` with the country code and the 5+5 grouping. The
company phone in the header and footer is formatted the same way.

Two deliberate departures, both small:

1. His sample headings the history page "Sample payment history". That reads as a placeholder from the
   sample bill, so the page says **"Payment history"** with the order number under it. One word to
   change back if he wants the literal text.
2. The state line under the village is "Bihar, India", since orders carry village and district only.

**In the app**, the money rows follow the CSS he sent: a flex row with the label left and the amount
right, an 18 px gap, 14 px vertical padding, a 1 px bottom border in `#e2e9ec`, the label at weight 550
with an optional smaller note under it, and the amount 18 px bold on wider screens and 16 px on a
phone, never wrapped. Applied to the money rows (order amount, received, balance, the pickup estimate);
the plain label-and-value rows elsewhere are untouched. The bill itself opens in the PDF viewer as
before.

### 1.8 A crash on reload, found while checking the bill

Loading an order detail URL directly — a refresh, a bookmark, or opening the link from a message —
threw React error #310 and rendered a blank screen. Three `useMemo` calls sat **after** the loading
and not-found early returns, so the first render used fewer hooks than the second. Moved above the
early returns in `src/screens/OrderDetail.tsx`; a direct load now renders the order. This was in the
code before this pass and is unrelated to the bill.

### 1.9 Refunds: gone from the bill, still mentioned elsewhere

He said Falgu's has a no-refund policy, so the bill no longer computes or prints one (section 1.7).
That is the whole of the change: nothing else was ripped out. These are the places that still carry a
`refunded` figure or a refund path, listed so he can decide. With `refunded` always zero in practice,
every one of them already behaves as if refunds do not exist.

| Where | What it does |
|---|---|
| `server/src/orders.js:185-202` | The only real refund path: `POST /api/orders/:id/payments` with `kind: 'refund'` moves money back, admin only. The app never calls it. This is the one thing that could still create a refund row; the bill now ignores such a row rather than printing it. |
| `server/src/orders.js:109, 165, 212` | `due = amount − paid + refunded`, on approve, edit and pickup. With `refunded` zero this is `amount − paid`. |
| `server/src/reports.js:21, 38` | Collected is `paid − refunded`; the report row carries `refunded`. |
| `server/src/mail.js:21` | The invoice email body prints `paid − refunded` as "Paid" and the balance after it. It has no refund line of its own. |
| `server/src/db.js:17, 19` | The schema still requires `refunded` on an order and still allows `kind: 'refund'` on a payment. |
| `src/lib/format.ts:74-75`, `src/lib/orders.ts:6` | The payment state and the "net" helper subtract `refunded`. |
| `src/screens/FarmerDetail.tsx:185-189`, `src/screens/AdminDashboard.tsx:107` | A refund payment, if one ever existed, would print with a minus sign and in red in the farmer's history and the admin's payment list. |
| `src/lib/types.ts:8, 16`, `src/lib/i18n.ts:312, 370`, `src/screens/Activity.tsx:11` | The type says a payment can be a refund, the strings include "Refund", the activity log has an icon for it. |

Nothing in the app computes a refundable amount from the bill, the cancel action or a total: cancelling
an order sets the status and the reason and touches no money. If he wants the refund path itself
removed (the endpoint, the `refunded` field and the red-minus rendering), that is a schema and API
change, so it is his call, not a side effect of this pass.

---

## 2. The defects from the first pass (still in force)

Fixed unless marked otherwise. Line numbers are from the code as delivered.

| # | Where | What was wrong |
|---|---|---|
| 1 | `server/src/app.js:45-60` (was) | Failed logins were counted in a `Map` in process memory: unbounded, forgotten on restart, not shared between instances, and counted per mobile number, so anyone could lock a real staff member out on purpose. **Now** on the login record: `failedLogins`, `lockedUntil`, 5 tries, 5 minutes. |
| 2 | `server/src/app.js:82, 169` (was) | The two invoice routes read `process.env.JWT_SECRET` directly, bypassing the length check. **Now** both use `A.secret()`. |
| 3 | `server/src/app.js:23-24` (was) | CORS allowed **any** origin when `CORS_ORIGINS` was empty. **Now** only the exact listed origins, no wildcard, no reflected origin; development falls back to `localhost:5173`; production refuses to boot with an empty list. |
| 4 | `server/src/index.js` (was) | Two boot checks only. **Now** `server/src/env.js`: `MONGODB_URI` missing, `JWT_SECRET` missing / under 32 / one of the easy words, and in production an empty `CORS_ORIGINS` or a non-https `PUBLIC_API_URL`. |
| 5 | `server/src/app.js` (was) | No body-shape check on any write route. **Now** `only(body, fields)` in `server/src/util.js`, applied to every write route; a data URL posted as `proofUrl` (which the client did) exceeded the 200 kb JSON limit, so any payment with a screenshot failed. |
| 6 | `server/src/app.js:64-75` (was) | The gate endpoint returned `mobileEnd`, `kg`, `kgLoaded`, `due`, `paidInFull` and no driver fields, while the app expects the full `mobile`, `driverName`, `driverPhone` — so the guard page showed a dash for the driver and the API handed out quantity and money. **Now** exactly `{ token, id, orderNo, status, farmerName, village, mobile, pickupDate, vehicleNo, driverName, driverPhone, pickedAt }`. |
| 7 | `src/lib/format.ts:78-112`; `src/screens/PublicGate.tsx`; `src/screens/Scan.tsx` | The app was built for 8-character tokens while the server issued 6, so every real QR opened the guard page and got "invalid token" and the typed fallback could never submit. **Now** one `TOKEN_LEN` (10) drives all of it. |
| 8 | `src/screens/PublicGate.tsx:6, 17` (was) | The public guard page called `useSession()`, so it read the stored session and mounted the bootstrap call on a page that must work with all site data cleared. **Now** it reads no session at all, only the language. |
| 9 | `server/src/orders.js:94-105` (was) | `approve()` ignored `body.kg`, so Ops could approve 480 kg and the order kept 500 kg with the old amount. **Now** the quantity is applied and the money follows it. |
| 10 | `server/src/orders.js:78` (was) | No `originalKg`, which the app reads to show "Requested" beside the approved quantity. **Now** set at creation and preserved. |
| 11 | `server/src/orders.js:121-125` (was) | `edit()` refused everyone but admin after pickup; with admin read-only on orders that dead-ends invoice revisions. **Now** Operations may edit after pickup and the invoice revision and second email still happen. |
| 12 | `server/src/orders.js:196` (was) | Pickup hard-coded `creditNote: ''`, so the reason for releasing on credit was never recorded. **Now** accepted and stored. The pickup sheet has no field for it (item 20). |
| 13 | `src/screens/OrderDetail.tsx:196-200` (was) | Recording a payment posted the proof photo as a data URL in `proofUrl`, over the 200 kb limit, so the payment failed and the proof was lost. **Now** `proofName` only, stored; `proofUrl` is a `400 bad_field`; the proof is required for UPI only; a too-large body answers `413 too_large`. |
| 14 | `server/src/app.js:152-157` (was) | Admin could approve, reject, assign a vehicle, confirm pickup, edit, cancel and record a payment. **Now** Operations only; admin keeps refunds, settings, logins, farmers and reports. |
| 15 | `src/screens/Settings.tsx:26`, `Users.tsx:39`, `AdminDashboard.tsx:139`, `Activity.tsx:57`, `Scan.tsx:158`, `NewOrder.tsx:62`, `AddFarmer.tsx:29` | Typing a URL for another role's screen showed "only Operations can see this", naming a capability the role does not have. **Now** an `OnlyFor` route guard sends the wrong role home and the messages never render. |
| 16 | `src/lib/i18n.ts:274, 279` | Guard copy said "8-character token". **Now** 10. |
| 17 | `mock/server.mjs:7, 204-220` | The mock issued 8-character tokens and answered the old gate shape. **Now** 10 characters and the new shape. |
| 18 | `src/lib/types.ts:18-20` | `Payment` declared `status`, `proofUrl`, `reviewedAt`, `reviewedBy`, which the server never returns. **Partly fixed**: `proofName` is real now. |

### Found, not fixed (and why)

| # | Where | What |
|---|---|---|
| 19 | `src/screens/OrderDetail.tsx:203-207, 657-658` | `reviewPayment` calls `POST /api/payments/:id/review`, which does not exist. The buttons only render for a payment with `status === 'pending_review'`, which the server never creates, so they are unreachable. A payment submitted → verified step is a new flow, not a fix. |
| 20 | `src/screens/OrderDetail.tsx:1196-1240` | The pickup sheet warns when a balance stays due but has no credit-note field, so the note the server accepts is always empty. Adding a field is a UI change. The pickup itself is not blocked — section 4. |
| 21 | `src/App.tsx` vs spec S22 | The gate pass lives at `/pass/:token`; the spec says `/orders/:id/pass`. Both work; only the name differs. |
| 22 | `src/screens/GatePass.tsx:85-93` | "Download" saves only the QR image, not the 1080×1500 pass card the spec describes. |
| 23 | `server/src/orders.js:14-22` | Operations lose a fully paid pickup from their list the next day, and with it the invoice (the order 404s for them). Deliberate in the existing tests and matches "current orders only", but Ops cannot re-send yesterday's invoice. Left as it is. |

---

## 3. The QR and the guard page

- The QR encodes the **full URL** (`src/lib/orders.ts:11`, `gateUrlFor` → `origin + /gate/<token>`),
  fed to the QR generator in `GatePass.tsx:128`. Any phone camera opens the page directly.
- The guard page (`src/screens/PublicGate.tsx`) reads no session, renders no part of the signed-in
  shell, has no sign-in link, no staff name, no role, no tab bar, and no control that writes anything.
  It shows: the verdict, the order number and token, the vehicle number, the pickup date, the farmer's
  name, village and full mobile, and the driver's name and phone — both numbers as tap-to-call
  buttons. No quantity, no money, no payment state, no invoice, no notes.
- The typed-token fallback is on the same page: ten boxes, paste-friendly, auto-advancing.
- Release stays an Operations action behind `requireLogin` + `allow('ops')` on
  `POST /api/orders/:id/pickup`. Nothing on the gate path can reach it.
- Verified in a browser at 390×844: an approved pass shows "Approved to load", the vehicle, the date,
  the farmer with Call and the driver with Call, and nothing else.

## 4. The bill

The invoice opens **inside the app**: `src/components/invoice-viewer.tsx`, full screen, PDF rendered
in place, a Download button in the header and a Close button at the foot. The old behaviour
(`window.open` on a blob, which most phone browsers turn into a download) is gone. Verified in a
browser.

## 5. Pickup with money still due: confirmed, untouched

`markPicked` (`server/src/orders.js:206-224`) has no payment check. It computes the amount from the
kilos loaded, sets `due` and `dueAtPickup`, issues the invoice and logs the credit. The pickup sheet
only warns and never disables the confirm button. Test 9 picks up an order with ₹6,120 due and
asserts it succeeds. Nothing blocks it.

## 6. Where the pass and the guard page live

| What | Route | Example |
|---|---|---|
| Gate pass, for staff, signed in | `/pass/:token` | `https://crm.falgus.com/pass/K7M2QX9A1B` |
| Public guard page, no login | `/gate` and `/gate/:token` | `https://crm.falgus.com/gate/K7M2QX9A1B` |

Inside the app a staff member opens a pass from **Orders → tap an approved order → the blue "Pickup
token" card → "Open" or "QR code"** (`src/screens/OrderDetail.tsx:558, 575`). The pass screen is the
same for Sales, Operations and Admin.

The QR on the pass encodes exactly `<the address the app is being served from>/gate/<token>`, built at
render time from `window.location.origin` (`src/lib/orders.ts:11`). That means a pass opened on
`http://localhost:5173` encodes `http://localhost:5173/gate/…`, and a pass opened on the production
address encodes the production address. **A pass printed from a development build will not work on a
phone** — it points at the laptop. Print passes from the deployed address.

Two more facts for the steps: scanning needs a secure context, so the page must be served over
`https://` on a phone (`localhost` is exempt); and the "Download" button on the pass saves the QR
image only, not the whole pass card (item 22).

## 7. MongoDB: nothing to move

- No MongoDB driver, connection string, `MongoClient` or query anywhere in `src/` or `mock/`. The only
  `mongodb` imports are `server/src/db.js` and `server/src/util.js`; the only connection string is
  `process.env.MONGODB_URI` in `server/src/index.js`.
- The app reads exactly two build variables: `VITE_API_URL` (`src/lib/api.ts:2`,
  `src/screens/PublicGate.tsx:12`) and `import.meta.env.PROD` (`src/main.tsx:17`). Neither is a secret.
- No `.env` file is in the project or the zip; both `.gitignore` files list it.
- The built bundle was grepped for `mongodb+srv`, `MONGODB_URI`, `JWT_SECRET`, `SMTP_PASS`,
  `STAFF_PASSWORD` and `@falgus`: nothing.
- `mock/server.mjs` is a local stand-in API with sample data in memory. It never touches a database,
  is never imported by app code, and is not in the bundle.

Nothing to rotate on this evidence. If a `.env` ever went to a git remote, rotating the Atlas password
is still worth doing — I can only see this folder, not your git history.
