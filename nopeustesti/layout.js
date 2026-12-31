/* Screen width/height and edge padding are percentages of the safe stage on that axis.
   screen.bottom is the preferred bottom edge, measured from the top in % of height.
   screenButtonGap uses % of height. buttons.gap uses % of the visible face width.
   buttons.size is % of the largest square that fits. Within the spare room,
   x goes from left (0) to right (100), and y from top (0) to bottom (100). */
const GAME_LAYOUT = {
  landscape: {
    screen: { width: 60, height: 54, bottom: 63 },
    buttons: { size: 100, gap: 15, x: 50, y: 100 },
    sidePadding: 3, topPadding: 7, bottomPadding: 9, screenButtonGap: 3
  },
  portrait: {
    screen: { width: 100, height: 50, bottom: 55 },
    // verticalSpread: 0 leaves only minGap between up/down, 1 fits a full middle row.
    // horizontalSpread sets the side-button spacing; compact rows also need room beside the center faces.
    buttons: { size: 100, gap: 0, squareGap: 15, rowGap: 10, x: 50, y: 0, horizontalSpread: .1, verticalSpread: 0.5 },
    sidePadding: 5, topPadding: 3, bottomPadding: 5, screenButtonGap: .9
  },
  keypad: {
    size: 100, gapX: 9, gapY: 6, x: 50, y: 100, aspect: 42 / 43,
    landscape: { padding: 1, centerGap: 2, screenAspect: 1.5 }, // Spacing in % of the shorter stage edge.
    screen: { minAspect: 1, maxAspect: 2.5 } // Visible glass width / height.
  },
  minGap: 4, // CSS pixels between controls, the housing and the corner bolts.
  minScreenAspect: 1, // Limit height on narrow screens so the HUD still fits.
  maxScreenAspect: 2.5, // Maximum width / height of the visible LED glass.
  hudReferenceAspect: 2.5, // Below this aspect, HUD sizes follow the glass width.
  arrowSprite: { width: 64, height: 59, gutter: 6 }, // Artwork pixels on each edge.
  bolts: { inset: 5, size: { landscape: 8, portrait: 9 } } // Percent of the shorter shell edge.
};

