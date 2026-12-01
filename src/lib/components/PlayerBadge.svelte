<script lang="ts">
	import { PLAYER_INFO, type PlayerColor } from '#lib/players.js';

	let { color, size = 'md' }: { color: PlayerColor | null; size?: 'sm' | 'md' | 'lg' } = $props();
</script>

<span class="badge {size}" data-color={color ?? 'none'} aria-hidden="true">
	{color ? PLAYER_INFO[color].letter : '–'}
</span>

<style>
	.badge {
		--size: 2rem;
		display: inline-grid;
		place-items: center;
		flex: none;
		width: var(--size);
		height: var(--size);
		border-radius: calc(var(--size) * 0.22);
		font-weight: 800;
		font-size: calc(var(--size) * 0.52);
		line-height: 1;
		padding-top: 0.12em;
		color: #fff;
		background: var(--c);
		box-shadow: 0 0 0 1.5px var(--casing);
	}
	.sm {
		--size: 1.375rem;
	}
	.lg {
		--size: 2.75rem;
	}
	[data-color='red'] {
		--c: var(--red);
	}
	[data-color='yellow'] {
		--c: var(--yellow);
		color: #1a1a1a;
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
	[data-color='none'] {
		--c: transparent;
		color: var(--ink-2);
		box-shadow: inset 0 0 0 1.5px var(--ink-2);
	}
</style>
