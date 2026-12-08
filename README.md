# IIT Delhi — Economics Alumni Directory Portal

A lightweight, serverless alumni directory and career-tracking portal built for the **Economics Unit, IIT Delhi**. It provides a searchable public directory while keeping personal contact details private behind email OTP authentication, enables alumni to maintain their own career progression timelines, supports a self-service registration and time-bound visitor pass workflow, and automatically sends daily birthday wishes.

**Live Portal:** `https://wrick2034.github.io/iitd-econ-alumni/`

---

## 1. System Architecture & Where Everything Lives

| Component | Service / Location | What It Holds & Does |
| :--- | :--- | :--- |
| **Frontend Website** | **GitHub Pages** (`index.html`, `style.css`, assets) | Static single-page web app. No build step or backend server required. |
| **Database & Auth** | **Supabase** (Project ID: `wejnllvjxqzykfqsboip`) | Stores alumni records, career progression history, access requests, Row-Level Security (RLS) rules, and 6-digit OTP authentication (15-minute JWT expiry). |
| **Email Delivery (SMTP)** | **Gmail (`msc.economics.iitd@gmail.com`)** | Sends 6-digit login OTPs via Supabase Custom SMTP and automated birthday wishes via GitHub Actions. |
| **Registration Alerts** | **Google Apps Script + Supabase Webhook** | Sends instant email notifications to `msc.economics.iitd@gmail.com` whenever a new student or visitor submits a registration request. |
| **Daily Automation** | **GitHub Actions** (`.github/workflows/birthday-emails.yml` & `keep-alive.yml`) | Runs daily at **8:30 AM IST** (`03:00 UTC`) to send birthday greetings, keep Supabase active, and prevent GitHub's 60-day cron pause. |

---

## 2. Database Structure & Security Functions (Supabase)

Access via **Supabase Dashboard → Table Editor** or **SQL Editor**:

* **`public.alumni` (Protected Master Table)**
  * **Columns:** `id`, `name`, `batch`, `company`, `role`, `number` (phone), `email`, `linkedin`, `birthday`, `user_id`, `created_at`, `updated_at`.
  * **Access:** Readable only by active authenticated users (`public.is_active_user()`). Editable only by the matching alumnus or department admins (`public.is_admin()`).
  * **Automation:** A database trigger (`on_alumni_email_sync`) automatically creates and confirms a Supabase Auth login account whenever a new email is inserted or updated in this table.
* **`public.public_alumni` (Public View)**
  * **Columns:** `id`, `name`, `batch`, `company`, `role`, `linkedin`.
  * **Access:** Readable by the general public (`anon`). Excludes `number`, `email`, and `birthday` to protect alumni privacy.
* **`public.career_history` (Career Progression Table)**
  * **Columns:** `id`, `alumni_id`, `previous_company`, `previous_role`, `new_company`, `new_role`, `changed_at` (start date), `ended_at` (optional end date).
  * **Access:** Publicly readable (`anon` and `authenticated`) so visitors can view career trajectories; writable only by the alumnus themselves or department admins (`public.is_admin()`).
  * **Automation:** A trigger (`on_alumni_career_change`) automatically logs a new timeline entry whenever an alumnus updates their `company` or `role`.
* **`public.access_requests` (Self-Service Registration & Visitor Pass Table)**
  * **Columns:** `id`, `request_type` (`'student'` or `'visitor'`), `name`, `email`, `batch`, `company`, `role`, `number`, `linkedin`, `birthday`, `expires_at`, `status` (`'pending'`, `'approved'`, `'rejected'`), `created_at`.
  * **Access:** Public (`anon`) can submit `pending` requests via the **Register** pop-up; only admins (`public.is_admin()`) can view, approve, override expiry dates, or reject requests.
* **Key RPC & Helper Functions:**
  * `public.is_admin()` — Returns `true` strictly for `souvikganguly125@gmail.com` and `msc.economics.iitd@gmail.com`.
  * `public.is_active_user()` — Verifies that the signed-in user still exists in `auth.users` and, if they are a visitor, that their `expires_at` timestamp has not passed. Forces immediate logout on refresh if revoked or expired.
  * `public.approve_access_request(req_id, custom_expires_at)` — Approves a pending request, inserts a directory card if `request_type = 'student'`, sets `expires_at` if `request_type = 'visitor'`, and provisions OTP login access.
  * `public.authorize_emails(target_emails)` — Provisions `auth.users` and `auth.identities` records directly from the UI without manual SQL.
  * `public.get_active_visitors()` & `public.revoke_visitor_access(target_user_id)` — Lists active visitor passes with their expiration dates and immediately deletes sessions/identities when revoked.

---

## 3. Access & Permission Levels

