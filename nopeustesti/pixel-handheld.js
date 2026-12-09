function drawFrameStamp(side, radius, bands, outsideColor, hue, saturation, brightness) {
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
  // Color the small reusable stamp before filling the screen-sized canvas.
  if (hue !== undefined || brightness !== 1) {
    const image = brush.getImageData(0, 0, side, side);
    const { data } = image;
    const angle = (((hue ?? 0) % 360 + 360) % 360) / 30;
    const tones = [0, 8, 4].map(offset => {
      const k = (offset + angle) % 12;
      return .5 - .5 * saturation * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    });
    for (let i = 0; i < data.length; i += 4) {
      if (!data[i + 3]) continue;
      if (hue !== undefined) {
        const gray = (.2126 * data[i] + .7152 * data[i + 1] + .0722 * data[i + 2]) / 255;
        const offset = Math.max(0, gray * 2 - 1);
        const weight = 1 - Math.abs(gray * 2 - 1);
        for (let channel = 0; channel < 3; channel++) {
          data[i + channel] = 255 * brightness * (offset + weight * tones[channel]);
        }
      } else {
        for (let channel = 0; channel < 3; channel++) data[i + channel] *= brightness;
      }
    }
    brush.putImageData(image, 0, 0);
  }
  return stamp;
}

// Reuse the stamp while the artwork radius is the same and tile its edges.
function createPixelFrame(element, config, includeStripe = () => true, brightnessProperty = '--shell-brightness') {
  const bands = config.stripes.flatMap((stripe, index) =>
    Array(Math.max(0, Math.round(stripe.width))).fill(includeStripe(index) ? stripe : null));
  const baseRadius = Math.max(0, Math.round(config.radius));
  const baseSide = 2 * Math.max(1, baseRadius, bands.length) + 4;
  const ctx = element.getContext('2d');
  let stamp;
  let stampKey;
  let drawnGeometry;
  let lastFit;
  function pixelAt(shortSide, artworkScale) {
    const scale = Math.min(1, shortSide / 270);
    const preferred = Math.max(1, Math.round(config.pixelSize * scale));
    return Math.min(preferred * artworkScale, shortSide / baseSide);
  }
  function fit(width, height, artworkScale, minimumRadius = 0) {
    lastFit = [width, height, artworkScale, minimumRadius];
    const pixel = pixelAt(Math.min(width, height), artworkScale);
    const w = Math.round(width / pixel);
    const h = Math.round(height / pixel);
    const radius = Math.max(baseRadius, Math.min(Math.round(minimumRadius / pixel), Math.floor((Math.min(w, h) - 4) / 2)));
    const frame = { inset: bands.length * pixel, innerRadius: Math.max(0, radius - bands.length) * pixel };
    const theme = ThemeManager.current;
    const dim = parseFloat(document.documentElement.style.getPropertyValue(brightnessProperty) || '100') / 100;
    const appearance = `${radius}/${theme.id}/${dim}`;
    const geometry = `${w}/${h}/${appearance}`;
    if (geometry === drawnGeometry) return frame;
    drawnGeometry = geometry;
    const corner = Math.max(1, radius, bands.length);
    const side = 2 * corner + 4;
    if (appearance !== stampKey) {
      const hue = theme.deviceHue === undefined ? Number.parseFloat(theme.frameHue) || undefined : theme.deviceHue;
      const rimBrightness = config === PIXEL_HANDHELD_CONFIG.screenFrame ? theme.screenFrameBrightness ?? 1 : 1;
      const saturation = hue === null ? 0 : .85 * (theme.screenFrameSaturation ?? 1);
      stamp = drawFrameStamp(side, radius, bands, config.outsideColor, hue, saturation, dim * rimBrightness);
      stampKey = appearance;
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
    return frame;
  }
  fit.insetAt = (shortSide, artworkScale) => bands.length * pixelAt(shortSide, artworkScale);
  const refresh = () => { if (lastFit) fit(...lastFit); };
  document.addEventListener('game-theme-change', refresh);
  document.addEventListener('dim-lights-change', refresh);
  return fit;
}
const fitScreenFrame = createPixelFrame(document.querySelector('.screen-rim'), PIXEL_HANDHELD_CONFIG.screenFrame, index => index >= 2, '--screen-frame-brightness');
const fitScreenOuterBorders = createPixelFrame(document.querySelector('.screen-rim-outer'), PIXEL_HANDHELD_CONFIG.screenFrame, index => index < 2);
const fitOuterBorder = createPixelFrame(document.querySelector('.shell-rim'), PIXEL_HANDHELD_CONFIG.outerBorder);
