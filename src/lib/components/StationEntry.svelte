<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import { game } from '#lib/game.svelte.js';
	import { PLAYER_INFO, type PlayerColor } from '#lib/players.js';
	import { suggestCities } from '#lib/tickets/match.js';

	let { color }: { color: PlayerColor } = $props();

	let query = $state('');
	const map = $derived(game.map);
	const limit = $derived(map.rules.stations?.count ?? 0);
	const chosen = $derived(game.state.stations[color] ?? []);
	const full = $derived(chosen.length >= limit);
	const suggestions = $derived(suggestCities(map, query, 5).filter((c) => !chosen.includes(c.id)));
	const cityName = (id: string) => map.cities.find((c) => c.id === id)?.name ?? id;
	const inputId = $derived(`station-input-${color}`);

	function add(id: string) {
		game.setStations(color, [...chosen, id]);
		query = '';
	}
</script>

<section class="stations" aria-labelledby="{inputId}-label">
	<h3 id="{inputId}-label">
		Stations built <span class="muted">({chosen.length} of {limit})</span>
	</h3>
	{#if chosen.length}
		<ul class="placed">
			{#each chosen as id (id)}
				<li>
					<Icon name="station" />{cityName(id)}
					<button
						onclick={() =>
							game.setStations(
								color,
								chosen.filter((c) => c !== id)
							)}
						aria-label="Remove station at {cityName(id)}"
					>
						<Icon name="close" />
					</button>
				</li>
			{/each}
		</ul>
	{/if}
	{#if !full}
		<label class="visually-hidden" for={inputId}>
			Add a station city for {PLAYER_INFO[color].name}
		</label>
		<div class="field">
			<Icon name="station" />
			<input
				id={inputId}
				type="text"
				autocomplete="off"
				spellcheck="false"
				placeholder="City with a station"
				bind:value={query}
				onkeydown={(e) => {
					if (e.key === 'Enter' && suggestions[0]) {
						e.preventDefault();
						add(suggestions[0].id);
					}
				}}
			/>
		</div>
		{#if suggestions.length}
			<ul class="chips">
				{#each suggestions as c (c.id)}
					<li><button class="chip" onclick={() => add(c.id)}>{c.name}</button></li>
				{/each}
			</ul>
		{/if}
	{/if}
</section>

<style>
	.stations {
		display: grid;
		gap: 0.75rem;
	}
	h3 {
		font-size: var(--text-md);
		margin: 0;
	}
	h3 .muted {
		font-weight: 600;
	}
	.placed,
	.chips {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.placed li {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		padding-left: 0.75rem;
		border: 1.5px solid var(--ink);
		border-radius: 999px;
		font-weight: 700;
		font-size: var(--text-sm);
	}
	.placed :global(svg) {
		width: 1.125rem;
		height: 1.125rem;
	}
	.placed button {
		border: 0;
		background: transparent;
		width: 2.5rem;
		height: 2.5rem;
		display: grid;
		place-items: center;
		cursor: pointer;
		color: var(--ink-2);
		border-radius: 50%;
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
	.chip {
		min-height: 2.75rem;
		padding: 0 1rem;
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
</style>
