import { writeFileSync } from 'node:fs';
import type { Image } from '../src/lib/vision/image';

/** Write frames as a raw Y4M video, the format Chromium's fake camera plays back. */
export function writeY4m(path: string, frames: Image[], fps = 10) {
	const { width, height } = frames[0];
	const chunks: Buffer[] = [
		Buffer.from(`YUV4MPEG2 W${width} H${height} F${fps}:1 Ip A1:1 C420jpeg\n`)
	];
	for (const img of frames) {
		const y = Buffer.alloc(width * height);
		const u = Buffer.alloc((width / 2) * (height / 2));
		const v = Buffer.alloc((width / 2) * (height / 2));
		for (let j = 0; j < height; j++) {
			for (let i = 0; i < width; i++) {
				const k = (j * width + i) * 4;
				const [r, g, b] = [img.data[k], img.data[k + 1], img.data[k + 2]];
				y[j * width + i] = 0.299 * r + 0.587 * g + 0.114 * b;
				if (j % 2 === 0 && i % 2 === 0) {
					const c = (j / 2) * (width / 2) + i / 2;
					u[c] = Math.max(0, Math.min(255, 128 - 0.168736 * r - 0.331264 * g + 0.5 * b));
					v[c] = Math.max(0, Math.min(255, 128 + 0.5 * r - 0.418688 * g - 0.081312 * b));
				}
			}
		}
		chunks.push(Buffer.from('FRAME\n'), y, u, v);
	}
	writeFileSync(path, Buffer.concat(chunks));
}
