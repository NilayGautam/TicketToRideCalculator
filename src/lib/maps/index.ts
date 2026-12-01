import { mapDefinitionSchema, type MapDefinition } from './schema';
import europeData from './data/europe.json' with { type: 'json' };

export * from './schema';

/** Every supported map, validated at load time so bad data fails fast. */
export const MAPS: readonly MapDefinition[] = [europeData].map((data) =>
	mapDefinitionSchema.parse(data)
);

export function getMap(id: string): MapDefinition | undefined {
	return MAPS.find((m) => m.id === id);
}
