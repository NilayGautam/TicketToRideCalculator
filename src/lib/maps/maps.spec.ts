import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { MAPS, getMap, mapDefinitionSchema } from '.';
import { routeLine } from './layout';
import europeData from './data/europe.json' with { type: 'json' };

describe('map registry', () => {
	it('loads every map through the schema', () => {
		expect(MAPS.map((m) => m.id)).toEqual(['europe']);
		expect(getMap('europe')?.name).toBe('Europe');
		expect(getMap('nope')).toBeUndefined();
	});
});

describe('europe map data', () => {
	const europe = getMap('europe')!;

	it('has the published component counts', () => {
		expect(europe.cities).toHaveLength(47);
		expect(europe.routes).toHaveLength(101);
		expect(europe.tickets).toHaveLength(46);
		expect(europe.tickets.filter((t) => t.deck === 'long')).toHaveLength(6);
	});

	it('forms a single connected network', () => {
		const adjacency = new Map<string, string[]>();
		for (const r of europe.routes) {
			adjacency.set(r.from, [...(adjacency.get(r.from) ?? []), r.to]);
			adjacency.set(r.to, [...(adjacency.get(r.to) ?? []), r.from]);
		}
		const seen = new Set<string>(['paris']);
		const queue = ['paris'];
		while (queue.length) {
			for (const next of adjacency.get(queue.pop()!) ?? []) {
				if (!seen.has(next)) {
					seen.add(next);
					queue.push(next);
				}
			}
		}
		expect(seen.size).toBe(europe.cities.length);
	});
});

describe('map schema validation', () => {
	const clone = () => structuredClone(europeData) as z.input<typeof mapDefinitionSchema>;
	const routeWhere = (
		data: ReturnType<typeof clone>,
		predicate: (r: ReturnType<typeof clone>['routes'][number]) => boolean
	) => {
		const route = data.routes.find(predicate);
		if (!route) throw new Error('fixture route not found');
		return route;
	};

	it('rejects a route to an unknown city', () => {
		const data = clone();
		data.routes[0].to = 'atlantis';
		expect(mapDefinitionSchema.safeParse(data).success).toBe(false);
	});

	it('rejects a length without a points entry', () => {
		const data = clone();
		data.routes[0].length = 5;
		expect(mapDefinitionSchema.safeParse(data).success).toBe(false);
	});

	it('rejects a double route that does not point back', () => {
		const data = clone();
		const double = routeWhere(data, (r) => r.doubleOf !== undefined);
		delete routeWhere(data, (r) => r.id === double.doubleOf).doubleOf;
		expect(mapDefinitionSchema.safeParse(data).success).toBe(false);
	});

	it('rejects a ferry without a locomotive count', () => {
		const data = clone();
		delete routeWhere(data, (r) => r.kind === 'ferry').ferryLocomotives;
		expect(mapDefinitionSchema.safeParse(data).success).toBe(false);
	});

	it('rejects duplicate ids', () => {
		const data = clone();
		data.tickets.push(data.tickets[0]);
		expect(mapDefinitionSchema.safeParse(data).success).toBe(false);
	});
});

describe('owner badge placement', () => {
	const europe = getMap('europe')!;
	// A badge is an upright square at most 0.02 board heights wide; twin lanes sit only 0.018 apart.
	const BADGE = 0.02;
	const gap = (map: typeof europe, a: (typeof europe.routes)[number]) => {
		const twin = map.routes.find((r) => r.id === a.doubleOf)!;
		const p = routeLine(map, a).badge;
		const q = routeLine(map, twin).badge;
		return Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y));
	};

	it('keeps both lanes of every double route legible', () => {
		const doubles = europe.routes.filter((r) => r.doubleOf);
		expect(doubles.length).toBeGreaterThan(0);
		for (const r of doubles) expect(gap(europe, r), r.id).toBeGreaterThanOrEqual(BADGE);
	});

	it('separates twin lanes even when one is listed in the opposite direction', () => {
		const pair = europe.routes.find((r) => r.doubleOf)!;
		const flipped = {
			...europe,
			routes: europe.routes.map((r) =>
				r.id === pair.doubleOf ? { ...r, from: r.to, to: r.from } : r
			)
		};
		expect(gap(flipped, pair)).toBeGreaterThanOrEqual(BADGE);
	});
});
