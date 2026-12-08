/* Themes contain palette colors only. Hardware geometry and effects stay fixed below. */
const GAME_THEMES = [
  {
    id: 'classic', name: 'CLASSIC', price: 0,
    screenColor: '#640700', handheldBg: '#380007',
    background: { topColor: '#ec523e', bottomColor: '#b60f2b' },
    ledColor: '#ff8f7b', textGlowColor: '#ff5f5f', iconGlowColor: '#ff6a56',
    frameHue: '0deg', buttonFrameHue: -12
  },
  {
    id: 'ocean', name: 'OCEAN', price: 0,
    screenColor: '#073344', handheldBg: '#06233a',
    background: { topColor: '#37a9ae', bottomColor: '#174d86' },
    ledColor: '#a0fff0', textGlowColor: '#34d9c8', iconGlowColor: '#44d9ff',
    frameHue: '205deg', buttonFrameHue: 225
  }
];
const THEME_STORAGE_KEY = 'nopeustesti.theme';
const initialThemeId = (() => { try { return localStorage.getItem(THEME_STORAGE_KEY); } catch { return null; } })();
const GAME_THEME = {
  // Fixed handheld, keycap, glass, and glow styling is independent of selectable palettes.
  handheldBg: '#380007',
  keycaps: {
    face: { hue: 2, saturation: .6, brightness: .7 },
    base: { hue: 0, saturation: .5, brightness: 1 },
    highlightColor: '#ffffff38', fontColor: '#f3d1d1', fontShadow: '0 .055em .02em #0000002f',
    arrow: { size: 17, distance: 13, color: '#ffdbc763' }
  },
  bolts: { faceBrightness: .85, recessDarkness: .15, tintStrength: .6, hueOffset: 0 },
  glass: { shadowColor: '#1c0909c5', shadowRadius: 20, shadowOffset: 5,
    reflectionColor: '#ffadad33', reflectionAngle: 0 },
  ledColor: '#ff8f7b',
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
themeRoot.style.setProperty('--handheld-bg', GAME_THEME.handheldBg);
themeRoot.style.setProperty('--bolt-darkness', `${GAME_THEME.bolts.recessDarkness * 100}%`);
themeRoot.style.setProperty('--bolt-tint-strength', GAME_THEME.bolts.tintStrength);
themeRoot.style.setProperty('--bolt-face-brightness', GAME_THEME.bolts.faceBrightness);
themeRoot.style.setProperty('--bolt-hue-offset', `${GAME_THEME.bolts.hueOffset}deg`);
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
function ledSampleOpacity(glow) {
  return 1 - (1 - glow.opacity) ** (1 / ledHaloOffsets(glow.radius).length);
}
themeRoot.style.setProperty('--text-glow-color',
  `color-mix(in srgb, ${GAME_THEME.textGlow.color} ${GAME_THEME.textGlow.opacity * 100}%, transparent)`);

const ThemeManager = (() => {
  const themes = GAME_THEMES;
  const get = id => themes.find(theme => theme.id === id) ?? themes[0];
  let selected = get(initialThemeId);
  function apply(theme, persist = true) {
    selected = get(theme.id);
    GAME_THEME.screenColor = selected.screenColor;
    GAME_THEME.background = selected.background;
    GAME_THEME.handheldBg = selected.handheldBg;
    GAME_THEME.ledColor = selected.ledColor;
    GAME_THEME.textGlow.color = selected.textGlowColor;
    GAME_THEME.iconGlow.color = selected.iconGlowColor;
    themeRoot.style.setProperty('--handheld-bg', selected.handheldBg);
    themeRoot.style.setProperty('--screen-color', selected.screenColor);
    themeRoot.style.setProperty('--game-top', selected.background.topColor);
    themeRoot.style.setProperty('--game-bottom', selected.background.bottomColor);
    themeRoot.style.setProperty('--led-color', selected.ledColor);
    themeRoot.style.setProperty('--text-glow-color',
      `color-mix(in srgb, ${selected.textGlowColor} ${GAME_THEME.textGlow.opacity * 100}%, transparent)`);
    themeRoot.style.setProperty('--icon-glow-color', selected.iconGlowColor);
    themeRoot.style.setProperty('--theme-frame-hue', selected.frameHue);
    document.querySelector('meta[name="theme-color"]').content = selected.handheldBg;
    if (persist) { try { localStorage.setItem(THEME_STORAGE_KEY, selected.id); } catch {} }
    document.dispatchEvent(new CustomEvent('game-theme-change', { detail: { theme: selected } }));
  }
  apply(selected, false);
  return { get themes() { return themes.slice(); }, get current() { return selected; },
    select(id) { apply(get(id)); } };
})();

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
