# Falgu's CRM — how to run it

The project folder is `Falgus-Internal-CRM/`. The web app sits at the top of it, the API in `server/`.
They are two processes: start the API first, then the app.

`node_modules` is not in the zip. Run `npm install` in each folder once (needs internet).

---

## 1. The API (`server/`)

```bash
cd Falgus-Internal-CRM/server
npm install
cp .env.example .env
# fill in .env (below), then
npm start
```

It prints `Compost API listening on 8080`.

### Environment variables the API needs

| Variable | Required | What it is |
|---|---|---|
| `MONGODB_URI` | yes | Your MongoDB connection string, e.g. `mongodb+srv://user:pass@cluster.mongodb.net/?retryWrites=true&w=majority`. A local MongoDB works too: `mongodb://127.0.0.1:27017`. |
| `MONGODB_DB` | no | Database name, default `falgus`. |
| `JWT_SECRET` | yes | Random string of **at least 32 characters** that signs logins. Make one: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. The server refuses `secret`, `changeme`, `test`, `password`, `jwtsecret`. |
| `PORT` | no | Default `8080`. |
| `APP_TZ` | no | Default `Asia/Kolkata`. Decides what "today" means for pickup dates. |
| `CORS_ORIGINS` | in production | Comma-separated list of the exact web addresses allowed to call the API, e.g. `https://crm.falgus.com`. On a laptop you can leave it empty and it falls back to `http://localhost:5173`. In production an empty list stops the server from booting. |
| `PUBLIC_API_URL` | in production | The API's own public address, used to build the invoice links sent on WhatsApp, e.g. `https://api.falgus.com`. Must be `https://` in production. |
| `ADMIN_PHONE` | first run | Mobile number (10 digits) for the first admin login. |
| `ADMIN_NAME` | first run | The admin's name. |
| `ADMIN_PASSWORD` | first run | That admin's first password (8+ characters). |
| `INVOICE_EMAIL_DEFAULT` | no | Where invoices are emailed. Can be changed later in Price & settings. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | no | Email sending. For Gmail or Google Workspace: `smtp.gmail.com`, port `465`, and an app password. Without these the app still works; invoice emails are simply not sent and the button says email is not set up. |

`STAFF_PASSWORD` is optional: when it is set, every login the admin creates or resets gets that
password instead of `<mobile>@falgus`.

### First run

1. Fill `.env`, then `npm start`. The admin login is created from `ADMIN_PHONE` / `ADMIN_PASSWORD`.
2. Sign in as the admin, then create the Sales and Operations logins in **Users**. Each one's password
   is its mobile number plus `@falgus` (or `STAFF_PASSWORD` if that is set), shown once on screen.
   An admin reset puts the same rule back.
3. Five wrong passwords lock a login for five minutes.

### Checks

```bash
npm test          # 22 tests, no database needed
```

The bill's four font files ship in `server/assets/fonts/` (Noto Sans and Noto Sans Devanagari,
regular and bold), so nothing has to be installed for the PDF.

---

## 2. The web app (top of the folder)

```bash
cd Falgus-Internal-CRM
npm install
npm run dev
```

Opens on `http://localhost:5173`. In development Vite proxies `/api` to `http://localhost:8080`, so
with the API running on its default port the app needs **no** variable at all.

### Environment variables the app needs

| Variable | When | What it is |
|---|---|---|
| `VITE_API_URL` | only for a build, or when the API is not on `localhost:8080` | The API's address, e.g. `https://api.falgus.com`. Baked in at build time. |
| — | — | Nothing else. The app has no secret, no database address, and no other variable. |

Production build:

```bash
VITE_API_URL=https://api.falgus.com npm run build   # writes dist/
npm run preview                                     # serve dist/ locally on 4173
```

Host `dist/` with an SPA fallback (`/*` → `/index.html`), and put that address in the API's
`CORS_ORIGINS`.

If the API runs somewhere other than `localhost:8080` during development, point the dev proxy at it:

```bash
VITE_API_URL=http://localhost:8099 npm run dev
```

---

## 3. Working without a database (optional)

`npm run mock` starts a stand-in API on `http://localhost:8080` with sample farmers, orders and
invoices, so the app can be opened with no MongoDB. Mock logins:

- Sales: `9876543210` / `9876543210@falgus`
- Operations: `9123456780` / `9123456780@falgus`
- Admin: `8527290989` / `8527290989@falgus.com`

These passwords exist only in the mock. On the real server the rule is `<mobile>@falgus`.

---

## 4. Day-one checklist

1. `server`: `.env` filled, `npm start`, `npm test` green.
2. `app`: `npm run dev`, sign in as admin with `ADMIN_PASSWORD`.
3. Users → create the Sales and Operations logins; each password is `<mobile>@falgus`.
4. Settings → set the price per kg (orders are blocked until it is above 0) and the invoice email.
5. Create one farmer and one order, approve it, assign a vehicle, pick it up with a balance due to see
   the invoice and the gate pass, then scan the pass from a phone camera: it should open the guard
   page with no login and show only the truck, the driver and the farmer.

   The pass is at `/pass/<token>`, opened from **Orders → an approved order → the pickup token card**.
   The guard page is at `/gate/<token>`, and `/gate` on its own takes a typed token or opens the
   camera. Scanning from a phone needs the site served over **https** (localhost is exempt), and the
   QR encodes whatever address the pass was opened on, so print passes from the deployed address, not
   from your laptop. The token is 10
   characters; the QR carries the whole URL, so a camera opens the page with nothing typed.
