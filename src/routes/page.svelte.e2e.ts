import { expect, test } from '@playwright/test';

test('home page lists the supported maps', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ticket to Ride Calculator');
	await expect(page.getByRole('listitem').filter({ hasText: 'Europe' })).toContainText(
		'101 routes'
	);
	await expect(page.getByText('Unofficial fan-made tool')).toBeVisible();
});
