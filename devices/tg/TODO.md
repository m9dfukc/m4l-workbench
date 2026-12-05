# TODO — tg

Start here for work on this device. The workbench's own items (toolchain, setup, open checks every
device shares) are in the root [`TODO.md`](../../TODO.md). Status first, then open items, then open
checks in Max/Live, then the done log. Evidence markers as in `AGENTS.md`.

## Status (2026-12-01)

- **Device:** **Tangled Geometry** (`tg.amxd`; called `tg A` until 2026-12-01), an **original design
  inspired by** the Reaktor ensemble **TG-1S v1.1** (user, 2026-11-30); analysis, port decisions and
  face in `docs/` (see Done).
- **Released: 0.1.0-beta.1** (2026-12-01, GitHub pre-release, tag `tg-v0.1.0-beta.1`; face revision 5,
  merged into `main`): the engine
  (`gen/tg.genexpr` + `gen/lib/tg_reverb.genexpr` → `tg.gendsp`), the generated shell
  (`scripts/bootstrap_shell.py`, `docs/shell.md`), the face of `docs/gui.md` (revisions r2c, r3, r4/r5:
  `docs/face-r2-2026-12-01.md`, `face-r3-…`, `face-r4-…`), 67 automatable + 3 stored-only parameters,
  309 presets converted from the original's snapshot banks (`presets/A/`, `docs/presets.md`). The
  variants tg B and tg D rest frozen and loadable in `_legacy/`; B continues as **Hocket**
  (`devices/hocket/`).
- **Tested:** offline (`tools/check.sh tg`, 55 Node tests; host test all passed with the Level ramps, every
  earlier scenario with constant Levels bit-identical) and in standalone Max 9.2.1 (smoke test, console
  clean) [measured: `build/tg/log/host-run-r6.log`, `smoke-r6.log`]; in Live 12.4.16 by the user on the
  standalone Max 9.2.1 (r5: clicks, Shift-click, both themes, listening) and on the **bundled Max 9.1.5**
  (`e72957c`), both as intended; frozen with the bundled Max 9.1.5, 310 Live presets made from the
  user's template (`testlog/tg/2026-12-01.md`). **Not yet:** Push; Windows; a fresh-Set test of the frozen
  copy (not reported before the release).
- **Heard by the user:** the first listening of v0.1 (tg A the main line), r3 in Live (findings F1–F5),
  AA 2× ≈ 4×, `xsyncfm` 0 against 2 and the `syncsoft` renders (F10), r5 in Live. The user's first preset A/B against
  Reaktor: **more metallic than the original** (Next).
- **Next:** the sound against the original (the metallic A/B finding, below); then Key / quantisation
  (G27): a scratch model first.

## Next

- [ ] **Face review against the style guide (the first of all devices; user, 2026-12-05):** the items of
      `docs/style/style-guide.md` §13 "Tangled Geometry" (decisions in §14): the monochrome kit (value-tone
      arcs, the quiet ring, light value tone `#080808`, rest tones as alpha, the true minus), from a tokens
      module generated from `tokens.json` (Q3, built with this review); the sync flash in the text tone (G6
      changed); the hero arc (Damping) and a modulated dial drawn in light against the quiet ring, where
      the accent and the modulation colour fall under 3 : 1, and decided (guide F1); the read heads light
      (freq) and dark (amp) at full band height, with the band's brightness range and the parked head drawn
      first; whether a Sync menu can flash while inactive (guide §7.3); row labels painted instead of
      `live.comment`; captions at the baseline of their height (13 px: 10, today 11); the resets' hit zones
      13 px; new README images. Drawn at 1x, light and dark, before it is built; `check_face.py` warnings
      for tg at zero or excepted afterwards.

- [ ] **The sound against the original: more metallic (user's A/B, 2026-12-01).** With the same snapshot
      in Live, the device sounds more metallic, the Reaktor original fuller, rounder, "simply better" —
      also with AA 4× (so aliasing in the voices is not the main cause). Suspects, in order [hypothesis]:
      (1) the voices' band-pass: our TPT SVF with a fixed Q ≈ 1.47 takes its law from the Multi 2-Pole
      module, not measured for the 2-Pole of TG-1S (`port-decisions.md` §3.6, probe M3 open): a narrower
      or more resonant band rings, and the table feedback stacks it; (2) the saturator and the
      normaliser law, fitted without a measurement (§3.7, §3.9; M4, M5); (3) the reverb: RV1–RV18 decided
      unattended (the Diffuser Delay's sign and minimum, the shelves, the modulation depth; `reverb.md`
      §12), and the fixed Boost (+9 dB at 500 Hz and 2 kHz) before it; (4) the table's read / write order
      (`xorder`, probe M1): a sample's offset in the feedback moves the FM side bands; (5) less likely:
      64-bit against Reaktor's 32-bit float, or a different sample rate in Live and Reaktor (the one- and
      two-sample loops depend on it). **Plan:** both at the same sample rate, Reaktor's 2× oversampling
      off, our AA off; (a) reverb Mix 0 on both: the difference gone → the reverb, else the voices; (b)
      one voice solo (other Levels 0), same preset; (c) the user records 10 s of the same preset from
      both into `reference/renders/` (local), Claude compares spectra (`m4l-analyze`, Welch PSD: narrow
      peaks or a surplus at 2–5 kHz); then the module renders of `docs/renders.md` (M3 band-pass first,
      or the reverb renders) and a fit. `reaktor-port` skill.
