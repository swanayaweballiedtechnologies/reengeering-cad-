# SWANOVA — Production Deployment & Environment Documentation

**Product:** SWANOVA — *Create Beyond Imagination.*  
**Parent Company:** Swanaya Media Enterprises  
**Database Schema Migration Baseline:** Version 5 (`005_swanova_website_cms_and_enquiries`)

## 1. Architecture Overview

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Three.js / WebGL, Lucide Icons.
- **Backend:** Node.js + Express (`server.ts`) exposing versioned REST APIs under `/api/v1/*`.
- **Database Support:**
  - **Swanaya Cloud:** PostgreSQL (run versioned migrations `001`–`005` in `src/server/db/migrations/registry.ts`).
  - **Customer Hosted:** PostgreSQL, MySQL, MariaDB, SQL Server, or MongoDB connectors managed via the Admin Database Infrastructure Manager.
  - **Offline Desktop:** Embedded SQLite via Tauri v2 (`src-tauri/`) with conflict-aware sync (`/api/v1/sync/*`).
- **Website & CRM Persistence:** Enquiries, configurable pricing plans, multi-platform release statuses, and site configuration are persisted server-side in `data/swanova-db.json` (and ready for PostgreSQL via `DATABASE_URL`).

## 2. Environment Variables

Configure secrets strictly via server-side environment variables (never exposed in `VITE_*` client variables):

- `GEMINI_API_KEY`: Server-side API key for SWANOVA AI design workflows.
- `DATABASE_URL`: PostgreSQL connection URI for cloud deployment.
- `AUTH_TOKEN_SECRET`: 32+ byte secret used to sign short-lived access tokens and MFA challenges.
- `SUPER_ADMIN_PASSWORD`: Initial Super Admin password for automated environment provisioning.
- `ENQUIRY_NOTIFY_EMAIL`: Target inbox (`Swanayamediaenterprisesoffical@gmail.com`).
- `ENQUIRY_WEBHOOK_URL` / `SMTP_*`: Optional outbound notification transport for submitted enquiries.

## 3. Build & Run Commands

```bash
npm install
npm run lint
npm run build
npm start
```

Server listens on port `3000` (`0.0.0.0:3000`).
