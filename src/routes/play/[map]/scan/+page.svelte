<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { onDestroy, onMount } from 'svelte';
	import Icon from '#lib/components/Icon.svelte';
	import PlayerBadge from '#lib/components/PlayerBadge.svelte';
	import RouteBadge from '#lib/components/RouteBadge.svelte';
	import { game } from '#lib/game.svelte.js';
	import { routeLine } from '#lib/maps/layout.js';
	import { PLAYER_INFO, type PlayerColor } from '#lib/players.js';
	import { guideQuad } from '#lib/vision/board.js';
	import { sampleDisc, type RouteDetection } from '#lib/vision/classify.js';
	import { applyGains, type Rgb } from '#lib/vision/color.js';
	import {
		applyHomography,
		distance,
		isConvexQuad,
		type Homography,
		type Point,
		type Quad
	} from '#lib/vision/geometry.js';
	import { Scanner, type ScanStatus } from '#lib/vision/scanner.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	/** Long edge of the frames the vision pipeline sees. */
	const PROCESS_SIZE = 960;
	const FRAME_INTERVAL_MS = 110;

	type Mode = 'starting' | 'live' | 'corners' | 'calibrate' | 'capturing' | 'error';
	type CameraError = 'unsupported' | 'denied' | 'failed';

	let mode = $state<Mode>('starting');
	let cameraError = $state<CameraError | null>(null);
	let status = $state<ScanStatus>('searching');
	let quad = $state<Quad | null>(null);
	let boardToImage = $state<Homography | null>(null);
	let detections = $state<RouteDetection[]>([]);
	let confidentShare = $state(0);
	let frameSize = $state({ width: 16, height: 9 });
	let frozenUrl = $state<string | null>(null);
	let cornerTaps = $state<Point[]>([]);
	let calibrateIndex = $state(0);

	let video: HTMLVideoElement;
	let stage: HTMLDivElement;
	let stream: MediaStream | null = null;
	let timer: ReturnType<typeof setTimeout> | null = null;
	let wakeLock: { release(): Promise<void> } | null = null;
	let frozen: ImageData | null = null;
	let gains: Rgb = [1, 1, 1];
	let destroyed = false;
	const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
	const ctx = canvas?.getContext('2d', { willReadFrequently: true }) ?? null;

	let scanner: Scanner;
	const newScanner = () =>
		new Scanner({
			map: game.map,
			players: game.state.players,
			references: { ...game.state.references }
		});

	const players = $derived(game.state.players);
	const portrait = $derived(frameSize.height > frameSize.width);
	const guide = $derived(guideQuad(frameSize.width, frameSize.height, game.map.board.aspect));
	const colorOf = $derived(new Map(detections.map((d) => [d.routeId, d])));

	const message = $derived.by(() => {
		if (mode === 'corners')
			return `Tap the board's ${['top-left', 'top-right', 'bottom-right', 'bottom-left'][cornerTaps.length]} corner`;
		if (mode === 'calibrate')
			return `Tap a ${PLAYER_INFO[players[calibrateIndex]].name.toLowerCase()} train`;
		if (mode === 'capturing') return 'Got it';
		switch (status) {
			case 'searching':
				return portrait
					? 'Turn your phone sideways and fit the board in the frame'
					: 'Fit the whole board inside the frame';
			case 'hold-steady':
				return 'Hold steady';
			case 'too-blurry':
				return 'Too blurry. Hold still or add light';
			case 'low-confidence':
				return `Reading routes… ${Math.round(confidentShare * 100)}% sure`;
			case 'ready':
				return 'Got it';
		}
	});

	onMount(() => {
		if (game.state.players.length < 2) {
			void goto(resolve('/play/[map]', { map: data.mapId }), { replaceState: true });
			return;
		}
		scanner = newScanner();
		void startCamera();
	});

	onDestroy(() => {
		destroyed = true;
		stop();
	});

	async function startCamera() {
		mode = 'starting';
		cameraError = null;
		if (!navigator.mediaDevices?.getUserMedia) {
			cameraError = 'unsupported';
			mode = 'error';
			return;
		}
		try {
			const media = await navigator.mediaDevices.getUserMedia({
				audio: false,
				video: {
					facingMode: { ideal: 'environment' },
					width: { ideal: 1920 },
					height: { ideal: 1080 }
				}
			});
			if (destroyed) {
				media.getTracks().forEach((t) => t.stop());
				return;
			}
			stream = media;
			video.srcObject = stream;
			await video.play();
			if (destroyed) return;
			mode = 'live';
			const nav = navigator as Navigator & {
				wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void> }> };
			};
			const lock = (await nav.wakeLock?.request('screen').catch(() => null)) ?? null;
			if (destroyed) {
				void lock?.release().catch(() => {});
				return;
			}
			wakeLock = lock;
			tick();
		} catch (err) {
			stop();
			if (destroyed) return;
			const name = err instanceof DOMException ? err.name : '';
			cameraError = name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'failed';
			mode = 'error';
		}
	}

	function stop() {
		if (timer) clearTimeout(timer);
		timer = null;
		stream?.getTracks().forEach((t) => t.stop());
		stream = null;
		void wakeLock?.release().catch(() => {});
		wakeLock = null;
		if (frozenUrl) URL.revokeObjectURL(frozenUrl);
	}

	/** Grab the current video frame, downscaled to the processing size. */
	function grab(maxSize = PROCESS_SIZE): ImageData | null {
		if (!ctx || !canvas || !video.videoWidth) return null;
		const s = Math.min(1, maxSize / Math.max(video.videoWidth, video.videoHeight));
		canvas.width = Math.round(video.videoWidth * s);
		canvas.height = Math.round(video.videoHeight * s);
		ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
		return ctx.getImageData(0, 0, canvas.width, canvas.height);
	}

	function tick() {
		if (mode !== 'live') return;
		const img = grab();
		if (img) {
			frameSize = { width: img.width, height: img.height };
			const result = scanner.process(img);
			status = result.status;
			quad = result.quad;
			boardToImage = result.boardToImage;
			if (result.quad) gains = result.gains;
			detections = result.detections;
			confidentShare = result.confidentShare;
			if (result.status === 'ready') {
				void capture(result.detections, result.quad!);
				return;
			}
		}
		timer = setTimeout(tick, FRAME_INTERVAL_MS);
	}

	/** Freeze the full-resolution frame and hand the result to the review screen. */
	async function capture(found: RouteDetection[], q: Quad, source?: ImageData) {
		mode = 'capturing';
		navigator.vibrate?.(40);
		const full = source ?? grab(4096);
		if (!full || !canvas || !ctx) {
			resume();
			return;
		}
		canvas.width = full.width;
		canvas.height = full.height;
		ctx.putImageData(full, 0, 0);
		const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
		if (destroyed) return;
		const sx = full.width / frameSize.width;
		const sy = full.height / frameSize.height;
		game.applyDetections(found);
		if (blob) {
			game.setPhoto({
				url: URL.createObjectURL(blob),
				width: full.width,
				height: full.height,
				quad: q.map((p) => ({ x: p.x * sx, y: p.y * sy })) as Quad
			});
		}
		stop();
		await goto(resolve('/play/[map]/review', { map: data.mapId }), { replaceState: true });
	}

	function shutter() {
		if (mode !== 'live') return;
		if (quad && detections.length) {
			void capture(detections, quad);
		} else {
			freeze('corners');
		}
	}

	function freeze(next: 'corners' | 'calibrate') {
		if (timer) clearTimeout(timer);
		frozen = grab();
		if (!frozen || !canvas) return;
		frameSize = { width: frozen.width, height: frozen.height };
		canvas.toBlob((b) => {
			if (b) frozenUrl = URL.createObjectURL(b);
		});
		cornerTaps = [];
		calibrateIndex = 0;
		mode = next;
	}

	function resume() {
		if (timer) clearTimeout(timer);
		if (frozenUrl) URL.revokeObjectURL(frozenUrl);
		frozenUrl = null;
		frozen = null;
		mode = 'live';
		tick();
	}

	/** Convert a tap on the cover-fitted stage into frame pixel coordinates. */
	function toFrame(e: PointerEvent): Point {
		const rect = stage.getBoundingClientRect();
		const scale = Math.max(rect.width / frameSize.width, rect.height / frameSize.height);
		const ox = (rect.width - frameSize.width * scale) / 2;
		const oy = (rect.height - frameSize.height * scale) / 2;
		return { x: (e.clientX - rect.left - ox) / scale, y: (e.clientY - rect.top - oy) / scale };
	}

	function onStageTap(e: PointerEvent) {
		if (!frozen) return;
		const p = toFrame(e);
		if (mode === 'corners') {
			cornerTaps = [...cornerTaps, p];
			if (cornerTaps.length === 4) {
				const q = cornerTaps as Quad;
				if (!isConvexQuad(q)) {
					cornerTaps = [];
					return;
				}
				const s = new Scanner({
					map: game.map,
					players: game.state.players,
					references: { ...game.state.references },
					window: 1,
					fixedQuad: q
				});
				const result = s.process(frozen);
				void capture(result.detections, q, frozen);
			}
		} else if (mode === 'calibrate') {
			const color: PlayerColor = players[calibrateIndex];
			const sample = sampleDisc(frozen, p.x, p.y, Math.max(3, frameSize.width / 160));
			game.setReference(color, applyGains(sample, gains));
			nextCalibration();
		}
	}

	function nextCalibration() {
		if (calibrateIndex < players.length - 1) {
			calibrateIndex++;
		} else {
			scanner = newScanner();
			resume();
		}
	}

	const routeSegments = $derived.by(() => {
		if (!boardToImage || mode !== 'live') return [];
		const h = boardToImage;
		return game.map.routes.map((r) => {
			const line = routeLine(game.map, r);
			return {
				id: r.id,
				a: applyHomography(h, line.start),
				b: applyHomography(h, line.end),
				badge: applyHomography(h, line.badge),
				detection: colorOf.get(r.id)
			};
		});
	});
	const badgeSize = (s: { a: Point; b: Point; badge: Point }) =>
		Math.min(frameSize.width / 50, Math.min(distance(s.badge, s.a), distance(s.badge, s.b)) * 0.9);
	const points = (q: Point[]) => q.map((p) => `${p.x},${p.y}`).join(' ');