1. **Public Visitors (Not Logged In)**
   * Can search and filter alumni by name, batch, or organization (faculty rows are hidden by default until the **Faculty** filter is selected).
   * Can view LinkedIn links and the **Career Progression** modal.
   * Can submit a registration request via the **Register** button.
   * **Cannot** view phone numbers, email addresses, or birth dates.
2. **Visitors & Faculty (`👁️ Visitor Access` Badge)**
   * Approved for view-only access either for **1–7 days** (standard short visit) or until a **Custom End Date** (semester/exchange faculty or visiting scholars).
   * Log in via **Alumni Login** using their approved email + 6-digit OTP.
   * Can view all alumni contact numbers, emails, and career progression timelines, without edit privileges on any profile.
   * Automatically lose access once `expires_at` passes or immediately when an admin clicks **Revoke** in **🔑 Manage Access**.
3. **Registered Alumni**
   * Log in via **Alumni Login** using their registered email + 6-digit OTP (permanent access; no expiration).
   * Unlock phone numbers across the directory.
   * Can edit their own profile details (`company`, `role`, `number`, `linkedin`, `birthday`) and add, edit, or remove roles (with start and optional end dates) on their own **Career Progression** timeline.
4. **Department Admins (`souvikganguly125@gmail.com` & `msc.economics.iitd@gmail.com`)**
   * Full administrative access via the **🔑 Manage Access** modal and Supabase Dashboard to approve/reject registrations, customize visitor expiration dates, revoke active visitors, and edit career timelines when requested.

---

## 4. Common Admin Tasks (How-To Guide)

### A. Reviewing & Approving Registrations (From the Website UI)
1. When someone submits the **Register** pop-up, an instant email alert is sent to `msc.economics.iitd@gmail.com` via the Google Apps Script webhook.
2. Sign into the portal with an admin email (`msc.economics.iitd@gmail.com`) and click **🔑 Manage Access** in the top-right header.
3. Under **Pending Registration Requests**:
   * For **Students / Alumni:** Click **Approve** to create their directory card and enable OTP login immediately.
   * For **Visitors / Exchange Faculty:** Review or adjust the pre-filled **Access Valid Until** date picker (1–7 days or custom semester end date) and click **Approve**.

### B. Revoking or Authorizing Visitors Manually
1. Open **🔑 Manage Access** while logged in as an admin.
2. **Revoke an active visitor:** Under **Active Visitors (View-Only Accounts)**, click **Revoke** next to their email. Their active session is deleted immediately and Supabase blocks further data access on their next refresh.
3. **Direct authorization:** Paste any email(s) into the **Add / Authorize New Emails** box at the bottom of the modal and click **Authorize Entered Emails** to grant immediate OTP login access without requiring a registration form submission.

### C. Adding a Full Graduating Batch via CSV
1. Open **Supabase Dashboard → Table Editor → `alumni`**.
2. Click **Insert → Import data from CSV** (or **Insert row**).
3. Include columns: `name`, `batch` (e.g., `2025-27`), `email`, `company`, `role`, `number`, `linkedin`, and `birthday` (`YYYY-MM-DD`). For faculty profiles, set `batch` to `Faculty`.
4. Click **Save**. The `on_alumni_email_sync` trigger automatically provisions OTP login access for every imported email.

### D. Updating Gmail SMTP or Birthday Email Credentials
If the password on `msc.economics.iitd@gmail.com` changes or a new Google App Password is generated:
1. Log into `msc.economics.iitd@gmail.com` → **Google Account → Security → 2-Step Verification → App passwords** and generate a 16-character App Password.
2. Update the password in **two places**:
   * **Supabase:** **Authentication → Emails → SMTP Settings** (Host: `smtp.gmail.com`, Port: `465`, Username: `msc.economics.iitd@gmail.com`).
   * **GitHub:** **Repository → Settings → Secrets and variables → Actions → Secrets** (`GMAIL_USER` and `GMAIL_APP_PASSWORD`).

### E. Testing or Keeping Birthday Emails Active
* **Edit template:** Modify the HTML email body in `.github/workflows/birthday-emails.yml` (matches month & day `MM-DD` in IST; ignores birth year).
* **Manual test run:** Go to **GitHub → Actions → Daily Birthday Emails & Keep-Alive → Run workflow**.
* **60-day GitHub cron rule:** GitHub pauses scheduled workflows if a repository has zero commits for 60 days. Keep `.github/workflows/keep-alive.yml` enabled so it pushes an empty commit on the 1st of every month automatically:
  ```yaml
  name: Keep Repo & Cron Active
  on:
    schedule:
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

### F. Adding Collaborators / Transferring Ownership in Supabase
1. Log into [supabase.com/dashboard](https://supabase.com/dashboard) and select the **Organization** owning the `iitd-econ-alumni` project.
2. Go to **Organization Settings → Team → Invite member**.
3. Enter the coordinator's or professor's email, select **Developer** (database & SQL access) or **Owner** (full ownership & transfer control), and click **Send invitation**.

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
