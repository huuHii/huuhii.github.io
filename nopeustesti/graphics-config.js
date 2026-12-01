function displayPreference(id, fallback) {
  try {
    const saved = localStorage.getItem('nopeustesti.settings.' + id);
    if (saved === 'true' || saved === 'false') return saved === 'true';
  } catch {}
  return fallback;
}
const glowOverride = new URLSearchParams(location.search).get('glow');
const GRAPHICS_CONFIG = {
  // Halos default off. Append ?glow=1 to compare the same run with them on.
  glowEnabled: ['0', '1'].includes(glowOverride) ? glowOverride === '1' : displayPreference('glow', false),
  // Upper limit for the scene canvas on desktop and mobile. Devices with a
  // lower pixel ratio use their native ratio. HUD text is drawn separately.
  // Use native device pixels by default. Set a numeric cap for a lighter canvas.
  canvasPixelRatioCap: Infinity
};
