const PLATFORMER_SETTINGS = {
  milestone: {
    approachMs: 4400,
    resultPassMs: 2800
  },
  // Use any combination of run, jump, roll. An empty list disables that effect.
  // Reference pixels at 212px display height. Lifetime in seconds, speed in
  // pixels/s, gravity in pixels/s². Rate is particles/s at onset and at the cap.
  effects: {
    startBpm: 60, maxBpm: 230,
    trail: { actions: ['run', 'jump', 'roll'], lengths: [7, 13, 21], thickness: 1,
      startBpm: 110, rate: [0, 42], lifetime: [.11, .16], speed: [145, 245], opacity: .85 },
    dust: { actions: ['run', 'roll'], pixelSize: 1.5, rate: [5, 64],
      lifetime: [.14, .28], speed: [115, 245], lift: [25, 95], gravity: 540, opacity: .9 },
    jumpDust: { count: [10, 18], pixelSize: 2.4, spread: 8,
      lifetime: [.19, .32], speed: [12, 72], lift: [26, 78], gravity: 440, opacity: .95 }
  },
  startAcceleration: { maxSeconds: 0.3, maxBeatFraction: 0.45 },
  obstacleFadeSeconds: 0.45, // linear fade starting at failure; 0 hides immediately
  fallCamera: {
    stopSeconds: 1.05,
    piMinStopDistance: 0.7 // screen widths for the step-based Pi world
  },
  timingTravel: {
    graceBeats: 0.22, // room for an on-beat press before the scene starts braking
    brakeBeats: 0.18, // ease through a crawl toward the unconfirmed action line
    speedSmoothingBeats: 0.20, // how quickly travel speed adjusts after a press
    maxRate: 1.25 // limit catch-up speed relative to the cue clock
  },
  timingCamera: {
    maxRight: 0.12, // fraction of display width at the runner's center lane
    maxLeft: 0.10,
    warningLeft: 0.15, // keep the runner visible even at the maximum backlog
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
