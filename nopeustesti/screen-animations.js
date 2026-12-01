/* Speeds are percentages of the LED screen width per second. */
const SCREEN_ANIMATIONS = {
  'scroll-loop': { speed: 57, gap: 30 },
  'scroll-stop': { speed: 200 },
  'static': { speed: 0 }
};
(() => {
  const display = document.querySelector('.score-screen');
  const message = document.querySelector('.screen-message');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const track = document.createElement('span');
  track.className = 'scroll-loop-track';
  track.setAttribute('aria-hidden', 'true');
  let copy, animation, settings, speed;
  let screenWidth = 0, start = 0, cycle = 0, target = 0, travelled = 0;
  let frame = null, lastTick = null, stopped = false;
  let sequence = null;
  let onComplete = null;

  function render() {
    if (!cycle) return;
    let x = start - travelled * screenWidth;
    if (animation === 'static' || motion.matches) {
      x = target;
      stopped = true;
    } else if (animation === 'scroll-stop') {
      if (stopped || x <= target) { x = target; stopped = true; }
    } else if (x <= -cycle) x = -((-x) % cycle);
    track.style.setProperty('--marquee-x', `${x}px`);
    if (stopped && onComplete) {
      const complete = onComplete;
      onComplete = null;
      complete();
    }
  }
  function measure() {
    if (!copy || animation === 'static') return;
    const screenRect = display.getBoundingClientRect();
    const messageRect = message.getBoundingClientRect();
    screenWidth = screenRect.width;
    if (!screenWidth) return;
    const textWidth = copy.getBoundingClientRect().width;
    const gap = screenWidth * (settings.gap || 0) / 100;
    cycle = textWidth + gap || 1;
    start = screenRect.right - messageRect.left + screenWidth * 0.1;
    target = (messageRect.width - textWidth) / 2;
    track.style.gap = `${gap}px`;
    const count = animation === 'scroll-loop' && !motion.matches ? Math.max(2, Math.ceil(screenWidth / cycle) + 2) : 1;
    while (track.children.length > count) track.lastElementChild.remove();
    while (track.children.length < count) track.append(copy.cloneNode(true));
    render();
    message.classList.add('is-animating');
    scheduleTick();
  }
  function makeIcon(icon) {
    const symbol = document.createElement('span');
    symbol.className = `led-icon ${icon}`;
    symbol.setAttribute('aria-hidden', 'true');
    return symbol;
  }
  function show(content, name = 'scroll-loop', { restart = true, icon = null, variant = 'main', speed: entrySpeed, onComplete: complete = null } = {}) {
    sequence = null; // Switching views cancels any pending sequence transition.
    onComplete = complete;
    if (!SCREEN_ANIMATIONS[name]) throw new Error(`Unknown screen animation: ${name}`);
    const changed = animation !== name;
    // Consecutive scores share the same centered text node, even across digit widths.
    if (!changed && name === 'static' && typeof content === 'string' && !icon &&
        message.dataset.typography === variant && copy?.childNodes.length === 1 &&
        copy.firstChild.nodeType === Node.TEXT_NODE) {
      copy.firstChild.data = content;
      message.setAttribute('aria-label', content);
      message.style.opacity = '1';
      onComplete = null;
      complete?.();
      return;
    }
    animation = name;
    settings = SCREEN_ANIMATIONS[name];
    speed = entrySpeed ?? settings.speed;
    cycle = 0;
    if (restart || changed) { travelled = 0; lastTick = null; stopped = false; }
    message.classList.remove('is-animating');
    message.dataset.animation = name;
    message.dataset.typography = variant;
    message.style.opacity = '1';
    const parts = Array.isArray(content) ? content : [content];
    copy = document.createElement('span');
    copy.className = 'scroll-loop-copy';
    if (content instanceof HTMLTemplateElement) {
      copy.append(content.content.firstElementChild.cloneNode(true));
      message.setAttribute('aria-label', copy.textContent.trim().replace(/\s+/g, ' '));
    } else {
      message.setAttribute('aria-label', parts.map(part => typeof part === 'string' ? part : part.label).join(''));
      copy.append(...parts.map(part => typeof part === 'string' ? part : makeIcon(part.icon)));
    }
    if (icon) {
      copy.classList.add('screen-main-metric');
      copy.prepend(makeIcon(icon));
    }
    track.replaceChildren(copy);
    message.replaceChildren(track);
    if (name === 'static') {
      stopped = true;
      message.classList.add('is-animating');
      onComplete = null;
      complete?.();
    } else measure();
  }
  function playSequence(steps, { repeatFrom = 0, onLoopStart = null } = {}) {
    showStep({ steps, repeatFrom, onLoopStart, index: 0 });
  }
  function showStep(next) {
    const { text, holdSeconds, variant, speed } = next.steps[next.index];
    show(text, 'scroll-stop', { variant, speed });
    sequence = { ...next, holdSeconds, elapsed: 0 };
    scheduleTick();
  }
  function clear() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = lastTick = copy = sequence = onComplete = null;
    cycle = 0;
    message.classList.remove('is-animating');
    delete message.dataset.typography;
    message.removeAttribute('aria-label');
    message.replaceChildren();
  }
  function scheduleTick() {
    if (frame === null && cycle && !document.hidden && (sequence || (!motion.matches && !stopped))) {
      frame = requestAnimationFrame(tick);
    }
  }
  function tick(now) {
    frame = null;
    const elapsed = (now - (lastTick ?? now)) / 1000;
    lastTick = now;
    if (cycle && elapsed > 0) {
      if (!stopped) {
        travelled += elapsed * speed / 100;
        render();
      } else if (sequence) {
        sequence.elapsed += elapsed;
        if (sequence.elapsed >= sequence.holdSeconds) {
          const next = sequence;
          next.index = next.index + 1 < next.steps.length ? next.index + 1 : next.repeatFrom;
          if (next.index === next.repeatFrom && next.onLoopStart) {
            next.onLoopStart();
            next.onLoopStart = null;
          }
          showStep(next);
        }
      }
    }
    scheduleTick();
  }
  window.ScreenText = { show, playSequence, clear, setVisible(visible) { message.style.opacity = visible ? '1' : '0'; } };
  document.fonts.addEventListener('loadingdone', measure);
  new ResizeObserver(measure).observe(display);
  motion.addEventListener('change', () => {
    if (!motion.matches && animation !== 'static') stopped = false;
    measure();
  });
  document.addEventListener('visibilitychange', () => {
    lastTick = null;
    scheduleTick();
  });
})();