- [ ] **Key / quantisation (G27, user 2026-12-01):** how the tones that arise from the feedback can be
      brought into certain pitches or a key (Root, Scale, a Key amount; a third Perform column was the
      earlier sketch). Research first (note in `docs/research/notes/`), then Gemini, then the user
      (`grilling`). Prior work: `docs/variant-b.md` (tg B's `quant`), `devices/hocket/`.
- [ ] **Face, minor (user, 2026-12-01, after the release):** (a) the caption "Sync Len" above Sync Length
      becomes **"Sync"** (caption only: the Long Name "Sync Length" stays, it is frozen since the release);
      (b) **Sync On off dims the whole sync block** of the Perform panel, not only Sync Length and its
      caption: also Hard Sync and Sync Phase (today `DIM_GROUPS` `sync_on` in `check_shell.py`, the dimming
      wires in `bootstrap_shell.py`; `gui.md` G37). Open for the user when it is built: Sync Phase still
      acts on the Man voices' MIDI restarts while Sync On is off (why F5 left it bright), Hard Sync then
      changes nothing (no grid restarts; Man resets the fast oscillator anyway) — dim Phase anyway, or
      keep it bright? Draw it at 1× first (both themes); a shell change, so ask before writing `tg.amxd`.
- [ ] **Preset names without the slot prefix (user, 2026-12-01, after the release):** drop the leading
      `NNN ` from every preset name ("017 ViolentVolcano" → "ViolentVolcano"); change nothing else in a
      name. Where names then collide, append a running number at the end, and write every name of a
      collision in one case. Today (case-insensitive, all 310) that is two collisions: **"Init"** (the
      top-level Init and Mongrel 002 "Init": the top one stays "Init", Mongrel's becomes "Init 2") and
      **"S 50"** twice in Light Speed Drivers: slots 050 and 051 store identical values (a duplicate in the
      original's bank), so **051 goes** (user: one of them; the converter skips it, `light-speed-drivers`
      100 presets, 309 in all). Where: the local converter (`tools/local`, the
      `name` it writes; private repo) and the committed JSON; the JSON file names keep `NNN-slug` (the
      repository's order), the info texts keep the slot. Consequences: Live's browser sorts the `.adv`
      files by name, so a bank no longer shows in the original's slot order; the next release's `.adv`
      files get new names, so a user who unzips over 0.1.0-beta.1 keeps the old, numbered files beside
      them (say so in the release notes); `check_presets` (unique names) and the preset-name rule in
      `docs/presets.md` (P-rows) follow.
- [ ] **Sync in the converted presets (user, 2026-12-01: "the sync settings of the Reaktor presets seem not
      taken over; where a snapshot is on Manual, map to the voice's Man note").** Found: where a snapshot
      stores its sync knobs, the conversion maps them, Manual included, to the voice's "Man ‹note›" (e.g.
      Mongrel 027 DancingRings 2: voices 2–8 on Man C♯ … Man G, in the JSON and the `.adv`) [code:
      `tools/local/tg_snapshots_to_json.py` `sync_index`; `dist/…/mongrel/027 DancingRings 2.adv`]. But only
      **21 of 309** presets store sync at all (Mongrel 13, m9dfukc 8); the other 288 (the three older banks,
      37 of Mongrel's) store no sync knob and take tg's default Off (`docs/presets.md` §1.2, §2.10). In
      Reaktor such a recall keeps the previous state or sets the knobs' **"Default if Missing"** value —
      if that is Manual, Reaktor plays those voices on Manual where tg plays Off [hypothesis;
      `docs/presets.md` §7 "Default if Missing … sync" open]. To do: (1) the user names a preset where the
      sync differs; (2) read the Sync knobs' Properties (Default if Missing, value) in Reaktor (remote
      control, read-only, or the user); (3) if Manual: the converter writes "Man ‹note›" for every voice
      whose snapshot stores no sync (also Sync Length / Sync Phase / Level by the same rule), regenerate,
      re-match levels, new `.adv`; note that a voice on Man without MIDI runs free, as on Off, until a note
      C … G (A for all) restarts it.
- [ ] **Meter bars in one colour (user, 2026-12-02):** the two output meters still show Live's coloured
      bars, because `scripts/bootstrap_shell.py` sets no meter colours. Make them monochrome like the
      rest of the face; aliasing already does this with a script that sets the graphite colours (its
      decision D39). Decide first whether the device needs its own meter at all: the user asks this,
      since Live shows a level meter at the right edge of every device and its own instruments, such as
      Operator, have none. If the meter goes, this item goes with it.
- [ ] **Push, revisited (user, 2026-12-01, F7):** not every parameter belongs on Push; decide with the
      user which banks stay (today 8 banks, every automatable parameter); what a Push button does with
      the three-step AA.
- [ ] **User, listening, the rest** (limiter after the device, monitor down): the scope's trail and L/R
      view with real signals; the dice and the NET rewiring by ear; Reverb On by ear (check 25); the
      dotted values; the open questions of `docs/face-r2-2026-12-01.md` (the Sync order by family vs. by
      duration for Push encoders and automation sweeps, R4; the 12-px dice, R5) and
      `docs/overnight-2026-12-01.md` "Open questions for the user" (Q1–Q5, S1–S9); the reverb
      (`docs/reverb.md` §12, "Open" 1–7); the Damping dial's spread (`docs/shell.md` item 11). Everything
      decided unattended (N1–N15, `port-decisions.md` §9, `reverb.md` RV1–RV18) stands until the user
      changes it.
- [ ] **Presets, A/B against Reaktor (started 2026-12-01, the first finding above):** the user compares
      the release presets (`dist/Tangled Geometry/Presets/`) in one Live Set with Reaktor as a plug-in,
      levels matched by ear (the presets sit at −20 dBFS rms); first the three `quiet` ones and the 50
      whose Mults differ from 1 (`docs/presets.md` §2.8, §4).
- [ ] **The seven `xy-from-mults` presets** (`docs/presets.md` §2.8): a recall in Reaktor sets X / Y to
      the stored positions (user, 2026-12-01), so the stored Mults stay (`--mults stored` for the 49 whose
      Mults follow their X / Y). Open: the seven whose stored Mults contradict their stored X / Y (the
      converter set X / Y to the point that gives the stored Mults); judge them in the A/B; if the
      original plays them by the fader positions, the converter needs a third mode.
- [ ] **Brilliance:** the output holds very little above 12 kHz (tone −59 dB, rhythm −68 dB of the
      total; AA hardly changes it, `check_aa.py`); compare with renders of the original (48 kHz and 2×)
      once recorded.
- [ ] **Display cost** (check 16): the two displays cost about 9 points of a core in Live after display
      round 3 [measured: Live harness 2026-12-01, `docs/live-test-2026-12-01.md` "Round 5";
      `docs/display-cost.md`]; the device adds about 30 points out of view (55 against 25) while Live's
      meter shows 5 %: measure an empty Max Instrument as the baseline, then decide the frame rates by
      eye (the `fps` message). r3's trail and L/R view not measured in Live.
- [ ] **Reverb A/B against Reaktor** (`docs/reverb.md` §12): one render each for the shelf shape, the
      Diffuser Delay's sign and minimum, the Smoother's restart rule and the Crossfade law; then the whole
      reverb against the original. `docs/renders.md` still describes the render copy with the R60L Reverb
      removed: it needs the reverb back in R1–R3 and a module render of its own. Also open: a
      sample-by-sample comparison of the compiled reverb with the reference (needs test outlets).
- [ ] **User, in Reaktor:** the readouts N1–N4 and module renders M1–M5 of `docs/renders.md`, M1 (table
      timing) first; then the render copy without Boost and reverb and the instrument renders R1–R3 at
      48 kHz and with 2× oversampling. Test inputs in `reference/renders/inputs/` (local only).
- [ ] **After the probes:** fix `xorder` and `xfclip`, fit the band-pass, the saturator and the
      normaliser law to M2–M5, and start `docs/deviations.md`.
- [ ] **X/Y law in Reaktor:** the corner-distance law is built from the original's structure; the IC
      scaling onto the Mult faders is [hypothesis] and a quantisation to their step size 0.01 [open]
      (`signal-flow.md` §5, `port-decisions.md` §9.3). In 50 of the 57 snapshots that store X, Y and the
      Mults every Mult equals `round(1.5 − d_k(X, Y), 2)` [observed: parser, `docs/presets.md` §1.5]; a
      readout of the Mult faders at an X/Y corner in Reaktor stays the direct proof.
- [ ] **User:** move the working copy `reference/reaktor/TG-1S_v1.1.ens` (with the bank `m9dfukc`) to
      `reference/reaktor/learning/` and put the untouched original from the User Library back as
      `TG-1S_v1.1.ens` (checksum of the first state in `reference/reaktor/README.md`); then update the
      README table.
- [ ] **Provenance:** version and terms from the two User Library pages (automated reads refused, HTTP
      403; the user can paste them).
- [ ] **Variants at rest (`_legacy/`):** D on an audio track with a clip (round 3 had no Library
      source); frozen copies of the main device and the variants in one Set (check 21). **tg D "Guest",
      when it is taken up again** (user, 2026-12-01): band-specific envelope followers instead of the
      per-voice Syncs.
- [ ] **Later: the voices as modulators for other devices, in a fold-out section** (user, 2026-12-01; shared
      with aliasing): root `TODO.md` "Feature for aliasing and tg".
- [ ] **Later (v0.2):** randomisers beyond the dice. Dropped for now: the per-voice X/Y outputs. Boost
      is the development Param `boost` (N7, Q2).

## Open checks in Max/Live

Numbers shared with the other TODO files. Face checks every device relies on (13–16, 22) are in the
root `TODO.md`; tg's results for them are recorded there.

| # | Check | Why |
|---|---|---|
| 17 | tg's face at 1× in Live, light and dark: Tiny Level dials, 34-px Sync menus with "1/32T", 4-px table bands, 68-px bars (enough?), label glyph rows — **partly answered, light theme:** at true 1× the Tiny Level dials are readable, "1/32T", "1/16T", "1/1T" fit the 34-px menus with margin and the ♯ glyph renders, the 4-px table bands and read heads show, the bars follow values set through the LOM, the label glyph rows are legible with no overlap of "Osc" and "Table"; after shell round 3 Size / Decay read "12" / "36" and the voices display has no frame [measured: Live harness 2026-12-01 on bundled Max 9.1.5, `docs/live-test-2026-12-01.md` §2.5 and "Round 2", captures `build/tg/live/08-face/`, `11-recheck/`]. **Face r2c, light theme shown:** the 18-px Edit Mode tab draws its three icons, the three frameless dice (2 / 3 / 4 pips) are crisp at 1×, one table band with the read heads split blue over pink, "×1.00" inside the voices display at the top right of the bars, "1/4D", "1/8D", "1/1D" fit the 34-px menus with margin while **"1/32D" fills its menu almost edge to edge** (legible; the flash outline touches it), a voice on Man shows its note alone in the accent, the Reverb On pill filled / outlined, the NET view drawn; the same layout as the preview render [measured: Live harness 2026-12-01 on the standalone Max 9.2.1, `docs/live-test-2026-12-01.md` "Round 6" §6.4, §6.5, captures `build/tg/live/16-r2/face/`, `clicks-net/`]. Round 6 found the factor readout on the ∅ line of the Freq / Amp pages (finding 2), fixed by V10 (`docs/gui.md` §4.1). Open: the dark theme (the harness cannot switch Live's theme), whether the bars are enough (by hand) | `docs/gui.md` §10, §11 |
| 18 | Transport edges in Live: what `plugsync~` / `plugphasor~` deliver while stopped and before the first play, during a count-in (negative positions), at loop wraps and position jumps, and whether synced voices stay on the grid there — time signatures **answered:** in 6/8 and 3/2 both count quarter notes, a 1/4 voice resets +1 sample after every quarter as in 4/4 [measured: Live harness 2026-12-01, `docs/live-test-2026-12-01.md` §2.4] | `port-decisions.md` §9.1 "Jumps", §9.5; `check-instrument` does not cover them |
| 19 | Push banks: the 8 banks in Live's Parameter Banks window and on Push (names; Main buttons Sync On, Hard Sync, Anti-Aliasing, DC Block — what a button does with the three-step AA; Reverb bank button Reverb On; the dice and resets have no Push control); the legacy variants' banks the same way (tg B keeps Trig). Still open (no Push in the harness; the LOM shows parameters, not banks). The user wants to revisit Push as a whole first (Next) | `docs/gui.md` §8, `docs/shell.md` item 11; the LOM does not show banks |
| 20 | Mouse paths in Live: a bar drag (sound follows during the drag, twins update at mouse-up; undo: check 13), a scope X/Y drag moves the X / Y dials, Display View (SCOPE · NET) survives a Set reload, the sync flash of a voice on Man (not caught in the captures). Face r2c: Trig is gone (MIDI A instead; shown in standalone Max, `build/tg/smoke/summary.txt` midi.*); the dice and the NET rewiring are checks 23 and 24. **Bar drag answered:** in Draw the bar follows during the hold while the parameter and its Value twin keep the old value; at the release only that parameter changes (0.50 → 0.549, "0.55"), one undo step; the "NET" / "SCOPE" header switches the view by a real click [measured: Live harness 2026-12-01, `docs/live-test-2026-12-01.md` "Round 6" §6.5 (a), (d), `build/tg/live/16-r2/clicks/`, `clicks-net/`]. Open: Display View across a Set reload (stored-only, not in the LOM), a scope X/Y drag, the sync flash of a voice on Man | `docs/shell.md` items 7, 10; the harness's clicks need an Allow dialog first (`live-test-2026-12-01.md` §2.7) |
| 21 | Frozen copies of tg A and its variants in one Set: do the runtime files they share by name (`tg_paint_*.js`, and `tg_voices.js` / `tg_scope.js` in A and B) collide? Unfrozen, A + B and A + D in one Set give no console line [measured: Live harness 2026-12-01, `docs/live-test-2026-12-01.md` "Round 3"] | the variants share one folder; release question |
| 23 | tg A's dice in Live (face r2c): a real click on each die rolls its row once (Value die: the shown channel's eight values; Level die: the eight levels; Sync die: a note value for each voice on a note value, voices on Off or Man untouched); the Value row, Level dials and Sync menus follow and so does the sound; the die draws pressed while held; how many undo steps one roll makes (up to eight writes, check 13) and whether arrangement recording captures it. **Answered except recording and the pressed look:** each real click changed its row once, Value die 8 of 8 FM values, Level die 8 of 8 levels, Sync die only the voices on note values (Off and Man untouched), **one undo step per roll** (one undo restored all eight, redo brought them back) [measured: Live harness 2026-12-01 on the standalone Max 9.2.1, `docs/live-test-2026-12-01.md` "Round 6" §6.5 (c), `build/tg/live/16-r2/clicks/log.json`]. Open: arrangement recording of a roll, the die drawn pressed while held, the sound by ear | `docs/gui.md` §5, R6; `docs/shell.md` item 5 |
| 24 | The NET view in Live (face r2c): SCOPE · NET by a real click; hovering / clicking a node selects the voice (columns highlight); dragging a read dot onto another node rewires that voice (the bar on the Freq / Amp page and the sound follow during the drag, the Value twin updates once at mouse-up, one undo step); Cmd-drag gives an in-between position; a drag onto ∅ sets the value to 1.00; a click on empty space deselects; back to SCOPE the X/Y drag still works; in tg B a drag writes nothing. Click coordinates in `build/tg/r2/net-notes.md` "Live clicks". The message paths ran in standalone Max with the mouse handlers called by message [measured: `test/net/run_net.sh`, `build/tg/net/summary.txt`, 14 / 14]. **Mostly answered:** "NET" / "SCOPE" switch the view by a real click; hovering / clicking node 3 selects voice 3 in both displays; dragging its freq dot to node 7 changed only 3 Freq Read (0.5 → 0.855, as predicted), its amp dot to ∅ only 3 Amp Read (0.5 → 1.00); during a held drag the dot is ringed over the target, the footer names it and the Freq bar follows while the parameter and its twin keep the old value until the release; **one undo step per rewiring drag**; a click in the empty centre deselects [measured: Live harness 2026-12-01 on the standalone Max 9.2.1, `docs/live-test-2026-12-01.md` "Round 6" §6.5 (a), (b), `build/tg/live/16-r2/clicks-net/`]. Open: Cmd-drag between nodes, the X/Y drag back in SCOPE, a drag in tg B writing nothing | `docs/gui.md` §4.2, G14; `docs/shell-interface.md` §4 |
| 25 | Reverb On by ear (user): switching off and on gives no click (30-ms crossfade), Off cuts the tail and leaves the dry voices with the Boost, On starts from an empty reverb; the toggle pill reads on / off in both themes; Live's CPU meter drops with Off. Offline [measured: host, `build/tg/log/host-run.log`: fade 30.0 ms, steps 0.93 × the signal's own, rvon 0 = the rvmix 0 path, 60 s render 1.15 s against 1.50 s]. **In Live through the LOM (round 6):** switching off cuts the tail (−42.5 → −70.6 dBFS within 90 ms, exact zero 0.5 s later) with the largest step 0.18 × the signal's own; switched on again in silence the output stays exact zero (the reverb starts empty); with the voices running at Mix 30 off and on stay at 0.91 × / 0.72 ×; switch-off is clean at every Mix; the pill reads filled / outlined in the light theme [measured: Live harness 2026-12-01, `docs/live-test-2026-12-01.md` "Round 6" §6.3, §6.4, takes `build/tg/live/16-r2/reverb-tail`, `reverb-toggle`]. Round 6 found a bright burst on switch-on at Mix 60 / 100 (finding 1; takes `reverb-toggle-mix100`, `-mix100-b`, `-mix60-b`), fixed in the engine by E7 (the reverb's input fades in over 50 ms; host 132 / 132). Open: by ear (the switch, the cut, the switch-on), the dark theme, Live's CPU meter with Off | `docs/engine-interface.md` §4 `rvon`; G26 |
| 26 | Dotted Sync values on Live's transport (face r2c): a voice on 1/4D restarts every 1.5 beats while Live plays, after a loop wrap and a position jump too; the Sync menus list 22 items and a voice set to a dotted value from Live (LOM) shows it. Host-measured only [measured: host, `build/tg/log/host-run.log`: dotted periods 1.5 × the straight value within ±1 sample at 120 / 90 BPM, 48 / 44.1 kHz]; standalone Max: a Sync menu takes 17 (1/4D) [measured: `build/tg/smoke/summary.txt` sync.dotted]. **Answered for the running transport:** in Live every Sync lists the 22 items in R1's order, default Off; voice 1 on 1/4D resets on 15 of 15 and on 1/8D on 32 of 32 grid points of 1.5 / 0.75 beats, +1 … +2 samples after each (1/4 for comparison: 23 of 23 at +1) [measured: Live harness 2026-12-01 on the standalone Max 9.2.1, `docs/live-test-2026-12-01.md` "Round 6" §6.1, §6.2, takes `build/tg/live/16-r2/sync-v1-q-dot`, `sync-v1-e-dot`, `sync-v1-q`]. Open: loop wraps and position jumps (check 18) | `docs/engine-interface.md` §4 `sync1..8`; R1 |

