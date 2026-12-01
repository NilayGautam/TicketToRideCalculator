import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { MAPS, getMap, mapDefinitionSchema } from '.';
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
