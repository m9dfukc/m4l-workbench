# TODO — workbench

Start here. This file tracks the **workbench**: the toolchain and check chain, the Live automation,
the user's one-time setup, and the open checks of Max/Live behaviour that every device relies on.
Each device tracks its own work in **`devices/<name>/TODO.md`**: status, next step, open items,
device checks, done log. Which item goes where: `AGENTS.md` "TODO files". Evidence markers as in
`AGENTS.md`.

## Status (2026-12-03)

| Device | TODO |
|---|---|
| `aliasing` (Aliasing Anti, Aliasing Rungler) | [`devices/aliasing/TODO.md`](devices/aliasing/TODO.md) |
| `tg` (Tangled Geometry, `tg.amxd`; inspired by the Reaktor ensemble TG-1S): **0.1.0-beta.1 released** (2026-12-01, face revision 5; tested in Live 12.4.16 on the bundled Max 9.1.5 and the standalone Max 9.2.1); 310 presets; the user's A/B against the original started (more metallic); the variants tg B and tg D frozen in `devices/tg/_legacy/` | [`devices/tg/TODO.md`](devices/tg/TODO.md) |
| `hocket` (Hocket: tg's variant B "Step" as a device of its own): built from tg B under its own names, `tools/check.sh hocket` OK; tests not yet ported, not loaded in Max or Live | [`devices/hocket/TODO.md`](devices/hocket/TODO.md) |
| `automata` (Automata 10: an instrument on the user's own cellular automaton; a classical and a text device planned on one engine): the classical device is released as 0.1.0-alpha.1 (2026-12-03); next: the checks that were not done before it | [`devices/automata/TODO.md`](devices/automata/TODO.md) |
| `stringline` (Stringline: an instrument for eight voices that take turns; the picture is a train timetable): built in the night of 2026-12-03, `tools/check.sh stringline` OK; **never loaded in Max or Live** | [`devices/stringline/TODO.md`](devices/stringline/TODO.md) |
| `riffle` (Riffle and Riffle Port: a MIDI sequencer that deals one tune out to up to eight synths): built in the night of 2026-12-03, `tools/check.sh riffle` OK; **never loaded in Max or Live** | [`devices/riffle/TODO.md`](devices/riffle/TODO.md) |
| `corral` (Corral: a MIDI sequencer on the Tonnetz; fenced notes, the loop is the ring of chords around them): stage 1 built 2026-12-05 (shell, player, stored pattern, the prototype's face; no Keys, no Port yet), `tools/check.sh corral` OK; first load in Live (t1, by remote control, no synth): clean, the notes are the core's, store and undo work after one fix; listening, the face's gestures and 9.2.1 open | [`devices/corral/TODO.md`](devices/corral/TODO.md) |

- **Next:** `tg`: the sound against the original (A/B, `devices/tg/TODO.md`), then Key / quantisation. Workbench: check which Max Live runs
  (item "Live's Max" below). Faces: the style guide is decided (`docs/style/style-guide.md` §14,
  2026-12-05); tg's face review comes first (`devices/tg/TODO.md`).

## Open

- [ ] **Face style: one kit generated from the tokens (user, 2026-12-05, style guide §14 Q3).** A generator
      writes a TypeScript module from `docs/style/tokens.json` (palette, roles, glyph constants, contrast,
      `formatValue` with the true minus) into each device's `js/src/`, bundled into its painters by esbuild
      (no runtime file, so no name collision); `check_face.py` then checks that the module is current instead
      of comparing hand-kept kits. Built when tg's face review starts.
- [ ] **Face style: the checker's backlog** (`tools/check_face.py`, 2026-12-04):
      z-order occlusion of controls, completeness of `annotation` / `parameter_info`, `live.tab` `livemode 1`,
      `live.text` `outputmode`, `parameter_enable 0` on parameterless glyphs, the registers' named lines,
      stricter kit checks (missing keys, single-theme matches), derived text tones in the kits (a `mixColor` on a text or label tone; style guide review F5), the gutter between a type column and its field (F19), a word button no wider than its chip (V1; needs the font's widths), shared edges (E1, guide §5.5: box edges exactly now, blind to `v8ui` surfaces, edges inside one painted row and oversized `live.comment` boxes; ink edges within 1 px once the painters are rendered). Some exist in the devices'
      `scripts/check_shell.py`: move them rather than duplicate.

- [ ] **Feature for aliasing and tg (user, 2026-12-01, for later): the voices as modulators for other
      devices.** Each device's oscillators / table buffers become modulation sources that can be mapped to
      parameters of other devices in the Live Set (as Live's LFO, Shaper or Envelope Follower map them), in
      a section that folds open and closed as some Live devices do. Shared by both devices, so one
      mechanism and one research round here, the device TODOs point to this item. Open [research first]:
      Live's mapping objects (`live.remote~` takes over a parameter at audio rate and locks it,
      `live.modulate~` modulates it around its own value as Live's modulators do — which, how many targets,
      CPU and undo), the Map-button pattern (`live.map` / the LOM, as Ableton's own modulator devices),
      what a source is (per voice: the raw oscillator, the table slot, a follower of it; scaling,
      smoothing, rate), and a fold-out section in Max for Live (whether and how a device can change its
      width or show an extra panel, Live's device "expand" behaviour). Then a design per device (face
      drawn at 1×, Gemini, the user). Relates to tg's per-voice X/Y outputs of the original (dropped for
      v0.1, `devices/tg/docs/port-decisions.md`).
- [ ] **A Blob restored empty (Live's undo back to before the first write):** Live then puts the empty value back into the
      parameter dict, and a device that ignores an empty restore keeps showing what the Set no longer holds. Corral resets to
      its default pattern since 2026-12-05 (check 105, `devices/corral/docs/build-notes.md` B6). Aliasing's `Table` and
      Automata 10's `State` still ignore it [code: `aliasing_display.ts` `dictionary()`, `automata_state.ts` `dictionary()`]:
      decide per device what the empty value means (the shapes from the parameters, a fresh seed) and handle it.
- [ ] **Bare `if` conditions in the released engines (audit):** gen~ drops a block silently when
      its condition is a bare variable that was first set to a constant and later reassigned at
      the top level [measured: Max 9.2.1, 2026-12-02, `devices/automata/docs/display-probe.md` §7;
      now a rule in `.claude/rules/gen.md`]. `tg.genexpr` has 8 bare conditions, `hocket.genexpr` 4,
      `aliasing.genexpr` 3 (`grep -nE "if \(!?[A-Za-z_]\w*\) \{"`). Their host tests pass, so they
      are probably not of the affected shape; check each against the rule, and consider a check in
      `tools/check.sh` (gencheck does not catch it). Whether Live's bundled 9.1.5 behaves the same
      is open.
- [ ] **Live's Max (user):** in the Live harness rounds 1–5 of 2026-12-01 Live ran its **bundled Max
      9.1.5** [measured: `MaxPlugLib.log` "Max is starting: Version 9.1.5", Live's `Log.txt` "Max: Version
      9.1.5"; `devices/tg/docs/live-test-2026-12-01.md` §2], while `AGENTS.md` "Environment" says
      development runs the standalone Max in Live and "User setup" below records the switch as done. In
      round 6 (10:36) Live ran the **standalone Max 9.2.1** again [measured: `MaxPlugLib.log` "Max is
      starting: Version 9.2.1 (b6a40ee953d)", `Log.txt` "Max: Version 9.2.1 (b6a40ee953d)" 10:36:40;
      `live-test-2026-12-01.md` "Round 6"]. Open: why rounds 1–5 ran 9.1.5 (Live Settings → File & Folder
      → Max Application); each Live run should record which Max it ran (the user's call whether
      `AGENTS.md` needs a line).
- [ ] **`tools/live/`: the Info View check cannot read a short title.** The harness's own Info View
      check read "" for the `v8ui` titled "Scope" (Live shows it; a window capture proves it), so clicks
      inside such a box had to be confirmed through the Info View's body text instead
      (`build/tg/r2/live/net.mjs`) [measured: Live harness 2026-12-01, `devices/tg/docs/live-test-2026-12-01.md`
      "Round 6" §6.5 and finding 4]. Fix in the harness wrapper or the check (match the body text as a
      fallback) before the next click run.
- [ ] **`gen/lib/` in the conventions (user):** since 2026-12-01 a device may keep `require` libraries in
      `devices/<name>/gen/lib/`, and `tools/check.sh` inlines them into the `.gendsp` (Done below);
      `AGENTS.md` "Architecture" and "Files" name only `gen/`. Whether they should name `gen/lib/` and the
      inlining is the user's call.
- [ ] **`tools/gen-export.sh`: output option.** It deletes `build/<device>/export/cpp` on every export and
      cannot write elsewhere, so a second export of the same device overwrites the first; tg's variant
      builders worked around it with their own scripts (e.g. `devices/tg/test/host/export_c.sh` →
      `build/tg/export-c/`). An `--out` option would remove those copies.
- [ ] **`tools/live/check-instrument.mjs`: source option for audio effects.** It loads every device as
      an instrument on a MIDI track with no source, so an audio effect's take is always silent and FAILs
      (tg D, `devices/tg/docs/live-test-2026-12-01.md` "Round 3"); proposal there: `--source "<amxd>"`
      loads an instrument before the device on the same track.
- [ ] **Reaktor parser, generalised (local `tools/local/`, for `tg`):** Reaktor 6 files are read since
      2026-11-30 (container, module IDs, child counts, macro terminal → port index, parameter and IC
      headers, voice count, snapshot bank names, Core documents) and checked against the aliasing
      ensemble's R5 file and its R6 re-save module for module; the R5 dump of aliasing is unchanged;
      a netlist tool resolves wiring through macro ports [measured: runs 2026-11-30]. Open: the two
      Reaktor 5 ensembles in `devices/tg/reference/reaktor/learning/` (other child-count layouts),
      snapshot values in R6 preset items, module Properties beyond the parameter header (the remote
      control reads those now). Committed in the private tools repository (2026-11-30).

- [ ] **Spike (later, aliasing D109, `devices/aliasing/docs/v0.4-design.md`):** automated freeze — a
      scripted freeze in standalone Max, or writing the frozen `.amxd` container ourselves, checked
      byte-wise against a device the user froze. Needs an extension of the standalone-Max exception in
      `AGENTS.md` by the user.
- [ ] **Live harness spike, rest (Claude + user):** L1, L3 done; first run on aliasing v0.3 (9b1d5d7)
      **PASS** in 19 s (testlog `t4-auto`: load, console, 173 parameters, silent take). Open: L2 on a
      real console error, L4 Main meter watched once by the user, L5 against a matched standalone
      render, L6 next normal Live start without a recovery dialog (user). The automation is **optional** (switch
      `node tools/live/harness.mjs on|off`, off on a fresh clone), codified as skill
      `live-harness`, hooked into `live-test` §1; `harness.mjs install` automates setup steps
      1, 2 and 5. Untested: `install` on a machine without the harness (only `--dry-run` here).

## User setup (hands-on, once)

- [x] Point Live at the standalone Max: done — Live 12.4.16 logs `Max: Version 9.2.1
      (b6a40ee953d)` since 2026-11-24 16:52 [measured: Live `Log.txt`]. Standalone Max is **9.2.1**.
      On 2026-12-01 Live ran its bundled 9.1.5 again: item "Live's Max" under Open.
- [x] max-gen-helper plugin installed (skill `max-gen-helper:gen-pitfalls` available, 2026-11-24).
- [x] Limiter on the test track/master for listening tests (user, 2026-11-24).
- [x] **Live test harness** set up 2026-11-25 (`tools/live/README.md` steps 1–6): clone at
      `ad756c1e` next to the repo, Remote Script link (absolute) in `~/Documents/Ableton/User
      Library`, Accessibility for the inner "Claude Code" app, Places entry for `devices/aliasing`;
      relaunch 4.8 s, doctor ok (32-bit float, 48 kHz), `record-roundtrip.js` PASS [measured: run
      output 2026-11-25].
- [ ] Read Cycling '74's "Gen Code Export Licensing FAQ" (the research agent got HTTP 403) before
      any exported gen~ C++ is committed or published.

## Open checks in Max/Live

Max and Live behaviour every device relies on; device-specific checks are in the device's `TODO.md`.
Answer these with the first `live-test` sessions; each needs a log reference when closed. The
numbers are shared with the device files (aliasing: 6, 8, 12; tg: 17–21, 23–26; Stringline: 38–58;
Riffle: 59–84; Corral: 91–104) and docs cite them; a new check takes the next free number (106; 27–36 are taken on
branches `fsm` and `fsm-tg`).

| # | Check | Why |
|---|---|---|
| 1 | Live on Max 9.2 after the switch — any problems? (Log line `Max: Version`) — **answered:** v0.1 ran in Live with Max 9.2.1 (t1, testlog 2026-11-24) | development target |
| 2 | Does M4L in Live find `.gendsp`/`.js` next to the `.amxd`, and does a rewritten `.gendsp` hot-reload there (9.1.5 and 9.2), also inside 5 `poly~` instances? | the whole code-first loop |
| 3 | `@autoexport 1`: does gen~ re-export C++ when the `.gendsp` changes on disk, or only on edits in Max? What does the export folder contain? | host-test harness |
| 4 | Can standalone Max be launched from the command line with a test patch and run unattended (no dialogs), and does `; dsp setdriver NonRealTime` work by name? — **answered (yes/yes):** `tools/gen-export.sh`, `devices/aliasing/test/smoke/run_smoke.sh` (2026-11-25, Max 9.2.1; the driver is restored by name) | scripted renders |
| 5 | Do `post()` lines of a device appear in Live's `Log.txt`, or only errors? — partly: console errors of devices in Live go to `Max 9/Logs/MaxPlugLib.log` (t1); standalone Max's `Max.log` holds `post()` lines too (2026-11-25); `post()` in Live [open] (t3: the "v0.2 ready" lines) — **answered for MaxPlugLib.log:** in Live the device's `post()` lines appear there at level `info` ("aliasing_display: v0.2 ready" at 14:40:39 and 15:03:50) [measured: `MaxPlugLib.log` read 2026-11-25]; `tools/live/check-instrument.mjs` reads both logs | console without copy/paste |
| 7 | Do `Data`/`History` survive a sample-rate change or device reload in Live 12? | voice state |
| 9 | v8: are handlers attached via `globalThis` called? (only when the TS layer comes) — not needed: js-build keeps top-level `function` handlers | TS build choice |
| 10 | Does freezing include `require`d `.genexpr` files; does the frozen device run in a fresh set on stock Live 9.1.5? — partly: t7 (2026-11-25) Freeze reported `jsscriptnobox: can't find file aliasing_paint_dial.js` with an empty device project → the shells now list their runtime files in `project.contents.code`; second attempt: Freeze embeds all 10 / 9 files byte-identical, both frozen copies load and work in Live 12.4.16 / Max 9.2.1 from the Desktop [measured: testlog t7]; stock Live's Max 9.1.5: both faces work, clean console (which copy, frozen or not: not reported) [measured: testlog 2026-11-26, rel-0.3.0-beta.1 (d)]; open: a load with the repo out of reach | release gate |
| 11 | Does a py2max-generated `.amxd` load in Live? (only if a generated shell is ever wanted) | generated shells |
| 13 | Undo and automation when a display writes 8 automatable twin parameters at mouse-up (tg's bar editor): one undo step or eight, and does arrangement recording capture it? (research note `m4l-array-editors-and-displays-2026-11-30.md` P1–P4) — in rounds 1–5 the harness's clicks asked for Allow in a dialog first (`clickHost` unset; `devices/tg/docs/live-test-2026-12-01.md` §2.7). **Undo answered (one step each):** with the click host set for the run, a real bar drag in tg's editor (one parameter at mouse-up), a die roll that changed eight parameters (one Live undo restored all eight, redo brought them back) and a NET rewiring drag each made **one undo step**; during a drag the parameter and its twin keep the old value until the release [measured: Live harness 2026-12-01, Live 12.4.16 on the standalone Max 9.2.1, `devices/tg/docs/live-test-2026-12-01.md` "Round 6" §6.5 (b), (c), (d), `build/tg/live/16-r2/clicks/log.json`]. Open: whether arrangement recording captures such a write; the bundled Max 9.1.5 | drawing editors over Live parameters (`tg`) |
| 14 | A `jspainterfile` on `live.menu`: does setting an unused colour attribute from the patch repaint it, so the painter can draw a flash? Fallback: the native `bordercolor` — **answered (yes):** setting `tricolor` repaints tg's Sync menus, the flash outline shows on 1/4, 1/8, 1/16 while playing [measured: Live harness 2026-12-01, bundled Max 9.1.5, `devices/tg/docs/live-test-2026-12-01.md` §2.5, `zoom-sync-rows.png`] | tg's sync flash |
| 15 | ~~A painter on a vertical `live.slider` with `relative 1` as a large knob~~ — **dropped**: tg's Damping became a regular dial (`devices/tg/docs/gui.md` G15) | — |
| 16 | A `v8ui` scope at 30 fps: points per frame in a 130-px square, gen~ ring writes every D samples, Live's CPU meter; does a `v8ui` load on Push 3 standalone (research P12, P13) — partly: tg's DSP is about 5 % on Live's meter; its two displays in view add about 23 points of one core to Live's process (UI thread, not on Live's meter), about 18 after redrawing only on change at 20 fps, and go idle with Run off [measured: Live harness 2026-12-01, `devices/tg/docs/live-test-2026-12-01.md` §2.6, "Round 2"]; tg's ring writes every 16 samples at 48 kHz [measured: host, `devices/tg/docs/port-decisions.md` §9.4]. Open: points per frame in Live, Push 3 standalone; tg's further display round: `devices/tg/TODO.md` | tg's scope |
| 22 | A `live.text` in button mode **without a parameter** (`parameter_enable 0`) with a `jspainterfile`: does a real click in Live send its bang (as a parameter button does, aliasing D74), does its painter get value 1 while pressed, and does it stay out of Live's parameter list, undo history and Push? Standalone Max 9.2.1 with the box fed `bang` [measured: `devices/tg/test/smoke/` run 2026-12-01, `build/tg/smoke/summary.txt` dice.*]. **Answered for the click and the parameter list:** in Live a real click on each of tg's three dice sent its bang (each changed its row once), and the device's parameter list holds 65 of 65 as defined, without the dice [measured: Live harness 2026-12-01, Live 12.4.16 on the standalone Max 9.2.1, `devices/tg/docs/live-test-2026-12-01.md` "Round 6" §6.1, §6.5 (c), `build/tg/live/16-r2/clicks/log.json`]; the roll's writes are one undo step (check 13). Open: the painter's pressed state, Push, the bundled Max 9.1.5 | tg's dice (`devices/tg/TODO.md` check 23) |
| 35 | Faces on the bundled Max 9.1.5 (style guide review F3, F6, F7): does a painted `live.dial` show Live's automation dot (`jspainterautomation` is Max 9.2) and the mod ring (`ismodulated` is Max 9.2)? Does the inactive look reach `live.text` and `live.tab` (`tricolor` is not in their refpages; Automata 10's code says `live.text` has none on 9.1.5)? Does the painted text resolve as Ableton Sans, and does a painted value render the true minus "−"? The same on the standalone Max 9.2.1 for comparison | `docs/style/style-guide.md` §7.3, §8 |
| 36 | Faces in other Live themes (review F2): each face in Live's darkest and lightest stock theme, and Live's theme switched while the device is open: do painters and `v8ui` displays pick the right palette and repaint, and do the panel (black at 7 %) and the fixed tones still read? | `docs/style/style-guide.md` §7.1 |
| 37 | Field gestures beyond check 13 (review F9, F28): one undo step for a drag that changes eight parameters (Morph, Rand), a drag over running automation, a drag whose mouse-up never arrives; and the first load of a Set with Live's modulation already running (the mod ring before the base arrives) | `docs/style/style-guide.md` §8.3, §10 |
| 85 | Live's scale while a device plays (Riffle, later Corral): change root, scale and Scale Mode in the Control Bar. Do the observers on `live_set` `root_note`, `scale_intervals`, `scale_mode` fire, and how late does the next step use the new scale? (research note `live-scale-title-bar-2026-12-05.md` S1) | whether a scale change waits for the step or the round |
| 86 | Scale Mode off: what do `root_note`, `scale_name`, `scale_intervals` report, the last scale or chromatic? (S2) | whether devices must observe `scale_mode` |
| 87 | Two tracks with clips in different scales: launch one without selecting it, select one that does not play, press Stop. Which scale does `live_set` report, and which does a native Arpeggiator on each track use? (S3) | following the Set or the own track's clip |
| 88 | Clip `root_note`, `scale_name`, `scale_mode`, `scale_intervals` (Live 12.4.15): get and observe on a Session clip and on arrangement clips (S4) | per-track following |
| 89 | A tuning system loaded: what do the Song's scale properties report? (S5) | the fallback rule |
| 90 | A `live.text` whose colour is bound to `themecolor.live_scale_awareness` in the bundled Max 9.1.5: does it follow Live's theme? (S6; only if a device ever shows Live's scale toggle, which Corral does not, U25) | colour of a scale toggle |
| 105 | A Stored Only Blob written from the device: does Live keep it in the Set and in its undo? — **answered (yes):** six write paths (a `dict ---name` or a fixed-name dict fed `dictionary <scratch>`, a dict written by name then banged, a dict fed `parse <json>`, a `v8` in Parameter Mode with `getvalueof`/`notifyclients`, a `pattr`) all land in the saved Set, JSON inside a string included; one Cmd-Z puts all six back and each object sends the restored value (dicts their name, `v8` `setvalueof`); the `---` name does not hide a parameter dict from Live [measured: Live 12.4.16, bundled Max 9.1.5, store probe `devices/corral/test/probe/store-probe.amxd`, testlog/corral/2026-12-05.md "t1, follow-up: check 95"]. Open: a real close and reopen (delete and undo of the device restored it), presets | every device's stored state (Corral's Pattern, Aliasing's Table, Automata 10's State) |

## Done

- 2026-12-04: **The modulation ring** (G126/G127, decided on branch `fsm` in
  `devices/automata/docs/evaluation-2026-12-02.md` round 8; built on branch `mod-ring`) in all four devices: under
  Live's LFO in Modulate mode a painter's `box.getvalueof()` is the modulated value and a painter cannot ask Live
  for the base [measured: `testlog/fsm/2026-12-04.md` t24, local]. A v8 script per device (`<device>_modbase.js`,
  `ready` from the init chain) observes every painted `live.dial` / `live.numbox` / `live.slider` parameter
  through Live's API (Live's list gives short names in the long names' order; the script maps by that order) and
  carries its base into the box's `bordercolor` (`tricolor` on a slider) under a fixed
  signature; the painters draw pointer and value at the base and, while `ismodulated`, the stretch between base
  and modulated value in Live's `live_modulation` colour (dials: on the ring; aliasing's Size slider: a 2-px line
  along the bottom). Number fields and the matrix cells show the base. Automata's trigger inputs (Reseed In, Hold
  In, Step In) keep showing the modulated value: they exist to be modulated. All five shells load in Live with a
  clean console and every painted control found [measured: Live harness 2026-12-04, build/<device>/live/2026120420*];
  the look under an LFO: tg (a control whose short name equals its long name) and Automata 10 by the user. Max 9.1.5: open. Details:
  `devices/tg/docs/shell-interface.md` §6.2. Live's LFO maps stepped parameters (enum: synced Rates, menus,
  switches) only in Remote mode; Modulate refuses them ("does not support this operation") [measured: user,
  2026-12-04, aliasing Write Rate]; the READMEs say so.
- 2026-12-01: **`tools/m4l_presets.py` reads presets in subfolders** (tg's face-r2 run: one folder per
  converted snapshot bank): `preset_files()` lists the face folder recursively in path order, and `make`
  writes each `.adv` into the same subfolder, numbered within it, with one `../` more per folder level
  in the device reference. aliasing is unaffected: `m4l_presets.py check devices/aliasing` and its
  `check_presets.py` pass, `tools/check.sh --no-write aliasing` passes, and `make` for aliasing A and R
  writes byte-identical `.adv` files before and after [measured: `build/tg/r2/advtest/before|after`,
  presets round of 2026-12-01, `build/tg/r2/presets-notes.md`].
- 2026-12-01: **`require` libraries inlined into the `.gendsp`** (tg's overnight run): `tools/check.sh`
  runs gencheck on `devices/<name>/gen/lib/*.genexpr` with `--gen-path` and checks each top-level file once
  more with its libraries inlined; `tools/gen_inline.py` writes the library text into the `.gendsp` of
  the file that `require`s it, so the device needs one self-contained `.gendsp`, no library file at run
  time and no nested `require` (Max 9.2 only); `aliasing.gendsp` stays byte-identical, `tools/check.sh tg`
  and `aliasing` pass [measured: run 2026-12-01 01:00, stage log of `devices/tg/docs/overnight-2026-12-01.md`].
  First user: tg's reverb; Max 9.2.1 exports it and Live's bundled 9.1.5 loads it.
- 2026-12-01: **Standalone smoke test for a second device:** `devices/tg/test/smoke/run_smoke.sh` (and
  `test/smoke_c/` for tg's variant C) follow aliasing's pattern: the saved `.amxd`'s patcher as a test patch
  in standalone Max, NonRealTime, Max quits itself, driver and workspace restored; about 20 s, passed twice
  in a row [measured: `build/tg/smoke/summary.txt`]. The Live harness ran on a second device the same night
  (`harness.mjs install` added `devices/tg` as a Place; `devices/tg/docs/live-test-2026-12-01.md`).
- 2026-11-30: `tools/check.sh` skips the README-parameter step while a device has no `.amxd` yet (a
  port in its analysis), so `tools/check.sh tg` passes (user, grilling round 3 Q10 of `tg`).
- 2026-11-30: **Reaktor remote control** (read-only, through `orca computer`): probe in the user's
  session (audio off, nothing saved) worked: no accessibility tree, but background coordinate clicks
  reach Reaktor's views; structure navigation, module selection and the Properties tabs
  Function/Info/View/Connect are readable in window screenshots; menus and dialogs are out of reach
  [measured: probe 17:21–17:31, screenshots in `tools/local/out/tg/probe/`, private]. The user made it
  an exception in `AGENTS.md` "Decisions" (grilling round 2); `reaktor-port` points to it.
- 2026-11-26: **Claude configuration reviewed** (user: "Ja, alles"): `CLAUDE.md` cut from 257 to 180
  lines (Status reduced to version + next step, history and the skill list removed, Device README
  convention moved to the path rule `.claude/rules/device-readme.md`); `v8-js.md` rewritten to the
  build as it is (esbuild via `tools/js-build.mjs`, painters ES5); `max-patch.md` now loads with the
  shell generators and test-patch makers (its old glob matched nothing); `handoff` saves to
  `docs/handoffs/`; `m4l-release` covers several faces, the zip asset and `--prerelease`. `.claude/settings.json`:
  the user added the missing `Skill(fresh-review)` / `Skill(live-harness)` allow entries; still only
  proposed: `afplay` from `ask` to `deny`, `git commit` from `allow` to `ask`.
- 2026-11-26: **Device README convention** (user, grilling round "Alle ja" except the images):
  `tools/readme_params.py` generates the parameter tables from the shells and is step 6 of
  `tools/check.sh`; README images are canvas preview renders until 1.0; convention in `CLAUDE.md`
  "Device README", `m4l-release` §1 and `reaktor-port` §7; own device images may be committed
  (`docs/img/`). First README on it: aliasing (`devices/aliasing/TODO.md`, same date).
- 2026-11-25: Max MCP and Ableton MCPs re-evaluated (`docs/research/notes/live-automation-mcp-2026-11-25.md`):
  no Max MCP; for Live the test harness eladefrati/ableton-live-test-harness (pinned `ad756c1e`,
  source read). Built as an **optional** Live automation: `CLAUDE.md` exception "Live test harness"
  (only while switched on), skill `live-harness` (hooked into `live-test`), `tools/live/`
  (`harness.mjs` status/install/on/off/run, `check-instrument.mjs`, README with install and spike
  checks L1–L6). Set up and run on aliasing v0.3 the same day (testlog `t4-auto`, `t4-auto-2`).

- 2026-11-25: Google's Elephant-Goldfish Model evaluated, not installed; own skill
  `fresh-review` (+ read-only agent `fresh-reviewer`, reports in `docs/reviews/`, local) built
  instead.

- 2026-11-24: Workbench set up from the user's Rings workbench template: CLAUDE.md, rules
  (`gen.md`, `max-patch.md`, `v8-js.md`), skills (`live-test`, `reaktor-port`, `m4l-release`;
  kept `grill-me`/`grilling`/`handoff`/`research`), git repo, `.gitattributes` + maxdiff
  textconv, vendored gencheck/maxdiff/references (`tools/vendor/VENDOR.md`), uv tools project
  (`m4l-analyze`), `tools/check.sh` (verified on a throwaway device). Research notes on the
  toolchain, Reaktor and porting, Max port targets, and the Aliasing Synth sources.
- 2026-11-24: `m4l-boxref` replaces the hand-built reference device: it finds real Max-saved
  boxes (e.g. 5 239 `live.dial`, 1 304 `live.menu`, 539 `gen~`, 227 `poly~`, some saved by Max
  9.2.0) in ~7 300 patch files of the local Max/Live installation [measured].
