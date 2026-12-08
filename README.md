# IIT Delhi — Economics Alumni Directory Portal

A lightweight, serverless alumni directory and career-tracking portal built for the **Economics Unit, IIT Delhi**. It provides a searchable public directory while keeping personal contact details private behind email OTP authentication, enables alumni to maintain their own career progression timelines, and automatically sends daily birthday wishes.

**Live Portal:** `https://wrick2034.github.io/iitd-econ-alumni/`

---

## 1. System Architecture & Where Everything Lives

| Component | Service / Location | What It Holds & Does |
| :--- | :--- | :--- |
| **Frontend Website** | **GitHub Pages** (`index.html`, `style.css`, assets) | Static single-page web app. No build step or backend server required. |
| **Database & Auth** | **Supabase** (Project ID: `wejnllvjxqzykfqsboip`) | Stores alumni records, career progression history, Row-Level Security (RLS) rules, and 6-digit OTP authentication. |
| **Email Delivery (SMTP)** | **Gmail (`msc.economics.iitd@gmail.com`)** | Sends 6-digit login OTPs via Supabase Custom SMTP and automated birthday wishes via GitHub Actions. |
| **Daily Automation** | **GitHub Actions** (`.github/workflows/birthday-emails.yml`) | Runs daily at **8:30 AM IST** (`03:00 UTC`) to email alumni on their birthdays and keep the Supabase database active. |

---

## 2. Database Structure (Supabase)

Access via **Supabase Dashboard → Table Editor** or **SQL Editor**:

* **`public.alumni` (Protected Master Table)**
  * **Columns:** `id`, `name`, `batch`, `company`, `role`, `number` (phone), `email`, `linkedin`, `birthday`, `user_id`, `created_at`, `updated_at`.
  * **Access:** Readable only by authenticated (logged-in) users. Editable only by the matching alumnus or designated admins.
  * **Automation:** A database trigger (`on_alumni_email_sync`) automatically creates and confirms a Supabase Auth login account whenever a new email is inserted or updated in this table.
* **`public.public_alumni` (Public View)**
  * **Columns:** `id`, `name`, `batch`, `company`, `role`, `linkedin`.
  * **Access:** Readable by the general public (`anon`). Excludes `number`, `email`, and `birthday` to protect alumni privacy.
* **`public.career_history` (Career Progression Table)**
  * **Columns:** `id`, `alumni_id`, `previous_company`, `previous_role`, `new_company`, `new_role`, `changed_at` (start date), `ended_at` (optional end date).
  * **Access:** Publicly readable (`anon` and `authenticated`) so visitors can view career trajectories; writable only by the alumnus themselves or designated admins (`is_admin = true`).
  * **Automation:** A trigger (`on_alumni_career_change`) automatically logs a new timeline entry whenever an alumnus updates their `company` or `role`.

---

## 3. Access & Permission Levels

1. **Public Visitors (Not Logged In)**
   * Can search and filter alumni by name, batch, or organization.
   * Can view LinkedIn links and the **Career Progression** modal.
   * **Cannot** view phone numbers, email addresses, or birth dates.
2. **Faculty Members (`@iitd.ac.in`)**
   * Log in via **Alumni Login** using their official `@iitd.ac.in` email + 6-digit OTP.
   * Have **read-only directory access** to view all alumni contact numbers, emails, and career progression timelines, without edit privileges on alumni profiles.
3. **Registered Alumni**
   * Log in via **Alumni Login** using their registered email + 6-digit OTP.
   * Unlock phone numbers across the directory.
   * Can edit their own profile details (`company`, `role`, `number`, `linkedin`, `birthday`) and add/edit/remove roles on their own **Career Progression** timeline.
4. **Portal Admins (`is_admin = true`: `souvikganguly125@gmail.com` & `msc.economics.iitd@gmail.com`)**
   * Full administrative access to add, edit, or remove career history entries on any alumnus's profile and manage records via the Supabase Dashboard.

---

## 4. Common Admin & Handoff Tasks (How-To Guide)

### A. Adding a New Batch or Individual Alumnus
1. Open **Supabase Dashboard → Table Editor → `alumni`**.
2. Click **Insert → Insert row** (or **Import data from CSV** for a full graduating batch).
3. Fill in `name`, `batch` (e.g., `2025-27`), `email`, `company`, `role`, `number`, `linkedin`, and `birthday` (`YYYY-MM-DD`).
4. Click **Save**. The database trigger will automatically provision their OTP login access—no separate user creation step is needed.

### B. Adding Collaborators / Transferring Ownership in Supabase
If a faculty member or future coordinator needs dashboard access to manage the Supabase project:
1. Log into [supabase.com](https://supabase.com/dashboard/sign-in) and select the **Organization** that owns the `iitd-econ-alumni` project (via the top-left breadcrumb or left sidebar).
2. In the left sidebar under the Organization menu, open **Team** (or **Organization Settings → Team**).
3. Click **Invite member** (top right) and enter the collaborator's email address (they will need a Supabase account linked to that email, created via GitHub or email).
4. Choose their **Role**:
   * **Developer:** Recommended if they need to edit table rows, run SQL queries, and view Auth users without changing billing or deleting the organization.
   * **Administrator / Owner:** Recommended when transferring full project ownership and billing/deletion controls.
5. Click **Send invitation**. Once accepted via email, the project appears automatically in their Supabase dashboard.

### C. Updating Gmail SMTP or Birthday Email Credentials
If the password on `msc.economics.iitd@gmail.com` changes or a new Google App Password is generated:
1. Log into `msc.economics.iitd@gmail.com` → **Google Account → Security → 2-Step Verification → App passwords** and generate a 16-character App Password.
2. Update the password in **two places**:
   * **Supabase:** **Authentication → Emails → SMTP Settings** (Host: `smtp.gmail.com`, Port: `465`, Username: `msc.economics.iitd@gmail.com`).
   * **GitHub:** **Repository → Settings → Secrets and variables → Actions → Secrets** (`GMAIL_USER` and `GMAIL_APP_PASSWORD`).

### D. Testing or Editing Birthday Emails
* **Edit template:** Modify the HTML email body in `.github/workflows/birthday-emails.yml`.
* **Manual test run:** Go to **GitHub → Actions → Daily Birthday Emails & Keep-Alive → Run workflow**.
* **60-day GitHub cron note:** GitHub pauses scheduled workflows if a repository has zero commits for 60 days. Pushing a minor edit (or clicking **Enable workflow** in the Actions tab) keeps the daily birthday scheduler active.

### E. Moving to a Custom Domain (e.g., `alumni.econ.iitd.ac.in`)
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
│       └── birthday-emails.yml             # Daily IST birthday emailer & Supabase keep-alive job
└── README.md                               # System documentation & maintenance guide
```
