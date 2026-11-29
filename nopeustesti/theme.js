/* Handheld shell and LED display palette. */
const GAME_THEME = {
  background: { topColor: '#ff5550', bottomColor: '#aa262c' },
  bolts: {
    faceBrightness: .85, // Metal face only. 1 is original, 0.8 darker, 1.2 brighter.
    recessDarkness: 0.33, // Fraction of black mixed into the local shell color (0–1).
    tintStrength: .6,   // Amount of shell hue on the metal face (0–1).
    hueOffset: 0          // Degrees to rotate the face tint away from the shell hue.
  },
  screenTint: '#ff0000',
  screenTintStrength: 0.28,
  ledColor: '#ff7171',
  ledGlowColor: '#f32d2d',
  ledGlowBlur: 6, // One shadow, in pixels at the artwork's 538px display width.
  ledGlowOpacity: 0.8,
  screenBrightness: 1.08
};
const themeRoot = document.documentElement;
themeRoot.style.setProperty('--game-top', GAME_THEME.background.topColor);
themeRoot.style.setProperty('--game-bottom', GAME_THEME.background.bottomColor);
document.querySelector('meta[name="theme-color"]').content = GAME_THEME.background.topColor;
themeRoot.style.setProperty('--bolt-darkness', `${GAME_THEME.bolts.recessDarkness * 100}%`);
themeRoot.style.setProperty('--bolt-tint-strength', GAME_THEME.bolts.tintStrength);
themeRoot.style.setProperty('--bolt-face-brightness', GAME_THEME.bolts.faceBrightness);
themeRoot.style.setProperty('--bolt-hue-offset', `${GAME_THEME.bolts.hueOffset}deg`);
themeRoot.style.setProperty('--screen-tint', GAME_THEME.screenTint);
themeRoot.style.setProperty('--screen-tint-strength', GAME_THEME.screenTintStrength);
themeRoot.style.setProperty('--screen-brightness', GAME_THEME.screenBrightness);
themeRoot.style.setProperty('--led-color', GAME_THEME.ledColor);
themeRoot.style.setProperty('--led-glow-color', GAME_THEME.ledGlowColor);
themeRoot.style.setProperty('--led-glow-opacity', `${GAME_THEME.ledGlowOpacity * 100}%`);
function ledGlowBlurAtWidth(displayWidth) {
  return GAME_THEME.ledGlowBlur * displayWidth / 538;
}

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
