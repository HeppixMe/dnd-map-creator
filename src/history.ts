export interface Entry { undo(): void; redo(): void; bytes?: number }
export class History {
  private u: Entry[] = []; private r: Entry[] = [];
  /** Total memory cap: big terrain strokes keep full chunk copies, so old entries are dropped by weight too. */
  private static MAX_BYTES = 256e6;
  private weight() { return this.u.reduce((n, e) => n + (e.bytes ?? 0), 0); }
  push(e: Entry) {
    this.u.push(e); this.r.length = 0;
    while (this.u.length > 1 && (this.u.length > 300 || this.weight() > History.MAX_BYTES)) this.u.shift();
  }
  undo() { const e = this.u.pop(); if (e) { e.undo(); this.r.push(e); } return !!e; }
  redo() { const e = this.r.pop(); if (e) { e.redo(); this.u.push(e); } return !!e; }
  get canUndo() { return this.u.length > 0; } get canRedo() { return this.r.length > 0; }
  clear() { this.u.length = 0; this.r.length = 0; }
}
