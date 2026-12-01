const GRAPHICS_CONFIG = {
  // Halos default off. Append ?glow=1 to compare the same run with them on.
  glowEnabled: new URLSearchParams(location.search).get('glow') === '1',
  // Upper limit for the scene canvas on desktop and mobile. Devices with a
  // lower pixel ratio use their native ratio. HUD text is drawn separately.
  // Use native device pixels by default. Set a numeric cap for a lighter canvas.
  canvasPixelRatioCap: Infinity
};
