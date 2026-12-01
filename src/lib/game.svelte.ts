import { browser } from '$app/env';
import { getMap } from './maps';
import type { MapDefinition } from './maps/schema';
import { isPlayerColor, PLAYER_COLORS, type PlayerColor } from './players';
import { scoreGame, type Claims, type ScoreResult } from './scoring';
import type { Rgb } from './vision/color';
import type { Quad } from './vision/geometry';

const STORAGE_KEY = 'ttr-calculator:game:v1';

type Persisted = {
	mapId: string;
	players: PlayerColor[];
	claims: Claims;
	confidence: Record<string, number>;
	tickets: Partial<Record<PlayerColor, string[]>>;
	stations: Partial<Record<PlayerColor, string[]>>;
	references: Partial<Record<PlayerColor, Rgb>>;
	source: 'camera' | 'manual' | null;
};

/** The captured frame lives only in memory: photos never leave the device or get stored. */
export type CapturedPhoto = { url: string; width: number; height: number; quad: Quad };

/** A typical four-player game, so most groups only tap once or twice. */
const DEFAULT_PLAYERS: PlayerColor[] = ['red', 'yellow', 'green', 'blue'];

const empty = (mapId: string): Persisted => ({
	mapId,
	players: [...DEFAULT_PLAYERS],
	claims: {},
	confidence: {},
	tickets: {},
	stations: {},
	references: {},
	source: null
});

function load(): Persisted | null {
	if (!browser) return null;
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (!raw) return null;
		const data = JSON.parse(raw) as Persisted;
		const map = getMap(data.mapId);
		if (!map) return null;
		return sanitize(map, { ...empty(data.mapId), ...data });
	} catch {
		return null;
	}
}

/** Keep only ids the current map data still defines, so a map data update cannot break a saved game. */
function sanitize(map: MapDefinition, data: Persisted): Persisted {
	const routeIds = new Set(map.routes.map((r) => r.id));
	const ticketIds = new Set(map.tickets.map((t) => t.id));
	const cityIds = new Set(map.cities.map((c) => c.id));
	const keep = <T>(record: Record<string, T>, ok: (key: string, value: T) => boolean) =>
		Object.fromEntries(Object.entries(record).filter(([k, v]) => ok(k, v)));
	const perPlayer = (record: Partial<Record<PlayerColor, string[]>>, ids: Set<string>) =>
		Object.fromEntries(
			Object.entries(record).flatMap(([color, list]) =>
				isPlayerColor(color) && Array.isArray(list)
					? [[color, list.filter((id) => ids.has(id))]]
					: []
			)
		) as Partial<Record<PlayerColor, string[]>>;
	return {
		...data,
		players: data.players.filter(isPlayerColor),
		claims: keep(data.claims, (id, color) => routeIds.has(id) && isPlayerColor(color)),
		confidence: keep(data.confidence, (id) => routeIds.has(id)),
		tickets: perPlayer(data.tickets, ticketIds),
		stations: perPlayer(data.stations, cityIds),
		references: keep(data.references, (color) => isPlayerColor(color))
	};
}

class Game {
	state = $state<Persisted>(load() ?? empty('europe'));
	photo = $state<CapturedPhoto | null>(null);

	map: MapDefinition = $derived(getMap(this.state.mapId)!);
	score: ScoreResult = $derived(
		scoreGame(
			this.map,
			this.state.players.map((color) => ({
				color,
				tickets: this.state.tickets[color],
				stations: this.state.stations[color]
			})),
			this.state.claims
		)
	);
	/** Routes the scanner was unsure about and the scorer has not confirmed yet. */
	needsCheck: string[] = $derived(
		Object.entries(this.state.confidence)
			.filter(([, c]) => c < 0.5)
			.map(([id]) => id)
	);

	constructor() {
		if (browser) {
			$effect.root(() => {
				$effect(() => {
					localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
				});
			});
		}
	}

	/** Start over on a map, keeping the previous player colors as a convenience. */
	start(mapId: string) {
		const players = this.state.players.length >= 2 ? this.state.players : DEFAULT_PLAYERS;
		this.state = { ...empty(mapId), players: [...players] };
		this.setPhoto(null);
	}

	ensureMap(mapId: string) {
		if (this.state.mapId !== mapId) this.start(mapId);
	}

	togglePlayer(color: PlayerColor) {
		const has = this.state.players.includes(color);
		this.state.players = has
			? this.state.players.filter((c) => c !== color)
			: PLAYER_COLORS.filter((c) => c === color || this.state.players.includes(c));
	}

	setClaim(routeId: string, color: PlayerColor | null) {
		if (color) this.state.claims[routeId] = color;
		else delete this.state.claims[routeId];
		// A human decision is certain.
		delete this.state.confidence[routeId];
	}

	applyDetections(
		detections: { routeId: string; color: PlayerColor | null; confidence: number }[]
	) {
		const claims: Claims = {};
		const confidence: Record<string, number> = {};
		for (const d of detections) {
			if (d.color) claims[d.routeId] = d.color;
			confidence[d.routeId] = d.confidence;
		}
		this.state.claims = claims;
		this.state.confidence = confidence;
		this.state.source = 'camera';
	}

	startManual() {
		this.state.source = 'manual';
		this.state.confidence = {};
		this.setPhoto(null);
	}

	setPhoto(photo: CapturedPhoto | null) {
		if (this.photo) URL.revokeObjectURL(this.photo.url);
		this.photo = photo;
	}

	addTicket(color: PlayerColor, ticketId: string) {
		const list = this.state.tickets[color] ?? [];
		if (!list.includes(ticketId)) this.state.tickets[color] = [...list, ticketId];
	}

	removeTicket(color: PlayerColor, ticketId: string) {
		const list = (this.state.tickets[color] ?? []).filter((t) => t !== ticketId);
		if (list.length) this.state.tickets[color] = list;
		else delete this.state.tickets[color];
	}

	setStations(color: PlayerColor, cities: string[]) {
		this.state.stations[color] = cities;
	}

	setReference(color: PlayerColor, rgb: Rgb) {
		this.state.references[color] = rgb;
	}
}

export const game = new Game();
