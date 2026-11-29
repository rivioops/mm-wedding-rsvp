# Mike & Meg — Interactive Wedding Invitation, RSVP Platform & Admin Portal

> A bespoke full-stack digital wedding suite crafted for **Mike & Meg’s Wedding (22 May 2027 · Singapore)** — featuring an interactive wax-seal envelope invitation, curated 4-rack attire lookbook, real-time multi-guest RSVP & concern system, automated HTML confirmation emails, and a passcode-protected Admin Guest Ledger.

[![Live Demo](https://img.shields.io/badge/Live%20Site-mm--wedding--rsvp.vercel.app-521420?style=flat-square)](https://mm-wedding-rsvp.vercel.app/)
![Stack](https://img.shields.io/badge/Frontend-HTML5%20%7C%20CSS3%20%7C%20Vanilla%20JS-d4af37?style=flat-square)
![Backend](https://img.shields.io/badge/API-Vercel%20Serverless%20(Node.js)-000000?style=flat-square)
![Database](https://img.shields.io/badge/Database-Supabase%20PostgreSQL%20%2B%20RLS-3ecf8e?style=flat-square)

---

## System Architecture

```mermaid
flowchart LR
    Guest["Guest Browser (/)"] -->|"POST /api/rsvp & /api/concerns"| API["Vercel Serverless (/api/*)"]
    Admin["Couple Admin Browser (/admin)"] -->|"HMAC Cookie + CRUD & CSV Export"| API
    API -->|"Service Role (Server-Only + RLS)"| DB[("Supabase PostgreSQL")]
    API -->|"Branded Receipt Email"| Email["Gmail SMTP (Nodemailer)"]
```

---

## Tech Stack

| Layer | Technologies & Libraries | Purpose |
| --- | --- | --- |
| **Client Invitation (`/`)** | Semantic HTML5, Vanilla CSS3, Vanilla ES6+, SVG | Zero-bundle-bloat invitation UI, custom typography (`The Seasons`, `New Icon Script`, `The Overthinkers`), responsive breakpoints |
| **Admin Portal (`/admin`)** | Vanilla HTML5, CSS Grid/Flexbox, Vanilla ES6+ | Passcode-gated guest ledger (`noindex, nofollow`), live headcount KPIs, filtering, editing, concern inbox, RSVP override switch |
| **Backend API (`/api/*`)** | Node.js Serverless Functions on **Vercel** | Input validation, deadline & override enforcement, timing-safe passcode login, HMAC cookie auth, CRUD & CSV export |
| **Database** | **Supabase (PostgreSQL)** + Row-Level Security | Persists `rsvps`, `rsvp_concerns`, and `app_settings` with strict server-only access policies |
| **Email Delivery** | **Nodemailer** (Gmail SMTP) | Branded burgundy-and-gold HTML confirmation receipts via Gmail App Password (zero custom domain required) |
| **Testing** | Node.js built-in Test Runner (`node --test`) | 17 unit and mocked-handler integration tests covering validation, HMAC cookies, headcount math, SMTP email receipts, CSV safety, and API routes |
| **Hosting & CI/CD** | **Vercel** + GitHub multi-branch workflow | Automatic deployments across `client-frontend`, `backend`, `admin`, and `main` |

---

## Project Execution & Engineering Highlights

### 1. Cross-Browser Envelope Animation (Including Legacy iPadOS WebKit)
- Designed an interactive SVG wax-seal envelope intro (`index.html`, `styles.css`) paired with ambient piano playback (`assets/audio/collide-piano.mp3`).
- Solved a legacy WebKit `transform-style: preserve-3d` rendering defect where SVG `<feDropShadow>` caused the envelope top flap to visually detach mid-flip on older iPads. Replaced 3D backface flipping with a **two-phase 90° hinge handoff** anchored at `y=0..1` and intrinsic `padding-top` aspect-ratio fallbacks.

### 2. Interactive 4-Rack Wardrobe & Lookbook Experience
- Built a swipeable wardrobe showcase (`script.js`) across four wedding roles (**Principal Sponsors · Ninang**, **Principal Sponsors · Ninong**, **Guests · Ladies**, **Guests · Gentlemen**) with custom transparent garment assets (`assets/attire/*.png`), color swatch previews, and an expandable multi-lookbook collage modal (`assets/images/lookbook-*.jpg`).

### 3. Universal Social Share Card (`og:image`)
- Designed a bespoke **1200×630** luxury link preview card (`assets/images/og-preview.jpg`) under 300 KB with complete Open Graph and Twitter Card metadata so links shared in iMessage, WhatsApp, Messenger, and Telegram render reliably across iOS, Android, and desktop.

### 4. Multi-Guest RSVP & Linked Concern Workflow
- Supports **1–4 guest names per party** (tracking accurate individual headcounts separately from party submissions), conditional travel/accommodation inputs for overseas vs. Singapore guests, live Facebook/Messenger link & handle validation, and post-RSVP concern/correction messages linked via foreign key (`rsvp_id`) with graceful fallback if a parent record is removed.
- Automatically syncs open/closed status from `/api/status` while maintaining a client-side deadline fallback (`28 February 2027, 23:59:59 SGT`).

### 5. Security-First Serverless API & Passcode Session Auth
- **Database Lockdown:** All Supabase tables (`supabase/schema.sql`) enable Row-Level Security with zero public `anon` policies; only Vercel Serverless Functions holding `SUPABASE_SERVICE_ROLE_KEY` can query or mutate guest PII.
- **Stateless Signed Sessions:** Admin login (`api/admin/login.js`) performs SHA-256 timing-safe passcode verification (`crypto.timingSafeEqual`) and issues a 7-day **HMAC-SHA256 signed `HttpOnly`, `SameSite=Lax`, `Secure` cookie** (`api/_lib/auth.js`).
- **Export Hardening:** CSV downloads (`api/admin/export.js`) prepend a UTF-8 BOM (`\uFEFF`) for clean Excel rendering and neutralize spreadsheet formula injection (`=`, `+`, `-`, `@`).

### 6. Automated Gmail SMTP Branded Email Receipts
- `api/_lib/email.js` builds bespoke burgundy & ivory HTML + plain-text confirmation emails tailored to the guest's attendance (`Joyfully Accepts`, `Ceremony Only`, `Reception Only`, or `Regretfully Declines`) with venue addresses and travel details.
- Sends receipts via **Nodemailer** + **Gmail SMTP** (`SMTP_USER` + Google App Password `SMTP_PASS`) with zero custom domain purchase needed — never blocking RSVP persistence if email delivery fails.

### 7. Dedicated Couple Admin Ledger (`/admin`)
- Tracks **Attending Guests**, **Ceremony Headcount (2:00 PM)**, **Reception Headcount (5:30 PM)**, **Overseas Guests**, **Declined**, and **Open Concerns**.
- Supports instant search, category filter chips, clickable `m.me/` Messenger links / one-click copy, inline party editing & private seating/VIP notes, concern resolution tracking, manual RSVP Open/Closed toggle, and one-click CSV export.

---

## Repository Structure

```text
├── index.html              # Guest wedding invitation & RSVP experience
├── styles.css              # Invitation layout, envelope hinges & responsive rules
├── script.js               # Envelope, wardrobe carousel, audio & RSVP client logic
├── admin/
│   ├── index.html          # Passcode-protected Admin Guest Ledger (noindex)
│   ├── admin.css           # Burgundy & ivory editorial dashboard styles
│   └── admin.js            # Auth state, headcount KPIs, CRUD modals & concern inbox
├── api/
│   ├── _lib/
│   │   ├── auth.js         # Timing-safe passcode check & HMAC session cookies
│   │   ├── email.js        # Nodemailer Gmail SMTP HTML confirmation receipts
│   │   ├── http.js         # JSON body parser, HTML escaping & safe CSV serializer
│   │   ├── stats.js        # Party vs. individual ceremony/reception headcount math
│   │   ├── supabase.js     # Server-only Supabase client
│   │   └── validation.js   # Shared payload validation & deadline override evaluator
│   ├── admin/
│   │   ├── export.js       # GET  /api/admin/export  (Authenticated CSV download)
│   │   ├── login.js        # GET/POST /api/admin/login
│   │   ├── logout.js       # POST /api/admin/logout
│   │   └── rsvps.js        # GET/PATCH/DELETE /api/admin/rsvps
│   ├── concerns.js         # POST /api/concerns
│   ├── rsvp.js             # POST /api/rsvp
│   └── status.js           # GET  /api/status
├── supabase/
│   └── schema.sql          # Tables (rsvps, rsvp_concerns, app_settings), triggers & RLS
├── tests/
│   └── backend.test.js     # Unit & API handler test suite (node --test)
├── assets/                 # Attire PNGs, lookbook collages, venue photos, fonts, audio
├── .env.example            # Required environment variable template
├── vercel.json             # Clean URLs & X-Robots-Tag noindex headers for /admin & /api
└── package.json
```

---

## Development Workflow

The project was structured and integrated across focused feature branches before merging into `main`:
1. **`client-frontend`** — Interactive invitation UI, responsive breakpoints, envelope animation fixes, curated attire racks/lookbooks, and OG preview card.
2. **`backend`** — Supabase schema, Vercel serverless endpoints, dual-provider email receipts, passcode session auth, unit/integration tests, and client form wiring.
3. **`admin`** — Passcode-protected guest management dashboard and concern resolution portal.
4. **`main`** — Unified production branch deployed on Vercel.

---

## Setup & Deployment Guide

### 1. Database Setup (Supabase)
1. Create a free project on [Supabase](https://supabase.com/).
2. Open **SQL Editor**, paste [`supabase/schema.sql`](supabase/schema.sql), and execute it to create `rsvps`, `rsvp_concerns`, `app_settings`, triggers, indexes, and RLS policies.
3. Copy your **Project URL** and **service_role** key (Project Settings → API).

### 2. Local Development & Tests
```bash
npm install
cp .env.example .env.local
# Fill in SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_PASSCODE, SESSION_SECRET, and email credentials

# Run automated unit & mocked API integration tests
npm test

# Run locally with Vercel CLI (serves both static frontend & /api/* serverless functions)
npx vercel dev
```

### 3. Production Environment Variables (Vercel)
Configure the following under **Vercel Project Settings → Environment Variables**:

| Variable | Required | Description |
| --- | --- | --- |
| `SUPABASE_URL` | Yes | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-side Supabase key (never exposed to clients) |
| `ADMIN_PASSCODE` | Yes | Couple passcode used to sign into `/admin` |
| `SESSION_SECRET` | Yes | Long random string used to sign `HttpOnly` admin cookies |
| `SMTP_USER` & `SMTP_PASS` | Optional* | Gmail address & 16-character Google App Password for RSVP confirmation receipts |
| `SMTP_HOST` & `SMTP_PORT` | Optional | Defaults to `smtp.gmail.com` and `465` |
| `EMAIL_FROM` | Optional | Custom sender display name & address (e.g. `Mike & Meg Wedding <...@gmail.com>`) |
| `SITE_URL` | Optional | Canonical URL used inside confirmation email links |

*\*Configure `SMTP_USER` + `SMTP_PASS` to enable automated confirmation receipts.*
