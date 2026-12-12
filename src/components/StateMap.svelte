<script>
    import { sumDistricts, isCount } from '$lib/utils/datahelpers.js';
    export let complete = true;
    import { scaleSequential } from 'd3-scale';
    import { interpolateReds } from 'd3-scale-chromatic';
    import { map_catalog } from '$lib/data/map_catalog.js';
    import { states } from '$lib/data/site_info.js';
    import { highlightedDate, isRangeMode, hoverOut } from '../stores';
    import { simpleKebab } from '../lib/utils/stringHelpers.js';

    export let state, district_breakups_list;

    let district_breakup, district_name, district_count;
    const state_code = states[state].code;
    const { paths, bbox } = map_catalog[state_code];
    const color_scale = scaleSequential([0, 15], interpolateReds);

    $: district_breakup =
        $isRangeMode && $hoverOut
            ? sumDistricts(district_breakups_list)
            : district_breakups_list?.[$highlightedDate];
    $: if (district_breakup) handleMouseOut();

    function handleMouseMove(e) {
        let districtEl = e.target;
        district_name = districtEl.dataset.district;
        district_count =
            districtEl.dataset.fireCount === 'null' ? null : districtEl.dataset.fireCount;
    }
    function handleMouseOut() {
        district_name = null;
        district_count = null;
    }

    function handleClick(e) {
        let districtEl = e.target;
        let district_name = districtEl.dataset.district;
        let fragmentDistrictEl = document.getElementById(simpleKebab(district_name));
        let toggleClass = 'bg-light-orange';

        if (fragmentDistrictEl) {
            fragmentDistrictEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            // Highlight the distrct's row momentarily
            fragmentDistrictEl.classList.add(toggleClass);
            setTimeout(() => {
                fragmentDistrictEl.classList.remove(toggleClass);
            }, 800);
        }
    }
</script>

<div class="relative w-full">
    {#if district_name}
        <p class="absolute top-0 left-0 rounded bg-white/95 px-2 py-1 text-sm pointer-events-none">
            {district_name} · {complete && district_count != null && isCount(Number(district_count))
                ? Number(district_count).toLocaleString()
                : 'No report'}
        </p>
    {/if}
    <!-- svelte-ignore a11y-mouse-events-have-key-events -->
    <svg
        xmlns="http://www.w3.org/2000/svg"
        class="w-full h-auto stroke-black"
        viewBox={bbox}
        preserveAspectRatio="xMidYMid meet"
        on:mouseout={handleMouseOut}
        role="presentation"
    >
        <g>
            <!-- Geography is independent of observations. Drawing only districts in
                     the response leaves a tiny fragment when coverage is incomplete. -->
            {#each Object.entries(paths) as [district, path]}
                {@const count = complete ? district_breakup?.[district] : null}
                <use
                    on:mouseenter={handleMouseMove}
                    on:click={handleClick}
                    class="hover:fill-brown transition-colors duration-150"
                    fill={isCount(count) ? color_scale(Math.log2(Math.max(count, 1))) : '#d1d5db'}
                    fill-rule="evenodd"
                    href={path}
                    role="presentation"
                    data-district={district}
                    data-fire-count={isCount(count) ? count : 'null'}
                    ><title>{district}: {isCount(count) ? count : 'Unavailable'}</title></use
                >
            {/each}
        </g>
    </svg>
</div>
