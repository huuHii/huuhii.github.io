(() => {
  const { topColor, bottomColor } = GAME_THEME.background;
  const { pixelSize, transitionStart, transitionEnd, curve } = BACKGROUND_DITHER_CONFIG;
  const root = document.documentElement;

  // One horizontal repeat of a 4×4 Bayer matrix is enough for the whole page.
  const bayer = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5]
  ];
  const size = Math.max(1, Math.round(pixelSize));
  const tile = document.createElement('canvas');
  tile.width = bayer.length * size;
  const context = tile.getContext('2d');
  if (!context) return;

  let previousDimensions;
  function draw() {
    const height = document.body.clientHeight;
    const style = getComputedStyle(document.body);
    const top = parseFloat(style.getPropertyValue('--background-inset-top')) || 0;
    const bottom = parseFloat(style.getPropertyValue('--background-inset-bottom')) || 0;
    const dimensions = [height, top, bottom].join(',');
    if (!height || dimensions === previousDimensions) return;
    previousDimensions = dimensions;
    tile.height = height;
    context.fillStyle = topColor;
    context.fillRect(0, 0, tile.width, height);
    context.fillStyle = bottomColor;

    const rows = Math.ceil(height / size);
    for (let row = 0; row < rows; row++) {
      const position = (row * size - top) / Math.max(1, height - top - bottom - size);
      const progress = transitionEnd > transitionStart
        ? Math.min(1, Math.max(0, (position - transitionStart) / (transitionEnd - transitionStart)))
        : Number(position >= transitionStart);
      const coverage = Math.pow(progress, Math.max(0.01, curve)) * 16;
      const thresholds = bayer[row % bayer.length];
      for (let column = 0; column < thresholds.length; column++) {
        if (coverage > thresholds[column] + 0.5) {
          context.fillRect(column * size, row * size, size, size);
        }
      }
    }
    root.style.setProperty('--background-dither', `url("${tile.toDataURL()}")`);
  }

  draw();
  new ResizeObserver(draw).observe(document.body);
})();
