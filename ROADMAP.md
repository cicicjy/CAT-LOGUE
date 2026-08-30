# CAT·LOGUE Roadmap

## Custom Mascot Kit

**Status:** Shipped in v3.9.0 — upload any photo, local cutout editor (auto flood-fill + erase/restore brushes + undo, transparent PNG passthrough), per-platform solid silhouettes for the idle button, dynamic toolbar icon (16/32/48/128 with size slider), transparent success animation, popup and settings previews.

Remaining ideas:

- Outline (stroke) silhouette instead of solid, generated from the alpha mask (edge extraction + simplification; hair/whisker edges need tuning).
- Erase/restore brush history (operation log) to lower memory instead of full snapshots.
- A small on-device segmentation model (e.g. U2-Net via WASM) for better automatic hair edges — larger bundle, slower first load.
