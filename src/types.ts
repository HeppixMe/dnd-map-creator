import type { LineType } from './doc';
import type { Sel } from './render';

export type Tool = 'select' | 'pan' | 'brush' | 'sprite' | 'line' | 'label' | 'erase';

export const LABEL_LEVELS = {
  kontinent: { name: 'Kontinent', size: 420, minZoom: 0, maxZoom: 0.25 },
  region: { name: 'Region', size: 120, minZoom: 0.1, maxZoom: 1.2 },
  ort: { name: 'Ort', size: 28, minZoom: 0.5, maxZoom: 99 },
} as const;
export type LabelLevel = keyof typeof LABEL_LEVELS;

export interface Layers { terrain: boolean; lines: boolean; sprites: boolean; labels: boolean }

export interface UIState {
  tool: Tool;
  terrain: number; radiusPx: number;
  kind: string; scatter: boolean;
  lineType: LineType; level: LabelLevel;
  sel: Sel; hover: Sel;
  draft: { type: LineType; pts: [number, number][] } | null;
  cursor: [number, number] | null;
  layers: Layers;
  lod: boolean;                  // true: objects fade in/out with the zoom level
}
