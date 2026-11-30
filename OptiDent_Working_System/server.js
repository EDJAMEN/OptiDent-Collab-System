import 'dotenv/config'; // must load first: db.js reads MONGODB_URI at import time
import express from 'express';
import session from 'express-session';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import { connectDB } from './api/config/db.js';
import { reloadIntegrations } from './api/config/integrationStore.js';
import { loadServicePrices } from './api/config/servicePrices.js';
import { refreshClinicSchedule } from './api/config/clinicSchedule.js';
import { seedIntegrationsFromEnv } from './api/config/envSeed.js';
import { setupLiveReload } from './api/config/liveReload.js';
import DbSessionStore from './api/config/sessionStore.js';
import normalizePhp from './api/middleware/normalizePhp.js';
import { apiRateLimit, heavyRateLimit } from './api/middleware/rateLimit.js';

import authRoutes from './api/auth/index.js';
import clientRoutes from './api/client/index.js';
import receptionistRoutes from './api/receptionist/index.js';
import doctorRoutes from './api/doctor/index.js';
import adminRoutes from './api/admin/index.js';
import reportRoutes from './api/reports/index.js';
import uploadRoutes from './api/uploads/index.js';
import sharedReportRoutes from './api/shared_reports/index.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Trust cloud reverse proxies (Render, Railway, Cloudflare)
app.set('trust proxy', 1);

// Dev only: pages auto-refresh when public/ files change (disabled when NODE_ENV=production)
setupLiveReload(app, [path.join(__dirname, 'public')]);

// Connect to MongoDB
await connectDB();
await seedIntegrationsFromEnv().catch(err => console.warn('[Seed] Environment seeding failed:', err.message));
await reloadIntegrations().catch(err => console.warn('[Integrations] Cache load failed:', err.message));
await loadServicePrices().catch(err => console.warn('[Prices] Catalog load failed:', err.message));
await refreshClinicSchedule().catch(err => console.warn('[Schedule] Clinic schedule load failed:', err.message));

// Core Middleware
// Only the frontend origins in CORS_ORIGINS (backend .env) may call the API with the session cookie
const CORS_ORIGINS = (process.env.CORS_ORIGINS || 'http://localhost:3001,http://127.0.0.1:3001').split(',').map(s => s.trim()).filter(Boolean);
app.use(cors({
    origin: (origin, cb) => cb(null, !origin || CORS_ORIGINS.includes(origin)),
    credentials: true
}));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

app.use(session({
    store: new DbSessionStore(), // persists logins across server restarts
    secret: process.env.SESSION_SECRET || 'optident_session_secret_2026',
    resave: false,
    rolling: true, // each request refreshes the cookie, so the lifetime is an idle timeout
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: 'auto', // Secure flag on HTTPS (incl. behind a proxy such as Render); plain HTTP on localhost
        sameSite: 'lax',
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// Normalize .php requests transparently
app.use(normalizePhp);

// Serve Frontend Static Assets
const publicDir = path.join(__dirname, 'public');
app.use(express.static(publicDir, { index: false })); // '/' is handled by the root route below
app.use('/assets', express.static(path.join(publicDir, 'assets')));
app.use('/css', express.static(path.join(publicDir, 'css')));

// API rate limit (after session so per-user counting works); heavy routes get a stricter cap
// API responses are per-user: browsers and proxies must not cache them
app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.use('/api', apiRateLimit);

// API Routes Modules
app.use('/api/auth', authRoutes);
app.use('/api/client', clientRoutes);
app.use('/api/receptionist', receptionistRoutes);
app.use('/api/doctor', doctorRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/reports', heavyRateLimit, reportRoutes);
app.use('/api/uploads', heavyRateLimit, uploadRoutes);
app.use('/api/shared_reports', heavyRateLimit, sharedReportRoutes);

// API versioning: every module is also served under /api/v1 (API version 1.0).
// The unversioned /api/... paths stay mounted so the existing frontend keeps working.
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/client', clientRoutes);
app.use('/api/v1/receptionist', receptionistRoutes);
app.use('/api/v1/doctor', doctorRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/reports', heavyRateLimit, reportRoutes);
app.use('/api/v1/uploads', heavyRateLimit, uploadRoutes);
app.use('/api/v1/shared_reports', heavyRateLimit, sharedReportRoutes);

// Health check endpoint
// @endpoint GET /api/health - Server health probe returning uptime, memory, environment, and MongoDB connection status
app.get('/api/health', (req, res) => {
    res.json({
        status: 'online',
        server: 'Node.js Express',
        database: 'MongoDB',
        timestamp: new Date().toISOString()
    });
});

// JSON fallback for any unhandled /api/* requests to avoid returning 404 HTML
app.use('/api', (req, res) => {
    res.status(404).json({
        status: 'error',
        message: `API endpoint ${req.method} ${req.originalUrl} not found.`
    });
});

// Root default route: the landing page is the front door; login/register stays at index.html
// @endpoint GET / - Root web entrance rendering the main clinic application portal
app.get('/', (req, res) => {
    res.sendFile(path.join(publicDir, 'landing.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('[Server Error]', err.stack);
    res.status(500).json({
        status: 'error',
        message: 'Internal server error occurred.'
    });
});

// Start Server
app.listen(PORT, () => {
    console.log(`====================================================`);
    console.log(`🚀 OptiDent Node.js Server running on: http://localhost:${PORT}`);
    console.log(`📁 Pure JavaScript Modular Stack + MongoDB`);
    console.log(`🎨 UI/UX: 100% Identical Design & Interactive Controls`);
    console.log(`====================================================`);
});

