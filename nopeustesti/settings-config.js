const DIM_LIGHTS = {
  brightnessPercentByLevel: [15, 32, 49, 66, 83, 100], // Levels 0 through 5
  unlitButtonDarknessPercent: 70, // 0 keeps faces fully bright, 100 matches the shell
  screenFrameDarknessPercent: 90 // 0 keeps the frame fully bright, 100 matches the shell
};

const SETTINGS_MENU = {
  title: 'SETTINGS',
  topPadding: 'var(--led-padding-top)',
  titleGap: '7.5cqh',
  titleFontSize: '10cqh',
  itemGap: '3.75cqh',
  itemFontSize: '7.5cqh',
  descriptionDelayMs: 0, // pause before each description scroll
  descriptionScrollMs: 5500, // time for one pass across the description area
  indicatorBlinkMs: 1000, // full on/off cycle
  indicatorLitMs: 450, // steady light after input
  rows: [
    {
      label: 'GAME MODE',
      id: 'gameMode',
      type: 'choice',
      options: ['CLASSIC', 'PI CODE']
    },
    {
      label: 'HINTS',
      id: 'piHints',
      mode: 'PI CODE',
      type: 'toggle',
      defaultOn: true,
      description: 'Shows the next obstacle as a hint before you enter the digit.'
    },
    { label: 'LIVES', id: 'lives', type: 'choice', options: ['1', '2', '3'] },
    { label: 'BEEP VOLUME', channel: 'beepVolume', preview: true },
    { label: 'CLICK VOLUME', channel: 'clackVolume' },
    { label: 'SFX VOLUME', channel: 'sfxVolume', previewEffect: 'coin' },
    { label: 'DIM LIGHTS', id: 'dimLights', type: 'level', max: DIM_LIGHTS.brightnessPercentByLevel.length - 1 },
    {
      label: 'BPM INDICATOR',
      id: 'bpmIndicator',
      type: 'toggle',
      defaultOn: false,
      description: 'Shows a beats per minute indicator during gameplay.'
    },
    { label: 'CRT EFFECT', id: 'crt', type: 'toggle', defaultOn: false },
    { label: 'SCREEN CURVATURE', id: 'curvature', type: 'toggle', defaultOn: false },
    { label: 'GLOW', id: 'glow', type: 'toggle', defaultOn: false },
    { label: 'RENAME PROFILE', type: 'rename' },
    { label: 'DELETE PROFILE', type: 'confirm', id: 'deleteProfile', holdMs: 900, confirmed: 'PROFILE DELETED' },
    { label: 'RESET UNLOCKS', type: 'confirm', id: 'resetUnlocks', holdMs: 900, confirmed: 'UNLOCKS RESET' }
  ]
};
