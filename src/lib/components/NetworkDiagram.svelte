<script lang="ts">
	import { routeLine } from '#lib/maps/layout.js';
	import { cityPoint } from '#lib/maps/layout.js';
	import { distance } from '#lib/vision/geometry.js';
	import type { MapDefinition } from '#lib/maps/schema.js';
	import { PLAYER_INFO, type PlayerColor } from '#lib/players.js';
	import type { Claims } from '#lib/scoring/index.js';
	import type { Point } from '#lib/vision/geometry.js';
	import RouteBadge from './RouteBadge.svelte';

	type Props = {
		map: MapDefinition;
		claims: Claims;
		/** Only this player's routes are drawn, and the view crops to them. */
		focus?: PlayerColor;
		/** Route ids drawn as the bold longest route. */
		emphasis?: string[];
		/** Routes the scanner was unsure about. */
		attention?: string[];
		selected?: string | null;
		onselect?: (routeId: string) => void;
		showLabels?: boolean;
		/** Map board units into another space, e.g. onto a captured photo. */
		project?: (p: Point) => Point;
		/** Frame for projected drawing, e.g. the photo size. */
		frame?: { width: number; height: number; image?: string };
		label: string;
	};

	let {
		map,
		claims,
		focus,
		emphasis = [],
		attention = [],
		selected = null,
		onselect,
		showLabels = false,
		project,
		frame,
		label
	}: Props = $props();

	const UNIT = 1000;
	const toView = (p: Point) => {
		const q = project ? project(p) : { x: p.x * UNIT, y: p.y * UNIT };
		return q;
	};

	const routes = $derived(
		map.routes.map((r) => {
			const line = routeLine(map, r);
			const a = toView(line.start);
			const b = toView(line.end);
			const len = Math.hypot(b.x - a.x, b.y - a.y);
			const badge = toView(line.badge);
			return { route: r, a, b, len, badge, owner: claims[r.id] ?? null };
		})
	);

	const cities = $derived(map.cities.map((c) => ({ city: c, p: toView(cityPoint(map, c.id)) })));

	const visible = $derived(focus ? routes.filter((r) => r.owner === focus) : routes);
	const emphasisSet = $derived(new Set(emphasis));
	const attentionSet = $derived(new Set(attention));

	/** Crop to the focused player's routes so small diagrams stay legible. */
	const viewBox = $derived.by(() => {
		if (frame) return `0 0 ${frame.width} ${frame.height}`;
		const pad = focus ? 30 : 24;
		const pts = focus
			? visible.flatMap((r) => [r.a, r.b])
			: [
					{ x: 0, y: 0 },
					{ x: map.board.aspect * UNIT, y: UNIT }
				];
		if (pts.length === 0) return `0 0 ${map.board.aspect * UNIT} ${UNIT}`;
		const xs = pts.map((p) => p.x);
		const ys = pts.map((p) => p.y);
		const minX = Math.min(...xs) - pad;
		const minY = Math.min(...ys) - pad;
		const w = Math.max(...xs) - minX + pad;
		const h = Math.max(...ys) - minY + pad;
		return `${minX} ${minY} ${w} ${h}`;
	});

	/** Stroke widths scale with the frame so projected photo overlays match the diagram. */
	const scale = $derived.by(() => {
		if (frame) return Math.max(frame.width, frame.height) / (map.board.aspect * UNIT);
		if (focus) {
			// Cropped player diagrams render about 300x56px: keep strokes a steady screen size.
			const [, , w, h] = viewBox.split(' ').map(Number);
			return Math.max(w / 300, h / 56) * 0.55;
		}
		return 1;
	});
	const sw = (n: number) => n * scale;

	const usedCities = $derived(
		focus ? new Set(visible.flatMap((r) => [r.route.from, r.route.to])) : null
	);
	/** Largest badge, up to 20 units, that stays clear of the station circles at both ends. */
	const badgeSize = (r: { a: Point; b: Point; badge: Point }) => {
		const clear = Math.min(distance(r.badge, r.a), distance(r.badge, r.b)) - sw(8);
		return Math.max(sw(12), Math.min(sw(20), clear * Math.SQRT2));
	};
	const cityName = (id: string) => map.cities.find((c) => c.id === id)?.name ?? id;
</script>

<svg
	class="diagram"
	class:interactive={!!onselect}
	{viewBox}
	role={onselect ? 'group' : 'img'}
	aria-label={label}
	preserveAspectRatio="xMidYMid meet"
