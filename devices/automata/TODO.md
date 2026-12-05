# TODO — Automata 10

Start here for work on this device. The workbench's own items are in the root
[`TODO.md`](../../TODO.md). Status first, then open items, then open checks in Max/Live, then the done
log. Evidence markers as in `AGENTS.md`.

## Status (2026-12-03)

- **The plan is fixed:** [`docs/automata-design.md`](docs/automata-design.md) (checked by Gemini, confirmed by
  the user). What the user decided is in [`docs/evaluation-2026-12-02.md`](docs/evaluation-2026-12-02.md)
  (U, V, G1–G75), and it wins over older documents.
- **Built:** the engine (`gen/automata.genexpr`), the scripts for the picture and for keeping the picture in the
  Set. 317 engine checks (t9) pass on the translated text and on the C++ that standalone Max 9.2.1 exports [measured:
  `test/host/check_engine.py`, with and without `--export`, 2026-12-02].
- **Also built:** the patch `automata.amxd`, its painters, its generator and its check. The smoke test in standalone
  Max 9.2.1 passes, image as start picture included: no console errors, the automaton runs, Hold / Step / Reseed / Seed / window / Settings work
  [measured: `test/smoke/run_smoke.sh`, 2026-12-02].
- **Tests in Live (t1, t2; 2026-12-02, Live 12.4.16, Max 9.1.5; `testlog/automata/2026-12-02.md`):** t1: the engine did
  not compile. t2: picture, sound, window boxes, Settings and Dir work. The user's list after t2 is built (G48–G58).
- **t3 (2026-12-02):** sounds much better on Max 9.2.1; does not compile on Live's own 9.1.5. Fix, Stereo models and trigger
  inputs (G59, G60) are written and checked offline.
- **t4 (2026-12-02, Live on Max 9.1.5):** compiles on 9.1.5; everything worked except the palette (a name clash in the bundle,
  fixed; `tools/js-build.mjs` now finds such clashes). New wish: brush size with the mouse (G64), built.
- **t5 (2026-12-02):** all fine so far (user). Wishes: G67–G70, G72.
- **Round after t5 (2026-12-02):** all five items are built (0d–0h): Pitch in Size, the name Automata 10, an image as start
  picture, presets, Pump and Boom. `tools/check.sh automata` is green, and it runs in
  standalone Max 9.2.1.
- **t6 (2026-12-02, Live on Max 9.1.5):** all fine (user). Wish: Pump and Boom only when something is heard and the sound
  changes (G73). Built.
- **t8 (2026-12-02; G73 and G74: hits only on a change that is heard, Rate 1/16):** Pump and Boom "much better now" (user). The items of
  t7 were not reported one by one.
- **Standalone Max 9.2.1 on the t8 state (2026-12-02):** 268 checks on the exported C++ and the smoke test pass.
- **After t8 (2026-12-02):** Cell Size 1, 2, 4, 8 (G75) is built; 317 engine checks, 38 script tests. t9 in Live: "läuft alles"
  (user); the smoke test in standalone Max 9.2.1 passes.
- **Before the freeze (2026-12-03):** merged to `main`. The "no picture" console line removed, `autowatch` 0 on the four
  script boxes, info texts corrected, README images made by `test/preview/`. A fresh review found that Reseed In never started
  Pump and Boom (fixed) and many stale passages (README, design; corrected). 320 engine checks pass on the translated text;
  `tools/check.sh automata` is green. This state has not run in Max or Live, and its C++ export is not checked.
- **2026-12-03, release work:** device file renamed to `automata.amxd` (the device and the release stay Automata 10); frozen by the user
  with Max 9.1.5, the 14 runtime files in it equal to the repository; 14 presets (G76) and their template.
- **0.1.0-alpha.1 released (2026-12-03, user: "passt alles"):** GitHub pre-release, tag `automata-v0.1.0-alpha.1`. The frozen device and its presets ran in Live
  12.4.16 on Max 9.1.5; reported as a whole.
