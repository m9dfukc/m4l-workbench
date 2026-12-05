# Riffle: changelog

SemVer per device; tags `riffle-v<version>` (monorepo).

## 0.1.0 (in development)

First version, built from the prototype in `devices/hocket/proto/riffle/`. Not loaded in Max or Live yet.

- Two MIDI effects: *Riffle* (the sequencer) and *Riffle Port* (one on each synth's track).
- Two to eight voices share one tune. Four lines, an order of up to four places, five grids.
- Follows Live's song position, scale and root note.
- Plays through ports, on its own track, or both.
- Playing by hand: mouse, MIDI notes, MIDI mapping. What you play can be written into the line.
- Faces for the light and dark theme, with the prototype's mouse gestures.
- Ten patterns in the Scene list.

After a review, before the first load:

- Loading the device no longer changes the order of the lines or the stored pattern.
- A second Riffle with the same letter no longer takes over the ports. Riffle listens for 1.5 seconds before it speaks to them.
- No note stays on when Riffle is switched off, when Out changes or when Live stops.
- Loading a preset or saving the device no longer cuts the ports. A port that is saved no longer falls silent for good.
- Ports play on when Live stands still for a while.
- Riffle plays when Live's scale cannot be read.
- A Set saved with Riffle switched off opens silent (as far as Live tells the state).
- Playing by hand is stored once a bar, not only when Live stops.
- Pitch bend goes through with its fine steps.
- A short line below each letter opens the list of lines, instead of a triangle.
