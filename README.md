# Sweety

A glucose journal built with React, TypeScript, Express and PostgreSQL. Patients record four daily slots, browse history and compare reports. Assigned doctors have read-only access. All included data is fictional. This is an assessment demo. Use sample data only.

![Patient overview](screenshots/overview.png)

[Mobile view](screenshots/mobile.png) · [Previous month report](screenshots/report.png)

## Try it locally

Use Node.js 24 and npm. Run these commands in the project directory.

```sh
npm ci
npm run demo
```

Open http://127.0.0.1:3000 and choose **Patient demo** or **Doctor demo**. The first build takes a little time. The API and the compiled Vite client share one port. The default local database is PGlite, an embedded PostgreSQL build stored in the ignored data directory. Only run one local process against it at a time. Stop the server with Ctrl+C.

| Role | Email | Demo password |
| --- | --- | --- |
| Patient | patient@sweety.test | SweetyDemo42 |
| Doctor | doctor@sweety.test | SweetyDemo42 |
| Second patient | isha@sweety.test | SweetyDemo42 |

The demo command seeds an empty database once. On later days run `npm run seed` with the server stopped to fill missing sample slots again. This can restore deleted demo readings. The doctor is assigned to both demo patients. New patients start without connections. New doctors start with no access and require manual review.

## Connect a patient and doctor

Use fictional details only. Anyone with access to the local demo can sign in to the shared sample accounts. Use separate browser profiles or an incognito window for different roles.

1. Register a patient. In **My doctors** enter **DOC-10482** for the pre-approved demo doctor. Select **Find doctor**, check the clinic and name, then **Send request**.
2. Open **Doctor demo** in the other browser. Under **My patients** accept or reject the request. Only the patient's name is shown before acceptance. After acceptance, **View journal** opens the patient's readings. The doctor can read and export all previous and future entries. Only the patient can edit them.
3. Open the bell for in-app notifications and mark them read. The app checks for changes every five seconds and on window focus. Patients can cancel a pending request, or select **Disconnect** and **Stop sharing** to revoke access. New API requests are blocked immediately. The open dashboard updates on the next check. Existing downloads cannot be recalled.

[Patient lookup](screenshots/connect.png) · [Doctor requests](screenshots/requests.png)

### Register your own doctor

Choose **Create account** and choose **Doctor**. Enter a fictional registration number, specialization and clinic along with name, email and password. The account stays pending until the demo operator approves it.

Open **Doctor application review** on the sign-in page in a separate browser profile. The local server prints a temporary reviewer key in its startup terminal when REVIEWER_KEY is unset. The operator can instead configure a private random REVIEWER_KEY in .env before startup. For Docker, see the app logs. Keep the key private. Review the submitted details and approve or reject the application. This is a demonstration of manual approval, with no medical registry integration. Rejected applications have no access.

In the doctor account select **Check status**, then **My patients** to see the assigned doctor ID. Use it in place of DOC-10482 in step 1. Notifications cover patient requests, cancellations, decisions and disconnections.

## Full stack with Docker Compose

```sh
docker compose up --build
```

Open the same URL. Compose starts PostgreSQL 17, Redis 7 and the Node application, including its BullMQ worker. The database volume is independent of the local PGlite data. Stop with `docker compose down`. Local demo credentials are for development only.

## Manual setup and tests

1. To use a separate PostgreSQL server, create a dedicated empty database with a role allowed to create tables, functions and triggers. For example, run `createdb sweety` using a local PostgreSQL account.
2. Copy `.env.example` to `.env`. Set DATABASE_URL to your PostgreSQL connection string, for example `postgresql://localhost/sweety`. Set REDIS_URL to `redis://127.0.0.1:6379` for an available Redis service. Leaving it empty disables caching and reminders. Use a dedicated Redis instance. Leave SECURE_COOKIE false for local HTTP and enable it behind HTTPS.
3. Run `npm ci`, then `npm run seed` for demo accounts. The schema in server/schema.sql is applied automatically at startup and during seeding. Use `npm run build` to typecheck and compile the client, then `npm start` to serve both client and API. For a rebuild and restart use `npm run dev`.
4. Run `npm test` for Vitest, Supertest and React Testing Library. The API tests run in an isolated in-memory database, even when DATABASE_URL is set.
5. Optional browser check on a **fresh disposable demo** with today's first three slots filled. Set CHROME_PATH to your local Chrome or Chromium executable and run `node tests/browser.mjs` against the running app on port 3000. It edits sample data and replaces the screenshots. The initial 401 on /api/me is expected before login.

6. To exercise the complete connection workflow, use a disposable local server configured with an explicit REVIEWER_KEY. With that same key and CHROME_PATH in the test environment run `node tests/connections.mjs`. This creates fictional accounts, reviews a doctor, verifies sharing and revocation across browser sessions, and captures the connection screenshots.

## Try these flows

- In the patient demo, add 141 after dinner. Check the daily average and four completed slots. Try adding the same reading again, then edit and delete it from History.
- Filter History by date and meal, change pages, then export the filtered results as CSV.
- Select a date in Reports. Daily lists its slots. Month to date includes the first of that month through the selected day. Previous month covers the preceding calendar month, including December when January is selected.
- Use the initials menu to sign out. Sign in as the doctor and switch between assigned patients. Sign up separately to see the empty state.

## Implementation notes

- The Express API uses parameterized SQL through pg or the embedded adapter. An opaque session cookie maps to a hashed server-side token with a seven-day lifetime. Logout deletes the session. Passwords use bcrypt via bcryptjs.
- Dates use APP_TIMEZONE (Asia/Kolkata by default). Refresh the page after midnight. Date-only entries use the slot order instead of a clock time. Values must be whole numbers from 40 to 600 mg/dl. Four possible slots and a unique user/day/slot key enforce the daily limit even for simultaneous writes.
- Reports show count, low, high and mean to one decimal place. The chart plots daily means on dates with readings. It skips missing dates. The journal shows a 7 or 14 day window ending on the selected date. Use the arrows beside the date to review previous days.
- Each write bumps a patient revision in the same transaction. Redis keys include this revision, so old reports become inaccessible immediately and expire after ten minutes. At 9 pm in the configured time zone BullMQ logs a reminder for each patient with fewer than four entries. No messages are sent.
- Main endpoints under /api include POST register, login and logout, GET me and patients, GET/POST readings, PUT/DELETE readings/:id, GET export and GET reports. History accepts page, limit, from, to and slot. Reports take date and period (daily, mtd, monthly or trend). Doctors supply the assigned patient ID as the patient query parameter.

## Improvements with more time

Add per-patient time zones, accessibility testing with screen readers and an audit trail for changes. Before using real data, remove demo access, add abuse controls and establish privacy, retention and deployment safeguards.
