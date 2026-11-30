/**
 * Startup seeding from environment variables (Render "Environment" tab).
 * For each integration whose credentials are ALL present in env, the keys are encrypted, saved to the
 * database, and the integration is switched on. Anything with missing credentials stays off, so an
 * unset reCAPTCHA can never block logins. Keys already saved in the database are left untouched.
 */
import dbClient from './db.js';
import { encryptToken, getEncryptionKey, hintOf } from './encryptionHelper.js';
import { INTEGRATION_FIELDS, cleanIntegrationInput } from '../../public/js/integrationFields.js';

// integration key -> { field name: environment variable name }
const ENV_MAP = {
    google_auth_enabled: { client_id: 'GOOGLE_CLIENT_ID', client_secret: 'GOOGLE_CLIENT_SECRET' },
    smtp_email_enabled: { smtp_user: 'SMTP_USER', smtp_pass: 'SMTP_PASS' },
    recaptcha_enabled: { site_key: 'RECAPTCHA_SITE_KEY', secret_key: 'RECAPTCHA_SECRET_KEY' },
    google_calendar_sync: { service_account_json: 'GOOGLE_SERVICE_ACCOUNT_JSON' },
    cloudinary_enabled: { cloud_name: 'CLOUDINARY_CLOUD_NAME', api_key: 'CLOUDINARY_API_KEY', api_secret: 'CLOUDINARY_API_SECRET' },
    qr_api_enabled: { api_key: 'QR_API_KEY' },
    pdf_api_enabled: { api_key: 'PDFSHIFT_API_KEY' }
};

// Plain on/off switches that default to ON
const DEFAULT_ON = ['allow_non_admin_logins', 'patient_self_registration', 'patient_online_booking', 'patient_rescheduling_enabled'];

export async function seedIntegrationsFromEnv() {
    if (!getEncryptionKey()) {
        console.warn('[Seed] INTEGRATION_ENCRYPTION_KEY missing; environment keys were not stored.');
        return;
    }
    const filter = { setting_type: 'clinic_profile' };
    const settings = await dbClient.findOne('system_settings', filter) || {};
    const integrations = { ...(settings.integrations || {}) };
    const credentials = { ...(settings.integration_credentials || {}) };
    const hints = { ...(settings.masked_tokens || {}) };
    const started = [];

    for (const [key, envMap] of Object.entries(ENV_MAP)) {
        // Admin switched this integration off in the Gateway Center: do not turn it back on from .env at boot
        if (integrations[key] === false) continue;
        if (credentials[key]) {
            if (integrations[key] !== true) { integrations[key] = true; started.push(key); }
            continue;
        }
        const fields = {};
        for (const [field, envName] of Object.entries(envMap)) {
            const v = (process.env[envName] || '').trim();
            if (v) fields[field] = v;
        }
        if (Object.keys(fields).length !== Object.keys(envMap).length) continue; // incomplete: stays off
        try {
            cleanIntegrationInput(key, fields); // same format checks as the admin screen
        } catch (err) {
            console.warn(`[Seed] ${key} skipped: ${err.message}`);
            continue;
        }
        const secretName = INTEGRATION_FIELDS[key].find(f => f.secret).name;
        const hintSource = key === 'google_calendar_sync' ? JSON.parse(fields[secretName]).private_key_id : fields[secretName];
        credentials[key] = Object.fromEntries(Object.entries(fields).map(([n, v]) => [n, encryptToken(v)]));
        hints[key] = hintOf(hintSource);
        integrations[key] = true;
        started.push(key);
    }

    for (const key of DEFAULT_ON) {
        if (integrations[key] === undefined) integrations[key] = true;
    }

    if (started.length || Object.keys(integrations).length !== Object.keys(settings.integrations || {}).length) {
        await dbClient.updateOne('system_settings', filter, {
            $set: { integrations, integration_credentials: credentials, masked_tokens: hints, updated_at: new Date().toISOString() }
        }, { upsert: true });
        console.log(`[Seed] Switched on from environment: ${started.join(', ') || '(defaults only)'}`);
    }
}
