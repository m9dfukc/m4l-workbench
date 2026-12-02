// GENERATED from devices/automata/js/src/automata_state.ts by tools/js-build.mjs - do not edit.
// Edit the TypeScript source and run tools/check.sh automata.

// devices/automata/js/src/field_model.ts
var N = 160;
var CELLS = N * N;
var RING = 2;
function isRing(x, y) {
  return x < RING || y < RING || x >= N - RING || y >= N - RING;
}
var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function packField(f) {
  let s = "";
  for (let i = 0; i < CELLS; i += 6) {
    let v = 0;
    for (let b = 0; b < 6; b++) v = v * 2 + (i + b < CELLS && f[i + b] > 0.5 ? 1 : 0);
    s += B64[v];
  }
  return s;
}
function unpackField(s) {
  if (typeof s !== "string" || s.length !== Math.ceil(CELLS / 6)) return null;
  const f = new Float32Array(CELLS);
  for (let k = 0; k < s.length; k++) {
    const v = B64.indexOf(s[k]);
    if (v < 0) return null;
    for (let b = 0; b < 6; b++) if (k * 6 + b < CELLS) f[k * 6 + b] = v >> 5 - b & 1;
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (isRing(x, y)) f[y * N + x] = 1;
  return f;
}
function fieldFromClasses(c) {
  const f = new Float32Array(CELLS);
  for (let i = 0; i < CELLS; i++) f[i] = c[i] > 0.5 ? 1 : 0;
  return f;
}

// devices/automata/js/src/automata_state.ts
inlets = 1;
outlets = 2;
var keptBuf = null;
var waiting = null;
var pubBuf = null;
var headBuf = null;
var seedNo = 1;
var keepOn = 0;
var enabled = 0;
var holdOn = 0;
var playOn = 0;
var loads = 0;
var pending = null;
var echo = "";
function buffers(k, p, h) {
  keptBuf = new Buffer(String(k));
  pubBuf = new Buffer(String(p));
  headBuf = new Buffer(String(h));
  if (pending) applyKept(pending);
  pending = null;
}
function seed(n) {
  seedNo = Math.min(Math.max(Math.round(Number(n)) || 1, 1), 999);
}
function keep(v) {
  keepOn = Number(v) > 0 ? 1 : 0;
}
function keepenable(v) {
  enabled = Number(v) > 0 ? 1 : 0;
}
function hold(v) {
  const on = Number(v) > 0 ? 1 : 0;
  if (on && !holdOn) captureSoon();
  holdOn = on;
}
function playing(v) {
  const on = Number(v) > 0 ? 1 : 0;
  if (!on && playOn) captureSoon();
  playOn = on;
}
function keepnow() {
  captureSoon();
}
function captureSoon() {
  if (!enabled || !keepOn || !headBuf) return;
  if (waiting) waiting.cancel();
  let tries = 0;
  waiting = new Task(() => {
    tries += 1;
    const v = headBuf.peek(1, 12, 1);
    if ((typeof v === "number" ? v : v[0]) < 0.5 || tries > 10) {
      waiting.cancel();
      capture();
    }
  });
  waiting.interval = 60;
  waiting.repeat();
}
function capture() {
  if (!enabled || !keepOn || !pubBuf || !headBuf) return;
  const slot = headBuf.peek(1, 0, 1);
  const at = (typeof slot === "number" ? slot : slot[0]) * CELLS;
  const c = pubBuf.peek(1, at, CELLS);
  if (c.length !== CELLS || c[0] < 0.5) return;
  const d = new Dict();
  d.parse(JSON.stringify({ v: 1, seed: seedNo, bits: packField(fieldFromClasses(c)) }));
  echo = d.name;
  outlet(1, "dictionary", d.name);
}
function dictionary(name) {
  if (String(name) === echo) {
    echo = "";
    return;
  }
  if (!enabled || !keepOn) return;
  const d = new Dict(String(name));
  const bits = d.get("bits");
  const f = bits ? unpackField(String(bits)) : null;
  if (!f) return;
  if (keptBuf) applyKept(f);
  else pending = f;
}
function applyKept(f) {
  loads += 1;
  keptBuf.poke(loads % 2 + 1, 0, Array.from(f));
  outlet(0, "loadreq", loads);
}
