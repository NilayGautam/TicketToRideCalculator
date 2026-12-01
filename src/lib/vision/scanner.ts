import type { MapDefinition } from '../maps/schema';
import type { PlayerColor } from '../players';
import { detectBoard, guideQuad } from './board';
import {
	classifyRoutes,
	PRINTED_ROUTE_RGB,
	type ColorReferences,
	type RouteDetection
} from './classify';
import { medianRgb, whiteBalanceGains, type Rgb } from './color';
import {
	applyHomography,
	boardQuad,
	homographyFromQuads,
	quadShift,
	type Homography,
	type Quad
} from './geometry';
import { routeSlots } from '../maps/layout';
import { sampleRgb, sharpness, type Image } from './image';

export type ScanStatus =
	| 'searching' // no board outline found near the guide
	| 'hold-steady' // board found but moving
	| 'too-blurry'
	| 'low-confidence' // steady and sharp, but too many routes are uncertain
	| 'ready';

export type ScanFrameResult = {
	status: ScanStatus;
	quad: Quad | null;
	boardToImage: Homography | null;
	/** Detections combined over recent frames. */
	detections: RouteDetection[];
	/** Fraction of routes above the confidence threshold. */
	confidentShare: number;
	sharpness: number;
	/** White balance and exposure gains applied to this frame's samples. */
	gains: Rgb;
};

export type ScannerOptions = {
	map: MapDefinition;
	players: PlayerColor[];
	references?: ColorReferences;
	/** Frames of agreement required before auto-capture. */
	window?: number;
	minSharpness?: number;
	confidenceThreshold?: number;
	readyShare?: number;
	/** Use these corners instead of auto-detection (from the tap-the-corners fallback). */
	fixedQuad?: Quad;
};

/**
 * Stateful per-frame pipeline: find the board, classify routes, and decide when the view is
 * steady and confident enough to capture automatically.
 */
export class Scanner {
	private history: { quad: Quad; detections: RouteDetection[] }[] = [];
	private readonly window: number;

	constructor(private readonly options: ScannerOptions) {
		this.window = options.window ?? 4;
	}

	reset() {
		this.history = [];
	}

	setFixedQuad(quad: Quad | undefined) {
		this.options.fixedQuad = quad;
		this.reset();
	}

	process(img: Image): ScanFrameResult {
		const { map } = this.options;
		const sharp = sharpness(img);
		let quad: Quad | null = this.options.fixedQuad ?? null;
		if (!quad) {
			const guide = guideQuad(img.width, img.height, map.board.aspect);
			const previous = this.history.at(-1)?.quad;
			// Search near the last known outline first so tracking follows small movements.
			quad =
				(previous && detectBoard(img, previous, 0.06)?.quad) ||
				detectBoard(img, guide)?.quad ||
				null;
		}
		if (!quad) {
			this.history = [];
			return this.result('searching', null, null, [], sharp);
		}

		const boardToImage = homographyFromQuads(boardQuad(map.board.aspect), quad);
		const gains = estimateGains(img, map, boardToImage);
		const detections = classifyRoutes(img, map, boardToImage, {
			players: this.options.players,
			references: this.options.references,
			gains
		});

		const last = this.history.at(-1);
		const size = Math.min(img.width, img.height);
		if (last && quadShift(last.quad, quad) > size * 0.02) this.history = [];
		this.history.push({ quad, detections });
		if (this.history.length > this.window) this.history.shift();

		const combined = combineDetections(this.history.map((h) => h.detections));
		const threshold = this.options.confidenceThreshold ?? 0.5;
		const confidentShare =
			combined.filter((d) => d.confidence >= threshold).length / combined.length;

		let status: ScanStatus = 'ready';
		if (this.history.length < this.window) status = 'hold-steady';
		else if (sharp < (this.options.minSharpness ?? 12)) status = 'too-blurry';
		else if (confidentShare < (this.options.readyShare ?? 0.9)) status = 'low-confidence';

		return {
			status,
			quad,
			boardToImage,
			detections: combined,
			confidentShare,
			sharpness: sharp,
			gains
		};
	}

	private result(
		status: ScanStatus,
		quad: Quad | null,
		boardToImage: Homography | null,
		detections: RouteDetection[],
		sharp: number
	): ScanFrameResult {
		return {
			status,
			quad,
			boardToImage,
			detections,
			confidentShare: 0,
			sharpness: sharp,
			gains: [1, 1, 1]
		};
	}
}

/** Majority vote per route across frames, weighting each vote by its confidence. */
export function combineDetections(frames: RouteDetection[][]): RouteDetection[] {
	if (frames.length === 0) return [];
	return frames[0].map((_, i) => {
		const weights = new Map<PlayerColor | null, number>();
		let total = 0;
		for (const f of frames) {
			const d = f[i];
			const w = 0.05 + d.confidence;
			weights.set(d.color, (weights.get(d.color) ?? 0) + w);
			total += w;
		}
		let color: PlayerColor | null = null;
		let best = -1;
		for (const [c, w] of weights) {
			if (w > best) {
				best = w;
				color = c;
			}
		}
		const agreeing = frames.filter((f) => f[i].color === color);
		const meanConfidence = agreeing.reduce((s, f) => s + f[i].confidence, 0) / agreeing.length;
		return {
			routeId: frames[0][i].routeId,
			color,
			confidence: (best / total) * meanConfidence
		};
	});
}

/**
 * White balance from empty gray route spaces: they are printed neutral, so any color cast they
 * show comes from the room light.
 */
function estimateGains(img: Image, map: MapDefinition, boardToImage: Homography): Rgb {
	const samples: Rgb[] = [];
	for (const route of map.routes) {
		if (route.color !== 'gray') continue;
		for (const slot of routeSlots(map, route)) {
			const p = applyHomography(boardToImage, slot);
			samples.push(sampleRgb(img, p.x, p.y));
		}
	}
	// Only neutral-ish samples: occupied slots hold colored trains and would skew the balance.
	const printed = PRINTED_ROUTE_RGB.gray;
	const neutral = samples.filter((s) => {
		const max = Math.max(...s);
		const min = Math.min(...s);
		return max - min < 60 && max > 60;
	});
	if (neutral.length < 6) return [1, 1, 1];
	const observed = medianRgb(neutral);
	const gains = whiteBalanceGains(neutral);
	// Also correct overall exposure toward the printed gray, within limits.
	const brightness = (observed[0] + observed[1] + observed[2]) / 3;
	const target = (printed[0] + printed[1] + printed[2]) / 3;
	const exposure = Math.min(1.6, Math.max(0.6, target / Math.max(brightness, 1)));
	return gains.map((g) => g * exposure) as Rgb;
}
