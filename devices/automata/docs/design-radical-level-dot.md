# Automata 10, radical face: the output meter (design study r4, 2026-12-02)

The decision on the radical face's output meter: a level dot was proposed and dropped. The two meter bars
stay and turn red only when the output clips. Evidence markers are as in `AGENTS.md`. Everything here is
**[code]**: drawn by a generator, not yet built, not yet seen in Max or Live.

## What was decided (user, 2026-12-02)

- **Base face: r3's V5 plus V3's settings symbol** (G39). The small sliders glyph replaces "…" at the
  bottom right, in the extra-word slot (+88) of band 9. It is our own vector: 1-px strokes on pixel
  centres, ink in the capitals' rows +4 … +10, 9 px clear of the meter's 0 dB end mark. Its place does not
  change, because the meter row stays.
- **The level dot was proposed and dropped.** The user's idea: a small dot after the Out value, whose
  brightness follows the level through green, yellow and red. Claude drew variants for it (one dot, yellow
  meaning "the limiter is working", two dots for L/R, a dot plus the bars, a ring for the limiter). The
  user decided against the dot before the variants were shown. Nothing of it is kept.
- **Kept: r2's two meter bars** (`design-system-radical.md` §4.7): 2-px bars on the x-height, −60 dB at
  the column's left edge, 0 dB at the value edge, a 1-px end mark in the label tone. They stay monochrome
  in the value tone. **They turn red only when the output clips.**

## When the bars turn red

- **Where clipping is detected:** at the workbench's safety clip, the last stage after the limiter
  (`fixnan` / `clip`, `.claude/rules/gen.md`). The limiter itself has a ceiling of −1 dBFS
  (`prototypes-round4.md`), so a loud signal at the ceiling is *not* clipping. It shows as bars that
  nearly reach the end mark (state "loud").
- **The signal:** gen~ raises a flag when a sample reaches the safety clip. The display shows red for
  **1.5 s** after the last clipped sample, so that a single clipped sample is still seen
  [hypothesis: hold time to be judged in Live].
- **Per channel:** only the bar of the channel that clipped turns red. The limiter is linked, so in
  practice both bars usually turn red together.
- **What red means:** only that samples were cut off at the output. Raising Out above the limiter's
  ceiling can cause it, if Out sits after the limiter [open: the order of Out and the limiter in the
  engine].

## The red, per theme

Live's own meter red is `#ff0a0a`. It is the same in all 18 Live 12 themes [measured: `<StandardVuMeter>`
in `/Applications/Ableton Live 12 Suite.app/Contents/App-Resources/Themes/*.ask`, Live 12.4.16].

| Theme | Background | Clip red | Contrast to background | Note |
|---|---|---|---|---|
| dark | `#363636` | `#ff0a0a` (Live's) | 3.05 : 1 | Live's red holds |
| light | `#a5a5a5` | `#b40000` (proposal) | 2.90 : 1 | Live's red would be only 1.61 : 1 here |

The light theme needs a darker red because Live draws its own meters on a dark meter background
(`#242424` in the light theme), never on the light grey surface. The same files confirm the device
backgrounds r2 assumed: `SurfaceBackground` is `#a5a5a5` (Default Light Neutral Medium) and `#363636`
(Default Dark Neutral Medium). This settles §8.3 check 5 of `design-system-radical.md`, for the
default themes.

## The amended colour rule

Change to `design-system-radical.md` §3 and rule 8 of §6:

> The face has one accent and one alarm colour. **Orange** marks only the readout window. **Red** marks
> only one thing: the output meter's bars after the safety clip has cut samples (`#ff0a0a` in the dark
> theme, `#b40000` in the light theme, held for 1.5 s). Red never appears on text, values, labels, the
> end mark, the picture or any other control. No other meter state gets a colour: no green, no yellow,
> no gain-reduction colour.

## Building it

- A painter draws the bars, not `live.meter~`: `live.meter~` has its own colour zones (cold, warm, hot,
  overload) and draws its own gradient.
- The level and the clip flag reach the painter like tg's displays get theirs: gen~ writes peak L, peak R
  and the clip flag into a small `buffer~`, and the painter reads it on a timer [code: tg's `buffer~`
  displays, `devices/tg/docs/display-cost.md`].
- The bars are two plain rectangles, so they cost very little next to the picture
  (`display-probe.md`) [hypothesis].
- **Check in Live:** whether `#b40000` reads as red on the light theme at 100 % zoom, and whether 1.5 s
  is the right hold time.

## Files (local, gitignored)

All under `build/automata/design/r4-radical/`:

| File | What |
|---|---|
| `make_r4.py` | the generator. From the repo root: `UV_CACHE_DIR=.uv-cache uv run --project tools python build/automata/design/r4-radical/make_r4.py`. It runs r2's grid check on every render and checks the glyphs (§ above) |
| `r2base.py` | r2's base module (tokens, canvas, components), copied from r3 with the folder path updated to `devices/automata` |
| `png/face-{normal,loud,clip}-{light,dark}.png` | the face at 1× in three states |
| `png/face-{normal,loud,clip}-crop-2x-{light,dark}.png` | a true 2× render of both text columns |
| `manifest.json` | the list for the chat (German titles and captions) |
