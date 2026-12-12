<script>
    import { onMount } from 'svelte';
    import { readSharedDates, sharedDateUrl } from '$lib/utils/sharedDates.js';
    import { calendarDates } from '$lib/utils/calendarDates.js';
    import { getMonitoringSeason } from '$lib/utils/season.js';
    import { CalendarIcon, ChevronDown } from 'lucide-svelte';
    import {
        highlightedDate,
        startDate,
        endDate,
        isRangeMode,
        fires_data,
        hoverOut,
        calendarDay,
        datePreset,
    } from '../stores.js';
    import { parseISO, getTime, format } from 'date-fns';
    import {
        reportDates,
        reportPresets,
        reportRangeLabel,
        dashboardPresetRange,
        defaultDashboardPreset,
    } from '$lib/utils/dashboardSummary.js';
    import { Button } from './external/button';
    import { RangeCalendar } from './external/range-calendar';
    import { CalendarDate, getLocalTimeZone } from '@internationalized/date';

    import * as Popover from './external/popover';
    import * as DropdownMenu from './external/dropdown-menu';

    export let stateCode = null;
    let showCustomRangePicker = false;
    let calendarOpen = false;
    function openCalendar() {
        requestAnimationFrame(() => {
            calendarOpen = true;
        });
    }
    let preset = $datePreset;
    $: $datePreset = preset;
    $: days = reportDates($fires_data, stateCode, $calendarDay);
    $: latest = days.at(-1);
    $: previous = days.at(-2);
    $: todayDate = parseISO($calendarDay);
    $: presets = reportPresets(days, todayDate);
    $: maxCalendarDate = new CalendarDate(...(latest ?? $calendarDay).split('-').map(Number));
    $: available = new Set(days);
    $: isDateDisabled = (date) => !available.has(date.toString());

    let sd = $startDate == null ? null : new Date($startDate),
        ed = $isRangeMode ? new Date($endDate) : null,
        dateString;

    $: season = getMonitoringSeason(todayDate);

    //These values use CalendarDate from @internationalized/date library
    const calendar = (date) =>
        date
            ? new CalendarDate(date.getFullYear(), date.getMonth() + 1, date.getDate())
            : undefined;
    let value = {
        start: preset === 'custom' ? calendar(sd) : undefined,
        end: preset === 'custom' ? calendar(ed) : undefined,
    };

    let singleValue = preset === 'custom' && !ed ? calendar(sd) : undefined;

    let urlReady = false;
    let lastWrittenSelection;
    onMount(() => {
        const restore = () => {
            urlReady = false;
            const shared = readSharedDates(window.location.search, $calendarDay);
            value = shared?.end ? { start: calendar(shared.start), end: calendar(shared.end) } : {};
            singleValue = shared && !shared.end ? calendar(shared.start) : undefined;
            preset = shared ? 'custom' : defaultDashboardPreset(todayDate);
            if (shared) {
                sd = shared.start;
                ed = shared.end;
            }
            updateSelection(preset, latest, todayDate, previous);
            lastWrittenSelection = `${sd?.getTime()}/${ed?.getTime()}/${preset === 'season'}`;
            urlReady = true;
        };
        restore();
        urlReady = true;
        window.addEventListener('popstate', restore);
        return () => window.removeEventListener('popstate', restore);
    });
    function persistDates() {
        if (!urlReady || !sd) return;
        const selectionKey = `${sd.getTime()}/${ed?.getTime()}/${preset === 'season'}`;
        const url = new URL(window.location.href);
        url.searchParams.delete('start');
        url.searchParams.delete('end');
        const nextUrl =
            preset === 'season' && !season.active
                ? url.pathname + url.search + url.hash
                : sharedDateUrl(window.location.href, sd, ed);
        const currentUrl = window.location.pathname + window.location.search + window.location.hash;
        if (selectionKey !== lastWrittenSelection) {
            lastWrittenSelection = selectionKey;
            if (nextUrl !== currentUrl) window.history.pushState(window.history.state, '', nextUrl);
        }
    }

    let previousDay = $calendarDay;
    $: if ($calendarDay !== previousDay) {
        previousDay = $calendarDay;
        if (urlReady && !readSharedDates(window.location.search, $calendarDay)) {
            preset = defaultDashboardPreset(todayDate);
        }
    }
    $: updateSelection(preset, latest, todayDate, previous, value, singleValue);

    $: expected = sd && ed ? calendarDates(sd, ed) : [];
    $: complete =
        expected.length > 1 &&
        (stateCode || ($fires_data?.PB_historical && $fires_data?.HR_historical)) &&
        expected.every((day) => available.has(day));

    function updateSelection(
        selected,
        latestDate,
        currentDay,
        previousDate,
        rangeValue = value,
        single = singleValue,
    ) {
        $hoverOut = true;
        if (selected === 'custom') {
            if (rangeValue?.start && rangeValue?.end) {
                sd = rangeValue.start.toDate(getLocalTimeZone());
                ed = rangeValue.end.toDate(getLocalTimeZone());
            } else if (single) {
                sd = single.toDate(getLocalTimeZone());
                ed = null;
            }
            showCustomRangePicker = true;
            updateDateString();
            return;
        }
        const range = dashboardPresetRange(
            selected || 'latest',
            latestDate,
            currentDay,
            previousDate,
        );
        sd = range.start;
        ed = range.end;
        showCustomRangePicker = false;
        updateDateString();
    }

    function updateDateString() {
        if (!sd) {
            dateString =
                $fires_data?.errors?.PB_historical && $fires_data?.errors?.HR_historical
                    ? 'Data unavailable'
                    : 'Loading data…';
            $startDate = $endDate = $highlightedDate = null;
            $isRangeMode = false;
            return;
        }
        dateString = reportRangeLabel(sd, ed);

        if (sd && ed) {
            $startDate = getTime(sd);
            $endDate = getTime(ed);
            $highlightedDate = getTime(ed);
            $isRangeMode = true;
        } else {
            $startDate = getTime(sd);
            $highlightedDate = getTime(sd);
            $isRangeMode = false;
            $endDate = null;
        }
        persistDates();
    }
