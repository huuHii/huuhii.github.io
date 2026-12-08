const PLATFORMER_SETTINGS = {
  startAcceleration: { maxSeconds: 0.3, maxBeatFraction: 0.45 },
  obstacleFadeSeconds: 0.45, // linear fade starting at failure; 0 hides immediately
  fallCamera: {
    stopSeconds: 1.05,
    piMinStopDistance: 0.7 // screen widths for the step-based Pi world
  },
  timingCamera: {
    maxRight: 0.12, // fraction of display width at the runner's center lane
    maxLeft: 0.25,
    warningLeft: 0.3, // offscreen offset at the maximum allowed backlog
    earlyPressBeats: 0.5, // response time for the full right shift
    optimalPressBeats: 1, // response time for the default position
    latePressBeats: 1.5, // response time for the full left shift
    maxSpeed: .1, // fraction of display width per second during ordinary movement and recovery
    smoothingSeconds: 2 // easing time constant as the camera approaches its target
  },
  groundLineOpacity: 0.72,
  groundLineWidth: 1, // also the size of one bump sprite pixel, in CSS px
  showBeatLines: false, // set to false to hide the beatlines
  beatLineOpacity: 0.52,
  beatLineWidth: 1, // CSS px, independent of pixel density
  bumps: {
    files: ['bump1.png', 'bump2.png', 'bump3.png'],
    gap: [0.55, 2.2], // clear distance between sprites, in display heights
    mirrorChance: 0.5
  }
};
