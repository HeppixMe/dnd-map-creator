// What the terrain brush places when "Sprites mitmalen" is on: per biome and terrain class (1 land, 2 forest, 3 mountains)
// a list of sprite kinds (repeats raise their share) and the average distance between sprites in world units.
export interface Fill { kinds: string[]; spacing: number }
export interface Biome { name: string; fill: Partial<Record<number, Fill>> }

export const BIOMES: Record<string, Biome> = {
  mild: { name: 'Gemäßigt', fill: {
    1: { kinds: ['bush', 'rock', 'bush'], spacing: 110 },
    2: { kinds: ['tree', 'tree', 'pine', 'bush'], spacing: 46 },
    3: { kinds: ['mountain', 'mountain', 'hills', 'crag'], spacing: 105 } } },
  nord: { name: 'Nord', fill: {
    1: { kinds: ['snowpine', 'rock'], spacing: 120 },
    2: { kinds: ['snowpine', 'snowpine', 'pine'], spacing: 46 },
    3: { kinds: ['mountain', 'mountain', 'crag'], spacing: 105 } } },
  wueste: { name: 'Wüste', fill: {
    1: { kinds: ['dune', 'dune', 'cactus', 'rock'], spacing: 120 },
    2: { kinds: ['palm', 'palm', 'cactus', 'bush'], spacing: 62 },
    3: { kinds: ['crag', 'mountain', 'rock'], spacing: 105 } } },
  sumpf: { name: 'Sumpf', fill: {
    1: { kinds: ['bush', 'swamp', 'deadtree'], spacing: 100 },
    2: { kinds: ['deadtree', 'swamp', 'tree', 'bush'], spacing: 56 },
    3: { kinds: ['hills', 'crag'], spacing: 110 } } },
};
