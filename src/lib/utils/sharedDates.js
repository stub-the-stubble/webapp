import { format, isValid, parseISO } from 'date-fns';

export function readSharedDates(search, today) {
    const params = new URLSearchParams(search);
    if (!params.has('start') && !params.has('end')) return null;
    const valid = (value) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return false;
        const date = parseISO(value);
        return (
            isValid(date) &&
            format(date, 'yyyy-MM-dd') === value &&
            value >= '2021-09-03' &&
            value <= today
        );
    };
    const start = params.get('start'),
        end = params.get('end');
    if (!valid(start) || (end !== null && (!valid(end) || end < start))) return null;
    return { start: parseISO(start), end: end === null ? null : parseISO(end) };
}

export function sharedDateUrl(currentUrl, start, end) {
    const url = new URL(currentUrl);
    url.searchParams.set('start', format(start, 'yyyy-MM-dd'));
    if (end) url.searchParams.set('end', format(end, 'yyyy-MM-dd'));
    else url.searchParams.delete('end');
    return url.pathname + url.search + url.hash;
}
