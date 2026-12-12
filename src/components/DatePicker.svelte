<script>
    import { onMount } from 'svelte';
    import { readSharedDates, sharedDateUrl } from '$lib/utils/sharedDates.js';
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
    import { timeFormat } from 'd3-time-format';
    import { parseISO, getTime } from 'date-fns';
    import { cn } from '$lib/utils';
    import {
        latestReportedDate,
        dashboardPresetRange,
        defaultDashboardPreset,
    } from '$lib/utils/dashboardSummary.js';
    import { Button } from './external/button';
    import { RangeCalendar } from './external/range-calendar';
    import { CalendarDate, getLocalTimeZone } from '@internationalized/date';

    import * as Popover from './external/popover';
    import * as DropdownMenu from './external/dropdown-menu';

    let showCustomRangePicker = false;
    let preset = $datePreset;
    $: $datePreset = preset;
    $: latest = latestReportedDate($fires_data);
    const formatter = timeFormat('%d %b %Y');
    $: todayDate = parseISO($calendarDay);
    $: maxCalendarDate = new CalendarDate(...$calendarDay.split('-').map(Number));

    let sd = $startDate == null ? null : new Date($startDate),
        ed = $isRangeMode ? new Date($endDate) : null,
        dateString;

    $: season = getMonitoringSeason(todayDate);
    const presets = {
        latest: 'Latest reported',
        today: 'Today',
        yesterday: 'Yesterday',
        month: 'This month',
        all_time: 'All time',
        thirty_days: 'Last 30 days',
        custom: 'Custom',
    };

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
            updateSelection(preset, latest, todayDate);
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
    $: updateSelection(preset, latest, todayDate, value, singleValue);

    function updateSelection(
        selected,
        latestDate,
        currentDay,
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
        const range = dashboardPresetRange(selected || 'today', latestDate, currentDay);
        sd = range.start;
        ed = range.end;
        showCustomRangePicker = false;
        updateDateString();
    }

    function updateDateString() {
        if (!sd) {
            dateString =
                $fires_data?.errors?.PB_historical && $fires_data?.errors?.HR_historical
                    ? 'Could not load data'
                    : 'Loading data…';
            $startDate = $endDate = $highlightedDate = null;
            $isRangeMode = false;
            return;
        }
        const sdString = formatter(sd);

        if (sd && ed) {
            const edString = formatter(ed);
            dateString = sdString + ' – ' + edString + ' ';
            $startDate = getTime(sd);
            $endDate = getTime(ed);
            $highlightedDate = getTime(ed);
            $isRangeMode = true;
        } else {
            dateString = sdString + ' ';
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
        <p class="report-period">
            {#if preset === 'season'}
                {timeFormat('%d %b')(season.start)} – {timeFormat('%d %b %Y')(season.through)}
                {#if season.active}<span>· Season to date</span
                    >{:else if season.crop === 'Paddy' && season.start.getFullYear() === 2026}<span
                        >· ICAR-IARI</span
                    >{/if}
            {:else}
                {dateString}
                {#if sd && preset !== 'custom'} · {presets[preset]}{/if}
            {/if}
        </p>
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
                        Change Dates
                        <ChevronDown
                            class="ml-1 py-0 h-5 w-5 group-data-[state=open]:rotate-180 transition-transform duration-150"
                        />
                    </Button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Content class="w-56" align="start">
                    <DropdownMenu.RadioGroup bind:value={preset}>
                        <DropdownMenu.RadioItem value="season"
                            >{season.crop} season</DropdownMenu.RadioItem
                        >
                        <DropdownMenu.RadioItem value="latest"
                            >Latest reported</DropdownMenu.RadioItem
                        >
                        <DropdownMenu.RadioItem value="today">Today</DropdownMenu.RadioItem>
                        <DropdownMenu.RadioItem value="yesterday">Yesterday</DropdownMenu.RadioItem>
                        <DropdownMenu.RadioItem value="month">This month</DropdownMenu.RadioItem>
                        <DropdownMenu.RadioItem value="thirty_days"
                            >Last 30 days</DropdownMenu.RadioItem
                        >
                        <DropdownMenu.RadioItem value="all_time">All time</DropdownMenu.RadioItem>
                        <DropdownMenu.RadioItem value="custom">Custom</DropdownMenu.RadioItem>
                    </DropdownMenu.RadioGroup>
                </DropdownMenu.Content>
            </DropdownMenu.Root>
        {/key}
        {#if showCustomRangePicker}
            <div class="flex flex-wrap">
                <Popover.Root openFocus>
                    <Popover.Trigger asChild let:builder>
                        <Button
                            variant="outline"
                            class={cn(
                                'max-w-[18rem] justify-start text-left font-normal',
                                !value && 'text-muted-foreground',
                            )}
                            builders={[builder]}
                        >
                            <CalendarIcon class="mr-2 h-4 w-4" />
                            <div class="yaya">
                                {#if value && value.start}
                                    {#if value.end}
                                        {formatter(value.start.toDate(getLocalTimeZone()))} - {formatter(
                                            value.end.toDate(getLocalTimeZone()),
                                        )}
                                    {:else}
                                        {formatter(value.start.toDate(getLocalTimeZone()))}
                                    {/if}
                                {:else if singleValue}
                                    {formatter(singleValue.toDate(getLocalTimeZone()))}
                                {:else}
                                    Select a single date or a date range
                                {/if}
                            </div>
                        </Button>
                    </Popover.Trigger>
                    <Popover.Content class="w-auto p-0" align="start">
                        <RangeCalendar
                            bind:value
                            bind:startValue={singleValue}
                            initialFocus
                            numberOfMonths={1}
                            placeholder={value?.start}
                            minValue={new CalendarDate(2021, 9, 3)}
                            maxValue={maxCalendarDate}
                            pagedNavigation
                        />
                    </Popover.Content>
                </Popover.Root>
                <p class="flex items-center mt-1 pl-1 md:pl-2 text-sm text-dark-grey">
                    Select one date after another to set a range
                </p>
            </div>
        {/if}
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
        font-size: 1rem;
        color: #574d43;
    }
    .date-actions {
        max-width: 100%;
    }
    @media (max-width: 600px) {
        .report-period {
            font-size: 0.875rem;
        }
        .report-controls {
            gap: 8px;
        }
        .report-period span {
            white-space: nowrap;
        }
    }
</style>
