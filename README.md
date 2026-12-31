# Nopeustesti

The browser game lives in [nopeustesti](nopeustesti/). Run `node serve.cjs` from the repository root to serve it locally.

## Versioned mobile test links

For each published gameplay, renderer, or diagnostic update, use local day, month and 24-hour time (`vDDMM.HHmm`) and set `?v=DDMM.HHmm` on **all** local script and stylesheet URLs in [the game entry page](nopeustesti/index.html), including the lazy performance-overlay import. Keep these literal URLs versioned so the browser can preload scripts in their original order. The lobby, overlay, and hit trace read the build number from the versioned theme script. If an image, font, or sound changes under an existing filename, also version its asset references or give it a new filename.

Share the new build number in the **page URL** as well, for example `/nopeustesti/?v=3112.1518&ground=compare`. This refreshes the entry HTML as well as its dependencies. Use `&perf=1` to see the loaded version during play. The page parameter is a cache key; the version displayed by the game comes from the loaded build.

## Build 57 menu motion and glow

**Mobile glow baseline — Build 57 (renderer commit `0bb22c2`).** The user reported that gameplay with glow enabled felt quite smooth on mobile after this update. Previously, enabling glow caused noticeable frame spikes and animals lagged behind menu transitions. The earlier figure of about 58 FPS was measured with glow **off**. No glow-on FPS was reported for Build 57.

The animal layer and menu share browser transform keyframes and a start time. Each animal uses a sprite-sized canvas. Its frame or local bounce may pause if JavaScript stalls, but the menu pan continues independently. Preview frames are warmed in lobby idle time where supported. The soft part of large sprite glows is baked at lower resolution, while outlines keep their original resolution.

The HUD uses a single CSS drop shadow for icons. On touch screens, [layout.js](nopeustesti/layout.js) caps text blur at 20 backing pixels and icon shadow sigma at 6. [platformer-sprites.js](nopeustesti/platformer-sprites.js) caches halos and reuses the sprite masks when recoloring them.

If glow regresses, compare the affected revision with `0bb22c2` on the same device and browser. Serve each revision separately and verify the build in the overlay. Changing `?v=57` alone only changes the cache key. Record the device, browser, theme, orientation and which glow group reproduces the spikes.

Compare the following on the same phone, theme and orientation. Open the characters screen, go to themes, return home and start a run. Compare the first visit and a repeat visit separately. The overlay labels the active glow group. Compare frame p95 and max alongside draw JS. Frame time includes delays that JavaScript draw timing alone cannot measure.

| Glow group | URL |
| --- | --- |
| All | `/nopeustesti/?v=57&perf=1&glow=1` |
| Off | `/nopeustesti/?v=57&perf=1&glow=0` |
| Animals, effects and scenery | `/nopeustesti/?v=57&perf=1&glow=1&glowOnly=scene` |
| Text, icons and meters | `/nopeustesti/?v=57&perf=1&glow=1&glowOnly=hud` |
| Buttons | `/nopeustesti/?v=57&perf=1&glow=1&glowOnly=buttons` |

The `glowOnly` switch requires `perf=1` and leaves the saved preference alone.

## Build 56 runner effects

At 60 BPM, running and rolling produce five faint dust particles per second. Speed lines gradually appear above 110 BPM during runs, jumps and rolls. At 230 BPM and above, the rates stay at 64 dust particles and 42 lines per second of full motion. Dust sprays from the lower left of the animal during runs and rolls. Each jump kicks up 10–18 particles that spread to both sides beneath the animal. The puff stays centered at takeoff as the ground scrolls past. Particles keep moving after emission stops and disappear when they settle or expire. Reduced motion hides all three effects.

