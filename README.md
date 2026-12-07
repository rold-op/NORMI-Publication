# Norminian Publication Office Management & Graduation Archive System

**Institution:** Northern Mindanao Colleges, Inc. (NORMI) — Est. 1946 (*Domus Excellentia*)  
**Architecture:** Full-stack monorepo separated into `frontend/`, `backend/`, `api/`, and `database/`.

---

## Folder Structure

- `frontend/` — React 18 + Vite + TypeScript + Tailwind CSS client app (60-30-10 archival design system, hover-activated dropdowns, client-side `<canvas>` 800×800px 80% JPEG compression, CSV roster preview & alumni linking, Academic Progression Drawer, and all 5 editorial modules).
- `backend/` — Node.js + Express + TypeScript API server (`sharp` JPEG optimization & EXIF stripping, `multer` strict `image/jpeg` filter, `csv-parse` alumni matcher, Supabase JWT verification, and RBAC guards).
- `api/` — Shared TypeScript DTO contracts, Zod validation schemas, and OpenAPI 3.1 specification (`openapi.yaml`).
- `database/` — Ordered Supabase PostgreSQL migrations (`001`–`004`), 4-tier Row-Level Security (RLS) policies, `graduation-photos` storage bucket configuration, and seed data (`seeds/seed_normi_archive.sql`).

---

## Local Development

### 1. Database (`database/`)
Follow `database/README.md` to run `migrations/001` through `004` (and optionally `seeds/seed_normi_archive.sql`) in your Supabase SQL Editor.

### 2. Backend (`backend/`)
```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

### 3. Frontend (`frontend/`)
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
> Note: When Supabase/backend environment variables are omitted, the frontend automatically runs with pre-seeded NORMI archival data and `localStorage` persistence so all five modules, JPEG compression, CSV alumni linking, and progression timelines work immediately.

---

## Deployment
- **Frontend (`frontend/`)**: Deploy to **Vercel** (root directory `frontend`, build command `npm run build`, output `dist`) with `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_API_BASE_URL`.
- **Backend (`backend/`)**: Deploy to **Render** (root directory `backend`, build command `npm install && npm run build`, start command `npm start`) with `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `FRONTEND_ORIGIN`.
