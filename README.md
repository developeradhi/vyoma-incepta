# INCEPTA — *The Beginning of the Brilliance*

[![Architecture diagram](https://gitdiagram.com/diagram-badge.svg)](https://gitdiagram.com/developeradhi/vyoma-incepta?utm_source=readme&utm_medium=badge)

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

## Workflow & Task Architecture

```mermaid
flowchart TD
    U["Participants & Staff"] --> Web["Web Portal (incepta.vyoma.cc.cd)"]
    U --> iOS["iPhone Staff PWA (/staff-app)"]
    U --> APK["Android App (Incepta-app.apk)"]

    Web --> Auth["Auth & RBAC (/api/auth/*)"]
    iOS --> Auth
    APK --> Auth

    Auth --> Vol["Volunteer / Supervisor (/scanner, /supervisor)"]
    Auth --> Tre["Treasurer (/payments)"]
    Auth --> Jud["Judge (/judge)"]
    Auth --> Cert["Certificate Issuer (/certificates)"]
    Auth --> Org["Organizer (/organizer)"]
    Auth --> SA["Superadmin (/admin)"]

    Vol -->|"Sub-2ms O(1) QR + Day 1-3 Check-In"| API["Node.js API (server/index.mjs)"]
    Tre -->|"Approve / Reject UPI"| API
    Jud -->|"4x25 Rubric Grading"| API
    Cert -->|"Upload Templates + Propose Name/Email Edits"| API
    Org -->|"Edit Event (No Deadline), Rounds, Quiz Pause/Resume"| API

    SA -->|"Mandatory Bulk Password"| Gate{"Bulk / Admin Lock Gate"}
    Gate -->|"Approve/Reject Certificates + Name/Email Fixes"| API
    Gate -->|"Alter / Reverse Attendance"| API
    Gate -->|"Bulk Place Assignment"| API
    Gate -->|"Async Broadcast Mail (Unsent-Only)"| Mailer["Mailer Queue (Batches of 5)"]
    Gate -->|"Add Teams (/register), Full Quiz Control, Delete"| API

    API -->|"5s Debounced + Immediate Flush"| DB["Local JSON + Supabase"]
    API -->|"Parallel Webhooks"| Sheets["Dual Google Sheets (Primary + Secondary)"]
    Mailer -->|"Gmail SMTP"| Inbox["Participant Inboxes"]
```

## Working Efficiency

- **Sub-2ms Check-In & Zero Stale State**: The Android app pre-indexes all tickets in an O(1) `HashMap` (including `-P1`..`-P4` personal pass suffixes), scans `480×360` CameraX frames, and auto-refreshes every 10s, on tab switch, on app resume, and after every mutation.
- **Non-Blocking Async Broadcasts**: `POST /api/events/:id/broadcast-mail` returns `202` in **< 1 second**, sends in concurrent batches of `5` in the background, and persists `ev.broadcastHistory` after each batch so repeat runs automatically skip already-emailed participants.
- **Strict Role & Bulk-Password Isolation**: Public `/register` is closed (`403` for non-superadmin), Organizers cannot touch deadlines/questions/deletions, Certificate Issuers can only submit templates & name/email edit requests as `pending_approval`, and every Superadmin bulk/destructive action (certificates, attendance reversal, bulk place, broadcast mail, deletes) is rate-limited and gated by `BULK_MAIL_PASSWORD_HASH`.
- **Single-Schema Persistence & Dual-Sheet Sync**: All event/round/quiz/certificate data lives cleanly inside existing Supabase tables without schema changes, while every operational change syncs in parallel to both Primary and Secondary Google Sheets.

---

**Organized by VYOMA & UniCS Forum** • Bapuji Institute of Engineering & Technology, Davangere
