"""One PNG per render: spectrogram, waveform overview, 4-6 grid snapshots with the ROI marked;
gesture renders add the ROI trajectory (x, y, w, h over time and the path on the grid)."""

from __future__ import annotations

import numpy as np
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.patches import Rectangle  # noqa: E402

SR = 48000
ROI_COLOUR = "#ff3b30"


def render_png(path, name: str, y: np.ndarray, res, metrics: dict) -> None:
    gesture = res.roi_track is not None
    snaps = res.snapshots[:6]
    nrows = 4 if gesture else 3
    fig = plt.figure(figsize=(14, 10.5 if gesture else 8.5), dpi=90)
    hr = [2.2, 0.9, 1.6] + ([1.6] if gesture else [])
    gs = fig.add_gridspec(nrows, 6, height_ratios=hr, hspace=0.45, wspace=0.15)
    mono = y.mean(axis=1).astype(np.float64)
    dur = len(mono) / SR

    ax = fig.add_subplot(gs[0, :])
    nfft = 2048
    ax.specgram(mono + 1e-9, NFFT=nfft, Fs=SR, noverlap=nfft - 512, cmap="magma", vmin=-140, vmax=-20)
    ax.set_yscale("symlog", linthresh=500)
    ax.set_ylim(20, SR / 2)
    ax.set_ylabel("Hz")
    ax.set_xlim(0, dur)
    title = (f"{name} — {res.info.get('engine')} {res.info.get('rule', '')}   peak {metrics['peak_dbfs']} dBFS, "
             f"rms {metrics['rms_dbfs']}, centroid {metrics['centroid_hz_median']} Hz, onsets/s {metrics['onsets_per_s']}, "
             f"pitched {metrics['pitched_fraction']} f0 {metrics['f0_hz_median']}")
    ax.set_title(title, fontsize=9, loc="left")
    if res.segments:
        for s, t0, t1 in res.segments:
            ax.axvline(t0, color="w", lw=0.6, ls="--")
            ax.text(t0 + 0.05, 15000, s, color="w", fontsize=8)

    ax2 = fig.add_subplot(gs[1, :])
    blk = 480
    nb = len(mono) // blk
    for ch, col in ((0, "#1f5fbf"), (1, "#bf3f1f")):
        x = y[:nb * blk, ch].reshape(nb, blk)
        tt = np.arange(nb) * blk / SR
        ax2.fill_between(tt, x.min(axis=1), x.max(axis=1), color=col, alpha=0.45, lw=0)
    ax2.set_xlim(0, dur)
    ax2.set_ylim(-1, 1)
    ax2.set_ylabel("wave")
    ax2.set_xlabel("s")
    if res.roi_changes is not None:
        for c in res.roi_changes[::max(1, len(res.roi_changes) // 200)]:
            ax2.axvline(c / SR, color=ROI_COLOUR, lw=0.3, alpha=0.4)

    for i, (t, img, roi) in enumerate(snaps):
        a = fig.add_subplot(gs[2, i])
        a.imshow(img, interpolation="nearest", aspect="equal")
        if roi is not None:
            x0, y0, w, h = roi
            a.add_patch(Rectangle((x0 - 0.5, y0 - 0.5), w, h, fill=False, ec=ROI_COLOUR, lw=1.5))
        a.set_title(f"t = {t:.2f} s", fontsize=8)
        a.set_xticks([])
        a.set_yticks([])

    if gesture:
        tr = res.roi_track
        a = fig.add_subplot(gs[3, :4])
        for key, col in (("x", "#1f5fbf"), ("y", "#2f9f4f"), ("w", "#bf3f1f"), ("h", "#9f2fbf")):
            a.step(tr["t"], tr[key], where="post", color=col, label=key, lw=1.2)
        a.set_xlim(0, dur)
        a.set_ylabel("cells")
        a.set_xlabel("s")
        a.legend(fontsize=8, ncol=4, loc="upper right")
        a.set_title("ROI trajectory (x0, y0 = top-left corner; w, h = size)", fontsize=9, loc="left")
        b = fig.add_subplot(gs[3, 4:])
        img = snaps[min(2, len(snaps) - 1)][1]
        b.imshow(img, interpolation="nearest", alpha=0.35)
        cx = np.asarray(tr["x"]) + np.asarray(tr["w"]) / 2 - 0.5
        cy = np.asarray(tr["y"]) + np.asarray(tr["h"]) / 2 - 0.5
        b.plot(cx, cy, color=ROI_COLOUR, lw=1)
        seen = set()
        for x0, y0, w, h in zip(tr["x"], tr["y"], tr["w"], tr["h"]):
            k = (int(x0), int(y0), int(w), int(h))
            if k in seen:
                continue
            seen.add(k)
        # outline a subset: every 8th distinct rectangle, plus all jump rectangles
        keys = list(seen)
        keys.sort()
        for k in keys[::8]:
            b.add_patch(Rectangle((k[0] - 0.5, k[1] - 0.5), k[2], k[3], fill=False, ec=ROI_COLOUR, lw=0.4, alpha=0.5))
        jt = np.asarray(tr["t"]) >= 15.0
        for k in {(int(a_), int(b_), int(c_), int(d_)) for a_, b_, c_, d_ in zip(np.asarray(tr["x"])[jt], np.asarray(tr["y"])[jt], np.asarray(tr["w"])[jt], np.asarray(tr["h"])[jt])}:
            b.add_patch(Rectangle((k[0] - 0.5, k[1] - 0.5), k[2], k[3], fill=False, ec="#000000", lw=1.2))
        b.set_title("ROI path (red) and the 4 jump rectangles (black)", fontsize=9)
        b.set_xticks([])
        b.set_yticks([])
    fig.savefig(path, metadata={"Software": None})
    plt.close(fig)
