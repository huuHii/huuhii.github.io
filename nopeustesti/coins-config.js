const COINS_CONFIG = {
  enabled: true,
  // One horizontal strip of equal, centered frames in assets/proto-assets/.
  // White pixels use the shared LED outline/glow. Gray pixels keep their shade.
  sprite: { file: 'coin-spin.png', frames: 6, fps: 10, size: 0.12 }, // size in display heights
  // Roll once per free cue. The highest matching score band sets the chance.
  scoreBands: [{ fromScore: 1, chance: 0.115 }, { fromScore: 100, chance: 0.075 }],
  randomPickup: { singleChance: 0.35, stringCount: [3, 5] },
  offbeatStartChance: 0.5, // strings may begin halfway between obstacle centers
  milestone: { every: 100, count: [10, 20], curveChance: 0.65 },
  // Minimum rest between separate trails. Within a trail, pickups are half a beat apart.
  gap: { minBeats: 0.48, minSeconds: 0.24 },
  replaceObstacleChance: { green: 0.35, red: 0.35, blue: 0.3, yellow: 0 },
  singleOffsets: { lane: 0.40, center: 0.50 }, // lane coins lead the cactus, center coins align with the obstacle
  curveEnterBeats: 0.34, // time to cross lanes on the second cue of a curved string
  pickupHeight: 0.45 // fraction of the runner's posed height above its feet
};
