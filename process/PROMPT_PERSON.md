# Off at Ten: make the person belong in the room

This project (read `README.md`, the last entries of `JOURNAL.md` and `AGENTS.md` first) is a real-time reconstruction of a 50-second phone video: an office lift lobby, the ride down, the ground-floor lobby and the night street. Since the last session a 3D person was added who stands where the camera is, so that the lift's mirrors show somebody: `?person=a` (a man in a grey hoodie) or `?person=b` (a woman in a white shirt). The models are AI-generated meshes with a skeleton, loaded from `people/web/a.glb` and `people/web/b.glb` by `src/visitor/scan.js`; walking, foot locking and the reach for the button are done in that file.

The owner looked at the result and said: the character does not seem to belong to the scene. This session has one job: make the person look like they are standing in that building, lit by it and seen through the same camera. It is a rendering and integration job, not an animation job.

You have an uninterrupted session: the hard deadline is DEADLINE_PLACEHOLDER (about 2 hours from the start). Use all of it. Do not stop early and do not ask questions; nobody is watching. If you believe you are finished before the deadline, you are not: photograph the person again next to the reference frames and fix whatever still makes them look pasted in.

## How to look

- `?person=a|b` shows the person; `?watch=1` keeps them on the replay path and visible to a free camera. `window.game.debug.view({floor, time, door, cam:[x,y,z,yaw,pitch,roll,fov]})` and `debug.seek(t)` work as before; wait for `window.__personReady`. `people/watch.py`, `people/legs.py` and `people/preview.py` show how outside views are photographed through the render host (they are examples to read, not files to edit).
- In the replay the person is seen only in the lift mirrors, roughly 25.5 to 29 s, and in glass reflections. Outside views (`?watch=1`) are for judging; the mirror views are what the audience sees. Check both, for both people.
- `reference/frames/` holds stills of the original video. Around the lift ride they show how a real person looks in those mirrors under that light: how bright the face and clothes are against the walls, the colour cast of the ceiling lights, how soft the image is, the shadow under the chin and around the feet. Study them for light and tone only. Do not copy the real person's face, clothes or any identifying detail, and never write anything read from the frames (names, numbers, notices) into the project.

## What usually makes a figure look pasted in

Work through these, most visible first, and measure rather than guess (sample pixel values of the person's shirt, skin and trousers against the wall and floor next to them, in your render and in the reference frames):

- Light. The person should be lit by the same lights as the room at that spot: the lobby's ceiling panels, the lift car's downlights and warm walls, the ground-floor lobby, the night street. Brightness, colour temperature and direction should follow as they move between zones, without popping. The current code only applies a rough tint per zone.
- Baked lighting in the texture. The generated textures have shading painted in (highlights on the face, shadow under the collar). Reduce what fights the scene's light: for instance flatten the low frequencies of the albedo, tone down painted highlights, and let the scene's lighting do the shading. Process the texture in code at load time; do not replace it with a downloaded or generated image.
- Contact with the floor. A soft contact shadow under each foot that follows the foot (darker and tighter when the foot is down, fading when it lifts), plus the broader shadow of the body under the ceiling lights. The marble floor of the lobbies is glossy: the scene's floors already show reflections of the room, and the person should appear in them as well if that can be done within budget.
- Ambient occlusion and bounce. A person darkens the corner they stand in and picks up colour from a red carpet or a warm wall. Small, but it ties things together.
- Material response. Skin, cotton, denim, leather shoes and hair should not all have the same roughness; none of them should look plastic or self-lit. No metalness on a person.
- The camera. Everything else in the frame goes through the same exposure, tone curve, softness and grain as the phone video. The person must go through it too, in direct view and in every mirror bounce, and must be no sharper or cleaner than the wall behind them.
- Mirrors. The lift has mirrors on several walls with a seam in the corner where the image folds; the person's reflections must have the same tint, brightness falloff and softness per bounce as the rest of the reflected room, and must not show through walls or float.

## Rules

- Do not change the motion: leave the walking, foot locking, hip height, reach and path code in `src/visitor/scan.js` as it is, and do not touch the model files in `people/` or the scripts there. You may edit the material, lighting, shadow and texture-processing parts of `scan.js`, add new modules, and connect them to the scene's renderer, mirrors and post-processing. If you must restructure, keep the exported behaviour identical and say so in the journal.
- Without `?person=` the page must render exactly as before. With it, the room itself must not change except for the person's shadow, reflection and occlusion.
- Everything is done in code at run time. No downloaded or pre-made models, textures or images, no new AI-generated assets, no brands or logos.
- Work only inside this directory. Do not run git (snapshots are taken from outside every 10 minutes).
- Performance: with a person shown, the lift ride and the lobbies must still hold 60 fps at 1920x1080 on the RX 9070 XT, and the lower quality levels must stay usable. Run the existing performance probe before and after, with and without a person, and write the results down.
- Keep the page loading without errors and `npm test` passing at all times. Rebuild `dist/index.html` with `npm run build` at each milestone and check it through the render host (the model is fetched relative to the page, with a `../` fallback for `dist/`).

## How to work

- First 10 minutes: read `src/visitor/scan.js` and `src/visitor/index.js`, how the scene lights each zone, how the mirrors and the post-processing are built. Photograph the "before" for both people: replay frames at 25.5, 26, 26.5, 27, 28 and 29 s; outside views in the tenth-floor lobby, in the lift car, in the ground-floor lobby and on the street (use `debug.view` with `?watch=1` at suitable replay times); a close view of the head and of the feet on the floor. Save them in `out/timeline/`. Put them next to the reference frames and write down, with numbers, what is wrong.
- Then iterate in the order above. After every change re-shoot the same views and compare with the previous set and with the reference. Looking critically at your own pictures is the main habit here.
- Check the clock regularly. Reserve the last 15 minutes for the final build, the "after" set of the same views, the performance probe, `npm test`, and the write-up.

## Recording the process

- Append to `JOURNAL.md` at least every 15 minutes, with the wall-clock time: what you changed, what you saw in the pictures, what was wrong, what you decided. Start with a heading that marks this as the person-integration session.
- Save dated screenshots to `out/timeline/` as `HHMM_person_<what>.png`, never overwriting, using the same views each time. Screenshots must come from the reconstruction only; never copy reference frames into `out/`.
- At the end, add a short section to `README.md` about how the person is lit and grounded, what was measured, what is still weak, and a before/after pair.
