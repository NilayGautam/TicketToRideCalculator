import type { MapDefinition, MapRoute } from '../maps/schema';
import type { PlayerColor } from '../players';

/** Which player, if any, owns each route. Routes absent from the record are unclaimed. */
export type Claims = Partial<Record<string, PlayerColor>>;

export type PlayerInput = {
	color: PlayerColor;
	/** Ticket ids the player chose to enter, or undefined when they skipped ticket entry. */
	tickets?: string[];
	/** City ids where the player built stations (maps with stations only). */
	stations?: string[];
};

export type TicketResult = {
	ticketId: string;
	from: string;
	to: string;
	points: number;
	completed: boolean;
};

export type PlayerScore = {
	color: PlayerColor;
	routeIds: string[];
	trainsUsed: number;
	routePoints: number;
	longestRouteLength: number;
	/** Route ids forming one longest continuous path, for drawing it. */
	longestRoutePath: string[];
	longestRouteBonus: number;
	tickets?: TicketResult[];
	ticketPoints: number;
	stationsUsed: number;
	stationPoints: number;
	/** Routes of other players borrowed through stations to complete tickets. */
	borrowedRouteIds: string[];
	total: number;
};

export type ScoreWarning =
	| { kind: 'too-many-trains'; color: PlayerColor; trainsUsed: number; limit: number }
	| { kind: 'both-double-routes'; color: PlayerColor; routeIds: [string, string] }
	| { kind: 'double-route-player-count'; routeIds: [string, string]; minPlayers: number }
	| { kind: 'too-many-stations'; color: PlayerColor; used: number; limit: number }
	| { kind: 'unknown-player-route'; routeId: string; color: PlayerColor };

export type ScoreResult = {
	players: PlayerScore[];
	/** Player colors ordered by total, highest first. Ties keep player order. */
	ranking: PlayerColor[];
	warnings: ScoreWarning[];
};

export function routePointsFor(map: MapDefinition, length: number): number {
	const points = map.rules.routePoints[String(length)];
	if (points === undefined) throw new Error(`No route points defined for length ${length}`);
	return points;
}

export function scoreGame(map: MapDefinition, players: PlayerInput[], claims: Claims): ScoreResult {
	const routesById = new Map(map.routes.map((r) => [r.id, r]));
	const ticketsById = new Map(map.tickets.map((t) => [t.id, t]));
	const playerColors = new Set(players.map((p) => p.color));
	const warnings: ScoreWarning[] = [];

	const routesByPlayer = new Map<PlayerColor, MapRoute[]>(players.map((p) => [p.color, []]));
	for (const [routeId, color] of Object.entries(claims)) {
		if (!color) continue;
		const route = routesById.get(routeId);
		if (!route) throw new Error(`Unknown route id "${routeId}"`);
		if (!playerColors.has(color)) {
			warnings.push({ kind: 'unknown-player-route', routeId, color });
			continue;
		}
		routesByPlayer.get(color)!.push(route);
	}

	const longest = new Map<PlayerColor, { length: number; path: string[] }>();
	for (const p of players) longest.set(p.color, longestTrail(routesByPlayer.get(p.color)!));
	const bestLength = Math.max(0, ...[...longest.values()].map((l) => l.length));

	const scores: PlayerScore[] = players.map((p) => {
		const routes = routesByPlayer.get(p.color)!;
		const trainsUsed = routes.reduce((sum, r) => sum + r.length, 0);
		const routePoints = routes.reduce((sum, r) => sum + routePointsFor(map, r.length), 0);
		const { length: longestRouteLength, path: longestRoutePath } = longest.get(p.color)!;
		const longestRouteBonus =
			map.rules.longestRouteBonus && bestLength > 0 && longestRouteLength === bestLength
				? map.rules.longestRouteBonus
				: 0;

		if (trainsUsed > map.rules.trainsPerPlayer) {
			warnings.push({
				kind: 'too-many-trains',
				color: p.color,
				trainsUsed,
				limit: map.rules.trainsPerPlayer
			});
		}

		const stationRules = map.rules.stations;
		const stationCities = stationRules ? (p.stations ?? []) : [];
		if (stationRules && stationCities.length > stationRules.count) {
			warnings.push({
				kind: 'too-many-stations',
				color: p.color,
				used: stationCities.length,
				limit: stationRules.count
			});
		}
		const stationPoints = stationRules
			? Math.max(0, stationRules.count - stationCities.length) * stationRules.pointsPerUnused
			: 0;

		let tickets: TicketResult[] | undefined;
		let ticketPoints = 0;
		let borrowedRouteIds: string[] = [];
		if (p.tickets) {
			const chosen = p.tickets.map((id) => {
				const t = ticketsById.get(id);
				if (!t) throw new Error(`Unknown ticket id "${id}"`);
				return t;
			});
			const options = stationCities.map((city) =>
				map.routes.filter(
					(r) => (r.from === city || r.to === city) && claims[r.id] && claims[r.id] !== p.color
				)
			);
			const best = bestStationChoice(routes, options, chosen);
			borrowedRouteIds = best.borrowed.map((r) => r.id);
			tickets = chosen.map((t) => ({
				ticketId: t.id,
				from: t.from,
				to: t.to,
				points: t.points,
				completed: best.connected(t.from, t.to)
			}));
			ticketPoints = tickets.reduce((sum, t) => sum + (t.completed ? t.points : -t.points), 0);
		}

		return {
			color: p.color,
			routeIds: routes.map((r) => r.id),
			trainsUsed,
			routePoints,
			longestRouteLength,
			longestRoutePath,
			longestRouteBonus,
			tickets,
			ticketPoints,
			stationsUsed: stationCities.length,
			stationPoints,
			borrowedRouteIds,
			total: routePoints + longestRouteBonus + ticketPoints + stationPoints
		};
	});

	warnings.push(...doubleRouteWarnings(map, claims, players.length));

	const ranking = scores
		.map((s, i) => ({ s, i }))
		.sort((a, b) => b.s.total - a.s.total || a.i - b.i)
		.map(({ s }) => s.color);

	return { players: scores, ranking, warnings };
}

