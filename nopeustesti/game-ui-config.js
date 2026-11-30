const GAME_UI = {
  topBar: {
    topPadding: '0cqh', // additional space below the screen's top inset
    horizontalPadding: '0cqh',
    fontSize: '6.225cqh',
    gap: '2.5cqh',
    justifyContent: 'space-between',
    // Array order controls display order. Each item can override fontSize.
    items: [
      { id: 'coins', icon: 'hud-coin', iconLabel: 'Coins' },
      { id: 'lives', label: 'LIVES', value: 1 },
      { id: 'bpm', label: 'BPM', icon: 'led-metronome' },
      { id: 'time', label: 'TIME' },

    ]
  }
};
