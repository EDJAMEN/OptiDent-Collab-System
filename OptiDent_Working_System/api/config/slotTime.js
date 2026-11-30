/**
 * Time-window helpers for appointment slots.
 * Slots are on an hourly grid ("08:00 AM"). A booking blocks its real duration, so a 90-minute
 * procedure needs 90 free minutes, and any gap in the day (lunch break) cannot be crossed.
 */
const SLOT_MIN = 60;

export function toMinutes(label) {
    const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(String(label || '').trim());
    if (!m) return null;
    let h = Number(m[1]) % 12;
    if (m[3].toUpperCase() === 'PM') h += 12;
    return h * 60 + Number(m[2]);
}

/** Blocked minute ranges for a day: gaps between grid slots (lunch) and everything after the last slot. */
export function blockedRanges(slotLabels, closeMinOverride) {
    const mins = slotLabels.map(toMinutes).filter(v => v !== null).sort((a, b) => a - b);
    const ranges = [];
    for (let i = 0; i < mins.length - 1; i++) {
        if (mins[i + 1] - mins[i] > SLOT_MIN) ranges.push([mins[i] + SLOT_MIN, mins[i + 1]]);
    }
    const close = closeMinOverride ?? (mins.length ? mins[mins.length - 1] + SLOT_MIN : 0);
    return { ranges, close, open: mins[0] ?? 0 };
}

/** True when [start, start+duration) fits inside the open hours, avoids gaps, and overlaps no booking. */
export function windowFree(start, duration, day, bookings) {
    const end = start + duration;
    if (start < day.open || end > day.close) return false;
    if (day.ranges.some(([a, b]) => start < b && end > a)) return false;
    return !bookings.some(b => start < b.end && end > b.start);
}

/** Bookings on a day as minute ranges. Appointments without a stored duration count as one slot. */
export function bookingRanges(appointments) {
    return appointments
        .map(a => {
            const start = toMinutes(a.time_slot || a.appointment_time);
            if (start === null) return null;
            const dur = Number(a.duration_minutes) > 0 ? Number(a.duration_minutes) : SLOT_MIN;
            return { start, end: start + dur };
        })
        .filter(Boolean);
}

/** Clinic-local date (YYYY-MM-DD) and minutes from midnight right now, in Asia/Manila. */
export function manilaNow() {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
    return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

/** True when a slot start (minutes from midnight) on `date` is already in the past. */
export function slotPassed(date, startMin, now = manilaNow()) {
    return date < now.date || (date === now.date && startMin <= now.minutes);
}

/** Minutes from midnight -> "09:30 AM" */
export function fromMinutes(m) {
    const h24 = Math.floor(m / 60);
    const h = h24 % 12 || 12;
    return `${String(h).padStart(2, '0')}:${String(m % 60).padStart(2, '0')} ${h24 >= 12 ? 'PM' : 'AM'}`;
}

/** Grid slots (labels) that a booking starting at startMin for durMin minutes overlaps. */
export function occupiedLabels(slotLabels, startMin, durMin) {
    return slotLabels.filter(t => {
        const s = toMinutes(t);
        return s < startMin + durMin && s + SLOT_MIN > startMin;
    });
}
