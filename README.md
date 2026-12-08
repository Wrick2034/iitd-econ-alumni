# IIT Delhi — Economics Alumni Directory Portal

A lightweight, serverless alumni directory and career-tracking portal built for the **Economics Unit, IIT Delhi**. It provides a searchable public directory while keeping personal contact details private behind email OTP authentication, enables alumni to maintain their own career progression timelines, gives admins a self-service UI to manage access, and automatically sends daily birthday wishes.

**Live Portal:** `https://wrick2034.github.io/iitd-econ-alumni/`

---

## 1. System Architecture & Where Everything Lives

| Component | Service / Location | What It Holds & Does |
| :--- | :--- | :--- |
| **Frontend Website** | **GitHub Pages** (`index.html`, `style.css`, assets) | Static single-page web app. No build step or backend server required. |
| **Database & Auth** | **Supabase** (Project ID: `wejnllvjxqzykfqsboip`) | Stores alumni records, career progression history, Row-Level Security (RLS) rules, admin RPC functions, and OTP authentication. |
| **Email Delivery (SMTP)** | **Gmail (`msc.economics.iitd@gmail.com`)** | Sends 6-digit login OTPs via Supabase Custom SMTP and automated birthday wishes via GitHub Actions. |
| **Daily Automation** | **GitHub Actions** (`.github/workflows/birthday-emails.yml`) | Runs daily at **8:30 AM IST** (`03:00 UTC`) to email alumni on their birthdays and keep the Supabase database active. |
| **Repo Keep-Alive** | **GitHub Actions** (`.github/workflows/keep-alive.yml`) | Runs on the 1st of every month to push an empty commit so GitHub never pauses scheduled cron workflows. |

---

## 2. Database Structure & Functions (Supabase)

Access via **Supabase Dashboard → Table Editor** or **SQL Editor**:

* **`public.alumni` (Protected Master Table)**
  * **Columns:** `id`, `name`, `batch`, `company`, `role`, `number` (phone), `email`, `linkedin`, `birthday`, `user_id`, `created_at`, `updated_at`.
  * **Access:** Readable only by authenticated (logged-in) users. Editable only by the matching alumnus or department admins.
  * **Automation:** A database trigger (`on_alumni_email_sync`) automatically creates and confirms a Supabase Auth login account whenever a new email is inserted or updated in this table.
* **`public.public_alumni` (Public View)**
  * **Columns:** `id`, `name`, `batch`, `company`, `role`, `linkedin`.
  * **Access:** Readable by the general public (`anon`). Excludes `number`, `email`, and `birthday` to protect alumni privacy.
* **`public.career_history` (Career Progression Table)**
  * **Columns:** `id`, `alumni_id`, `previous_company`, `previous_role`, `new_company`, `new_role`, `changed_at` (start date), `ended_at` (optional end date).
  * **Access:** Publicly readable (`anon` and `authenticated`) so visitors can view career trajectories; writable only by the alumnus themselves or designated department admins.
  * **Automation:** A trigger (`on_alumni_career_change`) automatically logs a new timeline entry whenever an alumnus updates their `company` or `role`.
* **Admin Helper & RPC Functions (`security definer`)**
  * **`public.is_admin()`:** Returns `true` strictly for `souvikganguly125@gmail.com` and `msc.economics.iitd@gmail.com`. Used across RLS policies and RPC functions.
  * **`public.get_unauthorized_alumni()`:** Returns any row in `public.alumni` whose email has not yet been provisioned in `auth.users`.
  * **`public.authorize_emails(text[])`:** Creates confirmed `auth.users` and `auth.identities` records for any array of emails submitted through the **Manage Access** UI modal, eliminating manual SQL scripts.

---

## 3. Access & Permission Levels

1. **Public Visitors (Not Logged In)**
   * Can search and filter alumni by name, batch, or organization.
   * Can view LinkedIn links and the **Career Progression** modal.
   * **Cannot** view phone numbers, email addresses, or birth dates.
2. **Faculty & Staff Members (`@iitd.ac.in`)**
   * Log in via **Alumni Login** using their official `@iitd.ac.in` email + 6-digit OTP.
   * Have **read-only directory access** to view all alumni contact numbers, emails, and career progression timelines, without edit privileges on alumni profiles.
   * Faculty members authorized via the **Manage Access** text box get login access without appearing as cards on the directory page (and any faculty rows added to `alumni` with `batch = 'Faculty'` appear only when the **Faculty** filter is selected).
3. **Registered Alumni**
   * Log in via **Alumni Login** using their registered email + 6-digit OTP.
   * Unlock phone numbers across the directory.
   * Can edit their own profile details (`company`, `role`, `number`, `linkedin`, `birthday`) and add, edit, or remove roles on their own **Career Progression** timeline.
4. **Department Admins (`is_admin = true` — `msc.economics.iitd@gmail.com` & `souvikganguly125@gmail.com`)**
   * See the **🔑 Manage Access** button in the top-right bar upon signing in.
   * Can approve pending directory emails or authorize new faculty/staff emails directly from the UI, manage records in Supabase, and update any alumnus's career timeline if requested.

