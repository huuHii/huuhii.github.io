function bindScreenControls(screen, currentView, navigate, tap) {
  const config = SCREEN_CONTROLS;
  let start;
  screen.addEventListener('pointerdown', event => {
    const view = currentView();
    if (!event.isPrimary) {
      start = undefined;
      return;
    }
    if (!view || event.button !== 0 || event.target.closest('button, input, .scores-viewport')) return;
    start = { id: event.pointerId, x: event.clientX, y: event.clientY, view, target: event.target, moved: false };
    screen.setPointerCapture(event.pointerId);
  });
  screen.addEventListener('pointermove', event => {
    if (event.pointerId === start?.id && Math.hypot(event.clientX - start.x, event.clientY - start.y) > config.tapSlop) {
      start.moved = true;
    }
  });
  function cancel(event) {
    if (event.pointerId === start?.id) start = undefined;
  }
  screen.addEventListener('pointercancel', cancel);
  screen.addEventListener('lostpointercapture', cancel);
  screen.addEventListener('pointerup', event => {
    if (event.pointerId !== start?.id) return;
    const { x, y, target, view, moved } = start;
    start = undefined;
    if (currentView() !== view) return;
    const dx = event.clientX - x;
    const dy = event.clientY - y;
    const ax = Math.abs(dx), ay = Math.abs(dy);
    if (!moved && Math.hypot(dx, dy) <= config.tapSlop) {
      const hint = target.closest('.menu-edge-row .camera-hint');
      const arrows = hint?.querySelectorAll('[data-arrow]');
      if (arrows?.length) {
        const bounds = hint.getBoundingClientRect();
        const arrow = target.closest('[data-arrow]') ?? arrows[x < bounds.left + bounds.width / 2 ? 0 : arrows.length - 1];
        navigate(arrow.dataset.arrow);
      } else {
        const rect = screen.getBoundingClientRect();
        tap((x - rect.left) / rect.width, (y - rect.top) / rect.height);
      }
      return;
    }
    if (Math.max(ax, ay) < config.swipeDistance || Math.max(ax, ay) < config.axisRatio * Math.min(ax, ay)) return;
    const direction = ax > ay ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
    navigate(config.swipes[view]?.[direction] ?? direction);
  });
}
