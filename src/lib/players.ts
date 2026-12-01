import { PLAYER_COLORS } from './maps/schema';

export { PLAYER_COLORS };
export type PlayerColor = (typeof PLAYER_COLORS)[number];

type PlayerColorInfo = {
	name: string;
	/** Single letter shown inside every badge so colors never rely on hue alone. */
	letter: string;
	/** Reference color of the plastic train pieces in sRGB, used as the vision default. */
	trainRgb: [number, number, number];
};

export const PLAYER_INFO: Record<PlayerColor, PlayerColorInfo> = {
	red: { name: 'Red', letter: 'R', trainRgb: [178, 34, 34] },
	yellow: { name: 'Yellow', letter: 'Y', trainRgb: [232, 190, 40] },
	green: { name: 'Green', letter: 'G', trainRgb: [40, 130, 60] },
	blue: { name: 'Blue', letter: 'B', trainRgb: [30, 80, 170] },
	black: { name: 'Black', letter: 'K', trainRgb: [30, 30, 32] }
};

export function isPlayerColor(value: unknown): value is PlayerColor {
	return typeof value === 'string' && (PLAYER_COLORS as readonly string[]).includes(value);
}
