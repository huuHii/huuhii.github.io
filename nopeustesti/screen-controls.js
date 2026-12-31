function bindScreenControls(screen, currentView, navigate, tap, drag, swipe, settingsGesture, homeHold) {
  const config = SCREEN_CONTROLS;
  function overText(x, y) {
    // HUD labels can be transparent to pointer events.
    const nodes = document.createTreeWalker(screen, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    while (nodes.nextNode()) {
      if (!nodes.currentNode.data.trim()) continue;
      range.selectNodeContents(nodes.currentNode);
      for (const rect of range.getClientRects()) {
        if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return true;
      }
    }
    return false;
  }
  let start;
  screen.addEventListener('pointerdown', event => {
    const view = currentView();
    if (!event.isPrimary) {
      if (start) cancel({ pointerId: start.id });
      return;
    }
    if (!view || event.button !== 0 || event.target.closest('button, input')) return;
    if (view === 'profiles' && event.target.closest('.lobby-top')) return;
    start = { id: event.pointerId, x: event.clientX, y: event.clientY, view, target: event.target, moved: false };
    if (view === 'home' && (!event.target.closest('.camera-hint') || event.target.closest('.lobby-item-play'))) {
      const gesture = start;
      start.holdTimer = setTimeout(() => {
        if (start === gesture && !gesture.moved && currentView() === 'home' && !document.hidden && homeHold()) {
          start = undefined;
        }
      }, PRACTICE_MENU.holdMs);
    }
    if (view === 'settings') {
      start.settings = settingsGesture(start.x, start.y);
      start.samples = [{ point: start.y, time: event.timeStamp }];
    }
    if (view === 'characters' || view === 'themes' || view === 'profiles') {
      const rect = screen.getBoundingClientRect();
      const spacing = drag.spacing((start.x - rect.left) / rect.width, (start.y - rect.top) / rect.height);
      if (spacing) {
        start.caught = drag.catchSpin();
        start.pitch = spacing * rect.width;
        start.samples = [{ point: start.x, time: event.timeStamp }];
      }
    }
    screen.setPointerCapture(event.pointerId);
  });
  function track(event) {
    if (event.pointerId !== start?.id) return;
    if (currentView() !== start.view) return cancel(event);
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    if (!start.moved && Math.hypot(dx, dy) > config.tapSlop) {
      if (start.settings && Math.abs(dx) >= Math.abs(dy) && Math.abs(dx) < config.axisRatio * Math.abs(dy)) return;
      clearTimeout(start.holdTimer);
      start.moved = true;
      if (start.settings && Math.abs(dx) > Math.abs(dy)) {
        start.adjustX = start.x;
      } else if (start.settings && Math.abs(dy) > Math.abs(dx)) {
        start.origin = start.settings.origin;
        start.pitch = start.settings.pitch;
      } else if (start.pitch && Math.abs(dx) > Math.abs(dy)) start.origin = drag.begin();
    }
    if (start.adjustX !== undefined) {
      // Consume whole steps while the pointer is down. No velocity or coast.
      while (Math.abs(event.clientX - start.adjustX) >= config.swipeDistance) {
        const step = Math.sign(event.clientX - start.adjustX);
        start.adjustX += step * config.swipeDistance;
        start.settings.adjust(step > 0 ? 'right' : 'left');
      }
      return;
    }
    if (start.origin === undefined) return;
    const axis = start.settings ?? drag;
    axis.move(start.origin - (start.settings ? dy : dx) / start.pitch);
    const samples = start.samples;
    while (samples.length > 1 && samples[1].time < event.timeStamp - 90) samples.shift();
    samples.push({ point: start.settings ? event.clientY : event.clientX, time: event.timeStamp });
  }
  screen.addEventListener('pointermove', track);
  function cancel(event) {
    if (event.pointerId !== start?.id) return;
    clearTimeout(start.holdTimer);
    if (!start.settings && (start.caught || start.origin !== undefined) && currentView() === start.view) drag.release(0);
    start = undefined;
  }
  screen.addEventListener('pointercancel', cancel);
  screen.addEventListener('lostpointercapture', cancel);
  screen.addEventListener('contextmenu', event => event.preventDefault());
  screen.addEventListener('pointerup', event => {
    if (event.pointerId !== start?.id) return;
    track(event);
    if (!start) return;
    clearTimeout(start.holdTimer);
    const { x, y, target, view, moved, origin, samples, pitch, caught, settings, adjustX } = start;
    start = undefined;
    if (currentView() !== view || adjustX !== undefined) return;
    if (origin === undefined && caught) {
      drag.release(0);
      return;
    }
    if (origin !== undefined) {
      const elapsed = event.timeStamp - samples[0].time;
      const point = settings ? event.clientY : event.clientX;
      const speed = elapsed > 140 ? 0 : (samples[0].point - point) * 1000 / (pitch * Math.max(40, elapsed));
      if (settings) settings.release(speed, event.clientY - y);
      else drag.release(speed);
      return;
    }
    const dx = event.clientX - x;
    const dy = event.clientY - y;
    const ax = Math.abs(dx), ay = Math.abs(dy);
    if (!moved && Math.hypot(dx, dy) <= config.tapSlop) {
      const hint = target.closest('.menu-edge-row .camera-hint');
      const arrows = hint?.querySelectorAll('[data-arrow]');
      if (arrows?.length) {
        const bounds = hint.getBoundingClientRect();
        const arrow = target.closest('[data-arrow]') ?? arrows[x < bounds.left + bounds.width / 2 ? 0 : arrows.length - 1];
        navigate(arrow.dataset.arrow, target.closest('.camera-hint-label') ? 'label' : 'arrow');
        return;
      }
      const shortcut = target.closest('[data-navigate]');
      if (shortcut) return navigate(shortcut.dataset.navigate);
      const edge = target.closest('[data-edge]');
      if (edge) return swipe(edge.dataset.edge);
      const adjustment = target.closest('[data-setting-adjust]');
      if (settings && adjustment) return navigate(adjustment.dataset.settingAdjust);
      if (settings && settings.tap() !== false) return;
      const rect = screen.getBoundingClientRect();
      const u = (x - rect.left) / rect.width, v = (y - rect.top) / rect.height;
      if (view === 'highscores') {
        if (u <= .15 || u >= .85) return swipe(u < .5 ? 'left' : 'right');
        if (target.closest('.scores-viewport')) return;
      }
      if (tap(u, v)) return;
      const distance = Math.min(u, 1 - u, v, 1 - v);
      if (distance > .15 || overText(x, y)) return;
      const direction = distance === u ? 'left' : distance === 1 - u ? 'right' : distance === v ? 'up' : 'down';
      // Empty margins must never change a setting or start a practice run.
      if (view === 'settings' && direction !== 'up') return;
      if (view === 'practice' && direction !== 'left') return;
      swipe(direction);
      return;
    }
    if (Math.max(ax, ay) < config.swipeDistance || Math.max(ax, ay) < config.axisRatio * Math.min(ax, ay)) return;
    const direction = ax > ay ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
    if ((view === 'characters' || view === 'themes' || view === 'profiles') && ay >= ax) return;
    if (view === 'highscores' && target.closest('.scores-viewport') && ay >= ax) return;
    if (settings) return;
    swipe(config.swipes[direction]);
  });
}
