import { error } from '@sveltejs/kit';
import { getMap } from '#lib/maps/index.js';
import type { LayoutLoad } from './$types';

export const load: LayoutLoad = ({ params }) => {
	const map = getMap(params.map);
	if (!map) error(404, 'This map is not supported yet');
	return { mapId: map.id };
};