</script>

<div class="report-controls">
    <div>
        <h2 class="report-heading">
            {preset === 'season' ? season.crop + ' season' : 'Crop fire reports'}
        </h2>
        <div class="report-period">
            {#if showCustomRangePicker}
                <div class="flex flex-wrap">
                    <Popover.Root bind:open={calendarOpen} openFocus>
                        <Popover.Trigger asChild let:builder>
                            <Button
                                variant="ghost"
                                class="h-auto px-0 py-1 text-sm underline"
                                builders={[builder]}
                                disabled={!latest}
                            >
                                <CalendarIcon class="mr-2 h-4 w-4" />
                                {dateString}
                            </Button>
                        </Popover.Trigger>
                        <Popover.Content class="w-auto p-0" align="start">
                            <RangeCalendar
                                bind:value
                                bind:startValue={singleValue}
                                initialFocus
                                numberOfMonths={1}
                                placeholder={sd && available.has(format(sd, 'yyyy-MM-dd'))
                                    ? calendar(sd)
                                    : maxCalendarDate}
                                {isDateDisabled}
                                minValue={new CalendarDate(2021, 9, 3)}
                                maxValue={maxCalendarDate}
                                pagedNavigation
                            />
                        </Popover.Content>
                    </Popover.Root>
                </div>
            {:else}{dateString}{/if}
            {#if complete}<span class="whitespace-nowrap"
                    >{expected.length} of {expected.length} days</span
                >{/if}
        </div>
    </div>
    <div class="date-actions">
        {#key urlReady}
            <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild let:builder>
                    <Button
                        variant="outline"
                        builders={[builder]}
                        disabled={!urlReady}
                        class="group max-w-[8rem] md:max-w-[10rem] text-sm text-dark-grey border-light-brown hover:bg-light-orange"
                    >
                        Change dates
                        <ChevronDown
                            class="ml-1 py-0 h-5 w-5 group-data-[state=open]:rotate-180 transition-transform duration-150"
                        />
                    </Button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Content class="w-80 max-w-[94vw]" align="end">
                    <DropdownMenu.RadioGroup bind:value={preset}>
                        {#each presets as option}
                            <DropdownMenu.RadioItem value={option.id}>
                                {option.label}
                                {#if option.date}<span
                                        class="ml-auto pl-2 text-right text-xs text-dark-grey"
                                        >{option.date}</span
                                    >{/if}
                            </DropdownMenu.RadioItem>
                        {/each}
                        <DropdownMenu.RadioItem value="all_time">All time</DropdownMenu.RadioItem>
                        <DropdownMenu.RadioItem value="custom" on:click={openCalendar}
                            >Custom dates</DropdownMenu.RadioItem
                        >
                    </DropdownMenu.RadioGroup>
                </DropdownMenu.Content>
            </DropdownMenu.Root>
        {/key}
    </div>
</div>

<style>
    .report-controls,
    .date-actions {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
    }
    .report-controls {
        justify-content: space-between;
        margin-bottom: 18px;
    }
    .report-heading {
        font-size: clamp(1.35rem, 2.6vw, 1.85rem);
        font-weight: 650;
        letter-spacing: -0.025em;
    }
    .report-period {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 0 12px;
        font-size: 1rem;
        color: #574d43;
    }
    .report-period span {
        font-size: 0.875rem;
    }
    .date-actions {
        max-width: 100%;
    }
    @media (max-width: 600px) {
        .report-period {
            flex-direction: column;
            align-items: flex-start;
            font-size: 0.875rem;
        }
        .report-controls {
            gap: 8px;
        }
    }
</style>
