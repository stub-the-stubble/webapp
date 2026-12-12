import { format, parseISO, startOfMonth, subDays } from 'date-fns';
import { periodTotal, isCount } from './datahelpers.js';
import { seasonCoverage, getMonitoringSeason } from './season.js';

// Shared views need a report from both states. Individual pages use their own history.
export function reportDates(data, state, today) {
    const series = (state ? [state] : ['PB', 'HR'])
        .map((code) => data?.[code + '_historical']?.total?.dates)
        .filter(Boolean);
    return Object.keys(series[0] ?? {})
        .filter((day) => (!today || day <= today) && series.every((dates) => isCount(dates[day])))
        .sort();
}

export function latestReportedDate(data) {
    return reportDates(data).at(-1) ?? null;
}

export function reportRangeLabel(start, end) {
    if (start == null) return '';
    if (end == null || +start === +end) return format(start, 'd MMM yyyy');
    const sameYear = new Date(start).getFullYear() === new Date(end).getFullYear();
    if (sameYear && new Date(start).getMonth() === new Date(end).getMonth())
        return format(start, 'd') + '–' + format(end, 'd MMM yyyy');
    return format(start, sameYear ? 'd MMM' : 'd MMM yyyy') + ' – ' + format(end, 'd MMM yyyy');
}

export function reportPresets(days, today) {
    const latest = days.at(-1);
    const previous = days.at(-2);
    const season = getMonitoringSeason(today);
    const options = [];
    const add = (id, label) => {
        const { start, end } = dashboardPresetRange(id, latest, today, previous);
        options.push({ id, label, date: reportRangeLabel(start, end) });
    };
    const first = format(season.start, 'yyyy-MM-dd');
    const last = format(season.through, 'yyyy-MM-dd');
    if (days.some((day) => day >= first && day <= last)) add('season', season.crop + ' season');
    if (latest) add('latest', 'Latest report');
    if (previous) add('previous', 'Previous report');
    if (latest) {
        const end = parseISO(latest);
        const week = days[0] <= format(subDays(end, 6), 'yyyy-MM-dd');
        const month = days[0] <= format(subDays(end, 29), 'yyyy-MM-dd');
        if (week) add('week', 'Last 7 days');
        if (month) add('thirty_days', 'Last 30 days');
        const n = end.getDate();
        if (
            n > 1 &&
            !(n === 7 && week) &&
            !(n === 30 && month) &&
            latest.slice(0, 7) === previous?.slice(0, 7)
        )
            add('month', format(end, 'MMMM'));
    }
    return options;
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

export function dashboardPresetRange(preset, latestDate, today, previousDate) {
    const reported = reportedDate(latestDate);
    const through = reported && reported <= today ? reported : today;
    switch (preset) {
        case 'season': {
            const { start, through } = getMonitoringSeason(today);
            return { start, end: through };
        }
        case 'latest':
            return { start: reported, end: null };
        case 'previous':
            return { start: reportedDate(previousDate), end: null };
        case 'week':
            return { start: subDays(through, 6), end: through };
        case 'today':
            return { start: today, end: null };
        case 'yesterday':
            return { start: subDays(today, 1), end: null };
        case 'month': {
            return { start: startOfMonth(through), end: through };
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
