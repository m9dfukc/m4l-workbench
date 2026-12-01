# tg — earlier variants (legacy)

Two experiments on the idea of Tangled Geometry (`../tg.amxd`), moved here on 2026-12-01 (user) so the
device folder holds only Tangled Geometry. They are **frozen**: nothing here is rebuilt by
`tools/check.sh tg`, and the main device's changes do not reach them.

- **`tg B.amxd` "Step"** (instrument, engine `tg_b.gendsp`): [`../docs/variant-b.md`](../docs/variant-b.md).
  Its idea continues as a device of its own, [`devices/hocket/`](../../hocket/TODO.md).
- **`tg D.amxd` "Guest"** (audio effect, engine `tg_d.gendsp`, displays `tg_d_voices.js`, `tg_d_scope.js`):
  [`../docs/variant-d.md`](../docs/variant-d.md).

## Loading

Add this folder (`devices/tg/_legacy/`) to Live's Places and drag a device onto a track. Everything a
device loads lies flat beside it: its engine, and **copies** of the shared displays and painters
(`tg_voices.js`, `tg_scope.js`, `tg_paint_*.js`), taken from the main device's build of 2026-12-01 (face
revision 3; the new behaviour there is switched on only by messages these shells never send). A Live Set
that used `tg B.amxd` or `tg D.amxd` from `devices/tg/` must be pointed here (Live asks for the missing
device, or drag it in again).

## What else is here (frozen, paths adjusted to this folder)

| Folder | Content |
|---|---|
| `gen/` | `tg_b.genexpr`, `tg_d.genexpr`, a copy of `lib/tg_reverb.genexpr`: the sources of the two `.gendsp` (regenerate by hand: gencheck `--write-gendsp`, with the library inlined as `tools/gen_inline.py` does) |
| `scripts/` | the generators `bootstrap_shell_b.py`, `bootstrap_shell_d.py` and the frozen v0.1 generator they build on (`bootstrap_shell_v01.py`); the checks `check_shell_b.py`, `check_shell_d.py`, `check_shell_v01.py` (run them directly: `python3 devices/tg/_legacy/scripts/check_shell_b.py`) |
| `js/` | D's display sources `tg_d_voices.ts`, `tg_d_scope.ts`, `guest_model.ts` and their test, as an archive: they import the main device's modules in `../js/src/` as of 2026-12-01 and are no longer built |
| `test/` | the host tests `host/run_b.sh`, `run_d.sh`, `export_d.sh` (with a copy of the host harness `render.cpp` of face revision 2), the smoke tests `smoke_b/`, `smoke_d/` with the frozen v0.1 smoke machinery in `smoke/`, the preview renders `preview/` |
