const LOBBY_RIGHT_ARROW = { icon: 'led-arrow led-arrow-pixel', label: 'right arrow' };

const LOBBY_UI = {
  // Each hold starts when the text reaches the center.
  // Enter a positive speed in percent of LED screen width per second, or null for the default.
  welcome: { text: 'WELCOME', holdSeconds: 2, speed: null },
  modeTitle: { text: 'CLASSIC', holdSeconds: 1, speed: 85 },
  // Prompt text can be a string or an array of text and icons.
  pressToStart: { text: ['PRESS ', LOBBY_RIGHT_ARROW, ' TO PLAY'], holdSeconds: 3, speed: 28 },
  holdToPractice: { text: ['HOLD ', LOBBY_RIGHT_ARROW, ' TO PRACTICE'], holdSeconds: 3, speed: 28 },
  // WELCOME shares the mode title typography.
  modeTitleStyle: {
    font: 'Ari W9500 Condensed Display',
    fontSize: 22.5, // percent of the LED glass height
    letterSpacing: '0.08em',
    verticalOffset: 5 // percent of the LED glass height; positive moves down
  },
  pressPlayFont: {
    font: 'Ari W9500 Condensed Display',
    fontSize: 15,
    letterSpacing: '0.08em',
    verticalOffset: 5
  },
  // Default UI insets for all views, in percent of the LED glass height.
  paddingX: 8.75, // applies to both left and right
  paddingTop: 7.5,
  paddingBottom: 6,
  version: 'v' + new URL(document.getElementById('game-build').src).searchParams.get('v'),
  practiceHoldLabel: 'PRACTICE',
  // Items appear in array order. Set align to start, center, or end within each slot.
  top: {
    offset: '0cqh', // additional offset from the top padding
    gap: '0cqh',
    fontSize: '6.225cqh',
    columns: 'max-content',
    justify: 'center',
    items: [
      { id: 'coins', label: '', align: 'start' },
      { id: 'highscore', label: '', align: 'center' },
      { id: 'profile', label: 'PLAYER 1', align: 'end' },
    ]
  },
  bottom: {
    offset: '0cqh', // additional offset from the bottom padding
    gap: '2.5cqh',
    fontSize: '6.225cqh',
    columns: 'minmax(0, 1fr)',
    justify: 'stretch',
    items: [
      { id: 'runner', label: 'CUSTOMIZE', align: 'start' },
      { id: 'settings', label: 'SETTINGS', align: 'center' },
      { id: 'scores', label: 'HIGHSCORES', align: 'center' },
      { id: 'play', label: 'PLAY', align: 'end' }
    ]
  }
};
