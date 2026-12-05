# Stringline — changelog

SemVer per device; tags `stringline-v<version>` (monorepo).

## 0.1.0 (in development)

First version, built from the prototype in `devices/hocket/proto/stringline/`. Not loaded in Max or Live yet.

- Eight trains on one line, the four-part form, live holds and their delay picture, nine factory lines.
- gen~ engine with its own step clock. Holds are taken at the next step and do not wait for the
  script. You hear them when the held train wants to leave.
- Face 720 x 169 for both themes, all gestures of the prototype.
- New against the prototype: a text page for line, scale and root; Hold keys (MIDI notes 0 to 9); parameters Hold, Line, Scale and
  Root; the edited line is saved with the Set.

After the first review (2026-12-03):

- A double-click can no longer leave the mouse pressed. A lost mouse release ends by itself.
- A double-click on a train number selects the train and no longer switches it.
- Loops that are not a whole cycle: the note after the loop end is cut off at once. The first note of the loop is no longer lost (Freight
  and Call, 4 bars).
- A letter A to D clicked while the song is stopped: the picture follows the song again when it starts.
- Choosing a line sends only values that really change. After Undo the face and the Line parameter say the same.
- A drag is no longer lost when Max answers late.
- The first sound is Main Line in D Dorian (Scale = Dorian, Root = D).
- Signal's written holds come again every 16 bars.
- Bar numbers of parts shorter than a bar.
