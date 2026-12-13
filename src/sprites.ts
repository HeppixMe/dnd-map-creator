// Sprite registry. Art: Kenney "RTS Pack: Medieval" (CC0) plus own mountain sprites
// (tools/make_mountains.py), see ASSETS.md.
// Images are tightly cropped from the Retina PNGs; w/h are the source pixel size,
// `k` converts source pixels to world units, minZoom/maxZoom is the visible zoom range.
export interface SpriteKind {
  id: string; label: string; w: number; h: number; k: number;
  minZoom: number; maxZoom: number; img: HTMLImageElement;
}
const def = (id: string, label: string, w: number, h: number, k: number, minZoom: number, maxZoom: number): SpriteKind => {
  const img = new Image(); img.src = `${import.meta.env.BASE_URL}sprites/${id}.png`;
  return { id, label, w, h, k, minZoom, maxZoom, img };
};
export const SPRITES: SpriteKind[] = [
  def('mountain', 'Berg', 166, 132, 0.8, 0, 3),
  def('range', 'Gebirgskette', 310, 162, 0.9, 0, 1.5),
  def('crag', 'Felsmassiv', 76, 70, 1.3, 0, 2),
  def('rock', 'Fels', 76, 70, 0.4, 0.8, 99),
  def('tree', 'Laubbaum', 38, 92, 0.5, 0.4, 99),
  def('pine', 'Nadelbaum', 53, 96, 0.5, 0.4, 99),
  def('bush', 'Busch', 40, 46, 0.5, 1.2, 99),
  def('town', 'Dorf (Symbol)', 104, 96, 1.2, 0, 1.2),
  def('castle', 'Burg', 120, 76, 1.0, 0, 99),
  def('tower', 'Turm', 88, 84, 0.5, 0.5, 99),
  def('walls', 'Stadtmauer', 120, 76, 0.5, 0.8, 99),
  def('church', 'Kirche', 88, 72, 0.5, 1.0, 99),
  def('windmill', 'Windmühle', 125, 125, 0.35, 0.8, 99),
  def('house', 'Haus', 88, 120, 0.4, 1.2, 99),
  def('cottage', 'Kate', 88, 96, 0.4, 1.2, 99),
  def('barn', 'Scheune', 112, 120, 0.4, 1.2, 99),
];
export const spriteById = (id: string) => SPRITES.find(s => s.id === id)!;
export const worldSize = (k: SpriteKind, scale: number) => ({ w: k.w * k.k * scale, h: k.h * k.k * scale });
