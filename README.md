<p align="center">
  <img src="docs/banner.svg" alt="OptiDent Dental Clinic Management System" width="100%">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-20.12%2B-339933?logo=node.js&logoColor=white" alt="Node.js 20.12+">
  <img src="https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white" alt="Express 4">
  <img src="https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white" alt="MongoDB">
  <img src="https://img.shields.io/badge/API-v1.0-0ea5e9" alt="API v1.0">
  <img src="https://img.shields.io/badge/license-ISC-blue" alt="ISC license">
</p>

<h3 align="center">One platform for the whole dental clinic: from the first booking to the final bill.</h3>

<p align="center">
  OptiDent connects the patient, the front desk, the dentist and the administrator in one secure web system.
  Patients book and track their visits, receptionists run the queue, doctors chart treatments,
  and administrators manage staff, settings and reports, all with role-based access control.
</p>

---

## Highlights

- **Role-based access:** four roles (Super Admin, Receptionist, Doctor, Patient) with per-feature permissions.
- **Smart scheduling:** real-time slot availability that respects clinic hours, lunch breaks, doctor schedules and service duration.
- **Live front desk:** check-in, queue ordering and status updates for every visit.
- **Clinical records:** odontogram charting, diagnoses, procedure notes and shared reports.
- **Billing and reports:** service price catalog, invoices, PDF reports and traffic analytics.
- **Integrations:** Google Sign-In, Google Calendar sync, Gmail notifications, Cloudinary photo storage, reCAPTCHA and QR appointment passes, all managed from the Gateway Center.
- **Secure by design:** bcrypt password hashing, AES-256-GCM encryption of integration keys, login rate limiting, audit logging and session-based access.

## Screenshots

<table>
  <tr>
    <td><img src="docs/screenshots/landing.png" alt="Landing page"></td>
    <td><img src="docs/screenshots/admin_dashboard.png" alt="Admin dashboard"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/doctor_dashboard.png" alt="Doctor dashboard"></td>
    <td><img src="docs/screenshots/client_dashboard.png" alt="Patient dashboard"></td>
  </tr>
</table>

## Architecture

```
          ┌──────────────────────┐        JSON API (/api/v1)        ┌──────────────────────┐        ┌──────────────┐
          │  OptiDent_Frontend   │ ───────────────────────────────▶ │ OptiDent_Working_    │ ─────▶ │   MongoDB    │
          │  HTML · JS · CSS     │ ◀─────────────────────────────── │ System (Express API) │ ◀───── │   (Atlas)    │
          │  port 3001           │       session cookie · JSON      │  port 3000           │        └──────────────┘
          └──────────────────────┘                                  └──────────────────────┘
```

The frontend and the backend are separate apps. The browser only talks to the API; it never touches the database.

## Project layout

```
OptiDent_Working_System/   Backend API (server.js, api/, MongoDB access)
OptiDent_Frontend/         Frontend pages (public/) and a small static server
docs/                      README images
```

## Quick start

Requirements: Node.js 20.12 or newer, and MongoDB (Atlas or local).

1. **Backend**
   ```
   cd OptiDent_Working_System
   cp .env.example .env        # then fill in your own values
   npm install
   npm start                   # http://localhost:3000
   ```
2. **Frontend** (second terminal)
   ```
   cd OptiDent_Frontend
   cp .env.example .env        # public values only (API base URL)
   npm start                   # http://localhost:3001
   ```

Open **http://localhost:3001**.

Secrets (database URI, session secret, mail and Google keys) belong only in the backend `.env`. Both `.env` files are git-ignored.

## API

- Every module is served under the versioned path `/api/v1/...` (API version 1.0). The unversioned `/api/...` paths also work.
- Modules: `auth`, `client`, `receptionist`, `doctor`, `admin`, `reports`, `uploads`, `shared_reports`.
- Responses are JSON with a `status` field. Protected routes need a logged-in session cookie and return `401` without one.
- Example: `GET http://localhost:3000/api/v1/auth/recaptcha_config`

---

<p align="center"><sub>Built for the OptiDent Dental Clinic · Academic project</sub></p>
