function drawFrameStamp(side, radius, bands, outsideColor) {
  const stamp = document.createElement('canvas');
  stamp.width = stamp.height = side;
  const brush = stamp.getContext('2d');
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const dx = Math.min(x, side - x - 1);
      const dy = Math.min(y, side - y - 1);
      let depth = Math.min(dx, dy);
      if (Math.max(dx, dy) < radius) {
        depth = Math.floor(radius - Math.hypot(radius - dx - .5, radius - dy - .5));
      }
      const stripe = bands[depth];
      if (depth < 0 && outsideColor) {
        brush.fillStyle = outsideColor;
        brush.fillRect(x, y, 1, 1);
      }
      if (!stripe) continue;
      const lit = dx < dy ? x < side / 2 : y < side / 2;
      const dotted = stripe.dither && (x + y) % 2 === 0 && (lit ? x % 2 === 0 : true);
      brush.fillStyle = dotted ? stripe.dither : lit ? stripe.color : stripe.shade ?? stripe.color;
      brush.fillRect(x, y, 1, 1);
    }
  }
  return stamp;
}

// Reuse the stamp while the artwork radius is the same and tile its edges.
function createPixelFrame(element, config) {
  const bands = config.stripes.flatMap(stripe => Array(Math.max(0, Math.round(stripe.width))).fill(stripe));
  const baseRadius = Math.max(0, Math.round(config.radius));
  const baseSide = 2 * Math.max(1, baseRadius, bands.length) + 4;
  const ctx = element.getContext('2d');
  let stamp;
  let stampRadius;
  function pixelAt(shortSide, artworkScale) {
    const scale = Math.min(1, shortSide / 270);
    const preferred = Math.max(1, Math.round(config.pixelSize * scale));
    return Math.min(preferred * artworkScale, shortSide / baseSide);
  }
  function fit(width, height, artworkScale, minimumRadius = 0) {
    const pixel = pixelAt(Math.min(width, height), artworkScale);
    const w = Math.round(width / pixel);
    const h = Math.round(height / pixel);
    const radius = Math.max(baseRadius, Math.min(Math.round(minimumRadius / pixel), Math.floor((Math.min(w, h) - 4) / 2)));
    const corner = Math.max(1, radius, bands.length);
    const side = 2 * corner + 4;
    if (radius !== stampRadius) {
      stamp = drawFrameStamp(side, radius, bands, config.outsideColor);
      stampRadius = radius;
    }
    element.width = w;
    element.height = h;
    for (const x of [0, w - corner]) {
      const sx = x === 0 ? 0 : side - corner;
      for (const y of [0, h - corner]) {
        const sy = y === 0 ? 0 : side - corner;
        ctx.drawImage(stamp, sx, sy, corner, corner, x, y, corner, corner);
      }
      for (let y = corner; y < h - corner; y += 4) {
        const n = Math.min(4, h - corner - y);
        ctx.drawImage(stamp, sx, corner, corner, n, x, y, corner, n);
      }
    }
    for (const y of [0, h - corner]) {
      const sy = y === 0 ? 0 : side - corner;
      for (let x = corner; x < w - corner; x += 4) {
        const n = Math.min(4, w - corner - x);
        ctx.drawImage(stamp, corner, sy, n, corner, x, y, n, corner);
      }
    }
    return { inset: bands.length * pixel, innerRadius: Math.max(0, radius - bands.length) * pixel };
  }
  fit.insetAt = (shortSide, artworkScale) => bands.length * pixelAt(shortSide, artworkScale);
  return fit;
}
const fitScreenFrame = createPixelFrame(document.querySelector('.screen-rim'), PIXEL_HANDHELD_CONFIG.screenFrame);
const fitOuterBorder = createPixelFrame(document.querySelector('.shell-rim'), PIXEL_HANDHELD_CONFIG.outerBorder);
