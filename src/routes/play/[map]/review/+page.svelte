<script lang="ts">
	import { flip } from 'svelte/animate';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { onMount, tick } from 'svelte';
	import Icon from '#lib/components/Icon.svelte';
	import NetworkDiagram from '#lib/components/NetworkDiagram.svelte';
	import PlayerBadge from '#lib/components/PlayerBadge.svelte';
	import { game } from '#lib/game.svelte.js';
	import { PLAYER_INFO, type PlayerColor } from '#lib/players.js';
	import { routePointsFor } from '#lib/scoring/index.js';
	import { applyHomography, boardQuad, homographyFromQuads } from '#lib/vision/geometry.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let selected = $state<string | null>(null);
	let view = $state<'diagram' | 'photo'>(game.photo ? 'photo' : 'diagram');
	// Phones start zoomed in so routes are big enough to tap.
	let zoomed = $state(typeof window !== 'undefined' && window.innerWidth < 700);
	let scroller = $state<HTMLDivElement>();

	onMount(() => {
		if (zoomed && scroller) {
			scroller.scrollLeft = (scroller.scrollWidth - scroller.clientWidth) / 2;
			scroller.scrollTop = (scroller.scrollHeight - scroller.clientHeight) / 2;
		}
		if (game.state.mapId !== data.mapId || game.state.players.length < 2) {
			void goto(resolve('/play/[map]', { map: data.mapId }), { replaceState: true });
		}
	});

	const map = $derived(game.map);
	const route = $derived(selected ? map.routes.find((r) => r.id === selected) : undefined);
	const cityName = (id: string) => map.cities.find((c) => c.id === id)?.name ?? id;
	const checkCount = $derived(game.needsCheck.length);
	const claimedCount = $derived(Object.keys(game.state.claims).length);

	const project = $derived.by(() => {
		const photo = game.photo;
		if (view !== 'photo' || !photo) return undefined;
		const h = homographyFromQuads(boardQuad(map.board.aspect), photo.quad);
		return (p: { x: number; y: number }) => applyHomography(h, p);
	});

	const ranked = $derived(
		game.score.ranking.map((color) => game.score.players.find((p) => p.color === color)!)
	);

	async function select(routeId: string) {
		selected = selected === routeId ? null : routeId;
		if (selected && zoomed) {
			await tick();
			scrollTo(selected);
		}
	}

	function choose(color: PlayerColor | null) {
		if (!selected) return;
		game.setClaim(selected, color);
		navigator.vibrate?.(10);
		selected = null;
	}

	async function nextCheck() {
		const next = game.needsCheck[0];
		if (!next) return;
		selected = next;
		if (!zoomed) zoomed = true;
		await tick();
		scrollTo(next);
	}

	/** Center the zoomed view on a route. */
	function scrollTo(routeId: string) {
		const el = scroller?.querySelector<SVGLineElement>(`[data-route="${routeId}"]`);
		if (!el || !scroller) return;
		const box = el.getBoundingClientRect();
		const outer = scroller.getBoundingClientRect();
		scroller.scrollBy({
			left: box.left + box.width / 2 - (outer.left + outer.width / 2),
			top: box.top + box.height / 2 - (outer.top + outer.height / 2),
			behavior: 'smooth'
		});
	}

	async function toggleZoom() {
		zoomed = !zoomed;
		await tick();
		if (zoomed && scroller) {
			scroller.scrollLeft = (scroller.scrollWidth - scroller.clientWidth) / 2;
			scroller.scrollTop = (scroller.scrollHeight - scroller.clientHeight) / 2;
		}
	}
</script>

<svelte:head>
	<title>Check routes · {map.name}</title>
</svelte:head>

