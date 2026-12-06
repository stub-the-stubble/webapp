// One lazy module lets Vite preload both dependencies together while preserving
// Leaflet's initialization before the plugin registers its cluster classes.
import * as L from 'leaflet';
import * as cluster from 'leaflet.markercluster/dist/leaflet.markercluster.js';

export { L, cluster };
