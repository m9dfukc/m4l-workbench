# Reaktor source material (local only)

Everything in this folder except this README is **gitignored**: the ensembles are the work of their
authors (and the study copies the user's own experiments with them) and stay on the user's machine
as port reference. Never edit these files; analyses go to `devices/tg/docs/` and
`docs/research/notes/`.

## The template: TG-1S v1.1

| File | Origin | Size | SHA-256 |
|---|---|---|---|
| `TG-1S_v1.1.ens` (as first placed, 2026-11-30) | The ensemble as the user had it (file date 2023-06-01) | 1 807 092 | `83d7671a27dc5baa1910ff360a23425579746b232020945d448a34ab97b9023d` |
| `TG-1S_v1.1.ens` (16:44 save, the analysed state) | The same ensemble **re-saved by the user from Reaktor 6.5.2 on 2026-11-30**: it holds a sixth snapshot bank `m9dfukc` with the user's own snapshots and the absolute path it was saved to. Structure, wiring, constants and panel ranges are identical to the study copy `TG-1S_v1.1-studying.ens` [measured: `reaktor_netlist.py` output compared byte for byte, 2026-11-30] | 1 815 698 | `a6898c77defd71983b8d2a8d0ff0fb8f5a14978d7a737ecdb9918002bfdb2eb4` |
| `TG-1S_v1.1.ens` (16:50 save) | The user's working copy, saved again; not analysed separately | 1 820 318 | `dfa186fb0bd56029a1f6ba99c3754093c0670a94a39b84e80cce6cfa681a2a12` |
| `TG-1S_v1.1.ens` (22:31 save) | Saved again by the user (2026-11-30 22:31): the bank `m9dfukc` now holds 6 snapshots (gr0ve 01, gr0ve 02, tension, tension ., tension .., gootch), and the unconnected Sine Sync oscillator at the ensemble level with its two constants is gone (1746 modules). The first conversion of the presets read this save | 1 824 115 | `a32c733b1ac6467692f0da6ffca362f893212bf87311d29675a07cadddeb1c5b` |
| `TG-1S_v1.1.ens` (2026-12-01 14:20 save, current) | Saved again by the user: the bank `m9dfukc` holds 8 snapshots (+ syncopating, live is fading); every other snapshot unchanged [measured: `tg_snapshots.py` dumps of both saves compared, 2026-12-01]. The presets (`docs/presets.md`) read this save | 1 833 376 | `26276dddabc97fc47501942e1ff4466b972ac26e3584f86e62016732404f5e9f` |

TG-1S v1.1 (03/2023) is a modification of "TG-8H Live" (03/2013), itself a modification of "TG-8H"
(2003/2013), a set of tone generators described in its info text as an early prototype of the
Skrewell ensemble. TG-1S takes one of TG-8H's eight engines ("Parlaball") instead of all eight
(user, 2026-11-30). The info text names the authors of each stage, and the ensemble embeds library
macros by further authors (a reverb, randomisation and XY helper macros, a scale macro).

Credits (user, 2026-11-30): the device is an original design inspired by TG-1S, with no copied
source; the authors are named loosely in the device README's "Origin and credits", and library macros
may be studied and their behaviour re-derived, as is common practice in the Reaktor community.

Sources (user, 2026-11-30):

- TG-1S, Reaktor User Library: https://userlibrary.native-instruments.com/reaktor/item/14839
- Video about TG-1S: https://www.youtube.com/watch?v=gu9ReNCz3r0
- TG-8H, Reaktor User Library: https://userlibrary.native-instruments.com/reaktor/item/7181

Version and terms as stated on the library pages: [open] (the pages refuse automated reads, HTTP 403,
2026-11-30).

## Screenshots

| Folder | Content |
|---|---|
| `screenshots/` | 114 screenshots of the user's Reaktor 6.5.2 session with TG-1S open (2026-11-30, audio off, nothing saved), taken by Claude through the read-only remote control: 8 from the probe (17:21–17:31) and 106 from the capture session (17:42–18:05): panel views A and B, every structure level with module sorting, and the Properties pages of the modules in `devices/tg/docs/inventory.md` §11. Named `2026-11-30-<HHMM>-<what>.jpg`; copies of `tools/local/out/tg/probe/` and `tools/local/out/tg/captures/`, which the docs cite |

## The user's study copies (`learning/`, 2023-06 and 2024-05)

Made by the user while learning how TG-1S works, by taking it apart and rebuilding parts of it
(user, 2026-11-30); not third-party releases, reference only. The parser shows which top-level macros
each keeps (`devices/tg/docs/inventory.md` §9).

| File | Date | Size | SHA-256 |
|---|---|---|---|
| `learning/TG-1S_v1.1-studying.ens` | 2023-06-02 | 1 807 088 | `907b8ca1a67df879923f31f7f79f7a38fbdec564cb374430f7c1d62da4ea5f13` |
| `learning/TG-1S_v1.1-studying-2.ens` | 2023-06-02 | 1 642 632 | `d2ffb13aa52a46b10f54b44ad931b2a026c56dbd3c7aa6db0cc08fed00c6a8e2` |
| `learning/TG-1S_v1.1-studying-minimal.ens` | 2023-06-02 | 1 406 971 | `a6d25d6c9492da6b9c96c6af96b4a4ab76e895f808709e0f225c00234ad92745` |
| `learning/TG-1S_v1.1-studying-minimal-2.ens` | 2023-06-02 | 1 168 967 | `7aceeee2cd4755b0156e11127472f34d07a81c7766cf733f57a016516a93f30b` |
| `learning/TG-1S_v1.1-studying-no-table.ens` | 2023-06-02 | 1 385 430 | `ff9a4533ba9b07cabf462ea979826a97a27d1d0de39883a1abd184e385ed73d8` |
| `learning/TG-1S_v1.1-studying-no-table-2.ens` | 2023-06-03 | 1 421 918 | `8ab4bcf5043ef00f504278b1e7578bf4e7c2e1a40fae41c71c008ac8e68934e9` |
| `learning/TG-1S_v1.1-studying-four-voices.ens` | 2024-05-24 | 1 610 075 | `95722ce1478df0c82839f5160dabe4fc9aab2d41ae45d11e6c5bf28872dce54f` |
| `learning/TG-1S_v1.1-test-with-euroreakt.ens` | 2023-06-04 | 28 125 533 | `6f08f48b554803a9f509ed52b7ad488c01f2158eaff8708f807388754b92622c` |
| `learning/audio64x1.wav`, `learning/audio64x2.wav` | 2023-06-02 | 240 each | `821416f9fc6103278694cf607a6cc1a15bf90666704b69958715f0540ad3629c`, `d195ff40af1e342a5a53ef195ed53b5b4355f5240f0483b690217448943be8cc` |

The two WAVs are 64-sample, 16-bit mono exports of the ensemble's `FreqTable` (same values as its
stored contents) [observed: parser + WAV header, 2026-11-30].

## Other ensembles in `learning/` (third-party, Reaktor 5 format)

| File | Date | Size | SHA-256 |
|---|---|---|---|
| `learning/StigamdoisFM.ens` | 2010-09-11 | 201 198 | `e8bc9f9bd3a5a4545eba299ed18cf135732c17b641898fbec500ce6537064697` |
| `learning/StereoDigitalRandomNoiseSource.ens` | 2003-12-18 | 80 092 | `2a98f850bb65a1a0a3df4b62472d49cc03524f65852ddda86230384f31d20e51` |

Reference only, not part of the first build (grilling round 1, 2026-11-30). The local parser does not read them
yet (Reaktor 5 child-count variants) [measured: parser run 2026-11-30].

To restore on a new machine: download TG-1S v1.1 from its source and check the first checksum above;
the study copies exist only on the user's machine.