<main class="screen review">
	<nav class="topbar">
		<a class="btn btn-quiet" href={resolve('/play/[map]', { map: data.mapId })}>
			<Icon name="back" />Players
		</a>
		<span>{map.name}</span>
	</nav>

	<h1>{game.state.source === 'manual' ? 'Tap the claimed routes' : 'Check the routes'}</h1>
	<p class="sub">
		{#if game.state.source === 'manual'}
			Tap a route, then pick who owns it.
		{:else if checkCount > 0}
			<button class="check-link" onclick={nextCheck}>
				<span class="pip" aria-hidden="true"></span>{checkCount}
				{checkCount === 1 ? 'route needs' : 'routes need'} a look
			</button>
			<span class="muted">Tap any route to fix it.</span>
		{:else}
			<span class="muted">{claimedCount} routes found. Tap any route to fix it.</span>
		{/if}
	</p>

	<div class="toolbar">
		{#if game.photo}
			<div class="segmented" role="radiogroup" aria-label="View">
				<button role="radio" aria-checked={view === 'photo'} onclick={() => (view = 'photo')}>
					Photo
				</button>
				<button role="radio" aria-checked={view === 'diagram'} onclick={() => (view = 'diagram')}>
					Diagram
				</button>
			</div>
		{:else}
			<span></span>
		{/if}
		<button class="btn btn-quiet" onclick={toggleZoom} aria-pressed={zoomed}>
			<Icon name={zoomed ? 'fit' : 'zoom'} />{zoomed ? 'Fit' : 'Zoom'}
		</button>
	</div>

	<div
		class="board"
		class:zoomed
		class:picking={!!route}
		class:photo={!!project}
		bind:this={scroller}
	>
		<div class="canvas">
			<NetworkDiagram
				{map}
				claims={game.state.claims}
				attention={game.needsCheck}
				{selected}
				onselect={select}
				showLabels={zoomed && !project}
				{project}
				frame={project && game.photo
					? { width: game.photo.width, height: game.photo.height, image: game.photo.url }
					: undefined}
				label="Board routes. Tap a route to change its owner."
			/>
		</div>
	</div>
</main>

<div class="dock">
	<div class="dock-inner">
		{#if route}
			<section class="picker" aria-label="Choose owner">
				<div class="picker-head">
					<div>
						<h2>{cityName(route.from)} – {cityName(route.to)}</h2>
						<p class="muted">
							{route.length}
							{route.length === 1 ? 'train' : 'trains'}<span class="sep"></span>{routePointsFor(
								map,
								route.length
							)} points{#if route.kind !== 'normal'}<span class="sep"></span>{route.kind}{/if}
						</p>
					</div>
					<button class="btn btn-quiet" onclick={() => (selected = null)} aria-label="Close">
						<Icon name="close" />
					</button>
				</div>
				<div class="choices" role="radiogroup" aria-label="Owner">
					{#each game.state.players as color (color)}
						<button
							class="choice"
							role="radio"
							aria-checked={game.state.claims[route.id] === color}
							onclick={() => choose(color)}
						>
							<PlayerBadge {color} size="sm" />
							<span>{PLAYER_INFO[color].name}</span>
						</button>
					{/each}
					<button
						class="choice"
						role="radio"
						aria-checked={!game.state.claims[route.id]}
						onclick={() => choose(null)}
					>
						<PlayerBadge color={null} size="sm" />
						<span>Empty</span>
					</button>
				</div>
			</section>
		{:else}
			<ol class="totals" aria-label="Route points so far">
				{#each ranked as p (p.color)}
					<li animate:flip={{ duration: 260 }}>
						<PlayerBadge color={p.color} size="sm" />
						<span class="pts">{p.routePoints}</span>
					</li>
				{/each}
			</ol>
			<a class="btn btn-primary" href={resolve('/play/[map]/results', { map: data.mapId })}>
				See scores<Icon name="chevron" />
			</a>
		{/if}
	</div>
</div>

<style>
	.review {
		max-width: 64rem;
		padding-bottom: calc(11rem + var(--safe-bottom));
	}
	.sub {
		margin-top: 0.5rem;
		font-size: var(--text-md);
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.5rem;
	}
	.check-link {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		border: 0;
		background: var(--attention-soft);
		color: var(--attention);
		font-weight: 700;
		padding: 0.375rem 0.75rem;
		border-radius: 999px;
		cursor: pointer;
		min-height: 2.25rem;
	}
	.pip {
		width: 0.625rem;
		height: 0.625rem;
		border-radius: 50%;
		background: var(--attention);
	}
	@media (max-height: 520px) {
		.sub,
		.toolbar {
			margin-top: 0.5rem;
		}
	}
	.toolbar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin: 1.25rem 0 0.75rem;
	}
	.segmented {
		display: inline-flex;
		border: var(--keyline);
		border-radius: 999px;
		padding: 3px;
	}
	.segmented button {
		border: 0;
		background: transparent;
		border-radius: 999px;
		padding: 0 1rem;
		min-height: 2.25rem;
		font-weight: 700;
		font-size: var(--text-sm);
		cursor: pointer;
	}
	.segmented [aria-checked='true'] {
		background: var(--ink);
		color: var(--ground);
	}
	.board {
		border: var(--keyline);
		border-radius: var(--radius);
		overflow: hidden;
		background: var(--ground);
	}
	.board.zoomed {
		overflow: auto;
		/* Ends above the dock: header ~15rem, dock ~9rem. */
		height: calc(100dvh - 26rem - var(--safe-bottom));
		min-height: 16rem;
		overscroll-behavior: contain;
	}
	/* The owner picker is taller than the totals: keep the board above it. */
	.board.zoomed.picking {
		height: calc(100dvh - 38rem - var(--safe-bottom));
	}
	@media (max-height: 520px) {
		.review {
			padding-top: 0.5rem;
			padding-bottom: 1rem;
		}
		/* No room for the title block: the top bar already names the map. */
		.review h1,
		.sub {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip: rect(0 0 0 0);
		}
		.review :global(.topbar) {
			margin-bottom: 0;
		}
		.board.zoomed {
			height: 72dvh;
			min-height: 0;
		}
	}
	.canvas {
		padding: 0.5rem;
	}
	.photo .canvas {
		padding: 0;
		background: #000;
	}
	.zoomed .canvas {
		width: 280%;
		padding: 2rem;
	}
	.dock-inner {
		width: 100%;
		max-width: 37.5rem;
		display: grid;
		gap: 0.75rem;
	}
	.totals {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		justify-content: center;
		gap: 1.25rem;
	}
	.totals li {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
	}
	.pts {
		font-weight: 800;
		font-size: var(--text-lg);
	}
	.picker {
		background: var(--ground);
		border: var(--keyline);
		border-radius: 18px;
		padding: 1rem;
		box-shadow: 0 10px 30px -12px rgb(0 0 0 / 0.35);
		animation: rise 220ms var(--ease-out);
	}
	@keyframes rise {
		from {
			transform: translateY(12px);
			opacity: 0;
		}
	}
	.picker-head {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 0.5rem;
		margin-bottom: 0.875rem;
	}
	.picker-head p {
		font-size: var(--text-sm);
		margin-top: 0.125rem;
	}
	.choices {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.5rem;
	}
	.choice {
		min-width: 0;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 3.25rem;
		padding: 0 0.75rem;
		border: 1.5px solid var(--hair);
		border-radius: 10px;
		background: transparent;
		font-weight: 700;
		cursor: pointer;
	}
	.choice[aria-checked='true'] {
		border-color: var(--ink);
		background: var(--ground-2);
	}
</style>
