// GENERATED from devices/automata/js/src/automata_dir.ts by tools/js-build.mjs - do not edit.
// Edit the TypeScript source and run tools/check.sh automata.

// devices/automata/js/src/dir_model.ts
var ORDER = [0, 1, 2, 7, -1, 3, 6, 5, 4];
function dirAt(x, y) {
  const c = Math.floor(x / 10);
  const r = Math.floor(y / 10);
  if (c < 0 || c > 2 || r < 0 || r > 2) return -1;
  return ORDER[r * 3 + c];
}

// devices/automata/js/src/automata_dir.ts
inlets = 1;
outlets = 1;
mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;
function paint() {
}
function onclick(x, y) {
  const k = dirAt(x, y);
  if (k >= 0) outlet(0, k);
}
