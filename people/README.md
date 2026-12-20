# Optional visitor models

`web/a.glb` and `web/b.glb` are two rigged, textured figures that can stand in for the procedural visitor seen in the lift mirrors. Open the page with `?person=a` or `?person=b`.

Unlike everything else in this repository, these two files are **AI-generated assets**, added after the original session at the owner's request:

- the look of each figure is an image generated with Codex's image tool (an invented office worker and an invented engineer; neither depicts a real person);
- the 3D model and rig were generated from that image with Tripo, then reduced for the web (about 39k triangles, 2K colour, 1K normal and roughness maps);
- the idle and walk clips are CC0 animations from [Mesh2Motion](https://github.com/Mesh2Motion/mesh2motion-app) (see `LICENSE-CC0-motion.md`), retargeted to the Tripo rig in Blender.

How the figure moves in the scene (following the camera loosely, facing its direction of travel, head leading the turn, natural sway, reaching for the buttons) is hand-written code in `src/visitor/scan.js`, written with Claude. Without the `person` parameter the scene uses the original code-generated figure and loads neither file.

How the figure is lit (scene lights per area, reduced baked shading in the textures, contact shadows, reflections) is code in `src/visitor/scan-finish.js` and its neighbours, written by GPT-6.3 Astra in a later 2-hour session (`process/PROMPT_PERSON.md`).
