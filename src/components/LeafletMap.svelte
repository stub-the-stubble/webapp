<script>
    import { onMount } from 'svelte';
    import { firePopupHtml, fireMarkerLabel } from '$lib/utils/firePresentation.js';
    import { renderMarkerBatches } from '$lib/utils/markerBatches.js';
    import 'leaflet/dist/leaflet.css';
    import 'leaflet.markercluster/dist/MarkerCluster.css';
    import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
    import map_marker from '$lib/assets/icons/fire_map_marker.png';
    import extents from '$lib/data/stateExtents.json';

    export let locations_data,
        state_code,
        hotspots = false;
    $: mapId = (hotspots ? 'hotspots-' : 'map-') + state_code;
    function showState() {
        if (!map) return;
        stateView = true;
        fittingState = true;
        map.fitBounds(extents[state_code].bounds, { padding: [24, 24], animate: false });
        fittingState = false;
    }
    let mapElement,
        map,
        markers,
        MarkerClusterGroup,
        renderRequest,
        rendering = false,
        renderedCount = 0,
        L,
        icon,
        ready = false,
        imageryLoading = true,
        tileError = false,
        initError = false,
        stateView = true,
        fittingState = false;
    onMount(() => {
        let disposed = false,
            observer,
            viewportObserver;
        async function initialize() {
            try {
                const runtime = await import('$lib/utils/leafletRuntime.js');
                L = runtime.L;
                const cluster = runtime.cluster;
                MarkerClusterGroup = cluster.MarkerClusterGroup;
                if (disposed) return;
                map = L.map(mapElement, {
                    preferCanvas: true,
                    minZoom: 5,
                    maxZoom: 19,
                    zoomSnap: 0.25,
                });
                showState();
                L.geoJSON(extents[state_code].outline, {
                    interactive: false,
                    style: {
                        color: '#ffffff',
                        weight: 2,
                        opacity: 0.85,
                        fill: false,
                        className: 'state-outline',
                        renderer: L.svg(),
                    },
                }).addTo(map);
                // Imagery has no baked-in place names. Keep labels in a separate pane
                // above imagery and below markers so they cannot intercept clicks.
                const imagery = L.tileLayer(
                    'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
                    {
                        maxZoom: 19,
                        attribution:
                            'Imagery &copy; Esri, Vantor, Earthstar Geographics, GIS User Community',
                    },
                ).addTo(map);
                map.createPane('englishLabels');
                map.getPane('englishLabels').style.zIndex = 450;
                map.getPane('englishLabels').style.pointerEvents = 'none';
                const labels = L.tileLayer(
                    'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
                    {
                        pane: 'englishLabels',
                        maxNativeZoom: 18,
                        maxZoom: 19,
                        attribution:
                            'Labels &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors',
                    },
                ).addTo(map);
                imagery.on('tileerror', () => {
                    tileError = true;
                });
                imagery.on('loading', () => (imageryLoading = true));
                imagery.on('load', () => (imageryLoading = false));
                labels.on('tileerror', () => {
                    tileError = true;
                });
                icon = L.icon({
                    iconUrl: map_marker,
                    iconSize: [30, 30],
                    iconAnchor: [15, 15],
                    popupAnchor: [0, -15],
                });
                // Keep the whole state visible across responsive layout changes.
                // Once someone explores a field, resizing preserves that view.
                map.on('dragstart', () => (stateView = false));
                map.on('zoomstart', () => {
                    if (!fittingState) stateView = false;
                });
                observer = new ResizeObserver(() => {
                    map.invalidateSize({ pan: false });
                    if (stateView) showState();
                });
                observer.observe(mapElement);
                ready = true;
            } catch {
                if (!disposed) initError = true;
            }
        }
        // Satellite tiles and Leaflet are unnecessary for a reader who stays
        // above the maps. Begin loading shortly before the map enters view.
        if ('IntersectionObserver' in window) {
            viewportObserver = new IntersectionObserver(
                (entries) => {
                    if (entries.some((entry) => entry.isIntersecting)) {
                        viewportObserver.disconnect();
                        initialize();
                    }
                },
                { rootMargin: '400px' },
            );
            viewportObserver.observe(mapElement);
        } else initialize();
        return () => {
            disposed = true;
            renderRequest?.abort();
            ready = false;
            observer?.disconnect();
            viewportObserver?.disconnect();
            map?.remove();
        };
    });
    $: if (ready && locations_data) renderLocations(locations_data);

    async function renderLocations(points) {
        renderRequest?.abort();
        const current = new AbortController();
        renderRequest = current;
        if (markers) map.removeLayer(markers);
        const group = new MarkerClusterGroup({
            showCoverageOnHover: false,
            animate: false,
            iconCreateFunction: (cluster) => {
                const count = cluster.getChildCount();
                const size = count < 10 ? 'small' : count < 100 ? 'medium' : 'large';
                return L.divIcon({
                    html: `<div><span aria-hidden="true">${count}</span><span class="sr-only">${count} ${
                        hotspots ? 'satellite hotspots' : 'fire observations'
                    }. Zoom in to explore.</span></div>`,
                    className: `marker-cluster marker-cluster-${size}`,
                    iconSize: L.point(40, 40),
                });
            },
        });
        markers = group;
        map.addLayer(group);
        renderedCount = 0;
        rendering = points.length > 0;
        await renderMarkerBatches(points, {
            signal: current.signal,
            makeMarker: (point) =>
                L.marker([point.lat, point.lon], {
                    icon,
                    alt: fireMarkerLabel(point),
                    title: fireMarkerLabel(point),
                }).bindPopup(() => firePopupHtml(point)),
            addLayers: (batch) => group.addLayers(batch),
            onProgress: (count) => {
                renderedCount = count;
            },
        });
        if (renderRequest === current && !current.signal.aborted) rendering = false;
        // Observations never change the initial statewide view or a user's zoom.
    }
</script>

{#if initError}<p role="alert" class="mb-2 text-sm">The map could not load. Please refresh.</p>{/if}
{#if tileError}<p role="status" class="mb-2 text-sm text-grey">
        Some satellite tiles could not load.
    </p>{/if}
<div class="relative" aria-busy={rendering}>
    {#if ready && imageryLoading}
        <p
            role="status"
            class="absolute bottom-14 left-3 z-[1000] rounded bg-white px-2 py-1 text-xs shadow"
        >
            Loading satellite background…
        </p>
    {/if}
    {#if rendering}
        <p
            role="status"
            class="absolute bottom-6 left-3 z-[1000] rounded bg-white px-2 py-1 text-xs shadow"
        >
            Drawing {hotspots ? 'hotspots' : 'fires'}: {renderedCount.toLocaleString()} of {locations_data.length.toLocaleString()}
        </p>
    {/if}
    <button
        type="button"
        class="absolute top-3 right-3 z-[1000] rounded bg-white px-3 py-2 text-sm shadow disabled:opacity-50"
        disabled={!ready}
        aria-label={`Show all ${hotspots ? 'hotspots in' : 'of'} ${
            state_code === 'PB' ? 'Punjab' : 'Haryana'
        }`}
        aria-controls={mapId}
        on:click={showState}>Show state</button
    >
    <div
        id={mapId}
        class="w-full rounded min-h-[320px] h-[420px] md:h-[500px]"
        bind:this={mapElement}
    />
</div>
