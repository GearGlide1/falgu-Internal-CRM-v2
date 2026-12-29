# Falgu’s CRM: design.md

**Status:** all screens specified, S01–S28 plus S02a.

---

## 1. Design intent

Falgu’s CRM should feel like a calm ledger that fits in one hand. It is for two staff members who work standing up, between calls with farmers, on mid-range Android phones and patchy 4G. It shows what needs doing, lets them do it, and gets out of the way. Three principles settle arguments:

1. **The next action is obvious.** One filled button, in the bottom third.
2. **Money and truth are never blurred.** Requested is not approved. Submitted is not verified.
3. **Remove before you shrink.** If a screen is crowded, hide or delete. Do not reduce type or spacing.

**Deliberately given up:** charts, dark mode, illustration, gradients, decorative motion, dashboard metric grids and per-status colour coding. None of them helps someone approve an order or check a payment on a phone in sunlight, and each adds weight or noise.

### How the UI/UX principles apply

| Principle | Rule in this app |
|---|---|
| Thumb zone | Primary action and tabs sit in the bottom third. Search fields on tab roots open the keyboard with results above it. |
| Zero-friction entry | Recent farmers, past vehicles, today’s date and last-used district are prefilled or one tap away. |
| Progressive disclosure | Optional fields, history and filters live in disclosures or bottom sheets. |
| Live state visibility | Two persistent indicators (order, payment) and a “Last updated” line when data is cached. |
| Tactile confirmation | 10 ms haptic on commit, 30 ms on scan success, double pulse on failure. |
| Skeletons over spinners | Lists and details use skeletons. A spinner appears only inside a pressed button. |
| Card modularity | One card per group, 1 px border, no shadow. |
| Strict type scale | 8 styles; tabular numerals for money and kg. |
| Intentional colour | About 90% neutral. Navy acts, blue links and selects, green means confirmed. |
| Transparent breakdowns | Total, verified, submitted and balance are separate lines. |
| Friction for high stakes | Confirm sheet for approve, reject, cancel, verify; slide for pickup. |
| Human error states | Say what happened and offer one recovery button. No error codes. |
| Touch targets | Minimum 48 × 48 dp, 8 px between targets. |
| Icon + label | Every tab and navigation control has a text label. |
| Low network | Recently opened orders and passes are readable offline. Commits need a connection. |

---

## 2. Research summary

Evidence is thin. Public material gives little detail on the current slice app’s screens. **O** = observed in a source, **I** = inferred.

| # | Question | Observation | Design rule |
|---|---|---|---|
| 1 | Home | O: slice describes its home as a numpad for an amount or Scan QR [B]. An earlier redesign write-up describes one surface for pay, request and balance [A]. | Home serves the most frequent job, not a summary of everything. |
| 2 | Hierarchy | O (reference image): the score screen has one very large number, then small rows. I: about 3 to 4 sizes per screen. | One large figure per screen at most; 4 type styles maximum. |
| 3 | Navigation | O: animated bottom navigation [A]. I: few tabs; tab count and centre item not verified. | 3 labelled tabs plus 1 centre action. |
| 4 | Density | O (image): wide spacing, few rows per view. | 8 px grid, 20 px gutter, 32 px between sections. |
| 5 | Components | O (image): rounded cards, small outlined buttons, plain list rows with trailing value and chevron. | Rows for lists, cards for groups, pill buttons for actions. |
| 6 | Colour | O: an earlier redesign used one mono-toned hue on home [A]. O (image): brand colour floods splash and cards; content screens are white. | Brand colour carries action and meaning. Content stays neutral. |
| 7 | Motion | O: micro-animations [A]; parallax onboarding illustrations [C]. | Keep short state transitions. Drop parallax and illustration. |
| 8 | Empty, loading, error | Not verified. | Assumption A3. |
| 9 | Step reduction | O: opening straight on the numpad is claimed to save at least 3 taps and 5 seconds per payment [B]. O: the 2026 business app puts balance, quick actions and pending tasks on Home [D]. | Start inside the task. Put pending work on Home. Use sheets for short decisions. Prefill. |
| 10 | Language | O: lowercase brand voice; short, casual release notes [D]. | Short plain sentences, sentence case (not lowercase). |

**Sources**