function fitHandheld(stageRect, shellRect, rim, mode, cfg, arrows, order, artworkScale, gamepad) {
  const { width, height } = stageRect;
  const short = Math.min(width, height);
  const keypad = order.length === 10 ? GAME_LAYOUT.keypad : null;
  const screenConfig = keypad ? keypad.screen : cfg.screen;
  const controls = keypad || cfg.buttons;
  const diamond = mode === 'portrait' && !gamepad;
  const square = mode === 'portrait' && gamepad && !keypad;
  const cols = keypad ? 3 : diamond || square ? 2 : 4;
  const rows = keypad ? 4 : diamond ? 3 : square ? 2 : 1;
  const clamp = (n, low, high) => Math.max(low, Math.min(n, high));
  const percent = (base, value) => base * (clamp(value, 0, 100) / 100);
  const minGap = Math.min(GAME_LAYOUT.minGap, short / 40);
  const minKey = Math.min(24, short / 12);
  const minGridWidth = cols * minKey + (cols - 1) * minGap;
  const minGridHeight = rows * minKey + (rows - 1) * minGap;
  const shellShort = Math.min(shellRect.width, shellRect.height);
  const innerCorner = rim.inset + rim.innerRadius * (1 - Math.SQRT1_2);
  const boltInset = Math.ceil(Math.max(innerCorner, percent(shellShort, GAME_LAYOUT.bolts.inset)));
  const boltSize = percent(shellShort, GAME_LAYOUT.bolts.size[mode]);

  // The shell follows the visual viewport, while the stage excludes unsafe areas.
  // Express both the rim and bolt keep-outs in stage coordinates.
  const sx = shellRect.left - stageRect.left;
  const sy = shellRect.top - stageRect.top;
  const side = Math.min(percent(width, cfg.sidePadding), (width - minGridWidth) / 2);
  const left = Math.max(side, sx + rim.inset);
  const right = Math.min(width - side, sx + shellRect.width - rim.inset);
  const rimTop = Math.max(0, sy + rim.inset);
  const requiredHeight = minKey + minGap + minGridHeight;
  const bottomPadding = keypad ? minGap : percent(height, cfg.bottomPadding);
  const bottom = clamp(height - bottomPadding, rimTop + requiredHeight,
    Math.min(height, sy + shellRect.height - rim.inset - (keypad ? minGap : 0)));
  const top = clamp(percent(height, cfg.topPadding), rimTop, bottom - requiredHeight);
  const clearance = boltInset + boltSize + minGap;

  function maxScreenWidth(h) {
    const border = 2 * fitScreenFrame.insetAt(h, artworkScale);
    return border + (h - border) * (screenConfig.maxAspect ?? GAME_LAYOUT.maxScreenAspect);
  }

  if (keypad && mode === 'landscape') {
    // Use one padded rectangle inside the bolts and center the complete row within it.
    const inset = clearance + percent(short, keypad.landscape.padding);
    const x0 = Math.max(0, sx + inset), x1 = Math.min(width, sx + shellRect.width - inset);
    const y0 = Math.max(0, sy + inset), y1 = Math.min(height, sy + shellRect.height - inset);
    const gap = Math.max(minGap, percent(short, keypad.landscape.centerGap));
    const rowWidth = x1 - x0 - gap;
    const rowHeight = y1 - y0;
    if (rowWidth <= 0 || rowHeight <= 0) return;
    let low = 0, high = rowHeight;
    for (let i = 0; i < 30; i++) {
      const size = (low + high) / 2;
      const grid = keypadGrid(size);
      if (grid.height <= rowHeight && grid.width + grid.height * keypad.landscape.screenAspect <= rowWidth) low = size;
      else high = size;
    }
    if (!low) return;
    const grid = keypadGrid(low);
    const w = Math.min(rowWidth - grid.width, maxScreenWidth(grid.height));
    const x = x0 + (rowWidth - w - grid.width) / 2;
    const y = y0 + (rowHeight - grid.height) / 2;
    return {
      display: { left: x, top: y, width: w, height: grid.height },
      controls: { left: x + w + gap, top: y, width: grid.width, height: grid.height },
      keys: grid.keys, size: low, keyHeight: grid.keyHeight, boltInset, boltSize, gutter: 0
    };
  }

  function keypadGrid(size) {
    const keyHeight = size * keypad.aspect;
    const pitchX = size + Math.max(minGap, percent(size, keypad.gapX));
    const pitchY = keyHeight + Math.max(minGap, percent(keyHeight, keypad.gapY));
    const keys = Object.fromEntries(order.map((digit, i) =>
      [digit, [(digit === '0' ? 1 : i % 3) * pitchX, Math.floor(i / 3) * pitchY]]));
    return { keys, keyHeight, width: size + 2 * pitchX, height: keyHeight + 3 * pitchY };
  }

  // A rectangle can pass between the left/right bolts or between the top/bottom bolts.
  function regions(from, to) {
    return [
      { left: Math.max(left, sx + clearance), right: Math.min(right, sx + shellRect.width - clearance), top: from, bottom: to },
      { left, right, top: Math.max(from, sy + clearance), bottom: Math.min(to, sy + shellRect.height - clearance) }
    ].filter(r => r.right > r.left && r.bottom > r.top);
  }
  function place(region, w, h, x, y) {
    const left = clamp(x, region.left, region.right - w);
    const top = clamp(y, region.top, region.bottom - h);
    return { width: w, height: h, left, top, distance: Math.hypot(left - x, top - y) };
  }

  // Reserve a usable control row even when the display is moved all the way down.
  // This reservation is independent of every button adjustment.
  const screenGap = clamp(percent(height, cfg.screenButtonGap), minGap, bottom - top - minGridHeight - minKey);
  const screenAreas = regions(top, bottom - minGridHeight - screenGap);
  const displays = screenAreas.map(area => {
    if (keypad) {
      // Reserve only the height needed for a full-width screen at its widest aspect.
      const w = Math.min(area.right - area.left, maxScreenWidth(area.bottom - area.top));
      let low = 0, high = area.bottom - area.top;
      for (let i = 0; i < 30; i++) {
        const h = (low + high) / 2;
        if (maxScreenWidth(h) < w) low = h;
        else high = h;
      }
      return place(area, w, high, (width - w) / 2, area.top);
    }
    const availableWidth = Math.min(Math.max(minKey, percent(width, screenConfig.width)), area.right - area.left);
    const h = Math.min(Math.max(minKey, percent(height, screenConfig.height)), area.bottom - area.top, availableWidth / GAME_LAYOUT.minScreenAspect);
    const w = Math.min(availableWidth, maxScreenWidth(h));
    return place(area, w, h, (width - w) / 2, percent(height, screenConfig.bottom) - h);
  });
  // Prefer the requested size, then the closest legal position at that size.
  let display = keypad ? displays.sort((a, b) => (a.top + a.height) - (b.top + b.height))[0]
    : displays.sort((a, b) => b.width * b.height - a.width * a.height || a.distance - b.distance)[0];
  if (!display) return;

  const padTop = display.top + display.height + screenGap;
  const sprite = GAME_LAYOUT.arrowSprite;
  const faceWidth = sprite.width - 2 * sprite.gutter;
  const faceAspect = keypad ? keypad.aspect : arrows ? (sprite.height - 2 * sprite.gutter) / faceWidth : 1;
  const spreadX = diamond ? Math.max(1, cfg.buttons.horizontalSpread) : 1;
  const spreadY = diamond ? Math.max(0, cfg.buttons.verticalSpread) : 1;
  // Fit the visible faces. Their transparent glow gutters can extend outside the hit targets.
  function fitPad(size) {
    const keyHeight = size * faceAspect;
    const pitch = size + Math.max(minGap / faceAspect, percent(size, square ? cfg.buttons.squareGap : cfg.buttons.gap));
    // Keep the square footprint and bring both rows equally toward the center.
    const rowInset = square ? (pitch - keyHeight - Math.max(minGap, percent(size, cfg.buttons.rowGap)) - 4) / 2 : 0;
    const dy = (keyHeight + minGap) * (1 + spreadY) / 2;
    // When rows overlap vertically, leave horizontal clearance on both sides of the center column.
    const dx = Math.max(pitch * spreadX, spreadY < 1 ? 2 * (size + minGap) : 0);
    const grid = keypad && keypadGrid(size);
    // Control IDs stay fixed when the player changes the button colours.
    const keys = keypad ? grid.keys : square
      ? { blue: [0, rowInset], red: [pitch, rowInset], yellow: [0, pitch - rowInset], green: [pitch, pitch - rowInset] }
      : diamond
      ? { red: [0, dy], yellow: [dx / 2, 2 * dy], blue: [dx / 2, 0], green: [dx, dy] }
      : Object.fromEntries(order.map((color, i) => [color, [i * pitch, 0]]));
    const w = keypad ? grid.width : size + (square ? pitch : diamond ? dx : 3 * pitch);
    const h = keypad ? grid.height : keyHeight + (square ? pitch : diamond ? 2 * dy : 0);
    const lastY = bottom - h;
    if (w > right - left || lastY < padTop) return;
    const wantedX = left + percent(right - left - w, controls.x);
    const wantedY = padTop + percent(lastY - padTop, controls.y);
    const upper = sy + clearance;
    const lower = sy + shellRect.height - clearance;
    const offsets = Object.values(keys);
    // Side clearance changes only when a face passes a bolt row.
    const candidates = [wantedY, padTop, lastY];
    for (const [, y] of offsets) candidates.push(upper - y, lower - y - keyHeight);
    let best;
    for (const y of candidates) {
      if (y < padTop || y > lastY) continue;
      let lo = left, hi = right - w;
      for (const [kx, ky] of offsets) {
        if (y + ky < upper - 1e-8 || y + ky + keyHeight > lower + 1e-8) {
          lo = Math.max(lo, sx + clearance - kx);
          hi = Math.min(hi, sx + shellRect.width - clearance - kx - size);
        }
      }
      if (hi < lo) continue;
      const x = clamp(wantedX, lo, hi);
      const distance = Math.hypot(x - wantedX, y - wantedY);
      if (!best || distance < best.distance) best = { left: x, top: y, width: w, height: h, distance };
    }
    if (best) return { controls: best, keys, size, keyHeight };
  }
  let low = 0, high = Math.min(right - left, (bottom - padTop) / faceAspect);
  for (let i = 0; i < 30; i++) {
    const mid = (low + high) / 2;
    if (fitPad(mid)) low = mid;
    else high = mid;
  }
  const padLayout = fitPad(Math.max(Math.min(minKey, low), percent(low, controls.size)));
  if (square && padLayout) {
    // Lift both rows together, keeping the top faces clear of the display.
    const highest = display.top + display.height + minGap - padLayout.keys.blue[1];
    padLayout.controls.top = Math.max(highest, padLayout.controls.top - 9);
  }
  if (keypad && padLayout) {
    const areas = regions(top, padLayout.controls.top - screenGap);
    display = areas.map(area => {
      const areaWidth = area.right - area.left;
      const h = Math.min(area.bottom - area.top, areaWidth / screenConfig.minAspect);
      const w = Math.min(areaWidth, maxScreenWidth(h));
      return place(area, w, h, (width - w) / 2, (area.top + area.bottom - h) / 2);
    }).sort((a, b) => b.width * b.height - a.width * a.height)[0];
  }
  if (padLayout) return { display, ...padLayout, boltInset, boltSize, gutter: padLayout.size * sprite.gutter / faceWidth };

}
const root = document.documentElement;
const stage = document.querySelector('.game-stage');
const screen = document.querySelector('.score-screen');
const housing = document.querySelector('.display-housing');
const shellRim = document.querySelector('.shell-rim');
const pad = document.querySelector('.button-pad');
const landscapeViewport = matchMedia('(orientation: landscape)');
const touchViewport = matchMedia('(pointer: coarse)');
let rim;
let layoutFrame = 0;
let layoutObserver;
function setLayoutObserver(observer) { layoutObserver = observer; }
let settleTimers = [];
let lastViewport = [];
let lastDisplay = [];
document.addEventListener('glow-change', () => { lastDisplay = []; update(); });
let lastShell = [];
let androidRadius = 0;
let ventCutouts = [];
addEventListener('android-geometry', ({ detail }) => {
  const density = window.devicePixelRatio || 1;
  androidRadius = detail.radius / density;
  ventCutouts = detail.cutouts.map(rect => rect.map(value => value / density));
  // A single punch hole can include the strip from the camera to the bezel.
  if (ventCutouts.length === 1) {
    const [left, top, right, bottom] = ventCutouts[0];
    const width = right - left, height = bottom - top;
    if (Math.min(width, height) <= 32 && Math.max(width, height) <= 48) ventCutouts = [];
  }
  update();
});
function update() {
  if (layoutFrame || document.hidden) return;
  layoutFrame = requestAnimationFrame(applyLayout);
}
function applyLayout() {
  layoutFrame = 0;
  const started = layoutObserver && performance.now();
  fitLayout();
  layoutObserver?.('layout', started, performance.now());
}
function fitLayout() {
  if (document.hidden) return;
  // Match the CSS and lobby orientation. Safe-area insets only constrain placement.
  const viewport = window.visualViewport;
  const viewportSize = [viewport?.width || innerWidth, viewport?.height || innerHeight,
    viewport?.offsetLeft || 0, viewport?.offsetTop || 0];
  ['width', 'height', 'left', 'top'].forEach((name, index) => {
    if (viewportSize[index] !== lastViewport[index]) {
      root.style.setProperty(`--viewport-${name}`, `${viewportSize[index]}px`);
    }
  });
  lastViewport = viewportSize;
  const stageRect = stage.getBoundingClientRect();
  if (stageRect.width <= 0 || stageRect.height <= 0) return;
  const mode = landscapeViewport.matches ? 'landscape' : 'portrait';
  root.dataset.orientation = mode;
  const shellBounds = shellRim.getBoundingClientRect();
  const artworkScale = handheldArtworkScale();
  if (shellBounds.width <= 0 || shellBounds.height <= 0) return;
  const touchRadius = androidRadius || (touchViewport.matches ? PIXEL_HANDHELD_CONFIG.outerBorder.touchRadius : 0);
  if (shellBounds.width !== lastShell[0] || shellBounds.height !== lastShell[1] ||
      artworkScale !== lastShell[2] || touchRadius !== lastShell[3]) {
    rim = fitOuterBorder(shellBounds.width, shellBounds.height, artworkScale, touchRadius);
    lastShell = [shellBounds.width, shellBounds.height, artworkScale, touchRadius];
  }
  const buttons = Array.from(pad.children).filter(button => !button.hidden);
  if (!buttons.length) return;
  const layout = fitHandheld(stageRect, shellBounds, rim, mode, GAME_LAYOUT[mode],
    pad.dataset.preset === 'arrows-v1', buttons.map(button => button.dataset.control), artworkScale,
    root.hasAttribute('data-gamepad'));
  if (!layout) return;
  const { display, controls, keys, size, keyHeight, boltInset, boltSize } = layout;
  fitShellVents(stageRect, shellBounds, rim, layout, ventCutouts);
  pad.style.setProperty('--arrow-gutter', `${layout.gutter}px`);
  root.style.setProperty('--bolt-inset', `${boltInset}px`);
  root.style.setProperty('--bolt-size', `${boltSize}px`);
  for (const [element, bounds] of [[housing, display], [pad, controls]]) {
    for (const name of ['width', 'height', 'left', 'top']) element.style[name] = `${bounds[name]}px`;
  }
  for (const button of buttons) {
    const [x, y] = keys[button.dataset.control];
    Object.assign(button.style, { left: x + 'px', top: y + 'px', width: size + 'px', height: keyHeight + 'px' });
  }

  if (display.width === lastDisplay[0] && display.height === lastDisplay[1] && artworkScale === lastDisplay[2]) return;
  lastDisplay = [display.width, display.height, artworkScale];
  const frame = fitScreenFrame(display.width, display.height, artworkScale);
  fitScreenOuterBorders(display.width, display.height, artworkScale);
  housing.style.setProperty('--screen-inset', `${frame.inset}px`);
  housing.style.setProperty('--glass-radius', `${frame.innerRadius}px`);
  const glassHeight = display.height - 2 * frame.inset;
  const hudHeight = Math.min(glassHeight, (display.width - 2 * frame.inset) / GAME_LAYOUT.hudReferenceAspect);
  screen.style.setProperty('--glass-height', glassHeight + 'px');
  screen.style.setProperty('--hud-height', hudHeight + 'px');
  screen.toggleAttribute('data-glow', GRAPHICS_CONFIG.glowFor('hud'));
  if (GRAPHICS_CONFIG.glowFor('hud')) {
    screen.style.removeProperty('--led-meter-shadow');
    const textGlow = ledGlowAtHeight(GAME_THEME.textGlow, hudHeight);
    const { radius, blur } = ledGlowAtHeight(GAME_THEME.iconGlow, hudHeight);
    screen.style.setProperty('--led-radius', `${radius}px`);
    screen.style.setProperty('--led-blur', `${blur}px`);
    // Bound the kernel in backing pixels on high-density touch screens.
    const density = window.devicePixelRatio || 1;
    const shadow = Math.min(textGlow.blur + textGlow.radius, touchDisplay.matches ? 20 / density : Infinity);
    const sigma = Math.min(blur / 2 + radius, touchDisplay.matches ? 6 / density : Infinity);
    screen.style.setProperty('--led-shadow', `0 0 ${shadow}px var(--text-glow-color)`);
    screen.style.setProperty('--led-filter', `drop-shadow(0 0 ${sigma}px var(--led-glow))`);
  } else {
    screen.style.setProperty('--led-shadow', 'none');
    screen.style.setProperty('--led-filter', 'none');
    screen.style.setProperty('--led-meter-shadow', 'none');
  }
  const glass = GAME_THEME.glass;
  for (const [name, value] of Object.entries({
    offset: glass.shadowOffset, 'shadow-radius': glass.shadowRadius
  })) screen.style.setProperty(`--glass-${name}`, `${value * glassHeight / 212}px`);
}
update();
// Bounded rechecks let iOS finish updating its viewport and safe-area insets.
function settleLayout() {
  settleTimers.forEach(clearTimeout);
  update();
  settleTimers = [100, 300, 700, 1500].map(delay => setTimeout(update, delay));
}
addEventListener('resize', settleLayout);
landscapeViewport.addEventListener('change', settleLayout);
touchViewport.addEventListener('change', settleLayout);
addEventListener('orientationchange', settleLayout);
window.screen.orientation?.addEventListener('change', settleLayout);
window.visualViewport?.addEventListener('resize', settleLayout);
window.visualViewport?.addEventListener('scroll', update);
// Safe-area changes can resize the stage without a window resize event.
if (window.ResizeObserver) new ResizeObserver(update).observe(stage);
addEventListener('pageshow', settleLayout);
addEventListener('focus', settleLayout);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    cancelAnimationFrame(layoutFrame);
    layoutFrame = 0;
    settleTimers.forEach(clearTimeout);
  } else settleLayout();
});
