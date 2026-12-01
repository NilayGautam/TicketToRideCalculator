import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('$app/env', () => ({ browser: true }));

const saved = {
	mapId: 'europe',
	players: ['red', 'blue'],
	// A route renamed or removed by a later map data update, next to one that still exists.
	claims: { 'edinburgh-london-1': 'red', 'atlantis-london-1': 'blue' },
	confidence: { 'edinburgh-london-1': 0.3, 'atlantis-london-1': 0.2 },
	tickets: { red: ['amsterdam-pamplona', 'atlantis-london'] },
	stations: { blue: ['amsterdam', 'atlantis'] },
	references: {},
	source: 'camera'
};

beforeEach(() => {
	vi.resetModules();
	const store = new Map<string, string>([['ttr-calculator:game:v1', JSON.stringify(saved)]]);
	vi.stubGlobal('localStorage', {
		getItem: (k: string) => store.get(k) ?? null,
		setItem: (k: string, v: string) => store.set(k, v)
	});
});

describe('restoring a saved game', () => {
	it('drops ids the current map no longer defines instead of failing to score', async () => {
		const { game } = await import('./game.svelte');
		expect(game.state.claims).toEqual({ 'edinburgh-london-1': 'red' });
		expect(game.state.confidence).toEqual({ 'edinburgh-london-1': 0.3 });
		expect(game.state.tickets).toEqual({ red: ['amsterdam-pamplona'] });
		expect(game.state.stations).toEqual({ blue: ['amsterdam'] });
		// Edinburgh-London is 4 trains, worth 7 points by the published route table.
		expect(game.score.players.find((p) => p.color === 'red')?.routePoints).toBe(7);
	});
});
