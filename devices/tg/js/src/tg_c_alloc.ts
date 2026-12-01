// tg_c_alloc: the note-to-node allocator of tg C "Chord" (v8, 1 inlet, 1 outlet; docs/variant-c.md). Bundled
// by tools/js-build.mjs into devices/tg/tg_c_alloc.js (never edit that file). It replaces `poly 8 1`, which
// hands out its voices in rotation: here a note takes the lowest free node, so the first key of a chord is
// always node 1 (pure logic and the rule: alloc_model.ts).
//
// Messages in (inlet 0):
//   list <pitch> <velocity>    from notein through `pack i i` (velocity 0 = note-off)
//   flush                      note-offs for every held node (the shell sends it on a change of Mode)
// Outlet 0:
//   <node 1..8> <pitch> <velocity>   to the shell's `route 1 2 3 4 5 6 7 8` (then per node: the pitch to
//                                    `nt<k>` before velocity / 127 to `gt<k>`)
//
// Timing: v8 runs in Max's low-priority (main) thread, so a note from notein (high priority in Live) is
// queued to the main thread before it reaches gen~: later than poly would pass it, by up to one main-thread
// cycle (a few ms, more while the UI is busy), in order (the queue is FIFO; nothing is dropped). gen~ takes
// parameter messages at the next signal vector either way.
//
// Max calls handlers by message name: they stay top-level function declarations (js-build checks).

import { NodeAllocator, type NodeMsg } from "./alloc_model.ts";

inlets = 1;
outlets = 1;

const alloc = new NodeAllocator(8);

function send(msgs: NodeMsg[]): void {
	for (const m of msgs) outlet(0, m);
}
(send as unknown as { local: number }).local = 1; // not a message handler

function list(pitch: number, velocity: number): void {
	send(alloc.note(Number(pitch), Number(velocity)));
}

function flush(): void {
	send(alloc.allOff());
}
