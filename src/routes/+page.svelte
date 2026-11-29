<script lang="ts">
	import { MAPS } from '#lib/maps/index.js';
</script>

<svelte:head>
	<title>Ticket to Ride Calculator</title>
	<meta
		name="description"
		content="Score a finished Ticket to Ride board with your phone camera."
	/>
</svelte:head>

<main>
	<h1>Ticket to Ride Calculator</h1>
	<p class="lede">Point your phone at a finished board and get everyone's score.</p>

	<section aria-labelledby="maps-heading">
		<h2 id="maps-heading">Supported maps</h2>
		<ul>
			{#each MAPS as map (map.id)}
				<li>
					<span class="name">{map.name}</span>
					<span class="meta">{map.routes.length} routes · {map.tickets.length} tickets</span>
				</li>
			{/each}
		</ul>
	</section>

	<p class="status">Camera scoring is coming soon.</p>

	<footer>Unofficial fan-made tool. Ticket to Ride is a trademark of Days of Wonder.</footer>
</main>

<style>
	:global(html) {
		color-scheme: light dark;
		font-family: system-ui, sans-serif;
		line-height: 1.5;
	}
	:global(body) {
		margin: 0;
	}
	main {
		max-width: 32rem;
		margin: 0 auto;
		padding: 3rem 1.25rem 2rem;
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
		min-height: 100dvh;
		box-sizing: border-box;
	}
	h1 {
		font-size: 1.75rem;
		margin: 0;
	}
	h2 {
		font-size: 0.8rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		opacity: 0.7;
		margin: 0 0 0.5rem;
	}
	.lede {
		margin: 0;
		font-size: 1.1rem;
	}
	ul {
		list-style: none;
		padding: 0;
		margin: 0;
	}
	li {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		padding: 0.75rem 1rem;
		border: 1px solid color-mix(in srgb, currentColor 20%, transparent);
		border-radius: 0.6rem;
	}
	.name {
		font-weight: 600;
	}
	.meta,
	.status {
		opacity: 0.7;
		font-size: 0.9rem;
	}
	.status {
		margin: 0;
	}
	footer {
		margin-top: auto;
		font-size: 0.8rem;
		opacity: 0.6;
	}
</style>