function doubleRouteWarnings(map: MapDefinition, claims: Claims, playerCount: number) {
	const warnings: ScoreWarning[] = [];
	const seen = new Set<string>();
	for (const r of map.routes) {
		if (!r.doubleOf || seen.has(r.id)) continue;
		seen.add(r.doubleOf);
		const a = claims[r.id];
		const b = claims[r.doubleOf];
		if (!a || !b) continue;
		const pair: [string, string] = [r.id, r.doubleOf];
		if (a === b) warnings.push({ kind: 'both-double-routes', color: a, routeIds: pair });
		const min = map.rules.doubleRoutesMinPlayers;
		if (min && playerCount < min) {
			warnings.push({ kind: 'double-route-player-count', routeIds: pair, minPlayers: min });
		}
	}
	return warnings;
}

/** Union-find connectivity over a set of routes. */
export function connectivity(routes: Pick<MapRoute, 'from' | 'to'>[]) {
	const parent = new Map<string, string>();
	const find = (x: string): string => {
		let root = x;
		while (parent.has(root) && parent.get(root) !== root) root = parent.get(root)!;
		let node = x;
		while (node !== root) {
			const next = parent.get(node) ?? root;
			parent.set(node, root);
			node = next;
		}
		return root;
	};
	for (const r of routes) {
		const a = find(r.from);
		const b = find(r.to);
		if (a !== b) parent.set(a, b);
	}
	return (from: string, to: string) => from === to || find(from) === find(to);
}

/**
 * Each station lets its owner use one route of another player that touches the station city.
 * Pick the combination that maximizes ticket points. Station counts are tiny (at most 3, each
 * with a handful of options), so exhaustive search is instant.
 */
function bestStationChoice(
	own: MapRoute[],
	options: MapRoute[][],
	tickets: { from: string; to: string; points: number }[]
) {
	let best = { borrowed: [] as MapRoute[], connected: connectivity(own), score: -Infinity };
	const evaluate = (borrowed: MapRoute[]) => {
		const connected = connectivity([...own, ...borrowed]);
		const score = tickets.reduce(
			(sum, t) => sum + (connected(t.from, t.to) ? t.points : -t.points),
			0
		);
		if (score > best.score) best = { borrowed, connected, score };
	};
	const walk = (i: number, picked: MapRoute[]) => {
		if (i === options.length) return evaluate(picked);
		walk(i + 1, picked);
		for (const r of options[i]) walk(i + 1, [...picked, r]);
	};
	walk(0, []);
	return best;
}

/**
 * Longest trail: the longest path through the player's routes that never reuses a route
 * (cities may repeat). NP-hard in general, but a player owns at most a few dozen routes.
 */
export function longestTrail(routes: MapRoute[]): { length: number; path: string[] } {
	const adjacency = new Map<string, MapRoute[]>();
	for (const r of routes) {
		adjacency.set(r.from, [...(adjacency.get(r.from) ?? []), r]);
		adjacency.set(r.to, [...(adjacency.get(r.to) ?? []), r]);
	}
	let best = { length: 0, path: [] as string[] };
	const used = new Set<string>();
	const path: string[] = [];
	const dfs = (city: string, length: number) => {
		if (length > best.length) best = { length, path: [...path] };
		for (const r of adjacency.get(city) ?? []) {
			if (used.has(r.id)) continue;
			used.add(r.id);
			path.push(r.id);
			dfs(r.from === city ? r.to : r.from, length + r.length);
			path.pop();
			used.delete(r.id);
		}
	};
	for (const city of adjacency.keys()) dfs(city, 0);
	return best;
}
