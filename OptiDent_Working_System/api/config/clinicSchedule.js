/**
 * Clinic-wide schedule from Super Admin → Clinic Working Hours (system_settings.clinic_profile).
 * Every booking and schedule screen reads it through here, so a saved change applies to the whole system.
 * Cached in memory and refreshed on every save and at startup.
 */
import dbClient from './db.js';
import { ClinicHoursHelper } from './clinicHoursHelper.js';

const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FALLBACK_SLOTS = ['08:00 AM', '09:00 AM', '10:00 AM', '11:00 AM', '01:00 PM', '02:00 PM', '03:00 PM', '04:00 PM'];
const TRACKED = {
    operating_days: 'Operating days',
    opening_time: 'Opening time',
    closing_time: 'Closing time',
    lunch_break: 'Lunch break',
    time_slots: 'Time slots',
    specific_off_dates: 'Closed dates',
    specific_extra_dates: 'Extra open dates',
    custom_date_hours: 'Special hours',
    timezone: 'Timezone',
    operating_hours: 'Hours shown to patients'
};

let cache = null;

/** "Mon - Fri", "Mon, Wed", "Mon - Sun" -> Set of weekday names */
export function parseDays(str) {
    const s = String(str || '').trim();
    const set = new Set();
    if (!s || /^closed$/i.test(s)) return set;
    if (/^mon\s*-\s*sun$/i.test(s) || /^all/i.test(s)) return new Set(WEEK);
    for (const part of s.split(',')) {
        const p = part.trim();
        const m = /^([A-Za-z]{3})\s*-\s*([A-Za-z]{3})$/.exec(p);
        if (m) {
            const from = WEEK.findIndex(d => d.toLowerCase() === m[1].toLowerCase());
            const to = WEEK.findIndex(d => d.toLowerCase() === m[2].toLowerCase());
            if (from < 0 || to < 0) continue;
            for (let i = from; ; i = (i + 1) % 7) { set.add(WEEK[i]); if (i === to) break; }
        } else {
            const d = WEEK.find(x => x.toLowerCase() === p.toLowerCase());
            if (d) set.add(d);
        }
    }
    return set;
}

/** Loads the saved clinic schedule into memory. Call after every save and at startup. */
export async function refreshClinicSchedule() {
    const s = await dbClient.findOne('system_settings', { setting_type: 'clinic_profile' }) || {};
    const slots = Array.isArray(s.time_slots) && s.time_slots.length
        ? s.time_slots
        : ClinicHoursHelper.generateSlots(s.opening_time || '08:00 AM', s.closing_time || '05:00 PM', s.lunch_break !== false);
    cache = {
        slots,
        days: parseDays(s.operating_days || 'Mon - Fri'),
        offDates: new Set(Array.isArray(s.specific_off_dates) ? s.specific_off_dates : []),
        extraDates: new Set(Array.isArray(s.specific_extra_dates) ? s.specific_extra_dates : []),
        customHours: s.custom_date_hours && typeof s.custom_date_hours === 'object' ? s.custom_date_hours : {},
        changedAt: s.schedule_changed_at || '',
        summary: s.schedule_summary || ''
    };
}

/** Grid of start times the clinic offers (saved slots, or the fallback before settings exist). */
export function clinicSlots() {
    return cache && cache.slots.length ? [...cache.slots] : [...FALLBACK_SLOTS];
}

/** Whether the clinic is open on a date (YYYY-MM-DD), with the reason when it is closed. */
export function clinicDayStatus(date) {
    if (!cache) return { open: true, reason: '' };
    if (cache.offDates.has(date)) return { open: false, reason: `The clinic is closed on ${date}.` };
    if (cache.extraDates.has(date)) return { open: true, reason: '' };
    const [y, m, d] = String(date).split('-').map(Number);
    const weekday = WEEK[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
    if (!cache.days.has(weekday)) return { open: false, reason: `The clinic is closed on ${weekday} (operating days are set by the Super Admin).` };
    return { open: true, reason: '' };
}

/** Special hours the Super Admin set for a date, if any. */
export function clinicCustomHours(date) {
    return cache?.customHours?.[date] || null;
}

/** What the patient dashboard shows about the latest schedule change. */
export function clinicChangeInfo() {
    return { changedAt: cache?.changedAt || '', summary: cache?.summary || '' };
}

const show = v => (Array.isArray(v) ? (v.length ? v.join(', ') : 'none') : (typeof v === 'object' && v ? `${Object.keys(v).length} special day(s)` : String(v ?? '—')));

/** Human-readable list of schedule fields that differ between the saved and the new settings. */
export function scheduleChanges(before, after) {
    const out = [];
    for (const [key, label] of Object.entries(TRACKED)) {
        if (after[key] === undefined) continue;
        const a = JSON.stringify(before[key] ?? null), b = JSON.stringify(after[key]);
        if (a === b) continue;
        out.push(`${label}: ${show(before[key])} → ${show(after[key])}`);
    }
    return out;
}
