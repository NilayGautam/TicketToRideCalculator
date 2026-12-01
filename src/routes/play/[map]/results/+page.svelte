<script lang="ts">
	import { flip } from 'svelte/animate';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { onMount } from 'svelte';
	import Icon from '#lib/components/Icon.svelte';
	import PlayerLine from '#lib/components/PlayerLine.svelte';
	import PlayerBadge from '#lib/components/PlayerBadge.svelte';
	import TicketEntry from '#lib/components/TicketEntry.svelte';
	import StationEntry from '#lib/components/StationEntry.svelte';
	import { game } from '#lib/game.svelte.js';
	import { PLAYER_INFO } from '#lib/players.js';
	import type { ScoreWarning } from '#lib/scoring/index.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let open = $state<string | null>(null);

	onMount(() => {
		if (game.state.mapId !== data.mapId || game.state.players.length < 2) {
			void goto(resolve('/play/[map]', { map: data.mapId }), { replaceState: true });
		}
	});

	const map = $derived(game.map);
	const ranked = $derived(
		game.score.ranking.map((color) => game.score.players.find((p) => p.color === color)!)
	);
	/** Only a clear winner gets the label; a tie at the top has no single leader. */
	const leader = $derived(
		ranked.length > 1 && ranked[0].total > ranked[1].total ? ranked[0].color : null
	);
	const cityName = (id: string) => map.cities.find((c) => c.id === id)?.name ?? id;
	const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
	const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');
	const bonusName = $derived(map.id === 'europe' ? 'European Express' : 'Longest route');
	const bonusShort = $derived(map.id === 'europe' ? 'Express' : 'Longest');

	function describeWarning(w: ScoreWarning): string {
		const name = (c: keyof typeof PLAYER_INFO) => PLAYER_INFO[c].name;
		const route = (id: string) => {
			const r = map.routes.find((x) => x.id === id);
			return r ? `${cityName(r.from)} – ${cityName(r.to)}` : id;
		};
		switch (w.kind) {
			case 'too-many-trains':
				return `${name(w.color)} has ${w.trainsUsed} trains on the board but only owns ${w.limit}. Check their routes.`;
			case 'both-double-routes':
				return `${name(w.color)} holds both lanes of ${route(w.routeIds[0])}, which the rules don't allow.`;
			case 'double-route-player-count':
				return `Both lanes of ${route(w.routeIds[0])} are used, but with fewer than ${w.minPlayers} players only one may be.`;
			case 'too-many-stations':
				return `${name(w.color)} has ${w.used} stations but only owns ${w.limit}.`;
			case 'unknown-player-route':
				return `${route(w.routeId)} is marked ${name(w.color)}, who isn't playing.`;
		}
	}

	function summaryParts(p: (typeof ranked)[number]) {
		const parts = [`Routes ${p.routePoints}`];
		if (p.longestRouteBonus) parts.push(`${bonusShort} +${p.longestRouteBonus}`);
		if (p.tickets) parts.push(`Tickets ${signed(p.ticketPoints)}`);
		if (p.stationPoints) parts.push(`Stations +${p.stationPoints}`);
		return parts;
	}

	function share() {
		const lines = ranked.map((p, i) => `${i + 1}. ${PLAYER_INFO[p.color].name} ${p.total}`);
		const text = `Ticket to Ride · ${map.name}\n${lines.join('\n')}`;
		if (navigator.share) void navigator.share({ text }).catch(() => {});
		else void navigator.clipboard?.writeText(text);
	}
</script>

<svelte:head>
	<title>Scores · {map.name}</title>
</svelte:head>

