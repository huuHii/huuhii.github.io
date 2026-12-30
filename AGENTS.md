# Nopeustesti renderer guidance

## Preserve browser-driven scrolling during gameplay

Keep `ground=objects` (Object layers) as the default for regular non-Pi play from the first beep, including startup acceleration. Keep `ground=canvas` as an explicit comparison option. Ground details, clouds, obstacles and coins must continue scrolling through delayed JavaScript frames using browser-driven transform animations. Do not move continuous scrolling back to canvas redraws or write camera or braking corrections to CSS properties or transforms on every animation frame.

Builds 4–5 addressed visible touch skips on iPhone and iPad. Builds 50–51 reverted to canvas by default, and even their object mode depended on per-frame CSS corrections. Build 52 restored independent scrolling by projecting slow motion and camera movement into keyframes. Keep the game clock authoritative. Predict from a copy of the runner state and refresh the plan on new beats, confirmed actions and geometry changes. Prediction must never consume input or advance scoring.

When changing gameplay timing, camera motion or scenery rendering, check the default page with `?perf=1` and no ground override. Confirm Object layers is active from the first cue and that the scene container receives no per-frame camera style writes. Check scrolling and runner alignment through an empty display tap, a delayed correct press, rotation and a fall. Verify visually on iPhone and iPad when available. Desktop FPS alone cannot rule out the documented WebKit touch hitch. See README.md for the original measurements and build 52 comparison procedure.

## Mobile glow baseline

The user reported smooth mobile glow with Build 57 (renderer commit `0bb22c2`). Preserve the shared browser animation timeline for menu panels and animals, sprite-sized animal canvases, cached low-resolution halos with sharp outlines, and bounded HUD shadows. For regressions, follow the [Build 57 comparison procedure](README.md#build-57-menu-motion-and-glow) on mobile. Compare all glow with glow off, then isolate scene, HUD and button glow.

## Theme coloring and dimming

Keep theme coloring and ambient dimming off viewport-sized compositing filters. Draw the background dither and display with their configured palette colors. Bake frame tints and dimming into the small reusable pixel stamps before tiling them across the shell and screen frames. For button faces, select the theme hue in the existing hue and saturation pipeline, with one hue rotation at most.

Build 38 fixed a user-reported fullscreen slowdown that was worse on colored themes. The colored themes had been applying an SVG color filter to the shell rim and both screen-frame canvases, so the browser had to process large filtered surfaces. Moving the coloring into reusable stamps removed those filters and gave a significant performance boost on the user's setup. The background dither was already rendered with direct palette colors and cached as a texture.

When changing theme rendering or dimming, check Classic and a colored theme such as Dexter at a fixed fullscreen size and during resize. Confirm that the shell and frame canvases have no CSS or SVG filters and that the background tile is reused during play.