</script>

<svelte:head>
	<title>Scan · {game.map.name}</title>
</svelte:head>

<main class="scan" data-mode={mode} data-status={status}>
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="stage" bind:this={stage} onpointerup={onStageTap}>
		<video bind:this={video} playsinline muted autoplay class:hidden={!!frozenUrl}></video>
		{#if frozenUrl}
			<img src={frozenUrl} alt="Frozen camera frame" class="frozen" />
		{/if}

		<svg
			class="overlay"
			viewBox="0 0 {frameSize.width} {frameSize.height}"
			preserveAspectRatio="xMidYMid slice"
			aria-hidden="true"
		>
			{#if mode === 'live' && !quad}
				<polygon points={points(guide)} class="guide" />
				{#each guide as c, i (i)}
					{@const n = guide[(i + 1) % 4]}
					{@const p = guide[(i + 3) % 4]}
					{@const k = 0.12}
					<polyline
						class="bracket"
						points="{c.x + (p.x - c.x) * k},{c.y + (p.y - c.y) * k} {c.x},{c.y} {c.x +
							(n.x - c.x) * k * 0.66},{c.y + (n.y - c.y) * k * 0.66}"
					/>
				{/each}
			{/if}
			{#if quad && mode === 'live'}
				<polygon points={points(quad)} class="found" />
				{#each routeSegments as s (s.id)}
					{#if s.detection?.color}
						<line x1={s.a.x} y1={s.a.y} x2={s.b.x} y2={s.b.y} class="det casing" />
						<line
							x1={s.a.x}
							y1={s.a.y}
							x2={s.b.x}
							y2={s.b.y}
							class="det"
							data-color={s.detection.color}
						/>
					{/if}
					{#if s.detection && s.detection.confidence < 0.5}
						<line x1={s.a.x} y1={s.a.y} x2={s.b.x} y2={s.b.y} class="unsure" />
					{/if}
				{/each}
				{#each routeSegments as s (s.id)}
					{#if s.detection?.color}
						<RouteBadge x={s.badge.x} y={s.badge.y} size={badgeSize(s)} color={s.detection.color} />
					{/if}
				{/each}
			{/if}
			{#if mode === 'corners'}
				{#if cornerTaps.length > 1}<polyline points={points(cornerTaps)} class="found" />{/if}
				{#each cornerTaps as p, i (i)}
					<circle cx={p.x} cy={p.y} r={frameSize.width / 90} class="tap" />
				{/each}
			{/if}
		</svg>
	</div>

	<header class="hud">
		<a class="round" href={resolve('/play/[map]', { map: data.mapId })} aria-label="Cancel scan">
			<Icon name="close" />
		</a>
		<p class="status" role="status" aria-live="polite">
			{#if mode === 'calibrate'}<PlayerBadge color={players[calibrateIndex]} size="sm" />{/if}
			{message}
		</p>
	</header>

	{#if mode === 'error'}
		<section class="sheet" aria-labelledby="cam-error">
			<h2 id="cam-error">
				{#if cameraError === 'denied'}Camera access is blocked{:else if cameraError === 'unsupported'}This
					browser can't use the camera{:else}The camera didn't start{/if}
			</h2>
			<p class="muted">
				{#if cameraError === 'denied'}
					Allow camera access for this site in your browser settings, then try again. Nothing is
					uploaded: the photo stays on your phone.
				{:else if cameraError === 'unsupported'}
					Open this page in Safari or Chrome over https, or score the board by tapping routes
					instead.
				{:else}
					Another app may be using the camera. Close it and try again.
				{/if}
			</p>
			<div class="sheet-actions">
				{#if cameraError !== 'unsupported'}
					<button class="btn btn-primary" onclick={startCamera}>Try again</button>
				{/if}
				<a
					class="btn"
					href={resolve('/play/[map]/review', { map: data.mapId })}
					onclick={() => game.startManual()}
				>
					<Icon name="tap" />Score by tapping routes
				</a>
			</div>
		</section>
	{:else}
		<footer class="controls">
			{#if mode === 'corners' || mode === 'calibrate'}
				<button class="btn chip" onclick={resume}>Cancel</button>
				{#if mode === 'calibrate'}
					<button class="btn chip" onclick={nextCalibration}>Skip</button>
				{:else}
					<span></span>
				{/if}
				<span></span>
			{:else}
				<button class="btn chip" onclick={() => freeze('calibrate')} disabled={mode !== 'live'}>
					<Icon name="drop" />Colors
				</button>
				<button
					class="shutter"
					onclick={shutter}
					disabled={mode !== 'live'}
					aria-label="Capture now"
				>
					<span></span>
				</button>
				<button class="btn chip" onclick={() => freeze('corners')} disabled={mode !== 'live'}>
					<Icon name="corners" />Corners
				</button>
			{/if}
		</footer>
	{/if}
</main>

<style>
	.scan {
		position: fixed;
		inset: 0;
		background: #000;
		color: #fff;
		overflow: hidden;
		touch-action: manipulation;
	}
	.stage {
		position: absolute;
		inset: 0;
	}
	video,
	.frozen {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.hidden {
		visibility: hidden;
	}
	.overlay {
		--red: #e0503f;
		--yellow: #f2c443;
		--green: #3fa564;
		--blue: #4c86e8;
		--black: #111;
		--casing: #fff;
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}
	.guide {
		fill: rgb(0 0 0 / 0.001);
		stroke: rgb(255 255 255 / 0.35);
		stroke-width: 1.5;
		vector-effect: non-scaling-stroke;
	}
	.bracket {
		fill: none;
		stroke: #fff;
		stroke-width: 4;
		stroke-linecap: round;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}
	.found {
		fill: none;
		stroke: #fff;
		stroke-width: 2.5;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}
	.det {
		stroke-width: 6;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}
	.det.casing {
		stroke: var(--casing);
		stroke-width: 9;
	}
	.det[data-color='red'] {
		stroke: var(--red);
	}
	.det[data-color='yellow'] {
		stroke: var(--yellow);
	}
	.det[data-color='green'] {
		stroke: var(--green);
	}
	.det[data-color='blue'] {
		stroke: var(--blue);
	}
	.det[data-color='black'] {
		stroke: var(--black);
	}
	.unsure {
		stroke: #e27be6;
		stroke-width: 14;
		opacity: 0.5;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}
	.tap {
		fill: #e27be6;
		stroke: #fff;
		stroke-width: 2;
		vector-effect: non-scaling-stroke;
	}
	.hud {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: calc(0.75rem + env(safe-area-inset-top, 0px)) 1rem 0.75rem;
		pointer-events: none;
	}
	.hud > * {
		pointer-events: auto;
	}
	.round {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		border-radius: 50%;
		background: rgb(0 0 0 / 0.55);
		color: #fff;
		flex: none;
	}
	.round :global(svg) {
		width: 1.375rem;
		height: 1.375rem;
	}
	.status {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.625rem 1rem;
		border-radius: 999px;
		background: rgb(0 0 0 / 0.62);
		font-weight: 700;
		font-size: var(--text-sm);
		line-height: 1.25;
		margin: 0 auto 0 0;
	}
	[data-status='ready'] .status,
	[data-mode='capturing'] .status {
		background: #fff;
		color: #111;
	}
	.controls {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		justify-items: center;
		gap: 1rem;
		padding: 1rem 1rem calc(1.25rem + var(--safe-bottom));
	}
	.chip {
		min-height: 2.75rem;
		padding: 0 1rem;
		font-size: var(--text-sm);
		border-color: rgb(255 255 255 / 0.5);
		background: rgb(0 0 0 / 0.55);
		color: #fff;
	}
	.chip:hover {
		background: rgb(0 0 0 / 0.7);
	}
	.shutter {
		width: 4.5rem;
		height: 4.5rem;
		border-radius: 50%;
		border: 4px solid #fff;
		background: transparent;
		padding: 5px;
		cursor: pointer;
	}
	.shutter span {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 50%;
		background: #fff;
		transition: transform 160ms var(--ease-out);
	}
	.shutter:active span {
		transform: scale(0.9);
	}
	.shutter:disabled {
		opacity: 0.4;
	}
	[data-mode='capturing'] .stage {
		animation: flash 300ms var(--ease-out);
	}
	@keyframes flash {
		from {
			filter: brightness(1.8);
		}
	}
	.sheet {
		position: absolute;
		left: 0.75rem;
		right: 0.75rem;
		bottom: calc(0.75rem + var(--safe-bottom));
		max-width: 30rem;
		margin: 0 auto;
		padding: 1.5rem;
		border-radius: 20px;
		background: var(--ground);
		color: var(--ink);
		display: grid;
		gap: 0.75rem;
	}
	.sheet-actions {
		display: grid;
		gap: 0.5rem;
		margin-top: 0.5rem;
	}
</style>