| Mobile comparison | URL |
| --- | --- |
| All effects with glow | `/nopeustesti/?v=57&perf=1&glow=1` |
| Jump trails and roll dust, plus takeoff burst | `/nopeustesti/?v=57&perf=1&glow=1&trail=jump&dust=roll` |
| Only the takeoff burst | `/nopeustesti/?v=57&perf=1&glow=1&trail=off&dust=off` |
| Only running and rolling dust | `/nopeustesti/?v=57&perf=1&glow=1&trail=off&jumpDust=off` |
| Glow without runner effects | `/nopeustesti/?v=57&perf=1&glow=1&trail=off&dust=off&jumpDust=off` |

Use comma-separated actions such as `trail=jump,roll`. Repeat with `glow=0` to isolate the cost of glow. These overrides apply to the current page. For persistent tuning, edit `effects` in [platformer.settings.js](nopeustesti/platformer.settings.js) and reload. Use `startBpm` and `maxBpm` to set the tempo range. Each `rate` pair sets the starting and maximum emissions per second. The trail has its own `startBpm`. Adjust `count` and `spread` for the jump burst. Lifetime, horizontal speed and upward lift are sampled between the configured minimum and maximum. Higher gravity brings dust back down sooner. Each effect reuses up to 32 particles.

## iOS touch hitch and renderer design

