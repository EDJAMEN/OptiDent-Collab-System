/**
 * Login lockout driven by Super Admin → Access Security → "Max Failed Logins" (system_settings.max_login_attempts).
 * Failures are counted per IP + email. Reaching the limit locks that pair for LOCK_MINUTES.
 * shortcut: in-memory store, resets on restart and is per server instance; move to the database if you run several instances.
 */
import dbClient from '../config/db.js';

const WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;
const hits = new Map(); // "ip|email" -> { count, first, lockedUntil }
let cachedMax = { value: 5, at: 0 };

async function maxAttempts() {
    if (Date.now() - cachedMax.at > 30000) {
        const s = await dbClient.findOne('system_settings', { setting_type: 'clinic_profile' });
        const n = parseInt(s?.max_login_attempts, 10);
        cachedMax = { value: n >= 3 ? n : 5, at: Date.now() };
    }
    return cachedMax.value;
}

const keyOf = (req, email) => `${req.ip}|${String(email || '').trim().toLowerCase()}`;

/** Express middleware for POST /login: rejects locked IP+email pairs before any password check. */
export function loginLockout(req, res, next) {
    const key = keyOf(req, req.body?.email);
    const rec = hits.get(key);
    if (rec?.lockedUntil) {
        if (rec.lockedUntil > Date.now()) {
            const mins = Math.ceil((rec.lockedUntil - Date.now()) / 60000);
            return res.status(429).json({ status: 'error', message: `Too many failed login attempts. Try again in ${mins} minute(s).` });
        }
        hits.delete(key);
    }
    next();
}

/** Call on every failed login (unknown email or wrong password). */
export async function recordLoginFailure(req, email) {
    const key = keyOf(req, email);
    const now = Date.now();
    let rec = hits.get(key);
    if (!rec || now - rec.first > WINDOW_MS) rec = { count: 0, first: now };
    rec.count++;
    if (rec.count >= await maxAttempts()) rec.lockedUntil = now + LOCK_MS;
    hits.set(key, rec);
}

/** Call on successful login. */
export function clearLoginFailures(req, email) {
    hits.delete(keyOf(req, email));
}

/**
 * Request rate limit for API calls (stops page refresh spam from hanging the server).
 * Fixed window per logged-in user (or per IP before login). Over the limit → 429 + Retry-After.
 * shortcut: in-memory counters, per server instance; move to the database or Redis if you run several instances.
 */
function makeLimiter(scope, windowMs, max) {
    const counters = new Map(); // "scope|who" -> { count, reset }
    setInterval(() => {
        const now = Date.now();
        for (const [k, c] of counters) if (c.reset <= now) counters.delete(k);
    }, windowMs).unref();

    return function limiter(req, res, next) {
        const who = req.session?.user_id ? `u:${req.session.user_id}` : `ip:${req.ip}`;
        const key = `${scope}|${who}`;
        const now = Date.now();
        let c = counters.get(key);
        if (!c || c.reset <= now) {
            c = { count: 0, reset: now + windowMs };
            counters.set(key, c);
        }
        c.count++;
        if (c.count > max) {
            const retry = Math.ceil((c.reset - now) / 1000);
            res.set('Retry-After', String(retry));
            return res.status(429).json({ status: 'error', message: `Too many requests. Please wait ${retry} second(s) and try again.` });
        }
        next();
    };
}

/** All /api calls: 300 requests per minute per user. */
export const apiRateLimit = makeLimiter('api', 60 * 1000, 300);

/** Heavy routes (reports, PDFs, uploads): 30 requests per minute per user. */
export const heavyRateLimit = makeLimiter('heavy', 60 * 1000, 30);
