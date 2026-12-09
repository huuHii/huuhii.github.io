# Nopeustesti renderer guidance

Keep theme coloring and ambient dimming off viewport-sized compositing filters. Draw the background dither and display with their configured palette colors. Bake frame tints and dimming into the small reusable pixel stamps before tiling them across the shell and screen frames. For button faces, select the theme hue in the existing hue and saturation pipeline, with one hue rotation at most.

Build 38 fixed a user-reported fullscreen slowdown that was worse on colored themes. The colored themes had been applying an SVG color filter to the shell rim and both screen-frame canvases, so the browser had to process large filtered surfaces. Moving the coloring into reusable stamps removed those filters and gave a significant performance boost on the user's setup. The background dither was already rendered with direct palette colors and cached as a texture.

When changing theme rendering or dimming, check Classic and a colored theme such as Dexter at a fixed fullscreen size and during resize. Confirm that the shell and frame canvases have no CSS or SVG filters and that the background tile is reused during play.