---

## 4. Common Admin Tasks (How-To Guide)

### A. Authorizing Faculty, Staff, or Pending Emails (No SQL Required)
1. Sign into the live portal using an admin email (`msc.economics.iitd@gmail.com` or `souvikganguly125@gmail.com`).
2. Click **🔑 Manage Access** in the top-right bar.
3. **Pending Directory Emails:** If any alumni rows lack login access, click **Authorize** next to their name or **Authorize All**.
4. **Faculty / Staff Emails:** Paste one or more email addresses (comma- or newline-separated) into the **Add / Authorize New Emails** box and click **Authorize Entered Emails**. They can immediately sign in via 6-digit OTP without appearing as cards in the directory.

### B. Adding a New Batch or Individual Alumnus
1. Open **Supabase Dashboard → Table Editor → `alumni`**.
2. Click **Insert → Insert row** (or **Import data from CSV** for a full graduating batch).
3. Fill in `name`, `batch` (e.g., `2025-27`, or `Faculty` for faculty profiles), `email`, `company`, `role`, `number`, `linkedin`, and `birthday` (`YYYY-MM-DD`).
4. Click **Save**. The `on_alumni_email_sync` database trigger automatically provisions their OTP login access.

### C. Updating Gmail SMTP or Birthday Email Credentials
If the password on `msc.economics.iitd@gmail.com` changes or a new Google App Password is generated:
1. Log into `msc.economics.iitd@gmail.com` → **Google Account → Security → 2-Step Verification → App passwords** and generate a 16-character App Password.
2. Update the password in **two places**:
   * **Supabase:** **Authentication → Emails → SMTP Settings** (Host: `smtp.gmail.com`, Port: `465`, Username: `msc.economics.iitd@gmail.com`).
   * **GitHub:** **Repository → Settings → Secrets and variables → Actions → Secrets** (`GMAIL_USER` and `GMAIL_APP_PASSWORD`).

### D. Testing or Editing Birthday Emails
* **Edit template:** Modify the HTML email body in `.github/workflows/birthday-emails.yml`.
* **Manual test run:** Go to **GitHub → Actions → Daily Birthday Emails & Keep-Alive → Run workflow**.
* **Birth year behavior:** The script matches only **Month & Day (`MM-DD`)**, so every alumnus receives greetings annually regardless of birth year.

### E. Keeping GitHub Scheduled Workflows Active Forever (60-Day Rule)
GitHub automatically pauses scheduled (`cron`) workflows if a repository has zero commits for 60 days. To prevent this permanently, keep `.github/workflows/keep-alive.yml` in the repository:

```yaml
name: Keep Repo & Cron Active

on:
  schedule:
    # Runs on the 1st of every month at 00:00 UTC (resets GitHub's 60-day inactivity timer)
    - cron: '0 0 1 * *'
  workflow_dispatch:

permissions:
  contents: write

jobs:
  keep-alive:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Push empty keep-alive commit
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "github-actions[bot]@users.noreply.github.com"
          git commit --allow-empty -m "chore: keep scheduled workflows active"
          git push
```
*(If a workflow was already paused before adding this file, open **GitHub → Actions**, select the workflow, and click **Enable workflow** once.)*

### F. Adding Collaborators or Transferring Ownership in Supabase
1. Log into [supabase.com/dashboard](https://supabase.com/dashboard) and select the **Organization** that owns this project.
2. Open **Team** (under Organization Settings) and click **Invite member**.
3. Enter the professor's or coordinator's email address and select a role:
   * **Developer:** Can edit table rows, run SQL queries, and manage Auth users without billing or project deletion access.
   * **Owner:** Full administrative and billing control (required before transferring project ownership).
4. Once they accept the email invite, the project appears automatically in their Supabase dashboard.

### G. Moving to a Custom Domain (e.g., `alumni.econ.iitd.ac.in`)
1. **GitHub:** Go to **Settings → Pages → Custom domain**, enter the domain/subdomain, save, and enable **Enforce HTTPS**.
2. **DNS (IITD CSC / Web Team):** Point a `CNAME` record from the subdomain to `wrick2034.github.io`.
3. **Supabase:** Go to **Authentication → URL Configuration** and add `https://<new-domain>/**` to **Redirect URLs** and **Site URL**.
4. **GitHub Variable:** Update `DIRECTORY_URL` under **Settings → Secrets and variables → Actions → Variables** to the new URL.

---

## 5. Repository File Structure

```text
├── index.html                              # Main portal UI, modals, auth logic & Supabase client
├── style.css                               # Base typography, layout grid & theme styles
├── alumni.json                             # Initial seed dataset used during database setup
├── .github/
│   └── workflows/
│       ├── birthday-emails.yml             # Daily IST birthday emailer & Supabase keep-alive job
│       └── keep-alive.yml                  # Monthly empty commit to prevent 60-day cron pause
└── README.md                               # System documentation & maintenance guide
```
