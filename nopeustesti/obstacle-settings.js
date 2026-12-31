const OBSTACLE_SETTINGS = {
  everyBeats: 1, // use 0 to hide obstacles without changing the button game
  previewBeats: 2, // plan cues ahead so obstacles can scroll in before their starting beatline
  types: {
    spike: { file: 'spike-simple.png', size: 0.11 }, // sizes are fractions of display height
    spikechain: {
      file: 'spikeball.png', size: 0.9,
      repeatTop: 40, // ten complete chain links in source pixels
      hangFromBottom: 0.31, // bottom of the sprite at rest, independent of its size
      swingDegrees: 11,
      swingSeconds: 1.5 // period at starting tempo and neutral pace; 0 keeps it still
    },
    cactus: { file: 'cactus.png', size: 0.30 }
  },
  cues: {
    blue: { type: 'spike', lane: 'center', allLanes: true }, // jump
    yellow: { type: 'spikechain', lane: 'center' }, // roll
    red: { type: 'cactus', lane: 'right' }, // left arrow dodges into the top lane
    green: { type: 'cactus', lane: 'left' } // right arrow dodges into the bottom lane
  }
};
