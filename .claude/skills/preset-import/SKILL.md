---
name: preset-import
description: Take a preset the user saved in Live into a device of this workbench - find the new .adv in the user's Library, read it into the device's preset JSON (tools/m4l_presets.py read), name it like the other presets, match its level, give it a short poem in the style of Robert Lax as its info text, check, and regenerate the release presets. Use whenever the user says they saved or made a preset ("ich habe ein preset gespeichert", "siehst du es?", "übernimm das preset", "lies die einstellungen aus") or wants the poem of one of their presets changed. Not for Claude's own generated presets (they keep plain descriptions) and not for converting the Reaktor snapshots (tools/local/).
---

# Import a preset the user made

Presets ship as Live presets generated from JSON in `devices/<name>/presets/<face>/` (aliasing:
D97–D110 in `docs/v0.4-design.md`). The user builds sounds on the frozen device from `dist/` and saves
them with Save Preset; this skill turns each into a JSON preset of its own.

## 1. Find it

- The User Library is `<ProjectPath>/User Library`, `ProjectPath` from
  `~/Library/Preferences/Ableton/Live <version>/Library.cfg` (here `~/Documents/Ableton`). Live saves
  instrument presets to `Presets/Instruments/Max Instrument/`:
  `find "<User Library>" -name "*.adv" -mmin -30`.
- Read only; never move or delete anything there unless the user asks.

## 2. Read

```bash
python3 -B tools/m4l_presets.py read devices/<name> auto "<file>.adv" --out devices/<name>/presets/<face>/3NN-<slug>.json
```

- `auto` finds the device from the preset's device reference and prints it.
- File prefix `3NN` = the user's own presets, after `001`/`002` (Init, v0.2 Alias), `1NN` (imported
  snapshots) and `2NN` (Claude's); NN continues the user's numbering for that device.
- A note about a Table: presets carry no table yet (D102); tell the user it was left out.

## 3. Name, level, poem

- **Name:** written like the other preset names (words capitalised: "wohin des weges" → "Wohin des
  Weges"), the user's words otherwise unchanged.
- **Level:** render it (`uv run --project tools python -B devices/<name>/test/presets/render_presets.py
  --face <face> "<Name>"`) and move `Output` towards −20 dBFS rms, within its range (−36 … 0 dB). Never
  use Limiter Gain or anything else that changes the sound; say what level it ended at.
- **Info text: a short poem in the spirit of Robert Lax** (the user's wish, 2026-11-30), only for the
  user's own presets. Artistic freedom within that spirit; the form should suit the medium:
  - **The medium:** Live's Info View, a small box at the bottom left that wraps one paragraph of plain
    text and shows the device's preset name above it. No line breaks, no formatting. Keep it to about
    40–250 characters so it reads at a glance and is never cut off.
  - **Forms, vary them across presets:** a column of short lines joined with ` / ` (one to three words
    each); a single block of full sentences that turns on its own repetition; a few lines then a block;
    a list; one long sentence. Lower case, sentence case or mixed, as the poem wants.
  - **The spirit:** plain words, few of them; repetition with small shifts; attention to one simple
    thing (a train, the sea, light, a voice, a step); patience, stillness, a quiet turn or return at
    the end. No rhyme scheme, no ornament, no stacked metaphors, no exclamation marks.
  - **Where the image comes from:** the preset's name and what the sound does (slow, falling, many
    voices, stepping, ringing, wide, close); never parameter names or technical terms.
  - **Always original:** never quote, paraphrase or imitate a specific poem of Lax's; English.
  - Examples of the range (Wohin des Weges, column):
    `where / where to / the train / the slow train / the train / where to / no one / at the window / where`
    (a block, invented): `The bells ring and stop. The bells ring and stop and the town listens. In the
    evening they ring once more, and stop.`
  - Show the poem to the user; rewrite on request.

## 4. Check and regenerate

```bash
python3 -B tools/m4l_presets.py check devices/<name>
python3 -B tools/m4l_presets.py make devices/<name> <face> "dist/<Device Name>/Presets" --device-ref "../<Device Name>.amxd" --number
```

Clear `dist/<Device Name>/Presets/` before `make` so renamed presets leave no stale files. Tell the
user the preset's number and name in Live's browser, its level, and the poem. Commit only on request.
