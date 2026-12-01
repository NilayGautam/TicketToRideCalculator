import { describe, expect, it } from 'vitest';
import { getMap } from '../maps';
import { editDistance, normalize, suggestTickets } from './match';

const europe = getMap('europe')!;

const topIds = (query: string, n = 3) => suggestTickets(europe, query, n).map((s) => s.ticket.id);

describe('normalize', () => {
	it('strips accents, punctuation and case', () => {
		expect(normalize('  Zürich -> København ')).toBe('zurich kobenhavn');
		expect(normalize('St. Petersburg')).toBe('saint petersburg');
	});
});

describe('editDistance', () => {
	it('counts adjacent transpositions as one edit', () => {
		expect(editDistance('wien', 'wein')).toBe(1);
		expect(editDistance('kitten', 'sitting')).toBe(3);
	});
});

describe('suggestTickets', () => {
	// A corpus of realistic typing, each paired with the intended ticket.
	const corpus: [string, string][] = [
		['edinburgh paris', 'edinburgh-paris'],
		['Edinburg to Paris', 'edinburgh-paris'],
		['paris wein', 'paris-wien'],
		['paris vienna', 'paris-wien'],
		['vienna paris', 'paris-wien'],
		['frankfurt copenhagen', 'frankfurt-kobenhavn'],
		['frankf kob', 'frankfurt-kobenhavn'],
		['lisbon danzig', 'lisboa-danzig'],
		['lisboa gdansk', 'lisboa-danzig'],
		['kiev st petersburg', 'kyiv-petrograd'],
		['kyiv - petrograd', 'kyiv-petrograd'],
		['palermo istanbul', 'palermo-constantinople'],
		['palermo constantinopel', 'palermo-constantinople'],
		['athens ankara', 'athina-angora'],
		['zurich brindsi', 'zurich-brindisi'],
		['amsterdm wilno', 'amsterdam-wilno'],
		['cadiz stokholm', 'cadiz-stockholm'],
		['rostov erzerum', 'rostov-erzurum'],
		['sarajevo sevastopl', 'sarajevo-sevastopol'],
		['munchen barcelona', 'barcelona-munchen'],
		['munich barcelona', 'barcelona-munchen'],
		['brest petersburg', 'brest-petrograd']
	];

	it.each(corpus)('finds "%s" in the top 3', (query, expected) => {
		expect(topIds(query)).toContain(expected);
	});

	it('puts an exact match first', () => {
		expect(topIds('berlin roma', 1)).toEqual(['berlin-roma']);
	});

	it('suggests every ticket touching a single typed city', () => {
		const ids = suggestTickets(europe, 'zurich', 10).map((s) => s.ticket.id);
		expect(ids.sort()).toEqual(['madrid-zurich', 'zurich-brindisi', 'zurich-budapest']);
	});

	it('returns nothing for gibberish or empty input', () => {
		expect(suggestTickets(europe, 'qqqq xxxx')).toEqual([]);
		expect(suggestTickets(europe, '   ')).toEqual([]);
	});
});