On an iPhone 13 mini and an iPad, tapping during a Classic run visibly interrupted the ground scroll. Tapping the game display between cues could produce the same skip as hitting a lit button. The user observed the symptom in Chrome and Safari. On the iPhone, a separate side-by-side demo reproduced the distinction that matters for this renderer: a canvas strip redrawn by `requestAnimationFrame` jumped on touch while a strip moving at the same speed via a CSS transform stayed smooth. This matches an open WebKit report. The specific cause inside the browser is still unconfirmed. [WebKit bug 273336 and reproduction](https://bugs.webkit.org/show_bug.cgi?id=273336#c3)

### What the measurements established

- **iPhone 13 mini, Chrome.** All 20 sampled correct presses showed a long frame interval followed by a short one. The median sequence was 17 ms before the touch, 31.5 ms spanning it, and 6 ms afterward. In a separate capture, ground speed held at roughly 420 CSS pixels per second throughout a 16 → 37 → 6 ms sequence. The visible jump came from drawing 15.5 pixels of travel in one step.
- **iPad, Chrome.** The trace included 20 correct hits and 20 display taps. Neither group recorded a viewport event or game-layout pass during the sampled windows. The median duration of the two intervals around a tap was 33.5 ms in both groups. Recorded world-render callbacks took about 0–1 ms. These measurements cover JavaScript and canvas command submission; actual presentation time requires a browser or device trace.
- **Game logic.** Paired Classic replays with identical frame times produced identical ground and obstacle coordinates with and without correct presses. Late hits can change the runner's position relative to the scenery. The gameplay camera nudge defaults to zero. A separate late-beat boundary correction was fixed, and the touch hitch also occurred in windows with no beat callback. Bypassing audio still reproduced it.

### How to develop around it

Keep the beat clock authoritative for scoring, obstacle crossings, runner actions, and world distance. For scenery that scrolls continuously between beats, prefer a reusable visual layer whose transform the browser can animate independently between JavaScript callbacks. Anchor its position and speed to the same beat timeline. Update the animation at tempo or geometry changes and let it run through taps. Writing a transform from JavaScript on every animation frame would still depend on the callback that arrives late.

Preserve the alignment between artwork and gameplay when splitting layers. Ground details at different depths can have different projected speeds; obstacles must still cross the runner at the intended beat and draw in the correct foreground/background order. Check startup acceleration, tempo changes, resizing, and the handoff on failure before adopting a layer in the default renderer. Artificial catch-up or counter-movement would change the displayed position without addressing the delayed frame.

### Current prototype and verification

The first experimental ground strip used simplified repeating marks and a Web Animations transform on a separate element. The runner and obstacles stayed on canvas, which made the marks and obstacles useful visual references during the same tap. [World renderer](nopeustesti/platformer.js) · [Ground strip styles](nopeustesti/style.css)

**Device results.** On iPhone the standalone CSS lane stayed smooth. In the first in-game prototype, the player saw the ground marks skip. That prototype rewrote the animation start time and playback rate every beat. With `?ground=compare`, the white constant-speed reference row stayed smooth inside the same scene. This establishes that an independently running transform can scroll smoothly in-game. It does not isolate the cost of each timing update.

The revised strip plans 32 beats of linear transform keyframes using the game's tempo schedule and anchors the animation to the scheduled beat time. It continues through touches and ordinary beat changes without seeking or changing playback rate. Geometry changes and the end of a planned span rebuild the animation. The white row is a timing reference only. In a follow-up Safari test the player reported that the revised accelerating marks also appeared smooth. The obstacles still use the canvas path.

Build v4 adds `?ground=objects` for the next device comparison. It scrolls the original bump, cloud, coin, and obstacle artwork and ground particles as independent browser animations. Each layer uses the same planned beat timings with the projection appropriate to its depth. The runner, collision and pickup logic, and optional beat-line guides still use the game render loop. The opening ramp, falls, Pi mode, and menus use the canvas scene. The experimental strip uses a continuous ground line and rebuilds the active sprite animations at the 32-beat boundary or on geometry changes.

The player initially reported an obstacle spike on iPad and a period of sustained slow motion on iPhone affecting both obstacles and text while the ground and the white reference row stayed smooth. Version 4 showed the white row only in comparison mode, where obstacles still used canvas. After opening v4 with `?ground=objects`, the player confirmed that the objects moved smoothly. This supports using the object layers for scrolling scenery. The v4 result concerns object motion. The sustained text slowdown and the v5 default build still need separate device verification.

Build v5 makes object layers the default for regular Classic play on the normal game page. Redundant resize signals with identical geometry no longer rebuild sprite animations, and moving LED messages now use browser-driven transforms. The performance overlay displays both the build number and the active renderer. Verify obstacle motion, text, and the 32-beat handoff on iPhone and iPad before attributing the sustained slowdown to the old render path.

Build v6 applies the same approach to menu camera moves. The panels, sky, ground, and runners share a browser animation timeline. The menu scenery is prepared at departure and the canvas resumes at arrival. Rotation rebuilds the scenery at the current animation time. Settings and Highscores measure their lists before the slide begins. Test `/nopeustesti/?v=6` on iPhone and iPad, including horizontal and vertical moves, and watch for skips at departure and arrival as well as during the slide.

### Build 52 and first-cue scrolling

Builds 50 and 51 defaulted to canvas scrolling. Their optional object renderer also applied a camera and braking correction through an inherited CSS property on animation frames. Build 52 restores browser-animated scenery from the first cue of regular play. Each plan projects travel and camera motion through the next cue with 100 ms of headroom. New beats, confirmed actions and geometry changes refresh the plan. The preview uses a copy of the runner state and cannot advance scoring or consume inputs.

Compare `/nopeustesti/?v=52&perf=1` (Object layers) with `/nopeustesti/?v=52&perf=1&ground=canvas` on the same device. Check the first cue, an empty display tap, a delayed correct press, rotation and the transition to a fall. The overlay measures callback timing. Watch the moving ground and obstacles separately because browser animations can continue during a delayed callback.

### Build 53 motion checks

Use the same mode, pace and theme for each iPhone run. Confirm the motion label in the overlay. Compare FPS during READY, the first beep before touching anything, and several correct presses.

- `?v=53&perf=1` uses normal adaptive travel with braking and catch-up.
- `?v=53&perf=1&motion=clock` follows the cue clock directly. Camera movement and animation refreshes on cues and hits stay enabled.
- `?v=53&perf=1&motion=steady` also disables the response camera and plans eight beats at once. Tempo changes and resizing can still require a fresh plan.

The latter two modes are visual diagnostics. Late actions can appear after the obstacle has passed. Cue scheduling and scoring stay active. The overlay's draw JS maximum includes animation setup that the 95th percentile can miss. It excludes subsequent browser compositing.
