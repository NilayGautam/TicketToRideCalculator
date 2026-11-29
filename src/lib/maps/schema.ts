import { z } from 'zod';

export const ROUTE_COLORS = [
	'red',
	'orange',
	'yellow',
	'green',
	'blue',
	'pink',
	'white',
	'black',
	'gray'
] as const;

export const PLAYER_COLORS = ['red', 'yellow', 'green', 'blue', 'black'] as const;

const id = z.string().regex(/^[a-z0-9-]+$/, 'ids must be lowercase kebab-case');

/** A point in normalized board coordinates: 0..1 on both axes, origin top-left. */
const point = z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) });

const slot = point.extend({
	/** Rotation of the train space in degrees, clockwise from the positive x axis. */
	angle: z.number().min(-360).max(360)
});

const city = z.object({
	id,
	name: z.string().min(1),
	aliases: z.array(z.string().min(1)).default([]),
	position: point.optional()
});

const route = z.object({
	id,
	from: id,
	to: id,
	length: z.number().int().min(1).max(10),
	color: z.enum(ROUTE_COLORS),
	kind: z.enum(['normal', 'tunnel', 'ferry']).default('normal'),
	ferryLocomotives: z.number().int().min(1).optional(),
	doubleOf: id.optional(),
	/** One entry per train space, filled in with the authoring tool. */
	slots: z.array(slot).optional()
});

const ticket = z.object({
	id,
	from: id,
	to: id,
	points: z.number().int().min(1),
	deck: z.enum(['short', 'long']).default('short')
});

const rules = z.object({
	trainsPerPlayer: z.number().int().min(1),
	routePoints: z.record(z.string().regex(/^\d+$/), z.number().int().min(0)),
	longestRouteBonus: z.number().int().min(0).optional(),
	stations: z
		.object({ count: z.number().int().min(1), pointsPerUnused: z.number().int() })
		.optional(),
	/** Below this player count only one route of each double route may be claimed. */
	doubleRoutesMinPlayers: z.number().int().min(2).optional()
});

export const mapDefinitionSchema = z
	.object({
		id,
		name: z.string().min(1),
		/** Set while the data has not yet been checked against a physical board. */
		unverified: z.boolean().default(false),
		board: z.object({ aspect: z.number().positive() }),
		cities: z.array(city).min(2),
		routes: z.array(route).min(1),
		tickets: z.array(ticket),
		rules
	})
	.superRefine((map, ctx) => {
		const issue = (message: string, path: (string | number)[]) =>
			ctx.addIssue({ code: 'custom', message, path });

		const unique = (items: { id: string }[], key: string) => {
			const seen = new Set<string>();
			items.forEach((item, i) => {
				if (seen.has(item.id)) issue(`duplicate ${key} id "${item.id}"`, [key, i, 'id']);
				seen.add(item.id);
			});
		};
		unique(map.cities, 'cities');
		unique(map.routes, 'routes');
		unique(map.tickets, 'tickets');

		const cityIds = new Set(map.cities.map((c) => c.id));
		const routesById = new Map(map.routes.map((r) => [r.id, r]));

		map.routes.forEach((r, i) => {
			for (const end of ['from', 'to'] as const) {
				if (!cityIds.has(r[end])) issue(`unknown city "${r[end]}"`, ['routes', i, end]);
			}
			if (r.from === r.to) issue('route must connect two different cities', ['routes', i]);
			if (!(String(r.length) in map.rules.routePoints)) {
				issue(`no routePoints entry for length ${r.length}`, ['routes', i, 'length']);
			}
			if (r.slots && r.slots.length !== r.length) {
				issue(`expected ${r.length} slots, got ${r.slots.length}`, ['routes', i, 'slots']);
			}
			if ((r.kind === 'ferry') !== (r.ferryLocomotives !== undefined)) {
				issue('ferryLocomotives is required for ferries and only for ferries', ['routes', i]);
			}
			if (r.doubleOf) {
				const twin = routesById.get(r.doubleOf);
				const sameEnds =
					twin && new Set([twin.from, twin.to, r.from, r.to]).size === 2 && twin.id !== r.id;
				if (!sameEnds || twin.length !== r.length) {
					issue(
						`doubleOf "${r.doubleOf}" must be a different route with the same ends and length`,
						['routes', i, 'doubleOf']
					);
				} else if (twin.doubleOf !== r.id) {
					issue(`double route "${r.doubleOf}" must point back with doubleOf "${r.id}"`, [
						'routes',
						i,
						'doubleOf'
					]);
				}
			}
		});

		map.tickets.forEach((t, i) => {
			for (const end of ['from', 'to'] as const) {
				if (!cityIds.has(t[end])) issue(`unknown city "${t[end]}"`, ['tickets', i, end]);
			}
		});
	});

export type MapDefinition = z.output<typeof mapDefinitionSchema>;
export type MapRoute = MapDefinition['routes'][number];
export type MapTicket = MapDefinition['tickets'][number];
export type MapCity = MapDefinition['cities'][number];