>
	{#if frame?.image}
		<image href={frame.image} x="0" y="0" width={frame.width} height={frame.height} />
	{/if}

	{#if !focus}
		<!-- The whole network as thin segmented track, one dash per train space. -->
		{#each routes as r (r.route.id)}
			{#if !r.owner}
				<line
					x1={r.a.x}
					y1={r.a.y}
					x2={r.b.x}
					y2={r.b.y}
					class="track"
					class:on-photo={!!frame?.image}
					stroke-width={sw(4)}
					stroke-dasharray="{(r.len / r.route.length) * 0.82} {(r.len / r.route.length) * 0.18}"
				/>
			{/if}
		{/each}
	{/if}

	{#each visible as r (r.route.id)}
		{#if attentionSet.has(r.route.id)}
			<line x1={r.a.x} y1={r.a.y} x2={r.b.x} y2={r.b.y} class="attention" stroke-width={sw(26)} />
		{/if}
		{#if r.owner}
			<line x1={r.a.x} y1={r.a.y} x2={r.b.x} y2={r.b.y} class="casing" stroke-width={sw(14)} />
			<line
				x1={r.a.x}
				y1={r.a.y}
				x2={r.b.x}
				y2={r.b.y}
				class="line"
				data-color={r.owner}
				stroke-width={sw(emphasisSet.has(r.route.id) ? 11 : 9)}
			/>
			{#if emphasis.length && !emphasisSet.has(r.route.id)}
				<line x1={r.a.x} y1={r.a.y} x2={r.b.x} y2={r.b.y} class="fade" stroke-width={sw(9)} />
			{/if}
		{/if}
		{#if selected === r.route.id}
			<line x1={r.a.x} y1={r.a.y} x2={r.b.x} y2={r.b.y} class="selected" stroke-width={sw(22)} />
		{/if}
	{/each}

	{#each visible as r (r.route.id)}
		{#if r.owner}
			<RouteBadge x={r.badge.x} y={r.badge.y} size={badgeSize(r)} color={r.owner} />
		{/if}
	{/each}

	{#each cities as c (c.city.id)}
		{#if !usedCities || usedCities.has(c.city.id)}
			<circle
				cx={c.p.x}
				cy={c.p.y}
				r={sw(focus ? 5 : 6.5)}
				class="station"
				stroke-width={sw(2.5)}
			/>
			{#if showLabels}
				<text
					x={c.p.x + sw(10)}
					y={c.p.y - sw(9)}
					class="city-label"
					font-size={sw(17)}
					stroke-width={sw(6)}
				>
					{c.city.name}
				</text>
			{/if}
		{/if}
	{/each}

	{#if onselect}
		{#each routes as r (r.route.id)}
			<line
				x1={r.a.x}
				y1={r.a.y}
				x2={r.b.x}
				y2={r.b.y}
				class="hit"
				data-route={r.route.id}
				stroke-width={sw(30)}
				role="button"
				tabindex="0"
				aria-label="{cityName(r.route.from)} to {cityName(r.route.to)}, {r.route
					.length} trains, {r.owner ? PLAYER_INFO[r.owner].name : 'empty'}"
				aria-pressed={selected === r.route.id}
				onclick={() => onselect(r.route.id)}
				onkeydown={(e) => {
					if (e.key === 'Enter' || e.key === ' ') {
						e.preventDefault();
						onselect(r.route.id);
					}
				}}
			/>
		{/each}
	{/if}
</svg>

<style>
	.diagram {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.track {
		stroke: var(--network);
		stroke-linecap: butt;
	}
	.track.on-photo {
		stroke: rgb(255 255 255 / 0.45);
	}
	.casing {
		stroke: var(--casing);
		stroke-linecap: round;
	}
	.line {
		stroke-linecap: round;
		transition: stroke-width 200ms var(--ease-out);
	}
	.fade {
		stroke: var(--ground);
		opacity: 0.4;
		stroke-linecap: round;
	}
	.line[data-color='red'] {
		stroke: var(--red);
	}
	.line[data-color='yellow'] {
		stroke: var(--yellow);
	}
	.line[data-color='green'] {
		stroke: var(--green);
	}
	.line[data-color='blue'] {
		stroke: var(--blue);
	}
	.line[data-color='black'] {
		stroke: var(--black);
	}
	.attention {
		stroke: var(--attention);
		opacity: 0.35;
		stroke-linecap: round;
	}
	.selected {
		stroke: var(--ink);
		opacity: 0.22;
		stroke-linecap: round;
	}
	.station {
		fill: var(--ground);
		stroke: var(--ink);
	}
	.city-label {
		fill: var(--ink-2);
		font-weight: 600;
		paint-order: stroke;
		stroke: var(--ground);
		stroke-linejoin: round;
		pointer-events: none;
	}
	.hit {
		stroke: transparent;
		stroke-linecap: round;
		cursor: pointer;
		outline: none;
	}
	.hit:focus-visible {
		stroke: var(--attention);
		opacity: 0.4;
	}
</style>
