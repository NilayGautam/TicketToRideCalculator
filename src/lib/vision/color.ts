export type Rgb = [number, number, number];
export type Lab = [number, number, number];

function linear(c: number): number {
	const s = c / 255;
	return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

/** sRGB (0-255) to CIELAB under D65, which separates lightness from hue for robust matching. */
export function rgbToLab([r, g, b]: Rgb): Lab {
	const lr = linear(r);
	const lg = linear(g);
	const lb = linear(b);
	const x = (lr * 0.4124 + lg * 0.3576 + lb * 0.1805) / 0.95047;
	const y = lr * 0.2126 + lg * 0.7152 + lb * 0.0722;
	const z = (lr * 0.0193 + lg * 0.1192 + lb * 0.9505) / 1.08883;
	const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t) / 116 + 16 / 116);
	const fx = f(x);
	const fy = f(y);
	const fz = f(z);
	return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/**
 * Distance between two Lab colors. Lightness is down-weighted because shadows and glare
 * change it far more than they change hue.
 */
export function labDistance(a: Lab, b: Lab, lightnessWeight = 0.5): number {
	return Math.hypot((a[0] - b[0]) * lightnessWeight, a[1] - b[1], a[2] - b[2]);
}

/** Per-channel median, robust against a few glare or edge pixels in a sample patch. */
export function medianRgb(samples: Rgb[]): Rgb {
	const med = (values: number[]) => {
		const s = [...values].sort((a, b) => a - b);
		const mid = s.length >> 1;
		return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
	};
	return [
		med(samples.map((s) => s[0])),
		med(samples.map((s) => s[1])),
		med(samples.map((s) => s[2]))
	];
}

/**
 * Gray-world style white balance gains from samples of a known neutral surface: scale each
 * channel so the neutral reference comes out gray.
 */
export function whiteBalanceGains(neutralSamples: Rgb[]): Rgb {
	if (neutralSamples.length === 0) return [1, 1, 1];
	const m = medianRgb(neutralSamples);
	const gray = (m[0] + m[1] + m[2]) / 3;
	return m.map((c) => (c > 1 ? gray / c : 1)) as Rgb;
}

export function applyGains(c: Rgb, gains: Rgb): Rgb {
	return [
		Math.min(255, c[0] * gains[0]),
		Math.min(255, c[1] * gains[1]),
		Math.min(255, c[2] * gains[2])
	];
}
