import { getMap } from '.';

export type CatalogEntry = {
	id: string;
	name: string;
	/** Shown up front on the map picker. */
	bestSeller: boolean;
};

/** Every map we intend to support, best sellers first. Only maps with data can be played. */
export const CATALOG: CatalogEntry[] = [
	{ id: 'europe', name: 'Europe', bestSeller: true },
	{ id: 'usa', name: 'USA', bestSeller: true },
	{ id: 'nordic-countries', name: 'Nordic Countries', bestSeller: false },
	{ id: 'germany', name: 'Germany', bestSeller: false },
	{ id: 'rails-and-sails', name: 'Rails & Sails', bestSeller: false },
	{ id: 'switzerland', name: 'Switzerland', bestSeller: false },
	{ id: 'india', name: 'India', bestSeller: false },
	{ id: 'united-kingdom', name: 'United Kingdom', bestSeller: false },
	{ id: 'pennsylvania', name: 'Pennsylvania', bestSeller: false },
	{ id: 'asia', name: 'Asia', bestSeller: false },
	{ id: 'africa', name: 'Heart of Africa', bestSeller: false },
	{ id: 'nederland', name: 'Nederland', bestSeller: false }
];

export const isAvailable = (id: string) => getMap(id) !== undefined;
