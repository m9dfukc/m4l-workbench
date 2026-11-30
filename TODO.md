# TODO

Start here. Status first, then open items, then the done log. Evidence markers as in `AGENTS.md`.

## Status (2026-11-30)

- **`aliasing`:** last release **0.4.0-beta.1** (2026-11-30, GitHub pre-release, tag
  `aliasing-v0.4.0-beta.1`, commit 097b5e2): two devices, one zip each — Aliasing Anti (23 presets) and
  Aliasing Rungler (24 presets), frozen with Live's bundled Max 9.1.5. Before that 0.3.0-beta.1
  (2026-11-26). Design `devices/aliasing/docs/v0.4-design.md` (D55–D110); changes
  `devices/aliasing/CHANGELOG.md`.
- **Next:** not set (the user's next request). Open: real sample drags (t6), Push banks, the
  automated-freeze spike (D109).

## Next

- [x] **aliasing presets + release 0.4.0-beta.1 (D97–D109, `devices/aliasing/docs/v0.4-design.md`):**
  1. [x] Decisions D97–D109 (grilling Q1–Q19, 2026-11-30); `m4l-release` skill: no version in the
     file name, one zip per device, presets step.
  2. [x] A33: debug posts removed (ready, dropped, mod targets, clear target, active again; error posts
     stay), `check.sh` OK 2026-11-30. The harness's `--expect-post "… ready"` is gone with them.
  3. [x] Preset JSON + check: `tools/m4l_presets.py` (check, template, make, read; generic, not
     `scripts/make_presets.py` as first planned), `devices/aliasing/presets/presets.json` (manifest),
     `scripts/check_presets.py` in `check.sh` (validation, Init + v0.2 Alias first, a round trip through
     a synthetic Live template). Scrub tried on a Live 12 factory preset (scratch only). [code]
  4. [x] Claude's proposals, 5 per device (A: Slow Tide, Sub Scan, Pulsar Choir, Grain Clock, Shredder;
     R: Twin Choir, Rungler Steps, Carousel, Twin Ring, Chaos Engine). `test/presets/render_presets.py`
     renders every preset through the current gen~ export (no Max run needed): all finite, none silent,
     rms −17.9 … −24.2 dBFS after level matching, peaks ≤ −4.7 dBFS; v0.2 Alias bit-identical to the
     host test's alias render (so shell → gen~ mapping and defaults agree); Rungler Steps repeats bar by
     bar (centroid correlation 1.0). Nobody has listened yet. [measured: offline renders 2026-11-30]
  5. [x] User: froze both devices with Live's bundled Max 9.1.5 into `dist/` and saved one `.adv` each
     (2026-11-30); templates committed scrubbed. Findings (Live copies the device into the User
     Library's `Imported/`, Stored Only parameters and the Table live in the Blob): v0.4-design.md.
  6. [x] **User:** listen to the 14 corrected presets in `dist/<Device>/Presets/` (keep / drop /
     start from), build own sounds on the frozen devices and save them with Save Preset → Claude
     reads them (`m4l_presets.py read`) into JSON, 10–12 per device in all. Kept of Claude's
     proposals (user 2026-11-30): A Init, v0.2 Alias, Sub Scan, Grain Clock; R Init, v0.2 Alias,
     Twin Choir, Rungler Steps, Chaos Engine. Listening points: the original's 38 snapshots converted
     locally (`build/aliasing/reaktor-snapshots/`, inventory.md "Local outputs"); 13 of them go into both
     devices (D110). Now A 23 and R 24 presets, six of the user's own in each (2cbcf4f). Order (user): Init, v0.2 Alias, snapshots (`1NN-`), generated (`2NN-`), the user's own (`3NN-`).
  7. [x] Probe D103 (t20): next to the device and `Presets/` with `../` load, the bare name from
     `Presets/` does not, a re-freeze keeps them; exponent values fixed and re-checked; info text
     shows. Layout chosen: `Presets/` + `../`, numbered names. A table in a preset: not tested.
  8. [x] Release checks (D107): bundled Max 9.1.5 ✓ (t20: frozen and played with it, console clean);
     sample-exact Anti ✓ settled by t16-auto/t18-auto (host tests on the current DSP with a fresh export,
     Anti sample-exact to the DSP before each change; the DSP is unchanged since; user 2026-11-30);
     pre-release checks ✓ (parameters, no debug objects, safety stage kept per D19, README images
     current, README install/status/licence updated); zips built locally in `dist/`; the user's test of
     the unpacked zips in a fresh Set passed, CPU about 9 % (testlog 2026-11-30, rel-0.4.0-beta.1).
  9. [x] Released 2026-11-30: tag `aliasing-v0.4.0-beta.1` on 097b5e2, GitHub pre-release with
     `Aliasing-Anti-0.4.0-beta.1.zip` and `Aliasing-Rungler-0.4.0-beta.1.zip` (zips built by
     `build/aliasing/release/make_zips.py`, local).
- [ ] **Spike (later, D109):** automated freeze — a scripted freeze in standalone Max, or writing the
      frozen `.amxd` container ourselves, checked byte-wise against a device the user froze. Needs an
      extension of the standalone-Max exception in `AGENTS.md` by the user.

- [x] **aliasing v0.4 package 1 on `rungler`, t14 passed (user, 2026-11-29); merged into `main`:**
      D60–D64 passed t13 (user); D70 matrix greying, D71 values set while greyed take effect, D72 Offset
      target in A, D73 Read Spread 0 … 96 st (exponential), D74 Sync now fix — built, offline + host +
      smoke + harness OK (testlog 2026-11-29, t14-auto and addenda). `devices/aliasing/docs/v0.4-design.md`.
- [ ] **aliasing idea (D75, not planned):** Spread order modes (middle slowest / middle fastest /
      mirrored pairs). Only mirrored pairs change the pitch set; V / Λ mostly move pitches in the stereo
      image. Revisit only if the stereo distribution is missed while playing.
- [ ] **aliasing feature idea (user, 2026-11-30, not planned):** **transpose via MIDI**: incoming notes
      transpose the pointers (today notes only gate in MIDI mode and give velocity; their pitch is
      ignored, README "Drone or MIDI"). To decide: which pointers follow (both, as Transpose does, or
      write / read only), the reference note (e.g. C3 = 0), glide, and how it combines with Transpose.
- [ ] **aliasing feature idea (user, 2026-11-30, not planned):** **drag and drop of several audio files at
      once**, split automatically over the five table rows (today one file fills all five rows, D50–D54).
      To decide: the rule for 2–4 and for more than 5 files (repeat, spread, take the first five), the
      order (drop order or file name), FIT / 1:1 per file, and the header text. Depends on the real-drag
      check t6 (`live.drop` behind the v8ui).
- [x] **aliasing UI grid (D76–D82), built on `rungler` 2026-11-29, t15 passed (user, 2026-11-30):** a fresh
      agent's review (report `docs/reviews/2026-11-29-aliasing-ui-grid.md`, G1–G14), decided in grilling
      Q1–Q8: Anti's pages on three 102-px columns (34 / 51-px dials), first line y 27; Rungler's side pages on
      six 48-px columns (Band too); margins, gutters, baselines; the tone curve's band label beside a grip.
      Shells regenerated (no Max edits before: byte-identical to the generator), `check.sh` OK, preview renders
      `build/aliasing/ui-review/after/`, README images regenerated. Looked at in Live: "sieht alles gut aus"
      [measured: testlog 2026-11-30, t15].
- [x] **aliasing Twin Peak (branch `twinpeak`), built and played 2026-11-30:** D65–D68, decided
      in grilling Q1–Q9 as D83–D91 (`devices/aliasing/docs/v0.4-design.md`; Gemini consulted, Q4/Q6/Q7
      changed by it): Twin / Pass / Reject in R (own Param `bmoder`), Twin 12 (two SVF LPs) and Twin 18 (two
      3-pole ladders, tanh), Colour (self-FM) in Drive's old column, Drive on the Res page, targets Band
      Width + Band Res with the guard, Width −10 … +10. `check.sh` OK, preview renders
      `build/aliasing/preview/twinpeak/`. Start values changed after an offline simulation (k linear, input
      gain 1 + 0.5 k; D88 build note). gen~ export, host tests (97 ok), harness PASS in Live; Anti
      sample-exact against main's DSP in 11 scenarios [measured: testlog 2026-11-30, t16-auto]. The user
      played it: all 8 points pass, start values kept [measured: testlog 2026-11-30, t17]. Still untested:
      the Band Res guard in practice (it needs a voice ringing 18 dB above its input).
- [x] **aliasing Pan Rotate (branch `panrotate`), built 2026-11-30, t19 passed, merged into `main` 2026-11-30:** change request (user):
      the extremes of a wide Read Spread always sit hard left / right. Decided in grilling Q1–Q8 as D92–D96
      (`devices/aliasing/docs/v0.4-design.md`; Gemini consulted, changed the seam to one place per voice):
      a ring rotation of the five pan places (−2.5 … +2.5 places, 0 = as before), knob smoothed, target Pan
      Rotate in R only; A: Width · Rotate · Output on Global; R: Rotate on Global, label "Resync", Sync now ·
      Ramp AA under the tab. `check.sh` OK, host tests 116 ok, byte-identical to main at Rotate 0 in 15
      scenarios, harness PASS (R ×3, A ×2) [measured: testlog 2026-11-30, t18-auto]. The user played both:
      everything works; Rotate reacts more strongly around the centre than at the edges — explained (Width
      clamp, equal-power saturation, seam sweep), the user keeps the pan law [measured: testlog 2026-11-30, t19].
- [x] aliasing t11 (2026-11-29): points 1–3 passed (both devices, Sync intervals, new targets, Level,
      Offset gestures); point 4, the step probe: only a 128-value range (−64 … 63) steps cleanly by a
      plain drag; D59 settled as **no change** (Shift-drag and double-click are the gestures) — testlog
      2026-11-29, t11 point 4; research note `m4l-presets-names-steps-2026-11-29.md` §3.7.
- [ ] **aliasing: sample-exact check of Aliasing Anti against the released DSP** (fresh gen~ export,
      then `test/host/run.sh`; needs the user's OK for a standalone Max run). The host and smoke tests
      have not run on the v0.4 DSP; the preview's table data is still a host render of the old one.
- [x] aliasing: `~/Documents/Max 9/Max for Live Devices/Aliasing Project` was empty; removed on the
      user's request (2026-11-29).
- [x] aliasing t10 (2026-11-29): the user played the Rungler experiment and keeps it as a device of
      its own; changes asked for → v0.4 (testlog 2026-11-29, t10 report).
- [x] aliasing t5: superseded 2026-11-29. The face question is settled by D55 (the hybrid face is
      Aliasing Anti, the former face B is Aliasing Rungler). Still open from it: the bundled Max 9.1.5
      round on the new state, table storage across a Set reload, hot reload.
- [ ] **aliasing t6 (user, in Live):** sample drop D50–D54 in both faces (FIT | 1:1 pills, Freeze on
      drop) — handover 2026-11-25 `testlog/aliasing/t6-handover.md`; the open point is a real drag from
      Live's browser / the Finder through the v8ui to the `live.drop` behind it. Pre-check PASS (t6-auto:
      smoke tests both faces with `check_drop.py`, harness in Live). Can run together with t5.
- [x] aliasing t4 (v0.3, 9b1d5d7 + e0b2b59): the user looked at it in Live and sent screenshots and a
      critique instead of the checklist → face review, D33–D44, v0.3b (2026-11-25).
- [ ] **Live harness spike, rest (Claude + user):** L1, L3 done; first run on aliasing v0.3 (9b1d5d7)
      **PASS** in 19 s (testlog `t4-auto`: load, console, 173 parameters, silent take). Open: L2 on a
      real console error, L4 Main meter watched once by the user, L5 against a matched standalone
      render, L6 next normal Live start without a recovery dialog (user). The automation is **optional** (switch
      `node tools/live/harness.mjs on|off`, off on a fresh clone), codified as skill
      `live-harness`, hooked into `live-test` §1; `harness.mjs install` automates setup steps
      1, 2 and 5. Untested: `install` on a machine without the harness (only `--dry-run` here).
- [x] **aliasing:** the 9 `live.text` toggles showed "val1"/"val2" in Live; fixed 2026-11-25 by
      `automation`/`automationon` labels (generator + `check_shell.py` rule), Live now shows Off/On and
      1-Way/2-Way [measured: testlog `t4-auto-2`].
- [x] **aliasing:** `outputmode` Mouse Up on the toggle-mode `live.text` boxes (user, D38; v0.3b,
      `check_shell.py` rule).
- [ ] **aliasing 1.0 README images (user, at the release):** Live screenshots of the kept face(s) in the
      light and dark theme replace the preview renders in `devices/aliasing/docs/img/` (recipe:
      `.claude/rules/device-readme.md` §1; `m4l-release` asks for them).
- [x] **aliasing `parameter_info` for users (Claude, shell generator + both `.amxd`):** decision IDs
      dropped, ASCII leftovers written out, texts for Table and Sample Drop (212f352). That commit reached
      `parameter_info` only; Max's clue window and Live's Info View read the box attribute `annotation`,
      which kept the old wording. Fixed 2026-11-26: all four text fields in step, a `check_shell.py` rule.
- [ ] **aliasing t8 (user, in Max or Live): do the info texts show?** Handover 2026-11-26
      `testlog/aliasing/t8-handover.md`. Every control, label, meter, the table display and the background
      panels (the device's description) carry a title and a text since 2026-11-26 [code]. Open: whether
      Max's clue window and Live's Info View show the texts of **panels** (background layer) and
      **`live.comment`** labels on hover, and whether Live cuts the ~470-character description
      [hypothesis]. If panels show nothing: move the description to the section titles. First report
      (testlog 2026-11-26): the user still sees Live's default "The Aliasing Instrument" — on the title bar
      (no `.amxd` field sets that, `docs/research/notes/live-info-view-device-text-2026-11-26.md`) or on a
      panel: not reported yet. Loading is fine (t8-auto PASS, both faces). Second report: parameters
      show title + text; a `live.comment` label and the background panel (`panel_w`) show the default.
      Probe `devices/aliasing/test/probe-info/InfoProbe.amxd` (user, same day): only the invisible
      `ubutton`, the `live.dial` and the `live.meter~` showed their texts; panels (either layer) and
      comments never do. **Rebuilt:** label texts on a `ubutton` over each label (`<label>_tip`), the
      description on one behind each panel (`tipzone_<panel>`); both shells regenerated, `check.sh` OK.
      t8b (user): the description then showed everywhere, also over dials and meters — Max lists boxes
      front to back, the panel-wide zones were in front of the controls. **Now (user's decision):** the
      description only on the title lines of the Global page, a zone in front of each label, no
      panel-wide zones; harness PASS for both faces (t8c-auto).
      **Open (user): re-test t8c** — controls and meters show their own texts again, labels and section
      titles theirs, the title lines the description, which title the zones show (`annotation_name` or
      the scripting name), the table display; `testlog/aliasing/t8-handover.md` §6.
- [ ] **aliasing t9 (user, listening): Resync with Hz pointers.** Since 2026-11-26 Resync 1 / 2 / 4 / 8
      restarts every pointer, Hz or Sync (before: synced ones only; `docs/v0.2-build.md` A4). Measured
      offline and in Live (testlog 2026-11-26, t9-auto): consecutive bars are the same signal with
      Resync 1, Off is unchanged. Open: how the restart sounds (click?), whether it is useful on a
      drone, and the round on Live's bundled Max 9.1.5.
- [ ] **aliasing review (user + Claude):** the v0.2 decisions A1–A33 (`docs/v0.2-build.md` §1) that
      v0.3 did not replace, and the mock-up's own decisions (`docs/mockup-v0.3/layout.md` §4–§5).
- [x] aliasing v0.4: own presets, CPU reading, A33 → planned as D97–D109 (presets as `.adv` from JSON,
      no menu; see "Next"). `live.banks` for Push → after the release (item below).
- [ ] **aliasing Push (v0.4):** `live.banks` for both faces (proposal: 8 core banks + 9 mod-matrix banks,
      `docs/research/notes/push-compatibility-2026-11-25.md` §A); Push 3 Standalone stays **untested /
      unsupported** until a probe device (v8, v8ui, jspainter, gen~, dict Blob) has loaded on the
      hardware; hardware checks P1–P6 there (needs a Push 2/3; P4–P6 a Push 3 with processor).
- [ ] **aliasing (user, Reaktor):** optional simple-settings recording (R23: write ramp hi,
      In-Pitch 73, read −29.5, Size 0.08, LFOs off) to check Tri/Par Symm `W` and the anti-aliased
      ramp against `scripts/table_sim.py`; renders R1a, R1d, R7a–e from `renders.md`.

## User setup (hands-on, once)

- [x] Point Live at the standalone Max: done — Live 12.4.16 logs `Max: Version 9.2.1
      (b6a40ee953d)` since 2026-11-24 16:52 [measured: Live `Log.txt`]. Standalone Max is **9.2.1**.
- [x] max-gen-helper plugin installed (skill `max-gen-helper:gen-pitfalls` available, 2026-11-24).
- [x] Limiter on the test track/master for listening tests (user, 2026-11-24).
- [x] **Live test harness** set up 2026-11-25 (`tools/live/README.md` steps 1–6): clone at
      `ad756c1e` next to the repo, Remote Script link (absolute) in `~/Documents/Ableton/User
      Library`, Accessibility for the inner "Claude Code" app, Places entry for `devices/aliasing`;
      relaunch 4.8 s, doctor ok (32-bit float, 48 kHz), `record-roundtrip.js` PASS [measured: run
      output 2026-11-25].
- [ ] Read Cycling '74's "Gen Code Export Licensing FAQ" (the research agent got HTTP 403) before
      any exported gen~ C++ is committed or published.

## aliasing: to capture in Reaktor (user)

Superseded by `devices/aliasing/docs/captures.md` (needed: C4, C6) and `renders.md` (needed:
R1a, R1d, R7a–e); the parser covers ranges, defaults, snapshots and wiring. Still open here:

- [ ] Optional: save the full dogsonacid thread from a browser (blocked for automated fetches).

## Open checks in Max/Live

Answer these with the first `live-test` sessions; each needs a log reference when closed.

| # | Check | Why |
|---|---|---|
| 1 | Live on Max 9.2 after the switch — any problems? (Log line `Max: Version`) — **answered:** v0.1 ran in Live with Max 9.2.1 (t1, testlog 2026-11-24) | development target |
| 2 | Does M4L in Live find `.gendsp`/`.js` next to the `.amxd`, and does a rewritten `.gendsp` hot-reload there (9.1.5 and 9.2), also inside 5 `poly~` instances? | the whole code-first loop |
| 3 | `@autoexport 1`: does gen~ re-export C++ when the `.gendsp` changes on disk, or only on edits in Max? What does the export folder contain? | host-test harness |
| 4 | Can standalone Max be launched from the command line with a test patch and run unattended (no dialogs), and does `; dsp setdriver NonRealTime` work by name? — **answered (yes/yes):** `tools/gen-export.sh`, `devices/aliasing/test/smoke/run_smoke.sh` (2026-11-25, Max 9.2.1; the driver is restored by name) | scripted renders |
| 5 | Do `post()` lines of a device appear in Live's `Log.txt`, or only errors? — partly: console errors of devices in Live go to `Max 9/Logs/MaxPlugLib.log` (t1); standalone Max's `Max.log` holds `post()` lines too (2026-11-25); `post()` in Live [open] (t3: the "v0.2 ready" lines) — **answered for MaxPlugLib.log:** in Live the device's `post()` lines appear there at level `info` ("aliasing_display: v0.2 ready" at 14:40:39 and 15:03:50) [measured: `MaxPlugLib.log` read 2026-11-25]; `tools/live/check-instrument.mjs` reads both logs | console without copy/paste |
| 6 | GenExpr: same-sample `poke`→`peek` order honoured (check exported C++); `poke` with fractional index; `peek` linear + wrap across the seam | table semantics |
| 7 | Do `Data`/`History` survive a sample-rate change or device reload in Live 12? | voice state |
| 8 | Live parameter resolution for very small speed changes (automation, MIDI map) — need coarse + fine controls? | "finest moves in speed" |
| 9 | v8: are handlers attached via `globalThis` called? (only when the TS layer comes) — not needed: js-build keeps top-level `function` handlers | TS build choice |
| 12 | jspainter engine and painted `live.*` in Live (Max 9.2.1 and bundled 9.1.5): paint, theme repaint, dots, map modes — standalone 9.2.1 runs jspainter on the **legacy (ES5) engine** [measured: smoke 2026-11-25]; bundled 9.1.5: both faces load and work, clean console, sample drop in face A [measured: testlog 2026-11-26, rel-0.3.0-beta.1 (d)]; open: theme repaint, map modes | aliasing v0.2 face |
| 10 | Does freezing include `require`d `.genexpr` files; does the frozen device run in a fresh set on stock Live 9.1.5? — partly: t7 (2026-11-25) Freeze reported `jsscriptnobox: can't find file aliasing_paint_dial.js` with an empty device project → the shells now list their runtime files in `project.contents.code`; second attempt: Freeze embeds all 10 / 9 files byte-identical, both frozen copies load and work in Live 12.4.16 / Max 9.2.1 from the Desktop [measured: testlog t7]; stock Live's Max 9.1.5: both faces work, clean console (which copy, frozen or not: not reported) [measured: testlog 2026-11-26, rel-0.3.0-beta.1 (d)]; open: a load with the repo out of reach | release gate |
| 11 | Does a py2max-generated `.amxd` load in Live? (only if a generated shell is ever wanted) | generated shells |

## Done

- 2026-11-26: **Claude configuration reviewed** (user: "Ja, alles"): `CLAUDE.md` cut from 257 to 180
  lines (Status reduced to version + next step, history and the skill list removed, Device README
  convention moved to the path rule `.claude/rules/device-readme.md`); `v8-js.md` rewritten to the
  build as it is (esbuild via `tools/js-build.mjs`, painters ES5); `max-patch.md` now loads with the
  shell generators and test-patch makers (its old glob matched nothing); `handoff` saves to
  `docs/handoffs/`; `m4l-release` covers several faces, the zip asset and `--prerelease`. `.claude/settings.json`:
  the user added the missing `Skill(fresh-review)` / `Skill(live-harness)` allow entries; still only
  proposed: `afplay` from `ask` to `deny`, `git commit` from `allow` to `ask`.
- 2026-11-26: **Device README convention** (user, grilling round "Alle ja" except the images):
  `devices/aliasing/README.md` rebuilt for users (images light/dark of both faces at the top, what it
  does, quick start, install, faces, parameter reference, beta status, credits, developer part);
  `tools/readme_params.py` generates the parameter tables from the shells and is step 6 of
  `tools/check.sh`; README images are canvas preview renders until 1.0
  (`devices/aliasing/test/preview/readme_images.py`); convention in `CLAUDE.md` "Device README",
  `m4l-release` §1 and `reaktor-port` §7; own device images may be committed (`docs/img/`).
  Same day (user): the original's author is named only as "D. Pank" in the repository, and there is no
  author contact before releases: aliasing is an original design inspired by *aliasing Synth*. The
  shells' `description` still has the full name until the parameter_info session rewrites them; the
  0.3.0-beta.1 release text and its frozen devices also still have it.
- 2026-11-26: **aliasing 0.3.0-beta.1** published as a GitHub pre-release (tag `aliasing-v0.3.0-beta.1`):
  both faces frozen ("Aliasing A", "Aliasing B"; t7 freezes, files in `dist/`, one zip asset because
  GitHub turns spaces in asset names into dots). Release test rel-0.3.0-beta.1: (d) Live's bundled Max
  9.1.5 PASS (testlog 2026-11-26); (a) repo out of reach, (b) Set save/reopen with a dropped table,
  (c) MP3 drop in face B **skipped by the user's decision** ("Ohne Resttest") — still open, see t5/t6.
  Debug "ready"/"dropped" posts kept for the beta (remove for 1.0, A33).
- 2026-11-25: Max MCP and Ableton MCPs re-evaluated (`docs/research/notes/live-automation-mcp-2026-11-25.md`):
  no Max MCP; for Live the test harness eladefrati/ableton-live-test-harness (pinned `ad756c1e`,
  source read). Built as an **optional** Live automation: `CLAUDE.md` exception "Live test harness"
  (only while switched on), skill `live-harness` (hooked into `live-test`), `tools/live/`
  (`harness.mjs` status/install/on/off/run, `check-instrument.mjs`, README with install and spike
  checks L1–L6). Set up and run on aliasing v0.3 the same day (testlog `t4-auto`, `t4-auto-2`).
- 2026-11-25 (with the user): t3 report logged (v0.2 in Live 12.4.16 / Max 9.2.1, critique + 3
  screenshots, `testlog/aliasing/2026-11-25.md`); grilling rounds 1–3 → v0.3 design D1–D30
  (`devices/aliasing/docs/v0.3-design.md`); v0.3 built offline: DSP (8 write shapes, Freeze/Write/
  Clean, 9 × 12 mod matrix with Voice/Neighbour/Read Osc/Env, section switches, color limiter, follower
  outlet), display (zoom to Size with per-voice edges, filled band), painters (2 × 4 icon grid, matrix
  cells, title switches, v0.3 palette), pages (Sym labels, greying, panel colours from live.colors),
  mock-up v0.3 (Design canvas v17 + `docs/mockup-v0.3/`), shell generator + checker v0.3, canvas
  preview. Shell written to the device folder after the user approved the face, committed as 9b1d5d7.

- 2026-11-25: Google's Elephant-Goldfish Model evaluated, not installed; own skill
  `fresh-review` (+ read-only agent `fresh-reviewer`, reports in `docs/reviews/`, local) built
  instead.
- 2026-11-25 (unattended session, decisions A1–A33 for review in `devices/aliasing/docs/v0.2-build.md`):
  aliasing **v0.1b** (P1/P2: Write Pitch −64…130, init state at fs/3 + 4 Hz; commit a3f0466) and
  **v0.2** built: DSP (Drone/MIDI gate, tempo-synced pointers with note values, multiplier,
  detune and Resync, 2 LFOs, 4 mod slots, Drive → Band → Resonator → Clip, Tri ±, AA ramp; host
  test 39/39), face (6 ES5 jspainter painters, new v8ui display with lanes, zoom, drawing, table
  storage, tone curve with handles; page switcher), shell regenerated (968 px, 67 parameters),
  `scripts/check_shell.py`, Node vm tests, smoke test in standalone Max 9.2.1 (no errors, audio
  rendered) and a canvas preview. t2 (probe) not run, folded into t3.
- 2026-11-24: aliasing v0.1 built and tested in Live (t1), bug B1 fixed, redesign decided
  (R1–R24, approved mock-up), probe device for t2.
- 2026-11-24: aliasing GUI approved: interactive 1:1 HTML mock-up (834 × 169 px, dark/light,
  pages Mod/Tone/Out, display Line/2D/off) reviewed by the user; voice lines changed to a grey
  ramp on request. Layout, element → Max object map and presentation rects in
  `devices/aliasing/docs/gui.md` (open GUI checks G1–G7 there).
- 2026-11-24: aliasing port prepared: local read-only `.ens` parser (`tools/local/`, decodes the
  full module tree 326/326, wiring, ranges, snapshots, table data; type-ID table from structure +
  screenshots, no test instruments needed), `devices/aliasing/docs/` `inventory.md`,
  `signal-flow.md`, `captures.md`, `renders.md`, `port-decisions.md` (grilling Q1–Q21: "inspired
  by", drone with 5 voices in one gen~, per-sample, float32 table `buffer~` shared with a `v8ui`
  display, own filters/presets, esbuild).

- 2026-11-24: Workbench set up from the user's Rings workbench template: CLAUDE.md, rules
  (`gen.md`, `max-patch.md`, `v8-js.md`), skills (`live-test`, `reaktor-port`, `m4l-release`;
  kept `grill-me`/`grilling`/`handoff`/`research`), git repo, `.gitattributes` + maxdiff
  textconv, vendored gencheck/maxdiff/references (`tools/vendor/VENDOR.md`), uv tools project
  (`m4l-analyze`), `tools/check.sh` (verified on a throwaway device). Research notes on the
  toolchain, Reaktor and porting, Max port targets, and the Aliasing Synth sources.
- 2026-11-24: `m4l-boxref` replaces the hand-built reference device: it finds real Max-saved
  boxes (e.g. 5 239 `live.dial`, 1 304 `live.menu`, 539 `gen~`, 227 `poly~`, some saved by Max
  9.2.0) in ~7 300 patch files of the local Max/Live installation [measured].
