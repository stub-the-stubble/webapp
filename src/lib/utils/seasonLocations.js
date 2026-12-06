import { format, parseISO, subDays } from 'date-fns';
import { getDateIST } from './datetime.js';
import { getMonitoringSeason } from './season.js';
import { selectedLocationDates, loadLocations, summarizeLocations } from './fireLocations.js';
import { validPayload } from './loadFireData.js';

export function validateSeasonPayload(data, state, season) {
    const dates = selectedLocationDates(season.start, season.end, true);
    if (
        data?.version !== 1 ||
        data.state !== state ||
        data.season?.year !== season.start.getFullYear() ||
        data.season?.crop !== season.crop.toLowerCase() ||
        data.season?.start !== dates[0] ||
        data.season?.end !== dates.at(-1) ||
        !data.days ||
        typeof data.days !== 'object' ||
        Array.isArray(data.days)
    )
        return false;
    const reported = Object.keys(data.days).sort();
    const missing = dates.filter((day) => !Object.hasOwn(data.days, day));
    if (
        data.coverage?.expected_days !== dates.length ||
        data.coverage?.reported_days !== reported.length ||
        data.coverage?.through !== (reported.at(-1) ?? null) ||
        JSON.stringify(data.coverage?.missing_dates) !== JSON.stringify(missing)
    )
        return false;
    return reported.every((day) => {
        const daily = data.days[day];
        return (
            dates.includes(day) &&
            daily?.source?.series === 'iari-creams-paddy-v1' &&
            validPayload(daily, false) &&
            daily.locations.every(
                (point) => point.state === state && point.event_id.startsWith(day + ':'),
            )
        );
    });
}

export async function loadSeasonLocations(fetcher, state, dates, signal, cache, options = {}) {
    if (!['PB', 'HR'].includes(state)) throw new RangeError('Unknown state');
    if (!dates.length) return summarizeLocations([], []);
    const season = getMonitoringSeason(parseISO(dates[0]));
    // Older sources and wheat seasons retain their existing daily-file contract.
    if (season.crop !== 'Paddy' || season.start.getFullYear() !== 2026)
        return loadLocations(fetcher, state, dates, signal, cache, options);
    if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
    const mutableFrom = format(subDays(getDateIST(), 1), 'yyyy-MM-dd');
    const saved = dates.map((day) => cache?.get(`${state}/${day}`));
    if (
        saved.every(
            (daily, index) =>
                dates[index] < mutableFrom &&
                daily?.source?.series === 'iari-creams-paddy-v1' &&
                (!options.totals || options.totals[dates[index]] === daily.total) &&
                daily.locations.every(
                    (point) =>
                        point.state === state && point.event_id.startsWith(dates[index] + ':'),
                ),
        )
    )
        return { ...summarizeLocations(saved, dates), timedOut: false };
    const controller = new AbortController();
    const cancel = () => controller.abort();
    signal.addEventListener('abort', cancel, { once: true });
    let timedOut = false;
    const timeout = setTimeout(() => {
        timedOut = true;
        cancel();
    }, options.requestTimeoutMs ?? 12000);
    try {
        const response = await fetcher(
            `https://stub-the-stubble.github.io/data-pipeline/v2/${state}/seasons/${format(
                season.start,
                'yyyy',
            )}-paddy.json`,
            { signal: controller.signal, cache: 'no-cache' },
        );
        if (!response.ok || !response.headers.get('content-type')?.includes('application/json'))
            throw new Error('Season unavailable');
        const data = await response.json();
        if (!validateSeasonPayload(data, state, season)) throw new Error('Invalid season');
        if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
        const results = dates.map((day) => {
            const daily = data.days[day];
            if (!daily || (options.totals && options.totals[day] !== daily.total)) return null;
            cache?.set(`${state}/${day}`, daily);
            return daily;
        });
        return { ...summarizeLocations(results, dates), timedOut: false };
    } catch (error) {
        if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
        return { ...summarizeLocations([], dates), timedOut, loadError: true };
    } finally {
        clearTimeout(timeout);
        signal.removeEventListener('abort', cancel);
    }
}
