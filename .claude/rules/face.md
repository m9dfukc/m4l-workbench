---
paths:
  - "devices/**/*.amxd"
  - "devices/*/docs/gui.md"
  - "devices/*/docs/face-*.md"
  - "devices/*/docs/design-system*.md"
  - "devices/*/js/src/*paint*.ts"
  - "devices/*/js/src/*kit*.ts"
  - "devices/*/js/src/paint_model.ts"
  - "devices/*/scripts/bootstrap_shell*.py"
  - "docs/style/**"
  - "tools/check_face.py"
  - "tools/style_page.py"
  - "tools/style_page/**"
---

# Device faces

The house style of every face is `docs/style/style-guide.md`; its measurable half is
`docs/style/tokens.json`. Read the guide before you draw, build or review a face. The guide sets the
target, not the status quo: every device is before 1.0, a device that differs is improved in its next
face review, and an improvement found while working goes into the guide as a marked [proposal].

- **Draw first:** a face change is drawn at 1x, light and dark (2x crops for glyphs) and shown to
  the user before it goes into a decision list; a new face gets one radical variant among its
  options. Gemini is consulted before a face direction is fixed (`counterparts.md`).
- **The bar:** every device meets the guide's section 1 (an idea you can see, clarity, craft at the
  pixel, one house, Live's citizen) and passes its review checklist (section 11). The user is a
  designer and judges faces as design.
- **Registers:** instrument (panels, 48-px dials, 15-px boxed lines) and type (borderless rows on the
  16-px module); a face may combine them, as Automata 10 and FSM do. Experiments are welcome inside
  the guardrails of section 9.
- **Check:** `tools/check.sh <device>` runs `tools/check_face.py` (step 5b). Errors fail. A
  deliberate deviation, a grid break included (the grid may break where the face reads better, guide
  §5.4), goes into `tokens.json` `exceptions` with its reason and the decision it comes from; every
  other warning is the gap to the target (guide section 13): fixed or raised with the user.
- **Palette:** faces are monochrome (user, 2026-12-05): values, arcs and needles in the value tone;
  a colour only for the player's hand (the accent, one hero per face) and Live's modulation. Each
  device keeps its own kit (runtime names must not collide), with the tokens' values;
  `check_face.py` compares them and checks the palette's contrast minimums. A new colour needs a
  role in the guide first.
- **Record:** the device's `docs/gui.md` records its face and names where it departs from the
  guide. A decision that changes the house style changes the guide and `tokens.json` in the same
  commit.
- **Look:** `python3 tools/style_page.py` builds `build/style/style-guide.html` (local only: it
  embeds Ableton's fonts; never publish it, `--no-font` for a copy that leaves the machine).
