# Falgu's CRM: product requirements

**Status:** current scope, 29 December 2026. This document describes the product as it is being finished, not an earlier plan. It can be read on its own: where the design specification (`design.md`) disagrees with the server, the server wins and the difference is stated in section 7.

## 1. The problem and who has it

Falgu's Compost (Swadesh Agro Solution Private Limited) sells compost by weight from Bihar. A farmer asks for a quantity and a pickup date, a truck arrives, the load is weighed, money changes hands in parts, and an invoice follows. Three people run this between phone calls, and one of them owns the business.

The work breaks in specific places:

- **Sales commits on the phone and cannot see the outcome.** A quantity and a date are agreed verbally. Whether Operations approved it, changed it, or rejected it lives in a phone call, not in a record.
- **Operations changes the order and the change goes unrecorded.** A load is capped by what the truck can carry, so kg and date change after the farmer agreed. Nobody can say afterwards what was requested, what was approved, and who changed it.
- **Money is remembered, not recorded.** Part payments, payments at the gate, and balances paid days later are held in memory or a notebook. The balance on an order is the number most often wrong.
- **The gate lets trucks out on trust.** A guard has no way to check that the truck at the gate is the truck for that order, or that the farmer sent it.
- **Invoices are made late and by hand.** The bill should follow the pickup, not the week after.
- **The farmer cannot see what he owes.** He gets a phone call, or nothing.

The people who carry this:

| Who | What they need | Where they work |
|---|---|---|
| Sales staff | Register farmers, place orders, see what was approved, send the farmer a message | Their own phone, standing, between calls |
| Operations staff | Review, approve or reject, change kg and date, assign the truck, record money, release the load at the gate | The yard and the gate, phone in hand |
| The owner (Admin) | See everything, control who has a login, set the price, know who did what | Phone, and a desktop |
| The gate guard | Check one truck against one order, without a login | The gate |
| The farmer | Know what was approved, the pickup token, the balance, and get the bill | WhatsApp |

The constraint that shapes every decision: mid-range Android phones, patchy 4G, one hand, sunlight, and two staff members who will not learn a complicated app.

## 2. Roles and what each can do

Roles are carried by the login itself. One login screen serves everyone, and the login ID is the person's 10-digit mobile number.

| Capability | Sales | Operations | Admin | Guard (no login) |
|---|---|---|---|---|
| Sign in | Yes | Yes | Yes | No |
| See orders | Only the ones they created | Current orders only: to approve, approved, picked with money still due, and today's pickups | All | One order, by token |
| Register a farmer | Yes | No | No (read-only on records) | No |
| Create an order | Yes | No | No | No |
| Approve or reject | No | Yes | No | No |
| Change kg, rate, pickup date, note | No | Yes | No | No |
| Assign vehicle and driver | No | Yes | No | No |
| Record a payment | No | Yes | No | No |
| Confirm pickup | No | Yes | No | No |
| Cancel | Yes, while requested | Yes, while requested or approved | No | No |
| Gate pass and token | Yes, view | Yes | Yes, view | No |
| Send WhatsApp message | Yes | Yes | Yes | No |
| Open or email the invoice | Yes, once picked up | Yes | Yes, view | No |
| Audit log | No | Their orders' activity | Full log | No |
| Manage logins | No | No | Yes | No |
| Price and business settings | No | No | Yes | No |
| Dashboard and reports, any period | No | No | Yes | No |

Admin is deliberately narrower than the server allows: Admin sees everything and decides the settings, but does not approve, reject, edit records, take money or release a truck. That separation is the point of the role.

## 3. Flows end to end

Each flow lists what the person does and what the system records. Errors that the build must handle are named, because they are the parts that get skipped.

### 3.1 Register a farmer

1. Sales opens Farmers and taps Add farmer.
2. Enters the mobile number first. The app checks the loaded register as the number is typed.
3. If the number is already registered, the app shows that farmer and offers to open the existing record instead of saving a duplicate. The server also refuses duplicates and returns the existing farmer.
4. Enters name, then village and district under More details.
5. Saves. The farmer is available to every sales login from that moment, because the register is shared by mobile number.
6. Recorded: the farmer document, and an activity entry naming the sales person.

Failure states that matter: a duplicate mobile, a mobile that is not 10 digits, and a save attempted offline (blocked, with the reason).

### 3.2 Create an order

1. Sales taps New order and picks the farmer from the register (or adds one).
2. Enters kg, a pickup date and an optional note. The app shows the arithmetic live: kg × the current rate, labelled as an estimate.
3. Reviews the request: farmer, kg, date, note, and one line saying Operations will review and that quantity or date may change.
4. Sends it for approval.
5. Recorded: an order in `requested`, with the farmer's details copied into the order, the rate copied from settings, the amount computed by the server, and an activity entry.

