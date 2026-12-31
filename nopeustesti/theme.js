/* Faces follow deviceHue unless buttonColor selects the default four, a named color or a custom tint. */
const GAME_THEMES = [
  {
    id: 'classic', name: 'CLASSIC', price: 0,
    screenColor: '#640700', handheldBg: '#380007',
    background: { topColor: '#ec523e', bottomColor: '#b60f2b' },
    ledColor: '#ff8f7b', textGlowColor: '#ff5f5f', iconGlowColor: '#ff6a56',
    frameHue: '0deg', buttonFrameHue: -12
  },
  {
    id: 'ahlman', name: 'AHLMAN', price: 50,
    screenColor: '#290c48', handheldBg: '#210b39',
    background: { topColor: '#9655d9', bottomColor: '#482286' },
    ledColor: '#f0d1ff', textGlowColor: '#c87aff', iconGlowColor: '#db96ff',
    deviceHue: 268, buttonColor: 'default'
  },
  {
    id: 'mintchip', name: 'MINT', price: 50,
    screenColor: '#064438', handheldBg: '#0e463c',
    background: { topColor: '#84e6bb', bottomColor: '#289886' },
    ledColor: '#bdffea', textGlowColor: '#49ffba', iconGlowColor: '#77ffda',
    deviceHue: 162, buttonFrameBrightness: .9, buttonFrameSaturation: .85,
    deviceInk: '#14322c', buttonColor: 'default'
  },
  {
    id: 'peach', name: 'PEACH', price: 50,
    screenColor: '#54212b', handheldBg: '#70352e',
    background: { topColor: '#ffb68c', bottomColor: '#dd7060' },
    ledColor: '#ffd6ba', textGlowColor: '#ff886e', iconGlowColor: '#ffab8a',
    deviceHue: 20, buttonColor: 'default'
  },
  {
    id: '69', name: '67', price: 67,
    screenColor: '#441038', handheldBg: '#66320a',
    background: { topColor: '#ffea38', bottomColor: '#ff841c' },
    ledColor: '#ffb2eb', textGlowColor: '#ff39ab', iconGlowColor: '#ff62d6',
    deviceHue: 47, deviceInk: '#451031', buttonColor: { hue: 177, saturation: 1.65 }
  },
  {
    id: 'ocean', name: 'OCEAN', price: 100,
    screenColor: '#073344', handheldBg: '#06233a',
    background: { topColor: '#37a9ae', bottomColor: '#174d86' },
    ledColor: '#a0fff0', textGlowColor: '#34d9c8', iconGlowColor: '#44d9ff',
    frameHue: '205deg', buttonFrameHue: 225
  },
  {
    id: 'jungle', name: 'JUNGLE', price: 100,
    screenColor: '#092d18', handheldBg: '#113420',
    background: { topColor: '#4aa55c', bottomColor: '#176137' },
    ledColor: '#b1ff96', textGlowColor: '#6cee73', iconGlowColor: '#78fa66',
    deviceHue: 135, buttonColor: 'default'
  },
  {
    id: 'nebula', name: 'NEBULA', price: 100,
    screenColor: '#230e3b', handheldBg: '#27133d',
    background: { topColor: '#a064ce', bottomColor: '#523181' },
    ledColor: '#e8b3ff', textGlowColor: '#bb72ef', iconGlowColor: '#d291ff',
    deviceHue: 274
  },
  {
    id: 'joker', name: 'JONKLER', price: 100,
    screenColor: '#142f08', handheldBg: '#321248',
    background: { topColor: '#a45bcd', bottomColor: '#622582' },
    ledColor: '#c5ff87', textGlowColor: '#8ff34f', iconGlowColor: '#a1ff50',
    deviceHue: 287, buttonColor: { hue: -15, saturation: 1.25, brightness: .91 }
  },
  {
    id: 'byte', name: 'BYTE', price: 100,
    screenColor: '#092717', handheldBg: '#2e2e2e',
    background: { topColor: '#949494', bottomColor: '#555555' },
    ledColor: '#a1ffbd', textGlowColor: '#48dc7a', iconGlowColor: '#65ef93',
    deviceHue: null
  },
  {
    id: 'coral', name: 'CORAL', price: 100,
    screenColor: '#06383d', handheldBg: '#62282b',
    background: { topColor: '#ff9274', bottomColor: '#c84555' },
    ledColor: '#a7fff8', textGlowColor: '#2ff1e3', iconGlowColor: '#68f7ef',
    deviceHue: 12, buttonColor: { hue: 171, saturation: 1.25 }
  },
  {
    id: 'plum', name: 'PLUM', price: 100,
    screenColor: '#370f36', handheldBg: '#2b0d32',
    background: { topColor: '#933f80', bottomColor: '#471542' },
    ledColor: '#ffe3a5', textGlowColor: '#ffb247', iconGlowColor: '#ffd06a',
    deviceHue: 311, buttonColor: 'yellow'
  },
  {
    id: 'aurora', name: 'AURORA', price: 100,
    screenColor: '#032d34', handheldBg: '#10164e',
    background: { topColor: '#3654a4', bottomColor: '#1b1848' },
    ledColor: '#96ffdc', textGlowColor: '#1cfaba', iconGlowColor: '#50fdd2',
    deviceHue: 237, buttonColor: { hue: 155, saturation: 1.25 }
  },
  {
    id: 'sahara', name: 'SAHARA', price: 100,
    screenColor: '#07363c', handheldBg: '#62350f',
    background: { topColor: '#e5aa5b', bottomColor: '#a96028' },
    ledColor: '#a6faff', textGlowColor: '#29d5dc', iconGlowColor: '#77e8ed',
    deviceHue: 31, buttonColor: { hue: 182, saturation: 1.25 }
  },
  {
    id: 'midnight', name: 'MIRAGE', price: 100,
    screenColor: '#593300', handheldBg: '#080f21',
    background: { topColor: '#304677', bottomColor: '#10162f' },
    ledColor: '#ffed95', textGlowColor: '#ffbf14', iconGlowColor: '#ffce54',
    deviceHue: 226, buttonColor: 'yellow'
  },
  {
    id: 'lemon', name: 'BANANA', price: 200,
    screenColor: '#382204', handheldBg: '#683b09',
    background: { topColor: '#e8a837', bottomColor: '#af5e10' },
    ledColor: '#ffdf91', textGlowColor: '#ffb536', iconGlowColor: '#ffc552',
    deviceHue: 36, deviceInk: '#2c2006', buttonColor: 'default'
  },
  {
    id: 'bubblegum', name: 'BUBBLEGUM', price: 200,
    screenColor: '#3e1030', handheldBg: '#54203a',
    background: { topColor: '#f28aba', bottomColor: '#ac3f77' },
    ledColor: '#ffc1e6', textGlowColor: '#ff76b9', iconGlowColor: '#ff93ce',
    deviceHue: 330, buttonColor: { hue: 330, saturation: 1.32 }, deviceInk: '#2e1022'
  },
  {
    id: 'bumblebee', name: 'BUMBLEBEE', price: 200,
    screenColor: '#0a1e45', handheldBg: '#775009',
    background: { topColor: '#e8af29', bottomColor: '#a8690d' },
    ledColor: '#a9dbff', textGlowColor: '#569cff', iconGlowColor: '#6cb4ff',
    deviceHue: 41, buttonColor: { hue: 44, saturation: 1.38 }, deviceInk: '#2c2006'
  },
  {
    id: 'watermelon', name: 'WATERMELON', price: 200,
    screenColor: '#08351d', handheldBg: '#530d1c',
    background: { topColor: '#ff5261', bottomColor: '#ba1533' },
    ledColor: '#baffaa', textGlowColor: '#5cff83', iconGlowColor: '#76ff96',
    deviceHue: 351, buttonColor: 'green'
  },
  {
    id: 'sorbet', name: 'SORBET', price: 200,
    screenColor: '#331444', handheldBg: '#592263',
    background: { topColor: '#ff9672', bottomColor: '#b44fc3' },
    ledColor: '#ffc5ff', textGlowColor: '#f77cff', iconGlowColor: '#ff99ee',
    deviceHue: 298, buttonColor: 'default'
  },
  {
    // Keep the former Wasabi unlock and equipped selection.
    id: 'wasabi', name: 'BLAZE', price: 420,
    screenColor: '#062b16', handheldBg: '#07351c',
    background: { topColor: '#56c42d', bottomColor: '#087038' },
    ledColor: '#e1ff80', textGlowColor: '#91ff22', iconGlowColor: '#bcff36',
    deviceHue: 115, buttonColor: { hue: 21, saturation: 1.55 }
  },
  {
    id: 'glacier', name: 'GLACIER', price: 500,
    screenColor: '#073558', handheldBg: '#234767',
    background: { topColor: '#c1edff', bottomColor: '#619bc6' },
    ledColor: '#d6fbff', textGlowColor: '#76dfff', iconGlowColor: '#96efff',
    deviceHue: 201, buttonColor: 'blue'
  },
  {
    id: 'magma', name: 'MAGMA', price: 500,
    screenColor: '#510d00', handheldBg: '#762008',
    background: { topColor: '#ff9324', bottomColor: '#d93a07' },
    ledColor: '#ffc375', textGlowColor: '#ff5521', iconGlowColor: '#ff883e',
    deviceHue: 9, buttonColor: { hue: 19, saturation: 1.25 }
  },
  {
    id: 'toxic', name: 'TOXIC', price: 500,
    screenColor: '#182906', handheldBg: '#1e082f',
    background: { topColor: '#7b2dc4', bottomColor: '#3a0c62' },
    ledColor: '#daff82', textGlowColor: '#94ff05', iconGlowColor: '#b9ff35',
    deviceHue: 279, buttonColor: { hue: 80, saturation: 1.25 }
  },
  {
    id: 'arcade', name: 'MIAMI', price: 1000,
    screenColor: '#061d3d', handheldBg: '#490833',
    background: { topColor: '#ef398e', bottomColor: '#89115f' },
    ledColor: '#9afaff', textGlowColor: '#00e5ff', iconGlowColor: '#58faff',
    deviceHue: 326, buttonColor: 'blue'
  },
  {
    id: 'vault101', name: 'VAULT 101', price: 1000,
    screenColor: '#092719', handheldBg: '#122e50',
    background: { topColor: '#347bcc', bottomColor: '#16467f' },
    ledColor: '#a3ff88', textGlowColor: '#45ff52', iconGlowColor: '#69ff64',
    deviceHue: 213, deviceInk: '#ffda56', buttonColor: { hue: 43, saturation: 1.5 }
  },
  {
    id: 'leet', name: 'PC 86', price: 1000,
    screenColor: '#462315', handheldBg: '#867660',
    background: { topColor: '#fff3d4', bottomColor: '#c4ae8c' },
    ledColor: '#ffda82', textGlowColor: '#ff912b', iconGlowColor: '#ffad40',
    deviceHue: 37, deviceInk: '#402d26', buttonFrameSaturation: .35,
    buttonColor: { hue: 3, saturation: 1.45, brightness: .91 }
  },
  {
    id: 'super16', name: 'SUPER 16', price: 1000,
    screenColor: '#302653', handheldBg: '#92919d',
    background: { topColor: '#efeff4', bottomColor: '#b7b6c1' },
    ledColor: '#eee5ff', textGlowColor: '#ba9bff', iconGlowColor: '#cbb4ff',
    deviceHue: null, deviceInk: '#43356b', buttonFrameBrightness: .94,
    buttonColor: { hue: 253, saturation: 1.05, brightness: .83 },
    buttonOverrides: {
      red: { hue: 245, saturation: .42, brightness: 1.42 },
      yellow: { hue: 245, saturation: .42, brightness: 1.42 }
    }
  },
  {
    id: 'retro30', name: 'RETRO 30', price: 1337,
    screenColor: '#222641', handheldBg: '#777571',
    background: { topColor: '#e9e5e0', bottomColor: '#bcb6b1' },
    ledColor: '#fff3e5', textGlowColor: '#ffc6d9', iconGlowColor: '#ffcbdc',
    deviceHue: null, deviceInk: '#191b52', buttonFrameBrightness: .9,
    buttonColor: { hue: 326, saturation: 1.18, brightness: .88 }
  },
  {
    id: 'dexter', name: 'DEXTER', price: 1999,
    screenColor: '#410409', handheldBg: '#220709',
    background: {
      topColor: '#dc3943', bottomColor: '#790d19',
      flannel: { darkTopColor: '#342e32', darkBottomColor: '#100e10' }
    },
    ledColor: '#ff9399', textGlowColor: '#ff4b57', iconGlowColor: '#ff6269',
    deviceHue: 355, buttonColor: { hue: -15, saturation: 1.35, brightness: .76 },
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
function buttonPaint(theme, slot) {
  const colors = BUTTON_CONFIG.arrowPresets['arrows-v1'];
  const { deviceHue } = theme;
  const buttonColor = theme.buttonOverrides?.[slot] ?? theme.buttonColor;
  if (buttonColor === undefined && deviceHue !== undefined) return { hue: deviceHue, saturation: 1 };
  if (typeof buttonColor === 'object') return buttonColor;
  const color = !buttonColor || buttonColor === 'default' ? slot : buttonColor;
  if (!color) return {};
  return { hue: colors.buttonHue[color], saturation: colors.buttonSaturation[color] };
}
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
    const { deviceHue, deviceInk } = selected;
    const themedDevice = deviceHue !== undefined;
    themeRoot.style.setProperty('--device-ink', deviceInk ?? (themedDevice ? '#fff' : ''));
    themeRoot.style.setProperty('--keycap-font-color', themedDevice ? '#fff' : keycapTheme.fontColor);
    themeRoot.style.setProperty('--keycap-arrow-color', themedDevice ? '#ffffff80' : keycapTheme.arrow.color);
    applyKeycapColor('face', buttonPaint(selected).hue);
    applyKeycapColor('base', deviceHue);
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
