export type Point = { x: number; y: number };
/** Four corners in order: top-left, top-right, bottom-right, bottom-left. */
export type Quad = [Point, Point, Point, Point];
/** Row-major 3x3 projective transform. */
export type Homography = number[];

/** Solve a dense linear system with Gaussian elimination and partial pivoting. */
function solve(a: number[][], b: number[]): number[] {
	const n = b.length;
	const m = a.map((row, i) => [...row, b[i]]);
	for (let col = 0; col < n; col++) {
		let pivot = col;
		for (let r = col + 1; r < n; r++) if (Math.abs(m[r][col]) > Math.abs(m[pivot][col])) pivot = r;
		if (Math.abs(m[pivot][col]) < 1e-12) throw new Error('Degenerate point configuration');
		[m[col], m[pivot]] = [m[pivot], m[col]];
		for (let r = 0; r < n; r++) {
			if (r === col) continue;
			const f = m[r][col] / m[col][col];
			for (let c = col; c <= n; c++) m[r][c] -= f * m[col][c];
		}
	}
	return m.map((row, i) => row[n] / row[i]);
}

/** The homography mapping each `from` corner onto the matching `to` corner. */
export function homographyFromQuads(from: Quad, to: Quad): Homography {
	const a: number[][] = [];
	const b: number[] = [];
	for (let i = 0; i < 4; i++) {
		const { x, y } = from[i];
		const { x: u, y: v } = to[i];
		a.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
		b.push(u);
		a.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
		b.push(v);
	}
	return [...solve(a, b), 1];
}

export function applyHomography(h: Homography, p: Point): Point {
	const w = h[6] * p.x + h[7] * p.y + h[8];
	return { x: (h[0] * p.x + h[1] * p.y + h[2]) / w, y: (h[3] * p.x + h[4] * p.y + h[5]) / w };
}

export function invertHomography(h: Homography): Homography {
	const [a, b, c, d, e, f, g, i, j] = h;
	const det = a * (e * j - f * i) - b * (d * j - f * g) + c * (d * i - e * g);
	if (Math.abs(det) < 1e-12) throw new Error('Homography is not invertible');
	return [
		(e * j - f * i) / det,
		(c * i - b * j) / det,
		(b * f - c * e) / det,
		(f * g - d * j) / det,
		(a * j - c * g) / det,
		(c * d - a * f) / det,
		(d * i - e * g) / det,
		(b * g - a * i) / det,
		(a * e - b * d) / det
	];
}

/** The board's own corners in board units: width = aspect, height = 1. */
export function boardQuad(aspect: number): Quad {
	return [
		{ x: 0, y: 0 },
		{ x: aspect, y: 0 },
		{ x: aspect, y: 1 },
		{ x: 0, y: 1 }
	];
}

/** Intersection of the infinite lines a1-a2 and b1-b2, or null when parallel. */
export function intersectLines(a1: Point, a2: Point, b1: Point, b2: Point): Point | null {
	const d = (a1.x - a2.x) * (b1.y - b2.y) - (a1.y - a2.y) * (b1.x - b2.x);
	if (Math.abs(d) < 1e-9) return null;
	const t = ((a1.x - b1.x) * (b1.y - b2.y) - (a1.y - b1.y) * (b1.x - b2.x)) / d;
	return { x: a1.x + t * (a2.x - a1.x), y: a1.y + t * (a2.y - a1.y) };
}

export function distance(a: Point, b: Point): number {
	return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Largest corner displacement between two quads, in pixels. */
export function quadShift(a: Quad, b: Quad): number {
	return Math.max(...a.map((p, i) => distance(p, b[i])));
}

/** Whether the quad is convex and wound consistently, so it can be a real board outline. */
export function isConvexQuad(q: Quad): boolean {
	let sign = 0;
	for (let i = 0; i < 4; i++) {
		const a = q[i];
		const b = q[(i + 1) % 4];
		const c = q[(i + 2) % 4];
		const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
		if (Math.abs(cross) < 1e-9) return false;
		const s = Math.sign(cross);
		if (sign === 0) sign = s;
		else if (s !== sign) return false;
	}
	return true;
}