## Done

- 2026-12-01: **Released 0.1.0-beta.1** (tag `tg-v0.1.0-beta.1`, GitHub pre-release, asset
  `Tangled-Geometry-0.1.0-beta.1.zip`): frozen by the user with Live's bundled Max 9.1.5
  (`dist/Tangled Geometry/Tangled Geometry.amxd`, local); the `.adv` template from the frozen device
  (`presets/A/_template.adv.xml`), 310 Live presets (`Init` and a folder per bank, the bank folders
  named after the banks without the order prefix, user); `tg-overnight` merged into `main` (fast
  forward) and deleted. The user's preset A/B against Reaktor started (the metallic finding, Next).
- 2026-12-01: **The round on Live's bundled Max 9.1.5** (`e72957c`, the user): loads and plays as intended,
  no error line from the device [log: `Log.txt` "Max: Version 9.1.5" 18:13; `testlog/tg/2026-12-01.md`].
- 2026-12-01: **The Levels ramp over 20 ms** (user; the open item from Live round 6, finding 3: all eight
  Levels jumped 0 → 1 took the output to 0.98 in one sample): `lvl1..8` reach the voices through a 20-ms
  linear ramp (`gen/tg.genexpr` `lsm`), so automation, the Level die, the row reset and Live's reset to
  default no longer jump; a reset sets them at once. **Measured:** gencheck 9.1.5 / 9.2.0; gen~ export and
  host test all passed (new `check_levels.py`: 0 → 1 rises over the ramp, 1 → 0 is exact zero from 21 ms;
  137 renders with constant Levels equal to r5 sample for sample; the three with a Level change equal up
  to it) [`build/tg/log/host-run-r6.log`]; smoke test console 0 errors / 0 warnings, Hard Sync toggles on a
  bang as the other toggles (not in the init chain) [`build/tg/log/smoke-r6.log`]. Also fixed: `run.sh` had
  lost its `R` / `RV` lines in the documents' cleanup (`9bcc6b7`, comment edit), restored.
