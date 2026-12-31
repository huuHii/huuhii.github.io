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
  function fit(width, height, artworkScale, outerRadius = 0) {
    lastFit = [width, height, artworkScale, outerRadius];
    const pixel = pixelAt(Math.min(width, height), artworkScale);
    const w = Math.round(width / pixel);
    const h = Math.round(height / pixel);
    const radius = outerRadius > 0
      ? Math.min(Math.round(outerRadius / pixel), Math.floor((Math.min(w, h) - 4) / 2))
      : baseRadius;
    const frame = { inset: bands.length * pixel, innerRadius: Math.max(0, radius - bands.length) * pixel };
    const theme = ThemeManager.current;
    const dim = parseFloat(document.documentElement.style.getPropertyValue(brightnessProperty) || '100') / 100;
    const outside = config === PIXEL_HANDHELD_CONFIG.outerBorder && height >= width ? '#000' : config.outsideColor;
    const appearance = `${radius}/${theme.id}/${dim}/${outside}`;
    const geometry = `${w}/${h}/${appearance}`;
    if (geometry === drawnGeometry) return frame;
    drawnGeometry = geometry;
    const corner = Math.max(1, radius, bands.length);
    const side = 2 * corner + 4;
    if (appearance !== stampKey) {
      const hue = theme.deviceHue === undefined ? Number.parseFloat(theme.frameHue) || undefined : theme.deviceHue;
      const rimBrightness = config === PIXEL_HANDHELD_CONFIG.screenFrame ? theme.screenFrameBrightness ?? 1 : 1;
      const saturation = hue === null ? 0 : .85 * (theme.screenFrameSaturation ?? 1);
      stamp = drawFrameStamp(side, radius, bands, outside, hue, saturation, dim * rimBrightness);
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

// Render one recessed hole on the artwork grid, then repeat it in two small canvases.
function drawVentHole(hole, background, dim) {
  const { width, height, bevel, innerShadow } = hole;
  const radius = Math.min(hole.radius, width / 2, height / 2);
  const stamp = document.createElement('canvas');
  stamp.width = width;
  stamp.height = height;
  const ctx = stamp.getContext('2d');
  const channels = color => color.match(/[0-9a-f]{2}/gi).map(value => parseInt(value, 16));
  const top = channels(background.topColor);
  const bottom = channels(background.bottomColor);
  const base = top.map((value, i) => (value + bottom[i]) / 2);
  const radians = bevel.angle * Math.PI / 180;
  const dx = Math.cos(radians), dy = Math.sin(radians);
  const clamp = value => Math.max(0, Math.min(1, value));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const qx = Math.abs(x + .5 - width / 2) - (width / 2 - radius);
      const qy = Math.abs(y + .5 - height / 2) - (height / 2 - radius);
      const depth = radius - Math.hypot(Math.max(0, qx), Math.max(0, qy)) - Math.min(0, Math.max(qx, qy));
      if (depth <= 0) continue;
      let color;
      if (depth <= bevel.width) {
        const gradient = dx * (2 * (x + .5) / width - 1) + dy * (2 * (y + .5) / height - 1);
        const shade = Math.max(0, -gradient) * bevel.shadow;
        const shine = Math.max(0, gradient) * bevel.highlight;
        color = base.map(value => value * (1 - clamp(shade)) + (255 - value) * clamp(shine));
      } else {
        const shadowDepth = Math.min(depth - bevel.width, y + .5 - bevel.width);
        const shadow = innerShadow.depth > 0 ? clamp(1 - shadowDepth / innerShadow.depth) * innerShadow.strength : 0;
        color = base.map(value => value * (1 - hole.darkness) * (1 - shadow));
      }
      ctx.fillStyle = `rgb(${color.map(value => Math.round(value * dim)).join(',')})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return stamp;
}

const fitShellVents = (() => {
  const config = PIXEL_HANDHELD_CONFIG.vents;
  const vents = [...document.querySelectorAll('.shell-vent')];
  const { hole, formation, placement } = config;
  const rows = formation.holesPerRow;
  const offsets = rows.map((_, row) => row * formation.rowShift);
  const minX = Math.min(0, ...offsets);
  const width = Math.max(0, ...rows.map((count, row) => offsets[row] + count * (hole.width + formation.gapX) - formation.gapX)) - minX;
  const height = Math.max(0, rows.length * (hole.height + formation.gapY) - formation.gapY);
  let appearance;

  function draw() {
    const theme = ThemeManager.current;
    const dim = parseFloat(document.documentElement.style.getPropertyValue('--shell-brightness') || '100') / 100;
    const key = `${theme.id}/${dim}`;
    if (appearance === key || width <= 0 || height <= 0) return;
    appearance = key;
    const stamp = drawVentHole(hole, theme.background, dim);
    vents.forEach((vent, side) => {
      vent.width = width;
      vent.height = height;
      const ctx = vent.getContext('2d');
      rows.forEach((count, row) => {
        for (let i = 0; i < count; i++) {
          const x = offsets[row] - minX + i * (hole.width + formation.gapX);
          ctx.drawImage(stamp, side ? width - x - hole.width : x, row * (hole.height + formation.gapY));
        }
      });
    });
  }

  document.addEventListener('game-theme-change', draw);
  document.addEventListener('dim-lights-change', draw);
  return (stage, shell, rim, layout, cutouts = []) => {
    const { display, controls, boltInset, boltSize } = layout;
    const preferred = config.pixelSize * Math.min(shell.width, shell.height) / config.referenceShortSide;
    const clearance = placement.clearance * preferred;
    const inset = placement.screenGap * preferred;
    const left = Math.max(0, shell.left - stage.left + rim.inset) + clearance;
    const right = Math.min(stage.width, shell.right - stage.left - rim.inset) - clearance;
    const gap = Math.min(display.left - inset - left, right - display.left - display.width - inset);
    const pixel = Math.min(preferred, gap / width);
    const w = width * pixel, h = height * pixel;
    const y = display.top + display.height * placement.y - h / 2;
    // Both vents use the smaller screen gap allowed by either side.
    let screenGap = inset;
    const screenLeft = stage.left + display.left;
    const screenRight = screenLeft + display.width;
    for (const [l, t, r, b] of cutouts) {
      if (y + h + stage.top <= t - clearance || y + stage.top >= b + clearance) continue;
      if (l < screenLeft && r > screenLeft - inset - w - clearance)
        screenGap = Math.min(screenGap, screenLeft - r - clearance - w);
      if (r > screenRight && l < screenRight + inset + w + clearance)
        screenGap = Math.min(screenGap, l - screenRight - clearance - w);
    }
    const positions = [display.left - screenGap - w, display.left + display.width + screenGap];
    const fits = screenGap >= clearance && rows.some(count => count > 0) && pixel >= preferred * placement.minScale &&
      y >= Math.max(0, shell.top - stage.top + boltInset + boltSize) &&
      y + h <= Math.min(stage.height, shell.bottom - stage.top - boltInset - boltSize) &&
      positions.every(x => y + h <= controls.top || y >= controls.top + controls.height ||
        x + w <= controls.left || x >= controls.left + controls.width);
    if (fits) draw();
    vents.forEach((vent, side) => {
      vent.hidden = !fits;
      if (fits) Object.assign(vent.style, { left: `${positions[side]}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
    });
  };
})();
