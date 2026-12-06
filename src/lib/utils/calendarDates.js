import { addDays, differenceInCalendarDays, format } from 'date-fns';

const ranges = new Map();

// State and district summaries share the same calendars. Cache only their
// immutable date keys, never counts, so fresh reports always update totals.
export function calendarDates(start, end) {
    const count = differenceInCalendarDays(end, start) + 1;
    if (!Number.isFinite(count) || count < 1) return [];
    const key = `${format(start, 'yyyy-MM-dd')}/${format(end, 'yyyy-MM-dd')}`;
    if (!ranges.has(key)) {
        const days = Object.freeze(
            Array.from({ length: count }, (_, i) => format(addDays(start, i), 'yyyy-MM-dd')),
        );
        if (ranges.size >= 32) ranges.delete(ranges.keys().next().value);
        ranges.set(key, days);
    }
    return ranges.get(key);
}
