import { expect, test } from '@playwright/test';

test('home lists best sellers first and more maps behind a toggle', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ticket to Ride Calculator');
	await expect(page.getByRole('link', { name: /Europe/ })).toBeVisible();
	await expect(page.getByText('USA')).toBeVisible();
	await expect(page.getByText('Nordic Countries')).toBeHidden();
	await page.getByText('More maps').click();
	await expect(page.getByText('Nordic Countries')).toBeVisible();
});

test('score a game by tapping routes, then check tickets for one player', async ({ page }) => {
	await page.goto('/');
	await page.getByRole('link', { name: /Europe/ }).click();
	await expect(page.getByRole('heading', { name: 'Who played?' })).toBeVisible();

	// Default players are red, blue, green, yellow. Drop yellow to play with three.
	await page.getByText('Yellow', { exact: true }).click();
	await page.getByRole('button', { name: 'Score by tapping routes' }).click();
	await expect(page.getByRole('heading', { name: 'Tap the claimed routes' })).toBeVisible();

	const claim = async (route: RegExp, owner: string) => {
		await page.getByRole('button', { name: route }).first().dispatchEvent('click');
		await page.getByRole('radio', { name: owner }).click();
	};
	await claim(/^Edinburgh to London/, 'Blue');
	await claim(/^London to Dieppe/, 'Blue');
	await claim(/^Dieppe to Paris/, 'Blue');
	await claim(/^Stockholm to Petrograd/, 'Red');

	await page.getByRole('link', { name: 'See scores' }).click();
	await expect(page.getByRole('heading', { name: 'Final scores' })).toBeVisible();

	const rows = page.locator('.standings > li');
	// Red: 21 route + 10 express + 12 stations = 43. Blue: 7 + 2 + 1 + 12 = 22. Green: 12.
	await expect(rows.nth(0)).toContainText('Red');
	await expect(rows.nth(0).locator('.total')).toHaveText('43');
	await expect(rows.nth(1).locator('.total')).toHaveText('22');
	await expect(rows.nth(2).locator('.total')).toHaveText('12');

	// Blue enters a ticket with a typo and picks the suggestion.
	await rows.nth(1).getByRole('button', { name: /Blue/ }).click();
	const input = page.getByLabel('Add a ticket for Blue');
	await input.fill('edinburg pari');
	await page.getByRole('button', { name: /Edinburgh – Paris/ }).click();
	await expect(page.getByText('Edinburgh – Paris')).toBeVisible();
	await expect(rows.nth(1).locator('.total')).toHaveText('29');

	// A failed ticket subtracts.
	await input.fill('london berlin');
	await input.press('Enter');
	await expect(rows.nth(1).locator('.total')).toHaveText('22');

	// The game survives a reload.
	await page.reload();
	await expect(page.locator('.standings > li').nth(1).locator('.total')).toHaveText('22');
});

test('a warning appears when a player has more trains than they own', async ({ page }) => {
	await page.goto('/play/europe/');
	await page.evaluate(() => {
		const claims: Record<string, string> = {};
		for (const id of [
			'stockholm-petrograd',
			'budapest-kyiv',
			'smyrna-palermo',
			'paris-marseille',
			'barcelona-marseille',
			'marseille-roma',
			'berlin-danzig',
			'kharkov-moskva',
			'kharkov-kyiv',
			'riga-petrograd'
		])
			claims[id] = 'red';
		localStorage.setItem(
			'ttr-calculator:game:v1',
			JSON.stringify({
				mapId: 'europe',
				players: ['red', 'blue'],
				claims,
				confidence: {},
				tickets: {},
				stations: {},
				references: {},
				source: 'manual'
			})
		);
	});
	await page.goto('/play/europe/results/');
	await expect(page.getByRole('alert')).toContainText('only owns 45');
});

test('map setup tool takes a photo and four corners', async ({ page }) => {
	// Tall enough that the whole photo is on screen for the mouse taps.
	await page.setViewportSize({ width: 390, height: 1400 });
	await page.goto('/author/');
	await page.waitForLoadState('networkidle');
	await page.locator('input[type=file]').setInputFiles('static/icon-512.png');
	const photo = page.getByRole('application');
	await expect(photo).toBeVisible();
	const box = (await photo.boundingBox())!;
	for (const [fx, fy] of [
		[0.1, 0.2],
		[0.9, 0.2],
		[0.9, 0.8],
		[0.1, 0.8]
	]) {
		await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
	}
	await expect(page.getByRole('status')).toContainText('Tap the center of Amsterdam');
	await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.3);
	await expect(page.getByRole('status')).toContainText('Tap the center of Angora');
	await expect(page.getByRole('tab', { name: /Cities/ })).toContainText('1/47');
});
