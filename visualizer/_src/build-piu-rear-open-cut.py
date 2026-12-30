#!/usr/bin/env python3
"""Build transparent PIU Hatch Open plates from the opaque white-backdrop plate.

piu_rear_open.png (piu-lighting-visualizer@b95061d) is RGB on a white studio
backdrop, unlike the other PIU plates. This writes, next to it:

  piu_rear_open_cut.png        from piu_rear_open.png
  piu_rear_open_cut_gray.png   from piu_rear_open_gray.png (same alpha)

The source plates stay byte-identical. Method:

1. Backdrop: pixels flood-connected to the image border that are near-white
   (luma >= 248, chroma <= 8). Enclosed white (backdrop seen through the
   cabin glass) is not border-connected and is kept.
2. Floor shadow: the backdrop region grows into the smooth, neutral gray
   gradient under the truck (below 80% of the plate height, gradient <= 6
   per px, chroma <= 10), and into any neutral pixel of luma >= 120 there
   (floor seen between chassis parts), plus a 4 px rim of neutral pixels of
   luma >= 60 (contact-shadow edges at the tires). Backdrop and shadow become black with
   alpha = (254 - luma) / 254, so over white they reproduce the original.
3. Edge: a 3 px band of truck pixels next to the backdrop is unmixed against
   the local backdrop value W: alpha_fg = (W - C) . (W - F) / |W - F|^2,
   where F is the nearest truck pixel at least 3 px inside. The band color is
   recovered as (C - (1 - a) W) / a, and anything lighter than F by more
   than 40 luma is replaced by F, so no white fringe survives. Where white
   paint meets the white backdrop (F ~ W, nothing to unmix), alpha is a
   0.7 px Gaussian of the silhouette within 1.5 px of the edge and the
   outside pixels take F's color, which anti-aliases without backdrop white.
4. Alpha, backdrop and shadow come from the white plate only; the gray
   variant takes its colors from piu_rear_open_gray.png, so both share one
   alpha and the paint mask's edge tint never becomes an outline.
5. Everything further than 3 px inside the silhouette is copied unchanged
   with alpha 255 (cabin, cargo, hatch trim, glass).

Run from the repo root:  python3 visualizer/_src/build-piu-rear-open-cut.py
"""
import os

import numpy as np
from PIL import Image
from scipy import ndimage

VIZ = os.path.normpath(os.path.join(os.path.dirname(__file__), ".."))
BAND = 3
BG_LUMA, BG_CHROMA = 248, 8
GROUND_Y = 0.80
SHADOW_GRAD, SHADOW_CHROMA, SHADOW_MIN = 6.0, 10, 20
FLOOR_LUMA = 120
CONTACT_LUMA, CONTACT_PX = 60, 4
BACKDROP = 254.0
SOFT_PX, SOFT_SIGMA = 1.5, 0.7


def luma(rgb):
    return rgb[..., 0] * 0.299 + rgb[..., 1] * 0.587 + rgb[..., 2] * 0.114


def background(rgb):
    H, W, _ = rgb.shape
    L = luma(rgb)
    chroma = rgb.max(2) - rgb.min(2)
    border = np.zeros((H, W), bool)
    border[0, :] = border[-1, :] = border[:, 0] = border[:, -1] = True
    white = (L >= BG_LUMA) & (chroma <= BG_CHROMA)
    seed = ndimage.binary_propagation(border & white, mask=white)
    Ls = ndimage.gaussian_filter(L, 1.0)
    grad = np.hypot(ndimage.sobel(Ls, 0), ndimage.sobel(Ls, 1)) / 8.0
    ground = np.zeros((H, W), bool)
    ground[int(H * GROUND_Y):, :] = True
    neutral = chroma <= SHADOW_CHROMA
    smooth = (grad <= SHADOW_GRAD) & (L >= SHADOW_MIN)
    floor = L >= FLOOR_LUMA
    shadow = ground & neutral & (smooth | floor)
    bg = ndimage.binary_propagation(seed, mask=seed | shadow)
    near = ndimage.distance_transform_edt(~bg) <= CONTACT_PX
    return bg | (near & ground & neutral & (L >= CONTACT_LUMA))


