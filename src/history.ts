export interface Entry { undo(): void; redo(): void }
export class History {
  private u: Entry[] = []; private r: Entry[] = [];
  push(e: Entry) { this.u.push(e); this.r.length = 0; if (this.u.length > 300) this.u.shift(); }
  undo() { const e = this.u.pop(); if (e) { e.undo(); this.r.push(e); } return !!e; }
  redo() { const e = this.r.pop(); if (e) { e.redo(); this.u.push(e); } return !!e; }
  get canUndo() { return this.u.length > 0; } get canRedo() { return this.r.length > 0; }
  clear() { this.u.length = 0; this.r.length = 0; }
}
