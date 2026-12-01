<script lang="ts">
	import { resolve } from '$app/paths';
	import { onMount } from 'svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { MAPS } from '#lib/maps/index.js';
	import type { MapDefinition } from '#lib/maps/schema.js';
	import {
		applyHomography,
		boardQuad,
		homographyFromQuads,
		invertHomography,
		isConvexQuad,
		type Point,
		type Quad
	} from '#lib/vision/geometry.js';

	/**
	 * Map authoring: line a photo of a real board up with the map data by tapping its corners,
	 * every city, and every train space. Exports map JSON with exact positions for the scanner.
	 * The photo never leaves this page.
	 */

	type Draft = {
		mapId: string;
		corners: Point[];
		cities: Record<string, { x: number; y: number }>;
		slots: Record<string, { x: number; y: number; angle: number }[]>;
	};
	type Step = 'corners' | 'cities' | 'routes';
	const STORAGE = 'ttr-calculator:author:v1';

	let draft = $state<Draft>({ mapId: MAPS[0].id, corners: [], cities: {}, slots: {} });
	let photo = $state<{ url: string; width: number; height: number } | null>(null);
	let step = $state<Step>('corners');
	let cityIndex = $state(0);
	let routeIndex = $state(0);
	let pending = $state<Point[]>([]);
	let zoomed = $state(false);
	let svg = $state<SVGSVGElement>();

	onMount(() => {
		try {
			const saved = localStorage.getItem(STORAGE);
			if (saved) draft = { ...draft, ...(JSON.parse(saved) as Draft) };
		} catch {
			// Ignore a corrupt draft and start fresh.
		}
		$effect.root(() => {
			$effect(() => localStorage.setItem(STORAGE, JSON.stringify(draft)));
		});
	});

	const map = $derived(MAPS.find((m) => m.id === draft.mapId) ?? MAPS[0]);
	const aspect = $derived(map.board.aspect);
	const ready = $derived(draft.corners.length === 4 && isConvexQuad(draft.corners as Quad));
	const boardToImage = $derived(
		ready ? homographyFromQuads(boardQuad(aspect), draft.corners as Quad) : null
	);
	const imageToBoard = $derived(boardToImage ? invertHomography(boardToImage) : null);
	const city = $derived(map.cities[cityIndex]);
	const route = $derived(map.routes[routeIndex]);
	const placedCities = $derived(Object.keys(draft.cities).length);
	const placedRoutes = $derived(Object.keys(draft.slots).length);
	const cityName = (id: string) => map.cities.find((c) => c.id === id)?.name ?? id;

	/** Normalized board position (0..1 on both axes) to image pixels. */
	const toImage = (p: { x: number; y: number }) =>
		boardToImage ? applyHomography(boardToImage, { x: p.x * aspect, y: p.y }) : p;

	function load(e: Event) {
		const file = (e.currentTarget as HTMLInputElement).files?.[0];
		if (!file) return;
		const url = URL.createObjectURL(file);
		const img = new Image();
		img.onload = () => {
			if (photo) URL.revokeObjectURL(photo.url);
			photo = { url, width: img.naturalWidth, height: img.naturalHeight };
			draft.corners = [];
			step = 'corners';
		};
		img.src = url;
	}

	function tapPoint(e: PointerEvent): Point | null {
		if (!svg || !photo) return null;
		const rect = svg.getBoundingClientRect();
		return {
			x: ((e.clientX - rect.left) / rect.width) * photo.width,
			y: ((e.clientY - rect.top) / rect.height) * photo.height
		};
	}

	function normalized(p: Point) {
		const b = applyHomography(imageToBoard!, p);
		return { x: clamp(b.x / aspect), y: clamp(b.y) };
	}
	const clamp = (v: number) => Math.min(1, Math.max(0, Math.round(v * 10000) / 10000));

	function onTap(e: PointerEvent) {
		const p = tapPoint(e);
		if (!p) return;
		if (step === 'corners') {
			draft.corners = draft.corners.length >= 4 ? [p] : [...draft.corners, p];
			if (draft.corners.length === 4 && ready) step = 'cities';
			return;
		}
		if (!imageToBoard) return;
		if (step === 'cities' && city) {
			draft.cities[city.id] = normalized(p);
			cityIndex = nextUnplaced(
				map.cities.map((c) => c.id),
				draft.cities,
				cityIndex
			);
		} else if (step === 'routes' && route) {
			pending = [...pending, p];
			if (pending.length === route.length) {
				const pts = pending.map(normalized);
				draft.slots[route.id] = pts.map((s, i) => {
					const a = pts[Math.max(0, i - 1)];
					const b = pts[Math.min(pts.length - 1, i + 1)];
					const single = a === b;
					const fallback = { from: draft.cities[route.from], to: draft.cities[route.to] };
					const dx = single ? (fallback.to?.x ?? 1) - (fallback.from?.x ?? 0) : b.x - a.x;
					const dy = single ? (fallback.to?.y ?? 0) - (fallback.from?.y ?? 0) : b.y - a.y;
					const angle = Math.round((Math.atan2(dy, dx * aspect) * 180) / Math.PI);
					return { ...s, angle };
				});
				pending = [];
				routeIndex = nextUnplaced(
					map.routes.map((r) => r.id),
					draft.slots,
					routeIndex
				);
			}
		}
	}

	function nextUnplaced(ids: string[], placed: Record<string, unknown>, from: number) {
		for (let k = 1; k <= ids.length; k++) {
			const i = (from + k) % ids.length;
			if (!(ids[i] in placed)) return i;
		}
		return from;
	}

	function exportJson() {
		const out: MapDefinition = structuredClone(map);
		for (const c of out.cities) if (draft.cities[c.id]) c.position = draft.cities[c.id];
		for (const r of out.routes) if (draft.slots[r.id]) r.slots = draft.slots[r.id];
		const blob = new Blob([JSON.stringify(out, null, '\t') + '\n'], { type: 'application/json' });
		const a = document.createElement('a');
		a.href = URL.createObjectURL(blob);
		a.download = `${map.id}.json`;
		a.click();
		URL.revokeObjectURL(a.href);
	}

	function reset() {
		if (!confirm('Clear every placed corner, city and train space for this map?')) return;
		draft = { mapId: draft.mapId, corners: [], cities: {}, slots: {} };
		step = 'corners';
		cityIndex = 0;
		routeIndex = 0;
	}

	const pts = (list: Point[]) => list.map((p) => `${p.x},${p.y}`).join(' ');
	const dot = $derived(photo ? Math.max(photo.width, photo.height) / 220 : 4);
