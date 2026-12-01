<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import { game } from '#lib/game.svelte.js';
	import { PLAYER_INFO, type PlayerColor } from '#lib/players.js';
	import type { TicketResult } from '#lib/scoring/index.js';
	import { suggestTickets } from '#lib/tickets/match.js';

	let {
		color,
		result,
		borrowed
	}: { color: PlayerColor; result?: TicketResult[]; borrowed: string[] } = $props();

	let query = $state('');
	const map = $derived(game.map);
	const entered = $derived(new Set(game.state.tickets[color] ?? []));
	const suggestions = $derived(
		suggestTickets(map, query, 6).filter((s) => !entered.has(s.ticket.id))
	);
	const cityName = (id: string) => map.cities.find((c) => c.id === id)?.name ?? id;
	const routeName = (id: string) => {
		const r = map.routes.find((x) => x.id === id);
		return r ? `${cityName(r.from)} – ${cityName(r.to)}` : id;
	};
	const inputId = $derived(`ticket-input-${color}`);

	function add(id: string) {
		game.addTicket(color, id);
		query = '';
	}
</script>

<section class="tickets" aria-labelledby="{inputId}-label">
	<h3 id="{inputId}-label">Destination tickets</h3>

	{#if result?.length}
		<ul class="list">
			{#each result as t (t.ticketId)}
				<li class:done={t.completed}>
					<span class="state" aria-label={t.completed ? 'Completed' : 'Not completed'}>
						<Icon name={t.completed ? 'check' : 'cross'} />
					</span>
					<span class="route">{cityName(t.from)} – {cityName(t.to)}</span>
					<span class="pts">{t.completed ? '+' : '−'}{t.points}</span>
					<button
						class="remove"
						onclick={() => game.removeTicket(color, t.ticketId)}
						aria-label="Remove {cityName(t.from)} to {cityName(t.to)}"
					>
						<Icon name="close" />
					</button>
				</li>
			{/each}
		</ul>
		{#if borrowed.length}
			<p class="note">Stations used: {borrowed.map(routeName).join(', ')}</p>
		{/if}
	{/if}

	<label class="visually-hidden" for={inputId}>Add a ticket for {PLAYER_INFO[color].name}</label>
	<div class="field">
		<Icon name="plus" />
		<input
			id={inputId}
			type="text"
			autocomplete="off"
			autocapitalize="words"
			spellcheck="false"
			enterkeyhint="done"
			placeholder="Type a ticket, like Paris Wien"
			bind:value={query}
			onkeydown={(e) => {
				if (e.key === 'Enter' && suggestions[0]) {
					e.preventDefault();
					add(suggestions[0].ticket.id);
				}
			}}
		/>
	</div>
	{#if query.trim()}
		{#if suggestions.length}
			<ul class="chips" aria-label="Matching tickets">
				{#each suggestions as s (s.ticket.id)}
					<li>
						<button class="chip" onclick={() => add(s.ticket.id)}>
							{cityName(s.ticket.from)} – {cityName(s.ticket.to)}
							<span class="chip-pts">{s.ticket.points}</span>
						</button>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="note">No ticket matches “{query.trim()}”. Try one city name.</p>
		{/if}
	{:else if !result}
		<p class="note">Optional. Skip it and this player keeps their route score.</p>
	{/if}
</section>

<style>
	.tickets {
		display: grid;
		gap: 0.75rem;
	}
	h3 {
		font-size: var(--text-md);
		margin: 0;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.25rem;
	}
	.list li {
		display: grid;
		grid-template-columns: 1.5rem 1fr auto 2.75rem;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.75rem;
		color: var(--danger);
	}
	.list li.done {
		color: var(--ok);
	}
	.state :global(svg) {
		width: 1.25rem;
		height: 1.25rem;
		stroke-width: 2.75;
	}
	.route {
		color: var(--ink);
		font-weight: 600;
	}
	.pts {
		font-weight: 800;
	}
	.remove {
		border: 0;
		background: transparent;
		color: var(--ink-2);
		width: 2.75rem;
		height: 2.75rem;
		display: grid;
		place-items: center;
		cursor: pointer;
		border-radius: 50%;
	}
	.remove:hover {
		background: var(--ground-2);
	}
	.remove :global(svg) {
		width: 1.125rem;
		height: 1.125rem;
	}
	.field {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 3.25rem;
		padding: 0 1rem;
		border: var(--keyline);
		border-radius: 999px;
	}
	.field:focus-within {
		outline: 2.5px solid var(--ink);
		outline-offset: 2px;
	}
	.field :global(svg) {
		width: 1.25rem;
		height: 1.25rem;
		color: var(--ink-2);
		flex: none;
	}
	input {
		flex: 1;
		min-width: 0;
		border: 0;
		background: transparent;
		font-size: var(--text-md);
		outline: none;
	}
	input::placeholder {
		color: var(--ink-2);
	}
	.chips {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.75rem;
		padding: 0 0.5rem 0 1rem;
		border: 1.5px solid var(--ink);
		border-radius: 999px;
		background: var(--ground);
		font-weight: 700;
		font-size: var(--text-sm);
		cursor: pointer;
	}
	.chip:hover {
		background: var(--ground-2);
	}
	.chip-pts {
		display: inline-grid;
		place-items: center;
		min-width: 1.75rem;
		height: 1.75rem;
		padding: 0.1em 0.375rem 0;
		border-radius: 999px;
		background: var(--ink);
		color: var(--ground);
		font-size: var(--text-xs);
	}
	.note {
		font-size: var(--text-sm);
		color: var(--ink-2);
	}
</style>
