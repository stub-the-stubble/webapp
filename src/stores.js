import { writable } from 'svelte/store';
import snapshot from './lib/data/dashboardSnapshot.json';
import {
    latestReportedDate,
    dashboardPresetRange,
    defaultDashboardPreset,
} from './lib/utils/dashboardSummary.js';
import { parseISO } from 'date-fns';
import { getDateISO } from './lib/utils/datetime.js';
const day = getDateISO();
const preset = defaultDashboardPreset(parseISO(day));
const initial = dashboardPresetRange(preset, latestReportedDate(snapshot.data), parseISO(day));

// All fires data
export const fires_data = writable({
    ...snapshot.data,
    pending: { PB_historical: true, HR_historical: true },
});
export const calendarDay = writable(day);
export const datePreset = writable(preset);

// Highlighted date
export const highlightedDate = writable((initial.end ?? initial.start)?.getTime() ?? null);
export const hoverOut = writable(true);
export const startDate = writable(initial.start?.getTime() ?? null);
export const endDate = writable(initial.end?.getTime() ?? null);

//Data mode
export const isRangeMode = writable(Boolean(initial.end));

// UI options
export const isMenuMinimised = writable(false);
