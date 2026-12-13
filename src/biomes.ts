// What the terrain brush places when "Sprites mitmalen" is on: per terrain class a list of sprite kinds (repeats raise their share)
// and the average distance between them in world units. `far` stands in for the individual sprites when zoomed far out.
export interface Fill { kinds: string[]; spacing: number; far?: { kinds: string[]; spacing: number } }
export type ForestKind = 'nadel' | 'laub' | 'misch';
export const FOREST_KINDS: Record<ForestKind, string> = { nadel: 'Nadelwald', laub: 'Laubwald', misch: 'Mischwald' };

const FOREST: Record<ForestKind, Fill> = {
  nadel: { kinds: ['tanne', 'tanne_hoch', 'tanne_dunkel', 'tanne', 'tanne_breit', 'tanne_jung'], spacing: 21, far: { kinds: ['wald_tanne', 'wald_tanne_dicht'], spacing: 80 } },
  laub: { kinds: ['tree', 'baum_dunkel', 'tree', 'birke', 'bush'], spacing: 30, far: { kinds: ['wald_laub'], spacing: 85 } },
  misch: { kinds: ['tanne', 'tree', 'tanne_dunkel', 'baum_dunkel', 'tanne_hoch', 'birke'], spacing: 24, far: { kinds: ['wald_misch'], spacing: 82 } },
};
const OTHER: Record<number, Fill> = {
  1: { kinds: ['bush', 'blumen', 'bush', 'tree', 'rock', 'blumen'], spacing: 80 },
  3: { kinds: ['berg_dunkel', 'mountain', 'hills', 'crag', 'berg_dunkel', 'mountain'], spacing: 96 },
  4: { kinds: ['dune', 'dune', 'cactus', 'rock', 'cactus', 'huegel_sand'], spacing: 96 },
  5: { kinds: ['tanne_schnee', 'tanne_schnee_hoch', 'tanne_schnee', 'eisspitzen', 'huegel_schnee'], spacing: 38, far: { kinds: ['wald_schnee'], spacing: 110 } },
  6: { kinds: ['swamp', 'schilf', 'deadtree', 'schilf', 'baumstumpf', 'riesenpilz'], spacing: 58 },
};
export const fillFor = (cls: number, forest: ForestKind): Fill | null => cls === 2 ? FOREST[forest] : OTHER[cls] ?? null;
