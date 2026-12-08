(() => {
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
  const shell = document.querySelector('.corner-bolts');

  let previousHeight;
  let previousScale;
  function draw(force = false) {
    const shellHeight = shell.clientHeight;
    // Keep individual dots at least one device pixel wide.
    const scale = Math.max(handheldArtworkScale(), 1 / (size * window.devicePixelRatio));
    if (!shellHeight || (!force && shellHeight === previousHeight && scale === previousScale)) return;
    previousHeight = shellHeight;
    previousScale = scale;
    const height = Math.round(shellHeight / scale);
    tile.height = height;
    context.fillStyle = GAME_THEME.background.topColor;
    context.fillRect(0, 0, tile.width, height);
    context.fillStyle = GAME_THEME.background.bottomColor;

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
    const style = document.documentElement.style;
    style.setProperty('--background-dither', `url("${tile.toDataURL()}")`);
    style.setProperty('--background-dither-size', `${tile.width * scale}px 100%`);
  }

  draw();
  document.addEventListener('game-theme-change', () => draw(true));
  new ResizeObserver(draw).observe(shell);
  window.addEventListener('resize', draw);
})();
