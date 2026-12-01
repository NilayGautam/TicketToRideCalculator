import { intersectLines, isConvexQuad, type Point, type Quad } from './geometry';
import { luminanceAt, type Image } from './image';

export type BoardDetection = {
	quad: Quad;
	/** 0..1: how many edge samples found a clear board edge. */
	quality: number;
};

const SAMPLES_PER_EDGE = 16;

/** Fit a line through points with least squares on the principal axis, trimming outliers once. */
function fitLine(points: Point[]): { a: Point; b: Point; residual: number } | null {
	const fit = (pts: Point[]) => {
		const n = pts.length;
		const mx = pts.reduce((s, p) => s + p.x, 0) / n;
		const my = pts.reduce((s, p) => s + p.y, 0) / n;
		let sxx = 0;
		let sxy = 0;
		let syy = 0;
		for (const p of pts) {
			sxx += (p.x - mx) ** 2;
			sxy += (p.x - mx) * (p.y - my);
			syy += (p.y - my) ** 2;
		}
		const angle = 0.5 * Math.atan2(2 * sxy, sxx - syy);
		const dir = { x: Math.cos(angle), y: Math.sin(angle) };
		const dist = (p: Point) => Math.abs((p.x - mx) * dir.y - (p.y - my) * dir.x);
		return { mx, my, dir, dist };
	};
	if (points.length < 4) return null;
	let f = fit(points);
	const sorted = points.map((p) => f.dist(p)).sort((a, b) => a - b);
	const cutoff = Math.max(2, sorted[Math.floor(sorted.length * 0.6)] * 3);
	const inliers = points.filter((p) => f.dist(p) <= cutoff);
	if (inliers.length < 4) return null;
	f = fit(inliers);
	const residual = inliers.reduce((s, p) => s + f.dist(p), 0) / inliers.length;
	return {
		a: { x: f.mx, y: f.my },
		b: { x: f.mx + f.dir.x, y: f.my + f.dir.y },
		residual
	};
}

/**
 * Find the board's outline near a guide quad the user lined the board up with.
 * Along each guide edge, scan perpendicular profiles for the strongest brightness step,
 * fit a line through those edge points, and intersect neighboring lines for the corners.
 */
export function detectBoard(img: Image, guide: Quad, searchFraction = 0.12): BoardDetection | null {
	const size = Math.min(img.width, img.height);
	const band = size * searchFraction;
	const lines: { a: Point; b: Point }[] = [];
	let found = 0;
	let total = 0;
	const center = {
		x: guide.reduce((s, p) => s + p.x, 0) / 4,
		y: guide.reduce((s, p) => s + p.y, 0) / 4
	};

	for (let e = 0; e < 4; e++) {
		const p0 = guide[e];
		const p1 = guide[(e + 1) % 4];
		const len = Math.hypot(p1.x - p0.x, p1.y - p0.y);
		const tx = (p1.x - p0.x) / len;
		const ty = (p1.y - p0.y) / len;
		// Normal pointing away from the quad center (outward).
		let nx = -ty;
		let ny = tx;
		const mid = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
		if ((mid.x - center.x) * nx + (mid.y - center.y) * ny < 0) {
			nx = -nx;
			ny = -ny;
		}

		const edgePoints: Point[] = [];
		const strengths: number[] = [];
		for (let s = 1; s <= SAMPLES_PER_EDGE; s++) {
			const t = (s / (SAMPLES_PER_EDGE + 1)) * len;
			const bx = p0.x + tx * t;
			const by = p0.y + ty * t;
			let best = 0;
			let bestOffset = 0;
			const step = Math.max(1, band / 40);
			for (let o = -band; o <= band; o += step) {
				const inside = luminanceAt(img, bx + nx * (o - 2), by + ny * (o - 2));
				const outside = luminanceAt(img, bx + nx * (o + 2), by + ny * (o + 2));
				const diff = Math.abs(inside - outside);
				if (diff > best) {
					best = diff;
					bestOffset = o;
				}
			}
			total++;
			strengths.push(best);
			if (best > 18) {
				found++;
				edgePoints.push({ x: bx + nx * bestOffset, y: by + ny * bestOffset });
			}
		}
		const line = fitLine(edgePoints);
		if (!line || line.residual > band * 0.25) return null;
		lines.push(line);
	}

	const corners: Point[] = [];
	for (let i = 0; i < 4; i++) {
		const prev = lines[(i + 3) % 4];
		const cur = lines[i];
		const p = intersectLines(prev.a, prev.b, cur.a, cur.b);
		if (!p) return null;
		corners.push(p);
	}
	const quad = corners as Quad;
	if (!isConvexQuad(quad)) return null;
	const drift = Math.max(...quad.map((p, i) => Math.hypot(p.x - guide[i].x, p.y - guide[i].y)));
	if (drift > band * 1.6) return null;
	return { quad, quality: found / total };
}

/** The guide outline drawn on screen: the largest board-shaped box that fits with a margin. */
export function guideQuad(width: number, height: number, aspect: number, margin = 0.06): Quad {
	const maxW = width * (1 - 2 * margin);
	const maxH = height * (1 - 2 * margin);
	const w = Math.min(maxW, maxH * aspect);
	const h = w / aspect;
	const x0 = (width - w) / 2;
	const y0 = (height - h) / 2;
	return [
		{ x: x0, y: y0 },
		{ x: x0 + w, y: y0 },
		{ x: x0 + w, y: y0 + h },
		{ x: x0, y: y0 + h }
	];
}
