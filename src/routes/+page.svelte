<script lang="ts">
	import { resolve } from '$app/paths';
	import Icon from '#lib/components/Icon.svelte';
	import { CATALOG, isAvailable } from '#lib/maps/catalog.js';
	import { getMap } from '#lib/maps/index.js';

	const bestSellers = CATALOG.filter((m) => m.bestSeller);
	const more = CATALOG.filter((m) => !m.bestSeller);
	const describe = (id: string) => {
		const map = getMap(id);
		return map ? [`${map.routes.length} routes`, `${map.tickets.length} tickets`] : ['Coming soon'];
	};
</script>

<svelte:head>
	<title>Ticket to Ride Calculator</title>
	<meta
		name="description"
		content="Score a finished Ticket to Ride board with your phone camera: route points, longest route and tickets."
	/>
</svelte:head>

<main class="screen home">
	<header class="intro">
		<svg class="mark" viewBox="0 0 120 48" aria-hidden="true">
			<path d="M4 40h28l16-26h30" class="l1" />
			<path d="M4 26h40l14 14h58" class="l2" />
			<path d="M60 8h22l14 14h20" class="l3" />
			<circle cx="48" cy="14" r="4.5" /><circle cx="58" cy="40" r="4.5" /><circle
				cx="96"
				cy="22"
				r="4.5"
			/>
		</svg>
		<h1>Ticket to Ride Calculator</h1>
		<p class="lede">Point your phone at a finished board. Get every player's score.</p>
	</header>

	<section aria-labelledby="pick-heading">
		<h2 id="pick-heading">Which map did you play?</h2>
		<ul class="maps">
			{#each bestSellers as entry (entry.id)}
				<li>
					{#if isAvailable(entry.id)}
						<a class="map" href={resolve('/play/[map]', { map: entry.id })}>
							<span class="name">{entry.name}</span>
							<span class="meta">
								{#each describe(entry.id) as part, i (i)}{#if i}<span class="sep"
										></span>{/if}{part}{/each}
							</span>
							<Icon name="chevron" />
							<svg class="route" viewBox="0 0 300 12" preserveAspectRatio="none" aria-hidden="true">
								<path d="M6 6H294" />
							</svg>
							<span class="stops" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
						</a>
					{:else}
						<div class="map unavailable" aria-disabled="true">
							<span class="name">{entry.name}</span>
							<span class="meta">Coming soon</span>
						</div>
					{/if}
				</li>
			{/each}
		</ul>

		<details class="more">
			<summary><Icon name="chevron" />More maps <span class="muted">({more.length})</span></summary>
			<ul class="maps compact">
				{#each more as entry (entry.id)}
					<li>
						{#if isAvailable(entry.id)}
							<a class="map" href={resolve('/play/[map]', { map: entry.id })}>
								<span class="name">{entry.name}</span>
								<span class="meta">
									{#each describe(entry.id) as part, i (i)}{#if i}<span class="sep"
											></span>{/if}{part}{/each}
								</span>
								<Icon name="chevron" />
							</a>
						{:else}
							<div class="map unavailable" aria-disabled="true">
								<span class="name">{entry.name}</span>
								<span class="meta">Coming soon</span>
							</div>
						{/if}
					</li>
				{/each}
			</ul>
		</details>
	</section>

	<footer class="legal">
		<p>
			Unofficial fan-made tool. Ticket to Ride is a trademark of Days of Wonder. Photos stay on your
			phone.
		</p>
		<p><a href={resolve('/author')}>Set up a map from a board photo</a></p>
	</footer>
</main>

<style>
	.home {
		display: flex;
		flex-direction: column;
		gap: 2.5rem;
		padding-top: 3rem;
		padding-bottom: calc(2rem + var(--safe-bottom));
	}
	.intro {
		display: grid;
		gap: 0.75rem;
	}
	.mark {
		width: 7.5rem;
		height: 3rem;
		margin-bottom: 0.5rem;
		overflow: visible;
	}
	.mark path {
		fill: none;
		stroke-width: 6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.mark .l1 {
		stroke: var(--red);
	}
	.mark .l2 {
		stroke: var(--blue);
	}
	.mark .l3 {
		stroke: var(--yellow);
	}
	.mark circle {
		fill: var(--ground);
		stroke: var(--ink);
		stroke-width: 2.5;
	}
	.lede {
		font-size: var(--text-lg);
		color: var(--ink-2);
		max-width: 26ch;
	}
	h2 {
		margin-bottom: 1rem;
	}
	.maps {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.625rem;
	}
	.map {
		display: grid;
		grid-template-columns: 1fr auto 1.25rem;
		align-items: center;
		gap: 0.75rem;
		min-height: 4.25rem;
		padding: 0 1rem 0 1.25rem;
		border: var(--keyline);
		border-radius: var(--radius);
		text-decoration: none;
		transition: background-color 160ms var(--ease-out);
	}
	a.map:hover {
		background: var(--ground-2);
	}
	a.map:active {
		background: var(--ground-2);
		transform: scale(0.99);
	}
	.map :global(svg) {
		width: 1.25rem;
		height: 1.25rem;
	}
	.name {
		font-size: var(--text-lg);
		font-weight: 700;
	}
	.meta {
		font-size: var(--text-sm);
		color: var(--ink-2);
	}
	.unavailable {
		border-style: dashed;
		border-color: var(--ink-2);
		grid-template-columns: 1fr auto;
	}
	.unavailable .name {
		color: var(--ink-2);
	}
	.compact .map {
		min-height: 3.5rem;
	}
	.compact .name {
		font-size: var(--text-md);
	}
	.more {
		margin-top: 1.25rem;
	}
	.more summary {
		list-style: none;
		cursor: pointer;
		font-weight: 700;
		min-height: 2.75rem;
		display: flex;
		align-items: center;
		gap: 0.375rem;
	}
	.more summary::-webkit-details-marker {
		display: none;
	}
	.more summary :global(svg) {
		width: 1.25rem;
		height: 1.25rem;
		transition: transform 200ms var(--ease-out);
	}
	.more[open] summary :global(svg) {
		transform: rotate(90deg);
	}
	.map:has(.route) {
		position: relative;
		min-height: 5.25rem;
		padding-bottom: 1.25rem;
	}
	.map :global(svg.route) {
		position: absolute;
		left: 1.25rem;
		bottom: 0.875rem;
		width: calc(100% - 2.5rem);
		height: 0.5rem;
		overflow: visible;
	}
	.stops {
		position: absolute;
		left: 1.25rem;
		right: 1.25rem;
		bottom: 0.75rem;
		display: flex;
		justify-content: space-between;
		pointer-events: none;
	}
	.stops i {
		width: 0.75rem;
		height: 0.75rem;
		border-radius: 50%;
		background: var(--ground);
		border: 2px solid var(--ink);
	}
	.route path {
		fill: none;
		stroke: var(--red);
		stroke-width: 6;
		vector-effect: non-scaling-stroke;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.more[open] summary {
		margin-bottom: 0.75rem;
	}
	.legal {
		display: grid;
		gap: 0.5rem;
		margin-top: auto;
		font-size: var(--text-xs);
		color: var(--ink-2);
		max-width: 40ch;
	}
</style>
