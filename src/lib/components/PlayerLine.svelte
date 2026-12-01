<script lang="ts">
	import type { MapDefinition } from '#lib/maps/schema.js';
	import type { PlayerColor } from '#lib/players.js';

	/**
	 * A player's network as a schematic transit line: the longest route runs straight across,
	 * stations spaced by train count, with the player's other routes as 45-degree branches.
	 */
	type Props = {
		map: MapDefinition;
		color: PlayerColor;
		routeIds: string[];
		longestPath: string[];
		/** Cities where the player built a station: drawn as interchange rings. */
		stations?: string[];
		/** Cities at the ends of the player's completed tickets. */
		ticketCities?: string[];
	};
	let { map, color, routeIds, longestPath, stations = [], ticketCities = [] }: Props = $props();

	const W = 300;
	const H = 64;
	const Y = 22;
	const PAD = 10;

	const layout = $derived.by(() => {
		const byId = new Map(map.routes.map((r) => [r.id, r]));
		const path = longestPath.map((id) => byId.get(id)!).filter(Boolean);
		// Walk the path to get the ordered city sequence.
		const cities: string[] = [];
		if (path.length) {
			const [first, second] = path;
			let current =
				second && (first.from === second.from || first.from === second.to) ? first.to : first.from;
			cities.push(current);
			for (const r of path) {
				current = r.from === current ? r.to : r.from;
				cities.push(current);
			}
		}
		const total = path.reduce((s, r) => s + r.length, 0) || 1;
		const xs: Record<string, number> = {};
		let acc = 0;
		cities.forEach((c, i) => {
			if (!(c in xs)) xs[c] = PAD + ((W - 2 * PAD) * acc) / total;
			if (i < path.length) acc += path[i].length;
		});
		const onLine = new Set(longestPath);
		const branches: { x: number; dir: number; len: number }[] = [];
		let loose = 0;
		const used: Record<string, number> = {};
		for (const id of routeIds) {
			if (onLine.has(id)) continue;
			const r = byId.get(id);
			if (!r) continue;
			const anchor = r.from in xs ? r.from : r.to in xs ? r.to : null;
			if (!anchor) {
				loose++;
				continue;
			}
			const n = used[anchor] ?? 0;
			used[anchor] = n + 1;
			branches.push({
				x: xs[anchor],
				dir: n % 2 ? -1 : 1,
				len: Math.min(30, 8 + r.length * 4)
			});
		}
		return { cities, xs, branches, loose };
	});
	const name = (id: string) => map.cities.find((c) => c.id === id)?.name ?? id;
	const ends = $derived(
		layout.cities.length ? [layout.cities[0], layout.cities[layout.cities.length - 1]] : []
	);
</script>

<svg
	viewBox="0 0 {W} {H}"
	class="line-svg"
	data-color={color}
	aria-hidden="true"
	preserveAspectRatio="xMinYMid meet"
>
	{#each layout.branches as b, i (i)}
		<line x1={b.x} y1={Y} x2={b.x + b.len * 0.7} y2={Y + b.dir * b.len * 0.7} class="branch" />
	{/each}
	{#if layout.cities.length}
		<line x1={PAD} y1={Y} x2={W - PAD} y2={Y} class="trunk" />
	{/if}
	{#each Object.entries(layout.xs) as [city, x] (city)}
		{#if stations.includes(city)}
			<circle cx={x} cy={Y} r="7.5" class="ring" />
		{/if}
		<circle cx={x} cy={Y} r="4" class="stop" class:ticket={ticketCities.includes(city)} />
	{/each}
	{#if ends.length}
		<text x={PAD - 4} y={H - 6} class="end">{name(ends[0])}</text>
		<text x={W - PAD + 4} y={H - 6} class="end" text-anchor="end">{name(ends[1])}</text>
	{/if}
	{#if layout.loose}
		<text x={W - PAD + 4} y={7} class="end" text-anchor="end">
			+{layout.loose} separate {layout.loose === 1 ? 'route' : 'routes'}
		</text>
	{/if}
</svg>

<style>
	.line-svg {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.trunk {
		stroke: var(--c);
		stroke-width: 7;
		stroke-linecap: round;
	}
	.branch {
		stroke: var(--c);
		stroke-width: 5;
		stroke-linecap: round;
		opacity: 0.55;
	}
	.stop {
		fill: var(--ground);
		stroke: var(--ink);
		stroke-width: 2;
	}
	.stop.ticket {
		fill: var(--ink);
	}
	.ring {
		fill: var(--ground);
		stroke: var(--ink);
		stroke-width: 2;
	}
	.end {
		font-size: 11px;
		font-weight: 700;
		fill: var(--ink-2);
	}
	[data-color='red'] {
		--c: var(--red);
	}
	[data-color='yellow'] {
		--c: var(--yellow);
	}
	[data-color='green'] {
		--c: var(--green);
	}
	[data-color='blue'] {
		--c: var(--blue);
	}
	[data-color='black'] {
		--c: var(--black);
	}
</style>
