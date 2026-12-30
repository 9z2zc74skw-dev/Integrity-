#!/usr/bin/env python3
"""Carbonized Gray body plates for the Ford PIU.

Reads the white PIU plates (copied unchanged from piu-lighting-visualizer
@ b95061d) and writes, per view:

  visualizer/piu_<view>_gray.png             Carbonized Gray plate
  visualizer/_src/piu-paint/piu_<view>_paint.png   8-bit paint mask (0 = untouched)

Only paint is recolored. Every pixel whose mask is 0 is copied byte-for-byte
from the white plate; alpha is never changed.

Mask
  1. Background: transparent pixels (RGBA plates) or near-white pixels
     flood-connected to the image border (opaque Hatch Open plate).
  2. Paint candidates: neutral (chroma <= 12, no blue/green cast > 7) and
     luma >= 120. White paint is the only large, bright, smooth neutral
     surface on these plates; glass is tinted/dark, trim and tires are
     dark, lamps are saturated or textured.
  3. Keep candidate components that are large (>= 900 px), bright
     (mean luma >= 200) and smooth (luma std <= 26). Chrome bezels, lamp
     internals and light glass fail the brightness/smoothness test.
  4. Second pass for paint that touches chrome/glass in the low-luma band:
     smooth bright cores (luma >= 200, std <= 16, >= 900 px) not framed by
     a red/amber lamp housing, grown at most 8 px into the shading band.
  5. Per-view include/exclude polygons for what the color rule cannot
     separate (thin A-pillar edges on Front; white backdrop seen through the
     cabin glass and the white ground shadow on Hatch Open).
  6. Close 3 px seams (panel gaps keep most of their own value) and add a
     2 px soft band along glass/silhouette edges so there is no white halo.

Tint
  Multiplicative, in linear light. Each paint pixel's luminance relative to
  the plate's median paint luminance drives a tone curve around the target
  #5F6266 (shadows ^2.1, highlights x4.5 above the median), plus half of the
  original pixel's color deviation so reflections keep their environment
  tint. Result: median paint = #5F6266, shading and reflections preserved.

Requires: pillow, numpy, scipy.  Run from anywhere:
  python3 visualizer/_src/build-piu-paint.py
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

VIZ = Path(__file__).resolve().parent.parent
MASKS = VIZ / "_src" / "piu-paint"
VIEWS = ["front", "rear", "rear_open", "left", "right", "hero"]
TARGET = (0x5F, 0x62, 0x66)
K_LO, K_HI = 2.1, 4.5
LUMW = np.array([0.2126, 0.7152, 0.0722], np.float32)

# Plate-fraction (x, y) polygons.
EXCLUDE = {
    "rear_open": [
        [(0.300, 0.385), (0.715, 0.385), (0.715, 0.480), (0.300, 0.480)],  # backdrop seen through cabin glass
        [(0.0, 0.80), (1.0, 0.80), (1.0, 1.0), (0.0, 1.0)],                # white ground shadow
    ],
}
INCLUDE = {
    "front": [
        [(0.160, 0.150), (0.275, 0.150), (0.275, 0.350), (0.160, 0.350)],  # driver A-pillar edge
        [(0.725, 0.150), (0.840, 0.150), (0.840, 0.350), (0.725, 0.350)],  # passenger A-pillar edge
    ],
}


def s2l(c):
    c = c / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def l2s(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055) * 255.0


def background(rgba, mode):
    if mode == "RGBA":
        return rgba[..., 3] < 8
    rgb = rgba[..., :3]
    mn, mx = rgb.min(-1), rgb.max(-1)
    lab, _ = ndi.label((mn >= 250) & ((mx - mn) <= 6))
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    return np.isin(lab, list(border))


def zone(view, shape, table):
    h, w = shape
    im = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(im)
    for poly in table.get(view, []):
        d.polygon([(x * w, y * h) for x, y in poly], fill=255)
    return np.array(im) > 0


def paint_mask(view, rgba, mode):
    rgb, a = rgba[..., :3], rgba[..., 3]
    lum = rgb @ LUMW
    sat = rgb.max(-1) - rgb.min(-1)
    cool = np.maximum(rgb[..., 2] - rgb[..., 0], rgb[..., 1] - rgb[..., 0])
    bg = background(rgba, mode)
    excl = zone(view, lum.shape, EXCLUDE)
    vis = (a > 8) & ~bg & ~excl
    grow = vis & (sat <= 12) & (cool <= 7) & (lum >= 120)
    eight = np.ones((3, 3))

    lab, k = ndi.label(grow, structure=eight)
    idx = np.arange(1, k + 1)
    sizes = ndi.sum(grow, lab, idx)
    means = ndi.mean(lum, lab, idx)
    stds = ndi.standard_deviation(lum, lab, idx)
    region = np.isin(lab, idx[(sizes >= 900) & (means >= 200) & (stds <= 26)])

    core = grow & (lum >= 200)
    lab, k = ndi.label(core, structure=eight)
    idx = np.arange(1, k + 1)
    sizes = ndi.sum(core, lab, idx)
    stds = ndi.standard_deviation(lum, lab, idx)
    seeds = np.zeros_like(region)
    for i in idx[(sizes >= 900) & (stds <= 16)]:
        comp = lab == i
        if (comp & region).any():
            continue
        ring = ndi.binary_dilation(comp, iterations=6) & ~comp & vis
        if ring.any() and (sat[ring] > 40).mean() > 0.05:
            continue  # lamp lens framed by a red/amber housing
        seeds |= comp
    region |= ndi.binary_dilation(seeds, structure=eight, iterations=8, mask=grow)
    region |= grow & zone(view, lum.shape, INCLUDE)

    disk = np.hypot(*np.mgrid[-3:4, -3:4]) <= 3
    closed = ndi.binary_closing(region, structure=disk) & vis
    band = ndi.binary_dilation(closed, structure=eight, iterations=2) & ((a > 0) & ~bg & ~excl) & ~closed
    m = np.zeros(lum.shape, np.float32)
    m[closed] = 1.0
    seam = closed & ~region
    m[seam] = np.clip((lum[seam] - 35.0) / 70.0, 0, 1)
    edge = np.clip((lum - 50.0) / 110.0, 0, 1) * (sat <= 20)
    m[band] = np.maximum(m[band], edge[band])
    m = np.round(m * 255.0) / 255.0
    return m, region


def tint(rgba, m, region):
    rgb = rgba[..., :3]
    lin = s2l(rgb)
    Y = lin @ LUMW
    yref = max(float(np.median(Y[region & (m >= 1)])), 1e-4)
    r = Y / yref
    f = np.where(r < 1, np.power(np.clip(r, 0, None), K_LO), 1 + (r - 1) * K_HI)
    t = s2l(np.array(TARGET, np.float32))
    out = t[None, None, :] * f[..., None] + (lin - Y[..., None]) * (t @ LUMW) / yref * 0.5
    res = l2s(lin * (1 - m[..., None]) + out * m[..., None])
    untouched = m <= 0
    res[untouched] = rgb[untouched]
    return np.round(res).clip(0, 255)


def build(view):
    src = VIZ / f"piu_{view}.png"
    im = Image.open(src)
    rgba = np.array(im.convert("RGBA")).astype(np.float32)
    m, region = paint_mask(view, rgba, im.mode)
    res = rgba.copy()
    res[..., :3] = tint(rgba, m, region)
    out = Image.fromarray(res.astype(np.uint8), "RGBA")
    if im.mode == "RGB":
        out = out.convert("RGB")
    out.save(VIZ / f"piu_{view}_gray.png", optimize=True)
    Image.fromarray(np.round(m * 255).astype(np.uint8), "L").save(MASKS / f"piu_{view}_paint.png", optimize=True)
    print(f"{view}: {int((m > 0).sum())} paint px")


def main():
    MASKS.mkdir(parents=True, exist_ok=True)
    for view in VIEWS:
        build(view)


if __name__ == "__main__":
    main()
