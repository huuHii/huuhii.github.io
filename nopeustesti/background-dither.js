(() => {
  const { pixelSize, layers = 17, flannel: flannelConfig } = BACKGROUND_DITHER_CONFIG;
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
  const context = tile.getContext('2d');
  if (!context) return;
  const shell = document.querySelector('.corner-bolts');

  function drawDither(height, { topColor, bottomColor }) {
    tile.width = cells * size;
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
  }

  const weaveStep = Math.max(1, Math.round(flannelConfig.weavePixelSize));
  const weavePeriod = 4 * weaveStep;
  function drawFlannel(height, checkSize, { topColor, bottomColor, flannel }) {
    tile.width = 2 * checkSize;
    tile.height = height;

    // Two diagonal twill checks and two finely dithered checks form the dark-thread mask.
    const weave = document.createElement('canvas');
    weave.width = weave.height = weavePeriod;
    const threads = weave.getContext('2d');
    threads.fillStyle = 'rgb(0 0 0 / 44%)';
    threads.fillRect(0, 0, weavePeriod, weavePeriod);
    for (let row = 0; row < 4; row++) {
      for (let strand = 0; strand < 2; strand++) {
        threads.fillRect((row + strand) % 4 * weaveStep, row * weaveStep, weaveStep, weaveStep);
      }
    }
    const checks = document.createElement('canvas');
    checks.width = checks.height = tile.width;
    const mask = checks.getContext('2d');
    mask.fillStyle = mask.createPattern(weave, 'repeat');
    mask.fillRect(checkSize, 0, checkSize, checkSize);
    mask.fillRect(0, checkSize, checkSize, checkSize);

    const dots = document.createElement('canvas');
    dots.width = dots.height = 2 * weaveStep;
    const ink = dots.getContext('2d');
    function fillDitherCheck(offset, baseOpacity, dotOpacity) {
      ink.clearRect(0, 0, dots.width, dots.height);
      ink.fillStyle = `rgb(0 0 0 / ${baseOpacity})`;
      ink.fillRect(weaveStep, 0, weaveStep, weaveStep);
      ink.fillRect(0, weaveStep, weaveStep, weaveStep);
      ink.fillStyle = `rgb(0 0 0 / ${dotOpacity})`;
      ink.fillRect(0, 0, weaveStep, weaveStep);
      ink.fillRect(weaveStep, weaveStep, weaveStep, weaveStep);
      mask.fillStyle = mask.createPattern(dots, 'repeat');
      mask.fillRect(offset, offset, checkSize, checkSize);
    }
    fillDitherCheck(0, 0, .24);
    fillDitherCheck(checkSize, 1, .8);
    const pattern = context.createPattern(checks, 'repeat');
    // Put the middle of a red check at the center of the shell on both axes.
    pattern.setTransform(new DOMMatrix().translate(checkSize / 2, (height - checkSize) / 2));
    context.fillStyle = pattern;
    context.fillRect(0, 0, tile.width, height);

    function fillGradient(top, bottom, operation) {
      const gradient = context.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, top);
      gradient.addColorStop(1, bottom);
      context.globalCompositeOperation = operation;
      context.fillStyle = gradient;
      context.fillRect(0, 0, tile.width, height);
    }
    fillGradient(flannel.darkTopColor, flannel.darkBottomColor, 'source-in');
    fillGradient(topColor, bottomColor, 'destination-over');
  }

  const tiles = new Map();
  let previousKey;
  let resizeTimer;
  function draw() {
    const shellHeight = shell.clientHeight;
    if (!shellHeight) return;
    // Keep individual dots at least one device pixel wide.
    const scale = Math.max(handheldArtworkScale(), 1 / (size * window.devicePixelRatio));
    const height = Math.round(shellHeight / scale);
    const background = GAME_THEME.background;
    const checkSize = background.flannel ? weavePeriod * Math.max(1, Math.round(
      Math.min(shell.clientWidth, shellHeight) * flannelConfig.checkSizeVmin / 100 / scale / weavePeriod
    )) : 0;
    const key = `${ThemeManager.current.id}/${height}/${scale}/${checkSize}`;
    if (key === previousKey) return;
    previousKey = key;
    let texture = tiles.get(key);
    if (texture) {
      tiles.delete(key);
    } else {
      if (checkSize) drawFlannel(height, checkSize, background);
      else drawDither(height, background);
      texture = { image: `url("${tile.toDataURL()}")`, size: `${tile.width * scale}px 100%` };
    }
    tiles.set(key, texture);
    if (tiles.size > 4) tiles.delete(tiles.keys().next().value);
    const style = document.documentElement.style;
    style.setProperty('--background-dither', texture.image);
    style.setProperty('--background-dither-size', texture.size);
    style.setProperty('--background-dither-position', checkSize ? 'center top' : '');
  }

  draw();
  document.addEventListener('game-theme-change', draw);
  function scheduleDraw() {
    // The existing tile stretches with the shell while the window is being resized.
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(draw, 120);
  }
  new ResizeObserver(scheduleDraw).observe(shell);
  window.addEventListener('resize', scheduleDraw);
})();