- **Next:** not tested or not reported: CPU, t7's items (silence, Hold, same note), Reseed In with Pump and Boom, saving and
  reopening a Set, the C++ export of this state, Live's own screenshots (1.0).

## Next

- [ ] **Later: face review against the style guide (user, 2026-12-05):** the items of
      `docs/style/style-guide.md` §13 "Automata 10": the monochrome kit (value-tone arcs, the quiet ring,
      light value tone `#080808`, the true minus), the text column's label and "off" tones by alpha instead
      of a mix toward the surface (now 3.6 : 1 and 2.1 : 1, under the label's 4.5), Dir's chosen direction in
      `sel` (R3), `automata_paint_settings.ts` calling `enableAutomationDots()`, the jacks' hit zones 13 px, Hold and Step
      clickable only on their chip (guide V1);
      the text column keeps its 12-px gutter (guide F19); after tg's review.

- [x] **0. Feedback after t2** (user, 2026-12-02), built the same day, G48–G58; in Live since t3.
- [x] **0a. t5 in Live:** all fine so far (user). Not reported: CPU, Max version.
- [x] **0d. G67:** Pitch and Smooth no longer grey in Size; info texts, README, design.
- [x] **0e. G68:** renamed to Automata 10 (V7, G10 and G36 keep the old name as history).
- [x] **0f. G69:** image as start picture (design §9b). [open] in Live: does a drop reach the `live.drop` through the `v8ui`, which
      image types arrive, does the Set remember the file, does undo of a drop work.
- [x] **0g. G70:** presets Init and `10010110` in `presets/10/`. The `.adv` files come with the release (a template that the
      user saves from the frozen device).
- [x] **0h. G72:** Pump and Boom (design §5b), checked by Gemini. Out is now a number (drawing shown to the user). Tune by ear in t6.
- [ ] **0b. White picture with the transport stopped (t2): cause open.** The script asks for a picture until it comes
      (not seen again since t2; its console line is removed for the release).
- [ ] **0i. Smoke test:** the recording is full (18 s of audio) before the timeline moves the controls, so its sound checks cover
      the defaults only. Record later, or longer.
- [ ] **0j. Sync waits for the transport** (user, 2026-12-03; later, not for the first release): in Rate Mode Sync the automaton
      should only start to run when Live's clock is started. Today it runs on at the last tempo while Live is stopped (design §3
      "Transport stopped", README "The clock", engine check "the synced clock runs on at the last tempo"): all of them change then.
- [ ] **0c. Surv, Age, Expo:** stay for now; perhaps they go (G56).

- [x] **1. The shell**, README, CHANGELOG.
- [x] **2. Smoke test** of the patch in standalone Max.
- [ ] **3. `live-test` handover:** loads, sounds, gestures, clock, both themes; the display's cost in Live (the
      follow-up probe in `docs/display-probe.md` §13); the state checks P1–P3 before Keep State is switched on.
- [ ] **3b. Keep State, before it is switched on** (found by reading the code, not yet seen because the flag is off):
      the last `reseed` at load overwrites a restored picture (now also a Seed, Gap or Pattern that arrives late); the script drops the restore while the flag is 0 and does
      not read the dict again; each capture is loaded straight back (the dict answers with its own name); a Set saved
      with Hold on captures again at load.
- [ ] **4. Listening, with a limiter after the device:** Expo, the snapshot fade 5 or 20 ms (switch `fadems`),
      the limiter's attack and colour, Drive's range.
- [ ] **5. GL probe** (G42), later and as its own step.
- [ ] **6. Later, in the user's order (G24):** slot grid, resonator bank, strip with history, zones, modulator
      device. Then the text device `Automata 10 T.amxd` (its meter stays, G44).

## Open checks in Max/Live

None numbered yet (the image and the dynamics are in 0f and 0h). They get numbers with the first `live-test` handover.

## Done

- 2026-12-02: design document, Gemini's check, engine, scripts for picture and state, host test; the face H1 without
  meter chosen (G43, G44).

- 2026-12-01/02: the overnight research run (`docs/overnight-2026-12-01.md`, run log).
