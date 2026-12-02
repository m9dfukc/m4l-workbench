// GENERATED from devices/automata/js/src/automata_image.ts by tools/js-build.mjs - do not edit.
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

// devices/automata/js/src/image_model.ts
var IMAGE_EXT = ["png", "jpg", "jpeg", "gif", "bmp", "tif", "tiff", "webp", "heic"];
var MAX_PIXELS = 4e7;
function fileName(path2) {
  const parts = String(path2).split(/[/:\\]/);
  return parts[parts.length - 1];
}
function isImageFile(path2) {
  const m = /\.([A-Za-z0-9]+)$/.exec(fileName(path2));
  return m !== null && IMAGE_EXT.indexOf(m[1].toLowerCase()) >= 0;
}
function isNoPath(path2) {
  const p = String(path2).trim();
  return p === "" || p === "<empty>" || p === "none";
}
function cellMeans(argb, w, h) {
  const out = new Float64Array(CELLS);
  for (let cy = 0; cy < N; cy++) {
    const y0 = Math.floor(cy * h / N);
    const y1 = Math.max(Math.floor((cy + 1) * h / N), y0 + 1);
    for (let cx = 0; cx < N; cx++) {
      const x0 = Math.floor(cx * w / N);
      const x1 = Math.max(Math.floor((cx + 1) * w / N), x0 + 1);
      let sum = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = 4 * (y * w + x);
          const a = argb[i] / 255;
          const l = 0.2126 * argb[i + 1] + 0.7152 * argb[i + 2] + 0.0722 * argb[i + 3];
          sum += l * a + 255 * (1 - a);
        }
      }
      out[cy * N + cx] = sum / ((y1 - y0) * (x1 - x0));
    }
  }
  return out;
}
function threshold(means) {
  const hist = new Float64Array(256);
  let total = 0;
  for (let i = 0; i < means.length; i++) {
    const b = Math.min(Math.max(Math.round(means[i]), 0), 255);
    hist[b]++;
    total += b;
  }
  let n0 = 0;
  let s0 = 0;
  let best = 0;
  let first = -1;
  let last = -1;
  for (let t = 0; t < 255; t++) {
    n0 += hist[t];
    s0 += t * hist[t];
    const n1 = means.length - n0;
    if (n0 === 0 || n1 === 0) continue;
    const d = s0 / n0 - (total - s0) / n1;
    const v = n0 * n1 * d * d;
    if (v > best * (1 + 1e-12)) {
      best = v;
      first = t;
    }
    if (v >= best * (1 - 1e-12)) last = t;
  }
  return first < 0 ? 127.5 : (first + last) / 2 + 0.5;
}
function fieldFromImage(argb, w, h) {
  const m = cellMeans(argb, w, h);
  const t = threshold(m);
  const f = new Float32Array(CELLS);
  for (let i = 0; i < CELLS; i++) f[i] = isRing(i % N, Math.floor(i / N)) || m[i] < t ? 1 : 0;
  return f;
}

// devices/automata/js/src/automata_image.ts
inlets = 1;
outlets = 2;
var SETTLE_MS = 1500;
var imgBuf = null;
var path = "";
var held = "";
var waitingPath = "";
var isReady = false;
var readyAt = 0;
var loads = 0;
var echo = "";
var settle = null;
var vals = {};
function buffers(name) {
  imgBuf = new Buffer(String(name));
}
function ready() {
  isReady = true;
  readyAt = Date.now();
  if (waitingPath) take(waitingPath, true);
  waitingPath = "";
}
function droppath(...a) {
  const p = a.map(String).join(" ");
  if (!isReady) {
    waitingPath = isNoPath(p) ? "" : p;
    return;
  }
  if (echo && p === echo) {
    echo = "";
    return;
  }
  echo = "";
  if (isNoPath(p)) {
    held = "";
    drop();
    return;
  }
  take(p, false);
}
function take(p, loading) {
  const f = isImageFile(p) && imgBuf ? readImage(p) : null;
  if (!f) {
    post("Automata 10: cannot read as an image: " + fileName(p) + "\n");
    if (loading) held = p;
    else restoreDrop();
    return;
  }
  path = p;
  held = p;
  loads += 1;
  imgBuf.poke(loads % 2 + 1, 0, Array.from(f));
  outlet(0, "imgreq", loads);
}
function restoreDrop() {
  if (held) {
    echo = held;
    outlet(1, "set", held);
  } else outlet(1, "clear");
}
function drop() {
  if (!path) return;
  path = "";
  outlet(0, "imgreq", 0);
}
function changed(name, v) {
  const old = vals[name];
  vals[name] = Number(v);
  if (!isReady || old === void 0 || old === Number(v) || !held) return;
  if (Date.now() - readyAt < SETTLE_MS) {
    if (!path) return;
    if (settle) settle.cancel();
    settle = new Task(again);
    settle.schedule(100);
    return;
  }
  held = "";
  drop();
  outlet(1, "clear");
}
function again() {
  if (!path) return;
  loads += 2;
  outlet(0, "imgreq", loads);
}
function seed(v) {
  changed("seed", v);
}
function gap(v) {
  changed("gap", v);
}
function pattern(v) {
  changed("pattern", v);
}
function readImage(p) {
  let mat = null;
  try {
    let w = 0;
    let h = 0;
    try {
      const im = new Image(p);
      w = im.size ? im.size[0] | 0 : 0;
      h = im.size ? im.size[1] | 0 : 0;
      if (w > 0 && h > 0 && w * h <= MAX_PIXELS) {
        mat = new JitterMatrix(4, "char", w, h);
        im.tonamedmatrix(mat.name);
      }
    } catch (e) {
      mat = null;
    }
    if (w * h > MAX_PIXELS) return null;
    if (!mat) {
      mat = new JitterMatrix(4, "char", 1, 1);
      mat.adapt = 1;
      mat.importmovie(p);
      const d = mat.dim;
      w = d[0] | 0;
      h = d[1] | 0;
      if (w < 2 || h < 2 || w * h > MAX_PIXELS) return null;
    }
    const a = new Uint8Array(w * h * 4);
    mat.copymatrixtoarray(a);
    return fieldFromImage(a, w, h);
  } catch (e) {
    error("automata_image: " + String(e) + "\n");
    return null;
  } finally {
    if (mat) mat.freepeer();
  }
}
function notifydeleted() {
  if (settle) settle.cancel();
}