- [A] [Design Bootcamp: slice gamification and UI changes](https://medium.com/design-bootcamp/slice-vs-superrrrrrrrrrrr-slice-ft-gamification-e4fe9c54a717) (about May 2024)
- [B] [slice company page on LinkedIn](https://in.linkedin.com/company/sliceit) (about late 2024)
- [C] [60fps: slice interaction](https://60fps.design/apps/slice) (undated)
- [D] [slice business on the App Store](https://apps.apple.com/in/app/slice-zero-fee-current-account/id6760297353) (version notes, 2026; a sister app, not the consumer app)
- Reference image supplied with the brief (undated; appears to show the earlier credit-card era)

**Assumptions**

- A1. The owner’s reference means restraint, large figures and short flows, not slice’s current pixel layout.
- A2. Spacing and type values here are Falgu’s choices, not measurements of slice.
- A3. Empty, loading and error patterns follow general mobile practice.
- A4. The reference image may not match today’s app.

---

## 3. Foundations

### Colour

| Token | Hex | Its one job |
|---|---|---|
| `surface.page` | #F7F6F4 | Screen background |
| `surface.card` | #FFFFFF | Cards, sheets, inputs (never behind the whole page) |
| `surface.fill` | #F0EEE9 | Section fills, disabled fields, skeletons |
| `text.primary` | #1F1E1B | Body text and values |
| `text.secondary` | #5C5A55 | Labels and supporting facts |
| `text.tertiary` | #6E6B64 | Timestamps and hints |
| `text.inverse` | #FFFFFF | Text on navy, green or danger |
| `border.subtle` | #E5E2DB | Dividers, card edges |
| `border.strong` | #8F8B82 | Input outlines |
| `action.primary` | #003C64 | Primary button, headings |
| `action.pressed` | #002B48 | Pressed primary |
| `accent.blue` | #1E79C0 | Focus ring, selection, active tab |
| `accent.blueText` | #17649F | Links and tertiary buttons |
| `accent.blueTint` | #E8F1F8 | Selected and tonal background |
| `success.text` | #4C7D3D | Verified money, approval |
| `success.mark` | #5E9341 | Success icons and dots (not text) |
| `success.tint` | #EDF3EA | Success banner |
| `warning.text` | #7A5300 | Needs a look |
| `warning.tint` | #FBF1DC | Warning banner |
| `danger.text` | #A8322A | Reject, cancel, errors |
| `danger.tint` | #FAEAE8 | Error banner |
| `info.text` | #17649F | Neutral notices |
| `info.tint` | #E8F1F8 | Notice background |

**Rules**

- One screen uses neutrals, navy, and at most 2 of blue, green, warning, danger.
- Blue means “selected or tappable”. Green means “confirmed by Operations” or “done”.
- Submitted money, requested values, headings and row icons are never green.
- Status is always word plus shape, never colour alone.
- No gradients.

### Type

**Noto Sans**, with **Noto Sans Devanagari** for Hindi: one design across both scripts, readable at small sizes. Fallback: `"Noto Sans", "Noto Sans Devanagari", system-ui, sans-serif`. Bundle the fonts so they do not depend on the network.

| Style | Size / line (px) | Weight | Tracking (px) | Use |
|---|---|---|---|---|
| `display.money` | 36 / 44 | 600 | -0.5 | The one hero figure |
| `title.screen` | 22 / 30 | 600 | -0.2 | App bar title, sheet title |
| `title.section` | 17 / 24 | 600 | 0 | Section and card headings |
| `body` | 16 / 24 | 400 | 0 | Text and inputs |
| `body.strong` | 16 / 24 | 600 | 0 | Row titles, row amounts and kg |
| `label` | 14 / 20 | 500 | 0 | Field labels, chips, status |
| `caption` | 12 / 18 | 400 | 0.1 | Timestamps, tabs, hints |
| `button` | 16 / 20 | 600 | 0.1 | Buttons |

Money and quantity always use `font-variant-numeric: tabular-nums lining-nums`, right aligned in rows. Format: `₹1,25,000` (paise only if non-zero: `₹1,25,000.50`) and `2,500 kg`. Dates: `29 Dec 2026`; lists may show `Today`, `Tomorrow`, `29 Dec`. Hindi lines get 1.6 line height.

### Spacing

Base unit 4 px. Scale: 4, 8, 12, 16, 20, 24, 32, 48.

| Use | Value |
|---|---|
| Screen gutter | 20 (16 at 360 px width) |
| Between sections | 32 |
| Card padding | 16 |
| Label to field | 8 |
| Between fields | 16 |
| Above the primary button | 24 minimum |
| Below the primary button | 16 + safe area |

### Shape

| Radius | Job |
|---|---|
| 999 | Anything you press to act or filter: buttons, chips |
| 16 | Containers: cards, gate pass |
| 24 (top) | Things that rise: sheets |
| 12 | Things you fill: inputs, segmented control |
| 50% | Avatar |

### Elevation

Only floating things cast shadows.

| Element | Shadow |
|---|---|
| Bottom sheet, dialog | `0 -4px 24px rgba(0,30,50,0.12)` with scrim `rgba(0,30,50,0.40)` |
| Toast | `0 4px 12px rgba(0,30,50,0.16)` |
| Sticky action bar with content beneath | 1 px top `border.subtle`, no shadow |
| Cards, rows, buttons | None |

### Grid and breakpoints

| Width | Layout |
|---|---|
| 360–599 | One column, full-width buttons |
| 600–1023 | One centred column, 560 max |
| 1024+ | 80 px labelled rail replaces tabs; list 400 px plus detail 640 px; sheets become 480 px dialogs |

### Icons

Lucide, 1.75 px stroke. 20 px in rows and buttons, 24 px in app bar and tabs, 48 px in empty states. No icons beside section headings, field labels or amounts.

### Motion

| Change | Duration | Easing |
|---|---|---|
| Press | 80 ms | linear |
| Toast, chip, disclosure | 160 ms | `cubic-bezier(0.2,0,0,1)` |
| Sheet in / out | 240 / 180 ms | `cubic-bezier(0.2,0,0,1)` / `cubic-bezier(0.4,0,1,1)` |
| Page push | 220 ms | `cubic-bezier(0.2,0,0,1)` |

Never animate amounts counting up, status colours, list entrance or anything on the scanner. No bounce. With reduced motion, all transitions become an 80 ms fade or none.

### Density limits

| Limit | Maximum |
|---|---|
| Content blocks above the fold at 390 × 844 (excluding app bar and tabs) | 6 |
| Filled primary buttons | 1 |
| Visible secondary plus tertiary actions | 3 (rest in overflow) |
| Rows before a section break or “View all” | 5 (full list screens are exempt) |
| Type styles per screen | 4, plus `button` and tab captions |

---

## 4. Components

Shared states: **pressed** darkens the background one step; **focused** shows a 2 px `accent.blue` ring offset 2 px; **disabled** uses `surface.fill` with `text.tertiary` and states the reason nearby. A dash means the state does not apply.

| Component: purpose | Anatomy and size | Pressed / focused / disabled | Loading / error / selected | Do not use when |
|---|---|---|---|---|
| App bar: orientation | Back, title, up to 2 actions (search, avatar) or overflow; 56 | Shared / shared / – | Title skeleton / – / – | On splash, carousel |
| Primary button: the one action | Pill, verb label; 52 | #002B48 / ring / shared | Spinner, width fixed, taps blocked / toast or banner / – | A second one is visible |
| Secondary button | Pill, 1 px `action.primary` outline; 48 | Fill / ring / shared | Spinner / – / – | It is the main action |
| Tonal button | Pill, `accent.blueTint`; 48 | Darker tint / ring / shared | Spinner / – / – | Destructive work |
| Destructive button | Outline `danger.text`; filled only in confirm | Shared / ring / shared | Spinner / banner / – | Reversible actions |
| Text field | Label above, 52 box | Border 2 px blue on focus / same / fill | Trailing spinner / red border and message / – | Choosing from under 4 options |
| Select | Field with chevron, opens sheet; 52 | Shared / ring / shared | Skeleton options / message / check mark | 2–3 options |
| Date field | Quick chips plus “Pick date” calendar sheet; 48 | Shared / ring / shared | – / message / blue tint | Display only |
| Quantity field (stepper) | − value kg +; 56; step 100 kg; value typeable | Shared / ring / min reached | – / message / – | Money |
| Segmented control | 2–3 equal parts; 48 | Shared / ring / shared | – / message below / white fill, blue text | More than 3 options |
| Filter chip | Pill; 36 visual, 48 target | Shared / ring / shared | – / – / blue tint and check | Primary actions |
| Status indicator: order lifecycle | Shape icon plus word; 24. Open: ring. In progress: half. Done: green check. Rejected or cancelled: red cross | – / – / – | Skeleton / – / – | Payment status |
| Payment indicator | `₹` plus word: Pending, Partially paid, Fully paid (green); 24 | – / – / – | Skeleton / – / – | Unverified money |
| Card: group facts | 16 padding, 1 px border | If tappable / ring / – | Skeleton / inline retry / blue border | A single line of text |
| List row | Title, one support line, trailing value; min 72 | Fill / ring / fill | Skeleton / – / blue tint | Editing fields |
| Avatar: identify person | Initials; 40 | Shared / ring / – | Fill / – / blue ring | Decoration |
| Skeleton | Blocks matching content, static `surface.fill` | – | – | Waits under 300 ms |
| Toast: result | Bottom, above actions; 48; 4 s (6 s with Undo) | Undo pressed / ring / – | – / – / – | Errors needing action |
| Banner: persistent condition | Tint, text, 1 action | Shared / ring / – | – / danger variant / – | Success of a single tap |
| Bottom sheet: short decision | Handle, title, content, action; max 90% height | – / trapped focus / – | Skeleton / inline banner / – | More than 5 inputs |
| Confirm dialog | Title as question, consequence, 2 buttons; 320 wide | Shared / ring / shared | Button spinner / inline / – | Anything undoable |
| Empty state | 48 icon, 1 sentence, optional action | – | – / retry variant / – | Still loading |
| Timeline | Dot, event, actor, time; diffs expand | Row / ring / – | Skeleton / retry / expanded | Editing history (never) |
| Comparison | Columns “Requested” and “Approved”; changed rows show `+500 kg` and reason | Editable cell / ring / read-only for Sales | Skeleton / cell message / changed row marked “Changed” | Before any request exists |
| Token block | 8 characters as `XXXX XXXX`, `display.money`, copy | Copy / ring / – | Skeleton / – / – | Before approval |
| Gate pass | Token, QR 220 × 220 with white quiet zone, facts, Hindi then English | – | Skeleton / retry / – | Before Ready for Pickup unless state is labelled |
| Sticky action bar | Primary, optional one secondary above; 84 + safe area | Per button | Per button / banner above / – | No action is available |
| OCR input | Text field plus flag: “Check this” (amber), “Not found” (empty), none when confident | Shared | Skeleton while reading / message / – | Manually typed values |
| Check row: confirm a match | Fact plus 24 checkbox; min 56 | Fill / ring / shared | – / – / green check | Settings or filters |
| Chat bubble: message preview | White card, radius 16, max 320; Hindi then English; time omitted | – / ring on editable note / – | Skeleton / banner / – | Real conversations |
| Result group: search | Section title, up to 5 rows, “View all” | Row states | Skeleton / retry / – | A single record type |
| Slide to confirm: pickup only | 56 track, thumb 48 | Drag / Enter opens confirm dialog / shared | Spinner / snaps back / – | Anything else |

---

## 5. Navigation model

| Role | Tab 1 | Tab 2 | Centre | Tab 3 |
|---|---|---|---|---|
| Sales | Home (S05) | Orders (S12) | New order (S09) | Farmers (S06) |
| Operations | Home (S04) | Orders (S12) | Scan (S23) | Farmers (S06) |

- **Centre button:** filled only when it is the screen’s primary action; otherwise tonal. On Farmers it is hidden and “Add farmer” is primary.
- **Secondary destinations:** avatar opens S28, which leads to account switch (S03) and, for Operations, the audit log (S26). The search icon on tab roots opens S27.
- **Swipe:** horizontal swipe changes tabs on tab roots only. Disabled on forms, sheets, scanner, detail screens and whenever input is unsaved.
- **Sheet:** 5 inputs or fewer, or a short confirmation (S03, S15, S16, S21). **Page:** reading and longer forms. **Full screen:** scanner, gate pass QR, proof image.
- **Back:** closes keyboard, then sheet, then page. Unsaved input asks “Discard changes?”. After a commit, back never returns to the submitted form.
- **Depth:** from any tab, pending approvals, unverified payments, search, scan and new order are 1 tap. Farmer and order detail are 1 to 2 taps.
- **Role switch:** S03 requires the other account’s password. It clears the back stack, drafts and cached role-restricted data, then opens that role’s Home. The role name always shows under the Home title.

---

## 6. Screen specifications

**Common states, unless a screen says otherwise.** Loading: skeleton in the final layout. Offline: banner “No internet. Showing saved data from 10:42.”; commit buttons disabled; typed input is kept while the screen is open. Error: “Couldn’t load this.” with **Try again**. Success: toast. Permission-denied: a restricted route shows “Only Operations can do this.” with **Go to Home**; restricted controls are not rendered at all.

### S01 · Splash
**Route and role.** `/` · both.
**Purpose.** Hold the screen while the session resolves.
**Information hierarchy.** 1: logo. 2: wordmark, tagline. 3: version.
```
[ space ]
[ logo 96 px ]
[ wordmark ]
[ existing tagline ]
[ space ]
[ version, caption ]
```
**Primary action.** None while loading (the one exception; there is nothing to decide). On failure, **Try again**.
**Secondary and tertiary.** None.
**States.** Loading: static mark. Empty: no session goes to S02. Error: message and retry. Offline: saved session opens Home with offline banner; otherwise “Connect to sign in.” Success: route by role. Permission: –.
**Data.** Version `v1.2.3`.
**Changed.** No forced delay.

### S02 · Login
**Route and role.** `/login` · both.
**Purpose.** Get one of two staff members in.
**Information hierarchy.** 1: Sign in. 2: email, password. 3: keep signed in.
```
[ small logo ]
[ "Sign in" ]
[ email ]
[ password + Show ]
[ keep me signed in ]
[ sticky: Sign in ]
```
**Primary action.** **Sign in**.
**Secondary and tertiary.** Show/Hide password.
**States.** Loading: button spinner. Empty: button disabled with “Enter email and password”. Error: “Email or password is wrong.” or “Couldn’t reach the server. Try again.” Offline: banner, button disabled. Success: first time to S02a, then Home. Permission: –.
**Data.** Email; masked password.
**Changed.** Single column, no decoration.

### S02a · First-run carousel
**Route and role.** `/welcome` · both, once per account.
**Purpose.** Teach the rules of the app once.
**Information hierarchy.** 1: card sentence. 2: position 1 of 3.
```
[ Skip, top right ]
[ 48 px icon ]
[ title ]
[ one sentence ]
[ dots ]
[ sticky: Next / Get started ]
```
Cards: “One order, one identity.” · “Sales creates. Operations approves.” · “Scan at the gate.”
**Primary action.** **Next**, then **Get started**.
**Secondary and tertiary.** **Skip**; swipe.
**States.** Content is bundled, so loading, empty, error and offline do not apply. Success: Home. Permission: –.
**Data.** Three fixed cards.
**Changed.** Text and icon only.

### S03 · Account switcher
**Route and role.** Sheet from S28 · both.
**Purpose.** Move between accounts on a shared phone.
**Information hierarchy.** 1: who is signed in. 2: the other account. 3: sign out if already provided.
```
[ "Accounts" ]
[ avatar · Sales Admin · Current ✓ ]
[ avatar · Operations Admin ]
[ password, appears on selection ]
[ Switch account ]
```
**Primary action.** **Switch account**, shown after picking the other account.
**Secondary and tertiary.** Close.
**States.** Loading: button spinner. Empty: –. Error: “Password is wrong.” Offline: “Switching needs internet.” Success: other role’s Home, toast “Signed in as Operations Admin”. Permission: password required.
**Data.** Name, role, email.
**Changed.** A sheet, with no separate login trip.

### S04 · Operations dashboard
**Route and role.** `/home` · Operations.
**Purpose.** Answer “what needs me now”.
**Information hierarchy.** 1: pending approvals. 2: unverified payments, today’s pickups. 3: recent activity.
```
[ "Today" · Operations · search · avatar ]
[ "3 orders to approve" + up to 3 rows ]
[ "2 payments to verify ₹85,000" row ]
[ "4 pickups today" row ]
[ Recent activity, 3 rows ]
[ sticky: Review next order ]
[ tabs, Scan tonal ]
```
**Primary action.** **Review next order** (oldest pending), because approval blocks everything after it. With no pending orders: **Verify next payment**; with neither, the centre Scan becomes filled.
**Secondary and tertiary.** Rows open items; “View all” opens filtered S12, or S26 for activity.
**States.** Empty: “Nothing waiting. 4 pickups today.” Others common. Permission: Sales never reaches this route.
**Data.** Counts; `2,500 kg`; `₹85,000` labelled “submitted, not verified”; relative time.
**Changed.** Metric tiles and competing quick actions removed.

### S05 · Sales dashboard
**Route and role.** `/home` · Sales.
**Purpose.** Answer “what did I create and who owes money”.
**Information hierarchy.** 1: balance to collect. 2: farmers who owe, my recent orders. 3: recent farmers.
```
[ "Today" · Sales · search · avatar ]
[ ₹2,40,000 to collect (verified basis) ]
[ 3 balance rows + View all ]
[ My recent orders, 3 rows ]
[ Recent farmers, 3 rows ]
[ tabs, New order filled ]
```
**Primary action.** **New order** in the centre: the most frequent creation task, always under the thumb.
**Secondary and tertiary.** Rows open S13 or S08.
**States.** Empty: “No orders yet. Tap New order to start.” Permission: no Operations controls.
**Data.** Rupees; farmer, village, order ID, status, date.
**Changed.** Duplicate “New order” card removed.

### S06 · Farmers directory
**Route and role.** `/farmers` · both.
**Purpose.** Find a farmer in three seconds.
**Information hierarchy.** 1: search. 2: name, village, balance. 3: filter.
```
[ "Farmers" · search all · avatar ]
[ search farmers: name, mobile, village ] [ Filter ]
[ row: avatar · name / village · mobile   ₹ balance ]
[ ...rows ]
[ sticky: Add farmer ]
[ tabs ]
```
**Primary action.** **Add farmer**.
**Secondary and tertiary.** Filter sheet (existing farmer filters only); row opens S08.
**States.** Empty register: “No farmers yet.” No match: “No farmer found for ‘…’.” with Add farmer. Offline: searches saved rows and says so.
**Data.** Name, village, 10-digit mobile as `98765 43210`, balance `₹12,500` or “Nothing due”.
**Changed.** Farmer search stays local; everything else is in S27. Contact buttons removed from rows.

### S07 · Add farmer
**Route and role.** `/farmers/new` · both.
**Purpose.** Register once, without duplicates.
**Information hierarchy.** 1: mobile and name. 2: village, block, district. 3: the rest.
```
[ "Add farmer" ]
[ mobile ]  → live duplicate card here
[ name ]
[ village ]
[ More details ▾: alternate, block, district, PIN, land, rooms, notes ]
[ sticky: Save farmer ]
```
**Primary action.** **Save farmer**.
**Secondary and tertiary.** On duplicate: **Open existing farmer** (from S09: **Use this farmer**).
**States.** Loading: spinner in mobile field. Empty: mobile autofocused. Duplicate: warning card with name and village, Save disabled. Error: inline under field, scroll to first. Offline: Save disabled because the duplicate check cannot run. Success: “Farmer saved”; returns to S10 if started from an order, else S08. Permission: –.
**Data.** Required: name, village, mobile. Everything else optional. Duplicates are detected by mobile number only. Mobile and alternate (10 digits), PIN (6 digits), land and rooms (existing units); district prefills with the last one used.
**Changed.** Mobile moved first; optional fields folded.

### S08 · Farmer detail
**Route and role.** `/farmers/:id` · both.
**Purpose.** Everything about one farmer.
**Information hierarchy.** 1: outstanding balance. 2: identity, totals. 3: tabs and activity.
```
[ back · name · overflow ]
[ village · mobile · Call ]
[ ₹ outstanding ]
[ total orders · total kg · verified paid ]
[ Orders | Payments | Details ]
[ rows ]
[ Activity ▸ ]
[ sticky (Sales): New order ]
```
**Primary action.** Sales: **New order**, farmer preselected. Operations: **Open active order** (most urgent open order); if none, no sticky bar.
**Secondary and tertiary.** Call; Edit farmer in overflow (Operations only).
**States.** Empty tabs: “No orders yet.” / “No payments yet.” Permission: Operations sees full audit entries with field diffs; Sales sees the activity allowed by the existing app.
**Data.** Balance, kg, order history, payments tagged Submitted, Verified or Rejected, address, land, rooms, notes.
**Changed.** Balance promoted; details behind a tab.

### S09 · Order step 1: farmer
**Route and role.** `/orders/new/farmer` · Sales.
**Purpose.** Start from the register.
**Information hierarchy.** 1: search. 2: recent farmers. 3: full list.
```
[ close · "Who is ordering?" · 1 of 3 ]
[ search, focused ]
[ Recent, 3 rows ]
[ All farmers ]
[ sticky: Add farmer ]
```
**Primary action.** **Add farmer**, the only route when no one matches. Tapping a row selects and advances without a Next button.
**Secondary and tertiary.** Close.
**States.** Empty: “No farmers yet.” No match: typed mobile carries into S07. Offline: saved list; order cannot be sent until online. Permission: Operations sees the denied state.
**Data.** Name, village, mobile, balance.
**Changed.** Select-then-Next collapsed into one tap.

### S10 · Order step 2: details
**Route and role.** `/orders/new/details` · Sales.
**Purpose.** Capture what the farmer asked for.
**Information hierarchy.** 1: quantity. 2: date, grade, vehicle. 3: notes.
```
[ back · farmer name · 2 of 3 ]
[ quantity − kg + ]
[ date: Tomorrow | In 3 days | Pick ]
[ grade ]
[ vehicle requirement ]
[ Add remarks ▾ ]
[ live summary line ]
[ sticky: Review order ]
```
**Primary action.** **Review order**.
**Secondary and tertiary.** Back keeps input.
**States.** Loading: grade options skeleton. Empty: nothing preselected for quantity, date or grade. Error: “Enter quantity.”, “Choose a date from today.” Offline: banner; input kept. Success: S11.
**Data.** `2,500 kg`, date, existing grade and vehicle options.
**Changed.** Chips replace calendar for common dates.

### S11 · Order step 3: review
**Route and role.** `/orders/new/review` · Sales.
**Purpose.** Show what is being sent, as a request.
**Information hierarchy.** 1: quantity and date requested. 2: farmer, grade, vehicle. 3: what happens next.
```
[ back · "Check request" · 3 of 3 ]
[ 2,500 kg requested · date ]
[ farmer card ]
[ grade · vehicle · remarks ]
[ "Operations will review. Quantity or date may change." ]
[ sticky: Send for approval ]
```
**Primary action.** **Send for approval**; the words prevent it reading as a confirmed order.
**Secondary and tertiary.** Tap any fact to return to it.
**States.** Loading: button spinner. Empty: –. Error: banner, nothing lost, retry. A retry must not create a second order. Offline: disabled. Success: S13 with “Sent for approval”.
**Data.** Farmer, requested values, remarks.
**Changed.** No second confirm dialog.

### S12 · Orders list
**Route and role.** `/orders` · both.
**Purpose.** The working list.
**Information hierarchy.** 1: status tab. 2: farmer, kg, date. 3: vehicle, payment, filters.
```
[ "Orders" · avatar ]
[ search ] [ Filter ]
[ All 24 | Pending 3 | Approved 5 | Vehicle 2 | Ready 4 | Done | Rejected | Cancelled ]  (scrolls)
[ card: name            2,500 kg
        date · vehicle · Adjusted
        status        payment ]
[ tabs ]
```
**Primary action.** Sales: **New order** (centre). Operations: tap a card; no extra button.
**Secondary and tertiary.** Filter sheet: status, pickup date, payment status, vehicle.
**States.** Empty: “No pending orders.” Filtered empty: **Clear filters**. Permission: same list, different detail route.
**Data.** Order ID, farmer, approved kg and date (requested until approved), vehicle number, both indicators, “Adjusted” marker.
**Changed.** One line of chips replaces stacked filter controls.

### S13 · Order detail, Sales
**Route and role.** `/orders/:id` · Sales.
**Purpose.** Answer the farmer’s phone call.
**Information hierarchy.** 1: order status, quantity, date. 2: comparison, payment. 3: vehicle, pass, timeline.
```
[ back · order ID ]
[ farmer · Call ]
[ status ]  [ payment ]
[ 3,000 kg · pickup date ]
[ Requested | Approved + reason ]
[ total / verified / submitted / balance ]
[ vehicle · driver ▸ ]
[ gate pass ▸ ]
[ timeline ▸ ]
[ sticky: context action; secondary WhatsApp ]
```
**Primary action.** **Record payment** while a balance remains; otherwise **Send WhatsApp** once approved; otherwise **Share gate pass** if available. Before approval with nothing to pay: no button.
**Secondary and tertiary.** WhatsApp, view and share pass.
**States.** Before approval: Approved column reads “Waiting”. Rejected: banner with reason and Sales note. Cancelled: banner, no payment button unless the current app allows it. Permission: no approve, reject, modify, cancel, vehicle, verify or driver-payment controls in any state.
**Data.** Both value sets, change history, four money lines, token after approval.
**Changed.** One contextual button replaces a row of actions.

### S14 · Order detail, Operations
**Route and role.** `/orders/:id` · Operations.
**Purpose.** Review, decide, record.
**Information hierarchy.** 1: the comparison. 2: farmer balance, checklist. 3: history, timeline.
```
[ back · order ID · overflow ]
[ farmer · village · Call ]
[ status ]  [ payment ]
[ comparison
    Quantity  2,500 kg | [2,500 kg ✎]
    Date      2 Jan    | [2 Jan ✎]
    Grade, vehicle need, remarks (request) ]
[ reason chips + note, appears only if changed ]
[ checklist: Approval · Vehicle · Driver · Payment ]
[ money lines ]
[ Farmer history ▸ ]  [ Timeline ▸ ]
[ sticky: next action; Reject as text (pending only) ]
```
**Primary action**, by status:

| Status | Button |
|---|---|
| Pending Approval (or Created) | Review approval → S16 |
| Approved | Assign vehicle → S20 |
| Vehicle Assigned | Mark ready for pickup |
| Ready for Pickup | Scan gate pass → S23 |
| Completed | Send WhatsApp |
| Rejected, Cancelled | None |

**Secondary and tertiary.** Reject (pending). Overflow: Modify, Cancel (with reason and confirm), WhatsApp, gate pass, driver payment, full audit log.
**States.** Conflict: “This order changed. Review the latest values.” and reload, never overwrite. Mark ready with a missing field: disabled, with “Add driver mobile”. Submitted payment: warning row “₹20,000 to verify” → S19. Permission: Sales uses S13.
**Data.** Original request (read-only), approved values, reasons, appended change history, actor, time, field diffs, token.
**Changed.** Approve, reject, assign and verify no longer compete; edit happens inline.

### S15 · Reject order
**Route and role.** Sheet from S14 · Operations.
**Purpose.** Record why, in usable words.
**Information hierarchy.** 1: reason. 2: note to Sales. 3: notify toggle.
```
[ "Reject this order?" ]
[ farmer · 2,500 kg · date ]
[ reason select ]
[ note to Sales ]
[ notify Sales ◯ ]
[ Reject order ]
[ Keep order ]
```
**Primary action.** **Reject order** (danger fill).
**Secondary and tertiary.** **Keep order**.
**States.** Loading: spinner. Empty: disabled until reason chosen. Error: banner in sheet. Offline: disabled. Success: toast “Order rejected · Undo” for 6 s; the server commits after the window, or records both rejection and reversal. Never erase an audit event. Permission: Operations only.
**Data.** Reason, note, toggle.
**Changed.** Sheet instead of page.

### S16 · Approve confirmation
**Route and role.** Sheet from S14 · Operations.
**Purpose.** One confirmation before the irreversible part.
**Information hierarchy.** 1: what changes. 2: reason. 3: consequence.
```
[ "Approve order?" ]
[ 2,500 → 3,000 kg ]
[ 2 Jan → 5 Jan ]
[ reason ]
[ "A permanent gate pass token will be created." ]
[ Approve order ]
[ Go back ]
```
**Primary action.** **Approve order**.
**Secondary and tertiary.** **Go back**.
**States.** No change: “Approving as requested.” Loading: spinner; block double taps. Empty: –. Error: stay open; check whether a token was already minted before retrying. Offline: disabled. Success: S14 shows Approved and token, with **Send WhatsApp** offered in a banner; main button becomes Assign vehicle.
**Data.** Diff, reason, token after success.
**Changed.** One sheet, no success page.

### S17 · Record payment
**Route and role.** `/orders/:id/payment` · both.
**Purpose.** Record what was actually paid.
**Information hierarchy.** 1: amount. 2: balance, method, proof. 3: date, other attachments.
```
[ back · "Record payment" ]
[ total · verified · submitted · balance ]
[ Advance | Full ]
[ amount received ₹ ]
[ method: UPI | other existing methods ]
[ date: Today ▾ ]
[ Add UPI screenshot ]
[ Add attachment ]
[ "Counts after Operations verifies." ]
[ sticky: Submit for verification ]
```
**Primary action.** **Submit for verification**.
**Secondary and tertiary.** Attach files.
**States.** Full prefills balance minus pending submitted money. Empty: disabled, “Enter amount”. Error: zero rejected; over-balance warns. UPI without screenshot: “Add the screenshot to continue.” Offline: disabled, input kept. Success: “Submitted, not verified yet”.
**Data.** Rupees, date, method, files.
**Changed.** Advance, UPI and today are defaults.

### S18 · UPI screenshot and OCR review
**Route and role.** Full screen from S17 · both.
**Purpose.** Read the proof; a person confirms it.
**Information hierarchy.** 1: flagged fields. 2: preview. 3: other fields.
```
[ back · "Check screenshot" ]
[ preview 160 px, tap to zoom · Replace ]
[ duplicate warning, if any ]
[ amount ]
[ UTR ]
[ transaction ID ]
[ date ]
[ payer name ]
[ sticky: Use these details ]
```
**Primary action.** **Use these details**. This fills S17; it does not verify.
**Secondary and tertiary.** Replace image; **Type manually**.
**States.** Empty: upload tile. Loading: field skeletons, “Reading screenshot”. Error: “Couldn’t read it. Type the details.” Offline: image held on screen; reading and upload wait. Duplicate UTR or ID: warning naming the order; keep the existing app’s block-or-warn rule. Amount differs from S17: show both and ask which to use.
**Data.** Five editable fields with confidence flags.
**Changed.** Flags only where attention is needed.

### S19 · Payment verification
**Route and role.** `/payments/:id/verify` · Operations.
**Purpose.** Turn “he says he paid” into “we checked”.
**Information hierarchy.** 1: submitted amount. 2: proof and cross-checks. 3: note.
```
[ back · farmer · order ID ]
[ ₹20,000 submitted ]
[ proof, tap to zoom ]
[ checks: amount ✓ · date ✓ · UTR unused ✓ · payer ! ]
[ mismatch banner ]
[ Add note ▾ ]
[ balance now → after ]
[ sticky: Verify ₹20,000; Reject payment ]
```
**Primary action.** **Verify ₹20,000**, then a confirm sheet, because it changes the balance.
**Secondary and tertiary.** **Reject payment** (reason and confirm).
**States.** No proof (non-UPI): “No attachment.” Offline: disabled. Already handled: show who and when. Success: green “Verified”; payment status recalculates. Permission: Operations only.
**Data.** Amount, method, date, UTR, ID, payer, submitter, time.
**Changed.** Proof and checks on one screen.

### S20 · Vehicle and driver
**Route and role.** `/orders/:id/vehicle` · Operations.
**Purpose.** Put a truck and named driver behind the pass.
**Information hierarchy.** 1: vehicle number, driver name, mobile. 2: schedule. 3: capacity, owner, licence, driver payment.
```
[ back · "Vehicle and driver" · 3,000 kg ]
[ recent vehicles, chips ]
[ vehicle number ]
[ type ]
[ driver name ]
[ driver mobile ]
[ schedule, prefilled with approved date ]
[ More details ▾: capacity, owner, licence ]
[ Driver payment ▸ ]
[ sticky: Assign and mark ready; Save only ]
```
**Primary action.** **Assign and mark ready**. It writes both status changes and both audit events.
**Secondary and tertiary.** **Save only** (stops at Vehicle Assigned); driver payment.
**States.** Capacity below load: warning. Missing required: primary disabled with the field named; Save only follows the current app’s assignment rules. Offline: disabled. Success: S22. Permission: Operations only.
**Data.** `BR 02 AB 1234`, mobile, kg, date.
**Changed.** Past vehicle autofills its details.

### S21 · Driver payment
**Route and role.** Sheet/page `/drivers/:id/payment` · Operations.
**Purpose.** Know whether the driver was paid.
**Information hierarchy.** 1: status and amount. 2: date, mode. 3: history.
```
[ driver · vehicle · order ID ]
[ amount ₹ ]
[ Unpaid | Paid ]   (use existing status values)
[ date ] [ mode ]
[ remarks ]
[ history across orders ▸ ]
[ sticky: Save driver payment ]
```
**Primary action.** **Save driver payment**.
**Secondary and tertiary.** History.
**States.** Empty: “No driver payments yet.” Error: inline. Offline: disabled. Success: toast. Permission: Operations only. Never changes the farmer’s balance.
**Data.** Amount, status, date, mode, remarks, past orders.
**Changed.** Separated from farmer money.

### S22 · Gate pass and QR
**Route and role.** `/pass/:token` · staff; restricted view for others.
**Purpose.** The order’s physical identity.
**Information hierarchy.** 1: QR and token. 2: farmer, kg, date. 3: vehicle, driver.
```
[ back · "गेट पास / Gate pass" ]
[ logo ]
[ QR ]
[ XXXX XXXX ]
[ किसान / Farmer ]
[ मात्रा / Quantity ]
[ तारीख / Date ]
[ गाड़ी / Vehicle ]
[ ड्राइवर / Driver ]
[ sticky: Share pass; Download ]
```
Each label is Hindi on the first line, English beneath.
**Primary action.** **Share pass**.
**Secondary and tertiary.** **Download**.
**States.** No token: “Pass is created at approval.” Not ready: banner “Not ready for pickup yet”. Cancelled, rejected or completed: large state stamp; sharing hidden for cancelled and rejected. Offline: saved pass opens with “Status may be old”. Restricted (not signed in): token, masked farmer name (`रा•••• कु•••`), quantity, pickup date and status only. No money, mobile, vehicle, driver or buttons.
**Data.** Token, QR URL, farmer, kg, date, vehicle, driver.
**Changed.** QR first; screen brightness raised where the platform allows.

### S23 · Scan gate pass
**Route and role.** `/scan` · Operations.
**Purpose.** Read a pass in one second.
**Information hierarchy.** 1: camera. 2: token fallback. 3: recent scans.
```
[ close · Torch ]
[ camera + 260 px viewfinder ]
[ "Point at the QR" ]
[ Enter token ]
[ recent scans ▸ ]
```
**Primary action.** Scanning itself, with no button. In manual entry: **Find order**.
**Secondary and tertiary.** **Torch**, **Enter token**, recent scans.
**States.** Camera denied: “Allow camera, or enter the token.” with **Enter token** primary. Invalid: “This is not a Falgu’s pass.” Unknown token: “No order for this token.” Offline: saved orders open read-only with a warning; pickup cannot be completed. Success: haptic, S24.
**Data.** 8-character token; recent time and farmer.
**Changed.** Camera opens immediately.

### S24 · Scan result
**Route and role.** `/scan/:token` · Operations. Anyone not signed in gets the restricted view.
**Purpose.** Confirm the truck matches, and close the order.
**Information hierarchy.** 1: verdict. 2: match checklist, money due. 3: detail, report a problem.
```
[ close · XXXX XXXX ]
[ ✓ Ready for pickup ]
[ ☐ Vehicle  BR 02 AB 1234 ]
[ ☐ Driver   name · Call ]
[ ☐ Load     3,000 kg · grade ]
[ Balance due ₹12,500 ]        (only if due)
[ reason chips + note ]        (only if due)
[ farmer · View order ▸ ]
[ Report a problem ]
[ sticky: slide to confirm pickup ]
```
**Primary action.** **Slide to confirm pickup**. Enabled once all three rows are ticked and, if money is due, a reason is chosen.
**Money due.** Pickup is allowed and the truck is not stopped. The balance has its own line, counting verified money only; any submitted, unverified amount shows beneath it. Reason chips (proposed): “Will pay later”, “Payment awaiting verification”, “Other” (note required).
**Secondary and tertiary.** **Report a problem** opens a sheet with a required note, saved to the activity log without changing status. Call, View order.
**Restricted public view.** Token, masked farmer name, quantity, pickup date, status. Nothing else.
```
[ logo ]
[ XXXX XXXX ]
[ स्थिति / Status ]
[ किसान / Farmer: masked ]
[ मात्रा / Quantity ]
[ तारीख / Pickup date ]
```
It has no action, the one exception besides Splash.
**States.** Loading: skeleton, slider disabled. Empty (unknown token): “No order for this token.” with **Scan again**. Already completed: “Picked up on … by …”, primary **Scan next**. Not ready, rejected or cancelled: banner with reason, no slider, primary **View order**. Offline: slider disabled. Error: retry without assuming the pickup failed. Success: “Pickup completed”, **Scan next**. Permission: a signed-in Sales user sees the order (S13), with no pickup control.
**Data.** Token, status, vehicle, driver name and mobile, kg, grade, farmer, payment status, balance. The log stores actor, time, checks, balance at pickup and reason.
**Changed.** Checklist and slide replace a confirm dialog.

### S25 · WhatsApp preview
**Route and role.** `/orders/:id/whatsapp` · both, after approval.
**Purpose.** Show exactly what the farmer will receive.
**Information hierarchy.** 1: message bubble. 2: recipient. 3: attach pass, edit.
```
[ back · "Message to {farmer}" · mobile ]
[ chat bubble
    Hindi, English beneath
    requested kg and date
    approved kg and date, change
    token ]
[ attach gate pass ◯ ]
[ Edit note ]
[ sticky: Open WhatsApp ]
```
**Primary action.** **Open WhatsApp**.
**Secondary and tertiary.** **Edit note** adds or changes a free line. Quantities, dates and token are locked so the message cannot disagree with the order. **Attach pass** appears once a pass can be shared.
**States.** Loading: bubble skeleton. Empty (not approved): “Message is ready after approval.” Unchanged order: omit the change lines. Error: “Couldn’t open WhatsApp.” with **Copy message**. Offline: WhatsApp may queue it; the log entry needs a connection, so keep it pending and say so. Success: “WhatsApp opened”. Permission: both roles.
**Data.** Template in section 7. The log stores actor, time, message text and whether a pass was attached. It records that WhatsApp was opened, not that the message was delivered.
**Changed.** One full preview; no separate compose step.

### S26 · Activity and audit log
**Route and role.** `/activity` · Operations. Also opens pre-filtered from S08 and S14.
**Purpose.** Answer who changed what, when and why.
**Information hierarchy.** 1: entries by day. 2: actor, action, record. 3: diffs, reason.
```
[ back · "Activity" ]
[ active filter chips ]
[ Today ]
[ actor · action · record ▸      time ]
[   Quantity 2,500 → 3,000 kg ]
[   reason ]
[ Yesterday ... ]
[ sticky: Filter ]
```
**Primary action.** **Filter** (actor, action, date, record).
**Secondary and tertiary.** Tap an entry to expand all diffs; record link opens farmer or order. No edit or delete anywhere.
**States.** Loading: row skeletons. Empty: “No activity yet.” Filtered empty: **Clear filters**. Error: retry. Offline: saved entries, marked as possibly old. Success: not applicable. Permission: Sales gets the denied state.
**Data.** Actor, role, action, `29 Dec 2026, 4:05 pm`, field, old and new value, reason, record link.
**Changed.** Day grouping; diffs collapsed to one line.

### S27 · Search
**Route and role.** `/search` · both.
**Purpose.** One box for anything.
**Information hierarchy.** 1: the box. 2: grouped results. 3: recents.
```
[ back · search, focused · clear ]
[ Recent ]              (before typing)
[ Farmers: rows ]
[ Orders: rows ]
[ Tokens: rows ]
[ Vehicles: rows ]
```
**Primary action.** Typing in the box; results update after 250 ms. No separate button.
**Secondary and tertiary.** Clear, recents, “View all” per group.
**States.** Loading: skeleton groups. Empty: “Name, mobile, order ID, token or vehicle number.” No match: “Nothing found for ‘…’.” Error: retry. Offline: searches saved records and says so. Success: tap opens the record. Permission: results open the role’s own detail view.
**Data.** Farmer: name, village, mobile. Order: ID, farmer, kg, status. Token: `XXXX XXXX`, status. Vehicle: number, driver, linked order. Recents clear on role switch.
**Changed.** One search replaces separate searches per record type.

### S28 · Profile and settings
**Route and role.** `/me` · both.
**Purpose.** Who am I, and the few settings that matter.
**Information hierarchy.** 1: identity. 2: password, WhatsApp, notifications. 3: exports, version.
```
[ back · "Profile" ]
[ avatar · name · role · email ]
[ Change password ▸ ]
[ Reset Sales password ▸ ]   (Operations)
[ WhatsApp: status ]
[ Notifications ▸ ]
[ Activity log ▸ ]           (Operations)
[ Exports ▸ ]
[ Version ]
[ sticky: Switch account ]
```
**Primary action.** **Switch account** → S03, the likeliest reason to be here on a shared phone.
**Secondary and tertiary.** The rows above. Keep sign out here if the app already has it.
**States.** Loading: identity skeleton. Empty (no exports data): “Nothing to export.” Error: inline on the row. Offline: password changes and exports disabled. Success: toast “Password changed”. Reset Sales password needs a confirm dialog. Permission: Sales does not see reset or activity log.
**Data.** Name, role, email, WhatsApp status, notification settings, existing export types and formats, version.
**Changed.** Settings on one page. Exports follow the existing role rules.

---

## 7. The five core flows

The brief calls these “five” but lists seven; all seven are here. A tap is any touch on a control, including keyboard “Next”; typing is excluded. Counts start on a signed-in Home. Current-build counts are **not available** because that build was not supplied.

| Flow | Before | After | Confirmation kept |
|---|---|---|---|
| a. Register farmer + first order | Not available | 10 | None; review step is enough |
| b. Approve with changed quantity and date | Not available | 7 | Approve sheet |
| c. Record advance UPI + verify | Not available | 6 + 3 | Verify |
| d. Assign, mark ready, share | Not available | 7 + OS share | None |
| e. Scan and complete pickup | Not available | 4 taps + slide (5 + slide if money due) | Slide |
| f. Find farmer and balance | Not available | 2 | None |
| g. WhatsApp after approval | Not available | 2 + send in WhatsApp | Preview (S25) |

**a.** New order (1) → S09, type mobile, Add farmer (2) → S07, type name, Next (3), type village, Save farmer (4) → S10, type quantity after tapping the field (5), date chip (6), grade (7), vehicle need (8), Review order (9) → Send for approval (10).

**b.** Review next order (1) → S14, quantity (2), type, date (3), choose date (4), reason chip (5), Review approval (6), Approve order (7). The user sees the diff, then the token.

**c.** Sales: balance row (1) → S13, Record payment (2), type amount, Add screenshot (3), choose image (4) → S18, Use these details (5), Submit for verification (6). Operations: Verify next payment (1) when no orders are pending, Verify ₹ (2), confirm (3). Account switching is excluded.

**d.** Orders tab (1), Approved (2), order card (3), Assign vehicle (4), recent vehicle chip (5), Assign and mark ready (6) → S22, Share pass (7).

**e.** Scan (1) → camera reads → S24, tick vehicle (2), driver (3), load (4) → slide. With money due, add one reason chip (5); choosing “Other” also needs a typed note.

**f.** Farmers tab (1), search (2), type; balance is on the row.

**g.** After approval: Send WhatsApp (1) → S25, Open WhatsApp (2), press send there. Log “WhatsApp opened”, not “delivered”, unless delivery is actually known.

**WhatsApp template** (provisional wording):
```
नमस्ते {name} जी, आपका ऑर्डर मंज़ूर हो गया है।
Your order is approved.

माँगी गई मात्रा: {reqKg} kg, तारीख: {reqDate}
Requested: {reqKg} kg on {reqDate}

मंज़ूर मात्रा: {appKg} kg, तारीख: {appDate}
Approved: {appKg} kg on {appDate}

बदलाव: {changeHi}
Change: {changeEn}

गेट पास टोकन: {token}
Gate pass token: {token}
```

**Removed as ceremony:** success pages, select-then-Next on farmer choice, and “are you sure” after a review screen.

---

## 8. Decisions and open questions

| # | Decision | Reason |
|---|---|---|
| 1 | Navy for primary actions, not bright blue | Higher contrast in sunlight |
| 2 | Green only for confirmed things | Submitted money must not look safe |
| 3 | Three tabs plus a role-specific centre | Each role’s top job stays under the thumb |
| 4 | Edit approved values inline | Removes a separate modify page |
| 5 | Combined “Assign and mark ready”, with “Save only” | Saves a step and keeps both states |
| 6 | Slide only for pickup | It stays meaningful because it is rare |
| 7 | Optional farmer fields folded | Faster registration, nothing removed |
| 8 | No dark mode or charts | Not needed for the decisions made here |
| 9 | Commits require internet | Avoids duplicate tokens, payments and conflicts |
| 10 | Rows for lists, cards for groups | Keeps the app from becoming a wall of boxes |
| 11 | Money due never blocks pickup; a reason is logged | Owner’s rule: do not stop the truck |
| 12 | Order facts are locked in the WhatsApp message | The farmer must see what the order says |

| Open question | Recommendation |
|---|---|
| Can staff rewrite the whole WhatsApp message? | No; allow only the free note |
| Should “Report a problem” hold the order? | No; log it only, with no new status |
| Are the three money-due reasons right? | Start with those in S24 |
| How is the order total calculated, and when is it known? | Keep the current rule; show “Price not set” if unknown |
| What are the grades, vehicle types, payment methods, rejection reasons and export types? | Use the current app’s lists unchanged |
| Does reject “Undo” delay the commit? | Yes, 6 s before commit |

---

## 9. Implementation notes

- **Tokens:** use the names in section 3; no raw hex in components.
- **Two status axes:** `lifecycleStatus` and `paymentStatus` are separate fields and components.
- **Payment truth:** `paymentStatus` and balance derive from verified payments only. Show submitted totals separately.
- **Immutable request:** `requested.*` is write-once. Approvals and changes append records with actor, time, reason and field diff.
- **Token:** minted once, server side, at approval; 8 characters from `23456789ABCDEFGHJKMNPQRSTUVWXYZ`; unique constraint; never regenerated.
- **Role boundary:** enforce on the server and omit restricted controls on the client. Restricted pass data (token, masked name, quantity, pickup date, status) must be filtered and masked by the server.
- **Pickup with balance:** never block on payment; require and log the reason on the server.
- **WhatsApp attachment:** a chat link carries text only; use the phone’s share sheet when attaching the pass, where the staff member picks the recipient.
- **Retries:** every commit carries an idempotency key.
- **Audit log:** append-only, including farmer edits, order changes, payments, assignment, driver payment, pickup and WhatsApp actions.
- **Component contracts:** buttons take `label`, `loading`, `disabledReason`; indicators take only their own status type; the comparison takes `requested` as read-only.
- **States easily missed:** duplicate farmer, duplicate UTR, low OCR confidence, stale order, already-completed scan, camera denied, offline cached data.
- **Accessibility:** 48 dp targets, labelled icons, visible focus, font scaling to 200% without clipping, a non-drag alternative for the slider.
- **Performance:** show cached data first, then refresh; compress screenshots before upload while keeping text readable.
