// Use a finer artwork grid on compact viewports in either orientation.
function handheldArtworkScale() {
  const shortSide = Math.min(window.innerWidth, window.innerHeight);
  const progress = Math.max(0, Math.min(1, (shortSide - 400) / (720 - 400)));
  const compactScale = 0.35;
  return compactScale + (1 - compactScale) * progress;
}

// Geometry is in artwork pixels. pixelSize is the preferred CSS size of one pixel.
// Stripes run outside to inside. shade faces down/right; dither adds a second ink.
const PIXEL_HANDHELD_CONFIG = {
  screenFrame: {
    pixelSize: 1, radius: 50,
    stripes: [
      { width: 1, color: '#f07a72', shade: '#d45d54' },
      { width: 5, color: '#c0473e', shade: 'rgb(207, 79, 70)' },
      { width: 1, color: '#c58484', shade: '#c78383' },
      { width: 5, color: '#dba3a5', shade: '#be8686', dither: '#ad8282' },
      { width: 1, color: '#c5a0a0', shade: '#c98686' },
      { width: 10, color: '#8a5355', shade: '#ac5e5e', dither: '#6d4d4d' },
      { width: 1, color: '#5a2a26' }
    ]
  },
  vents: {
    pixelSize: 2,
    referenceShortSide: 850, // Viewport short side in CSS pixels at the configured pixelSize.
    hole: {
      width: 9, height: 9, radius: 3,
      darkness: .58, // Blend the shell palette towards black.
      bevel: { width: 1, angle: 90, highlight: .45, shadow: .55 },
      innerShadow: { depth: 2, strength: .55 }
    },
    formation: {
      holesPerRow: [8, 8, 8], // One entry per row, from top to bottom.
      gapX: 4, gapY: 5,
      rowShift: 13 // Shift towards the screen on each successive row.
    },
    placement: {
      screenGap: 30, // Distance from either screen edge in scaled artwork pixels.
      y: .60, // Relative to screen height, from its top.
      clearance: 12, // Minimum gap in scaled artwork pixels from the shell edge.
      minScale: .65 // Hide the pair when there is too little side space.
    }
  },
  outerBorder: {
    outsideColor: GAME_THEMES[0].handheldBg,
    pixelSize: 2, radius: 25,
    touchRadius: 44, // CSS pixels, based on the iPhone 13 mini.
    stripes: [
      { width: 2, color: GAME_THEMES[0].handheldBg, shade: '#552131' },
      { width: 3, color: '#f6865d', shade: '#a8393e', dither: '#cc5348' },
      { width: 1, color: '#ffc086', shade: '#eb7459' }
    ]
  }
};
