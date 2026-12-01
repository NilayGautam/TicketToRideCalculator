import { expect, test, chromium } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getMap } from '../src/lib/maps';
import type { PlayerColor } from '../src/lib/players';
import { handheldQuad, renderSyntheticBoard } from '../src/lib/vision/synthetic';
import { writeY4m } from './y4m';

const claims: Record<string, PlayerColor> = {
	'edinburgh-london-1': 'blue',
	'london-dieppe-2': 'blue',
	'paris-pamplona-1': 'red',
	'stockholm-petrograd': 'green',
	'berlin-warszawa-1': 'yellow',
	'budapest-kyiv': 'red',
	'kharkov-moskva': 'green'
};

test('the camera finds the board, captures automatically, and scores it', async ({ baseURL }) => {
	test.setTimeout(60_000);
	const europe = getMap('europe')!;
	const W = 960;
	const H = 640;
	const frame = renderSyntheticBoard(europe, {
		width: W,
		height: H,
		quad: handheldQuad(W, H, europe.board.aspect),
		claims,
		tint: [0.95, 0.88, 0.75],
		noise: 8
	});
	const video = join(mkdtempSync(join(tmpdir(), 'ttr-')), 'board.y4m');
	writeY4m(
		video,
		Array.from({ length: 20 }, () => frame)
	);

	const browser = await chromium.launch({
		args: [
			'--use-fake-ui-for-media-stream',
			'--use-fake-device-for-media-stream',
			`--use-file-for-fake-video-capture=${video}`
		]
	});
	const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
	await page.goto(`${baseURL}/play/europe/`);
	// Wait for hydration so the click reaches the app, not the prerendered HTML.
	await page.waitForLoadState('networkidle');
	await page.getByRole('button', { name: 'Scan the board' }).click();

	await expect(page.getByRole('heading', { name: 'Check the routes' })).toBeVisible({
		timeout: 30_000
	});
	await page.getByRole('link', { name: 'See scores' }).click();

	const total = (name: string) =>
		page.locator('.standings > li').filter({ hasText: name }).locator('.total');
	// Red 7+15, green 21+7, blue 7+2, yellow 7, each +12 unused stations; green has the longest path.
	await expect(total('Green')).toHaveText(String(21 + 7 + 10 + 12));
	await expect(total('Red')).toHaveText(String(7 + 15 + 12));
	await expect(total('Blue')).toHaveText(String(7 + 2 + 12));
	await expect(total('Yellow')).toHaveText(String(7 + 12));
	await browser.close();
});
