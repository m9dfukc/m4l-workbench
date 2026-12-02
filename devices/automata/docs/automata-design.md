# Automata 10 — design of the first sketch

The plan for the first device, `Automata 10.amxd` (the classical one). What the user decided is in
`evaluation-2026-12-02.md` (U1–U12, V1–V8, G1–G75) and is not repeated here. This document settles the
technical points that were left open.

**State:** checked by Gemini five times (§11). Tests in Live: t1–t9 (`testlog/automata/2026-12-02.md`, local); since t4 it
compiles on Live's own Max 9.1.5 [measured: t4]. The state after t4 (G64–G66: Place, Drift as default, brush size with the
mouse, Rate 1/2T) passes 169 engine checks, as translated text and as the C++ that standalone Max 9.2.1 exports [measured:
`test/host/check_engine.py`, with and without `--export`], and the smoke test in Max 9.2.1 [measured:
`test/smoke/run_smoke.sh`]. t5 ran it in Live: "all fine so far" (user).

**State after t9 (G67–G75):** Size transposes, image as start picture, Pump, Boom, Cell Size. 317 engine checks
pass on the translated text and on the C++ that standalone Max 9.2.1 exports [measured: `test/host/check_engine.py`, with and
without `--export`]. The smoke test in Max 9.2.1 passes [measured: `test/smoke/run_smoke.sh`]: no console errors; an image read
from a PNG file starts the automaton, also after Reseed. Its recording is full before the controls move, so it shows the
sound at the defaults only; the sound of Pump and Boom is checked in the exported code, not in the patch. It has run in Live (t6; with G73 and G74: t8, "much better now"; with Cell Size, G75: t9, "everything works", user), on Max 9.1.5 [measured: Live's `Log.txt`, sessions from 23:15 and 23:49; t6 also in the test log].

**After t9, before the freeze (2026-12-03):** Reseed In is a hit for Pump and Boom (it never was), images read through `importmovie` are held to the size limit, info texts. 320 engine checks pass on the translated text [measured: `check_engine.py`]; not exported, not run in Max or Live.

**Markers** as in `AGENTS.md`. **[measured: probe]** = `display-probe.md`. **[measured: r3 / r3b / r4]** =
the Python model (`prototypes-round3.md`, `prototypes-round4.md`), not Max. **[bench, C]** / **[bench, not Max]** = timing of the
translated text on this machine (`build/automata/bench.py`: windows of 16, 64 and 160 pixels, Cell 1, 32 generations a second), not Max. A point without a marker is a
proposal.

**Words.** *Pixel*: 1 of 160 × 160; *cell*: 1, 2, 4 or 8 pixels wide (Cell Size, §2b; §1–§4 describe Cell 1, where both are the same). *Field*: all cells. *Generation*: one step of the automaton. *Snapshot*: the
generation that the sound reads until the next one is taken. *Window*: the rectangle of pixels you hear.

## 1. The idea in five lines

1. The automaton runs inside gen~ and makes a new generation at every tick of the **Rate** clock.
2. At every tick the engine also takes a snapshot: the sound now reads this generation (a fast clock is thinned out).
3. The window's cells in that snapshot become a wavetable (row by row).
4. The wavetable is played at the Pitch (Key) or at one cell per sample (Size).
5. The result goes through Drive, a limiter and Out.

```
 Rate clock ──► field (3 channels) ──► publish ──► buffer~ ──► v8ui picture
                     │ age per cell
 every tick ───► snapshot of the field + exposure per cell
                     │ window, Age, Expo
                     ▼
              table A / table B (fade 5 ms) ──► read L / R ──► DC blocker ──► Drive ──► limiter
                                                                                          │
                                                                              Pump (gain, only down)
                                                                                          │
                    plugout~ ◄── safety clip ◄── Out ◄── Boom limiter ◄── + Boom ◄────────┘
```

## 2. Field and seed

| Point | Decision |
|---|---|
| Size and border | 160 × 160; the outer two rings are alive and never change (`fixA2`) [measured: the probe's engine, not `automata.genexpr`, bit-exact in gen~: `build/automata/display-probe/r7/summary.md`] |
| Rule | `next = cur ? (sum >= surv or ref) : not ref`; Dir 8 steps, Surv 5–8. Whole numbers hold over 0.1 to each side; between them each generation takes the lower or the upper number by a chance from a random row that starts from Seed (G63). From 5 to 6 the chance is 1 − (1 − f)³ |
| Step | One whole generation in one sample. In C about 50 µs; gen~ perhaps 3 × that, about 11 % of a 64-sample vector [bench, not Max] |
| Seed picture | Dead lines on an alive ground. Gap 2–100 cells, default 27. Pattern: Grid or Lines (rows only), each with uneven gaps (Gap × 2^−0.5 … 2^0.5) or Even; with Even, Seed shifts the lines. **gen~ builds it itself** from Seed (1–999), so it is there on the first sample, also in Freeze and Export. The random numbers are exact, so a seed gives the same picture on every machine |
| Warm-up | None. The start picture with its ring is meant to be seen (U10) |
| Three channels | The newest generation, the one the sound reads, and the one being written. A snapshot only changes which channel the sound reads; nothing is copied |
| Who writes a whole field | gen~: the seed picture, a dropped image (§9b), or a kept picture from `buffer~ ---cakept @samps 25600 2` (§9). It happens at once, not at the next tick: Reseed must feel direct. It cannot click, because the sound reads tables that fade |
| Guard | A ring cell must be alive. If it reads dead (first sample, audio restart), gen~ builds a picture again, at most ten times a second |
| Changing Seed, Gap or Pattern | Restarts at once if the setting Restart on Seed is on (default; G48), at most 25 times a second; the last value always counts. Off: the next **Reseed** uses them. The shell sends one `reseed` after all parameters are restored at load |
| Drawing | The picture's script sends a stroke as `drawval`, `drawa`, `drawb` (cells), then `drawreq`, at most every 12 ms. gen~ sets every cell that the square brush touches on the way, in the newest generation and in the one that is heard, so it sounds at once, in Hold too. The ring stays. The work is bounded by the stroke's bounding box: at most 340 µs [bench, C] |
| Restart on Play (off by default) | gen~ rebuilds the seed picture at transport start and at a backwards jump of the song position, which is what a loop does (G46). Not while Hold is on. Like every restart it also restarts the free clock and the exposure, and it starts from the image if one is set (§9b) |

### 2b. Cell Size (G75)

| Point | Decision |
|---|---|
| Setting | 1, 2, 4 or 8 pixels per cell, default 1, stored only, in the settings view. The picture stays 160 × 160 pixels; the automaton runs on n = 160, 80, 40, 20 cells per side |
| Units | Window X Y W H, Gap and Brush stay in pixels, so no range changes. Gap / Cell cells, at least 2. The brush and the stroke are divided by the cell size and drawn in whole cells |
| Sound | The wave is read pixel by pixel as before: a cell lasts Cell samples and every row repeats Cell times. So the pitch in Key and in Size does not change; the sound gets darker (brightness of a 16 × 16 window in Size, mean of 8 seeds: 8.1, 6.7, 3.4, 3.0 kHz) [measured: `build/automata/design/cellsize/sound_ring.py`, model, with the device's ring]. Reading cells would raise the pitch in Size by two octaves per doubling. Smooth still works from pixel to pixel |
| Small windows | A window inside one cell is silent. Below about two cells it often is |
| Ring | Two cells at 1 pixel as drawn (U10, fixA2), one cell from 2 pixels on (the rule reads only one ring): 2, 2, 4, 8 pixels |
| Liveliness | Cell 8 (20 × 20 cells) never stood still in 20 seeds, but repeated within 200 steps in 9 of 20; Cell 2 and 4 (20 seeds) and Cell 1 (6 seeds) never did [measured: `model.py` there; Survival 6, Dir NW, Gap 27] |
| Engine | The cells lie in the corner of the 160 × 160 arrays; a pixel is cell floor(x / Cell), floor(y / Cell). A change of Cell restarts from the start picture (also with On Seed off) and rewrites the ring in all three channels. An image is scaled to the cells: a cell is alive if at least half of its pixels are. Exposure counts every cell once. Cell 1 is bit-identical to before [measured: `build/automata/dyn/cellbase.py`, sound and picture] |

## 3. Clock

| Point | Decision |
|---|---|
| Song position | tg's method: whole beats from `plugsync~`, the fraction from `plugphasor~` [measured: tg, host and Live] |
| Rate, synced | In order of length: 1/1, 1/2D, 1/1T, 1/2, 1/4D, 1/2T, 1/4, 1/8D, 1/4T, 1/8, 1/16D, 1/8T, 1/16 (default), 1/32D, 1/16T, 1/32, 1/64D, 1/32T, 1/64. The order is fixed once a version is out |
| Rate, free | 0.25 … 128 Hz, exponent 4.5 (close to logarithmic); default 8 Hz |
| Tick, synced | When the position crosses a multiple of the division. After a jump only if it lands on the grid |
| Transport stopped | Synced clocks run on at the last tempo, so the picture and the sound stay alive |
| Notes | Rate Mode Notes: one step and one snapshot per note-on; chords within one audio vector count once |
| Odd values from the host | Tempo held to 20–999 BPM, a position that is no number counts as 0; without a usable tempo it runs at 120 BPM |
| Snapshots when Rate is fast | Every 2nd, 4th, 8th … tick, so that snapshots stay at or below 6 per beat (Sync) or 12 per second (Free). In Sync the grid comes from the song position, so a jump keeps it on the beat. Round 4 proposed 8 per second; that would cut the default 1/16 in half above 120 BPM |
| Reseed In, Hold In, Step In | Schmitt triggers for an LFO: on from 0.6, off from 0.4. Reseed In restarts on the rising edge (at most 25 a second), Step In steps on it while the picture stands, Hold In is a gate. A value that is high from the start triggers nothing |
| Hold | The field stands, notes still set the pitch (G58). The clock goes on: snapshots are still taken and exposure still grows |
| Step | Only while Hold is on: one generation and a snapshot at once |
| Reseed, restart | Also take a snapshot at once |

## 4. From the snapshot to the wave

| Point | Decision |
|---|---|
| Snapshot | The whole field with the age of every cell. A drag therefore sounds at once, also between two snapshots |
| Age (1–32 generations, 1 = Off; default Off) | A cell's loudness grows over its first K generations: `w = min(age / K, 1)`. Cell value `2 w − 1`, dead = −1. At K = 1 this is the plain ±1 wave, so there is no jump when Age is switched on. Seed cells start at age 1, ring cells always count as old |
| Expo (0–16 snapshots, 0 = Off; default **Off**) | Counts for how many snapshots a cell has been inside the window; a cell that leaves goes back to 0. Value × `min(count / K, 1)`. While it is on, a jump to a new place is silent until the next snapshot: that is the effect. While Expo is off, the cells are counted only in windows up to 4096 pixels (work); a larger window is therefore silent for a moment when Expo is switched on |
| Offset | The window's mean is taken off before the exposure is applied, and the rest afterwards. So a patch of equal cells is silent, and a window change does not thump |
| Table | Up to the whole field, 160 × 160 = 25,600 cells. Rebuilt on a new snapshot, a new window, a drawn stroke, or a new Age or Expo value. Two tables; a rebuild fills the silent one and fades over 5 ms. It waits 64 samples after a step, so that the two do not add up: the peak of a 64-sample vector stays at 200–270 µs at windows of 16, 64 and 160 pixels [bench, C]. A request during a fade waits for its end, so a drag updates at most every 5 ms. A development switch sets another length for snapshots only |
| Smooth (0–100 %, default 100 %) | 0 % = hard steps. 100 % = a straight line from cell to cell (the model's sound). In between, the line takes the middle part of each cell, so it does not shift the wave. No effect in Size at C1 (after a transposition until the next table); it works there at every other pitch |
| Key | Phase runs at the pitch; the window's size changes the timbre only |
| Size | One cell per sample at Pitch C1 (36), counted in whole cells: pitch = sample rate / cells, as in the web version (G3). So it is higher at 96 kHz; that is intended. Every other Pitch, and MIDI notes, transpose it by semitones (G67) |
| Notes | A note goes straight to gen~ and sets the pitch; it never writes to the Pitch dial (undo). Moving the dial sets it too. Note-offs and pitch bend are ignored. The last of the two wins; there is no on/off. Default MIDI 36 = 65.4 Hz, which Live calls C1 (the model calls it C2) |
| Width (0–100 %), Stereo (settings) | **Shift:** the sides read the table up to 0.4 of a turn apart. **Mirror:** right reads it backwards, faded in with equal power; same spectrum as left. **Drift** (default): the distance swings slowly by up to a quarter turn, at most 0.15 Hz and about ±5 cents per side. **Place:** Drift, led by the middle of the window: to the left or right the other side is turned down by up to 75 % (after the limiter, so that Drive and the limiter stay even), up = all of the drift, down = almost none (the cube of the height, because a distance of a few cells is already wide); the pan is smoothed over 40 ms, the depth over 250 ms, because a faster change of the distance bends the pitch (Gemini). **Cross** (Columns in t3): right reads the window column by column; in a wide window that sounds higher, because the columns are shorter than the rows (t3). A strip one cell thick is read backwards, as Mirror does |
| DC blocker | 10 Hz, per channel |

## 5. Output

Order: **fixed trim −12 dB → Drive (0 … +24 dB, default 0) → limiter → Pump → Place → + Boom → Boom's limiter (§5b) → Out (−70 … 0 dB, default 0) →
`fixnan`, `fixdenorm`, clip ±1**.

| Point | Decision | Reason |
|---|---|---|
| Trim | −12 dB instead of round 4's −18 dB | The limiter starts to work 6 dB earlier on the Drive dial; the loudness at the default is the same |
| Limiter | Both channels share one gain. Ceiling −1 dBFS, hard knee, 50 ms hold, then release 100 ms, no delay | round 4. The hold keeps low notes from pumping: at 5 dB of reduction the gain moves by about 0.25–0.44 dB [measured: `check_engine.py`]; the model's figures without hold (0.3–1.2 dB) have no saved run |
| Attack | **Immediate**: the gain drops on the sample that needs it | With 0.2 ms, round 4 saw 0.4 % of samples clipped on a 128 × 1 strip. An immediate attack cannot overshoot. Cost: a little more distortion on the first sample of a peak, on a wave that is already square. [measured: check_engine: peaks −1.0 dBFS at 0 and at 0.3 ms: with Boom's limiter behind it, a slower attack no longer clips, so trying `limatt` by ear also hears that limiter] |
| Out after the limiter | It only turns down | So Out cannot cause clipping, and the missing meter (G44) hides nothing |
| Colour (tanh) | A development switch, off | The limiter's character is tuned by ear (G16) |

### 5b. Pump and Boom (G72)

The sound is a steady drone, so there is nothing to shape: the dynamics come from inside, from the steps of the picture.

| Point | Decision |
|---|---|
| Hit (armed) | The same ticks that take a snapshot, thinned by a power of two so that they stay at or below 2 per beat (Sync) or 4 per second (Free); Notes: every note. In Sync on the song position's grid. Also Reseed, Reseed In, Restart on Play, an image, Step. Not a Seed, Gap or Pattern that is being turned (it would rattle), and not a change of Cell Size. At least 60 ms apart |
| Hit (decided) | A tick only arms the hit. With the next table (64 samples later, together with the new sound) the engine decides: **silent** table (root mean square ≤ 0.001: empty window, Age, Expo) = no hit, and the next sound counts as a change. **Stands** = the wave differs from the wave of the last hit by less than a quarter (relative root mean square), same window size, pitch the same to a quarter of a semitone: no hit. Otherwise a hit. The measure is not critical: over 22 settings a change is 0.5 and more, a standing sound 0.00 [measured: `build/automata/dyn/change.py`, which compares neighbouring snapshots, divided by the louder one; the engine compares with the last hit]. A pattern that only travels counts as a change |
| Standing sound | Pump returns to the full level over about 150 ms at the first tick without a change, or 1.5 times the usual hit time after the last hit (Notes: 2 s after the last hit). This applies to positive Pump. Boom is only heard with a hit |
| Envelope | Attack 1 ms (Pump only; Boom starts at once), then an exponential decay with a time constant of a quarter of the time to the next hit (25–350 ms for Pump, 80–400 ms for Boom; Notes: the time counts as 0.6 s) |
| Pump (−100 … +100 %, 0) | **Behind the limiter and only downwards.** + : up to 24 dB down between the hits. − : up to 24 dB down at the hit, then back. Before the limiter, Drive flattens it: at Drive 24 and Pump +100 % the range of the level (5–95 %, 10-ms windows) was 5–10 dB instead of 21–22, and +9 dB of attack went into a brickwall (first version, not kept). Behind it, the range is 17.7–19.6 dB at Drive 0, 12 and 24 [measured: `check_engine.py`] |
| Boom never alone | Level × presence. Presence = peak of the limited sound before Pump, filtered (mean of two samples, two poles at 8 kHz), held for 1.5 periods (at least 120 ms, at most 1 s), 50 ms release; full from −24 dBFS on, so a soft sound gets a soft Boom and a tone at half the sample rate none. A silent table ends a ringing Boom: time constant 3 ms [code], gone 150 ms later and for good [measured: `check_engine.py`] |
| Boom (0 … 100 %, 0) | A sine that every hit starts at phase 0; the rest of the hit before fades over 2 ms. Frequency: the sound's own pitch moved by octaves into 40–80 Hz, kept for one hit (Key: the note; Size: the window's own pitch, so it stays in tune). 100 % = as loud as the ceiling, whatever Drive does. Level of the dial = its 1.5th power |
| Boom's own limiter | Attack at once, hold 20 ms, release 120 ms: it pushes the sound down while the tone rings. Its threshold lies a hair above the first limiter's ceiling, so without Boom and with the immediate attack (`limatt` 0) it never acts [code]. The comparison with the state before (`measure.py`) no longer shows this in two of its four cases, because the default Rate has changed since |
| Place | Pans the sound only; Boom stays in the middle |
| Face | Pump and Boom take the free slot and Out's old one; Out becomes a number box in the bottom line (the only place left without a wider device) |

What was not taken over from Gemini (session of 2026-12-02): a shorter hold of the first limiter (15–20 ms), because the second
limiter makes it unnecessary and it would change the sound as it is.

## 6. Picture

| Point | Decision |
|---|---|
| Path | gen~ writes colour classes (0 white, 1 black, 2 blue) (named after the old palette; the script maps them) into `buffer~ ---capub @samps 76800 1` (three slots), a header into `---cahead @samps 16 1`; the `v8ui` builds an image from a Jitter matrix (probe's b2), 15 fps cap [measured: probe, 4–7.5 % of a core in standalone Max] |
| Publishing | At most 20 times a second, at the earliest 256 samples after the step, never in the sample of a step. At least 5 a second, however fast the field changes. The last generation is always published; `pubreq` publishes again |
| Header `---cahead` | Frames 0 slot, 1 generation, 2 picture count, 4–7 window x y w h as it sounds, 8 mean exposure, 9 Hold, 10 snapshot count, 11 playing, 12 a picture is waiting, 13–15 in4, in2 and the ticks so far. 4–15 are written every 128 samples, so the frame follows also in Hold |
| Box | 173 × 162 at 3 3 (the picture 162, then the gutter with the line to X Y W H, G62); the image at 1 1. A 1-px line around it on every palette |
| Window frame | Orange `#ff5a00`, 1 px outside the window, sides growing with the mean exposure (G15); while dragging whole and 2 px |
| Gestures (Win) | Inside = move; corners = resize (4 px outside, and 4 px inside if the side is at least 12 px); sides = resize on their own axis (4 px outside, 3 px inside from 16 px on; the side at least 12 px long, the window at least 8 px thick); outside = a new window (from 2 px of movement). On sides under 8 px the move zone reaches 4 px further out, if the other side is at least 12 px. Shift = square, Cmd = one direction. The window stays inside the field |
| Draw | The first cell decides: alive → erase, dead → draw. With Cmd held the pointer's way changes the size (one pixel of brush size per 3 px), while drawing and without a button; the number box gets it once, at the release or after 0.4 s. The brush is shown as a black and a white line. The script paints the stroke itself until the engine's picture comes |
| White picture (t2, cause open) | While it has no picture, the script asks for one three times a second, and looks the buffers up again. The buffers come before gen~ in the patch. After an error the script tries again, up to 100 errors in a row |
| During a drag | The display sends `winx winy winw winh` straight to gen~. At mouse-up it writes the four number boxes once (tg: one undo step for one parameter [measured: `devices/tg/docs/live-test-2026-12-01.md` (b)]; here up to four) |

## 7. Face

588 × 169 px, variant F4 (G57; from H1 without a meter, G43, G44). Drawing:
`build/automata/design/r6-controls/` (local); the README images show it as built.

| x | Part | Content |
|---|---|---|
| 3 | Picture | 162 × 162 |
| 176 | Text column, 52 px, no boxes, 16-px rows | Win / Draw; X Y W H or Brush; Seed, Pattern, Reseed, Hold, Step (G57), with a trigger input (12 px, a small square) beside the last three (G60). Number boxes drawn by a painter [measured: probe, the painter works]. A line under the text shows while the row is selected (the painter API does not tell about hover) |
| 240 | Automaton panel, 112 px | Rate, Dir / Gap, Surv; bottom: Sync·Free·Notes |
| 356 | Sound panel, 112 px | Pitch, Age / Smooth, Expo; bottom: Key·Size |
| 472 | Output panel, 112 px | Width, Drive / Pump, Boom; bottom line: settings glyph, Out as a number |

- Dial rows at y 10 and y 70, bottom line at y 147.
- **Rate** is two dials in one place (synced, free); Rate Mode shows the right one. Grey in Notes.
- **Pump** is a dial with its zero in the middle; the arc grows from there.
- **Dir** is a dial drawn as the 3 × 3 glyph (a Live menu is only 15 px high [observed: 320 menus in Live's devices]); click one of its eight cells to set the direction (user, t1: it looked clickable but was not), or drag on the name. The click is a small transparent `v8ui` in front of the dial. Order: clockwise from NW.
- **Step** is grey unless Hold is on (with Hold In high it works but stays grey). Hold, when on, is drawn inverted (no orange); Reseed and Step flash while pressed.
- **Push banks** are set (Main, Sound, Window, Output, Triggers) with `live.banks`.
- **Settings view:** a near-black surface over the two middle panels (240 … 468). Palette (Black · White ·
  Blue), Cell (1 · 2 · 4 · 8), Stereo (Shift · Mirror · Drift · Cross · Place), Keep State, Keep Now, Restart on Seed, Restart on Play. Picture, text column and output stay. The open
  state is not stored. The glyph has a 24 × 18 px click area and is inverted while open. It is a button that flips a `toggle`: as a switch without a parameter it did not close the view again (t1).

## 8. Parameters

| Long Name | Type | Range, default | In |
|---|---|---|---|
| Rate | enum | 19 values, 1/16 | automatable |
| Rate Free | float | 0.25–128 Hz, 8 | automatable |
| Rate Mode | enum | Sync, Free, Notes | automatable |
| Direction | enum | NW N NE E SE S SW W | automatable |
| Survival | float | 5–8, 6 | automatable |
| Window X, Y | int | 0–159, 72 | automatable |
| Window W, H | int | 1–160, 16 | automatable |
| Seed | float, shown whole | 1–999, 1 | automatable |
| Gap | int | 2–100, 27 | automatable |
| Pattern | enum | Grid, Grid Even, Lines, Lines Even | automatable |
| Reseed, Step | int 0–1, button, fires on 1 only | | automatable |
| Hold | int 0–1 | 0 | automatable |
| Reseed In, Hold In, Step In | float | 0–1, 0 | automatable |
| Pitch | int, MIDI note | 12–96, 36 | automatable |
| Pitch Mode | enum | Key, Size | automatable |
| Smooth | float | 0–100 %, 100 | automatable |
| Age | int | 1–32, 1 | automatable |
| Exposure | int | 0–16, 0 | automatable |
| Width | float | 0–100 %, 0 | automatable |
| Drive | float | 0–24 dB, 0 | automatable |
| Pump | float | −100–100 %, 0 | automatable |
| Boom | float | 0–100 %, 0 | automatable |
| Out | float | −70–0 dB, 0 | automatable |
| Palette, Keep State, Restart on Seed, Restart on Play | enum / toggle | 0 / on / on / off | stored only |
| Cell Size | enum | 1, 2, 4, 8 (pixels); 1 | stored only |
| Stereo | enum | Shift, Mirror, Drift, Cross, Place; Drift | stored only |
| Brush | int | 1–48, 4 | stored only |
| Tool | enum | Win, Draw | hidden (not stored) |
| Image | file (live.drop) | empty | stored only |
| State | blob (dict) | empty | stored only |

## 9. State in the Set

- The seed is the base: on load the field starts from it (from the image, if one is dropped, §9b).
- Keep State is built but **switched off** by a development flag until checks P1 (undo), P2 and P3 have passed
  in Live (G28, G29; `docs/research/notes/m4l-state-persistence-and-settings-menu-2026-12-02.md`). Until then Keep State and Keep Now are grey.
- When on: 25,600 bits, about 4.3 kB as text, written on Hold, transport stop and Keep Now only. Written in two
  channels in turn, so gen~ never reads one that is being written. If kept pictures are on, the guard restores the last
  kept one.

## 9b. Image as start picture (G69)

| Point | Decision |
|---|---|
| Drop zone | An invisible `live.drop` (ignoreclick 1, decodemode 0, parameter **Stored Only**) at 3 3 162 162, directly behind the picture's `v8ui` in the box order, as in `aliasing` (D50). Hidden, as aliasing has it, would not be stored in the Set; here the Set must remember the file. A drop through a `v8ui` to the `live.drop` is [open] |
| Reading | `automata_image.js` reads the file through `Image` and a Jitter matrix; formats `Image` does not know go through `importmovie`. A PNG is read in standalone Max 9.2.1 [measured: smoke test, path sent to the script]; other types, and Max 9.1.5, are [open]. Only nine file endings are tried (png, jpg, jpeg, gif, bmp, tif, tiff, webp, heic). At most 40 million pixels, however the file is read |
| Scaling and threshold | The whole image is stretched over the whole field, the mean of the pixels per cell. Dark = alive, light = dead; the line between them comes from the image itself (Otsu), so a dim and a pale photo work too. Transparent counts as white. The ring is alive |
| Engine | `buffer~ ---caimg` (25600 × 2) and Param `imgreq`: any change = the image in channel `imgreq % 2` is the start picture and starts now; 0 = no image. Reseed, Reseed In, Restart on Play and the guard then use it, until Seed, Gap or Pattern changes (with On Seed off too: the next Reseed starts from the seed). An engine that starts anew keeps the image |
| Forgetting | When Seed, Gap or Pattern changes, the script empties the `live.drop`, so that the Set forgets the file. Values that arrive less than 1.5 s after the load do not count: the image is set again |
| Load order | Buffers, values (and the drop's path), one reseed, then `ready`: the image comes last, so nothing overwrites it (TODO 3b's problem, for the image) |
| Wrong file | A file that is no image, or cannot be read: the old path comes back (or the drop is emptied), one console line (two if the reading itself fails). A Set whose file is missing: the Seed counts, the path stays |
| Undo | Undo of a drop empties the `live.drop`; the engine goes back to the Seed |

## 10. Tests, in this order

1. **Offline, no Max:** the `.genexpr` text is translated to C++ by a small script and run. Checks: field
   bit-exact against the Python model; ticks on the grid (loop, jump, stop); pitch; tables and fades; no
   output above the ceiling; Hold, Step, Reseed, guard.
2. `tools/check.sh automata` (gencheck 9.1.5 and 9.2.0, TypeScript tests, shell check).
3. Standalone Max, after the user's OK: export to C++ against the same checks, and a smoke test of the patch.
4. `live-test` handover; then the display probe in Live and the state checks P1–P3.

## 11. Gemini's check (2026-12-02)

Taken over: the seed picture in gen~, the snapshot without a copy, exposure counted only inside the window, the
offset removal, the middle position of Smooth, the Sample grid from the song position, the 50 ms hold, trim −12 dB,
Expo off by default, Dir as a dial, clockwise order, whole cells for Width in Size, fades counted separately,
no Restart on Play during Hold, a wider move zone on thin strips.

Not taken over, with the reason:

| Gemini's proposal | Why not |
|---|---|
| The same pitch in Size at every sample rate | The web version reads one cell per sample (G3) |
| A restart breaks off a running fade | It would click; the delay is at most 5 ms |
| Look-ahead in the limiter (1 ms) | Delays the device; the simpler way is heard first |

Found in the build: gen~ turns whole numbers above 2³¹ − 1 into 0 (`.claude/rules/gen.md`).

### Second check, for the changes after t2 (2026-12-02)

Taken over: strokes with bounded work, no reset of the age of living cells, picture requests and the causes of a white
picture that were not covered (publishing starved by fast steps, buffers after gen~, one error for good), fewer passes
over a large window, at most 25 restarts a second, the pitch before the note's step, the columns variant of Width, face
F4. Not taken over: thinning by time instead of by powers of two (the snapshots would leave the beat).

Place (third check): Gemini found that a distance set by the height bends the pitch in a drag, leaves the default window mono,
and that a pan before the limiter makes the edges rougher; all three changed. Not taken over: the height as a blend of Mirror
and Cross (the register would change, as in t3).

### Fourth check, Pump and Boom (2026-12-02)

The change after t6 (G73) was checked by Gemini too (the fifth check): taken over are the hold that follows the period, the 8-kHz filter and the
ringing Boom that ends with a silent table. Claude added the standing sound after the user asked for it.

Taken over: Pump only downwards and behind the limiter (its own measurement and Claude's agree that Drive flattened the first
version), Boom's level independent of Drive, Boom in the middle for Place, no hits from Seed, Gap and Pattern, the face.
Not taken over: a shorter hold of the first limiter (§5b).

## 12. Open

| # | Question | Who |
|---|---|---|
| O2 | Snapshot fade 5 ms or 20 ms (r4: 20 ms keeps the pitch cleaner at a fast Rate) | ear, development switch |
| O4 | CPU peak: step and table, at least 64 samples apart. In C 200–270 µs in a 1333-µs vector, whole field, 32 gen/s [bench, not Max] | Live |
| O5 | Is orange visible enough at 1 px, also on small windows and at low exposure? | user in Live |