- 2026-12-01: **Presets converted again** from the ensemble's 14:20 save (two new snapshots in the user's
  bank `m9dfukc`: 007 syncopating, 008 live is fading; the other 307 unchanged) with the updated local
  converter (`tg.amxd`, no `fast-sync`, level match on the r5 engine): every earlier preset identical except
  Output, 302 of 309 within ±1 dB of −20 dBFS rms; the bank folders named after the banks, without the order prefix `1a-` … `1e-` (user) [measured: `build/tg/presets/convert-r5.log`, local; `docs/presets.md` §1.1, §4]. The user's
  hand test of r5 in Live (standalone Max 9.2.1): everything as intended (`testlog/tg/2026-12-01.md`).
  Dropped (user): a Shift + double-click gesture on the Level dials (a `live.dial` reports no
  double-click; no hack).
- 2026-12-01: **Preset levels re-measured with the r5 engine** (AA 2×, `xsyncfm` 1, `syncsoft` 1 ms):
  median shift −0.02 dB, 18 moved by more than 1 dB; the 16 with Output headroom re-matched to −20 dBFS
  rms, now 300 of 307 within ±1 dB; W 30 flagged `quiet`; the `fast-sync` flag and its sentence in the six
  `m9dfukc` info texts removed (they run free as in the original with Hard Sync off) [measured:
  `build/tg/presets/levels.tsv`, `levels-rematch.tsv`, local; `docs/presets.md` §2.10, §4].
