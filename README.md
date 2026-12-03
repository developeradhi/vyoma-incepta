# INCEPTA — *The Beginning of the Brilliance*

> **Official Event Operations, Registration, Pass Distribution & Live Judging Platform**  
> **Organized by VYOMA** • Bapuji Institute of Engineering & Technology (BIET), Davangere  
> Live Portal: [https://incepta.vyoma.cc.cd](https://incepta.vyoma.cc.cd)

---

## Overview

**INCEPTA** is a flagship three-round technical competition hosted at **SSM Culture Hall, BIET Davangere**, engineered to test creative visual design, C programming fundamentals, professional presence, and rapid frontend web development.

This repository powers the end-to-end event lifecycle for **500+ concurrent participants**:
- **Team & Individual Registration** with Google Workspace (`incepta@bietdvg.edu`) email OTP verification and UPI UTR payment submission (`₹111 / Team`).
- **Automated 3-Day QR Pass Distribution**: Upon payment confirmation by the Treasurer/Admin, every participant automatically receives an official welcome email with an inline and attached QR Code PNG valid across all 3 days.
- **Role-Based Operations Consoles**: Dedicated dashboards for **Admin**, **Organizer**, **Payments (Treasurer)**, **Jury**, **Volunteer**, and **QR Scanner** teams.
- **Triple-Layer Data Sync**: Real-time in-memory speed backed by **Supabase PostgreSQL** persistence and **Google Sheets** webhook synchronization.

---

## Technical Event Blueprint

| Stage | Activity | Hosted On | Duration | Max Score |
| :--- | :--- | :--- | :--- | :--- |
| **Round 1** | Creative Design Challenge | **Canva** | 40 mins | 100 pts |
| **Round 2** | C Programming Quiz | **HackerRank** | 30 mins | 100 pts |
| **Session** | LinkedIn Session & Photo Session | **On-Site** | 20 mins | — |
| **Round 3** | Frontend Website Building Challenge | **Google AI Studio** | 60 mins | 100 pts |

---

## Architecture & Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Framer Motion, Lucide Icons (deployed on **Vercel**)
- **Backend API:** Zero-framework Node.js HTTP server (`server/index.mjs`) with coalesced async disk persistence, proxy-aware rate limiting (`x-forwarded-for`), and collision-free ID/ticket generation (deployed on **Render**)
- **Database:** **Supabase** (`users`, `events`, `tickets`, `payments`, `submissions`) via `server/supabase.mjs`
- **Email Engine:** **Google Workspace SMTP** (`nodemailer` + `qrcode`) via `server/mailer.mjs` sending from `incepta@bietdvg.edu`
- **Sheets Sync:** Google Apps Script Web App (`doPost` webhook) + one-click **`Sync All to Sheets`** from `/admin`
- **Keep-Awake Bot:** GitHub Actions cron workflow (`.github/workflows/keep-awake.yml`) pinging the Render backend every 10 minutes

---

## Portals & Role-Based Access

| Route | Role Access | Purpose |
| :--- | :--- | :--- |
| `/` | Public | Hero, countdown, elaborated prize pool, competition timeline, tracks, organizers & FAQs |
| `/register` | Public / Students | Multi-step team registration, OTP verification, and UPI UTR submission |
| `/tickets` | Participants | Digital 3-Day QR Pass, payment status, and downloadable E-Certificate |
| `/live` | Public | Live published leaderboard |
| `/volunteer` | Volunteer, Organizer, Admin | Room/seat allocation, 3-day attendance, kit & meal perk tracking |
| `/scanner` | Volunteer, Organizer, Admin | Live camera & manual QR pass verification and check-in |
| `/judge` | Judge, Organizer, Admin | 100-point rubric evaluation, qualification status & feedback |
| `/payments` | Treasurer, Organizer, Admin | UPI/UTR verification — approving auto-confirms tickets and emails 3-Day Passes |
| `/organizer` | Organizer, Admin | Event creation, round status control, announcements & staff appointment |
| `/admin` | Admin, Superadmin | Full site content editor (including Rounds), user/role creation, bulk E-Certificate & Pass mailing, CSV exports & Sheets sync |

---

## Local Development Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Backend Environment (`server/.env`)
Create `server/.env` (gitignored) with your own credentials:
```env
PORT=3001
NODE_ENV=development
ALLOWED_ORIGIN=http://localhost:5173
BIET_SECRET=replace-with-random-64-char-hex-secret

# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Google Workspace SMTP (incepta@bietdvg.edu)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=incepta@bietdvg.edu
SMTP_PASS=your-16-char-google-app-password
EMAIL_FROM=INCEPTA • VYOMA <incepta@bietdvg.edu>

# Google Sheets Apps Script Webhook
GOOGLE_SHEETS_WEBHOOK_URL=https://script.google.com/macros/s/your-deployment-id/exec

# UPI Config
BIET_UPI_ID=your-upi-id@bank
BIET_UPI_NAME=INCEPTA

# Bootstrap Superadmin
BOOTSTRAP_ADMIN_EMAIL=admin@adhi.is-a.dev
BOOTSTRAP_ADMIN_PASSWORD_HASH=salt:scrypt_hash_161_chars
BOOTSTRAP_ADMIN_NAME=Superadmin
```

### 3. Run Backend & Frontend
```bash
# Terminal 1 — API Server (http://localhost:3001)
node server/index.mjs

# Terminal 2 — Vite Frontend (http://localhost:5173)
npm run dev
```

### 4. Production Build & Checks
```bash
node --check server/index.mjs
node --check server/mailer.mjs
npm run build
```

---

## Security & Scalability Highlights

- `scrypt` per-user salted password hashing with `crypto.timingSafeEqual` and HMAC-SHA256 signed tokens (`jti` revocation on logout).
- Proxy-aware rate limiting keyed by `${clientIp}:${email}` and `authUser.id` so 500+ students on shared campus Wi-Fi never block each other.
- Duplicate registration prevention, duplicate UTR rejection, and collision-free pass code generation.
- Strict HTML escaping on all dynamic email templates and CORS origin allowlisting.

---

**Organized by VYOMA** • Bapuji Institute of Engineering & Technology, Davangere
