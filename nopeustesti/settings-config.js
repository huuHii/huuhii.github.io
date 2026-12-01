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
    {
      label: 'BPM INDICATOR',
      id: 'bpmIndicator',
      type: 'toggle',
      defaultOn: false,
      description: 'Shows a beats per minute indicator during gameplay.'
    },
    { label: 'CRT EFFECT', id: 'crt', type: 'toggle', defaultOn: CRT_SETTINGS.enabled },
    { label: 'SCREEN CURVATURE', id: 'curvature', type: 'toggle', defaultOn: CRT_SETTINGS.curvatureEnabled },
    { label: 'GLOW', id: 'glow', type: 'toggle', defaultOn: GRAPHICS_CONFIG.glowEnabled },
    { label: 'RESET UNLOCKS', type: 'confirm', holdMs: 900 }
  ]
};
