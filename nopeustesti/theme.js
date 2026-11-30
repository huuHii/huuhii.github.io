/* Handheld shell and LED display palette. */
const GAME_THEME = {
  handheldBg: '#83313c',
  background: { topColor: '#df6648', bottomColor: '#ad241f' },
  bolts: {
    faceBrightness: .85, // Metal face only. 1 is original, 0.8 darker, 1.2 brighter.
    recessDarkness: 0.15, // Fraction of black mixed into the local shell color (0–1).
    tintStrength: .6,   // Amount of shell hue on the metal face (0–1).
    hueOffset: 0          // Degrees to rotate the face tint away from the shell hue.
  },
  screenColor: '#70120b', // Glass base and gray sprite interiors.
  // Distances are CSS pixels at a 538px display width. Colors accept CSS alpha.
  glass: { shadowColor: '#1c091bd9', shadowRadius: 25, shadowOffset: 4,
    reflectionColor: '#ff9d9d25', reflectionAngle: 0 }, // 0 lights the top, 45 lights the upper left.
  ledColor: '#ff9778',
  ledGlowColor: '#ff6a56',
  ledGlowRadius: 2.5, // Halo distance from a lit edge, at a 538px display width.
  ledGlowBlur: 8, // Softness in the same units. Zero gives a sharp halo.
  ledGlowOpacity: .7
};
const themeRoot = document.documentElement;
themeRoot.style.setProperty('--game-top', GAME_THEME.background.topColor);
themeRoot.style.setProperty('--game-bottom', GAME_THEME.background.bottomColor);
themeRoot.style.setProperty('--handheld-bg', GAME_THEME.handheldBg);
document.querySelector('meta[name="theme-color"]').content = GAME_THEME.handheldBg;
themeRoot.style.setProperty('--bolt-darkness', `${GAME_THEME.bolts.recessDarkness * 100}%`);
themeRoot.style.setProperty('--bolt-tint-strength', GAME_THEME.bolts.tintStrength);
themeRoot.style.setProperty('--bolt-face-brightness', GAME_THEME.bolts.faceBrightness);
themeRoot.style.setProperty('--bolt-hue-offset', `${GAME_THEME.bolts.hueOffset}deg`);
themeRoot.style.setProperty('--screen-color', GAME_THEME.screenColor);
themeRoot.style.setProperty('--glass-shadow', GAME_THEME.glass.shadowColor);
themeRoot.style.setProperty('--glass-reflection', GAME_THEME.glass.reflectionColor);
themeRoot.style.setProperty('--reflection-angle', `${GAME_THEME.glass.reflectionAngle}deg`);
themeRoot.style.setProperty('--led-color', GAME_THEME.ledColor);
themeRoot.style.setProperty('--led-glow-color', GAME_THEME.ledGlowColor);
themeRoot.style.setProperty('--led-glow-opacity', `${GAME_THEME.ledGlowOpacity * 100}%`);
function ledGlowAtWidth(displayWidth) {
  const scale = displayWidth / 538;
  return { radius: GAME_THEME.ledGlowRadius * scale, blur: GAME_THEME.ledGlowBlur * scale };
}
function ledHaloOffsets(spread) {
  return spread > 0 ? [[spread, 0], [-spread, 0], [0, spread], [0, -spread]] : [[0, 0]];
}
// Overlapping samples together reach the configured halo opacity.
const ledSampleOpacity = 1 - (1 - GAME_THEME.ledGlowOpacity) ** (1 / ledHaloOffsets(GAME_THEME.ledGlowRadius).length);
themeRoot.style.setProperty('--led-sample-color',
  `color-mix(in srgb, var(--led-glow-color) ${ledSampleOpacity * 100}%, transparent)`);

const touchDisplay = matchMedia('(pointer: coarse)');
const appDisplay = matchMedia('(display-mode: standalone), (display-mode: fullscreen) and (pointer: coarse)');
function updateDisplayEffects() {
  const standalone = navigator.standalone === true || appDisplay.matches;
  themeRoot.toggleAttribute('data-standalone-display', standalone);
  themeRoot.toggleAttribute('data-transform-motion', standalone || touchDisplay.matches);
}
touchDisplay.addEventListener('change', updateDisplayEffects);
appDisplay.addEventListener('change', updateDisplayEffects);
updateDisplayEffects();
