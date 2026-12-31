/* Track holds and lights independently of the artwork used to render them. */
(() => {
  // Original color IDs identify controls for gameplay and menu events, independently of paint.
  const palette = { R: 'red', Y: 'yellow', B: 'blue', G: 'green' };
  const toneOrder = ['red', 'yellow', 'blue', 'green'];
  const arrowColors = { left: 'red', down: 'yellow', up: 'blue', right: 'green' };
  const numpadDigits = {
    Numpad7: '1', Numpad8: '2', Numpad9: '3',
    Numpad4: '4', Numpad5: '5', Numpad6: '6',
    Numpad1: '7', Numpad2: '8', Numpad3: '9', Numpad0: '0'
  };
  const shortcuts = {
    red: ['ArrowLeft', 'A'],
    yellow: ['ArrowDown', 'S'],
    blue: ['ArrowUp', 'W'],
    green: ['ArrowRight', 'D']
  };
  const shortcutColors = new Map();
  const { arrowPreset: preset, arrowPresets } = BUTTON_CONFIG;
  const config = arrowPresets[preset];
  const pad = document.querySelector('.button-pad');
  const states = new Map();
  let menuFeedback = true;
  let inputGuard = () => false;
  function sprite(src, className = '') {
    const image = new Image();
    image.alt = '';
    image.draggable = false;
    image.className = className;
    image.src = src;
    return image;
  }
  function faceTint(slot) {
    const { hue, saturation, brightness = 1 } = buttonPaint(ThemeManager.current, slot);
    if (hue === undefined) return '';
    return hue === null ? 'grayscale(1)' : `hue-rotate(${hue}deg) saturate(${saturation})` +
      (brightness === 1 ? '' : ` brightness(${brightness})`);
  }
  function mountFace(button, direction, layout, signal) {
    const letter = config.gamepadOrders[layout] ? { left: 'o', right: 'x' }[direction] : null;
    const round = layout === 'ROUND' || Boolean(letter);
    const mirrored = !round && direction === 'right';
    const folder = 'assets/buttons/round-buttons-v1';
    const base = round ? folder + '/round' : `assets/buttons/arrow-buttons-v1/${mirrored ? 'left' : direction}`;
    const unlit = base + (round ? '-button-unlit.png' : '-button.png');
    button.setAttribute('aria-label', letter ? letter.toUpperCase() : round ? button.dataset.color :
      direction[0].toUpperCase() + direction.slice(1));
    const art = document.createElement('span');
    art.className = 'arrow-art';
    art.classList.toggle('is-mirrored', mirrored);
    art.setAttribute('aria-hidden', 'true');
    function updateFaceTheme() {
      art.style.setProperty('--arrow-face-color', faceTint(button.dataset.color));
    }
    updateFaceTheme();
    document.addEventListener('game-theme-change', updateFaceTheme, { signal });
    const cap = document.createElement('span');
    cap.className = 'arrow-cap';
    const litFace = sprite(`${base}-button-lit.png`, 'arrow-lit');
    const updateMask = () => { litFace.style.mask = GRAPHICS_CONFIG.glowFor('buttons') ? 'none' : `url(${unlit}) center bottom / contain no-repeat`; };
    updateMask();
    document.addEventListener('glow-change', updateMask, { signal });
    cap.append(sprite(unlit, 'arrow-unlit'), litFace);
    if (letter) {
      cap.append(sprite(folder + '/unlit-' + letter + '.png', 'arrow-unlit'),
        sprite(folder + '/lit-' + letter + '.png', 'arrow-lit'));
    }
    art.append(sprite(`${base}-backframe.png`, 'arrow-backframe'), cap,
      sprite(`${base}-frontframe.png`, 'arrow-frontframe'));
    button.replaceChildren(art);
    return animateCap(cap, config, lit => { art.dataset.lit = String(lit); });
  }
  function mountKeycap(button, digit) {
    const base = 'assets/keycaps/keycap-1';
    const mask = document.createElement('span');
    mask.className = 'keycap-mask';
    const cap = document.createElement('span');
    cap.className = 'keycap-face';
    const label = document.createElement('span');
    label.className = 'keycap-label';
    const number = document.createElement('span');
    number.className = 'keycap-number';
    number.textContent = digit;
    label.append(number);
    if (digit !== '5' && digit !== '0') {
      const arrow = document.createElement('span');
      arrow.className = 'keycap-direction';
      arrow.setAttribute('aria-hidden', 'true');
      const angle = digit === '4' ? -90 : digit === '6' ? 90 : Number(digit) >= 7 ? 180 : 0;
      arrow.style.setProperty('--direction', angle + 'deg');
      label.append(arrow);
    }
    cap.append(sprite(base + '.png', 'keycap-art'), label);
    mask.append(cap);
    const highlight = document.createElement('span');
    highlight.className = 'keycap-highlight';
    button.append(sprite(base + '-slot.png', 'keycap-base'), mask, highlight);
    return animateCap(cap, BUTTON_CONFIG.keycaps);
  }
  function animateCap(cap, config, setLit) {
    let held = false;
    let keepPressed = false;
    let lastLit;
    return (lit, pressed) => {
      if (lastLit !== lit) {
        setLit?.(lit);
        lastLit = lit;
      }
      if (held === pressed) return;
      held = pressed;
      if (keepPressed) return;
      cap.classList.toggle('is-pressed', pressed);
      if (!pressed) return;

      // Even a tap that ends before the next frame needs time to show the press.
      keepPressed = true;
      requestAnimationFrame(() => {
        setTimeout(() => {
          keepPressed = false;
          cap.classList.toggle('is-pressed', held);
        }, config.minPressMs);
      });
    };
  }
  function mountLegacy(button, color) {
    const base = `assets/${color}`;
    const image = sprite(`${base}-default.webp`);
    for (const name of ['pressed', 'lit', 'lit-pressed']) sprite(`${base}-${name}.webp`);
    button.append(image);
    return (lit, pressed) => {
      // Start from the same artwork so the original colors cannot affect a uniform tint.
      const tint = faceTint();
      const source = tint ? 'assets/red' : base;
      image.style.setProperty('--legacy-button-color', tint);
      const name = lit ? (pressed ? 'lit-pressed' : 'lit') : (pressed ? 'pressed' : 'default');
      image.classList.toggle('legacy-button-lit', lit);
      if (!GRAPHICS_CONFIG.glowFor('buttons')) {
        const face = pressed ? "pressed" : "default";
        image.style.mask = lit ? `url(${source}-${face}.webp) center / contain no-repeat` : "none";
      } else image.style.mask = "none";
      image.src = `${source}-${name}.webp`;
    };
  }
  function render(state) {
    const pressed = state.holds.size > 0;
    const lit = state.lit || (menuFeedback && pressed);
    if (state.renderedLit === lit && state.renderedPressed === pressed) return;
    state.renderArt(lit, pressed);
    if (state.renderedPressed !== pressed) state.button.setAttribute('aria-pressed', String(pressed));
    state.renderedLit = lit;
    state.renderedPressed = pressed;
  }
  function press(state, id) {
    if (state.button.hidden || window.GameSession?.phase === 'recovering' || state.holds.has(id)) return;
    const wasHeld = state.holds.size > 0;
    state.holds.add(id);
    if (!wasHeld) {
      state.accepted = !inputGuard();
      state.cancelled = false;
    }
    render(state);
    if (!wasHeld) {
      GameAudio.press();
      // A press during a transition still gives feedback, but cannot act on release.
      if (state.accepted) {
        document.dispatchEvent(new CustomEvent('game-button-press', { detail: { color: state.color } }));
      }
    }
  }
  function release(state, id, cancelled = false) {
    if (!state.holds.delete(id)) return;
    if (cancelled) state.cancelled = true;
    render(state);
    if (!state.holds.size) {
      GameAudio.release();
      if (state.accepted) {
        state.accepted = false;
        document.dispatchEvent(new CustomEvent('game-button-release', {
          detail: { color: state.color, cancelled: state.cancelled }
        }));
      }
    }
  }
  function releaseAll() {
    for (const state of states.values()) for (const id of [...state.holds]) release(state, id, true);
  }
  const arrows = preset === 'arrows-v1';
  pad.dataset.preset = preset;
  if (arrows) {
    pad.style.setProperty('--arrow-press-distance', `${config.pressDistancePercent}%`);
    pad.style.setProperty('--arrow-press-duration', `${config.pressMs}ms`);
    pad.style.setProperty('--arrow-release-duration', `${config.releaseMs}ms`);
    // Sepia gives the grayscale art a warm base hue to rotate from.
    function updateFrameTheme(theme = ThemeManager.current) {
      const { buttonFrameHue = theme.deviceHue, buttonFrameSaturation = config.frameSaturation } = theme;
      pad.style.setProperty('--arrow-frame-brightness', theme.buttonFrameBrightness ?? config.frameBrightness);
      const tint = buttonFrameHue == null ? '' : `sepia(1) saturate(${buttonFrameSaturation}) hue-rotate(${buttonFrameHue - 45}deg)`;
      pad.style.setProperty('--arrow-frame-tint', tint);
    }
    updateFrameTheme();
    document.addEventListener('game-theme-change', event => updateFrameTheme(event.detail.theme));
  }
  if (!arrows) for (const event of ['glow-change', 'game-theme-change']) document.addEventListener(event, () => {
    for (const state of states.values()) {
      state.renderedLit = undefined;
      render(state);
    }
  });
  const digits = [...'1234567890'];
  const caps = BUTTON_CONFIG.keycaps;
  for (const [name, value] of Object.entries({
    distance: caps.pressDistancePercent + '%', press: caps.pressMs + 'ms', release: caps.releaseMs + 'ms'
  })) pad.style.setProperty('--keycap-' + name, value);
  for (const slot of [...config.order, ...digits]) {
    const digit = digits.includes(slot);
    const color = digit ? slot : arrows ? arrowColors[slot] : slot;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = digit ? 'game-button keycap' : 'game-button';
    button.hidden = digit;
    button.dataset.control = color;
    button.dataset.color = color;
    const label = arrows ? slot : color;
    button.setAttribute('aria-label', label[0].toUpperCase() + label.slice(1));
    button.setAttribute('aria-keyshortcuts', digit ? slot : shortcuts[color].join(' '));
    const renderArt = digit ? mountKeycap(button, slot) : arrows ? null : mountLegacy(button, color);
    const state = { color, button, renderArt, lit: false, accepted: false, holds: new Set() };
    states.set(color, state);
    if (renderArt) render(state);
    pad.append(button);
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      press(state, event.pointerId);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, event => release(state, event.pointerId, type !== 'pointerup'));
    }
    button.addEventListener('keydown', event => {
      if (![' ', 'Enter'].includes(event.key)) return;
      event.preventDefault();
      if (!event.repeat) press(state, `key:${event.key}`);
    });
    button.addEventListener('keyup', event => {
      if (![' ', 'Enter'].includes(event.key)) return;
      event.preventDefault();
      release(state, `key:${event.key}`);
    });
    button.addEventListener('blur', () => {
      release(state, 'key: ', true);
      release(state, 'key:Enter', true);
    });
    button.addEventListener('click', event => {
      // Pointer and keyboard events already provide press/release timing.
      if (event.detail !== 0) return;
      press(state, 'activation');
      release(state, 'activation');
    });
    button.addEventListener('contextmenu', event => event.preventDefault());
  }
  document.addEventListener('keydown', event => {
    const key = event.key.toLowerCase();
    const state = states.get(pad.hasAttribute('data-keypad') ? (numpadDigits[event.code] ?? key) : shortcutColors.get(key));
    if (!state || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.target?.isContentEditable || event.target?.closest?.('input, textarea, select')) return;
    event.preventDefault();
    if (!event.repeat) press(state, `shortcut:${event.code || key}`);
  });
  document.addEventListener('keyup', event => {
    const id = `shortcut:${event.code || event.key.toLowerCase()}`;
    for (const state of states.values()) release(state, id);
  });
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
  let faceListeners;
  let colors = config.order.map(slot => arrows ? arrowColors[slot] : slot);
  window.GameButtons = {
    get colorsInOrder() { return [...colors]; },
    label(color) { return states.get(color)?.button.getAttribute('aria-label'); },
    get isGamepad() { return document.documentElement.hasAttribute('data-gamepad'); },
    get gamepadOrder() { return this.isGamepad ? config.gamepadOrders[document.documentElement.dataset.buttonLayout] : null; },
    actionColor(color) { return this.isGamepad ? config.gamepadActions[color] : color; },
    toneColor(control) { return toneOrder[colors.indexOf(control)] ?? control; },
    setLayout(layout, colourOrder) {
      const paints = colourOrder.split('/').map(code => palette[code]);
      if (document.documentElement.dataset.buttonLayout === layout && pad.dataset.colours === colourOrder) return;
      pad.dataset.colours = colourOrder;
      document.documentElement.dataset.buttonLayout = layout;
      faceListeners?.abort();
      faceListeners = new AbortController();
      const gamepadOrder = arrows && config.gamepadOrders[layout];
      document.documentElement.toggleAttribute('data-gamepad', Boolean(gamepadOrder));
      const order = gamepadOrder || config.order;
      colors = order.map(slot => arrows ? arrowColors[slot] : slot);
      shortcutColors.clear();
      const keypadStart = states.get('1').button;
      order.forEach((slot, index) => {
        const color = colors[index];
        const state = states.get(color);
        const keys = [...shortcuts[color], 'ZXCV'[index]];
        for (const key of keys) shortcutColors.set(key.toLowerCase(), color);
        state.button.setAttribute('aria-keyshortcuts', keys.join(' '));
        if (arrows) {
          state.button.dataset.color = paints[index];
          state.renderArt = mountFace(state.button, slot, layout, faceListeners.signal);
          state.renderedLit = undefined;
          render(state);
        }
        if (pad.moveBefore) pad.moveBefore(state.button, keypadStart);
        else pad.insertBefore(state.button, keypadStart);
      });
      update();
    },
    setKeypad(enabled) {
      releaseAll();
      pad.toggleAttribute('data-keypad', enabled);
      for (const state of states.values()) state.button.hidden = digits.includes(state.color) !== enabled;
      update();
    },
    setLit(color, lit) { const state = states.get(color); if (state) { state.lit = lit; render(state); } },
    setMenuFeedback(enabled) { menuFeedback = enabled; states.forEach(render); },
    setInputGuard(guard) { inputGuard = guard; },
    releaseAll
  };
})();