def cut(src_rgb, bg, geom):
    """geom comes from the white plate, so both variants share one alpha."""
    band, (cy, cx), (by, bx), a_fg, wow, soft, ref = geom
    C = src_rgb.astype(float)
    L = luma(ref)
    out_rgb = C.copy()
    alpha = np.ones(L.shape)

    a_bg = np.clip((BACKDROP - L) / BACKDROP, 0, 1)
    a_bg[L >= BACKDROP - 3] = 0
    alpha[bg] = a_bg[bg]
    out_rgb[bg] = 0

    Wl = L[by, bx]
    Wrgb = ref[by, bx]
    F = C[cy, cx]
    a = a_fg
    fg_col = (C - (1 - a)[..., None] * Wrgb) / np.maximum(a, 1e-3)[..., None]
    fg_col = np.clip(fg_col, 0, 255)
    too_light = luma(fg_col) > luma(F) + 40
    fg_col[too_light] = F[too_light]
    fg_col[a < 0.3] = F[a < 0.3]
    wa = np.clip((BACKDROP - Wl) / BACKDROP, 0, 1)
    wa[Wl >= BACKDROP - 3] = 0
    a_out = a + (1 - a) * wa
    col = a[..., None] * fg_col / np.maximum(a_out, 1e-3)[..., None]
    out_rgb[band] = col[band]
    alpha[band] = a_out[band]

    out_rgb[wow & bg] = F[wow & bg]
    alpha[wow] = np.where(bg[wow], np.maximum(alpha[wow], soft[wow]), np.minimum(alpha[wow], soft[wow]))

    rgba = np.dstack([np.round(out_rgb), np.round(alpha * 255)]).clip(0, 255).astype(np.uint8)
    keep = ~(bg | band | wow)
    rgba[keep, :3] = src_rgb[keep]
    rgba[keep, 3] = 255
    return rgba


def geometry(white_rgb, bg):
    d_bg = ndimage.distance_transform_edt(~bg)
    band = (~bg) & (d_bg <= BAND)
    core = (~bg) & (d_bg > BAND)
    _, idx_core = ndimage.distance_transform_edt(~core, return_indices=True)
    _, idx_bg = ndimage.distance_transform_edt(~bg, return_indices=True)
    C = white_rgb.astype(float)
    W = C[idx_bg[0], idx_bg[1]]
    F = C[idx_core[0], idx_core[1]]
    d = W - F
    den = (d * d).sum(2)
    a = ((W - C) * d).sum(2) / np.maximum(den, 1e-6)
    a = np.where(den < 25 * 25 * 3, 1.0, np.clip(a, 0, 1))
    a = ndimage.median_filter(a, 3) * band + (~band)
    d_fg = ndimage.distance_transform_edt(bg)
    white_on_white = (den < 25 * 25 * 3) & (d_bg <= SOFT_PX) & (d_fg <= SOFT_PX)
    soft = ndimage.gaussian_filter((~bg).astype(float), SOFT_SIGMA)
    return band, (idx_core[0], idx_core[1]), (idx_bg[0], idx_bg[1]), np.clip(a, 0, 1), white_on_white, soft, C


def main():
    white = np.array(Image.open(os.path.join(VIZ, "piu_rear_open.png")).convert("RGB"))
    gray = np.array(Image.open(os.path.join(VIZ, "piu_rear_open_gray.png")).convert("RGB"))
    bg = background(white)
    geom = geometry(white, bg)
    for name, rgb in (("piu_rear_open_cut.png", white), ("piu_rear_open_cut_gray.png", gray)):
        Image.fromarray(cut(rgb, bg, geom), "RGBA").save(os.path.join(VIZ, name), optimize=True)
        print("wrote", name)
    print("backdrop+shadow px", int(bg.sum()), "edge band px", int(geom[0].sum()))


if __name__ == "__main__":
    main()
