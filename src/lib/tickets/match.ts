import type { MapCity, MapDefinition, MapTicket } from '../maps/schema';

export type TicketSuggestion = { ticket: MapTicket; score: number };

/** Lowercase, strip accents and punctuation, and unify common spelling variants. */
export function normalize(text: string): string {
	return text
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/ø/g, 'o')
		.replace(/ß/g, 'ss')
		.replace(/[^a-z0-9 ]+/g, ' ')
		.replace(/\bst\b/g, 'saint')
		.replace(/\s+/g, ' ')
		.trim();
}

/** Optimal string alignment distance (Damerau-Levenshtein with adjacent transpositions). */
export function editDistance(a: string, b: string): number {
	const rows = a.length + 1;
	const cols = b.length + 1;
	const d: number[][] = Array.from({ length: rows }, (_, i) =>
		Array.from({ length: cols }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
	);
	for (let i = 1; i < rows; i++) {
		for (let j = 1; j < cols; j++) {
			const cost = a[i - 1] === b[j - 1] ? 0 : 1;
			d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
			if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
				d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
			}
		}
	}
	return d[a.length][b.length];
}

/**
 * How well a typed fragment matches one name, from 0 (no match) to 1 (exact).
 * A fragment that is a prefix of the name scores high so partial typing works.
 */
export function nameSimilarity(fragment: string, name: string): number {
	if (!fragment) return 0;
	if (fragment === name) return 1;
	if (name.startsWith(fragment)) return 0.85 + 0.15 * (fragment.length / name.length);
	// Compare against the name's prefix of similar length so "frankf" still matches "frankfurt".
	const prefix = name.slice(
		0,
		Math.max(fragment.length, Math.min(name.length, fragment.length + 1))
	);
	const distance = Math.min(editDistance(fragment, name), editDistance(fragment, prefix));
	const allowed = Math.max(1, Math.floor(fragment.length / 3));
	if (distance > allowed) return 0;
	return 0.8 * (1 - distance / (allowed + 1));
}

function cityNames(city: MapCity): string[] {
	return [city.name, ...city.aliases].map(normalize);
}

/** Best similarity between a fragment and any of a city's names, including multi-word aliases. */
function citySimilarity(fragment: string, city: MapCity): number {
	const names = cityNames(city);
	const whole = Math.max(...names.map((n) => nameSimilarity(fragment, n)));
	// Distinctive words of multi-word names, so "petersburg" finds "saint petersburg".
	const words = names
		.flatMap((n) => (n.includes(' ') ? n.split(' ') : []))
		.filter((w) => w.length >= 4);
	const partial = Math.max(0, ...words.map((w) => 0.9 * nameSimilarity(fragment, w)));
	return Math.max(whole, partial);
}

/**
 * Every way to split typed words into a "from" part and a "to" part. Explicit separators like
 * "to" or "-" are handled by normalization turning them into word boundaries, and "to" is dropped.
 */
function splits(words: string[]): [string, string][] {
	const out: [string, string][] = [];
	for (let i = 1; i < words.length; i++) {
		out.push([words.slice(0, i).join(' '), words.slice(i).join(' ')]);
	}
	return out;
}

/**
 * Rank a map's tickets against free text such as "dulth el paso" or "paris - wein".
 * Returns only plausible matches, best first. Never guesses silently: the UI shows suggestions.
 */
export function suggestTickets(
	map: Pick<MapDefinition, 'cities' | 'tickets'>,
	query: string,
	limit = 5
): TicketSuggestion[] {
	const text = normalize(query);
	if (!text) return [];
	const words = text.split(' ').filter((w) => w !== 'to' && w !== 'and');
	if (words.length === 0) return [];
	const cities = new Map(map.cities.map((c) => [c.id, c]));

	const scored = map.tickets.map((ticket) => {
		const a = cities.get(ticket.from)!;
		const b = cities.get(ticket.to)!;
		let score: number;
		if (words.length === 1) {
			// One fragment: match either end, slightly below a two-city match.
			score = 0.6 * Math.max(citySimilarity(words[0], a), citySimilarity(words[0], b));
		} else {
			score = 0;
			// Also try the whole text against one city, for single cities with multi-word names.
			score = Math.max(score, 0.6 * Math.max(citySimilarity(text, a), citySimilarity(text, b)));
			for (const [x, y] of splits(words)) {
				const forward = citySimilarity(x, a) * citySimilarity(y, b);
				const backward = citySimilarity(x, b) * citySimilarity(y, a);
				score = Math.max(score, Math.sqrt(Math.max(forward, backward)));
			}
		}
		return { ticket, score };
	});

	return scored
		.filter((s) => s.score > 0.25)
		.sort((x, y) => y.score - x.score || y.ticket.points - x.ticket.points)
		.slice(0, limit);
}

/** Tickets touching a city, for browsing by tapping a city. */
export function ticketsForCity(map: Pick<MapDefinition, 'tickets'>, cityId: string): MapTicket[] {
	return map.tickets.filter((t) => t.from === cityId || t.to === cityId);
}

/** Rank a map's cities against free text, for picking station cities. */
export function suggestCities(
	map: Pick<MapDefinition, 'cities'>,
	query: string,
	limit = 5
): MapCity[] {
	const text = normalize(query);
	if (!text) return [];
	return map.cities
		.map((city) => ({ city, score: citySimilarity(text, city) }))
		.filter((s) => s.score > 0.3)
		.sort((a, b) => b.score - a.score)
		.slice(0, limit)
		.map((s) => s.city);
}
