/* Camera coordinates are in screen widths (x) and heights (y). */
const MENU_TRANSITIONS = {
  positions: {
    home: { x: 0, y: 0 },
    characters: { x: -1, y: .16 },
    themes: { x: -2, y: 0 },
    settings: { x: 0, y: 1 },
    highscores: { x: 0, y: -1 },
    statistics: { x: 0, y: -2 },
    practice: { x: 1, y: 0 }
  },
  horizontalMs: 620,
  // Sideways UI follows the camera for the entire pan. Changes in y use verticalMs.
  // Vertical rows exit at pan start and finish entering at pan end.
  screenSlide: {
    vertical: {
      exit: { duration: 130, easing: 'ease-in' },
      enter: { duration: 180, easing: 'ease-out' }
    }
  },
  verticalMs: 680,
  settleMs: 120, // discard presses for this long after the camera arrives
  skyParallax: 0.28,
  homeEntrance: {
    enabled: true,
    delayMs: 90,
    durationMs: 640,
    startX: -0.15, // fraction of screen width; negative starts off the left edge
    strideCycles: 5,
    bounce: 0.025 // fraction of screen height
  }
};
