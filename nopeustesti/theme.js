/* Handheld shell and LED display palette. */
const GAME_THEME = {
  handheldBg: '#380007',
  keycaps: {
    // Colorize hue in degrees (null keeps original colors), saturation 0–1, brightness multiplier.
    face: { hue: 2, saturation: .6, brightness: .7 },
    base: { hue: 0, saturation: .5, brightness: 1 },
    highlightColor: '#ffffff38',
    fontColor: '#f3d1d1',
    fontShadow: '0 .055em .02em #0000002f', // Horizontal offset, vertical offset, blur, color.
    // Size and distance below the number's line box are percentages of key width.
    arrow: { size: 17, distance: 13, color: '#ffdbc763' }
  },
  background: { topColor: '#ec523e', bottomColor: '#b60f2b' },
  bolts: {
    faceBrightness: .85, // Metal face only. 1 is original, 0.8 darker, 1.2 brighter.
    recessDarkness: 0.15, // Fraction of black mixed into the local shell color (0–1).
    tintStrength: .6,   // Amount of shell hue on the metal face (0–1).
    hueOffset: 0          // Degrees to rotate the face tint away from the shell hue.
  },
  screenColor: '#640700', // Glass base and gray sprite interiors.
  // Distances are CSS pixels at a 212px glass height. Colors accept CSS alpha.
  glass: { shadowColor: '#1c0909c5', shadowRadius: 20, shadowOffset: 5,
    reflectionColor: '#ffadad33', reflectionAngle: 0 }, // 0 lights the top, 45 lights the upper left.
  ledColor: '#ff8f7b',
  // Radius and blur are pixels at a 212px glass height. Opacity ranges from 0 to 1.
  textGlow: { color: '#ff5f5f', radius: 1, blur: 10, opacity: .7 },
  iconGlow: { color: '#ff6a56', radius: .5, blur: 5, opacity: .7 }
};
const themeRoot = document.documentElement;
const keycapTheme = GAME_THEME.keycaps;
function applyKeycapColor(layer) {
  const { hue, saturation, brightness } = keycapTheme[layer];
  const property = `--keycap-${layer}-filter`;
  if (hue == null) {
    themeRoot.style.setProperty(property, `saturate(${saturation}) brightness(${brightness})`);
    return;
  }
  const transfer = document.getElementById(`keycap-${layer}-tones`);
  // Map grayscale through black, the selected HSL midtone, and white.
  const angle = ((hue % 360) + 360) % 360;
  for (const [index, offset] of [0, 8, 4].entries()) {
    const k = (offset + angle / 30) % 12;
    const midtone = .5 - .5 * Math.min(1, Math.max(0, saturation)) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    transfer.children[index].setAttribute('tableValues', `0 ${midtone} 1`);
  }
  themeRoot.style.setProperty(property, `grayscale(1) brightness(${brightness}) url(#keycap-${layer}-colorize)`);
}
document.addEventListener('DOMContentLoaded', () => ['face', 'base'].forEach(applyKeycapColor));
for (const [name, value] of Object.entries({
  'highlight-color': keycapTheme.highlightColor, 'font-color': keycapTheme.fontColor,
  'font-shadow': keycapTheme.fontShadow, 'arrow-color': keycapTheme.arrow.color,
  'arrow-size': keycapTheme.arrow.size + 'cqw', 'arrow-distance': keycapTheme.arrow.distance + 'cqw'
})) themeRoot.style.setProperty('--keycap-' + name, value);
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
themeRoot.style.setProperty('--icon-glow-color', GAME_THEME.iconGlow.color);
themeRoot.style.setProperty('--icon-glow-opacity', `${GAME_THEME.iconGlow.opacity * 100}%`);
const LED_REFERENCE_HEIGHT = 212;
function ledGlowAtHeight(glow, displayHeight) {
  const scale = displayHeight / LED_REFERENCE_HEIGHT;
  return { radius: glow.radius * scale, blur: glow.blur * scale };
}
function ledHaloOffsets(spread) {
  return spread > 0 ? [[spread, 0], [-spread, 0], [0, spread], [0, -spread]] : [[0, 0]];
}
// Overlapping samples together reach the configured halo opacity.
function ledSampleOpacity(glow) {
  return 1 - (1 - glow.opacity) ** (1 / ledHaloOffsets(glow.radius).length);
}
themeRoot.style.setProperty('--text-glow-color',
  `color-mix(in srgb, ${GAME_THEME.textGlow.color} ${GAME_THEME.textGlow.opacity * 100}%, transparent)`);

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
