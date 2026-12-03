# INCEPTA — *The Beginning of the Brilliance*

> **Official Event Operations, Registration, Pass Distribution & Live Judging Platform**  
> **Organized by VYOMA & UniCS Forum** • Bapuji Institute of Engineering & Technology (BIET), Davangere  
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

## Architecture & Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Framer Motion, Lucide Icons (deployed on **Vercel**)
- **Backend API:** Zero-framework Node.js HTTP server (`server/index.mjs`) with coalesced async disk persistence, proxy-aware rate limiting (`x-forwarded-for`), and collision-free ID/ticket generation (deployed on **Render**)
- **Database:** **Supabase** (`users`, `events`, `tickets`, `payments`, `submissions`) via `server/supabase.mjs`
- **Email Engine:** **Google Workspace** (`incepta@bietdvg.edu`) via Google Apps Script HTTPS relay + `nodemailer` + `qrcode` in `server/mailer.mjs`
- **Sheets Sync:** Google Apps Script Web App (`doPost` webhook) + automatic startup sync
- **Keep-Awake Bot:** GitHub Actions cron workflow (`.github/workflows/keep-awake.yml`) pinging the Render backend every 10 minutes

---

## Security & Scalability Highlights

- `scrypt` per-user salted password hashing with `crypto.timingSafeEqual` and HMAC-SHA256 signed tokens (`jti` revocation on logout).
- Proxy-aware rate limiting keyed by `${clientIp}:${email}` and `authUser.id` so 500+ students on shared campus Wi-Fi never block each other.
- Duplicate registration prevention, duplicate UTR rejection, and collision-free pass code generation.
- Strict HTML escaping on all dynamic email templates, SSRF-safe webhook validation, and CORS origin allowlisting.

---

**Organized by VYOMA & UniCS Forum** • Bapuji Institute of Engineering & Technology, Davangere
