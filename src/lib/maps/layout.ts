import type { MapDefinition, MapRoute } from './schema';

/** A train space in board units: x spans 0..aspect, y spans 0..1. */
export type SlotGeometry = { x: number; y: number; angle: number; length: number; width: number };

/** Gap left around each city so train spaces do not overlap the city circle. */
const CITY_CLEARANCE = 0.018;
/** Perpendicular distance between the two lanes of a double route. */
const DOUBLE_OFFSET = 0.009;
const SLOT_WIDTH = 0.011;

export function cityPoint(map: MapDefinition, cityId: string) {
	const city = map.cities.find((c) => c.id === cityId);
	if (!city?.position) throw new Error(`City "${cityId}" has no position on map "${map.id}"`);
	return { x: city.position.x * map.board.aspect, y: city.position.y };
}

/** -1, 0 or 1: which lane of a double route this route occupies. */
function lane(route: MapRoute): number {
	if (!route.doubleOf) return 0;
	return route.id < route.doubleOf ? -1 : 1;
}

/**
 * Train spaces for a route. Uses authored slot positions when the map has them, otherwise
 * spaces the slots evenly along the straight line between the two cities.
 */
export function routeSlots(map: MapDefinition, route: MapRoute): SlotGeometry[] {
	const aspect = map.board.aspect;
	if (route.slots) {
		const pts = route.slots.map((s) => ({ x: s.x * aspect, y: s.y }));
		const spacing =
			pts.length > 1
				? pts.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0) /
					(pts.length - 1)
				: 0.03;
		return route.slots.map((s, i) => ({
			x: pts[i].x,
			y: pts[i].y,
			angle: (s.angle * Math.PI) / 180,
			length: spacing * 0.9,
			width: SLOT_WIDTH
		}));
	}

	const a = cityPoint(map, route.from);
	const b = cityPoint(map, route.to);
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const total = Math.hypot(dx, dy);
	const ux = dx / total;
	const uy = dy / total;
	const offset = lane(route) * DOUBLE_OFFSET;
	const usable = Math.max(total - 2 * CITY_CLEARANCE, total * 0.5);
	const start = (total - usable) / 2;
	const step = usable / route.length;
	return Array.from({ length: route.length }, (_, i) => {
		const t = start + step * (i + 0.5);
		return {
			x: a.x + ux * t - uy * offset,
			y: a.y + uy * t + ux * offset,
			angle: Math.atan2(dy, dx),
			length: step * 0.9,
			width: SLOT_WIDTH
		};
	});
}

/** Route centerline endpoints and owner badge point in board units, offset for double routes. */
export function routeLine(map: MapDefinition, route: MapRoute) {
	const slots = routeSlots(map, route);
	const first = slots[0];
	const last = slots[slots.length - 1];
	const half = (s: SlotGeometry, dir: number) => ({
		x: s.x + dir * Math.cos(s.angle) * (s.length / 2),
		y: s.y + dir * Math.sin(s.angle) * (s.length / 2)
	});
	const start = half(first, -1);
	const end = half(last, 1);
	// Twin lanes put their badges at opposite ends, measured in one shared direction.
	const along = 0.5 + lane(route) * 0.25;
	const t = route.from < route.to ? along : 1 - along;
	const badge = { x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t };
	return { start, end, badge, slots };
}
