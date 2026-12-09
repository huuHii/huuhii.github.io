/* Track holds and lights independently of the artwork used to render them. */
(() => {
  const arrowColors = { left: 'red', down: 'yellow', up: 'blue', right: 'green' };
  const numpadDigits = {
    Numpad7: '1', Numpad8: '2', Numpad9: '3',
    Numpad4: '4', Numpad5: '5', Numpad6: '6',
    Numpad1: '7', Numpad2: '8', Numpad3: '9', Numpad0: '0'
  };
  const shortcuts = {
    red: ['ArrowLeft', 'A', 'Z'],
    yellow: ['ArrowDown', 'S', 'X'],
    blue: ['ArrowUp', 'W', 'C'],
    green: ['ArrowRight', 'D', 'V']
  };
  const shortcutColors = new Map(Object.entries(shortcuts).flatMap(([color, keys]) =>
    keys.map(key => [key.toLowerCase(), color])
  ));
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
  function mountArrows(button, direction) {
    const mirrored = direction === 'right';
    const base = `assets/arrow-buttons-v1/${mirrored ? 'left' : direction}`;
    const art = document.createElement('span');
    art.className = 'arrow-art';
    art.classList.toggle('is-mirrored', mirrored);
    art.setAttribute('aria-hidden', 'true');
    function updateFaceTheme() {
      const { deviceHue } = ThemeManager.current;
      const hue = deviceHue ?? config.buttonHue[direction];
      const tint = deviceHue === null ? 'grayscale(1)'
        : `hue-rotate(${hue}deg) saturate(${config.buttonSaturation[direction]})`;
      art.style.setProperty('--arrow-face-color', tint);
    }
    updateFaceTheme();
    document.addEventListener('game-theme-change', updateFaceTheme);
    const cap = document.createElement('span');
    cap.className = 'arrow-cap';
    const litFace = sprite(`${base}-button-lit.png`, 'arrow-lit');
    const updateMask = () => { litFace.style.mask = GRAPHICS_CONFIG.glowEnabled ? 'none' : `url(${base}-button.png) center bottom / contain no-repeat`; };
    updateMask();
    document.addEventListener('glow-change', updateMask);
    cap.append(sprite(`${base}-button.png`), litFace);
    art.append(sprite(`${base}-backframe.png`, 'arrow-backframe'), cap,
      sprite(`${base}-frontframe.png`, 'arrow-frontframe'));
    button.append(art);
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
      const name = lit ? (pressed ? 'lit-pressed' : 'lit') : (pressed ? 'pressed' : 'default');
      image.classList.toggle('legacy-button-lit', lit);
      if (!GRAPHICS_CONFIG.glowEnabled) {
        const face = pressed ? "pressed" : "default";
        image.style.mask = lit ? `url(${base}-${face}.webp) center / contain no-repeat` : "none";
      } else image.style.mask = "none";
      image.src = `${base}-${name}.webp`;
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
    pad.style.setProperty('--arrow-frame-brightness', config.frameBrightness);
    // Sepia gives the grayscale art a warm base hue to rotate from.
    function updateFrameTheme(theme = ThemeManager.current) {
      const { buttonFrameHue = theme.deviceHue } = theme;
      const tint = buttonFrameHue == null ? '' : `sepia(1) saturate(${config.frameSaturation}) hue-rotate(${buttonFrameHue - 45}deg)`;
      pad.style.setProperty('--arrow-frame-tint', tint);
    }
    updateFrameTheme();
    document.addEventListener('game-theme-change', event => updateFrameTheme(event.detail.theme));
  }
  if (!arrows) document.addEventListener('glow-change', () => {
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
    button.dataset.color = color;
    const label = arrows ? slot : color;
    button.setAttribute('aria-label', label[0].toUpperCase() + label.slice(1));
    button.setAttribute('aria-keyshortcuts', digit ? slot : shortcuts[color].join(' '));
    const renderArt = digit ? mountKeycap(button, slot) : arrows ? mountArrows(button, slot) : mountLegacy(button, color);
    const state = { color, button, renderArt, lit: false, accepted: false, holds: new Set() };
    states.set(color, state);
    render(state);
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
  window.GameButtons = {
    get colorsInOrder() { return [...states.keys()].filter(key => !digits.includes(key)); },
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
