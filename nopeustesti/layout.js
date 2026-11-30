/* Width drives desired size; available height caps it to keep the layout on screen. */
const GAME_LAYOUT = {
  // topPadding is the minimum space above the display, as a percentage of safe stage height.
  landscape: { maxLayoutAspectRatio: 2.2, screenWidth: 64, minAspect: 1.9, maxAspect: 2.8, buttonToScreen: .26, screenBottomAnchor: 65, minScreenButtonGap: 3, sidePadding: 3, topPadding: 7, bottomPadding: 0, buttonGap: 0 },
  portrait:  { maxLayoutAspectRatio: 0.8, screenWidth: 90, minAspect: 1.65, maxAspect: 2.6, buttonToScreen: 0.55, screenBottomAnchor: 40, minScreenButtonGap: 1, sidePadding: 5, topPadding: 3, bottomPadding: 8, buttonGap: 2 },
  touchMinScreenButtonGap: 4, // CSS pixels between the display and resting arrows on touch devices.
  bolts: {
    inset: 5, // Distance from each edge in vmin.
    sizePercent: { landscape: 6, portrait: 10 } // Both layers, as a percentage of the game display width.
  }
};
const root = document.documentElement;
const stage = document.querySelector('.game-stage');
const screen = document.querySelector('.score-screen');
const housing = document.querySelector('.display-housing');
const shellRim = document.querySelector('.shell-rim');
const pad = document.querySelector('.button-pad');
const touchLayout = matchMedia('(pointer: coarse)');
let layoutFrame = 0;
let settleTimers = [];
let lastViewport = [];
let lastStage = [];
function update() {
  if (layoutFrame || document.hidden) return;
  layoutFrame = requestAnimationFrame(applyLayout);
}
function applyLayout() {
  layoutFrame = 0;
  if (document.hidden) return;
  // Choose the mode and dimensions in the same frame after rotation.
  const viewport = window.visualViewport;
  const viewportSize = [viewport?.width || innerWidth, viewport?.height || innerHeight,
    viewport?.offsetLeft || 0, viewport?.offsetTop || 0];
  ['width', 'height', 'left', 'top'].forEach((name, index) => {
    if (viewportSize[index] !== lastViewport[index]) {
      root.style.setProperty(`--viewport-${name}`, `${viewportSize[index]}px`);
    }
  });
  const viewportResized = viewportSize[0] !== lastViewport[0] || viewportSize[1] !== lastViewport[1];
  lastViewport = viewportSize;
  const { width, height } = stage.getBoundingClientRect();
  if (width <= 0 || height <= 0) return;
  if (!viewportResized && width === lastStage[0] && height === lastStage[1] && touchLayout.matches === lastStage[2]) return;
  const mode = width > height ? 'landscape' : 'portrait';
  const cfg = GAME_LAYOUT[mode];
  root.dataset.orientation = mode;
  const cols = mode === 'landscape' ? 4 : 2;
  const rows = mode === 'landscape' ? 1 : 2;
  const shellBounds = shellRim.getBoundingClientRect();
  const shell = fitOuterBorder(shellBounds.width, shellBounds.height);
  // Place the bolt's nearest square corner inside the shell's inner arc at 45 degrees.
  const cornerClearance = shell.inset + shell.innerRadius * (1 - Math.SQRT1_2);
  const preferredInset = Math.min(viewportSize[0], viewportSize[1]) * GAME_LAYOUT.bolts.inset / 100;
  root.style.setProperty('--bolt-inset', `${Math.ceil(Math.max(preferredInset, cornerClearance))}px`);
  const side = Math.max(shell.inset, width * cfg.sidePadding / 100);
  const gap = width * cfg.buttonGap / 100;
  const desiredScreenW = width * cfg.screenWidth / 100;
  const desiredButton = desiredScreenW * cfg.buttonToScreen;
  const screenMax = width - 2 * side;
  const desiredRowWidth = cols * desiredButton + (cols - 1) * gap;
  const desiredGroupWidth = Math.max(desiredScreenW, desiredRowWidth);
  const widthScale = Math.min(screenMax / desiredScreenW, screenMax / desiredRowWidth);
  const aspectRatioScale = height * cfg.maxLayoutAspectRatio / desiredGroupWidth;
  const screenBottom = height * cfg.screenBottomAnchor / 100;
  const buttonBottom = Math.max(shell.inset, height * cfg.bottomPadding / 100);
  const buttonGap = Math.max(height * cfg.minScreenButtonGap / 100,
    touchLayout.matches ? GAME_LAYOUT.touchMinScreenButtonGap : 0);
  const buttonRoom = Math.max(0, height - screenBottom - buttonBottom - buttonGap);
  const desiredButtonsHeight = rows * desiredButton + (rows - 1) * gap;
  const verticalScale = buttonRoom / desiredButtonsHeight;
  const screenRoom = screenBottom - Math.max(shell.inset, height * cfg.topPadding / 100);
  const screenHeightScale = screenRoom * cfg.maxAspect / desiredScreenW;
  const scale = Math.min(1, widthScale, aspectRatioScale, verticalScale, screenHeightScale);
  const screenW = desiredScreenW * scale;
  const screenH = Math.min(screenRoom, screenW / cfg.minAspect);
  const buttonSize = desiredButton * scale;
  // Ignore transient invalid measurements instead of saving a collapsed layout.
  if (!Number.isFinite(buttonSize) || buttonSize <= 0 || !Number.isFinite(screenW) || screenW <= 0) return;
  lastStage = [width, height, touchLayout.matches];
  root.style.setProperty('--bolt-size', `${screenW * GAME_LAYOUT.bolts.sizePercent[mode] / 100}px`);
  const scaledGap = gap * scale;
  housing.style.width = `${screenW}px`;
  housing.style.height = `${screenH}px`;
  housing.style.top = `${screenBottom - screenH}px`;
  const frame = fitScreenFrame(screenW, screenH);
  housing.style.setProperty('--screen-inset', `${frame.inset}px`);
  housing.style.setProperty('--glass-radius', `${frame.innerRadius}px`);
  const glassWidth = screenW - 2 * frame.inset;
  const glassHeight = screenH - 2 * frame.inset;
  const unit = Math.min(glassWidth, glassHeight * (538 / 212));
  screen.style.setProperty('--led-unit', `${unit / 100}px`);
  const { radius, blur } = ledGlowAtWidth(glassWidth);
  screen.style.setProperty('--led-radius', `${radius}px`);
  screen.style.setProperty('--led-blur', `${blur}px`);
  // Text shadows have no spread parameter. Sample the halo around each glyph.
  screen.style.setProperty('--led-shadow', ledHaloOffsets(radius).map(([x, y]) =>
    `${x}px ${y}px ${blur}px var(--led-sample-color)`).join(', '));
  document.querySelector('#led-icon-glow feMorphology').setAttribute('radius', radius);
  const blurFilter = document.querySelector('#led-icon-glow feGaussianBlur');
  blurFilter.setAttribute('in', radius > 0 ? 'expanded' : 'SourceAlpha');
  blurFilter.setAttribute('stdDeviation', blur / 2);
  const glass = GAME_THEME.glass;
  for (const [name, value] of Object.entries({
    offset: glass.shadowOffset, 'shadow-radius': glass.shadowRadius
  })) screen.style.setProperty(`--glass-${name}`, `${value * unit / 538}px`);
  pad.style.setProperty('--button-size', `${buttonSize}px`);
  // Explicit row sizes keep the portrait grid visible when iOS restores it.
  pad.style.gridTemplateColumns = `repeat(${cols}, var(--button-size))`;
  pad.style.gridTemplateRows = `repeat(${rows}, var(--button-size))`;
  pad.style.gap = `${scaledGap}px`;
  pad.style.width = `${cols * buttonSize + (cols - 1) * scaledGap}px`;
  pad.style.height = `${rows * buttonSize + (rows - 1) * scaledGap}px`;
  pad.style.left = '50%';
  pad.style.bottom = `${buttonBottom}px`;
  pad.style.transform = 'translateX(-50%)';
  pad.style.justifyItems = 'center';
}
update();
// Bounded rechecks let iOS finish updating its viewport and safe-area insets.
function settleLayout() {
  settleTimers.forEach(clearTimeout);
  update();
  settleTimers = [100, 300, 700, 1500].map(delay => setTimeout(update, delay));
}
addEventListener('resize', settleLayout);
touchLayout.addEventListener('change', update);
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
