# Optional visitor models

`web/a.glb` and `web/b.glb` are two rigged, textured figures that can stand in for the procedural visitor seen in the lift mirrors. Open the page with `?person=a` or `?person=b`.

Unlike everything else in this repository, these two files are **AI-generated assets**, added after the original session at the owner's request:

- the look of each figure is an image generated with Codex's image tool (an invented office worker and an invented engineer; neither depicts a real person);
- the 3D model, rig and the idle and walk clips were generated from that image with Tripo, then reduced for the web (about 39k triangles, 2K colour, 1K normal and roughness maps).

How the figure moves in the scene (following the camera loosely, facing its direction of travel, head leading the turn, natural sway, reaching for the buttons) is hand-written code in `src/visitor/scan.js`, written with Claude. Without the `person` parameter the scene uses the original code-generated figure and loads neither file.
