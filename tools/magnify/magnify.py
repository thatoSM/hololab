#!/usr/bin/env python3
"""Eulerian video magnification (Wu et al., SIGGRAPH 2012), offline, numpy only.

Method: spatial low-pass (Gaussian pyramid) -> ideal temporal band-pass (FFT)
-> multiply by alpha -> add back to the original frames.

Commands:
  python magnify.py make-sample OUT_DIR              write the synthetic clip only, licence CC0
  python magnify.py run IN.mp4 OUT_DIR [options]     magnify any short clip
`run --synthetic` regenerates the sample in memory (lossless) and reports the
measured motion gain against known ground truth (see measure_gain). Real clips get no gain claim.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np

FPS = 30
SIZE = 192            # square frames, even for H.264
N_FRAMES = 180        # 6 s
TRUE_FREQ_HZ = 2.0    # beam vibration frequency of the sample
TRUE_TIP_AMP_PX = 0.12  # peak tip deflection of the sample, in pixels
BEAM_ROW = SIZE // 2
BEAM_HALF_THICK = 7.0
EDGE_SOFT_PX = 1.6   # soft edge (defocus); keeps motion inside the linear regime


# ---------- sample clip ----------
def render_sample(n_frames: int = N_FRAMES, seed: int = 7) -> np.ndarray:
    """Cantilever beam vibrating at TRUE_FREQ_HZ. Returns uint8 (T,H,W,3).

    The beam edge is soft (logistic profile, like a slightly defocused lens), so
    sub-pixel motion changes pixel values smoothly, as in real camera footage."""
    rng = np.random.default_rng(seed)
    ys, xs = np.mgrid[0:SIZE, 0:SIZE].astype(np.float64)
    x0, x1 = 24.0, SIZE - 12.0
    u = np.clip((xs - x0) / (x1 - x0), 0, 1)
    bg = 28 + 22 * (ys / SIZE)  # dark gradient
    out = np.empty((n_frames, SIZE, SIZE, 3), np.uint8)
    for t in range(n_frames):
        defl = TRUE_TIP_AMP_PX * u**2 * np.sin(2 * np.pi * TRUE_FREQ_HZ * t / FPS)
        cov = 1 / (1 + np.exp(-(BEAM_HALF_THICK - np.abs(ys - (BEAM_ROW + defl))) / EDGE_SOFT_PX))
        cov *= (xs >= x0).astype(np.float64)  # clamped left end (wall)
        g = bg * (1 - cov) + 205 * cov
        frame = np.stack([g * 0.55, g * 0.95, g * 1.0], axis=-1)
        frame += rng.normal(0, 0.8, frame.shape)  # sensor noise
        out[t] = np.clip(frame, 0, 255).astype(np.uint8)
    return out


# ---------- core ----------
_K = np.array([1, 4, 6, 4, 1], np.float64) / 16


def _blur(a: np.ndarray, axis: int) -> np.ndarray:
    p = np.pad(a, [(2, 2) if i == axis else (0, 0) for i in range(a.ndim)], mode="edge")
    n = a.shape[axis]
    return sum(k * np.take(p, range(i, i + n), axis=axis) for i, k in enumerate(_K))


def downsample(a: np.ndarray) -> np.ndarray:
    """Gaussian blur then keep every 2nd pixel, on axes 1,2 of (T,H,W,C)."""
    return _blur(_blur(a, 1), 2)[:, ::2, ::2]


def upsample(a: np.ndarray, shape: tuple[int, int]) -> np.ndarray:
    """Upsample to (H,W) in one step: repeat then blur (smooth, not exact bilinear)."""
    h, w = shape
    fy, fx = -(-h // a.shape[1]), -(-w // a.shape[2])
    r = np.repeat(np.repeat(a, fy, axis=1), fx, axis=2)[:, :h, :w]
    return _blur(_blur(r, 1), 2)


def temporal_bandpass(x: np.ndarray, fps: float, lo: float, hi: float) -> np.ndarray:
    """Ideal band-pass along axis 0 with a smooth (Hann) edge on the passband."""
    n = x.shape[0]
    f = np.fft.rfftfreq(n, 1 / fps)
    mask = ((f >= lo) & (f <= hi)).astype(np.float64)
    spec = np.fft.rfft(x - x.mean(axis=0), axis=0)
    return np.fft.irfft(spec * mask[:, None, None, None], n=n, axis=0)


def magnify(frames: np.ndarray, fps: float, lo: float, hi: float, alpha: float,
            levels: int = 2) -> np.ndarray:
    """frames uint8 (T,H,W,3) -> uint8 magnified."""
    f = frames.astype(np.float64)
    low = f
    for _ in range(levels):
        low = downsample(low)
    band = temporal_bandpass(low, fps, lo, hi) * alpha
    add = upsample(band, f.shape[1:3]) if levels else band
    return np.clip(f + add, 0, 255).astype(np.uint8)


# ---------- measurement (synthetic sample only) ----------
def beam_tip_y(frames: np.ndarray, col_from: int, col_to: int) -> np.ndarray:
    """Sub-pixel vertical centroid of the beam's coverage near the tip, per frame."""
    g = frames[..., 1].astype(np.float64)[:, :, col_from:col_to].mean(axis=2)
    lo, hi = g.min(axis=1, keepdims=True), g.max(axis=1, keepdims=True)
    w = np.clip(g - (lo + hi) / 2, 0, None)  # half-height weights: stable against background
    ys = np.arange(g.shape[1])
    return (w * ys).sum(axis=1) / w.sum(axis=1)


