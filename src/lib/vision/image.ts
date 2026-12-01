import type { Rgb } from './color';

/** Structurally compatible with the DOM ImageData, so tests can build images without a canvas. */
export type Image = { width: number; height: number; data: Uint8ClampedArray };

export function createImage(width: number, height: number): Image {
	return { width, height, data: new Uint8ClampedArray(width * height * 4) };
}

/** Bilinear sample at a sub-pixel position, clamped to the image edges. */
export function sampleRgb(img: Image, x: number, y: number): Rgb {
	const cx = Math.min(Math.max(x, 0), img.width - 1.001);
	const cy = Math.min(Math.max(y, 0), img.height - 1.001);
	const x0 = Math.floor(cx);
	const y0 = Math.floor(cy);
	const fx = cx - x0;
	const fy = cy - y0;
	const out: Rgb = [0, 0, 0];
	for (let c = 0; c < 3; c++) {
		const p = (yy: number, xx: number) => img.data[(yy * img.width + xx) * 4 + c];
		out[c] =
			p(y0, x0) * (1 - fx) * (1 - fy) +
			p(y0, x0 + 1) * fx * (1 - fy) +
			p(y0 + 1, x0) * (1 - fx) * fy +
			p(y0 + 1, x0 + 1) * fx * fy;
	}
	return out;
}

export function luminanceAt(img: Image, x: number, y: number): number {
	const [r, g, b] = sampleRgb(img, x, y);
	return 0.299 * r + 0.587 * g + 0.114 * b;
}

/** Grayscale copy, downsampled by an integer factor for fast whole-frame measures. */
export function grayscale(
	img: Image,
	step = 1
): { width: number; height: number; data: Float32Array } {
	const width = Math.floor(img.width / step);
	const height = Math.floor(img.height / step);
	const data = new Float32Array(width * height);
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const i = (y * step * img.width + x * step) * 4;
			data[y * width + x] = 0.299 * img.data[i] + 0.587 * img.data[i + 1] + 0.114 * img.data[i + 2];
		}
	}
	return { width, height, data };
}

/** Variance of the Laplacian: a standard focus measure. Blurry frames score low. */
export function sharpness(img: Image, step = 2): number {
	const g = grayscale(img, step);
	let sum = 0;
	let sumSq = 0;
	let n = 0;
	for (let y = 1; y < g.height - 1; y++) {
		for (let x = 1; x < g.width - 1; x++) {
			const i = y * g.width + x;
			const lap =
				g.data[i - 1] + g.data[i + 1] + g.data[i - g.width] + g.data[i + g.width] - 4 * g.data[i];
			sum += lap;
			sumSq += lap * lap;
			n++;
		}
	}
	if (n === 0) return 0;
	const mean = sum / n;
	return sumSq / n - mean * mean;
}
