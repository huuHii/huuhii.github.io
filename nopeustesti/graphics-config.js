function displayPreference(id, fallback) {
  const saved = GameRecords.preference('settings.' + id);
  if (saved === 'true' || saved === 'false') return saved === 'true';
  return fallback;
}
const graphicsQuery = new URLSearchParams(location.search);
const glowOverride = graphicsQuery.get('glow');
// Isolate glow costs on-device without changing the saved preference.
const glowScope = graphicsQuery.get('perf') === '1' ? graphicsQuery.get('glowOnly') : null;
const GRAPHICS_CONFIG = {
  // Halos default off. Append ?glow=1 to compare the same run with them on.
  glowEnabled: ['0', '1'].includes(glowOverride) ? glowOverride === '1' : displayPreference('glow', false),
  glowFor(layer) {
    return this.glowEnabled && (!glowScope || glowScope === layer);
  },
  // Compare GPU load at ?perf=1&resolution=half without scaling the HUD or shell.
  canvasPixelRatioCap: Infinity,
  sceneScale: graphicsQuery.get('perf') === '1' && graphicsQuery.get('resolution') === 'half' ? 0.5 : 1
};