def amp_at(sig: np.ndarray, fps: float, freq: float) -> float:
    """Peak amplitude of the sinusoid at `freq` (windowed DFT, nearest bin)."""
    n = len(sig)
    s = sig - sig.mean()
    win = np.hanning(n)
    spec = np.fft.rfft(s * win)
    k = int(np.argmin(np.abs(np.fft.rfftfreq(n, 1 / fps) - freq)))
    return float(2 * np.abs(spec[k]) / win.sum())


def measure_gain(src: np.ndarray, out: np.ndarray, fps: float, freq: float) -> dict:
    cols = (SIZE - 40, SIZE - 14)
    a_in = amp_at(beam_tip_y(src, *cols), fps, freq)
    a_out = amp_at(beam_tip_y(out, *cols), fps, freq)
    return {"tipAmpInPx": round(a_in, 4), "tipAmpOutPx": round(a_out, 4),
            "measuredGain": round(a_out / a_in, 2) if a_in > 0 else None}


# ---------- IO ----------
def read_video(path: Path, max_frames: int = 600) -> tuple[np.ndarray, float]:
    import imageio
    r = imageio.get_reader(str(path), format="FFMPEG")
    fps = float(r.get_meta_data().get("fps", FPS))
    frames = []
    for i, fr in enumerate(r):
        if i >= max_frames:
            break
        frames.append(fr)
    r.close()
    return np.stack(frames), fps


def write_video(path: Path, frames: np.ndarray, fps: float) -> None:
    import imageio
    w = imageio.get_writer(str(path), format="FFMPEG", fps=fps, codec="libx264",
                           pixelformat="yuv420p", macro_block_size=2,
                           output_params=["-crf", "20", "-preset", "slow", "-movflags", "+faststart"])
    for fr in frames:
        w.append_data(fr)
    w.close()


def cmd_make_sample(out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    write_video(out_dir / "input.mp4", render_sample(), FPS)
    print(f"wrote {out_dir / 'input.mp4'}")


def cmd_run(src: Path, out_dir: Path, lo: float, hi: float, alpha: float, levels: int,
            synthetic: bool, title: str, licence: str, source: str) -> None:
    if synthetic:  # regenerate losslessly: H.264 would quantise away the sub-pixel motion
        frames, fps = render_sample(), float(FPS)
    else:
        frames, fps = read_video(src)
    if frames.shape[1] % 2 or frames.shape[2] % 2:
        frames = frames[:, : frames.shape[1] // 2 * 2, : frames.shape[2] // 2 * 2]
    out = magnify(frames, fps, lo, hi, alpha, levels)
    out_dir.mkdir(parents=True, exist_ok=True)
    write_video(out_dir / "magnified.mp4", out, fps)
    write_video(out_dir / "input.mp4", frames, fps)
    meta: dict = {
        "title": title, "method": "Eulerian (Wu et al. 2012): Gaussian low-pass, FFT band-pass, linear amplification",
        "fps": fps, "frames": int(frames.shape[0]), "bandHz": [lo, hi], "alpha": alpha,
        "pyramidLevels": levels, "synthetic": synthetic, "licence": licence, "source": source,
    }
    if synthetic:
        meta["trueTipAmpPx"] = TRUE_TIP_AMP_PX
        meta["trueFreqHz"] = TRUE_FREQ_HZ
        meta.update(measure_gain(frames, out, fps, TRUE_FREQ_HZ))
        meta["errorNote"] = ("Measured from the sample's known ground truth: sub-pixel centroid of the beam tip at the "
                             "vibration frequency. Linear amplification overshoots or saturates at large alpha.")
    else:
        meta["errorNote"] = "Real clip: no ground truth, so no gain is claimed. Amplified motion is qualitative only."
    (out_dir / "meta.json").write_text(json.dumps(meta, indent=2) + "\n")
    print(json.dumps(meta, indent=2))


def main(argv: list[str]) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("make-sample"); s.add_argument("out_dir", type=Path)
    r = sub.add_parser("run")
    r.add_argument("src", type=Path, help="input video (ignored with --synthetic)"); r.add_argument("out_dir", type=Path)
    r.add_argument("--lo", type=float, default=1.5); r.add_argument("--hi", type=float, default=2.5)
    r.add_argument("--alpha", type=float, default=20.0); r.add_argument("--levels", type=int, default=2)
    r.add_argument("--synthetic", action="store_true", help="src is the built-in synthetic sample")
    r.add_argument("--title", default="Motion magnification")
    r.add_argument("--licence", default="unknown, do not redistribute")
    r.add_argument("--source", default="user-supplied")
    a = p.parse_args(argv)
    if a.cmd == "make-sample":
        cmd_make_sample(a.out_dir)
    else:
        cmd_run(a.src, a.out_dir, a.lo, a.hi, a.alpha, a.levels, a.synthetic, a.title, a.licence, a.source)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