</script>

<svelte:head>
	<title>Map setup · Ticket to Ride Calculator</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main class="screen author">
	<nav class="topbar">
		<a class="btn btn-quiet" href={resolve('/')}><Icon name="back" />App</a>
		<span>Map setup</span>
	</nav>

	<h1>Line a map up with a real board</h1>
	<p class="muted intro">
		Take a straight-down photo of an empty or finished board, then tap the corners, every city, and
		every train space. The scanner uses these positions. The photo stays on this device.
	</p>

	<div class="controls">
		<label class="field">
			<span>Map</span>
			<select bind:value={draft.mapId}>
				{#each MAPS as m (m.id)}<option value={m.id}>{m.name}</option>{/each}
			</select>
		</label>
		<label class="btn">
			<Icon name="camera" />{photo ? 'Change photo' : 'Choose photo'}
			<input type="file" accept="image/*" class="visually-hidden" onchange={load} />
		</label>
	</div>

	{#if photo}
		<div class="steps" role="tablist" aria-label="Step">
			<button role="tab" aria-selected={step === 'corners'} onclick={() => (step = 'corners')}>
				1 Corners <span class="muted">{draft.corners.length}/4</span>
			</button>
			<button
				role="tab"
				aria-selected={step === 'cities'}
				disabled={!ready}
				onclick={() => (step = 'cities')}
			>
				2 Cities <span class="muted">{placedCities}/{map.cities.length}</span>
			</button>
			<button
				role="tab"
				aria-selected={step === 'routes'}
				disabled={!ready}
				onclick={() => (step = 'routes')}
			>
				3 Train spaces <span class="muted">{placedRoutes}/{map.routes.length}</span>
			</button>
		</div>

		<p class="prompt" role="status">
			{#if step === 'corners'}
				Tap the board's {['top-left', 'top-right', 'bottom-right', 'bottom-left'][
					draft.corners.length % 4
				]} corner.
			{:else if step === 'cities' && city}
				Tap the center of <strong>{city.name}</strong>.
				<select class="inline" bind:value={cityIndex} aria-label="City">
					{#each map.cities as c, i (c.id)}<option value={i}>
							{c.name}{draft.cities[c.id] ? ' (placed)' : ''}
						</option>{/each}
				</select>
			{:else if step === 'routes' && route}
				Tap the {route.length} train spaces of
				<strong>{cityName(route.from)} – {cityName(route.to)}</strong>
				{route.doubleOf ? `(${route.color} lane)` : ''}, from {cityName(route.from)}: {pending.length}/{route.length}.
				<select
					class="inline"
					bind:value={routeIndex}
					aria-label="Route"
					onchange={() => (pending = [])}
				>
					{#each map.routes as r, i (r.id)}<option value={i}>
							{cityName(r.from)} – {cityName(r.to)}
							{r.color}{draft.slots[r.id] ? ' (placed)' : ''}
						</option>{/each}
				</select>
			{/if}
		</p>

		<div class="toolbar">
			<button class="btn btn-quiet" onclick={() => (zoomed = !zoomed)}>
				<Icon name={zoomed ? 'fit' : 'zoom'} />{zoomed ? 'Fit' : 'Zoom'}
			</button>
		</div>
		<div class="frame" class:zoomed>
			<svg
				bind:this={svg}
				viewBox="0 0 {photo.width} {photo.height}"
				onpointerup={onTap}
				role="application"
				aria-label="Board photo. Tap to place the current point."
			>
				<image href={photo.url} width={photo.width} height={photo.height} />
				{#if draft.corners.length > 1}
					<polygon points={pts(draft.corners)} class="outline" stroke-width={dot / 2} />
				{/if}
				{#if boardToImage}
					{#each Object.entries(draft.slots) as [id, slots] (id)}
						{#each slots as s, i (i)}
							{@const p = toImage(s)}
							<circle cx={p.x} cy={p.y} r={dot * 0.6} class="slot" />
						{/each}
					{/each}
					{#each Object.entries(draft.cities) as [id, c] (id)}
						{@const p = toImage(c)}
						<circle
							cx={p.x}
							cy={p.y}
							r={dot}
							class="city"
							class:current={city?.id === id}
							stroke-width={dot / 3}
						/>
					{/each}
				{/if}
				{#each pending as p, i (i)}
					<circle cx={p.x} cy={p.y} r={dot * 0.7} class="pending" />
				{/each}
				{#each draft.corners as p, i (i)}
					<circle cx={p.x} cy={p.y} r={dot} class="corner" />
				{/each}
			</svg>
		</div>

		<div class="actions">
			<button class="btn" onclick={reset}>Start over</button>
			<button class="btn btn-primary" onclick={exportJson} disabled={!ready}>
				Download {map.id}.json
			</button>
		</div>
		<p class="muted note">
			Replace <code>src/lib/maps/data/{map.id}.json</code> with the download. Unplaced cities and routes
			keep their current data.
		</p>
	{/if}
</main>

<style>
	.author {
		max-width: 72rem;
		padding-bottom: 3rem;
	}
	.intro {
		margin-top: 0.75rem;
		max-width: 60ch;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		align-items: end;
		margin: 1.5rem 0;
	}
	.field {
		display: grid;
		gap: 0.25rem;
		font-size: var(--text-sm);
		font-weight: 700;
	}
	select {
		font: inherit;
		min-height: 3.25rem;
		padding: 0 1rem;
		border: var(--keyline);
		border-radius: 999px;
		background: var(--ground);
		color: var(--ink);
	}
	select.inline {
		min-height: 2.5rem;
		font-size: var(--text-sm);
		max-width: 100%;
		margin-top: 0.5rem;
	}
	.steps {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.steps button {
		min-height: 2.75rem;
		padding: 0 1rem;
		border-radius: 999px;
		border: 1.5px solid var(--hair);
		background: transparent;
		font-weight: 700;
		cursor: pointer;
	}
	.steps [aria-selected='true'] {
		border-color: var(--ink);
		background: var(--ground-2);
	}
	.steps button:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}
	.prompt {
		margin: 1rem 0 0.5rem;
		font-size: var(--text-md);
	}
	.toolbar {
		display: flex;
		justify-content: flex-end;
	}
	.frame {
		border: var(--keyline);
		border-radius: var(--radius);
		overflow: hidden;
		background: #000;
	}
	.frame.zoomed {
		overflow: auto;
		height: 70dvh;
	}
	.frame svg {
		display: block;
		width: 100%;
		height: auto;
		cursor: crosshair;
		touch-action: manipulation;
	}
	.zoomed svg {
		width: 300%;
	}
	.outline {
		fill: none;
		stroke: #fff;
	}
	.corner {
		fill: var(--attention);
	}
	.city {
		fill: rgb(255 255 255 / 0.85);
		stroke: #111;
	}
	.city.current {
		fill: var(--attention);
	}
	.slot {
		fill: #fff;
		stroke: #111;
	}
	.pending {
		fill: var(--attention);
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		margin-top: 1rem;
	}
	.note {
		margin-top: 0.75rem;
		font-size: var(--text-sm);
	}
</style>