- 2026-12-01: **Documents brought in line with face revision 5** (cleanup run, this session): `gui.md`
  as built (one table of revisions, current rects and Push buttons, 67 + 3 parameters, the buffers, the
  trail and L/R view, the Sync die, resets and Shift-click), this file's Status and Next consolidated,
  the shell, engine, preset documents and the scripts' docstrings checked against the code.
- 2026-12-01: **Face revision 4 and r5** (with the user, `docs/face-r4-2026-12-01.md` F1–F10, `gui.md`
  G34–G41; commits `6877912`, `25fa088`, `433043c`): Reverb On and the row resets in front in the box
  order (clickable); the Sync die rolls Off too (6 / 26) and is inactive with all voices on Man; the
  scope's line quieter; **Sync On** (536 112, FM glide 500 ms); **AA Off · 2× · 4×**, default 2×, at
  770 147 with DC above (load = reset fixed); Reverb On's glyph at 652 112; **Shift-click** on the Value die
  and reset = all four channels; **Hard Sync** (`xsyncfm` default 1, the grid as the original; "Hard" at
  592 128, "Sync Len"); the fast oscillator's resets declicked over 1 ms (`syncsoft`, Puckette
  switch-and-ramp; research note `sync-reset-clicks-2026-12-01.md`). **Measured:** `tools/check.sh tg`
  OK (55 Node tests); host test all passed at r4 and r5 (every earlier scenario bit-identical; CPU Off /
  2× / 4× 1.54 / 2.54 / 4.38 s per 60 s; with Hard Sync the click after a pulse +10.2 → +1.2 dB)
  [`build/tg/log/host-run-r4.log`, `host-run-r5.log`]; smoke tests clean [`smoke-r4.log`, `smoke-r5b.log`];
  Live harness on r4: four takes PASS, 66 parameters [`testlog/tg/2026-12-01.md`]. Gemini: sessions
  `aa20ecf5` (engine review), `6e036cb7` (`xsyncfm` 1), `c51f5d51` (the declick). Heard by the user: AA 2×
  ≈ 4×, `xsyncfm` 0 clearly better than 2, `syncsoft` 1 ms chosen from renders.
- 2026-12-01: **Face revision 3, the rename, legacy variants** (with the user, `docs/face-r3-2026-12-01.md`
  S1–S10, `gui.md` G28–G33; commit `0f03bcc`): row resets, Reverb On as a power glyph dimming its panel,
  AA (2× inside gen~) in Run's place, the scope's 20-ms line trail and L/R view. The instrument named
  **Tangled Geometry**, the file `tg.amxd` (was `tg A.amxd`); tg B and tg D frozen and loadable in
  `_legacy/` (smoke tests OK there); Hocket built from tg B (`devices/hocket/`). **Measured:** host test
  (AA off = r2 in 118 / 118 renders), smoke tests, Live harness (console clean, 65 / 65 parameters, takes
  finite with AA on and off) [`testlog/tg/2026-12-01.md` "Face revision 3"]. The open item "tg B without
  its runtime files in Live" (a `tg B` loaded from a place without `devices/tg/`'s files, 09:47) is moot
  since B lies in `_legacy/` with its own copies.
- 2026-12-01: **First listening (user):** tg A the main line; tg B "Step" liked at Step 100 % → Hocket;
  tg C "Chord" dropped (idea in `docs/variants-ideas.md` §4); tg D "Guest" rests. A backup of all four as
  built: `dist/backup/tg-2026-12-01-overnight-91f31ca.zip` (local) and the local branch
  `backup/tg-overnight-2026-12-01` (commit `dfebe5d`).

