// Distances in CSS pixels. Directions describe pointer travel, values are menu actions.
const SCREEN_CONTROLS = {
  tapSlop: 10,
  swipeDistance: 28,
  axisRatio: 1.15,
  swipes: {
    characters: { left: 'down', right: 'up', up: 'down', down: 'up' },
    themes: { left: 'down', right: 'up', up: 'down', down: 'up' }
    // Other views follow the directional buttons.
  }
};
