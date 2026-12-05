# Corral: changelog

SemVer per device; tags `corral-v<version>` (monorepo).

## 0.1.0 (in development)

First version, built from the prototype in `devices/hocket/proto/corral/` and `corral-face/` (layout A). Not loaded in Max or
Live yet.

- A MIDI effect: fence in notes on the Tonnetz; the loop is the ring of chords around them; each step moves one of three voices.
- Up to four loops, played in turn or together; Hold; Speed; per voice on/off, octave, Rate and Length; Swing and Turn.
- The prototype's face and all its mouse gestures, the settings sheet (Notes, Round, Keys, Out, Group, Accent, Clear all loops).
- The Form row always shows its four places; an empty place is a quiet block.
- Follows Live's song position, scale, root note and Scale Mode.
- Notes on its own track (Out = Track or Both). The pattern is saved with the Set.
- Not yet: Keys (held notes are taken and do nothing), the Port for several synths (Out = Ports is silent), presets.
