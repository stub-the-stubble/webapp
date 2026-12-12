import { format, parseISO, startOfMonth, subDays } from 'date-fns';
import { periodTotal, isCount } from './datahelpers.js';
import { seasonCoverage, getMonitoringSeason } from './season.js';

// Start on a date with observations, rather than an unpublished calendar day.
// As states arrive independently, use the most recent date shared by those loaded.
export function latestReportedDate(data) {
    const series = ['PB', 'HR']
        .map((state) => data?.[`${state}_historical`]?.total?.dates)
        .filter(Boolean);
    if (!series.length) return null;
    return (
        Object.keys(series[0])
            .filter((day) => series.every((dates) => isCount(dates[day])))
            .sort()
            .at(-1) ?? null
    );
}

export function summaryPeriods(data, selectedDate, seasonDate = selectedDate) {
    if (selectedDate == null || !Number.isFinite(new Date(selectedDate).getTime())) return [];
    const end = new Date(selectedDate);
    const previous = subDays(end, 1);
    const season = seasonCoverage(data, new Date(seasonDate));
    return [
        { label: format(end, 'd MMM'), value: periodTotal(data, end) },
        { label: format(previous, 'd MMM'), value: periodTotal(data, previous) },
        {
            label: format(end, 'MMM') + ' to date',
            value: periodTotal(data, startOfMonth(end), end),
        },
        { label: season.crop + ' season', value: season.value, coverage: season },
    ];
}

export function reportedDate(value) {
    return value ? parseISO(value) : null;
}

export function dashboardPresetRange(preset, latestDate, today) {
    const reported = reportedDate(latestDate);
    const through = reported && reported <= today ? reported : today;
    switch (preset) {
        case 'season': {
            const { start, through } = getMonitoringSeason(today);
            return { start, end: through };
        }
        case 'latest':
            return { start: reported, end: null };
        case 'today':
            return { start: today, end: null };
        case 'yesterday':
            return { start: subDays(today, 1), end: null };
        case 'month': {
            const start = startOfMonth(today);
            return { start, end: through >= start ? through : today };
        }
        case 'thirty_days':
            return { start: subDays(through, 29), end: through };
        case 'all_time':
            return { start: new Date(2021, 8, 3), end: through };
        default:
            throw new RangeError('Unknown dashboard date preset');
    }
}

export function defaultDashboardPreset(today) {
    return getMonitoringSeason(today).active ? 'latest' : 'season';
}
