<script lang="ts" module>
	const PATHS = {
		camera: 'M4 8h3l2-3h6l2 3h3v11H4z M12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
		tap: 'M9 11V5.5a1.5 1.5 0 0 1 3 0V11 M12 10.5a1.5 1.5 0 0 1 3 0V12 M15 11.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-.5a6 6 0 0 1-5-2.7L4 15a1.5 1.5 0 0 1 2.4-1.8L9 15',
		close: 'M6 6l12 12 M18 6L6 18',
		back: 'M15 5l-7 7 7 7',
		chevron: 'M9 5l7 7-7 7',
		check: 'M5 12.5l4.5 4.5L19 7.5',
		cross: 'M7 7l10 10 M17 7L7 17',
		plus: 'M12 5v14 M5 12h14',
		corners: 'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5',
		drop: 'M12 3.5s6 6.4 6 10.5a6 6 0 0 1-12 0c0-4.1 6-10.5 6-10.5z',
		warning: 'M12 4l9 16H3z M12 10v4 M12 17v.5',
		station: 'M6 20V9l6-5 6 5v11 M10 20v-5h4v5',
		zoom: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M16 16l4.5 4.5 M11 8v6 M8 11h6',
		fit: 'M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5'
	} as const;
	export type IconName = keyof typeof PATHS;
</script>

<script lang="ts">
	let { name, label }: { name: IconName; label?: string } = $props();
</script>

<svg
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="2"
	stroke-linecap="round"
	stroke-linejoin="round"
	role={label ? 'img' : undefined}
	aria-label={label}
	aria-hidden={label ? undefined : 'true'}
>
	<path d={PATHS[name]} />
</svg>
