const SETTINGS_MENU = {
  title: 'SETTINGS',
  topPadding: 'var(--led-padding-top)',
  titleGap: '7.5cqh',
  titleFontSize: '10cqh',
  visibleRows: 4,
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
      options: ['CLASSIC', '3 LIVES', '2 LIVES', 'SIMON SAYS', 'REACTION TIME']
    },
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
    { label: 'RESET UNLOCKS', type: 'confirm', holdMs: 900 }
  ]
};
