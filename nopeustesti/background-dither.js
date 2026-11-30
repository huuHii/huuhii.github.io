(() => {
  const { topColor, bottomColor } = GAME_THEME.background;
  const { pixelSize, layers = 17 } = BACKGROUND_DITHER_CONFIG;
  const size = Math.max(1, Math.round(pixelSize));
  const bayer = [
    [0, 48, 12, 60, 3, 51, 15, 63],
    [32, 16, 44, 28, 35, 19, 47, 31],
    [8, 56, 4, 52, 11, 59, 7, 55],
    [40, 24, 36, 20, 43, 27, 39, 23],
    [2, 50, 14, 62, 1, 49, 13, 61],
    [34, 18, 46, 30, 33, 17, 45, 29],
    [10, 58, 6, 54, 9, 57, 5, 53],
    [42, 26, 38, 22, 41, 25, 37, 21]
  ];
  const cells = bayer.length ** 2;
  const tile = document.createElement('canvas');
  tile.width = cells * size;
  const context = tile.getContext('2d');
  if (!context) return;

  function draw() {
    const height = document.body.clientHeight;
    if (!height) return;
    tile.height = height;
    context.fillStyle = topColor;
    context.fillRect(0, 0, tile.width, height);
    context.fillStyle = bottomColor;

    const count = Math.min(height, cells - 1, Math.max(1, Math.round(layers)));
    for (let band = 0; band < count; band++) {
      const start = Math.round(band * height / count);
      const end = Math.round((band + 1) * height / count);
      const coverage = Math.round((band + 1) * cells / (count + 1));
      for (let y = start; y < end;) {
        const row = Math.floor(y / size);
        const next = Math.min(end, (row + 1) * size);
        for (let column = 0; column < cells; column++) {
          // Stagger adjacent Bayer tiles so even a one-row band contains both colors.
          const phase = Math.floor(column / bayer.length);
          if (bayer[(row + phase) % bayer.length][column % bayer.length] < coverage) {
            context.fillRect(column * size, y, size, next - y);
          }
        }
        y = next;
      }
    }
    document.documentElement.style.setProperty('--background-dither', `url("${tile.toDataURL()}")`);
  }

  draw();
  let previousHeight = document.body.clientHeight;
  new ResizeObserver(() => {
    if (document.body.clientHeight !== previousHeight) {
      draw();
      previousHeight = document.body.clientHeight;
    }
  }).observe(document.body);
})();
