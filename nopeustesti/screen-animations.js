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
  let scroll;

  function stopScroll() {
    if (!scroll) return;
    travelled += (scroll.currentTime ?? 0) * speed / 100000;
    scroll.cancel();
    scroll = undefined;
  }
  function finishScroll() {
    track.style.setProperty('--marquee-x', `${target}px`);
    stopScroll();
    lastTick = null;
    stopped = true;
    if (onComplete) {
      const complete = onComplete;
      onComplete = null;
      complete();
    }
    scheduleTick();
  }
  function animateScroll() {
    const x = start - travelled * screenWidth;
    const stop = animation === 'scroll-stop';
    const pixelsPerMs = screenWidth * speed / 100000;
    if (motion.matches || stopped || (stop && x <= target) || pixelsPerMs <= 0) {
      finishScroll();
      return;
    }
    const entering = !stop && x > 0;
    const from = stop || entering ? x : 0;
    const to = stop ? target : entering ? 0 : -cycle;
    const translate = value => `translate(${value}px, -50%)`;
    scroll = track.animate([{ transform: translate(from) }, { transform: translate(to) }],
      { duration: (from - to) / pixelsPerMs, iterations: stop || entering ? 1 : Infinity, fill: 'both' });
    if (!stop && !entering) {
      const phase = ((-x % cycle) + cycle) % cycle;
      travelled = (start - from) / screenWidth;
      scroll.currentTime = phase / pixelsPerMs;
    }
    if (entering) scroll.onfinish = () => {
      stopScroll();
      travelled = start / screenWidth;
      animateScroll();
    };
    if (stop) scroll.onfinish = finishScroll;
    if (document.hidden) scroll.pause();
  }
  function measure() {
    if (!copy || animation === 'static') return;
    stopScroll();
    const screenRect = display.getBoundingClientRect();
    const messageRect = message.getBoundingClientRect();
    screenWidth = screenRect.width;
    if (!screenWidth) return;
    const fitWidth = copy.hasAttribute('data-fit-width');
    if (fitWidth) copy.style.fontSize = '';
    let textWidth = copy.getBoundingClientRect().width;
    const availableWidth = messageRect.width * 0.88; // Leave 6% on each side.
    if (fitWidth && textWidth > availableWidth) {
      copy.style.fontSize = `${99 * availableWidth / textWidth}%`;
      textWidth = copy.getBoundingClientRect().width;
    }
    const gap = screenWidth * (settings.gap || 0) / 100;
    cycle = textWidth + gap || 1;
    start = screenRect.right - messageRect.left + screenWidth * 0.1;
    target = (messageRect.width - textWidth) / 2;
    track.style.gap = `${gap}px`;
    const count = animation === 'scroll-loop' && !motion.matches ? Math.max(2, Math.ceil(screenWidth / cycle) + 2) : 1;
    while (track.children.length > count) track.lastElementChild.remove();
    while (track.children.length < count) track.append(copy.cloneNode(true));
    message.classList.add('is-animating');
    animateScroll();
  }
  function makeIcon(icon) {
    const symbol = document.createElement('span');
    symbol.className = `led-icon ${icon}`;
    symbol.setAttribute('aria-hidden', 'true');
    return symbol;
  }
  function show(content, name = 'scroll-loop', { restart = true, icon = null, subtitle, variant = 'main', fitWidth = false, speed: entrySpeed, onComplete: complete = null } = {}) {
    sequence = null; // Switching views cancels any pending sequence transition.
    onComplete = complete;
    if (!SCREEN_ANIMATIONS[name]) throw new Error(`Unknown screen animation: ${name}`);
    const changed = animation !== name;
    stopScroll();
    // Consecutive scores share the same centered text node, even across digit widths.
    if (!changed && name === 'static' && typeof content === 'string' && !icon && !subtitle &&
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
    if (fitWidth) copy.setAttribute('data-fit-width', '');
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
    if (subtitle) {
      copy.classList.add('scroll-loop-with-subtitle');
      copy.append(subtitle.cloneNode(true));
      message.setAttribute('aria-label', `${message.getAttribute('aria-label')}, ${subtitle.textContent}`);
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
    const { text, holdSeconds, subtitle, variant, speed, fitWidth } = next.steps[next.index];
    show(text, 'scroll-stop', { subtitle, variant, speed, fitWidth });
    sequence = { ...next, holdSeconds, elapsed: 0 };
    scheduleTick();
  }
  function clear() {
    stopScroll();
    if (frame !== null) cancelAnimationFrame(frame);
    frame = lastTick = copy = sequence = onComplete = null;
    cycle = 0;
    message.classList.remove('is-animating');
    delete message.dataset.typography;
    message.removeAttribute('aria-label');
    message.replaceChildren();
  }
  function scheduleTick() {
    if (frame === null && cycle && !document.hidden && sequence && stopped) {
      frame = requestAnimationFrame(tick);
    }
  }
  function tick(now) {
    frame = null;
    const elapsed = (now - (lastTick ?? now)) / 1000;
    lastTick = now;
    if (cycle && elapsed > 0 && stopped && sequence) {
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
    if (scroll) {
      if (document.hidden) scroll.pause();
      else scroll.play();
    }
    scheduleTick();
  });
})();
