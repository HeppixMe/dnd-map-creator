import type { LineType } from './doc';
import type { ForestKind } from './biomes';
import type { CityOpts } from './citygen';
import type { Sel, SelObj } from './render';

export type Tool = 'select' | 'pan' | 'brush' | 'sprite' | 'line' | 'label' | 'erase';

export const LABEL_LEVELS = {
  kontinent: { name: 'Kontinent', size: 420, minZoom: 0, maxZoom: 0.25 },
  region: { name: 'Region', size: 120, minZoom: 0.1, maxZoom: 1.2 },
  ort: { name: 'Ort', size: 28, minZoom: 0.5, maxZoom: 99 },
} as const;
export type LabelLevel = keyof typeof LABEL_LEVELS;

export interface Layers { terrain: boolean; decor: boolean; lines: boolean; sprites: boolean; labels: boolean }

export interface UIState {
  tool: Tool;
  terrain: number; radiusPx: number;
  kind: string; scatter: boolean; density: number;
  lineType: LineType; level: LabelLevel;
  sel: Sel; hover: Sel;
  multi: SelObj[];               // two or more selected objects (then `sel` is null)
  marquee: { x0: number; y0: number; x1: number; y1: number } | null;
  locks: Omit<Layers, 'decor'>;                 // true = layer is locked (nothing in it can be selected, moved, placed or erased)
  autofill: boolean; forest: ForestKind;   // terrain brush also places matching sprites (forests as spitze Tannen, Laub- or Mischwald)
  city: CityOpts;                // settings of the city generator panel
  spriteQuery: string;           // search box of the sprite palette
  draft: { type: LineType; pts: [number, number][] } | null;
  cursor: [number, number] | null;
  layers: Layers;
  lod: boolean;                  // true: objects fade in/out with the zoom level
}
