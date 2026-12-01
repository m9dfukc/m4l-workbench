// GENERATED from devices/tg/js/src/tg_c_alloc.ts by tools/js-build.mjs - do not edit.
// Edit the TypeScript source and run tools/check.sh tg.

// devices/tg/js/src/alloc_model.ts
var NodeAllocator = class {
  constructor(n = 8) {
    this.clock = 0;
    this.n = n;
    this.held = new Array(n).fill(false);
    this.pitch = new Array(n).fill(-1);
    this.stamp = new Array(n).fill(0);
  }
  /** A MIDI note as notein gives it: velocity 0 = note-off. Returns the messages to send, in order. */
  note(pitch, velocity) {
    const p = Math.round(Number(pitch));
    const v = Math.round(Number(velocity));
    if (!Number.isFinite(p) || !Number.isFinite(v)) return [];
    return v > 0 ? this.noteOn(p, Math.min(127, v)) : this.noteOff(p);
  }
  noteOn(p, v) {
    let k = this.held.indexOf(false);
    if (k < 0) {
      k = 0;
      for (let i = 1; i < this.n; i++) if (this.stamp[i] < this.stamp[k]) k = i;
    }
    this.held[k] = true;
    this.pitch[k] = p;
    this.stamp[k] = ++this.clock;
    return [[k + 1, p, v]];
  }
  noteOff(p) {
    let k = -1;
    for (let i = 0; i < this.n; i++) {
      if (this.held[i] && this.pitch[i] === p && (k < 0 || this.stamp[i] > this.stamp[k])) k = i;
    }
    if (k < 0) return [];
    this.held[k] = false;
    return [[k + 1, p, 0]];
  }
  /** Note-offs for every held node, lowest first. */
  allOff() {
    const out = [];
    for (let i = 0; i < this.n; i++) {
      if (!this.held[i]) continue;
      this.held[i] = false;
      out.push([i + 1, this.pitch[i], 0]);
    }
    return out;
  }
  /** The nodes held now (1-based), for tests and the probe. */
  heldNodes() {
    const out = [];
    for (let i = 0; i < this.n; i++) if (this.held[i]) out.push(i + 1);
    return out;
  }
};

// devices/tg/js/src/tg_c_alloc.ts
inlets = 1;
outlets = 1;
var alloc = new NodeAllocator(8);
function send(msgs) {
  for (const m of msgs) outlet(0, m);
}
send.local = 1;
function list(pitch, velocity) {
  send(alloc.note(Number(pitch), Number(velocity)));
}
function flush() {
  send(alloc.allOff());
}
