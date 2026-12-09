/* Themes define palettes and optional shell and button styles. */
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
  },
  {
    id: 'jungle', name: 'JUNGLE', price: 0,
    screenColor: '#092d18', handheldBg: '#113420',
    background: { topColor: '#4aa55c', bottomColor: '#176137' },
    ledColor: '#b1ff96', textGlowColor: '#6cee73', iconGlowColor: '#78fa66',
    deviceHue: 135
  },
  {
    id: 'lemon', name: 'LEMON', price: 0,
    screenColor: '#352b05', handheldBg: '#6d5309',
    background: { topColor: '#f9e365', bottomColor: '#bd8d18' },
    ledColor: '#fff594', textGlowColor: '#f9db52', iconGlowColor: '#ffe262',
    deviceHue: 52, deviceInk: '#2c2006'
  },
  {
    id: 'nebula', name: 'NEBULA', price: 0,
    screenColor: '#230e3b', handheldBg: '#27133d',
    background: { topColor: '#a064ce', bottomColor: '#523181' },
    ledColor: '#e8b3ff', textGlowColor: '#bb72ef', iconGlowColor: '#d291ff',
    deviceHue: 274
  },
  {
    id: 'bubblegum', name: 'BUBBLEGUM', price: 0,
    screenColor: '#3e1030', handheldBg: '#54203a',
    background: { topColor: '#f28aba', bottomColor: '#ac3f77' },
    ledColor: '#ffc1e6', textGlowColor: '#ff76b9', iconGlowColor: '#ff93ce',
    deviceHue: 330, deviceInk: '#2e1022'
  },
  {
    id: 'bumblebee', name: 'BUMBLEBEE', price: 0,
    screenColor: '#0a1e45', handheldBg: '#775009',
    background: { topColor: '#ffcf3a', bottomColor: '#c48712' },
    ledColor: '#a9dbff', textGlowColor: '#569cff', iconGlowColor: '#6cb4ff',
    deviceHue: 44, deviceInk: '#2c2006'
  },
  {
    id: 'watermelon', name: 'WATERMELON', price: 0,
    screenColor: '#440b15', handheldBg: '#153c2c',
    background: { topColor: '#63bc73', bottomColor: '#26744e' },
    ledColor: '#ff9a9e', textGlowColor: '#fa4b5c', iconGlowColor: '#ff6873',
    deviceHue: 148
  },
  {
    id: 'joker', name: 'JOKER', price: 0,
    screenColor: '#142f08', handheldBg: '#321248',
    background: { topColor: '#a45bcd', bottomColor: '#622582' },
    ledColor: '#c5ff87', textGlowColor: '#8ff34f', iconGlowColor: '#a1ff50',
    deviceHue: 287
  },
  {
    id: 'byte', name: 'BYTE', price: 0,
    screenColor: '#092717', handheldBg: '#2e2e2e',
    background: { topColor: '#949494', bottomColor: '#555555' },
    ledColor: '#a1ffbd', textGlowColor: '#48dc7a', iconGlowColor: '#65ef93',
    deviceHue: null
  },
  {
    id: 'dexter', name: 'DEXTER', price: 1999,
    screenColor: '#410409', handheldBg: '#220709',
    background: {
      topColor: '#dc3943', bottomColor: '#790d19',
      flannel: { darkTopColor: '#342e32', darkBottomColor: '#100e10' }
    },
    ledColor: '#ff9399', textGlowColor: '#ff4b57', iconGlowColor: '#ff6269',
    deviceHue: 355, alternateGrayButtons: true,
    screenFrameBrightness: .88, screenFrameSaturation: .76
  }
];
const initialThemeId = GameRecords.preference('theme');
const GAME_THEME = {
  // Default hardware styling and effect strengths.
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
function applyKeycapColor(layer, deviceHue) {
  const { hue, saturation, brightness } = keycapTheme[layer];
  const property = `--keycap-${layer}-filter`;
  if (deviceHue === null) {
    themeRoot.style.setProperty(property, `grayscale(1) brightness(${brightness})`);
    return;
  }
  if (deviceHue === undefined && hue == null) {
    themeRoot.style.setProperty(property, `saturate(${saturation}) brightness(${brightness})`);
    return;
  }
  const strength = deviceHue === undefined ? saturation : .85;
  themeRoot.style.setProperty(property,
    `grayscale(1) sepia(${strength}) hue-rotate(${(deviceHue ?? hue) - 45}deg) brightness(${brightness})`);
}
for (const [name, value] of Object.entries({
  'highlight-color': keycapTheme.highlightColor, 'font-shadow': keycapTheme.fontShadow,
  'arrow-size': keycapTheme.arrow.size + 'cqw', 'arrow-distance': keycapTheme.arrow.distance + 'cqw'
})) themeRoot.style.setProperty('--keycap-' + name, value);
themeRoot.style.setProperty('--handheld-bg', GAME_THEME.handheldBg);
themeRoot.style.setProperty('--bolt-darkness', `${GAME_THEME.bolts.recessDarkness * 100}%`);
themeRoot.style.setProperty('--bolt-tint-strength', GAME_THEME.bolts.tintStrength);
themeRoot.style.setProperty('--bolt-face-brightness', GAME_THEME.bolts.faceBrightness);
themeRoot.style.setProperty('--bolt-hue-offset', `${GAME_THEME.bolts.hueOffset}deg`);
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
  const owns = theme => !theme.price || GameRecords.ownsTheme(theme.id);
  const available = id => owns(get(id)) ? get(id) : themes[0];
  let selected = available(initialThemeId);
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
    themeRoot.toggleAttribute('data-alternate-gray-buttons', selected.alternateGrayButtons === true);
    const { deviceHue, deviceInk } = selected;
    const themedDevice = deviceHue !== undefined;
    themeRoot.style.setProperty('--legacy-button-color', deviceHue === null ? 'grayscale(1)'
      : themedDevice ? `grayscale(1) sepia(1) hue-rotate(${deviceHue - 45}deg)` : '');
    themeRoot.style.setProperty('--device-ink', deviceInk ?? (themedDevice ? '#fff' : ''));
    themeRoot.style.setProperty('--keycap-font-color', themedDevice ? '#fff' : keycapTheme.fontColor);
    themeRoot.style.setProperty('--keycap-arrow-color', themedDevice ? '#ffffff80' : keycapTheme.arrow.color);
    for (const layer of ['face', 'base']) applyKeycapColor(layer, deviceHue);
    themeRoot.style.setProperty('--glass-shadow', themedDevice
      ? `color-mix(in srgb, ${selected.screenColor} 45%, #000c)` : GAME_THEME.glass.shadowColor);
    themeRoot.style.setProperty('--glass-reflection', themedDevice
      ? `color-mix(in srgb, ${selected.ledColor} 20%, transparent)` : GAME_THEME.glass.reflectionColor);
    document.querySelector('meta[name="theme-color"]').content = selected.handheldBg;
    if (persist) GameRecords.setPreference('theme', selected.id);
    document.dispatchEvent(new CustomEvent('game-theme-change', { detail: { theme: selected } }));
  }
  apply(selected, false);
  return { get themes() { return themes.slice(); }, get current() { return selected; },
    owns,
    select(id) {
      const theme = get(id);
      apply(theme, owns(theme));
    },
    loadProfile() {
      const theme = available(GameRecords.preference('theme'));
      if (theme !== selected) apply(theme, false);
    } };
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