<main class="screen results">
	<nav class="topbar">
		<a class="btn btn-quiet" href={resolve('/play/[map]/review', { map: data.mapId })}>
			<Icon name="back" />Routes
		</a>
		<span>{map.name}<span class="sep"></span>{plural(ranked.length, 'player', 'players')}</span>
	</nav>

	<h1>Final scores</h1>
	<p class="muted sub">Tap a player to see their breakdown or add tickets.</p>

	{#if game.score.warnings.length}
		<ul class="warnings" role="alert">
			{#each game.score.warnings as w, i (i)}
				<li><Icon name="warning" /><span>{describeWarning(w)}</span></li>
			{/each}
		</ul>
	{/if}

	<ol class="standings">
		{#each ranked as p, i (p.color)}
			{@const expanded = open === p.color}
			<li class="player" class:expanded animate:flip={{ duration: 320 }}>
				<button
					class="row"
					aria-expanded={expanded}
					aria-controls="detail-{p.color}"
					onclick={() => (open = expanded ? null : p.color)}
				>
					<span class="rank" aria-label="Rank {i + 1}">{i + 1}</span>
					<span class="who">
						<span class="name-line">
							<PlayerBadge color={p.color} />
							<span class="name">{PLAYER_INFO[p.color].name}</span>
							{#if p.color === leader}<span class="lead">Leader</span>{/if}
						</span>
						<span class="summary">
							{#each summaryParts(p) as part, k (k)}{#if k}<span class="sep"></span>{/if}<span
									class="part"
								>
									{part}
								</span>{/each}
						</span>
					</span>
					<span class="total">{p.total}</span>
				</button>
				<div class="mini">
					{#if p.routeIds.length}
						<PlayerLine
							{map}
							color={p.color}
							routeIds={p.routeIds}
							longestPath={p.longestRoutePath}
							stations={game.state.stations[p.color]}
							ticketCities={(p.tickets ?? [])
								.filter((t) => t.completed)
								.flatMap((t) => [t.from, t.to])}
						/>
					{:else}
						<p class="none">No routes</p>
					{/if}
				</div>

				{#if expanded}
					<div class="detail" id="detail-{p.color}">
						<dl class="breakdown">
							<div>
								<dt>
									Routes <span class="muted">
										({plural(p.routeIds.length, 'route', 'routes')}, {p.trainsUsed} of {map.rules
											.trainsPerPlayer} trains)
									</span>
								</dt>
								<dd>{p.routePoints}</dd>
							</div>
							<div>
								<dt>
									{bonusName} <span class="muted">(longest path {p.longestRouteLength})</span>
								</dt>
								<dd>{p.longestRouteBonus ? `+${p.longestRouteBonus}` : '0'}</dd>
							</div>
							{#if map.rules.stations}
								<div>
									<dt>
										Unused stations <span class="muted">
											({map.rules.stations.count - p.stationsUsed} × {map.rules.stations
												.pointsPerUnused})
										</span>
									</dt>
									<dd>+{p.stationPoints}</dd>
								</div>
							{/if}
							<div>
								<dt>Tickets</dt>
								<dd>{p.tickets ? signed(p.ticketPoints) : 'not entered'}</dd>
							</div>
							<div class="sum">
								<dt>Total</dt>
								<dd>{p.total}</dd>
							</div>
						</dl>

						{#if map.rules.stations}
							<StationEntry color={p.color} />
						{/if}
						<TicketEntry color={p.color} result={p.tickets} borrowed={p.borrowedRouteIds} />
					</div>
				{/if}
			</li>
		{/each}
	</ol>
</main>

<div class="dock">
	<div class="actions">
		<a
			class="btn"
			href={resolve('/play/[map]', { map: data.mapId })}
			onclick={() => game.start(data.mapId)}
		>
			New game
		</a>
		<button class="btn btn-primary" onclick={share}>Share scores</button>
	</div>
</div>

<style>
	.sub {
		margin-top: 0.5rem;
	}
	.warnings {
		list-style: none;
		margin: 1.25rem 0 0;
		padding: 0.875rem 1rem;
		border: 1.5px solid var(--danger);
		border-radius: var(--radius);
		color: var(--danger);
		display: grid;
		gap: 0.5rem;
		font-size: var(--text-sm);
	}
	.warnings li {
		display: grid;
		grid-template-columns: 1.25rem 1fr;
		gap: 0.5rem;
	}
	.warnings :global(svg) {
		width: 1.25rem;
		height: 1.25rem;
	}
	.standings {
		list-style: none;
		margin: 1.5rem 0 0;
		padding: 0;
		display: grid;
		gap: 0.75rem;
	}
	.player {
		border: var(--keyline);
		border-radius: var(--radius);
		background: var(--ground);
		overflow: hidden;
	}
	.row {
		display: grid;
		grid-template-columns: 1.25rem 1fr auto;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		padding: 1rem 1.125rem 0.25rem 1rem;
		border: 0;
		background: transparent;
		text-align: left;
		cursor: pointer;
	}
	.rank {
		font-weight: 800;
		color: var(--ink-2);
		font-size: var(--text-sm);
		align-self: start;
		padding-top: 0.45rem;
	}
	.who {
		display: grid;
		gap: 0.375rem;
		min-width: 0;
	}
	.name-line {
		display: flex;
		align-items: center;
		gap: 0.625rem;
	}
	.name {
		font-weight: 800;
		font-size: var(--text-lg);
	}
	.lead {
		font-size: var(--text-xs);
		font-weight: 700;
		padding: 0.125rem 0.5rem;
		border-radius: 999px;
		border: 1.5px solid var(--ink);
	}
	.summary {
		font-size: var(--text-sm);
		color: var(--ink-2);
	}
	.part {
		white-space: nowrap;
	}
	.total {
		font-size: var(--text-3xl);
		font-weight: 800;
		letter-spacing: -0.03em;
		line-height: 1;
		padding-top: 0.2em;
	}
	.mini {
		height: 4.75rem;
		padding: 0.25rem 1.125rem 0.75rem 3rem;
	}
	.none {
		font-size: var(--text-sm);
		color: var(--ink-2);
		padding-top: 1rem;
	}
	.detail {
		border-top: 1.5px solid var(--hair);
		padding: 1rem 1.125rem 1.25rem;
		display: grid;
		gap: 1.5rem;
		animation: open 220ms var(--ease-out);
	}
	@keyframes open {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}
	.breakdown {
		margin: 0;
		display: grid;
		gap: 0.5rem;
	}
	.breakdown div {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		align-items: baseline;
	}
	dt {
		font-size: var(--text-sm);
	}
	dd {
		margin: 0;
		font-weight: 700;
	}
	.sum {
		border-top: 1.5px solid var(--ink);
		padding-top: 0.5rem;
		font-weight: 800;
	}
	.sum dt {
		font-size: var(--text-md);
		font-weight: 800;
	}
	.actions {
		display: grid;
		grid-template-columns: 1fr 1.4fr;
		gap: 0.625rem;
	}
</style>
