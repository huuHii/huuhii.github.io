const DIM_LIGHTS = {
  brightnessPercentByLevel: [15, 32, 49, 66, 83, 100], // Levels 0 through 5
  unlitButtonDarknessPercent: 70, // 0 keeps faces fully bright, 100 matches the shell
  screenFrameDarknessPercent: 90 // 0 keeps the frame fully bright, 100 matches the shell
};

// Cycle each position in R/Y/G/B order, swapping the final pair first.
function buttonColourOrders(remaining = ['R', 'Y', 'G', 'B']) {
  if (remaining.length === 2) return [remaining.slice().reverse().join('/'), remaining.join('/')];
  return remaining.flatMap(first =>
    buttonColourOrders(remaining.filter(value => value !== first)).map(rest => first + '/' + rest));
}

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
      options: ['SPRINT', 'REACTION', 'MARATHON', 'ENDURANCE', 'PI CODE']
    },
    { label: 'DISTANCE', id: 'sprintDistance', mode: 'REACTION', type: 'choice', options: ['100', '400', '1000'] },
    { label: 'LIVES', id: 'marathonLives', mode: 'MARATHON', type: 'choice', options: ['1', '2', '3'], defaultValue: '2' },
    { label: 'LIVES', id: 'enduranceLives', mode: 'ENDURANCE', type: 'choice', options: ['1', '2', '3'], defaultValue: '2' },
    {
      label: 'HINTS',
      id: 'piHints',
      mode: 'PI CODE',
      type: 'toggle',
      defaultOn: true,
      description: 'Shows the next obstacle as a hint before you enter the digit.'
    },
    { label: 'LIVES', id: 'lives', mode: 'PI CODE', type: 'choice', options: ['1', '2', '3'] },
    { label: 'BEEP VOLUME', channel: 'beepVolume', preview: true },
    { label: 'CLICK VOLUME', channel: 'clackVolume' },
    { label: 'SFX VOLUME', channel: 'sfxVolume', previewEffect: 'coin' },
    {
      label: 'MOVEMENT SOUNDS', id: 'movementSounds', type: 'toggle', defaultOn: true,
      description: 'Plays sound effects when you jump or roll.'
    },
    { label: 'DIM LIGHTS', id: 'dimLights', type: 'level', defaultValue: 4, max: DIM_LIGHTS.brightnessPercentByLevel.length - 1 },
    {
      label: 'BPM INDICATOR',
      id: 'bpmIndicator',
      type: 'toggle',
      defaultOn: false,
      description: 'Shows a beats per minute indicator during gameplay.'
    },
    {
      label: 'BUTTON LAYOUT',
      id: 'buttonLayout',
      type: 'choice',
      options: ['ARROWS', 'UP/DOWN/O/X', 'DOWN/UP/O/X', 'O/DOWN/UP/X', 'ROUND'],
      defaultValue: 'UP/DOWN/O/X'
    },
    {
      label: 'BUTTON COLOURS',
      id: 'buttonColours',
      type: 'choice',
      options: buttonColourOrders(),
      defaultValue: 'G/Y/R/B'
    },
    { label: 'CRT EFFECT', id: 'crt', type: 'toggle', defaultOn: true },
    { label: 'SCREEN CURVATURE', id: 'curvature', type: 'toggle', defaultOn: false },
    { label: 'GLOW', id: 'glow', type: 'toggle', defaultOn: true },
    { label: 'RENAME PROFILE', type: 'rename' },
    { label: 'DELETE PROFILE', type: 'confirm', id: 'deleteProfile', holdMs: 900, confirmed: 'PROFILE DELETED' },
    { label: 'RESET PROGRESS', type: 'confirm', id: 'resetProgress', holdMs: 900, confirmed: 'PROGRESS RESET' }
  ]
};
