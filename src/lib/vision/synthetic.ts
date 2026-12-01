/**
 * A synthetic board renderer for tests: draws a map's route spaces, cities and placed trains
 * through a perspective transform, the same way a phone camera would see a real board.
 * It knows nothing about the classifier, so tests exercise the real detection path.
 */
import { routeSlots, cityPoint } from '../maps/layout';
import type { MapDefinition } from '../maps/schema';
import { PLAYER_INFO, type PlayerColor } from '../players';
import { PRINTED_ROUTE_RGB } from './classify';
import type { Rgb } from './color';
import {
	boardQuad,
	homographyFromQuads,
	invertHomography,
	applyHomography,
	type Quad
} from './geometry';
import { createImage, type Image } from './image';

export type SyntheticBoardOptions = {
	width: number;
	height: number;
	/** Where the board's corners land in the image. */
	quad: Quad;
	claims: Partial<Record<string, PlayerColor>>;
	/** Multiplies every color, to simulate a warm or dim room. */
	tint?: Rgb;
	/** Deterministic pixel noise amplitude. */
	noise?: number;
	table?: Rgb;
	paper?: Rgb;
};

type Shape = { x: number; y: number; cos: number; sin: number; hl: number; hw: number; rgb: Rgb };

export function renderSyntheticBoard(map: MapDefinition, o: SyntheticBoardOptions): Image {
	const img = createImage(o.width, o.height);
	const imageToBoard = invertHomography(homographyFromQuads(boardQuad(map.board.aspect), o.quad));
	const tint = o.tint ?? [1, 1, 1];
	const table = o.table ?? [92, 64, 44];
	const paper = o.paper ?? [222, 212, 182];
	const noise = o.noise ?? 6;

	// Spaces and trains as oriented rectangles, bucketed on a grid for fast lookup.
	const shapes: Shape[] = [];
	for (const route of map.routes) {
		const owner = o.claims[route.id];
		for (const s of routeSlots(map, route)) {
			const rgb = owner ? PLAYER_INFO[owner].trainRgb : PRINTED_ROUTE_RGB[route.color];
			shapes.push({
				x: s.x,
				y: s.y,
				cos: Math.cos(s.angle),
				sin: Math.sin(s.angle),
				hl: s.length / 2,
				hw: s.width / 2 + (owner ? 0.0015 : 0),
				rgb
			});
		}
	}
	const cities = map.cities.map((c) => cityPoint(map, c.id));
	const cell = 0.04;
	const grid = new Map<string, Shape[]>();
	for (const s of shapes) {
		const r = s.hl + s.hw;
		for (let gx = Math.floor((s.x - r) / cell); gx <= Math.floor((s.x + r) / cell); gx++) {
			for (let gy = Math.floor((s.y - r) / cell); gy <= Math.floor((s.y + r) / cell); gy++) {
				const key = `${gx},${gy}`;
				grid.set(key, [...(grid.get(key) ?? []), s]);
			}
		}
	}

	let seed = 12345;
	const rand = () => {
		seed = (seed * 1103515245 + 12345) & 0x7fffffff;
		return seed / 0x7fffffff - 0.5;
	};

	for (let y = 0; y < o.height; y++) {
		for (let x = 0; x < o.width; x++) {
			const b = applyHomography(imageToBoard, { x: x + 0.5, y: y + 0.5 });
			let rgb: Rgb = table;
			if (b.x >= 0 && b.x <= map.board.aspect && b.y >= 0 && b.y <= 1) {
				rgb = paper;
				for (const s of grid.get(`${Math.floor(b.x / cell)},${Math.floor(b.y / cell)}`) ?? []) {
					const dx = b.x - s.x;
					const dy = b.y - s.y;
					const u = dx * s.cos + dy * s.sin;
					const v = -dx * s.sin + dy * s.cos;
					if (Math.abs(u) <= s.hl && Math.abs(v) <= s.hw) {
						rgb = s.rgb;
						break;
					}
				}
				for (const c of cities) {
					if (Math.hypot(b.x - c.x, b.y - c.y) < 0.008) rgb = [200, 60, 50];
				}
			}
			const i = (y * o.width + x) * 4;
			const n = noise * rand();
			img.data[i] = rgb[0] * tint[0] + n;
			img.data[i + 1] = rgb[1] * tint[1] + n;
			img.data[i + 2] = rgb[2] * tint[2] + n;
			img.data[i + 3] = 255;
		}
	}
	return img;
}

/** A plausible handheld view: the board slightly rotated and in perspective inside the frame. */
export function handheldQuad(width: number, height: number, aspect: number): Quad {
	const w = width * 0.8;
	const h = w / aspect;
	const cx = width / 2;
	const cy = height / 2;
	return [
		{ x: cx - w / 2 + w * 0.03, y: cy - h / 2 + h * 0.02 },
		{ x: cx + w / 2 - w * 0.02, y: cy - h / 2 - h * 0.01 },
		{ x: cx + w / 2 + w * 0.01, y: cy + h / 2 + h * 0.02 },
		{ x: cx - w / 2 - w * 0.01, y: cy + h / 2 - h * 0.01 }
	];
}
