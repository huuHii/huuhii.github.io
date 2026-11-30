// Generate a nine-slice border once. CSS keeps the four corners square and tiles
// the four-pixel repeat along each straight edge as the viewport changes.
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
  element.style.borderImageSource = `url("${stamp.toDataURL()}")`;
  element.style.borderImageSlice = corner;
  return function fit(width, height) {
    const shortSide = Math.min(width, height);
    const scale = Math.min(1, shortSide / 270);
    const pixel = Math.min(Math.max(1, Math.round(config.pixelSize * scale)), shortSide / (corner * 2 + 4));
    element.style.borderWidth = `${corner * pixel}px`;
    return { inset: bands.length * pixel, innerRadius: Math.max(0, radius - bands.length) * pixel };
  };
}
const fitScreenFrame = createPixelFrame(document.querySelector('.screen-rim'), PIXEL_HANDHELD_CONFIG.screenFrame);
const fitOuterBorder = createPixelFrame(document.querySelector('.shell-rim'), PIXEL_HANDHELD_CONFIG.outerBorder);
