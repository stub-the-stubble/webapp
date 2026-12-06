<script>
    import { onMount } from 'svelte';
    import CumulativeDataTable from './CumulativeDataTable.svelte';
    import FireCountChart from './FireCountChart.svelte';
    import { simpleKebab } from '$lib/utils/stringHelpers.js';

    export let name,
        data,
        loading = false;
    let element,
        visible = false;
    onMount(() => {
        if (!('IntersectionObserver' in window)) {
            visible = true;
            return;
        }
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    visible = true;
                    observer.disconnect();
                }
            },
            { rootMargin: '400px' },
        );
        observer.observe(element);
        return () => observer.disconnect();
    });
</script>

<div
    bind:this={element}
    id={simpleKebab(name)}
    class="flex flex-col md:flex-row md:justify-between md:gap-4 -mt-2 md:mt-0 -mx-2 md:mx-0 mb-8 md:mb-0 last:mb-0 pt-2 md:pt-0 px-2 md:px-2 rounded md:rounded-none md:border-b md:last:border-none md:border-dashed md:border-lightish-grey transition-colors duration-300 {visible
        ? ''
        : 'min-h-[420px] md:min-h-[160px]'}"
>
    <h4 class="md:basis-1/6 md:flex-none md:flex md:items-center mb-2 md:mb-0">
        <span class="md:ml-4 text-lg md:text-base font-semibold break-all">{name}</span>
    </h4>
    {#if visible}
        <div class="md:basis-2/5 md:flex-none">
            <CumulativeDataTable {data} {loading} style="minimal" />
        </div>
        <div class="md:basis-2/5 md:flex-none pt-4 pb-2">
            <FireCountChart {data} height={200} />
        </div>
    {:else}
        <div class="flex-1 py-4 text-sm text-grey">
            <button class="underline" on:click={() => (visible = true)}>Show {name} details</button>
        </div>
    {/if}
</div>
