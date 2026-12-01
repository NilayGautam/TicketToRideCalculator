<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Icon from '#lib/components/Icon.svelte';
	import PlayerBadge from '#lib/components/PlayerBadge.svelte';
	import { game } from '#lib/game.svelte.js';
	import { PLAYER_COLORS, PLAYER_INFO } from '#lib/players.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	$effect.pre(() => {
		game.ensureMap(data.mapId);
	});

	const enough = $derived(game.state.players.length >= 2);
	const hasProgress = $derived(Object.keys(game.state.claims).length > 0);

	function scan() {
		void goto(resolve('/play/[map]/scan', { map: data.mapId }));
	}
	function manual() {
		game.startManual();
		void goto(resolve('/play/[map]/review', { map: data.mapId }));
	}
</script>

<svelte:head>
	<title>{game.map.name} · Ticket to Ride Calculator</title>
</svelte:head>

<main class="screen">
	<nav class="topbar">
		<a class="btn btn-quiet" href={resolve('/')}><Icon name="back" />Maps</a>
		<span>{game.map.name}</span>
	</nav>

	<h1>Who played?</h1>
	<p class="muted hint">Pick each train color on the board.</p>

	<fieldset class="colors">
		<legend class="visually-hidden">Player colors</legend>
		{#each PLAYER_COLORS as color (color)}
			{@const on = game.state.players.includes(color)}
			<label class="color" class:on>
				<input
					type="checkbox"
					class="visually-hidden"
					checked={on}
					onchange={() => game.togglePlayer(color)}
				/>
				<PlayerBadge {color} size="lg" />
				<span class="name">{PLAYER_INFO[color].name}</span>
				<span class="tick" aria-hidden="true">
					{#if on}<Icon name="check" />{/if}
				</span>
			</label>
		{/each}
	</fieldset>

	{#if hasProgress}
		<p class="resume">
			You have routes from an earlier scan.
			<a href={resolve('/play/[map]/review', { map: data.mapId })}>Continue checking them</a>
			or start again below.
		</p>
	{/if}
</main>

<div class="dock">
	<div class="actions">
		<button class="btn btn-primary" disabled={!enough} onclick={scan}>
			<Icon name="camera" />Scan the board
		</button>
		<button class="btn" disabled={!enough} onclick={manual}>
			<Icon name="tap" />Score by tapping routes
		</button>
		{#if !enough}<p class="muted need" role="status">Pick at least two colors.</p>{/if}
	</div>
</div>

<style>
	.hint {
		margin-top: 0.5rem;
		font-size: var(--text-md);
	}
	.colors {
		border: 0;
		margin: 2rem 0 0;
		padding: 0;
		display: grid;
		gap: 0.625rem;
	}
	.color {
		display: grid;
		grid-template-columns: auto 1fr 1.5rem;
		align-items: center;
		gap: 1rem;
		min-height: 4.25rem;
		padding: 0 1.25rem 0 0.75rem;
		border: 1.5px solid var(--hair);
		border-radius: var(--radius);
		cursor: pointer;
		transition:
			border-color 160ms var(--ease-out),
			background-color 160ms var(--ease-out);
	}
	.color:has(:focus-visible) {
		outline: 2.5px solid var(--ink);
		outline-offset: 3px;
	}
	.color.on {
		border-color: var(--ink);
		background: var(--ground-2);
	}
	.color:not(.on) :global(.badge) {
		opacity: 0.35;
	}
	.name {
		font-size: var(--text-lg);
		font-weight: 700;
	}
	.color:not(.on) .name {
		color: var(--ink-2);
		font-weight: 600;
	}
	.tick :global(svg) {
		width: 1.5rem;
		height: 1.5rem;
		stroke-width: 2.5;
	}
	.resume {
		margin-top: 1.5rem;
		font-size: var(--text-sm);
		color: var(--ink-2);
	}
	.actions {
		display: grid;
		gap: 0.625rem;
	}
	.need {
		text-align: center;
		font-size: var(--text-sm);
	}
</style>
