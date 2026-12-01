import { describe, expect, it } from 'vitest';
import { getMap } from '../maps';
import { longestTrail, scoreGame, type Claims } from '.';

const europe = getMap('europe')!;
const route = (id: string) => {
	const r = europe.routes.find((x) => x.id === id);
	if (!r) throw new Error(`no route ${id}`);
	return r;
};

describe('route points', () => {
	it('uses the map points table per route length', () => {
		const claims: Claims = {
			'stockholm-petrograd': 'red', // 8 -> 21
			'budapest-kyiv': 'red', // 6 -> 15
			'paris-marseille': 'red', // 4 -> 7
			'paris-zurich': 'red', // 3 -> 4
			'essen-berlin': 'red', // 2 -> 2
			'amsterdam-bruxelles': 'red' // 1 -> 1
		};
		const result = scoreGame(europe, [{ color: 'red' }], claims);
		const red = result.players[0];
		expect(red.routePoints).toBe(21 + 15 + 7 + 4 + 2 + 1);
		expect(red.trainsUsed).toBe(8 + 6 + 4 + 3 + 2 + 1);
	});

	it('adds unused station points on maps with stations', () => {
		const result = scoreGame(europe, [{ color: 'blue', stations: ['paris'] }], {});
		expect(result.players[0].stationPoints).toBe(2 * 4);
		expect(result.players[0].total).toBe(8);
	});
});

describe('longest route', () => {
	it('finds the longest trail and allows revisiting cities', () => {
		// A loop paris-bruxelles-frankfurt-paris plus a tail frankfurt-munchen.
		const routes = [
			'bruxelles-paris-1',
			'bruxelles-frankfurt',
			'paris-frankfurt-1',
			'frankfurt-munchen'
		].map(route);
		const { length, path } = longestTrail(routes);
		expect(length).toBe(2 + 2 + 3 + 2);
		expect(path).toHaveLength(4);
	});

	it('gives the bonus to every tied player and not to others', () => {
		const result = scoreGame(europe, [{ color: 'red' }, { color: 'blue' }, { color: 'green' }], {
			'paris-marseille': 'red',
			'brest-pamplona': 'blue',
			'essen-berlin': 'green'
		});
		const bonus = Object.fromEntries(result.players.map((p) => [p.color, p.longestRouteBonus]));
		expect(bonus).toEqual({ red: 10, blue: 10, green: 0 });
	});

	it('gives no bonus when nobody has routes', () => {
		const result = scoreGame(europe, [{ color: 'red' }], {});
		expect(result.players[0].longestRouteBonus).toBe(0);
	});
});

describe('tickets', () => {
	const claims: Claims = {
		'edinburgh-london-1': 'yellow',
		'london-dieppe-1': 'yellow',
		'dieppe-paris': 'yellow'
	};

	it('scores completed and failed tickets', () => {
		const result = scoreGame(
			europe,
			[{ color: 'yellow', tickets: ['edinburgh-paris', 'london-berlin'] }],
			claims
		);
		const y = result.players[0];
		expect(y.tickets?.map((t) => [t.ticketId, t.completed])).toEqual([
			['edinburgh-paris', true],
			['london-berlin', false]
		]);
		expect(y.ticketPoints).toBe(7 - 7);
	});

	it('leaves tickets undefined for players who skipped entry', () => {
		const result = scoreGame(europe, [{ color: 'yellow' }], claims);
		expect(result.players[0].tickets).toBeUndefined();
		expect(result.players[0].ticketPoints).toBe(0);
	});

	it('uses a station to borrow one opposing route', () => {
		const result = scoreGame(
			europe,
			[{ color: 'yellow', tickets: ['edinburgh-paris'], stations: ['paris'] }, { color: 'red' }],
			{ 'edinburgh-london-1': 'yellow', 'london-dieppe-1': 'yellow', 'dieppe-paris': 'red' }
		);
		const y = result.players[0];
		expect(y.tickets?.[0].completed).toBe(true);
		expect(y.borrowedRouteIds).toEqual(['dieppe-paris']);
		expect(y.stationPoints).toBe(8);
	});
});

describe('ranking and warnings', () => {
	it('ranks by total, keeping player order on ties', () => {
		const result = scoreGame(europe, [{ color: 'red' }, { color: 'blue' }, { color: 'green' }], {
			'essen-berlin': 'blue',
			'frankfurt-essen': 'green'
		});
		expect(result.ranking).toEqual(['blue', 'green', 'red']);
	});

	it('warns when one player holds both halves of a double route', () => {
		const result = scoreGame(
			europe,
			[{ color: 'red' }, { color: 'blue' }, { color: 'green' }, { color: 'yellow' }],
			{
				'bruxelles-paris-1': 'red',
				'bruxelles-paris-2': 'red'
			}
		);
		expect(result.warnings).toContainEqual({
			kind: 'both-double-routes',
			color: 'red',
			routeIds: ['bruxelles-paris-1', 'bruxelles-paris-2']
		});
	});

	it('warns when doubles are used below the minimum player count', () => {
		const result = scoreGame(europe, [{ color: 'red' }, { color: 'blue' }], {
			'bruxelles-paris-1': 'red',
			'bruxelles-paris-2': 'blue'
		});
		expect(result.warnings.map((w) => w.kind)).toContain('double-route-player-count');
	});

	it('warns when a player uses more trains than they own', () => {
		const claims: Claims = {};
		for (const r of europe.routes.filter((r) => !r.doubleOf || r.id.endsWith('-1')).slice(0, 30)) {
			claims[r.id] = 'black';
		}
		const result = scoreGame(europe, [{ color: 'black' }], claims);
		expect(result.warnings.map((w) => w.kind)).toContain('too-many-trains');
	});

	it('reports claims for colors that are not playing', () => {
		const result = scoreGame(europe, [{ color: 'red' }], { 'essen-berlin': 'blue' });
		expect(result.warnings).toEqual([
			{ kind: 'unknown-player-route', routeId: 'essen-berlin', color: 'blue' }
		]);
		expect(result.players[0].routePoints).toBe(0);
	});
});
