import { parseISO, format, subDays } from 'date-fns';

export const observationUrl =
    'https://stub-the-stubble.github.io/data-pipeline/v2/observations.json';

function validLocation(p) {
    return (
        p &&
        Number.isFinite(p.lat) &&
        Number.isFinite(p.lon) &&
        p.lat >= 27 &&
        p.lat <= 34 &&
        p.lon >= 73 &&
        p.lon <= 78
    );
}

export function validObservations(data) {
    const feed = data?.firms;
    if (
        data?.version !== 1 ||
        !feed?.days ||
        !data.modis ||
        !/^\d{4}-\d\d-\d\dT\d\d:\d\d\+05:30$/.test(feed.through) ||
        !Number.isFinite(Date.parse(feed.through))
    )
        return false;
    const date = parseISO(feed.through.slice(0, 10));
    const days = Object.keys(feed.days).sort().reverse();
    return (
        days.length === 7 &&
        days.every(
            (day, i) =>
                day === format(subDays(date, i), 'yyyy-MM-dd') &&
                ['PB', 'HR'].every((state) => {
                    const points = feed.days[day]?.[state];
                    return (
                        Array.isArray(points) &&
                        points.every(
                            (p) =>
                                validLocation(p) &&
                                /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(p.time) &&
                                ['nominal', 'high'].includes(p.confidence) &&
                                typeof p.district === 'string',
                        )
                    );
                }),
        ) &&
        Object.entries(data.modis).every(
            ([day, row]) =>
                /^\d{4}-\d\d-\d\d$/.test(day) &&
                Number.isFinite(parseISO(day).getTime()) &&
                Array.isArray(row?.points) &&
                row.points.length &&
                row.points.every((p) => validLocation(p) && ['PB', 'HR'].includes(p.state)),
        )
    );
}

export async function fetchObservations(fetcher, signal) {
    const response = await fetcher(observationUrl, { cache: 'no-cache', signal });
    if (!response.ok) throw Error('Satellite observations unavailable');
    const data = await response.json();
    if (!validObservations(data)) throw Error('Invalid satellite observations');
    return data;
}
