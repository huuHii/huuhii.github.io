# Game assets

Put browser-ready assets for Nopeustesti in this folder, such as images, audio, fonts, or data files.

Reference them from the game page with paths like `assets/example.png`.

The game serves 128 kbps MP3 audio, WOFF fonts and smaller WebP versions of the
bolt and legacy buttons. The WAV, TTF and PNG sources are kept for future edits.

## UI icon preloading

Small icons used by the interface are preloaded in `../index.html` because
they are used as CSS masks and may otherwise flash on first use. When adding a
new UI icon mask, add a matching `<link rel="preload" as="image">` with the
appropriate image type to the page head. Do not preload every button state or theme image: those larger
assets should load when needed to keep the initial mobile download small.

## Runner coins and world sounds

`proto-assets/coin-spin.png` has six centered 20 × 20 frames in a horizontal strip.
To replace it, use a transparent strip with equal-width frames and set the file name
and frame count in `../coins-config.js`. The renderer applies the shared LED glow
to white pixels and preserves the gray fill.

<details>
<summary>Original artwork prompt (built-in ImageGen)</summary>

Generate an exportable pixel-art sprite sheet for an arcade runner. A single row of SIX separate views of one upright silver arcade coin spinning in place around its vertical axis: front face, three-quarter facing right, narrow three-quarter, thin edge vertically on, narrow opposite three-quarter, wider opposite three-quarter. All coins are centered on their own transparent space, equal height and same baseline, generous clear gaps. Crisp chunky low-resolution pixel grid, about 16 logical pixels tall. Use a continuous pure white one-pixel stepped outer outline, solid flat charcoal/medium gray face and darker gray rim, simple white diagonal glint on the face. No text, embossing, ground, shadows, glow, blur or colors; genuine transparent background. Landscape. Reference is for the changing width of the spinning coin.

</details>

Put new world sounds in `sfx/`, register their paths in `GAME_AUDIO.effects` in
`../audio.js`, and call `GameAudio.effect(name)` when the action happens. The
SFX VOLUME setting controls these sounds.
