<svelte:options namespace="svg" />

<script lang="ts">
	import { PLAYER_INFO, type PlayerColor } from '#lib/players.js';

	/** A player letter drawn on a claimed route, so ownership never relies on hue alone. */
	let { x, y, size, color }: { x: number; y: number; size: number; color: PlayerColor } = $props();
</script>

<g class="route-badge" data-color={color} transform="translate({x} {y})" aria-hidden="true">
	<rect
		x={-size / 2}
		y={-size / 2}
		width={size}
		height={size}
		rx={size * 0.22}
		stroke-width={size * 0.1}
	/>
	<text font-size={size * 0.62} dy="0.36em" text-anchor="middle">{PLAYER_INFO[color].letter}</text>
</g>

<style>
	.route-badge {
		pointer-events: none;
	}
	rect {
		fill: var(--c);
		stroke: var(--casing);
	}
	text {
		fill: #fff;
		font-weight: 800;
	}
	[data-color='red'] {
		--c: var(--red);
	}
	[data-color='yellow'] {
		--c: var(--yellow);
	}
	[data-color='yellow'] text {
		fill: #1a1a1a;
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