- 2026-12-01: **Face revision 2 (r2c) of tg A and the original's presets** (autonomous run on
  `tg-overnight`, the user away; decisions R1–R8 and the stage log in `docs/face-r2-2026-12-01.md`).
  From the user's notes after the first listening: (1) dotted Sync values, (2) one table band with both
  read heads, (3) a narrower edit-mode column, (4) Trig out, a die per row, (5) a Reverb on/off switch,
  (6) Key, deferred (G27). **Built:** the engine's 22 Sync choices (Off 20, Man 21) and `rvon` (30-ms
  crossfade, reverb skipped and restarted empty; `engine-interface.md`, `port-decisions.md` §9.7); the
  displays (one 5-px band with split heads, 72-px bars, the X/Y factor inside the display, the dice,
  10 × 11 tab icons; `gui.md` G20–G27); the NET view redrawn (read dots on two tracks, arrows, self-read
  loops) and made an editor (drag a dot onto a voice or ∅; `net_model.ts`, G14); the shell regenerated
  (852 px, Trig gone, Reverb On on the Reverb Push bank, three parameterless dice, `xyinside 1`,
  `rewire 1`; `shell.md`); `tg B.amxd` / `tg D.amxd` untouched, their generators on a frozen v0.1 copy
  (R2). The six snapshot banks decoded (308 snapshots, 61 entries each, checked against capture 17:54)
  and 307 converted to presets in `presets/A/` (user: all banks, R7), level-matched offline (301 of 307
  within ±1 dB of −20 dBFS rms) (`docs/presets.md`); `tools/m4l_presets.py` reads bank folders.
  **Measured:** host test 129 / 129, every earlier render unchanged with `rvon` 1 [log
  `build/tg/log/host-run.log`]; 61 Node tests; standalone smoke tests of A (console clean, cords 840 / 840,
  Man 21, dotted 17, Reverb On 0 / 1, the dice fed `bang` 8 / 8 / 1 writes, no `xy` after `xyinside 1`,
  default peak −0.5 dBFS) [`build/tg/smoke/summary.txt`], B [`build/tg/smoke-b/summary.txt`] and D
  [`build/tg/smoke-d/summary.txt`]; the NET run 14 / 14 [`build/tg/net/summary.txt`]; preset levels
  [`build/tg/presets/levels.tsv`]; `tools/check.sh tg` OK [`build/tg/r2/docs-check-full.log`]. **Gemini:**
  a consult on the r2b face (session `6b57719f`, R4) and a Mode 5 check of the snapshot decoding (session
  `b2afa5e5`, R8; the recall reset taken as a known difference, an open question in Reaktor). Committed
  as `3e678c8`. **Live harness round 6** (10:36–10:56, Live 12.4.16 on the standalone Max 9.2.1, light
  theme, all tracks at −inf; `docs/live-test-2026-12-01.md` "Round 6 — face r2", evidence
  `build/tg/live/16-r2/`): console clean, 65 / 65 parameters match (Reverb On in, no Trig, 22 Sync items),
  default take PASS (0.20 dB from round 5's), dotted resets on Live's 1.5 × grid, Reverb On through the
  LOM (tail cut without a click, empty restart), the face at 1×, real clicks on tg's own device (lead's
  R9): one undo step per die roll, NET rewiring drag and bar drag; tg B alone and beside A clean (68 / 68);
  CPU as round 5. **Two defects found and fixed:** (1) a bright burst on Reverb On's switch-on at high Mix
  → E7, the reverb's input fades in over 50 ms after a start by `rvon` (host test 132 / 132, the burst's
  high band from +28 / +23 dB to within +2 dB of a reverb that was on throughout) [`build/tg/log/host-run.log`,
  `build/tg/r2/engine-notes.md` E7]; (2) the factor readout on the ∅ line of the Freq / Amp pages → V10,
  zone label and readout never overlap (62 Node tests) [`build/tg/r2/display-notes.md` V10]. A third
  finding (Levels unsmoothed) is an open item above. **Both fixes re-checked in Live** (same harness, Max
  9.2.1): after switch-on the share above 4 kHz is within about 1 dB of the steady state at Mix 100 and 60
  (was 35–42 dB above), the largest step 1.04–1.12 × the steady state's (was 6–20 ×); "×1.00", the ∅ line
  and its label do not overlap on the Freq and Amp pages, also with X/Y moved; smoke A / B / D and the NET
  run (14 / 14) repeated with the final bundles [measured: `docs/live-test-2026-12-01.md` "Round 6,
  re-check after the fixes", `build/tg/live/17-r2-recheck/`]. Not heard.
- 2026-12-01: **Overnight run, unattended** (branch `tg-overnight`; the user away, no questions asked;
  log, decisions and open questions in `docs/overnight-2026-12-01.md`). **Built:** the engine additions
  (per-voice sync on Live's grid from `plugphasor~` + `plugsync~`, Man trigger counters for Trig and the
  MIDI pitch classes, Macro X/Y with the corner-distance law read from the original's structure, the
  buffers `---tgstate` / `---tgscope`; `docs/engine-interface.md`, `port-decisions.md` §9); the reverb,
  re-derived from the R60L macro the original embeds, with Boost (`gen/lib/tg_reverb.genexpr`, one
  cross-coupled loop, RV1–RV18 in `reverb.md` §10; a numpy reference equals the GenExpr text in 5
  scenarios); an output ceiling (`port-decisions.md` §3.9); displays and painters in TypeScript (47 Node
  tests after display round 2, Pillow preview); the shell generator and `tg A.amxd` (864 px, 68
  parameters, 65 automatable, 8 Push banks; `docs/shell.md`); the smoke test `test/smoke/`; README,
  CHANGELOG, README images. **Measured:** host test of the C++ export 105 / 105 (sync within ±1 sample at
  120 / 90 BPM and 48 / 44.1 kHz, X/Y factors within 1e-7 of the law, reverb tail falls, decay 2.95 s at
  the defaults, Mix 0 + `boost` 0 equals v0.1 sample for sample, 60 s render in 1.42 s) [log
  `build/tg/log/host-run.log`]; smoke run clean twice, default peak 0.949 with the ceiling (33 clipped
  samples before it) [`build/tg/smoke/summary.txt`]; Live harness rounds 1–2 on Live's **bundled Max
  9.1.5** (`docs/live-test-2026-12-01.md`): console clean, 65 / 65 visible parameters match, healthy
  takes, a 1/4 voice resets +1 sample after the beat in 15 of 15 periods, 6/8 and 3/2 as 4/4, a MIDI note
  restarts a Man voice about 3 ms later, check 14 shown, the custom unit "%0.0f" shows Size / Decay as
  "12" / "36", DSP about 5 % on Live's meter, the displays about 23 → 18 points of a core. **Gemini
  consults:** reverb (session `b1f820aa`, Mode 5 + Mode 1): six of seven claims confirmed, the disputed
  L/R shelf corners settled by the crossed loop (both readings half right, N12), four DSP points taken,
  its GenExpr claims checked against gen-pitfalls (nested `require` true, `History` in functions false;
  `reverb.md` §10.1); sync (session `c41b9c16`, Mode 1): the reading of the original confirmed, the
  three-way reset switch taken, its default 1 and a softened reset not taken (to be judged by ear),
  Sync Phase as the reset phase confirmed (`port-decisions.md` §9.6). **Decisions (Claude's, open to the
  user):** N1 `tg A.amxd` and the variant names; N2 the engine's Param contract fixed up front; N3
  parallel subagents, the lead commits; N4 the run's tick schedule; N5 reverb structure-matched with
  safety changes; N6 Gemini's reverb points weighed; N7 Boost as the Param `boost`, default on; N8
  `xsyncfm` default 2 (every pulse resets both oscillators); N9 no pulses while stopped, 1/32T and 1/32
  follow their labels, X/Y factor exactly 1 at the centre, scope ring D = 16 at 48 kHz; N10 variants B
  Step, C Chord, D Guest; N11 variant files in the main tree; N12 one cross-coupled reverb loop and the
  `gen/lib/` inlining; N13 reverb defaults (Size 12, Decay 36, Mod 0.5, Mix 30 %, Hi Cut 6); N14 the
  output ceiling; N15 the reverb's feedback limiter at 2^20. **Variants** B, C, D built (engine copy,
  shell, displays, host test and a null test against A, smoke run each) and loaded in Live (rounds 3–4:
  consoles clean, parameters match; B changes on the grid, spectral flux 2.71 × after the steps; D loads
  as an Audio Effect and follows Listen; C in tune within about 1 cent, two behaviour problems routed).
