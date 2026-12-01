import { describe, expect, it } from 'vitest';
import { getMap } from '../maps';
import type { PlayerColor } from '../players';
import { detectBoard, guideQuad } from './board';
import { classifyRoutes } from './classify';
import { labDistance, rgbToLab } from './color';
import {
	applyHomography,
	boardQuad,
	homographyFromQuads,
	invertHomography,
	isConvexQuad,
	quadShift,
	type Quad
} from './geometry';
import { sharpness } from './image';
import { combineDetections, Scanner } from './scanner';
import { handheldQuad, renderSyntheticBoard } from './synthetic';

const europe = getMap('europe')!;
const W = 960;
const H = 640;

/** A spread of claims across colors, lengths, doubles, tunnels and ferries. */
const claims: Record<string, PlayerColor> = {
	'edinburgh-london-1': 'blue',
	'london-dieppe-2': 'blue',
	'paris-pamplona-1': 'red',
	'pamplona-madrid-2': 'red',
	'stockholm-petrograd': 'green',
	'berlin-warszawa-1': 'yellow',
	'budapest-kyiv': 'black',
	'roma-palermo': 'yellow',
	'kharkov-moskva': 'green',
	'wien-budapest-2': 'red',
	'smyrna-palermo': 'blue',
	'essen-berlin': 'black'
};
const players: PlayerColor[] = ['red', 'blue', 'green', 'yellow', 'black'];

const accuracy = (detected: { routeId: string; color: PlayerColor | null }[]) => {
	const wrong = detected.filter((d) => (claims[d.routeId] ?? null) !== d.color);
	return { share: 1 - wrong.length / detected.length, wrong };
};

describe('geometry', () => {
	it('maps quad corners exactly and inverts', () => {
		const to = handheldQuad(W, H, 1.5);
		const h = homographyFromQuads(boardQuad(1.5), to);
		boardQuad(1.5).forEach((p, i) => {
			const q = applyHomography(h, p);
			expect(q.x).toBeCloseTo(to[i].x, 6);
			expect(q.y).toBeCloseTo(to[i].y, 6);
		});
		const back = applyHomography(invertHomography(h), to[2]);
		expect(back.x).toBeCloseTo(1.5, 6);
		expect(back.y).toBeCloseTo(1, 6);
	});

	it('recognizes convex and self-crossing quads', () => {
		const q = boardQuad(1.5);
		expect(isConvexQuad(q)).toBe(true);
		expect(isConvexQuad([q[0], q[2], q[1], q[3]])).toBe(false);
	});
});

describe('color', () => {
	it('puts similar colors close and different hues far apart in Lab', () => {
		const red = rgbToLab([180, 30, 30]);
		expect(labDistance(red, rgbToLab([170, 35, 30]))).toBeLessThan(6);
		expect(labDistance(red, rgbToLab([30, 80, 170]))).toBeGreaterThan(60);
	});
});

describe('board detection', () => {
	it('finds a slightly rotated board near the guide', () => {
		const truth = handheldQuad(W, H, europe.board.aspect);
		const img = renderSyntheticBoard(europe, { width: W, height: H, quad: truth, claims });
		const found = detectBoard(img, guideQuad(W, H, europe.board.aspect));
		expect(found).not.toBeNull();
		expect(quadShift(found!.quad, truth)).toBeLessThan(4);
	});

	it('returns null when there is no board', () => {
		const img = renderSyntheticBoard(europe, {
			width: 320,
			height: 240,
			quad: [
				{ x: -1000, y: -1000 },
				{ x: -999, y: -1000 },
				{ x: -999, y: -999 },
				{ x: -1000, y: -999 }
			] as Quad,
			claims: {}
		});
		expect(detectBoard(img, guideQuad(320, 240, europe.board.aspect))).toBeNull();
	});
});

