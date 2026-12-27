# Asset provenance

This POC imports **no external images, fonts, audio, or third-party code** at runtime.

| Asset group | Source / creator | License | Transformations |
|---|---|---|---|
| Tiles, creatures, NPCs, player sprites, objects, effects, buildings, interior props | Original procedural Canvas 2D drawing code in `src/presentation/renderer.js` (written for this project, 2026-12-26–27) | MIT (root `LICENSE`) | Drawn at runtime from JSON appearance palettes/building/prop data; no source images |
| UI layout, styles, icons, favicon | Original HTML/CSS/inline SVG in `index.html`, `styles.css` | MIT | None |
| Maps (`data/areas.json`) | Hand-authored ASCII grids for this project | MIT | Generated into JSON with an offline authoring script; no third-party map data |
| Game data (abilities, items, creatures, quests, dialogue, names) | Original content for this project, inspired by high-level reference briefs only | MIT | None |
| Procedural audio | Original Web Audio synthesis in `src/presentation/audio.js` (no audio files) | MIT | Generated at runtime |

Reference repositories (`lokarta-v4`, `tot-lodalite-com`, `pp-livive-net`, `lodalite-com`)
were studied for patterns only. No code or assets were copied from them. In particular,
Lokarta V4 has no license file and bundles third-party assets (OpenMoji, generated GLB
portraits, brand art), so none of its files were reused.
