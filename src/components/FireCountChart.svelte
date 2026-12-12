<script>
    import { onMount } from 'svelte';
    import { scaleLinear, scaleTime } from 'd3-scale';
    import { axisLeft, axisBottom } from 'd3-axis';
    import { max, extent, bisector } from 'd3-array';
    import { timeFormat } from 'd3-time-format';
    import { timeDay } from 'd3-time';
    import { format } from 'd3-format';
    import { select, pointer } from 'd3-selection';
    import { area, curveStep } from 'd3-shape';
    import { highlightedDate, endDate, startDate, isRangeMode, hoverOut } from '../stores.js';
    import { get_filtered_data } from '$lib/utils';
    import { periodTotal } from '$lib/utils/datahelpers.js';
    import { differenceInDays } from 'date-fns';

    export let data,
        height = 300;

    let visible = false;
    let svg,
        svgSelection,
        highlightedCount,
        data_filtered = [],
        data_filtered_object = {};
    let xScale, yMax, yScale;
    let chartWidth = 600;
    let condenseChart = false;
    let dimensions = {
        width: 600,
        height: height,
        marginLeft: 48,
        marginRight: 24,
        marginTop: 12,
        marginBottom: 40,
    };
    $: if (chartWidth) {
        dimensions.width = Math.max(240, chartWidth);
        updateGraph(data_filtered);
        updateHighlightedDate($highlightedDate);
    }

    onMount(() => {
        // svg dom element is only available after mount
        svgSelection = select(svg);
        addEventListeners();

        const show = () => {
            visible = true;
            updateGraph(data_filtered);
            updateHighlightedDate($highlightedDate);
        };
        // State pages contain dozens of district charts. Keep their numbers in
        // HTML, but defer SVG drawing until a chart approaches the viewport.
        if (!('IntersectionObserver' in window)) {
            show();
            return;
        }
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    observer.disconnect();
                    show();
                }
            },
            { rootMargin: '400px' },
        );
        observer.observe(svg);
        return () => observer.disconnect();
    });

    $: {
        //This data block will run whenever any of the variables present here change (like startdate, end date, isRangeMode etc)
        {
            let data_tuple = Object.entries(data ?? {});
            data_filtered = get_filtered_data(data_tuple, $isRangeMode, $endDate, $startDate);
            data_filtered_object = Object.fromEntries(data_filtered);
        }
    }

    $: {
        // when data_filtered changes, we update the graph and its axes accordingly
        if (data_filtered) {
            updateGraph(data_filtered);
        }
    }

    $: {
        // this block will run whenever highlighted date or data_filtered changes
        if ($highlightedDate && data_filtered) {
            updateHighlightedDate($highlightedDate);
        }
    }

    function updateHighlightedDate(highlightedDate) {
        highlightedCount = data_filtered_object[highlightedDate] ?? null;
        // The number belongs in static HTML too; only drawing requires the DOM.
        if (!svgSelection || !visible) return;
        if (highlightedCount === null || !data_filtered.length) {
            svgSelection.selectAll('circle').attr('r', 0);
            return;
        }

        // Highlight circle on bar corresponding to highlighted date
        if (condenseChart) {
            svgSelection
                .select('circle')
                .attr('class', 'fill-red')
                .attr('cx', xScale(new Date(highlightedDate)))
                .attr('cy', yScale(highlightedCount))
                .attr('r', 5);
        } else {
            svgSelection.selectAll('circle').attr('r', (d) => (d[0] === highlightedDate ? 5 : 2));
        }
    }

    function updateGraph(data_filtered) {
        if (!svgSelection || !visible) return;

        svgSelection.selectChildren().remove();
        if (!data_filtered?.length) {
            highlightedCount = null;
            return;
        }
        condenseChart =
            getIsCondensedChart() &&
            differenceInDays(data_filtered.at(-1)[0], data_filtered[0][0]) + 1 ===
                data_filtered.length;

        xScale = scaleTime()
            .domain(extent(data_filtered, (d) => new Date(d[0])))
            .range([dimensions.marginLeft + 10, dimensions.width - dimensions.marginRight]);

        yMax = max(data_filtered, (d) => d[1]);
        // Prevent 0 tick to show up in the middle of y axis and add two extra ticks if all values are zero
        yScale = scaleLinear()
            .domain([0, yMax + Math.max(Math.ceil(0.4 * yMax), 2)])
            .nice()
            .range([dimensions.height - dimensions.marginBottom, dimensions.marginTop]);

        if (condenseChart) {
            const areaGraph = area()
                .curve(curveStep)
                .x((d) => xScale(new Date(d[0])))
                .y0(yScale(0))
                .y1((d) => yScale(d[1]));

            svgSelection
                .append('path')
                .attr('class', 'fill-red/50')
                .attr('d', areaGraph(data_filtered));

            svgSelection
                .append('circle')
                .attr('class', 'fill-red')
                .attr('cx', xScale(new Date($highlightedDate)))
                .attr('cy', yScale(highlightedCount))
                .attr('r', 5);
        } else {
            svgSelection
                .selectAll('circle')
                .data(data_filtered)
                .join('circle')
                .attr('class', 'fill-red')
                .attr('r', 2)
                .attr('cx', (d) => xScale(new Date(d[0])))
                .attr('cy', (d) => yScale(d[1]));

            svgSelection
                .selectAll('.stem')
                .data(data_filtered)
                .join('line')
                .attr('class', 'stem stroke-red/50')
                .attr('stroke-width', 4)
                .attr('x1', (d) => xScale(new Date(d[0])))
                .attr('y1', (d) => yScale(d[1]))
                .attr('x2', (d) => xScale(new Date(d[0])))
                .attr('y2', () => yScale(0));
        }

        // Add the x-axis and labels
        svgSelection
            .append('g')
            .attr('class', 'date-axis')
            .attr('transform', `translate(0, ${dimensions.height - dimensions.marginBottom + 8})`)
            .call(
                axisBottom(xScale)
                    .tickSizeOuter(0)
                    // Daily data has no intraday observations. Short custom
                    // ranges must not repeat the same date on hourly ticks.
                    .ticks(
                        getRange() < 7
                            ? timeDay.every(1)
                            : Math.max(2, Math.floor(dimensions.width / 100)),
                    )
                    .tickFormat(timeFormat(getRange() > 365 ? '%b %Y' : '%d %b')),
            );

        // Add the y-axis and labels
        svgSelection
            .append('g')
            .attr('class', 'count-axis')
            .attr('transform', `translate(${dimensions.marginLeft}, 0)`)
            .call(axisLeft(yScale).tickSizeOuter(0).ticks(4).tickFormat(format('.0f')))
            .selectAll('.tick')
            .filter((d) => !Number.isInteger(d))
            .attr('class', 'hidden');
        svgSelection.selectAll('.domain').attr('stroke', '#d1d5db');
        svgSelection.selectAll('.tick line').attr('stroke', '#d1d5db');
        svgSelection.selectAll('.tick text').attr('fill', '#737373').attr('font-size', 11);
    }

    function changeHoverState() {
        if ($hoverOut === true) $hoverOut = false;
    }

    function addEventListeners() {
        svgSelection
            .on('mousemove', handleMouseMove)
            .on('touchmove', (e) => handleMouseMove(e.touches[0]))
            .on('mouseleave', handleMouseOut)
            .on('touchend', handleMouseOut)
            .on('mouseenter', changeHoverState)
            .on('touchstart', changeHoverState);
    }

    // Mouse event handlers
    function handleMouseMove(e) {
        if (!data_filtered.length || !xScale) return;
        const barDate = xScale.invert(pointer(e)[0]);
        const index = bisector((d) => d[0]).left(data_filtered, barDate);
        const left = data_filtered[Math.max(0, index - 1)];
        const right = data_filtered[Math.min(index, data_filtered.length - 1)];
        $highlightedDate = barDate - left[0] <= right[0] - barDate ? left[0] : right[0];
    }

    function handleMouseOut() {
        $highlightedDate = $isRangeMode ? $endDate : $startDate;
        if ($hoverOut === false) $hoverOut = true;
    }

    function getRange() {
        return $isRangeMode ? differenceInDays($endDate, $startDate) : 29;
    }

    function getIsCondensedChart() {
        const barWidth =
            Math.max(0, dimensions.width - dimensions.marginRight - dimensions.marginLeft) /
            (1.25 * getRange());
        return barWidth < 4;
    }
</script>

<div bind:clientWidth={chartWidth}>
    {#if $isRangeMode && $hoverOut}
        <div class="mb-3 min-h-[48px]">
            <p class="text-sm text-dark-grey">
                {timeFormat('%d %b')($startDate)} – {timeFormat('%d %b %Y')($endDate)}
            </p>
            <p class="text-xl text-brown font-semibold">
                {periodTotal(data, $startDate, $endDate)?.toLocaleString() ??
                    (data_filtered.length ? 'Some reports missing' : 'No report')}
            </p>
        </div>
    {:else}
        <div class="mb-3 min-h-[48px]">
            <h4 class="text-xs text-grey">
                {$highlightedDate ? timeFormat('%d %B %Y')($highlightedDate) : 'Select a date'}
            </h4>
            <h5 class="text-xl text-red font-semibold">
                {highlightedCount ?? 'No report'}
            </h5>
        </div>
    {/if}
    <svg
        class="w-full h-auto fill-black"
        viewBox={`0 0 ${dimensions.width} ${dimensions.height}`}
        bind:this={svg}
    />
</div>
