/**
 * Service catalog (price + duration), stored in the MongoDB `service_prices` collection.
 * Seeded once from SERVICE_CATALOG; the receptionist edits price and duration; every lookup reads the cache.
 * shortcut: cache is per server process, reloaded on each change here; multi-instance deploys need a reload signal.
 */
import dbClient from './db.js';
import { getServicePrice } from './servicePricing.js';

export const SERVICE_CATALOG = [
    { name: 'Dental Consultation & Oral Examination', price: 500, unit: '', duration_minutes: 30, category: 'Diagnostic', description: 'Comprehensive dental checkup, soft tissue exam, digital charting, and personalized treatment plan.' },
    { name: 'Oral Prophylaxis (Dental Cleaning)', price: 1200, unit: '', duration_minutes: 45, category: 'Preventive', description: 'Ultrasonic tartar removal, stain prophylaxis, subgingival scaling, and fluoride polish.' },
    { name: 'Tooth Restoration / Light-Cure Composite Filling', price: 1500, unit: 'per surface', duration_minutes: 60, category: 'Restorative', description: 'Aesthetic tooth-colored composite resin restoration for cavities, chips, or fractures.' },
    { name: 'Tooth Extraction (Simple)', price: 1000, unit: '', duration_minutes: 45, category: 'Oral Surgery', description: 'Gentle local anesthesia and tooth removal for unrestorable or loose teeth.' },
    { name: 'Surgical Odontectomy (Impacted Wisdom Tooth)', price: 7500, unit: '', duration_minutes: 90, category: 'Oral Surgery', description: 'Surgical removal of impacted or partially erupted third molars under local anesthesia.' },
    { name: 'Root Canal Therapy (Endodontics)', price: 6000, unit: 'per canal', duration_minutes: 90, category: 'Endodontics', description: 'Infected nerve removal, biological canal shaping, disinfectant therapy, and hermetic obturation.' },
    { name: 'Teeth Whitening / Bleaching', price: 8000, unit: '', duration_minutes: 60, category: 'Cosmetic', description: 'In-clinic professional LED dental whitening session for significant enamel shade brightening.' },
    { name: 'Orthodontic Bracket Adjustment / Braces', price: 1500, unit: 'per visit', duration_minutes: 45, category: 'Orthodontics', description: 'Monthly archwire realignment, bracket rebonding, power-chain change, and bite progression.' }
];

const COLLECTION = 'service_prices';
const NOW = () => new Date(Date.now() + 8 * 3600000).toISOString().replace('T', ' ').slice(0, 19);
const keyOf = name => String(name || '').trim().toLowerCase();
let cache = [];

/** "45 mins" -> 45. Rows seeded before durations were numeric get migrated once. */
function minutesFrom(row) {
    if (Number(row.duration_minutes) > 0) return Number(row.duration_minutes);
    const n = parseInt(String(row.duration || ''), 10);
    return n > 0 ? n : 30;
}

/** Seeds the collection on first run, migrates old rows, then loads the catalog into memory. */
export async function loadServicePrices() {
    let rows = await dbClient.find(COLLECTION, {});
    if (!rows || rows.length === 0) {
        for (const s of SERVICE_CATALOG) {
            await dbClient.insertOne(COLLECTION, { ...s, key: keyOf(s.name), is_active: true, updated_at: NOW() });
        }
        rows = await dbClient.find(COLLECTION, {});
    }
    for (const r of rows) {
        if (!(Number(r.duration_minutes) > 0)) {
            r.duration_minutes = minutesFrom(r);
            await dbClient.updateOne(COLLECTION, { key: r.key }, { $set: { duration_minutes: r.duration_minutes } });
        }
    }
    cache = rows.filter(r => r.is_active !== false);
}

/** Active catalog, in seed order, for patient and receptionist screens. */
export function listServicePrices() {
    return cache.map(r => ({
        name: r.name,
        price: Number(r.price),
        unit: r.unit || '',
        duration_minutes: Number(r.duration_minutes) || 30,
        duration: `${Number(r.duration_minutes) || 30} mins`,
        category: r.category || 'General',
        description: r.description || ''
    }));
}

/** Price for a service name. Catalog first; older appointment names fall back to the legacy alias table. */
export function priceFor(name) {
    const row = cache.find(r => r.key === keyOf(name));
    return row ? Number(row.price) : getServicePrice(name);
}

/** Booked length in minutes for a service name (catalog only; unknown names count as 30). */
export function durationFor(name) {
    const row = cache.find(r => r.key === keyOf(name));
    return row ? Number(row.duration_minutes) || 30 : 30;
}

/** True when the name is a catalog service (used to reject unknown names at booking). */
export function isCatalogService(name) {
    return cache.some(r => r.key === keyOf(name));
}

/** Changes price and/or duration of a catalog service; applies to every screen and new bookings. */
export async function updateService(name, { price, duration_minutes }) {
    const row = cache.find(r => r.key === keyOf(name));
    if (!row) throw new Error('Unknown service.');
    const $set = { updated_at: NOW() };
    if (price !== undefined) $set.price = price;
    if (duration_minutes !== undefined) $set.duration_minutes = duration_minutes;
    await dbClient.updateOne(COLLECTION, { key: keyOf(name) }, { $set });
    await loadServicePrices();
}

/** Adds a new catalog procedure. Name must be unique (case-insensitive). */
export async function addServicePrice({ name, price, unit = '', duration_minutes = 30, category = 'General', description = '' }) {
    const key = keyOf(name);
    if (cache.some(r => r.key === key)) throw new Error('That procedure already exists.');
    await dbClient.insertOne(COLLECTION, { name, key, price, unit, duration_minutes, category, description, is_active: true, updated_at: NOW() });
    await loadServicePrices();
}
