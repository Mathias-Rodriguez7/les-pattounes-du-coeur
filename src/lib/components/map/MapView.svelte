<script lang="ts">
	import { onMount } from 'svelte';
	import 'leaflet/dist/leaflet.css';
	import type * as Leaflet from 'leaflet';
	import { pinHtml, type MapPoint } from '#lib/map/points.ts';

	// La carte (Leaflet + fond OpenStreetMap) : une épingle par point, de la couleur de sa couche
	// (plus pâle : en pause, clos). Clic sur une épingle : sa bulle. La page reçoit la zone
	// visible (pour la liste) et peut demander de centrer un point (clic dans la liste).

	interface Props {
		points: MapPoint[];
		/** Le point mis en avant (choisi dans la liste) : la carte le centre et ouvre sa bulle.
		 *  `at` change à chaque clic, même sur le même point */
		focus: { key: string; at: number } | null;
		/** La zone visible a changé : la liste ne montre que ce qui est dedans */
		onBounds: (contains: (latitude: number, longitude: number) => boolean) => void;
		/** Le lien de la fiche d'un point */
		hrefOf: (point: MapPoint) => string;
	}

	let { points, focus, onBounds, hrefOf }: Props = $props();

	/** Montpellier : là où la carte s'ouvre quand il n'y a encore aucun point */
	const MONTPELLIER: [number, number] = [43.6108, 3.8767];

	let container: HTMLDivElement;
	let L = $state<typeof Leaflet | null>(null);
	let map: Leaflet.Map | null = null;
	let markerLayer: Leaflet.LayerGroup | null = null;
	// Les épingles par point : un simple registre (rien ne s'affiche à partir de lui)
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const markers = new Map<string, Leaflet.Marker>();
	let fitted = false;

	/** L'épingle d'un point (pinHtml : la même que dans la liste et les pastilles) */
	function pinIcon(point: MapPoint) {
		return L!.divIcon({
			className: '',
			html: pinHtml(point.layer, point.faded),
			iconSize: [26, 26],
			iconAnchor: [13, 26],
			popupAnchor: [0, -26]
		});
	}

	/** Le texte d'une bulle : échappé, il vient de la base (noms, adresses) */
	const escape = (text: string) =>
		text.replace(
			/[&<>"']/g,
			(char) =>
				({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char
		);
	function popupHtml(point: MapPoint) {
		const lines = [
			`<strong>${escape(point.name)}</strong>`,
			`<span style="color:#5f5e5a">${escape(point.detail)}</span>`,
			[point.place, point.phone]
				.filter(Boolean)
				.map((text) => escape(text!))
				.join(' · '),
			`<a href="${escape(hrefOf(point))}" style="color:#b8203f">Ouvrir la fiche →</a>`
		];
		return lines.filter(Boolean).join('<br>');
	}

	function emitBounds() {
		if (!map) return;
		const bounds = map.getBounds();
		onBounds((latitude, longitude) => bounds.contains([latitude, longitude]));
	}

	onMount(() => {
		let destroyed = false;
		// Leaflet touche à window : chargé seulement dans le navigateur
		import('leaflet').then((module) => {
			if (destroyed) return;
			L = module.default ?? module;
			map = L.map(container, { zoomControl: true }).setView(MONTPELLIER, 11);
			L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
				maxZoom: 19,
				attribution: '&copy; contributeurs OpenStreetMap'
			}).addTo(map);
			markerLayer = L.layerGroup().addTo(map);
			map.on('moveend', emitBounds);
		});
		return () => {
			destroyed = true;
			map?.remove();
			map = null;
		};
	});

	// Les épingles : refaites quand la liste des points (filtrés) change
	$effect(() => {
		const visible = points.filter((p) => p.latitude !== null && p.longitude !== null);
		if (!L || !map || !markerLayer) return;
		markerLayer.clearLayers();
		markers.clear();
		for (const point of visible) {
			const marker = L.marker([point.latitude!, point.longitude!], { icon: pinIcon(point) })
				.bindPopup(popupHtml(point))
				.addTo(markerLayer);
			markers.set(point.key, marker);
		}
		// La première fois : cadrer sur tous les points
		if (!fitted && visible.length > 0) {
			fitted = true;
			map.fitBounds(
				L.latLngBounds(visible.map((p) => [p.latitude!, p.longitude!] as [number, number])),
				{ padding: [30, 30], maxZoom: 13 }
			);
		}
		emitBounds();
	});

	// Un point choisi dans la liste : on le centre et on ouvre sa bulle
	$effect(() => {
		if (!focus || !map) return;
		const marker = markers.get(focus.key);
		if (!marker) return;
		map.setView(marker.getLatLng(), Math.max(map.getZoom(), 14));
		marker.openPopup();
	});
</script>

<!-- isolate : Leaflet met ses calques à z-index 400 à 1000 ; sans contexte à part, ils
     passaient par-dessus les menus de la page (les filtres des pastilles) -->
<div
	bind:this={container}
	class="relative isolate z-0 h-full min-h-80 w-full overflow-hidden rounded-2xl border border-border"
	role="region"
	aria-label="Carte des bénévoles, familles d'accueil et SOS"
></div>