- 2026-11-30: **Face decided** (`docs/gui.md`): research note
  `docs/research/notes/m4l-array-editors-and-displays-2026-11-30.md` (array editors over automatable
  twins after SQ Sequencer, undo, gen~ display buffers, Push banks, XY pads, the Lissajous scope, per-voice
  controls); two blind pitch rounds Claude vs Gemini with cross-critiques and mock-ups (local,
  `build/tg/design/`); the user's feedback (tall bars per channel page, oscillator strip and table bands
  with read heads, level dials and sync drop-downs per voice, the scanning scope with a network view,
  X/Y and the curves prominent, the three editor modes, the reverb, a sync flash); **grilling Q1–Q14**
  (user: Q1, Q2, Q4, Q6–Q13 yes; Q3 → no Mult controls, X/Y act in gen~; Q5 → drop-down; then Q3a, Q6a,
  Q14 "alle ja"; names "FM" / "Read"); Gemini's final check of the drawing (5 details, 4 taken over);
  Damping: after a big knob in two places the user chose a regular dial with an accent arc above
  Output (variant A of three; the face is 864 px wide). Scope changes: per-voice sync and X/Y are v0.1, the R60L reverb comes back
  (`port-decisions.md` D3).

- 2026-11-30: **Grilling round 4** (after the first host test): (Q1) a DC blocker after the saturator
  as an on/off switch, default on (`port-decisions.md` §3.9); (Q2) the face is essential: it gets a
  session of its own with thorough research to the best Max for Live UI standards, like the GUI round
  of `aliasing`, before the shell; (Q3) commit the engine.
- 2026-11-30: **v0.1 engine built and host-tested** (`gen/tg.genexpr`, `test/host/`): gencheck 9.1.5
  and 9.2.0 clean; C++ export through `tools/gen-export.sh tg`; all host checks pass [measured: run
  2026-11-30]: two renders of a state are bit-identical; after Off and On the first second repeats
  exactly; the voices reach full scale in the rhythmic range (sum before the output normaliser −4.5 dB
  re one full-scale voice, so the 1e-30 floor holds); `xorder` 1/2 and `xfclip` 0 change the sound
  audibly (max difference 0.6–0.7), which is why M1 and N1 matter; extremes and parameter jumps stay
  finite at 44.1, 48 and 96 kHz; the DC blocker removes the DC plateau of the all-zero state (0.875 →
  0.0000). 60 s render in 0.89 s (export, one core; CPU in Live not measured).
- 2026-11-30: **Grilling round 3, port decisions for v0.1** (user: "alle ja"; `docs/port-decisions.md`,
  `docs/renders.md`): (Q1) round 2 Q6 refined: Reaktor's module sorting with both "Z" delays, the
  table step switchable (default: reads see the previous sample) until probe M1 decides; (Q2)
  crossfade X clipped to 0..1 until readout N1; (Q3) table entries 8–63 stay 0; (Q4) Damping = the
  normaliser's release, global, 2.3 ms … 23 s to −20 dB, default 2.3 s; (Q5) On resets the engine and
  fades over 20 ms; (Q6) output = stereo normaliser, saturator, Level −48 … 0 dB, safety clip; (Q7)
  no internal 2× in v0.1, the 2× A/B runs Live at 96 kHz; (Q8) Gemini's Mode 1 points weighed: the
  1e-30 normaliser floor stays, no phase offsets, `wrap` phase taken over, the MHz FM region kept;
  (Q9) the render plan; (Q10) `tools/check.sh` skips the README-parameter step while a device has no
  `.amxd`.
- 2026-11-30: **Gemini Mode 1 consult** on the v0.1 DSP direction (session
  `0df089e9-00b6-4c64-8ac9-b77e20b6c736`): agreed with the direction, the order with both "Z" delays,
  the zero table and the crossfade clip as default; expects Reaktor to step the table per voice
  (write, then read); its divergences and how they were weighed in `docs/port-decisions.md` §8.
