import { routeSlots } from '../maps/layout';
import type { MapDefinition, MapRoute } from '../maps/schema';
import { PLAYER_INFO, type PlayerColor } from '../players';
import { applyGains, labDistance, medianRgb, rgbToLab, type Lab, type Rgb } from './color';
import { applyHomography, type Homography } from './geometry';
import { sampleRgb, type Image } from './image';

/** Approximate printed colors of empty route spaces, used to recognize "no train here". */
export const PRINTED_ROUTE_RGB: Record<MapRoute['color'], Rgb> = {
	red: [214, 96, 86],
	orange: [232, 152, 70],
	yellow: [238, 218, 120],
	green: [128, 178, 104],
	blue: [104, 150, 206],
	pink: [218, 146, 184],
	white: [236, 234, 226],
	black: [96, 96, 98],
	gray: [172, 170, 164]
};

export type ColorReferences = Partial<Record<PlayerColor, Rgb>>;

export type RouteDetection = {
	routeId: string;
	color: PlayerColor | null;
	/** 0..1, combining slot agreement and how clearly each slot matched. */
	confidence: number;
};

export type ClassifyOptions = {
	/** Player colors in this game; restricting the choice is the biggest accuracy win. */
	players: PlayerColor[];
	/** Calibrated train colors from the user's own pieces under the current light. */
	references?: ColorReferences;
	/** White balance gains estimated from the board. */
	gains?: Rgb;
};

/**
 * Sample a small grid of points across a slot's footprint in the image.
 * `boardToImage` maps board units (x 0..aspect, y 0..1) to image pixels.
 */
function sampleSlot(
	img: Image,
	boardToImage: Homography,
	slot: { x: number; y: number; angle: number; length: number; width: number },
	gains: Rgb
): Rgb {
	const samples: Rgb[] = [];
	const cos = Math.cos(slot.angle);
	const sin = Math.sin(slot.angle);
	for (const u of [-0.3, -0.1, 0.1, 0.3]) {
		for (const v of [-0.25, 0, 0.25]) {
			const bx = slot.x + cos * u * slot.length - sin * v * slot.width;
			const by = slot.y + sin * u * slot.length + cos * v * slot.width;
			const p = applyHomography(boardToImage, { x: bx, y: by });
			samples.push(applyGains(sampleRgb(img, p.x, p.y), gains));
		}
	}
	return medianRgb(samples);
}

/** Classify every route on the map from one frame. */
export function classifyRoutes(
	img: Image,
	map: MapDefinition,
	boardToImage: Homography,
	options: ClassifyOptions
): RouteDetection[] {
	const gains = options.gains ?? [1, 1, 1];
	const playerLabs = options.players.map((color) => ({
		color,
		lab: rgbToLab(options.references?.[color] ?? PLAYER_INFO[color].trainRgb)
	}));

	return map.routes.map((route) => {
		const emptyLab: Lab = rgbToLab(PRINTED_ROUTE_RGB[route.color]);
		const votes = new Map<PlayerColor | null, number>();
		let marginSum = 0;
		const slots = routeSlots(map, route);
		for (const slot of slots) {
			const lab = rgbToLab(sampleSlot(img, boardToImage, slot, gains));
			const candidates = [
				{ color: null as PlayerColor | null, d: labDistance(lab, emptyLab) },
				...playerLabs.map((p) => ({
					color: p.color,
					d: labDistance(lab, p.lab)
				}))
			].sort((a, b) => a.d - b.d);
			const best = candidates[0];
			const second = candidates[1];
			votes.set(best.color, (votes.get(best.color) ?? 0) + 1);
			// Margin is relative: 0 when tied, approaching 1 when the best is far closer.
			marginSum += second ? (second.d - best.d) / (second.d + 1e-6) : 1;
		}
		let color: PlayerColor | null = null;
		let count = 0;
		for (const [c, n] of votes) {
			if (n > count) {
				color = c;
				count = n;
			}
		}
		const agreement = count / slots.length;
		const margin = marginSum / slots.length;
		return { routeId: route.id, color, confidence: agreement * Math.min(1, margin * 2) };
	});
}

/** Average color of a small disc in the image, used for tap-to-calibrate. */
export function sampleDisc(img: Image, x: number, y: number, radius: number): Rgb {
	const samples: Rgb[] = [];
	for (let dy = -radius; dy <= radius; dy += Math.max(1, radius / 3)) {
		for (let dx = -radius; dx <= radius; dx += Math.max(1, radius / 3)) {
			if (dx * dx + dy * dy <= radius * radius) samples.push(sampleRgb(img, x + dx, y + dy));
		}
	}
	return medianRgb(samples);
}
