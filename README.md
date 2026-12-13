# Four40 Export CRM

A web app that also installs on phones, for running Four40 Healthcare's export sales:
leads, automatic email outreach with follow-ups, reply detection, and a dashboard by country and product.

Runs on free plans: **Supabase** (database and logins), **Vercel** (hosting), **GitHub Actions** (the 30-minute timer), and a **Gmail or Google Workspace** mailbox for sending.

## What's in version 1

| Screen | What it does |
|---|---|
| Dashboard | Leads, emails sent, replies and reply rate, samples, open quotes, orders won. "Do today" list, this week vs targets, pipeline by stage, breakdown by country and product. Filter by 7 days to 1 year, or just your own leads. |
| Leads | Search and filter by stage, country, product, score, owner. Due-today, in-sequence and replied shortcuts. Bulk start sequence, move stage, assign owner. Import from the Excel tracker or CSV, export to CSV. |
| Lead page | Call, WhatsApp (with a ready intro message), email, LinkedIn, website buttons. Stage changes, activity log with next action, full timeline of emails and replies, start/pause/stop the email sequence, send a one-off email. |
| Emails | The follow-up sequence (4 starter emails on day 0, 3, 7 and 14). Placeholders like `{{first_name}}`, `{{company}}`, `{{product}}`. Send yourself a test. |
| Team | Admin adds export execs with a starting password. Execs see their own and unassigned leads; admins see everything. |
| Me | Name used to sign emails, password, phone reply alerts, install instructions. |

**Automation** (every 30 minutes): checks the inbox for replies first (marks the lead "3 Replied", stops its sequence, sends a phone alert to the owner and admins, and marks "unsubscribe" replies as do-not-contact), then sends due emails up to the daily limit (40 by default).

## Setup (about 30 minutes, once)

### 1. Supabase (database and logins)
1. Create a free project at [supabase.com](https://supabase.com). Pick the Mumbai region.
2. **SQL Editor → New query**, paste all of [`supabase/schema.sql`](supabase/schema.sql), click **Run**.
3. **Authentication → Sign In / Providers → Email**: turn **off** "Allow new users to sign up" (only the admin adds people).
4. **Authentication → Users → Add user**: create your own account with email and password, tick "Auto confirm". The first account becomes the **admin**.
5. **Project Settings → API**: copy the Project URL, the `anon` public key and the `service_role` secret key.

### 2. Sending mailbox
Use a dedicated mailbox such as `export@four40healthcare.com` (Google Workspace) or a new Gmail.
1. Turn on 2-Step Verification for that Google account.
2. Create an **App Password** at [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords) and copy the 16 characters.
3. Gmail settings → **Forwarding and POP/IMAP** → make sure IMAP is enabled.

For Zoho Mail use `SMTP_HOST=smtp.zoho.in` and `IMAP_HOST=imap.zoho.in` with a Zoho app password.

Good practice: start with 20 to 40 emails a day and raise `DAILY_SEND_LIMIT` slowly over 3 to 4 weeks. Set up SPF and DKIM for your domain so emails don't land in spam.

### 3. Phone alerts (optional)
Run `npx web-push generate-vapid-keys` on any computer with Node.js and keep the two keys.

### 4. Vercel (hosting)
1. Sign in to [vercel.com](https://vercel.com) with GitHub, **Add New → Project**, import this repository.
2. Add these **Environment Variables** (see [`.env.example`](.env.example)):
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
   `SMTP_HOST`, `SMTP_PORT`, `IMAP_HOST`, `MAIL_USER`, `MAIL_PASS`, `MAIL_FROM_NAME`, `SENDER_NAME`, `DAILY_SEND_LIMIT`,
   `CRON_SECRET` (any long random text), and optionally `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.
3. Deploy. Note the address, e.g. `https://four40-crm.vercel.app`.

### 5. The 30-minute timer
In this GitHub repository: **Settings → Secrets and variables → Actions → New repository secret**:
- `APP_URL` = your Vercel address (no trailing slash)
- `CRON_SECRET` = the same value as in Vercel

Then **Actions → Email automation → Run workflow** once to test. The response shows how many replies were found and emails sent.

### 6. Load your leads
Sign in, go to **Leads → Import**, upload `Four40-export-lead-tracker.xlsx` (the "Leads" sheet is read). Then select leads and choose **Start email sequence**.

### 7. Phones
Open the Vercel address on the phone. Android Chrome: menu ⋮ → **Install app**. iPhone Safari: Share → **Add to Home Screen**. Then **Me → Turn on reply alerts**.

## Run it on a computer (for developers)
```bash
cp .env.example .env.local   # fill in the values
npm install
npm run dev                  # http://localhost:3000
```
Trigger the automation by hand: `curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron`

## Built with
Next.js 16 (App Router, server actions), Supabase (Postgres with row level security, auth), Tailwind CSS 4, Nodemailer (SMTP), ImapFlow (reply detection), Web Push.

## Next phases
1. AI lead finding: daily search of trade directories and importer lists, scored A/B/C, added to Leads.
2. AI-personalised first emails per lead (using the company's website).
3. WhatsApp Business API for templated follow-ups and reply tracking.
4. Per-person sending mailboxes and a Google Sheets two-way sync.