Failure states: kg outside the allowed range, a pickup date in the past, the rate not set yet (orders are blocked until the owner sets a price), and a double tap on send, which must not create two orders.

### 3.3 Approve, with a changed quantity or date

1. Operations opens the order from Home or the orders list.
2. If the quantity or date must change, they edit the order (kg, rate, pickup date, note) before or after approving. The server overwrites the values; it does not keep a second column.
3. Approves. Approval mints the 6-character gate token and stamps who approved and when.
4. The order detail now shows Approved, the token, and a "Changed after approval" banner when an edit happened after approval. History carries the change line with the actor and the time.
5. Recorded: status `approved`, the token, approver and time, and an activity entry per change.

Failure states: approving an order that is no longer `requested` (another person already handled it), and an edit that lands while someone else is approving. The app must show the latest values rather than overwrite silently.

### 3.4 Reject

1. Operations opens a requested order and chooses Reject.
2. Picks or types a reason. Reject is disabled until a reason exists.
3. Confirms in a sheet. The order becomes `rejected` and the reason shows on the order and on the farmer's history.
4. Recorded: status, reason, actor and time.

Rejection is final in this product. There is no undo, and no reopen.

### 3.5 Assign the vehicle and driver

1. On an approved order, Operations chooses Assign vehicle.
2. Enters the vehicle number, driver name and driver mobile. The vehicle number is required; the server rejects an order at pickup without one.
3. Saves. The order now shows the truck and a call button for the driver.
4. Recorded: the vehicle object and an activity entry.

There is no separate "ready for pickup" status. Assigning the vehicle is the preparation step, and pickup is the next one.

### 3.6 Record a payment

1. Operations opens the order and chooses Record payment, at any point from request to after pickup.
2. Enters the amount, a mode (UPI, cash, bank, cheque) and an optional reference.
3. Saves. The order's received and balance figures move immediately, and the payment appears in History with who recorded it.
4. Recorded: a payment document, the running totals on the order, and an activity entry.

Payments are final when recorded. There is no submitted-versus-verified step in this product, and no verification queue. Overpayment is allowed by the arithmetic (the balance can go negative) and is visible as such.

### 3.7 Send the WhatsApp message

1. From an approved or picked-up order, the staff member opens the message.
2. The app shows the message with Hindi lines and English lines beneath. The whole text is editable.
3. The recipient is the farmer's own chat, opened with the text prefilled through `wa.me` and his mobile number.
4. WhatsApp opens and the staff member taps send. The browser cannot send it, and the app does not pretend it did.
5. When the order has been picked up, the message carries the invoice number and a signed link to the PDF that works for 30 days.

Failure states: WhatsApp not opening (offer Copy message), and a message sent while offline (the app cannot confirm anything; it must not claim delivery).

### 3.8 Gate pass and guard scan

1. Approval gives the order a token. The order shows a QR and the token as three characters, a space, three characters.
2. The QR encodes the public gate address for that token, so any phone camera opens the guard view.
3. A guard who is not signed in opens the gate address, scans or types the token, and sees: order number, vehicle number, driver name and driver phone, farmer name, farmer mobile, pickup date, and the state of the order.
4. Nothing else is shown: no quantity, no money, no payment state, no other order detail.
5. The reason for exactly these facts: if a different truck arrives, the guard calls the farmer to confirm he sent it, or calls the driver.
6. A signed-in Operations user scanning the same token lands on the full order, with the pickup action in reach.

Failure states: an unknown token, a token for a rejected or cancelled order, a token already picked up, and a token typed in the wrong case (accepted; the server upper-cases).

### 3.9 Pickup

1. Operations opens the approved order, or arrives from a scan.
2. Enters the kg actually loaded (prefilled with the ordered kg) and confirms the vehicle number.
3. If a balance is still due, the load can still leave, but only on purpose: a reason is required (will pay later, paying at the gate, or other with a note).
4. Confirms pickup. The order becomes `picked`, the amount follows the loaded kg, the invoice is created, and the invoice email is sent.
5. Recorded: status, loaded kg, amount, due at pickup, the credit reason if any, who released it and when, plus the invoice.

Failure states: pickup attempted without a vehicle number, with a balance due and no reason, or twice.

### 3.10 Invoice

1. The invoice is created at pickup, whether or not the order is paid, with a number from the invoice series.
2. Staff can open the PDF, email it again, or share the signed 30-day link on WhatsApp.
3. The PDF is a normal bill, not a tax invoice: business header, invoice number and date, order and pickup facts, farmer block, one item line (kg ordered, kg loaded, rate, amount), totals, a paid or part-paid stamp, the payments made, and a footer. It is generated by the server and is not redesigned.
4. If the amount changes after pickup (an admin correction), the invoice is marked revised and re-emailed.

