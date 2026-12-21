const BUTTON_CONFIG = {
  arrowPreset: 'arrows-v1',
  keycaps: {
    pressDistancePercent: 6, pressMs: 60, minPressMs: 90, releaseMs: 110
  },
  arrowPresets: {
    'arrows-v1': {
      // Slot order, left to right on each row.
      order: ['left', 'down', 'up', 'right'],
      gamepadOrders: {
        'UP/DOWN/O/X': ['up', 'down', 'left', 'right'],
        'DOWN/UP/O/X': ['down', 'up', 'left', 'right'],
        'O/DOWN/UP/X': ['left', 'down', 'up', 'right']
      },
      // Original arrow color ID -> runner action color (jump, roll, right, left).
      gamepadActions: { green: 'blue', red: 'yellow', yellow: 'green', blue: 'red' },
      frameHue: -12, // Hue in degrees, or null for the original gray frames.
      frameBrightness: .67, // Multiplier for all back and front frames.
      frameSaturation: 2.15, // Tint saturation for all frames. Use 0 for grayscale.
      // Hue rotations in degrees from the original red sprites.
      buttonHue: { red: -15, yellow: 40, blue: 220, green: 120 },
      // Saturation multipliers for both the unlit and lit sprites.
      buttonSaturation: { red: 1.2, yellow: 1.5, blue: .7, green: 1 },
      pressDistancePercent: 6, // Relative to the height of the button.
      pressMs: 60,
      minPressMs: 90,
      releaseMs: 110
    },
    'legacy-round-colored': {
      order: ['red', 'yellow', 'blue', 'green']
    }
  }
};
