# College Management System (`TEAM-71851` / `CM-PROJ-020`)

A full-stack, responsive **College Management System** built with **Next.js (App Router)**, **Express.js**, and **MongoDB**.

---

## Tech Stack
- **Frontend (`frontend/`):** Next.js 16 (App Router, Turbopack), React 19, TypeScript/JavaScript, Tailwind CSS v4, Lucide React, Recharts, Axios
- **Backend (`src/`, `modules/academic/`):** Node.js 24, Express 5, MongoDB 7+/8+, Zod validation, Helmet, CORS, `express-rate-limit`
- **Containerization:** `Dockerfile` included for the backend API

---

## Project Structure
```text
College-Management-System/
├── frontend/               # Next.js Admin, Faculty & Student portals
│   ├── src/app/            # App Router pages (/login, /admin/*, /faculty/*, /student/*)
│   ├── src/components/     # Shared UI (AppShell, DataTable, Modal, StatCard, etc.)
│   ├── src/services/       # Live API service layer (adminService, facultyService, studentService)
│   └── .env.example        # Frontend environment variable template
├── src/                    # Express core API (auth, departments, courses, users, offerings, enrollments, sessions)
├── modules/academic/       # Academic module (attendance, grades, announcements, student dashboard, reports)
├── scripts/                # Database seed script (demo-data.js, seed.js)
├── test/                   # Backend integration tests
├── .env.example            # Backend environment variable template
├── Dockerfile              # Production backend container
├── API.md                  # Core API specification
├── DATABASE.md             # MongoDB collections & indexes
└── PROJECT_COMPLETION_AUDIT.md
```

---

## Local Setup

### Prerequisites
- Node.js 24+
- Local MongoDB 7.0+ (running on `127.0.0.1:27017`) or MongoDB Atlas

### 1. Backend Setup
```bash
npm install
cp .env.example .env
# Edit .env and set DEMO_PASSWORD (12–128 chars) and MONGODB_URI
npm run seed
npm start
```
Backend runs at `http://localhost:4000` (`GET /health` returns `core` + `academic` modules).

### 2. Frontend Setup
```bash
cd frontend
npm install
cp .env.example .env.local
# Set NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api
# Set NEXT_PUBLIC_USE_MOCK_DATA=false
npm run dev
```
Frontend runs at `http://localhost:3000`.

### Production Build
```bash
cd frontend
npm run build
npm start
```

---

## Demo Accounts (Seeded via `npm run seed`)
All demo accounts use the fictional `DEMO_PASSWORD` set in your local `.env`:
| Email | Role |
| --- | --- |
| `admin@college.example` | Admin |
| `faculty@college.example` | Faculty (assigned to demo offering) |
| `faculty2@college.example` | Faculty (unassigned — verifies RBAC) |
| `student@college.example` | Student (enrolled in demo offering) |
| `student2@college.example` | Student (ready to enroll during walkthrough) |

---

## Key Features
- **Department & Course Setup:** Full CRUD with referential-integrity delete checks, semester/credits/description fields, search & filters.
- **Student Enrollment:** Admin enrollment, duplicate prevention, profile updates, roster views.
- **Timetable Management:** Exact ISO UTC dates, create/edit/delete sessions, **server-side room & faculty conflict detection** (`409 CONFLICT`), weekly/daily views.
- **Attendance Recording:** `PRESENT` / `LATE` / `ABSENT` marking, confirmation dialog, duplicate-session protection, low-attendance alerts (`< 75%`).
- **Marks & Grade Publication:** Draft vs Published workflow, atomic publication, `statusHistory` audit trail, strict server-side hiding of drafts from students.
- **Announcements & Student Dashboard:** Audience-scoped (`ALL`, `STUDENT`, `FACULTY`), draft/publish/edit/delete support, live student dashboard.
- **Semester Report Export:** Live `/api/reports/semester` endpoint with **CSV export** and **Print/PDF** report view from Admin Dashboard.
- **Responsive Animated UI:** Unified light academic theme across Admin, Faculty, Student, Home, and Login with mobile drawer navigation and `prefers-reduced-motion` support.

---

## API & Documentation
- Core API: [API.md](API.md)
- Academic API: [modules/academic/API.md](modules/academic/API.md)
- Database Schema: [DATABASE.md](DATABASE.md) & [modules/academic/DATABASE.md](modules/academic/DATABASE.md)
- Completion Audit: [PROJECT_COMPLETION_AUDIT.md](PROJECT_COMPLETION_AUDIT.md)

---

## Deployment Guide

### Backend (Render / Railway / Docker)
1. Set environment variables: `MONGODB_URI` (Atlas), `MONGODB_DB` (use a `_demo` DB for demos), `PORT`, `CORS_ORIGINS` (exact deployed frontend HTTPS origin), `REQUIRE_ACADEMIC_MODULE=1`, `DEMO_PASSWORD`.
2. Build with the included `Dockerfile` (`docker build -t college-management-api .`) or run `npm start`.
3. Seed demo data once: `npm run seed`.
4. Verify `https://<backend-host>/health` returns `{"data":{"status":"ok","modules":["core","academic"]}}`.

### Frontend (Vercel)
1. Import repository with Root Directory set to `frontend`.
2. Set `NEXT_PUBLIC_API_BASE_URL=https://<backend-host>/api` and `NEXT_PUBLIC_USE_MOCK_DATA=false`.
3. Deploy and verify login, RBAC, and primary journey on desktop & mobile.

---

## Troubleshooting
- **CORS error:** Ensure backend `CORS_ORIGINS` matches your exact frontend origin with no trailing slash.
- **401 after restart:** Sign in again at `/login` to obtain a fresh Bearer token.
- **Seed refused:** `MONGODB_DB` must end with `_demo` and `DEMO_PASSWORD` must be 12–128 characters.