- 2026-11-30: **Gemini Mode 5 cross-check against the captures:** all eight claims confirmed (shared
  table, table Properties, module sorting and "Z" markers with the loop reasoning, `OldNewParaSwitch`
  and `BPMSync` wiring, Sync Pulse pairs read from the file, smoother times, the new types, no wire
  contradicting the parser); one extra note rejected ("Always Active" on the Out smoother;
  `docs/inventory.md`, "Cross-check"). The screenshots were also copied to
  `reference/reaktor/screenshots/` (by the user, 114 files, gitignored).
- 2026-11-30: **User answers after the capture session:** the "damping time" is the Peak Detect's
  Rel (60) and becomes a parameter of its own in the port; View B is only the enlarged XY scope
  (captured 18:05 with the user's OK to click the A/B view button, set back to A); the original runs
  at 48 kHz, sometimes with Reaktor's 2× oversampling; Gemini Mode 5 cross-check: yes; commit: yes.
- 2026-11-30: **Capture session through the Reaktor remote control** (17:42–17:54, user's session,
  audio off, navigation and selection only, nothing saved, no panel control touched; 105 screenshots
  in `tools/local/out/tg/captures/`). C1–C8 done apart from the control-rate setting
  (`docs/inventory.md` §11). Findings: the **AmpTable shares the FreqTable's data** (same table file,
  Clients 2, identical displays), so the amplitude path is live; table 64 × 1, Backup With Structure,
  linear X interpolation, clip, index units; smoothers 452 = audio smoothers, 500 ms on frx/arx/fm,
  20 ms on the output level; Par Sync / Par FM and the 2-Pole Filter have no mode Properties;
  crossfades and pan linear; **module sorting** read: AmpTable read (6) before the voice chain, table
  write/read (14) after it, "Z" at Par FM's F and at the switch's Par Sync input, so the amplitude loop
  is one sample and the frequency loop one or two (`docs/signal-flow.md` §4); `OldNewParaSwitch`
  runs Par FM above 1 Hz, Par Sync at or below; types 27, 36, 112, 113, 118, 120, 121, 124, 125, 127,
  154, 240 (Sync Pulse; parser pairs = Rate/Duration in ticks at 24 per quarter), 316/318
  (Hi/Lo Shelf EQ), 452, 455 (Tempo Info), 464 (Snap Value), 526 confirmed; sync choices 0 and 6 have
  a pulse rate that does not fit their FM multiplier.
- 2026-11-30: **Grilling round 2** (user: "alles ja, wie vorgeschlagen"): (Q1) the Reaktor remote
  control becomes a read-only exception in `AGENTS.md`; (Q2) Claude takes the remaining captures that
  way in a separate session; (Q3) **v0.1** = the 8-voice engine (Par oscillators driven by linear FM,
  the cross-voice table, crossfades, 2-pole band-pass, peak normaliser with Rel, stereo pan), the four
  per-voice channels as 4 × 8 editable values, the Mult knobs, the shape knobs POWER/ALT, per-voice
  level and a safe output stage; tempo sync, XY → Mult pad and randomisers in v0.2; Boost, reverb and the
  X/Y outputs dropped for now; (Q4) 8 voices, fixed; (Q5) an instrument device that runs free with an
  on/off switch, no MIDI notes in v0.1, tempo/transport only with the v0.2 sync; (Q6) one gen~ runs all
  eight voices per sample in a fixed order and every voice reads the table state of the previous
  sample (explicit one-sample delay), compared with renders statistically; (Q7) the user restores the
  untouched original as the reference and moves the working copy to `learning/`; (Q8) commit.
- 2026-11-30: **Reaktor remote-control probe** (`orca computer`, user's session, audio off, nothing
  saved): works through background coordinate clicks and window screenshots. Confirmed module types:
  Par Sync / Par FM (the voice oscillators), Crossfade, 2-Pole Filter, Peak Detect (the limiter in the
  feedback, Rel = 60 → about 2.3 s to −20 dB), Stereo Pan, To Voice, Sine Sync (leftover at ensemble
  level); Reaktor's feedback marker "Z" sits at Par FM's F input; parser fields "steps" = Mouse
  Resolution, parameter ID = Automation ID. Captures C3, C6 partly done (`docs/inventory.md` §11).
- 2026-11-30: **Grilling round 1** (user): original design "inspired by" TG-1S; authors named loosely,
  no copied source, library macros may be studied and re-derived; sources = User Library items 14839
  (TG-1S) and 7181 (TG-8H) plus a video (`reference/reaktor/README.md`); the study copies were the
  user's way of taking the ensemble apart and stay reference only; hint: the limiter/compressor in the
  feedback and its damping time shape the sound most (`docs/signal-flow.md` §2); Reaktor remote-control
  probe: yes; commit of the analysis: yes.
- 2026-11-30: **Analysis from the parser** (`reaktor-port` steps 0–2): the local parser reads Reaktor 6
  files now (checked against the aliasing ensemble's R5 file and R6 re-save, module for module) and
  TG-1S completely (1749 modules, wiring through macro ports, parameter headers, internal connections,
  4 Core cells, 6 snapshot banks, voice count). Results in `docs/inventory.md` and `docs/signal-flow.md`:
  8 free-running voices, each an FM oscillator at P = −300 whose FM is scaled by a sample read from a
  table that every voice writes its output into (cross-voice feedback), band-pass, normaliser,
  per-voice level and pan; per-voice tempo sync; four per-voice control channels; randomisers and an
  X/Y pair that drives the four Mult knobs through the randomators (which do not randomise: their
  smoothers are dead); Boost, reverb, normaliser, out; per-voice X/Y on ensemble outputs 3–16.
  Gemini (Mode 5) confirmed the wiring claims from the dumps and found the dead randomator path,
  type 553 = comments and other dead wiring; taken over into both documents.
- 2026-11-30: the user re-saved `reference/reaktor/TG-1S_v1.1.ens` from Reaktor (16:39, 16:44; adds a
  bank `m9dfukc` with 4 own snapshots); the structure is unchanged (netlist equals the 2023 study copy)
  [measured: 2026-11-30]. The first checksum of the file is kept in `reference/reaktor/README.md`.
- 2026-11-30: reference files placed by the user in `reference/reaktor/`; first probe: TG-1S is saved
  in Reaktor 6's container format, its record stream holds 1749 modules, 1915 inputs and 1607 outputs
  [measured: probe 2026-11-30].
