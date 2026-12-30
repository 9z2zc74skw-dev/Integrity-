# Lighting Visualizer

**This folder is the shop tool.** Open it. Do not open `archive/compiled-app`, `archive/GitHub-Upload-Small`, or `archive/prototypes`.

Interactive sales/quote visualizer for Integrity Upfitters:

- 2024 Dodge Durango Pursuit
- Chevrolet Silverado PPV
- Ford F-150 PPV
- 2026 Ford Police Interceptor Utility (plates from `piu-lighting-visualizer@b95061d`)

## Run locally

From the repo root:

```bash
npx --yes serve visualizer
```

Then open the URL printed in the terminal (usually `http://localhost:3000`).

Or open `index.html` from a static server so `quotes/` and `fx/` load.

A hard refresh starts on a **bare** plate (zero placements, overlay toggles off). Lights appear only after a Parts click, a user-flipped toggle, or Load SKUs. Clear All / Clear View do not re-seed.

## Usage

1. Pick a vehicle, then a view tab.
2. **Drag** a FedSig SKU onto the vehicle, or **click** a SKU to place it on the **current** view (the camera does not jump). Mirror and other pairable side lights place **one** node on that view — Left click = left, Right click = right. No auto-pair. Visor ILS still places both shrouds; the bumper-round SKU still places its named set.
3. After a drop the light stays and the tool hides. Click a placed light to show rotate / scale / delete; click empty plate or drop again to hide the dock.
4. Body color is White / Black / Carbonized Gray. A color with no plates for the current vehicle is disabled and shows White (Ford PIU has White and Carbonized Gray; Durango, Silverado, F-150 have White and Black). Color scheme is Red/Blue, Blue/White, Red/White, R/B/W — each loads real sprites.
5. **Load SKUs** imports a `.json` / `.txt` / `.csv` list, or type `1236` / `demo-1236` to load `quotes/demo-1236.json`. Placement uses the same click rules as a manual click. Live QuickBooks is not connected.
6. **Print** opens the browser print dialog (current view). It is not a multi-page sign-off PDF.

## Roof bar

One type: `ALGT53JX-P3LB`. Stored on Front only. Left / Right / Rear / 3/4 draw a ghost from that Front node. Off-front ALGT nodes are purged on load.

## Toggles

- **Interior Dash** places or removes `SIFMJS` (visor ILS — two shrouds with a mirror gap). Not a second overlay.
- **Rear Hatch Lights** places or removes `STICK-RB`. Not a decoration overlay.
- **Push Bar** is a measured per-vehicle overlay on Front (and Durango / PIU 3/4).

## Carbonized Gray (PIU)

`_src/build-piu-paint.py` builds `piu_*_gray.png` from the white plates and writes the paint masks to `_src/piu-paint/`. Only masked paint pixels change (luminance-preserving tint toward #5F6266); glass, trim, grille, tires, wheels, lights and backdrop are copied byte-for-byte. Re-run it only if a PIU plate changes.

## Pages

GitHub Pages, when enabled, publishes this `visualizer/` folder from `main` / `master`. This feature branch does not publish a live shop URL.

## Trap log

See `TRAP-LOG.md` in this folder.
