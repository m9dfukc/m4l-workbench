# tg — display cost (displays round 3, 2026-12-01)

What tg's two `v8ui` displays cost per paint and per second, measured in standalone Max, and which cuts the
numbers supported. Live's re-check after round 2 (`live-test-2026-12-01.md` "Round 2") put the two
displays at about 18 points of one core in the Live process with Run on; with Run off they were idle.
Evidence markers as in `AGENTS.md`.

## Method

`devices/tg/test/paintprof/run_paintprof.sh <tag>` (standalone Max 9.2.1, NonRealTime driver, no sound,
Max quits itself; the repo's Max lock): the boxes of `tg A.amxd` (the shell when measured; now `tg.amxd`) without `plugout~`, plus a test-only gen~
(`pp_snap.genexpr`) that copies the engine's `tgstate` and `tgscope` every 50 ms of **audio** time into
capture buffers: 200 states in the default state, then 200 in a busy state (voices 1–4 on note values,
5–8 at FM 0.8–0.95, Macro X/Y 0.6 / 0.2). After DSP off the probe **replays** the 400 real engine states
into the device's buffers at 20 per second of wall time while the displays run their own timers with
their profilers on (`profile 1` / `profile 0`, off by default; the entries post `tg_prof <display> <json>`).
`summarize.py` reads `Max.log` into `build/tg/paintprof/<tag>/profile.{json,md}`.

Caveats:
- **Replay, not the render itself:** the NonRealTime driver renders on Max's main thread, where v8ui
  paints too, so paints during the render are starved and bunched. With DSP off the main thread is free,
  as in Live, where audio has its own thread. The states drawn are real engine states (200 of 200 distinct
  per phase).
- **Absolute fps** may differ from Live; the **per-paint times** and ms per second inside the scripts are
  what counts. They exclude what Live does with a repainted box afterwards (compositing the device view),
  which the scripts cannot see: the Live re-check is the judge of the total.
- **Clock:** `v8ui` in Max 9.2.1 has no `performance.now()`; `Date.now()` (1 ms) is used, averaged over
  about 100–200 paints per phase. Run-to-run noise: one run (`plainbars`) showed tick times of about 0.5 ms
  that the identical repeat (`plainbars2`) did not; decisions use runs whose primitive calibration (640
  squares, 2.9–3.1 ms in every run) agrees.
- The busy state's captured X/Y factors stayed 1.000 [measured: probe line "last factors"]: either Macro
  X/Y did not reach gen~ through the test patch's `route`, or the corner law gives about 1 at (0.6, 0.2).
  Sync and FM did change the states. [open, not needed for this table]

## Results [measured: `build/tg/paintprof/<tag>/profile.md`]

ms/s = time inside `paint()` plus the timer's tick (state read, ring read, change key) per second of wall
time; 10 ms/s = 1 % of one core.

| Display | Phase | before (round 2): paints/s, ms/paint, ms/s | after (round 3, `plainbars2`): paints/s, ms/paint, ms/s | change in ms/s |
|---|---|---|---|---|
| voices | default | 18.4, 1.92, **35.5** | 9.4, 1.50, **14.3** | −60 % |
| voices | busy | 19.7, 2.33, **46.0** | 10.0, 1.52, **15.4** | −67 % |
| scope | default | 20.0, 2.80, **56.0** | 14.9, 2.48, **37.2** | −34 % |
| scope | busy | 20.0, 3.30, **66.0** | 14.9, 2.59, **39.4** | −40 % |
| both | busy | **112** (≈ 11 % of a core) | **55** (≈ 5.5 %) | −51 % |

Ticks (state read, ring read of up to 640 frames by block `peek`, keys): ≤ 0.05 ms each, ≤ 0.8 ms/s —
not where the time goes. Paint sections (after): voices columns 0.58 ms, zones 0.46, heads 0.11; scope
header 0.58 ms (text), view 1.3–1.5 (dots), footer 0.17.

Primitive benchmark in a 160 × 157 `v8ui` (`tg_paintprof_img.js`, means of 60 paints, every run):
640 squares 2.9–3.1 ms, 80 squares 0.35–0.47 ms, 100 anti-aliased 1.5-px strokes 0.67–0.78 ms, the same as
rectangles 0.30–0.57 ms; an offscreen `MGraphics` + `Image` drawn with `image_surface_draw` **works in
Max 9.2.1's v8ui** (0.08–0.17 ms per draw; fade + 80 new squares + new `Image` + draw 0.65–0.85 ms).

## Decisions (rule: keep a change only if it takes about 30 % or more off that display's ms/s, or it is the frame rate)

| Change | Evidence | Kept |
|---|---|---|
| Voices: engine-driven redraws at **10 fps** (`FrameGate`, `fps` message; the timer still ticks 20 per second for reads and the sync flash; edits, hover, page changes repaint at once) | frame rate; before → `fpsonly`: 35.5 / 46.0 → 26.7 / 29.1 ms/s | yes |
| Scope at **15 fps** (`fps` message sets its timer) | frame rate (per-paint times rose at the lower rate in the same run, so the gain alone was 5–15 %) | yes |
| Scope: every other ring row drawn (`SCOPE_STRIDE` 2: 320 squares, the 27-ms trail keeps its extent) | `fpsonly` → `after`, both at 15 fps: 53.2 / 56.2 → 33.8 / 37.6 ms/s (−36 / −33 %) | yes |
| Voices: bars and their grid as plain rectangles (were rounded, radius 1) | `fpsonly` → `plainbars2`: paint 2.86 → 1.50 ms, columns 2.0 → 0.58 ms; 26.7 / 29.1 → 14.3 / 15.4 ms/s (−46 / −47 %) | yes |
| Voices: oscillator steps, risers and zone dashes as rectangles instead of strokes | `fpsonly` → `after`: 26.7 / 29.1 → 23.3 / 27.1 ms/s (−13 / −7 %) | no (reverted) |
| Scope: dots onto a cached offscreen image with a fade | gen~ writes about 1200 ring frames per 50 ms, so a cache does not cut the squares per frame below what `persist` and the stride already do; untested in Live's bundled Max 9.1.5 | no |
| Scope: header text as a cached image | about 0.5 of 2.5 ms per paint (≈ 20 %), under the bar, and the 9.1.5 risk above | no |

## What the Live re-check should look at

The displays' share in `ps` (in view minus out of view, Run on): these scripts now spend about 5.5 % of a
core in standalone Max (was about 11 %). If Live still shows much more than that, the rest is Live's own
work per repainted box; then the next lever is the frame rate (`fps` messages from the shell), not drawing.
Also: the scope's trail at half the dot density, the bars' square corners at 1×, and edits and hover still
feeling immediate at 10 fps.