Failure states: email not set up on the server (the action is disabled with that reason), and an expired invoice link (the link stops working after 30 days and says so).

### 3.11 Cancel

1. Sales can cancel while the order is requested. Operations can cancel while it is requested or approved.
2. A reason is required. The order becomes `cancelled` and the reason shows on the order.
3. Nothing is refunded, because nothing is refunded in this product. If money was received on a cancelled order, it is settled outside the app.

### 3.12 Review the business for a period

1. Admin opens the dashboard, which shows the current month by default.
2. Reads the headline figures: what was billed, what was collected, what is still outstanding.
3. Reads the shapes: money received day by day, orders by status, the farmers carrying the most volume and the most value.
4. Changes the range to last month, or to any from and to date, and the same figures and charts follow.
5. On the reports screen, reads the per-person rows: what each sales person placed, and what each operations person approved, released and collected.
6. Recorded: nothing. These screens read; they never write.

Failure states: a range with no orders shows an empty state rather than a flat zero line, and figures that come from the server's reports endpoint are labelled as such, because a very old range may not match a total computed from the app's own loaded orders.

## 4. Screens and what each is for

| Screen | Route | Who | Purpose | Main action |
|---|---|---|---|---|
| Login | `/login` | Everyone | Get one person in with mobile and password | Sign in |
| Home, Sales | `/` | Sales | What I placed and who owes money | New order |
| Home, Operations | `/` | Operations | What needs me now | Review next order |
| Orders list | `/orders` | Sales, Operations, Admin | The working list, filtered by state | Open an order |
| New order | `/orders/new` | Sales | Farmer, then kg and date, then review | Send for approval |
| Order detail | `/orders/:id` | All three roles | One order: state, money, truck, token, invoice, history, and the actions for this role | Contextual, per role and state |
| Edit order | Overflow on order detail | Operations | Correct kg, rate, date or note | Save |
| Farmers | `/farmers` | Sales, Admin | Find a farmer in seconds | Add farmer |
| Add farmer | `/farmers/new` | Sales | Register once, without duplicates | Save farmer |
| Farmer detail | `/farmers/:id` | Sales, Admin | One farmer's orders and balance | New order |
| Search | `/search` | Sales, Operations, Admin | One box for farmers, orders, tokens, vehicles | Open the result |
| WhatsApp message | `/orders/:id/whatsapp` | Sales, Operations, Admin | Show and edit exactly what the farmer will read | Open in WhatsApp |
| Gate pass | `/pass/:token` | Signed-in staff | The order's physical identity, shareable | Share |
| Public gate view | `/gate`, `/gate/:token` | Guard, no login | Check one truck against one order | None |
| Scan | `/scan` | Operations | Read a pass and open the order | Open the order |
| Pickup | Sheet on order detail | Operations | Loaded kg, vehicle, credit reason | Confirm pickup |
| Audit log | `/activity` | Operations (own orders), Admin (all) | Who did what, when, and why | Filter |
| Users | `/users` | Admin | Create, reset and switch off logins | Add login |
| Price & settings | `/settings` | Admin | Price per kg, limits, invoice details | Save |
| Admin dashboard | `/` (Admin) | Admin | The business for a period: billed, collected, outstanding, daily money, status mix, top farmers | Change the range |
| Reports | `/reports` | Admin | The same figures for any period, plus per-person sales and operations rows | Change the range |
| Profile | `/me` | All three roles | Who am I, language, links, sign out | Sign out |

Three screens are already built and set the quality bar: login, the two homes, and order detail with its approve, reject, vehicle, payment and cancel sheets. Everything else in this table is to be built to the same standard.

## 5. Business rules that must never break

1. One login per person, and the login ID is the 10-digit mobile number. The role comes from the login, not from a picker.
2. Sales sees only its own orders. Operations sees only current orders. Admin sees everything. The server enforces this, and the app must not widen it.
3. An order starts as a request. Only Operations approves or rejects it.
4. Approval mints the token. The token is created once, is unique, and is never regenerated. Before approval there is no pass.
5. Money recorded is final. There is no verification step, and the balance is `amount − paid + refunded`.
6. The amount follows the kg: ordered kg × rate while the order is open, loaded kg × rate once picked up. The server computes it, and the app displays it.
7. A balance never blocks the truck. It requires a reason, which is stored with the release.
8. Nothing is refunded in the app. There is no refund flow and no refund button, whatever the server can technically do.
9. An edit after approval is visible as an edit: a banner on the order and a line in History with the actor and time.
10. The invoice is made at pickup, is a normal bill, and is never redesigned or replaced by an app screen.
11. The gate view shows the truck's identity and the people to call. It never shows quantity or money.
12. The WhatsApp message is opened, not sent. The app never claims a message was delivered.
13. Every date field in the app is the app's own date field, and every money or weight figure uses Indian grouping with tabular numerals.
14. One filled primary button per screen, in the bottom third. On order detail the tab bar is hidden so the action bar owns the bottom.
15. Everything that changes a record needs the network. Offline shows saved data and disables the commit.
16. Dashboard figures are counted, not estimated: totals come from the server's reports endpoint, and any series it does not aggregate is computed from the orders and payments the app already holds and labelled with what it counts. A chart always carries the same numbers as a table.

