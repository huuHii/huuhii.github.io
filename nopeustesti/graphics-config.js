function displayPreference(id, fallback) {
  const saved = GameRecords.preference('settings.' + id);
  if (saved === 'true' || saved === 'false') return saved === 'true';
  return fallback;
}
const graphicsQuery = new URLSearchParams(location.search);
const glowOverride = graphicsQuery.get('glow');
const GRAPHICS_CONFIG = {
  // Halos default off. Append ?glow=1 to compare the same run with them on.
  glowEnabled: ['0', '1'].includes(glowOverride) ? glowOverride === '1' : displayPreference('glow', false),
  // Compare GPU load at ?perf=1&resolution=half without scaling the HUD or shell.
  canvasPixelRatioCap: Infinity,
  sceneScale: graphicsQuery.get('perf') === '1' && graphicsQuery.get('resolution') === 'half' ? 0.5 : 1
};