describe('route classification', () => {
	it('classifies every route on a clean synthetic board', () => {
		const quad = handheldQuad(W, H, europe.board.aspect);
		const img = renderSyntheticBoard(europe, { width: W, height: H, quad, claims });
		const h = homographyFromQuads(boardQuad(europe.board.aspect), quad);
		const { share, wrong } = accuracy(classifyRoutes(img, europe, h, { players }));
		expect(wrong).toEqual([]);
		expect(share).toBe(1);
	});

	it('stays above 95% under warm dim light once white balance is applied by the scanner', () => {
		const quad = handheldQuad(W, H, europe.board.aspect);
		const img = renderSyntheticBoard(europe, {
			width: W,
			height: H,
			quad,
			claims,
			tint: [0.85, 0.72, 0.55],
			noise: 14
		});
		const scanner = new Scanner({ map: europe, players, window: 1 });
		const result = scanner.process(img);
		expect(result.quad).not.toBeNull();
		expect(accuracy(result.detections).share).toBeGreaterThanOrEqual(0.95);
	});

	it('restricting to the colors in play avoids impossible answers', () => {
		const quad = handheldQuad(W, H, europe.board.aspect);
		const img = renderSyntheticBoard(europe, { width: W, height: H, quad, claims });
		const h = homographyFromQuads(boardQuad(europe.board.aspect), quad);
		const detected = classifyRoutes(img, europe, h, { players: ['red', 'blue'] });
		expect(detected.every((d) => d.color === null || d.color === 'red' || d.color === 'blue')).toBe(
			true
		);
	});
});

describe('scanner', () => {
	it('waits for a steady view, then reports ready', () => {
		const quad = handheldQuad(W, H, europe.board.aspect);
		const img = renderSyntheticBoard(europe, { width: W, height: H, quad, claims });
		const scanner = new Scanner({ map: europe, players, window: 3 });
		expect(scanner.process(img).status).toBe('hold-steady');
		expect(scanner.process(img).status).toBe('hold-steady');
		const third = scanner.process(img);
		expect(third.status).toBe('ready');
		expect(accuracy(third.detections).share).toBe(1);
	});

	it('reports searching when no board is in view', () => {
		const img = renderSyntheticBoard(europe, {
			width: 320,
			height: 240,
			quad: [
				{ x: -1000, y: -1000 },
				{ x: -999, y: -1000 },
				{ x: -999, y: -999 },
				{ x: -1000, y: -999 }
			] as Quad,
			claims: {}
		});
		expect(new Scanner({ map: europe, players }).process(img).status).toBe('searching');
	});

	it('uses fixed corners from the tap-the-corners fallback', () => {
		const quad = handheldQuad(W, H, europe.board.aspect);
		const img = renderSyntheticBoard(europe, { width: W, height: H, quad, claims });
		const scanner = new Scanner({ map: europe, players, window: 1, fixedQuad: quad });
		expect(scanner.process(img).quad).toEqual(quad);
	});

	it('measures blur as lower sharpness', () => {
		const quad = handheldQuad(320, 220, europe.board.aspect);
		const crisp = renderSyntheticBoard(europe, { width: 320, height: 220, quad, claims, noise: 0 });
		const blurred = { ...crisp, data: new Uint8ClampedArray(crisp.data) };
		for (let pass = 0; pass < 3; pass++) {
			for (let i = 4; i < blurred.data.length - 4; i++) {
				blurred.data[i] = (blurred.data[i - 4] + blurred.data[i] + blurred.data[i + 4]) / 3;
			}
		}
		expect(sharpness(blurred)).toBeLessThan(sharpness(crisp));
	});
});

describe('combineDetections', () => {
	it('lets steady votes outweigh one noisy frame', () => {
		const frame = (color: PlayerColor | null, confidence: number) => [
			{ routeId: 'r', color, confidence }
		];
		const combined = combineDetections([frame('red', 0.8), frame('red', 0.7), frame('blue', 0.9)]);
		expect(combined[0].color).toBe('red');
		expect(combined[0].confidence).toBeGreaterThan(0.3);
	});
});