## 6. Decisions made today

These are the owner's calls. They override the design specification where the two disagree.

1. **Platform:** a plain React + Vite + TypeScript web app, mobile-first, installed on his iPhone as a PWA through Safari's Add to Home Screen. No React Native, no Expo, no TestFlight; iOS developer mode is off.
2. **Desktop:** a real layout with a labelled sidebar rail, not a stretched phone screen.
3. **Components:** shadcn-style primitives on Radix with Tailwind on the product's own tokens. React Bits only for the pickup success animation.
4. **Price:** ₹12 per kg, so a 10 kg bag is ₹120, and the order total is rate × kg. The rate is editable in Price & settings.
5. **Invoice:** exactly as the server generates it today, with the same fields and layout, not redesigned.
6. **Cancel:** a plain cancel with a reason. No refund flow and no refund UI anywhere.
7. **Admin:** sees everything, manages logins by activating and deactivating them, and has the full audit log. Admin cannot approve or reject, and does not edit records.
8. **Public QR scan:** the guard sees order number, vehicle number, driver details, farmer name, farmer mobile and pickup date, and nothing else, so he can call the farmer if a different truck arrives. A signed-in Operations scan opens the full order.
9. **WhatsApp:** the message is fully editable, carries Hindi and English, and opens the farmer's chat with the text prefilled. The browser cannot send it.

10. **Admin dashboard and reports:** Admin gets a real dashboard with charts: total revenue, money coming in day by day, orders by status, the top farmers by volume or value, and a date range for any period. This overrides the design specification's decision to have no charts and no dashboard, which is stated as an override in section 7. Dark mode, illustration, gradients and decorative motion stay out.
Decision 8 needs one server change: the public gate endpoint must also return the full farmer mobile number and the driver's name and phone, and must stop returning quantity, money and payment state.

## 7. Where the design specification and the server disagree

The build follows the server in each case, so these are product facts, not open questions.

| The design specification says | The product does |
|---|---|
| Login with an email and a team picker | One screen, mobile number and password; the login carries the role |
| Gate token of 8 characters shown as two groups of four | 6 characters shown as three and three |
| Payments are submitted, then verified by Operations, with OCR of UPI screenshots | A payment is final when recorded; no verification, no OCR |
| Requested and approved values shown side by side | The server overwrites values on edit; the app shows a "Changed after approval" banner and the change in History |
| A "ready for pickup" step after vehicle assignment | No such status; Operations assigns the vehicle and later confirms pickup |
| Sales can record payments | Only Operations records money; Sales sends WhatsApp, opens the invoice, and can cancel while requested |
| Admin reviews approvals and manages orders | Admin is read-only on records, and manages logins and settings |
| No charts and no dashboard metric grids (decision 8) | Charts are in, on the Admin dashboard and reports screens only. The rest of decision 8 stands: no dark mode, no illustration, no gradients, no decorative motion |

## 8. Deliberately out of scope

- Refunds, in any form, including the server's existing admin-only refund path.
- Payment verification and UPI screenshot OCR.
- Dark mode, illustration, gradients, and decorative animation beyond the single pickup confirmation.
- CSV exports and scheduled report emails. The dashboard and reports screens are in scope; the server's CSV endpoints are not used by the app.
- Notifications, an onboarding carousel, and an account switcher on a shared phone.
- Any native app, App Store or Play Store distribution.
- Editing the invoice layout, or issuing a tax invoice with GST lines beyond what the server already prints.

## 9. How he would know it is done

- He installs it from Safari on his iPhone with Add to Home Screen, and it opens full screen with no browser chrome.
- On his desktop it reads as a proper layout: rail, two columns, a reading column, dialogs.
- He logs in as Sales, Operations and Admin and each one sees only its own actions. Admin has no approve or reject anywhere.
- One real order walks the whole path: created by Sales, approved by Operations with a changed date, a vehicle assigned, a token scanned at `/gate` while signed out showing only the guard facts, a pickup confirmed with part payment and a reason, an invoice opened and emailed, and a WhatsApp message with the invoice link.
- The guard can call the farmer and the driver from the scanned page.
- The audit log shows every one of those steps with the actor and the time, in the same date format as the rest of the app.
- As Admin he opens the dashboard, changes the range to last month, and the totals match the server's reports figures for the same dates. Each chart's table shows the same numbers as its shape.
- Nothing on the server changed except the gate endpoint, and the server's tests pass.
