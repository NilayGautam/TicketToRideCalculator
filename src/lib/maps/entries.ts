import { MAPS } from '.';

/** Prerender every game screen once per supported map. */
export const mapEntries = () => MAPS.map((m) => ({ map: m.id }));
