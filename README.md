# Four40 Export CRM

A web app that also installs on phones, for running Four40 Healthcare's export sales:
leads, automatic email outreach with follow-ups, reply detection, and a dashboard by country and product.

Runs on free plans: **Supabase** (database and logins), **Vercel** (hosting), **GitHub Actions** (the 30-minute timer), and a **Gmail or Google Workspace** mailbox for sending.

## What it does

| Screen | What it does |
|---|---|
| Dashboard | Leads, emails sent, replies and reply rate, samples, open quotes, orders won. "Do today" list, this week vs targets, pipeline by stage, breakdown by country and product. Filter by 7 days to 1 year, or just your own leads. |
| Leads | Search and filter by stage, country, product, score, owner. Due-today, in-sequence and replied shortcuts. Bulk start sequence, move stage, assign owner. Import from the Excel tracker or CSV, export to CSV. |
| Lead page | Call, WhatsApp (with a ready intro message), email, LinkedIn, website buttons. Stage changes, activity log with next action, full timeline of emails and replies, start/pause/stop the email sequence, send a one-off email. |
| Emails | The follow-up sequence (4 starter emails on day 0, 3, 7 and 14). Placeholders like `{{first_name}}`, `{{company}}`, `{{product}}`. Send yourself a test. |
| Team | Admin adds export execs with a starting password. Execs see their own and unassigned leads; admins see everything. |
| Add from WhatsApp/email | Paste a buyer's message (or, on Android, share it to the installed app) and AI fills in company, country, product and contact. |
| Request a quote page | Public page at `/quote` for buyers, plus `/api/inbound` for your own website's form. Each enquiry becomes a lead, alerts the admins and gets a thank-you email. |
| Settings (admin) | System status, company facts used by the AI, AI lead finder settings and run history, website form code, send the Monday report. |
| Website (admin) | Edit, preview and publish the public website: text, products, photos, videos, certificates, FAQs, contact details and Google listing. See below. |
| Me | Name used to sign emails, password, phone reply alerts, install instructions. |

**AI lead finder** (daily, 8 AM India time): takes the next country and product from Settings and searches public business directories, company websites, B2B buying requests (go4worldbusiness, tradekey and similar) or tender portals (UNGM and government portals). It visits each company's site, keeps only emails printed there (never guessed), scores A/B/C, skips anyone already in the app, and adds them as "1 New" for review, or straight into the email sequence if you choose that in Settings.

**AI writing**: the first email opens with one or two sentences about the buyer, written from their website (`{{ai_opener}}`). On a lead page, "Draft a reply with AI" answers the buyer's latest message using only the company facts in Settings, marking anything missing as [ADD: …].

**Monday report**: every Monday after 8 AM India time each team member gets last week's numbers, replies waiting for an answer, results per person and three focus points.

**Automation** (every 30 minutes): checks the inbox for replies first (marks the lead "3 Replied", stops its sequence, sends a phone alert to the owner and admins, and marks "unsubscribe" replies as do-not-contact), then sends due emails up to the daily limit (40 by default). Emails from new senders that ask about products or prices become leads too (needs AI).

## Public website

The website shows at `/` once an admin publishes it from **Website** in the CRM. Until then `/` opens the CRM login. The CRM dashboard is at `/dashboard`.

- **Draft first**: edits save to a draft as you type. Visitors see them only after **Publish**. The last 15 published versions are kept and can be copied back to the draft.
- **Show switches**: every certificate, figure, product and question has one. Facts that still need confirming start switched off and are never sent to visitors.
- **Quote form**: each request becomes a lead (source "Inbound website"), with the same alerts and thank-you email as `/quote`.
- **Files**: uploads go to a public Supabase Storage bucket called `website`, created on the first upload. Limit 50 MB a file.
- **No database change**: content is stored in the existing `app_state` table, so `schema.sql` does not need to be run again.
- **Own domain**: add it to the Vercel project, then set `SITE_URL` to it so Google and share links use the right address.

For developers: `lib/site/schema.ts` describes every editable field and drives the editor, the validation and the live filtering. Starting content is in `lib/site/defaults.ts`, the page in `components/site/Site.tsx`.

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

### 3. AI (optional, paid per use)
Create an API key at [platform.claude.com](https://platform.claude.com) → Settings → API keys, add some credit, and set `ANTHROPIC_API_KEY` in Vercel. Without it, everything except the AI features works.

Rough monthly cost: with the default model (`claude-haiku-5-5`), one finder run a day plus 40 personalised emails a day is a few dollars. Setting `AI_MODEL=claude-opus-5-5` gives stronger research and writing for about $25 to $35 a month. Web searches are billed at $10 per 1,000. Settings → AI lead finder shows each run's result.

### 4. Phone alerts (optional)
Run `npx web-push generate-vapid-keys` on any computer with Node.js and keep the two keys.

### 5. Vercel (hosting)
1. Sign in to [vercel.com](https://vercel.com) with GitHub, **Add New → Project**, import this repository.
2. Add these **Environment Variables** (see [`.env.example`](.env.example)):
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
   `SMTP_HOST`, `SMTP_PORT`, `IMAP_HOST`, `MAIL_USER`, `MAIL_PASS`, `MAIL_FROM_NAME`, `SENDER_NAME`, `DAILY_SEND_LIMIT`,
   `CRON_SECRET` (any long random text), `APP_URL` (the app's address, add after the first deploy), and optionally `ANTHROPIC_API_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `INBOUND_ALLOWED_ORIGINS`.
3. Deploy. Note the address, e.g. `https://four40-crm.vercel.app`.

### 6. The timers
No secrets to copy: the GitHub schedules prove who they are with GitHub's signed OIDC token, which the app checks (repository `teamtekorb/four40`, branch `main`; change with the `CRON_GITHUB_REPO` env var). If your app address is not `https://four40.vercel.app`, add a repository **variable** (Settings → Secrets and variables → Actions → Variables) `APP_URL` = your address. `CRON_SECRET` still works for other cron services.

Two schedules run: **Email automation** (every 30 minutes) and **AI lead finder** (daily). Run each once from **Actions → (workflow) → Run workflow** to test. The response shows how many replies were found and emails sent.

### 7. Load your leads
Sign in, go to **Leads → Import**, upload `Four40-export-lead-tracker.xlsx` (the "Leads" sheet is read). Then select leads and choose **Start email sequence**.

### 8. Phones
Open the Vercel address on the phone. Android Chrome: menu ⋮ → **Install app**. iPhone Safari: Share → **Add to Home Screen**. Then **Me → Turn on reply alerts**.

## Run it on a computer (for developers)
```bash
cp .env.example .env.local   # fill in the values
npm install
npm run dev                  # http://localhost:3000
```
Trigger the automation by hand: `curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron`

## Built with
Next.js 16 (App Router, server actions), Claude API (web search, web fetch, structured outputs), Supabase (Postgres with row level security, auth), Tailwind CSS 4, Nodemailer (SMTP), ImapFlow (reply detection), Web Push.

### Updating an existing install
Run `supabase/schema.sql` again in the SQL Editor (it only adds what is missing). To use AI openers in an existing sequence, add `{{ai_opener}}` on its own line in Email 1 under **Emails**.

## Optional extras
- **Paid import data** (Volza, Export Genius): export their buyer lists to CSV or Excel and use **Leads → Import**; columns are matched by name.
- **WhatsApp Business API** for automated WhatsApp follow-ups needs Meta business verification and per-message fees; the WhatsApp button with a pre-written message works without it.
