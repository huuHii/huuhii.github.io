// Generate one stamp, then tile its edges directly onto each visible frame.
function createPixelFrame(element, config) {
  const bands = config.stripes.flatMap(stripe => Array(Math.max(0, Math.round(stripe.width))).fill(stripe));
  const radius = Math.max(0, Math.round(config.radius));
  const corner = Math.max(1, radius, bands.length);
  const stamp = document.createElement('canvas');
  const side = corner * 2 + 4;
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
      if (depth < 0 && config.outsideColor) {
        brush.fillStyle = config.outsideColor;
        brush.fillRect(x, y, 1, 1);
      }
      if (!stripe) continue;
      const lit = dx < dy ? x < side / 2 : y < side / 2;
      const dotted = stripe.dither && (x + y) % 2 === 0 && (lit ? x % 2 === 0 : true);
      brush.fillStyle = dotted ? stripe.dither : lit ? stripe.color : stripe.shade ?? stripe.color;
      brush.fillRect(x, y, 1, 1);
    }
  }
  const ctx = element.getContext('2d');
  function pixelAt(shortSide, artworkScale) {
    const scale = Math.min(1, shortSide / 270);
    const preferred = Math.max(1, Math.round(config.pixelSize * scale));
    return Math.min(preferred * artworkScale, shortSide / side);
  }
  function fit(width, height, artworkScale) {
    const pixel = pixelAt(Math.min(width, height), artworkScale);
    const w = Math.round(width / pixel);
    const h = Math.round(height / pixel);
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
