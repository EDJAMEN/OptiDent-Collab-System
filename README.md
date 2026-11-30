# OptiDent Dental Clinic Management System

OptiDent is a web system for running a dental clinic: patient registration, appointment booking, the front-desk queue, doctor charting, billing, reports, and administration.

It is built with Node.js (Express) and MongoDB, with plain HTML and JavaScript pages. The backend and frontend run as two separate apps.

## Roles

- **Super Admin / Admin:** users and roles, system settings, integrations (Gateway Center), audit logs, recovery vault, reports.
- **Receptionist:** register patients, book and reschedule appointments, check in patients, manage the queue, service prices, billing, upload shared reports.
- **Doctor:** upcoming visits, appointment requests, duty schedule, clinical charting, shared reports.
- **Patient:** book, reschedule and cancel appointments, view history, appointment QR pass.

## Project layout

```
OptiDent_Working_System/   Backend API (server.js, api/, MongoDB access)
OptiDent_Frontend/         Frontend pages (public/) and a small static server
```

## Setup

Requirements: Node.js 20.12 or newer, and MongoDB (Atlas or local).

1. Backend
   ```
   cd OptiDent_Working_System
   cp .env.example .env        # then fill in your own values
   npm install
   npm start                   # http://localhost:3000
   ```
2. Frontend (in a second terminal)
   ```
   cd OptiDent_Frontend
   cp .env.example .env        # public values only (API base URL)
   npm start                   # http://localhost:3001
   ```

Put secrets (database URI, session secret, mail and Google keys) only in the backend `.env`. The `.env` files are git-ignored.

## API

- Every module is served under the versioned path `/api/v1/...` (API version 1.0). The unversioned `/api/...` paths also work.
- Modules: `auth`, `client`, `receptionist`, `doctor`, `admin`, `reports`, `uploads`, `shared_reports`.
- Responses are JSON with a `status` field. Protected routes need a logged-in session cookie and return `401` without one.
- Example: `GET http://localhost:3000/api/v1/auth/recaptcha_config`

