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
  // Minimum spacing between edge items, as a percentage of the row width.
  edgeItemGap: 2,
  // Items appear in array order.
  top: {
    offset: '0cqh', // additional offset from the top padding
    fontSize: '6.225cqh',
    items: [
      { id: 'profile' },
      { id: 'coins' },
      { id: 'mode' },
      { id: 'highscore' }
    ]
  },
  bottom: {
    offset: '0cqh', // additional offset from the bottom padding
    items: [
      { id: 'runner', label: 'CUSTOMIZE' },
      { id: 'settings', label: 'SETTINGS' },
      { id: 'scores', label: 'HIGHSCORES' },
      { id: 'play', label: 'PLAY' }
    ]
  }
};
