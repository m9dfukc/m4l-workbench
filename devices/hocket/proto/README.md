# Hocket prototypes

A concept is a folder here with three files. The frame (`frame/`) does the rest: page, transport, audio,
limiter, theme, offline render, checks. Copy `_template/` to start; `_kit/` shows every control once.

## Commands (from the repo root)

```
node devices/hocket/proto/build.mjs <concept>                     # type check + one file: <concept>/index.html
node devices/hocket/proto/render.mjs <concept> build/hocket/x.wav --bars 8 --bpm 120 [--scene name]
     [--set id=value] [--root 2] [--scale "Dorian"] [--held 60,64,67] [--raw] [--float]   # WAV + x.json (event log)
node --test devices/hocket/proto/<concept>/*.test.ts
node devices/hocket/proto/shoot.mjs devices/hocket/proto/<concept>/index.html build/hocket/a.png \
     --w <face width> --h 169 --scale 1 --theme dark --query "face=1&scene=default&t=6.1"
```

Page queries: `theme=dark|light`, `scene=<name>`, `t=<beats>` (frozen, exact engine state), `face=1` (face only),
`font=live` (checks your text widths with Max's real Ableton Sans; works in `shoot.mjs` only).
`render.mjs` exits 1 when a check fails: scale, grid, valid notes, your `core.check`, "engine plays the pattern",
exact onset sample, loop length (compares two loops), non-finite samples.

## The three files (interfaces: `frame/types.ts`)

- **`core.ts` → `core: Core<S, C, M>`**: pure logic. `S` = what the user edits (plain JSON). `compile(S)` makes
  tables `C`. `step(C, k, emit)` emits the notes that start in grid step `k`. `grid` and `loop` are in beats.
  Also here: `params` (Live parameters), `scenes` (presets and screenshots), `check` (your own rule, on one loop).
  Make `step` depend only on `C` and `k`, so v8 can fill a table ahead for gen~. If you need history, use
  `memory`; the frame replays it on a jump. Random numbers: `rng(seed)` from `frame/util.ts`.
- **`dsp.ts` → `dsp: DspDef`**: `noteOn` (called at the exact sample) and `process(L, R, i0, i1, beat, inc)`,
  a plain sample loop. `display(out)` gives a few floats to the face.
- **`face.ts` → `face: Face<S, C, U>`**: `width`, `page` texts, `draw(k, v)`, optional `mouse(e, v)`.

Pitch: emit `degree` (0 = root near Live's C2) and `octave`, or `midi` for held notes. Root and scale come from
the transport bar, as from Live's Set. Voices are numbered from 0.

## The face

- `draw` runs after every change and at most 30 times a second. It must give the same picture for the same `v`.
  Use `v.step >= 0` to know that the song moves (`v.playing` is false in frozen scenes).
- Read `v.s, v.c, v.p, v.beat, v.step, v.loop, v.notes` (one whole loop), `v.voices`, `v.disp`.
  Change things with `v.set(id, value)` and `v.edit(s => ...)` (`s` is a copy). Every `edit` can be undone with Cmd-Z / Ctrl-Z
  (Shift-Cmd-Z: redo), one step per gesture, as Live's own undo does in the real device; parameters are not in this history.
- Drawing a control makes it clickable: `k.dial, tinyDial, number, slider, toggle, button, tabs, menu`.
  Own areas: `k.zone({ id, x, y, w, h, title, text, down, drag, up, dbl, move })`; later ones lie on top.
  Clicks outside all zones go to `face.mouse`. You may ignore the kit's controls and use `mouse` alone.
- A control takes a parameter id or `{ def, get, set }` for a value inside your state (give each its own `def.id`).
- Crisp lines: `k.rect, rects, hline, vline, frame, well, panel, section`. Others: `poly, fillPoly, circle, arc, text`.
  Colours: `k.t.*`; mix with `k.mix(a, b, t)`; dim by mixing, not by alpha.

## What Max does not have: do not use

- mgraphics (the face): no clip (the refpage of `jit.mgraphics` lists no such method [sourced]): leave a margin or
  paint the frame over the overflow. No filters, blur, shadows, blend modes, conic gradients, per-pixel access.
  No CSS, no DOM in the face. Use fills, strokes, arcs, text, simple gradients, alpha. Merge shapes into one path.
- v8 (the core): no DOM, timers, `Date`, `Math.random`. The build stops on these.
- gen~ (the dsp): no allocation in `process`, no FFT, no recursion, no feedback between voices; fixed arrays with
  one value per voice, helpers with gen~ names (`clip, mix, wrap, t60, fixdenorm, smoothK`).
- Keyboard shortcuts in the face, cursor shapes, right click, mouse wheel. Nothing may depend on hover alone.

## Sound

Chain: dsp → −12 dB → limiter (5 ms lookahead, −3 dBFS) → volume (starts at −6 dB). Bad samples become 0 and show
in red. The page starts silent and needs a click on Play; the first start fades in over 0.6 s. Aim for raw peaks of
−6 to 0 dB in `render.mjs`; the limiter should read 0 dB. The WAV is 5 ms late (limiter), event times are not.

## Scripting with `shoot.mjs --eval`

`HK.goto(beat)`, `HK.set(id, v)`, `HK.scene(name)`, `HK.host({ bpm, root, scaleName, held })`, `HK.view`, `HK.info()`, `HK.undo()`, `HK.redo()`,
`await HK.hover(x, y)`, `HK.click(x, y, { shiftKey })`, `HK.dbl(x, y)`, `HK.drag(x0, y0, x1, y1)` in face pixels.
`await HK.selfTest(3)` renders through the real AudioWorklet into memory, without sound. **Do not click Play in a
script:** in headless Chromium the click really starts the (muted) audio. Use `goto` and `selfTest`.
