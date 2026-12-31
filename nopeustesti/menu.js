(() => {
  const world = document.querySelector('.camera-menu-world');
  const viewport = world.parentElement;
  const screenLayer = viewport.querySelector('.camera-menu-screen');
  const customizeRows = { top: '.customize-coins', bottom: '.customize-nav', center: '.customize-details' };
  const screenRows = {
    home: { top: '.lobby-top, .screen-bottom-row[data-view="welcome"]', bottom: '.lobby-bottom' },
    characters: customizeRows,
    themes: customizeRows
  };
  const hud = document.querySelector('.game-hud-position');
  const footer = hud.querySelector('.screen-bottom-row');
  const lobbyControls = hud.querySelector('.lobby-controls');
  const lobbyBottom = lobbyControls.querySelector('.lobby-bottom');
  lobbyBottom.classList.add('lobby-actions');
  const runBar = hud.querySelector('.run-bar');
  const announcement = document.querySelector('.menu-announcement');
  const practiceSpeeds = PRACTICE_MENU.startingSpeeds;
  const paceMenus = {
    MARATHON: { title: 'MARATHON', caption: 'SELECT PACE', paces: MARATHON_RULES.paces },
    ENDURANCE: { title: 'ENDURANCE', caption: 'SELECT PACE', paces: ENDURANCE_RULES.paces }
  };
  const standbyIdleSeconds = 5;
  const directions = { 1: 'up', 2: 'up', 3: 'up', 4: 'left', 6: 'right',
    7: 'down', 8: 'down', 9: 'down', red: 'left', yellow: 'down', blue: 'up', green: 'right' };
  const panels = new Map();
  let view = 'home';
  let profileMode = false;
  let profileChoices, profileOptions, profileIndex;
  let nameEdit;
  let pendingNameEdit;
  let lockedUntil = 0;
  let settingsIndex = 0;
  let settingsTop = 0;
  const modeOptions = SETTINGS_MENU.rows.find(row => row.id === 'gameMode').options;
  // Keep the stored mode ID stable for existing preferences and leaderboards.
  const modeName = mode => mode === 'SPRINT' ? 'CLASSIC' : mode === 'REACTION' ? 'SPRINT' : mode;
  const livesSetting = mode => SETTINGS_MENU.rows.find(row => row.label === 'LIVES' && row.mode === mode);
  const scoreBoards = modeOptions.flatMap(mode => {
    if (mode === 'REACTION') {
      return SETTINGS_MENU.rows.find(row => row.id === 'sprintDistance').options
        .map(distance => ({ mode, lives: 0, pace: Number(distance) }));
    }
    const lives = livesSetting(mode)?.options.map(Number) ?? [0];
    const paces = paceMenus[mode]?.paces ?? [{}];
    return paces.flatMap(({ id: pace }) => lives.map(count => ({ mode, lives: count, pace })));
  });
  for (const lives of [2, 3]) {
    if (GameRecords.leaderboard('MARATHON', lives, 'legacy').length) {
      scoreBoards.push({ mode: 'MARATHON', lives, pace: 'legacy' });
    }
  }
  let scoreBoardIndex = 0;
  let themeIndex = Math.max(0, ThemeManager.themes.findIndex(theme => theme.id === ThemeManager.current.id));
  let settingsListObserver, settingsPitch, settingsScrollFrame;

  function fitSettingsList(viewport, rows, selected, revealAbove) {
    settingsListObserver?.disconnect();
    const up = element('span', 'list-scroll-arrow list-scroll-up');
    const down = element('span', 'list-scroll-arrow list-scroll-down');
    up.setAttribute('aria-hidden', 'true');
    down.setAttribute('aria-hidden', 'true');
    viewport.append(up, down);
    let fittedWidth, fittedHeight;
    function fit() {
      const { clientWidth, clientHeight } = viewport;
      if (!clientHeight) {
        fittedHeight = 0;
        return;
      }
      if (clientWidth === fittedWidth && clientHeight === fittedHeight) return;
      fittedWidth = clientWidth;
      fittedHeight = clientHeight;
      rows.forEach(row => { row.hidden = false; });
      const bounds = rows.map(row => row.getBoundingClientRect());
      settingsPitch = bounds[1].top - bounds[0].top;
      const windowBounds = viewport.getBoundingClientRect();
      const available = windowBounds.bottom - bounds[0].top;
      const fits = (start, end) => bounds[end].bottom - bounds[start].top <= available + 0.01;
      let top = Math.min(settingsTop, selected);
      while (top < selected && !fits(top, selected)) top++;
      if (!revealAbove && selected > top && selected + 1 < rows.length && !fits(top, selected + 1)) top++;
      while (top > 0 && fits(top - 1, rows.length - 1)) top--;
      let end = top;
      while (end + 1 < rows.length && fits(top, end + 1)) end++;
      rows.forEach((row, i) => { row.hidden = i < top || i > end; });
      up.hidden = top === 0;
      down.hidden = end === rows.length - 1;
      const hiddenHeight = bounds[top].top - bounds[0].top;
      function alignArrow(arrow, row) {
        arrow.dataset.row = row;
        const { top, height } = bounds[row];
        const center = top + height / 2 - hiddenHeight - windowBounds.top;
        arrow.style.top = `${100 * center / windowBounds.height}%`;
      }
      if (!up.hidden) alignArrow(up, top);
      if (!down.hidden) alignArrow(down, end);
      viewport.toggleAttribute('data-shared-arrow-row', top === end && !up.hidden && !down.hidden);
      settingsTop = top;
    }
    settingsListObserver = new ResizeObserver(fit);
    settingsListObserver.observe(viewport);
    fit();
  }
  let settingsIndicatorTimer;
  let settingsDescriptionTimer;
  let settingsConfirmed = false;
  const settingsSelections = new Map();
  const buttonLayout = SETTINGS_MENU.rows.find(row => row.id === 'buttonLayout');
  const buttonColours = SETTINGS_MENU.rows.find(row => row.id === 'buttonColours');
  let directionsFirst = false;
  function applyButtons() {
    const layout = settingsValue(buttonLayout);
    GameButtons.setLayout(layout, settingsValue(buttonColours));
    directionsFirst = GameButtons.gamepadOrder?.[2] === 'left';
  }
  const dimLights = SETTINGS_MENU.rows.find(row => row.id === 'dimLights');
  let practiceIndex;
  let speedMode = 'PRACTICE';
  const paceSelections = new Map();
  function readPreference(id) {
    return GameRecords.preference('settings.' + id);
  }
  function savePreference(id, value) {
    GameRecords.setPreference('settings.' + id, value);
  }
  function applyDimLights() {
    const brightness = DIM_LIGHTS.brightnessPercentByLevel[settingsValue(dimLights)];
    const darkness = 100 - brightness;
    const unlitBrightness = 100 - darkness * DIM_LIGHTS.unlitButtonDarknessPercent / 100;
    const frameBrightness = 100 - darkness * DIM_LIGHTS.screenFrameDarknessPercent / 100;
    const style = document.documentElement.style;
    style.setProperty('--shell-brightness', `${brightness}%`);
    // Paint the shade with the shell texture to avoid filtering the full viewport.
    const shade = `rgb(0 0 0 / ${darkness}%)`;
    style.setProperty('--shell-shade', darkness ? `linear-gradient(${shade}, ${shade}),` : '');
    style.setProperty('--unlit-button-brightness', `${unlitBrightness}%`);
    style.setProperty('--screen-frame-brightness', `${frameBrightness}%`);
    document.dispatchEvent(new Event('dim-lights-change'));
  }
  function loadSettings() {
    settingsSelections.clear();
    for (const setting of SETTINGS_MENU.rows) {
      const saved = readPreference(setting.id);
      if (setting.type === 'choice') {
        let value = saved;
        if (setting === buttonLayout) {
          value = saved === 'GAMEPAD' ? setting.defaultValue : saved?.replace(/\bB\b/, 'O').replace(/\bA\b/, 'X');
        }
        const index = setting.options.indexOf(value ?? setting.defaultValue);
        if (index >= 0) settingsSelections.set(setting, index);
      } else if (setting.type === 'level' && saved !== null) {
        const level = Number(saved);
        if (Number.isInteger(level) && level >= 0 && level <= setting.max) settingsSelections.set(setting, level);
      } else if (setting.type === 'toggle' && (saved === 'true' || saved === 'false')) {
        settingsSelections.set(setting, saved === 'true');
      }
    }
    applyButtons();
    applyDimLights();
    const glow = SETTINGS_MENU.rows.find(row => row.id === 'glow');
    if (['0', '1'].includes(glowOverride)) settingsSelections.set(glow, glowOverride === '1');
    const savedPracticeIndex = practiceSpeeds.map(String).indexOf(readPreference('practiceSpeed'));
    practiceIndex = savedPracticeIndex >= 0 ? savedPracticeIndex : Math.max(0, practiceSpeeds.indexOf(PRACTICE_MENU.initialSpeed));
    for (const [mode, { paces }] of Object.entries(paceMenus)) {
      paceSelections.set(mode, Math.max(0, paces.findIndex(pace => pace.id === readPreference(mode + '.pace'))));
    }
  }
  loadSettings();
  let activeHold;
  let startingUp = true;
  const menuHolds = {
    home: {
      right: {
        label: LOBBY_UI.practiceHoldLabel,
        duration: PRACTICE_MENU.holdMs,
        tap(navigateTo) {
          if (paceMenus[GameMenu.gameMode]) openSpeedMenu(GameMenu.gameMode, navigateTo);
          else document.dispatchEvent(new CustomEvent('game-start-request'));
        },
        hold: navigateTo => openSpeedMenu('PRACTICE', navigateTo)
      }
    }
  };
  const runners = CHARACTERS_MENU.options;
  const ownsRunner = id => id === CHARACTERS_MENU.defaultId || GameRecords.ownsRunner(id);
  function profileRunnerIndex() {
    const id = GameRecords.preference('runner');
    const selected = ownsRunner(id) ? runners.findIndex(runner => runner.id === id) : -1;
    return selected >= 0 ? selected : Math.max(0, runners.findIndex(runner => runner.id === CHARACTERS_MENU.defaultId));
  }
  let runnerIndex = profileRunnerIndex();

  function element(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = String(value);
    return node;
  }
  function icon(name) {
    const node = element('span', `led-icon ${name}`);
    node.setAttribute('aria-hidden', 'true');
    return node;
  }
  function livesLabel(lives) {
    const label = element('span', 'lives-label');
    const hearts = element('span', 'game-hearts');
    for (let i = 0; i < lives; i++) hearts.append(icon('led-heart'));
    label.append(hearts, element('span', '', `${lives} ${lives === 1 ? 'LIFE' : 'LIVES'}`));
    return label;
  }
  function arrow(direction) {
    const shell = element('span', 'camera-arrow');
    shell.dataset.arrow = direction;
    shell.append(icon(`led-arrow led-arrow-${direction}`));
    return shell;
  }
  // Trace each binary PNG once. SVG snaps the edges to the display pixel grid
  // even when the responsive HUD gives the icon a fractional size.
  const symbolArt = new Map();
  async function traceSymbol(src) {
    const image = new Image();
    image.src = src;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, width, height).data;
    let path = '';
    for (let y = 0; y < height; y++) {
      let start = -1;
      for (let x = 0; x <= width; x++) {
        if (x < width && pixels[(y * width + x) * 4 + 3] >= 128) {
          if (start < 0) start = x;
        } else if (start >= 0) {
          path += `M${start} ${y}H${x}v1H${start}Z`;
          start = -1;
        }
      }
    }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const shape = document.createElementNS(svg.namespaceURI, 'path');
    shape.setAttribute('d', path);
    svg.append(shape);
    return svg;
  }
  function menuSymbol(asset) {
    const node = icon('lobby-symbol');
    const src = `assets/ui/${asset}.png`;
    node.style.setProperty('--symbol', `url("${src}")`);
    // Keep the PNG mask when local file permissions prevent canvas reads.
    if (!symbolArt.has(src)) symbolArt.set(src, traceSymbol(src).catch(() => null));
    symbolArt.get(src).then(svg => {
      if (svg) node.append(svg.cloneNode(true));
    });
    return node;
  }
  function iconHint(direction, label, asset) {
    const node = element('span', 'camera-hint corner-icon');
    const ring = element('span', 'camera-arrow');
    ring.dataset.arrow = direction;
    ring.append(menuSymbol(asset));
    const words = element('span', 'camera-hint-label', label);
    node.append(...(direction === 'right' ? [words, ring] : [ring, words]));
    return node;
  }
  const homeHint = direction => iconHint(direction, 'MENU', 'home-icon1');
  function hint(direction, label, right = direction === 'right') {
    const node = element('span', 'camera-hint');
    const words = element('span', 'camera-hint-label', label);
    node.append(...(right ? [words, arrow(direction)] : [arrow(direction), words]));
    return node;
  }
  function verticalHint(label, makeArrow = arrow) {
    const upFirst = GameButtons.gamepadOrder?.[0] === 'up';
    const node = element('span', 'camera-hint');
    node.append(makeArrow(upFirst ? 'up' : 'down'), element('span', 'camera-hint-label', label),
      makeArrow(upFirst ? 'down' : 'up'));
    return node;
  }
  function browseHint(makeArrow) {
    const node = verticalHint('BROWSE', makeArrow);
    node.classList.add('browse-hint');
    return node;
  }
  function inlineArrow(before, after) {
    const node = element('span', 'camera-hint');
    node.append(element('span', '', before), arrow('right'), element('span', '', after));
    return node;
  }
  function actionButton(content, action, label) {
    const button = element('button', 'led-action');
    button.type = 'button';
    button.append(content);
    if (label) button.setAttribute('aria-label', label);
    button.addEventListener('click', event => {
      const before = view;
      action(event);
      if (view === before && !MenuCamera.moving) GameAudio.menuEffect('tick');
    });
    return button;
  }
  let edgeFitFrame;
  function scheduleEdgeFit() {
    if (edgeFitFrame !== undefined) return;
    edgeFitFrame = requestAnimationFrame(() => {
      edgeFitFrame = undefined;
      for (const row of viewport.querySelectorAll('.menu-edge-row')) {
        const width = row.clientWidth;
        if (!width) continue;
        const items = [...row.children];
        const centered = row.dataset.edgeLayout === 'centered';
        const gaps = width * Number.parseFloat(row.style.getPropertyValue('--edge-item-gap')) / 100 *
          (centered ? 2 : Math.max(0, items.length - 1));
        function fits(scale) {
          row.style.setProperty('--edge-font-scale', scale);
          const widths = items.map(item => Number.parseFloat(getComputedStyle(item).width));
          if (centered) {
            if (widths.length === 1) widths.unshift(0);
            const [left = 0, middle, right = 0] = widths;
            return 2 * Math.max(left, right) + middle + gaps <= width;
          }
          return widths.reduce((total, item) => total + item, gaps) <= width;
        }
        if (!fits(1)) {
          let low = 0;
          let high = 1;
          for (let step = 0; step < 9; step++) {
            const scale = (low + high) / 2;
            if (fits(scale)) low = scale;
            else high = scale;
          }
          row.style.setProperty('--edge-font-scale', low);
        }
        if (row === lobbyBottom) {
          // Measure the spread layout independently of the current animation.
          const positions = items.map(item => item.offsetLeft);
          items.forEach((item, index) => {
            item.style.setProperty('--packed-x', `${-positions[index]}px`);
          });
          row.setAttribute('data-fitted', '');
        }
      }
    });
  }
  new ResizeObserver(scheduleEdgeFit).observe(viewport);
  document.fonts.ready.then(scheduleEdgeFit);

  function setEdgeItems(row, items, { edgeLayout, edgeItemGap = LOBBY_UI.edgeItemGap } = {}) {
    row.classList.add('menu-edge-row');
    row.style.setProperty('--edge-item-gap', `${edgeItemGap}%`);
    if (row !== lobbyBottom && directionsFirst && items.length > 1) {
      // Keep paired prompts (Browse, Adjust) together as one item.
      const vertical = items.filter(item => item.querySelector('[data-arrow="down"], [data-arrow="up"]'));
      const letters = items.filter(item => item.querySelector('[data-arrow="left"], [data-arrow="right"]'));
      if (letters.length && vertical.length && vertical.length + letters.length === items.length) {
        if (GameButtons.gamepadOrder[0] === 'up') vertical.reverse();
        items = [...vertical, ...letters];
        if (items.length < 4) edgeLayout = letters.length === 2 ? 'pair-right' : 'pair-left';
      }
    }
    row.dataset.edgeLayout = edgeLayout ?? (items.length === 3 ? 'centered' : 'spread');
    row.replaceChildren(...items);
    scheduleEdgeFit();
  }
  function panel(id, config) {
    const section = element('section', 'camera-panel');
    section.hidden = true;
    section.inert = true;
    section.dataset.menu = id;
    section.setAttribute('aria-label', config.title || (id === 'characters' ? 'Choose a runner' : id));
    section.setAttribute('aria-hidden', 'true');
    if (screenRows[id]) screenLayer.append(section);
    else {
      MenuCamera.place(section, id);
      world.append(section);
    }
    panels.set(id, section);
    return section;
  }
  const settingsPanel = panel('settings', SETTINGS_MENU);
  settingsPanel.style.setProperty('--settings-top-padding', SETTINGS_MENU.topPadding);
  settingsPanel.style.setProperty('--settings-title-gap', SETTINGS_MENU.titleGap);
  settingsPanel.style.setProperty('--settings-title-font-size', SETTINGS_MENU.titleFontSize);
  settingsPanel.style.setProperty('--settings-item-gap', SETTINGS_MENU.itemGap);
  settingsPanel.style.setProperty('--settings-item-font-size', SETTINGS_MENU.itemFontSize);
  settingsPanel.style.setProperty('--settings-indicator-blink', `${SETTINGS_MENU.indicatorBlinkMs}ms`);
  settingsPanel.style.setProperty('--settings-description-scroll', `${SETTINGS_MENU.descriptionScrollMs}ms`);
  panel('characters', CHARACTERS_MENU);
  panel('themes', { title: 'THEME SELECT' });
  for (const [id, config] of [['characters', CUSTOMIZE_CONFIG.runner], ['themes', CUSTOMIZE_CONFIG.themes]]) {
    const target = panels.get(id);
    target.style.setProperty('--customize-padding', config.padding);
    target.style.setProperty('--customize-coin-top', CUSTOMIZE_CONFIG.coin.top);
    target.style.setProperty('--customize-coin-left', CUSTOMIZE_CONFIG.coin.left);
    target.style.setProperty('--customize-coin-size', CUSTOMIZE_CONFIG.coin.fontSize);
    target.style.setProperty('--customize-coin-icon-size', CUSTOMIZE_CONFIG.coin.iconSize);
    target.style.setProperty('--customize-coin-gap', CUSTOMIZE_CONFIG.coin.gap);
    target.style.setProperty('--customize-name-size', config.nameSize);
    if (config.descriptionSize) target.style.setProperty('--customize-description-size', config.descriptionSize);
    if (config.priceSize) target.style.setProperty('--customize-price-size', config.priceSize);
    if (config.detailsTop) target.style.setProperty('--customize-details-top', config.detailsTop);
    target.style.setProperty('--customize-details-gap', config.detailsGap);
    if (config.detailSize) target.style.setProperty('--customize-detail-size', config.detailSize);
    if (config.detailTop) target.style.setProperty('--customize-detail-top', config.detailTop);
  }
  panel('highscores', HIGHSCORES_MENU);
  panel('statistics', STATISTICS_MENU);
  panel('practice', PRACTICE_MENU);

  function drawPanel(id, config, content, hints, counter = '') {
    const target = panels.get(id);
    const header = element('header', 'camera-panel-heading');
    const label = element('div');
    const counterAtEnd = id === 'settings' || config.caption;
    if (id !== 'settings') {
      if (config.caption) label.append(element('p', 'camera-caption', config.caption));
      else if (counter) label.append(element('p', 'camera-caption camera-counter', counter));
    }
    const title = element('h2');
    title.append(config.title);
    label.append(title);
    if (config.subtitle) label.append(config.subtitle);
    header.append(label);
    if (counterAtEnd && counter) header.append(element('span', 'camera-caption camera-counter', counter));
    const nav = element('div', 'camera-panel-nav');
    setEdgeItems(nav, hints, config);
    target.replaceChildren(header, content, nav);
  }
  function selectPanel(active, incoming) {
    function update(name, panel) {
      panel.hidden = name !== active && name !== incoming;
      panel.inert = name !== active || incoming !== undefined;
      panel.setAttribute('aria-hidden', String(panel.inert));
    }
    for (const [name, panel] of panels) update(name, panel);
    update('home', hud);
  }
  const number = new Intl.NumberFormat();
  const average = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
  const date = new Intl.DateTimeFormat('en-GB', HIGHSCORES_MENU.dateFormat);
  const counter = (index, total) => `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;

  function settingsLabel(setting) {
    const value = settingsValue(setting);
    return setting.id === 'gameMode' ? modeName(value) : value;
  }
  function settingsValue(setting) {
    if (setting.type === 'placeholder') return '—';
    if (setting.type === 'toggle') return (settingsSelections.get(setting) ?? setting.defaultOn) ? 'ON' : 'OFF';
    if (setting.type === 'choice') return setting.options[settingsSelections.get(setting) ?? 0];
    if (setting.type === 'level') return settingsSelections.get(setting) ?? setting.defaultValue ?? setting.max;
    if (setting.type === 'confirm') return settingsConfirmed ? setting.confirmed : 'HOLD TO CONFIRM';
    if (setting.type === 'rename') return 'PRESS TO RENAME';
    return GameAudio.getVolume(setting.channel) || 'OFF';
  }

  function lightSettingsIndicators() {
    clearTimeout(settingsIndicatorTimer);
    settingsPanel.setAttribute('data-indicators-lit', '');
    settingsIndicatorTimer = setTimeout(() => {
      settingsPanel.removeAttribute('data-indicators-lit');
    }, SETTINGS_MENU.indicatorLitMs);
  }

  function scheduleSettingsDescription() {
    clearTimeout(settingsDescriptionTimer);
    const description = settingsPanel.querySelector('.settings-description');
    if (!description) return;
    settingsDescriptionTimer = setTimeout(() => {
      description.closest('.camera-list-row').setAttribute('data-show-description', '');
    }, SETTINGS_MENU.descriptionDelayMs);
  }

  function visibleSettings() {
    return SETTINGS_MENU.rows.filter(row => !row.mode || row.mode === GameMenu.gameMode);
  }

  function drawSettings(revealAbove = false) {
    const rows = visibleSettings();
    const viewport = element('div', 'menu-list-window');
    const list = element('ul', 'settings-menu-list');
    viewport.append(list);
    rows.forEach((setting, index) => {
      const selected = settingsIndex === index;
      const row = element('li', 'camera-list-row');
      if (selected) row.setAttribute('aria-current', 'true');
      const label = element('span', 'camera-row-label');
      label.append(element('span', 'settings-row-name', setting.label));
      row.append(label);
      if (selected && setting.description) {
        const description = element('span', 'settings-description');
        const track = element('span', 'settings-description-track', setting.description);
        track.addEventListener('animationend', () => {
          if (!row.isConnected || !row.hasAttribute('data-show-description')) return;
          row.removeAttribute('data-show-description');
          scheduleSettingsDescription();
        });
        description.append(track);
        label.append(description);
      }
      const value = settingsLabel(setting);
      const adjustable = !['rename', 'confirm', 'placeholder'].includes(setting.type);
      const valueArrow = (direction, position) => {
        const node = element('span', `settings-value-arrow settings-value-arrow-${position}`);
        node.dataset.settingAdjust = direction;
        return node;
      };
      if (selected && adjustable) row.append(valueArrow('left', 'start'), valueArrow('right', 'end'));
      if (setting.type === 'rename' && selected && nameEdit?.kind === 'rename') {
        row.append(nameEdit.input);
      } else if (setting.type !== 'rename' && setting.type !== 'confirm') {
        const valueGroup = element('span', 'settings-value-group');
        if (selected && adjustable) valueGroup.append(valueArrow('left', 'value'));
        const meterMax = setting.channel ? GAME_AUDIO.maxVolume : setting.max;
        if (meterMax) {
          const meter = element('span', 'settings-meter');
          meter.setAttribute('aria-hidden', 'true');
          for (let i = 0; i < meterMax; i++) {
            meter.append(element('span', i < value ? 'is-filled' : ''));
          }
          valueGroup.append(meter);
        }
        valueGroup.append(element('span', 'camera-row-value', value));
        row.append(valueGroup);
      }
      list.append(row);
    });
    const vertical = verticalHint(settingsIndex === 0 ? 'NAVIGATE/MENU' : 'NAVIGATE');
    const hints = [vertical];
    const selectedType = rows[settingsIndex].type;
    if (nameEdit?.kind === 'rename') {
      const apply = actionButton(hint('right', 'APPLY'), applyNameEdit);
      hints.splice(0, 1, actionButton(hint('left', 'CANCEL'), cancelNameEdit), apply);
    } else if (selectedType === 'rename') {
      hints.push(actionButton(inlineArrow('PRESS', 'TO RENAME'), () => {
        if (canEditMenu()) startNameEdit('rename');
      }));
    } else if (selectedType === 'confirm') {
      if (settingsConfirmed) {
        const result = element('span', 'camera-hint', rows[settingsIndex].confirmed);
        result.append(icon('led-check'));
        hints.push(result);
      } else {
        hints.push(inlineArrow('HOLD', 'TO CONFIRM'));
      }
    } else if (selectedType !== 'placeholder') {
      const adjust = hint('right', 'ADJUST');
      adjust.prepend(arrow('left'));
      hints.unshift(adjust);
    }
    const config = hints.includes(vertical) && !['rename', 'confirm'].includes(selectedType)
      ? { ...SETTINGS_MENU, edgeLayout: directionsFirst ? 'start' : 'centered' }
      : SETTINGS_MENU;
    drawPanel('settings', config, viewport, hints, counter(settingsIndex, rows.length));
    fitSettingsList(viewport, [...list.children], settingsIndex, revealAbove);
    if (view === 'settings') scheduleSettingsDescription();
  }

  const customizeCoins = () => {
    const balance = formatCoins(GameRecords.coins);
    const wrap = element('span', 'customize-coins');
    wrap.setAttribute('aria-label', `Coins ${balance}`);
    wrap.append(icon('hud-coin'), element('span', '', balance));
    return wrap;
  };
  function appendPrice(details, amount, isFree) {
    const price = element('div', 'customize-price');
    price.append(icon('hud-coin'), element('span', '', isFree ? 'FREE' : amount));
    details.append(price);
  }

  function addCarouselArrows(content) {
    for (const side of ['left', 'right']) {
      const edge = element('span', 'runner-arrow runner-edge');
      edge.dataset.side = side;
      edge.dataset.edge = side;
      content.append(edge);
    }
  }

  let revealQueue = [];
  const availableRunner = id => id === CHARACTERS_MENU.defaultId || GameRecords.discoveredRunner(id);
  const canBuy = id => availableRunner(id) && !ownsRunner(id);

  function runnerLabel(runner) {
    return availableRunner(runner.id) ? runner.name : '?';
  }

  function runnerDescription(runner) {
    if (availableRunner(runner.id)) return runner.description || '';
    const { taps, rarity } = runner.milestone;
    return rarity === 'rare' ? `Sometimes spotted at ${taps} taps.` : `Reach ${taps} taps to unlock.`;
  }

  function drawCharacters() {
    const runner = runners[runnerIndex];
    const target = panels.get('characters');
    const content = element('div', 'customize-content customize-runner-content');
    const details = element('div', 'customize-details');
    if (revealQueue.length) {
      content.append(details);
      target.replaceChildren(content);
      return;
    }
    details.append(
      element('h2', 'customize-name', runnerLabel(runner)),
      element('p', 'customize-description', runnerDescription(runner)));
    content.append(customizeCoins(), details);
    addCarouselArrows(content);
    const nav = element('div', 'camera-panel-nav customize-nav runner-customize-nav');
    const themeHint = iconHint('left', 'THEME', 'gamepad-icon');
    const amount = formatCoins(runner.price);
    const buy = canBuy(runner.id);
    if (buy) appendPrice(details, amount, false);
    setEdgeItems(nav, [themeHint, buy && GameRecords.coins >= runner.price
      ? hint('right', `BUY (${amount})`, !directionsFirst)
      : homeHint('right')]);
    target.replaceChildren(content, nav);
    target.dataset.runnerLocked = String(!availableRunner(runner.id));
  }

  const themes = ThemeManager.themes;
  const themePitch = .29;
  const themeTop = parseFloat(CUSTOMIZE_CONFIG.themes.detailsTop) / 100;
  const inThemeRow = (y, padding = 0) => y >= themeTop + .01 - padding && y <= themeTop + .40 + padding;
  const themeNames = themes.map(makeNameOption);
  function makeNameOption({ name }) {
    const node = element('span', 'theme-option', name);
    // Reserve room for both neighbors even for the longest names.
    node.style.fontSize = `min(1em, ${52 / name.length}cqw)`;
    return node;
  }
  function positionNames(nodes, position, selected) {
    nodes.forEach((node, index) => {
      const distance = index - position;
      const depth = Math.abs(distance);
      node.hidden = depth >= 2.5;
      if (node.hidden) return;
      // Project each slot onto an ellipse, with the closest name lowest on screen.
      const angle = distance * 2 * Math.PI / 5;
      const front = Math.cos(angle);
      const scale = .35 + .65 * Math.max(0, front) ** 1.4;
      node.style.left = `${50 + Math.sin(angle) * 32}%`;
      node.style.top = `${43 + 33 * front}%`;
      node.style.transform = `translate(-50%, -50%) scale(${scale})`;
      node.style.opacity = Math.min(.62 + .38 * front, (2.5 - depth) * .64);
      node.style.zIndex = Math.round(100 * (1 + front));
      node.setAttribute('aria-hidden', String(index !== selected));
    });
  }

  function drawThemes() {
    const theme = themes[themeIndex];
    const content = element('div', 'customize-content customize-theme-content');
    const details = element('div', 'customize-details');
    const names = element('h2', 'customize-name theme-names');
    names.append(...themeNames);
    positionNames(themeNames, carouselPosition, themeIndex);
    details.append(names);
    addCarouselArrows(content);
    content.append(customizeCoins(), details);
    const owned = ThemeManager.owns(theme);
    const amount = formatCoins(theme.price);
    if (!owned) appendPrice(details, amount, theme.price === 0);
    const nav = element('div', 'camera-panel-nav customize-nav theme-customize-nav');
    setEdgeItems(nav, [homeHint('left'),
      owned ? iconHint('right', 'RUNNER', 'snail-icon') :
        hint('right', theme.price > GameRecords.coins ? 'NOT ENOUGH COINS' : `BUY (${amount})`, !directionsFirst)]);
    const target = panels.get('themes');
    target.removeAttribute('data-spinning');
    target.replaceChildren(content, nav);
    target.dataset.themeId = theme.id;
    target.dataset.themeLocked = String(!owned);
  }

  let carouselPosition = runnerIndex;
  let carouselFrame, carouselGoal, draggingNames = false;
  function clampCarousel(position) {
    const count = profileMode ? profileChoices.length : view === 'themes' ? themes.length : runners.length;
    return Math.max(0, Math.min(count - 1, position));
  }
  function moveCarousel(position, ticks = false) {
    carouselPosition = clampCarousel(position);
    const next = Math.round(carouselPosition);
    if (profileMode) {
      if (ticks && next !== profileIndex) GameAudio.menuEffect('tick');
      profileIndex = next;
      positionNames(profileOptions, carouselPosition, profileIndex);
      return;
    }
    if (view === 'themes') {
      if (ticks && next !== themeIndex) GameAudio.menuEffect('tick');
      themeIndex = next;
      positionNames(themeNames, carouselPosition, themeIndex);
      return;
    }
    Platformer.movePreview(carouselPosition, next);
    if (next === runnerIndex) return;
    if (ticks) GameAudio.menuEffect('tick');
    runnerIndex = next;
    drawCharacters();
  }

  function stopCarousel() {
    cancelAnimationFrame(carouselFrame);
    carouselGoal = undefined;
    return carouselPosition;
  }

  function settleCarousel(goal, duration = CHARACTERS_MENU.carousel.durationMs, ticks = true) {
    goal = clampCarousel(goal);
    const from = stopCarousel();
    if (goal === from) duration = 0;
    if (view === 'themes') panels.get('themes').setAttribute('data-spinning', '');
    const started = performance.now();
    carouselGoal = goal;
    function frame() {
      const t = MenuCamera.reducedMotion || duration <= 0 ? 1 : Math.min(1, (performance.now() - started) / duration);
      moveCarousel(goal + (from - goal) * (1 - t) ** 3, ticks);
      if (t < 1) carouselFrame = requestAnimationFrame(frame);
      else {
        carouselGoal = undefined;
        if (profileMode) announcement.textContent = profileChoices[profileIndex].name;
        else if (view === 'themes') {
          const theme = themes[themeIndex];
          if (theme !== ThemeManager.current) {
            ThemeManager.select(theme.id);
            Platformer.invalidate();
          }
          drawThemes();
          announcement.textContent = theme.name;
        } else if (!revealQueue.length) announcement.textContent = runnerLabel(runners[runnerIndex]);
      }
    }
    frame();
  }

  function animateReveal(duration, draw) {
    return new Promise(resolve => {
      const start = performance.now();
      function frame(now) {
        const progress = MenuCamera.reducedMotion ? 1 : Math.min(1, Math.max(0, now - start) / duration);
        draw(progress);
        if (progress === 1) resolve();
        else requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
  }

  async function playReveals() {
    const panel = panels.get('characters');
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const reduced = MenuCamera.reducedMotion;
    for (const id of revealQueue) {
      const index = runners.findIndex(r => r.id === id);
      if (runnerIndex !== index) {
        await animateReveal(640, t => Platformer.slideReveal(runnerIndex, index, (1 - Math.cos(Math.PI * t)) / 2));
        moveCarousel(index);
        Platformer.revealPreview(0, true);
      }
      await wait(420);
      const runner = runners[index];
      const details = panel.querySelector('.customize-details');
      const title = runner.name + ' unlocked';
      announcement.textContent = title;
      details.append(element('h2', 'customize-name', title),
        element('p', 'customize-description', 'Now available for coins.'));
      details.firstChild.style.fontSize = 'min(var(--customize-name-size), 6.5cqw)';
      if (!reduced) details.animate([{ opacity: 0, transform: 'translateY(25%)' },
        { opacity: 1, transform: 'translateY(0)' }], { duration: 350, easing: 'ease-out' });
      GameAudio.effect('unlockHighscore');
      await animateReveal(650, progress => Platformer.revealPreview(progress, true));
      await wait(reduced ? 1650 : 1350);
      details.replaceChildren();
    }
    Platformer.revealPreview(0, false);
    revealQueue = [];
    drawCharacters();
    if (!reduced) panel.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }],
      { duration: 380, easing: 'ease-out' });
  }

  function stepCarousel(step, ticks = true) {
    settleCarousel((carouselGoal ?? Math.round(carouselPosition)) + step, CHARACTERS_MENU.carousel.durationMs, ticks);
  }

  function carouselStep(direction) {
    const upFirst = GameButtons.gamepadOrder?.[0] === 'up';
    return (direction === 'up') !== upFirst ? 1 : -1;
  }

  function drawHighscores() {
    const { mode, lives, pace } = scoreBoards[scoreBoardIndex];
    const sprint = mode === 'REACTION';
    const entries = GameRecords.leaderboard(mode, lives, pace);
    const players = new Set(entries.filter(entry => entry.profile).map(entry => entry.profileId ?? entry.profile));
    const ranking = players.size > 1 ? `TOP ${players.size}` : HIGHSCORES_MENU.title;
    const title = element('span', 'scores-heading');
    title.append(modeName(mode), `: ${ranking}`);
    const subtitle = element('p', 'scores-subtitle');
    const paceTitle = boardPaceTitle(mode, pace);
    if (paceTitle) subtitle.append(paceTitle, lives ? ' · ' : '');
    if (lives) subtitle.append(livesLabel(lives));

    const content = element('div', 'scores-viewport');
    content.tabIndex = 0;
    content.setAttribute('aria-label', 'Scrollable highscores');
    let scoreScrollTarget;
    if (!entries.length) {
      content.append(element('p', 'records-empty', 'NO RUNS ON RECORD'));
    } else {
      const table = element('table', 'scores-table');
      table.classList.toggle('sprint-times', sprint);
      table.setAttribute('aria-label', 'Local highscore entries');
      const columns = table.createTHead().insertRow();
      for (const label of ['#', 'PROFILE', sprint ? 'TIME' : 'SCORE', 'DATE']) {
        const heading = element('th', '', label);
        heading.scope = 'col';
        columns.append(heading);
      }
      const rows = table.createTBody();
      entries.forEach((entry, index) => {
        const row = rows.insertRow();
        const player = element('td');
        const name = element('span', 'scores-player', entry.profile ?? '—');
        if (entry.profileId === GameRecords.activeProfileId) {
          row.classList.add('scores-active-profile');
          const marker = element('span', 'lobby-profile-icon');
          marker.setAttribute('role', 'img');
          marker.setAttribute('aria-label', 'Current profile');
          player.append(marker);
        }
        player.append(name);
        row.append(element('td', '', index + 1), player, element('td', '', sprint ? formatSprintTime(entry.timeMs) : number.format(entry.score)),
          element('td', '', entry.date ? date.format(new Date(entry.date)) : '—'));
      });
      content.append(table);
    }
    const stats = actionButton(iconHint('up', 'STATS', 'stats-icon'), () => screenNavigate('up'));
    const upFirst = GameButtons.gamepadOrder?.[0] === 'up';
    const home = actionButton(homeHint(upFirst ? 'right' : 'down'), () => screenNavigate('down'));
    drawPanel('highscores', { title, subtitle, edgeLayout: 'start' }, content,
      upFirst ? [stats, home] : [home, stats]);
    // Center the best matching score in the rows below the sticky header.
    const active = content.querySelector('.scores-active-profile');
    if (active && content.scrollHeight > content.clientHeight) {
      const header = content.querySelector('thead').offsetHeight;
      const center = active.getBoundingClientRect().top - content.getBoundingClientRect().top + active.offsetHeight / 2;
      content.scrollTop = center - (content.clientHeight + header) / 2;
      scoreScrollTarget = content.scrollTop;
    }
    let row = 0;
    content.addEventListener('scroll', () => {
      const height = content.querySelector('tbody tr')?.offsetHeight;
      if (!height) return;
      const next = Math.round(content.scrollTop / height);
      if (next !== row && content.scrollTop !== scoreScrollTarget) GameAudio.menuEffect('scoreTick');
      scoreScrollTarget = undefined;
      row = next;
    });
  }
  function changeScoreBoard(step) {
    if (view !== 'highscores' || blocksInput()) return;
    scoreBoardIndex = (scoreBoardIndex + step + scoreBoards.length) % scoreBoards.length;
    drawHighscores();
    const { mode, lives, pace } = scoreBoards[scoreBoardIndex];
    announcement.textContent = [modeName(mode), boardPaceTitle(mode, pace), lives && livesLabel(lives).textContent]
      .filter(Boolean).join(', ');
  }

  function boardPaceTitle(mode, pace) {
    if (mode === 'REACTION') return pace + ' TAPS';
    return pace === 'legacy' ? 'LEGACY RECORDS' : paceMenus[mode]?.paces.find(option => option.id === pace)?.title;
  }

  function duration(ms) {
    const seconds = Math.floor(ms / 1000);
    const fields = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
    return fields.map(value => String(value).padStart(2, '0')).join(':');
  }
  function drawStatistics() {
    const stats = GameRecords.statistics;
    const list = element('dl', 'stats-menu-grid');
    for (const { label, key, format } of STATISTICS_MENU.rows) {
      const value = stats[key];
      const card = element('div', 'camera-stat');
      const amount = element('dd', '',
        format === 'time' ? duration(value) : format === 'average' ? average.format(value)
          : format === 'coins' ? formatCoins(value) : number.format(value)
      );
      if (format === 'coins') {
        amount.classList.add('camera-stat-coins');
        amount.prepend(icon('hud-coin'));
      }
      card.append(element('dt', '', label), amount);
      list.append(card);
    }
    const scores = iconHint('down', 'HIGHSCORES', 'podium-icon');
    const menu = homeHint('right');
    drawPanel('statistics', STATISTICS_MENU, list, [scores, menu]);
  }

  function selectedPace(mode) {
    return paceMenus[mode]?.paces[paceSelections.get(mode)];
  }

  function previewBpm() {
    return selectedPace(speedMode)?.bpm ?? GameRules.bpmAt(practiceSpeeds[practiceIndex]);
  }

  function openSpeedMenu(mode, navigateTo) {
    speedMode = mode;
    navigateTo('practice');
  }

  function drawSpeedMenu() {
    const config = paceMenus[speedMode] ?? PRACTICE_MENU;
    const pace = selectedPace(speedMode);
    const index = pace ? paceSelections.get(speedMode) : practiceIndex;
    const content = element('div', 'practice-menu-value');
    content.classList.toggle('named-pace', Boolean(pace));
    content.append(element('strong', '', pace?.title ?? practiceSpeeds[practiceIndex]),
      element('span', '', `${Math.round(previewBpm())} BPM`));
    const speed = verticalHint('SPEED');
    panels.get('practice').setAttribute('aria-label', config.title);
    drawPanel('practice', config, content, [
      hint('left', 'RETURN'), speed, hint('right', 'START')
    ], counter(index, config.paces?.length ?? practiceSpeeds.length));
  }

  let lobbyHighscoreLabel;
  const profileActions = element('div', 'lobby-row lobby-bottom profile-actions');
  const profileCarousel = element('div', 'customize-content customize-theme-content profile-carousel');
  const profileNames = element('h2', 'customize-name theme-names');
  profileNames.style.top = CUSTOMIZE_CONFIG.themes.detailsTop;
  profileNames.style.setProperty('--customize-name-size', CUSTOMIZE_CONFIG.themes.nameSize);
  profileCarousel.append(profileNames);
  addCarouselArrows(profileCarousel);
  const profileEditor = element('div', 'profile-editor');
  const profileLabel = element('label', '', 'NEW PROFILE');
  profileLabel.htmlFor = 'new-profile-name';
  profileEditor.append(profileLabel);
  profileActions.hidden = profileEditor.hidden = profileCarousel.hidden = true;
  lobbyControls.append(profileActions);
  hud.append(profileCarousel, profileEditor);
  function canEditMenu() {
    return !blocksInput() && GameSession.phase === 'idle';
  }
  const selectProfileButton = actionButton(hint('right', 'SELECT'), selectBrowsedProfile);
  const createProfileButton = actionButton(hint('left', 'CREATE'), () => {
    if (canEditMenu()) startNameEdit('create');
  });
  function showProfileBrowser() {
    const profileBrowse = browseHint(direction =>
      actionButton(arrow(direction), () => {
        if (canEditMenu() && !draggingNames) stepCarousel(carouselStep(direction), false);
      }, `Browse profiles ${direction}`));
    setEdgeItems(profileActions, [createProfileButton, profileBrowse, selectProfileButton]);
    profileCarousel.hidden = false;
    moveCarousel(profileIndex);
    announcement.textContent = profileChoices[profileIndex].name;
  }
  function openProfiles() {
    if (view !== 'home' || !canEditMenu() || nameEdit) return;
    if (profileMode) return closeProfiles();
    cancelHold();
    profileMode = true;
    ScreenText.clear();
    profileChoices = GameRecords.profiles;
    profileIndex = profileChoices.findIndex(profile => profile.id === GameRecords.activeProfileId);
    profileOptions = profileChoices.map(makeNameOption);
    profileNames.replaceChildren(...profileOptions);
    delete document.documentElement.dataset.piScreen;
    if (GameMenu.gameMode === 'PI CODE') GameButtons.setKeypad(false);
    lobbyBottom.hidden = true;
    profileActions.hidden = false;
    showProfileBrowser();
  }
  function closeProfiles() {
    stopCarousel();
    draggingNames = false;
    profileCarousel.hidden = true;
    profileMode = false;
    profileActions.hidden = true;
    lobbyBottom.hidden = false;
    applyModeLayout();
    drawHomeOptions();
    playHomeSequence();
  }
  function restoreProfile(settingId) {
    loadSettings();
    settingsIndex = settingId ? Math.max(0, visibleSettings().findIndex(setting => setting.id === settingId)) : 0;
    settingsTop = 0;
    ThemeManager.loadProfile();
    themeIndex = ThemeManager.themes.indexOf(ThemeManager.current);
    runnerIndex = profileRunnerIndex();
    GameAudio.loadProfile();
    CrtEffect.configure({ enabled: displayPreference('crt', true), curvatureEnabled: displayPreference('curvature', false) });
    const glow = SETTINGS_MENU.rows.find(row => row.id === 'glow');
    const enabled = settingsValue(glow) === 'ON';
    if (GRAPHICS_CONFIG.glowEnabled !== enabled) {
      GRAPHICS_CONFIG.glowEnabled = enabled;
      document.dispatchEvent(new Event('glow-change'));
    }
    Platformer.invalidate();
    if (view === 'home') Platformer.enterRunner(runners[runnerIndex], 'home');
    else applyModeLayout();
  }
  function selectBrowsedProfile() {
    if (!canEditMenu()) return;
    const browsedProfileId = profileChoices[profileIndex].id;
    const previousId = GameRecords.activeProfileId;
    if (!GameRecords.selectProfile(browsedProfileId)) {
      announcement.textContent = 'COULD NOT SELECT PROFILE';
      return;
    }
    if (previousId !== browsedProfileId) restoreProfile();
    closeProfiles();
  }
  function startNameEdit(kind) {
    if (nameEdit) return;
    const input = element('input', 'profile-name-input');
    input.type = 'text';
    input.maxLength = GameRecords.profileNameLimit;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.enterKeyHint = 'done';
    input.setAttribute('aria-label', kind === 'create' ? 'New profile name' : 'Rename profile');
    input.value = kind === 'rename' ? GameRecords.profileName : '';
    input.addEventListener('keydown', event => {
      if (event.isComposing || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.key === 'Enter' || (event.key === 'ArrowRight' &&
          input.selectionStart === input.value.length && input.selectionEnd === input.value.length)) {
        event.preventDefault();
        applyNameEdit();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        cancelNameEdit();
      }
    });
    input.addEventListener('input', () => input.removeAttribute('aria-invalid'));
    nameEdit = { kind, input };
    if (kind === 'create') {
      stopCarousel();
      draggingNames = false;
      profileCarousel.hidden = true;
      input.id = profileLabel.htmlFor;
      profileEditor.hidden = false;
      profileEditor.append(input);
      setEdgeItems(profileActions, [actionButton(hint('left', 'CANCEL'), cancelNameEdit),
        actionButton(hint('right', 'APPLY'), applyNameEdit)]);
    } else {
      drawSettings();
    }
    input.focus({ preventScroll: true });
    input.setSelectionRange(input.value.length, input.value.length);
  }
  function endNameEdit() {
    const { kind, input } = nameEdit;
    input.remove();
    nameEdit = undefined;
    profileEditor.hidden = true;
    if (kind === 'rename') drawSettings();
    return kind;
  }
  function cancelNameEdit() {
    if (!nameEdit) return;
    if (endNameEdit() === 'create') showProfileBrowser();
  }
  function applyNameEdit() {
    if (!nameEdit) return;
    const { kind, input } = nameEdit;
    if (!input.value.trim()) {
      input.setAttribute('aria-invalid', 'true');
      announcement.textContent = 'ENTER A PROFILE NAME';
      input.focus({ preventScroll: true });
      return;
    }
    const saved = kind === 'create' ? GameRecords.createProfile(input.value) : GameRecords.renameProfile(input.value);
    if (!saved) {
      announcement.textContent = 'COULD NOT SAVE PROFILE';
      return;
    }
    endNameEdit();
    if (kind === 'create') {
      restoreProfile();
      closeProfiles();
    }
    announcement.textContent = GameRecords.profileName;
  }
  function buildHomeOptions() {
    const directions = { runner: 'left', scores: 'up', settings: 'down', play: 'right' };
    for (const side of ['top', 'bottom']) {
      const row = lobbyControls.querySelector(`.lobby-${side}`);
      const { offset, fontSize, items } = LOBBY_UI[side];
      row.style.setProperty('--lobby-row-offset', offset);
      if (fontSize) row.style.setProperty('--edge-font-size', fontSize);
      const actions = items.map(({ id, label, icon: asset }) => {
        const node = id === 'profile' ? actionButton(element('span', 'camera-hint'), openProfiles) :
          element('span', 'camera-hint');
        node.classList.add(`lobby-item-${id}`);
        if (asset) {
          const ring = element('span', 'camera-arrow');
          ring.dataset.arrow = directions[id];
          ring.append(menuSymbol(`${asset}-icon`));
          const reveal = element('span', 'lobby-reveal');
          reveal.append(element('span', 'camera-hint-label', label));
          node.append(ring, reveal);
        } else if (id === 'highscore') {
          node.dataset.navigate = 'up';
          lobbyHighscoreLabel = element('span', '');
          node.append(icon('led-star'), lobbyHighscoreLabel);
        } else if (id === 'coins') {
          node.dataset.navigate = 'left';
          const coinIcon = icon('hud-coin');
          coinIcon.setAttribute('role', 'img');
          coinIcon.setAttribute('aria-label', 'Coins');
          node.append(coinIcon, element('span', 'lobby-coins-value', formatCoins(GameRecords.coins)));
          node.setAttribute('aria-label', `Coins ${formatCoins(GameRecords.coins)}`);
        } else if (id === 'profile') {
          const profileIcon = element('span', 'lobby-profile-icon');
          profileIcon.setAttribute('aria-hidden', 'true');
          node.firstElementChild.append(profileIcon, element('span', 'lobby-profile-name', GameRecords.profileName));
          node.setAttribute('aria-label', GameRecords.profileName);
        }
        return node;
      });
      setEdgeItems(row, actions, LOBBY_UI[side]);
    }
  }
  buildHomeOptions();

  let collapseTimer;
  function collapseActions() {
    clearTimeout(collapseTimer);
    lobbyBottom.removeAttribute('data-expanded');
  }
  function revealActions() {
    clearTimeout(collapseTimer);
    if (!lobbyBottom.hasAttribute('data-expanded')) {
      lobbyBottom.setAttribute('data-animating', '');
      lobbyBottom.setAttribute('data-expanded', '');
    }
    collapseTimer = setTimeout(collapseActions, 10000);
  }
  lobbyBottom.addEventListener('transitionend', event => {
    if (event.propertyName !== 'transform' || !event.target.matches('.camera-hint')) return;
    if (!lobbyBottom.hasAttribute('data-expanded')) lobbyBottom.removeAttribute('data-animating');
  });
  lobbyBottom.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse' && !event.target.closest('.lobby-item-play')) revealActions();
  });
  lobbyBottom.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('.lobby-item-play')) return;
    // Keep the reveal tap out of the screen's navigation and practice gestures.
    if (!lobbyBottom.hasAttribute('data-expanded') || !event.target.closest('.camera-hint')) {
      event.stopPropagation();
    }
    revealActions();
  });

  function drawHomeOptions() {
    if (lobbyHighscoreLabel) {
      const time = GameRecords.sprintBest(GameMenu.sprintDistance);
      const best = GameMenu.gameMode === 'REACTION'
        ? (time == null ? '--:--' : formatSprintTime(time))
        : number.format(GameRecords.highscore);
      if (lobbyHighscoreLabel.textContent !== best) {
        lobbyHighscoreLabel.textContent = best;
        lobbyHighscoreLabel.parentElement.setAttribute('aria-label', `Highscore ${best}`);
      }
    }
    const coinBalance = formatCoins(GameRecords.coins);
    const coinValue = lobbyControls.querySelector('.lobby-coins-value');
    if (coinValue) {
      coinValue.textContent = coinBalance;
      coinValue.parentElement.setAttribute('aria-label', `Coins ${coinBalance}`);
    }
    const profileName = GameRecords.profileName;
    const profileValue = lobbyControls.querySelector('.lobby-profile-name');
    if (profileValue) {
      profileValue.textContent = profileName;
      profileValue.closest('button').setAttribute('aria-label', profileName);
    }
    const mode = lobbyControls.querySelector('.lobby-item-mode');
    if (mode) {
      mode.textContent = lobbyModeName();
      if (GameMenu.gameMode === 'REACTION') mode.prepend(menuSymbol('sprint-icon'));
    }
    delete footer.dataset.view;
    footer.hidden = true;
    lobbyControls.hidden = false;
    scheduleEdgeFit();
  }

  function prepareHome({ welcome = false } = {}) {
    collapseActions();
    lobbyBottom.removeAttribute('data-animating');
    runBar.hidden = true;
    if (welcome) {
      lobbyControls.hidden = true;
      footer.hidden = false;
      footer.dataset.view = 'welcome';
      footer.replaceChildren(element('span', 'app-version', LOBBY_UI.version));
    } else {
      drawHomeOptions();
    }
  }

  const landscape = matchMedia('(orientation: landscape)');
  landscape.addEventListener('change', () => {
    if (document.documentElement.dataset.piScreen === 'home') playHomeSequence();
  });
  function playHomeSequence({ welcome = false } = {}) {
    if (profileMode) return;
    if (GameMenu.gameMode === 'PI CODE') {
      if (welcome) drawHomeOptions();
      document.documentElement.dataset.piScreen = 'home';
      const steps = [modeTitle(),
        { ...LOBBY_UI.pressToStart, variant: 'lobby-press-play' }];
      if (landscape.matches) steps.push({ ...LOBBY_UI.holdToPractice,
        text: document.querySelector('#pi-rotate-guide'), variant: 'lobby-press-play' });
      ScreenText.playSequence(steps);
      return;
    }
    const steps = [modeTitle()];
    for (const prompt of [LOBBY_UI.pressToStart, LOBBY_UI.holdToPractice]) {
      steps.push({ ...prompt, variant: 'lobby-press-play' });
    }
    if (welcome) {
      steps.unshift({ ...LOBBY_UI.welcome, text: document.querySelector('#beeprunner-logo'), variant: 'logo' });
      ScreenText.playSequence(steps, { repeatFrom: 1, onLoopStart: drawHomeOptions });
    } else {
      ScreenText.playSequence(steps);
    }
  }
  function lobbyModeName() {
    return GameMenu.gameMode === 'REACTION' ? 'SPRINT ' + GameMenu.sprintDistance : modeName(GameMenu.gameMode);
  }
  function modeTitle() {
    const lives = GameMenu.lives;
    return { ...LOBBY_UI.modeTitle, text: lobbyModeName(), subtitle: lives ? livesLabel(lives) : undefined, variant: 'lobby-mode-title' };
  }

  const draw = { home: prepareHome, settings: drawSettings, characters: drawCharacters, themes: drawThemes,
    highscores: drawHighscores, statistics: drawStatistics, practice: drawSpeedMenu };
  document.addEventListener('coin-bonus', () => {
    if (view === 'home' && !lobbyControls.hidden) drawHomeOptions();
    else if (['characters', 'themes', 'statistics'].includes(view)) draw[view]();
  });
  document.addEventListener('reveal-shop', () => {
    // Themes are already available to buy. Only runners require discovery.
    GameRecords.discoverRunners(runners.map(runner => runner.id));
    GameAudio.effect('unlockHighscore');
    if (view === 'characters' && !revealQueue.length) {
      previewRunners();
      drawCharacters();
    }
  });
  function previewRunners() {
    Platformer.previewRunner(runners[runnerIndex], runners.map(option =>
      !availableRunner(option.id) || revealQueue.includes(option.id)));
  }
  function blocksInput() {
    return revealQueue.length > 0 || startingUp || MenuCamera.moving || performance.now() < lockedUntil;
  }
  function enterHome(options) {
    Platformer.enterRunner(runners[runnerIndex], 'home');
    prepareHome(options);
    playHomeSequence(options);
  }
  function screenSlides(outgoing, target, side, panMs, progress) {
    const slides = [];
    for (const [id, phase] of [[outgoing, 'exit'], [target, 'enter']]) {
      if (!screenRows[id]) continue;
      const root = id === 'home' ? hud : panels.get(id);
      const entering = phase === 'enter';
      if (side) {
        // Keep the two panels exactly one viewport apart throughout the pan.
        const start = entering ? side : 0;
        const frames = progress.map(({ offset, fraction }) => ({
          offset, transform: `translateX(${(start - side * fraction) * 100}%)`
        }));
        slides.push(root.animate(frames, { duration: panMs, fill: 'both' }));
        continue;
      }
      const timing = MENU_TRANSITIONS.screenSlide.vertical[phase];
      const duration = Math.min(timing.duration, panMs);
      function slide(element, offset) {
        const frames = [{ transform: offset }, { transform: 'translate(0, 0)' }];
        if (!entering) frames.reverse();
        slides.push(element.animate(frames, {
          duration, delay: entering ? panMs - duration : 0, easing: timing.easing, fill: 'both'
        }));
      }
      const glass = viewport.getBoundingClientRect();
      const margin = glass.height * .04;
      for (const [edge, selector] of Object.entries(screenRows[id])) {
        for (const row of root.querySelectorAll(selector)) {
          const bounds = row.getBoundingClientRect();
          if (!bounds.height) continue;
          const dy = edge === 'top' ? glass.top - bounds.bottom - margin : glass.bottom - bounds.top + margin;
          slide(row, `translateY(${dy}px)`);
        }
      }
    }
    return slides;
  }
  function go(target, outgoing = view, playTransition = true) {
    cancelHold();
    ScreenText.clear();
    const side = Math.sign(MENU_TRANSITIONS.positions[target].x - MenuCamera.position.x);
    if (view === 'themes' && target !== 'themes') {
      stopCarousel();
      draggingNames = false;
      if (!ThemeManager.owns(ThemeManager.current)) ThemeManager.loadProfile();
      themeIndex = ThemeManager.themes.indexOf(ThemeManager.current);
    }
    clearTimeout(settingsDescriptionTimer);
    clearTimeout(settingsIndicatorTimer);
    settingsPanel.removeAttribute('data-indicators-lit');
    settingsPanel.querySelector('[data-show-description]')?.removeAttribute('data-show-description');
    settingsConfirmed = false;
    // Freeze the outgoing carousel exactly where it was until the pan finishes.
    if (view === 'characters') stopCarousel();
    if (target === 'themes') carouselPosition = themeIndex;
    if (target === 'characters') {
      carouselPosition = runnerIndex;
      if (revealQueue.length) Platformer.hideRunner();
      previewRunners();
    }
    if (revealQueue.length) Platformer.revealPreview(0, true);
    if (target === 'practice') {
      Platformer.setPracticeTempo(previewBpm());
    } else if (view === 'practice') {
      Platformer.setPracticeTempo(0);
    }
    delete document.documentElement.dataset.piScreen;
    if (target === 'highscores' && outgoing !== 'statistics') {
      scoreBoardIndex = Math.max(0, scoreBoards.findIndex(board => board.mode === GameMenu.gameMode &&
        board.lives === GameMenu.lives && board.pace === (board.mode === 'REACTION' ? GameMenu.sprintDistance : selectedPace(GameMenu.gameMode)?.id)));
    }
    selectPanel(outgoing, target);
    draw[target]();
    if (playTransition) GameAudio.menuEffect('transition');
    MenuCamera.move(target, () => {
      if (target !== 'characters') Platformer.hidePreview();
      view = target;
      lockedUntil = performance.now() + MENU_TRANSITIONS.settleMs;
      selectPanel(view);
      if (view === 'settings') scheduleSettingsDescription();
      if (view === 'home') {
        runnerIndex = profileRunnerIndex();
        Platformer.enterRunner(runners[runnerIndex], 'home');
        playHomeSequence();
      }
      else if (view === 'practice') Platformer.enterRunner(runners[runnerIndex], 'practice');
      else Platformer.hideRunner();
      if (revealQueue.length) playReveals();
      announcement.textContent = view === 'home' ? 'RETURN' : panels.get(view).getAttribute('aria-label');
    }, (duration, progress) => screenSlides(outgoing, target, side, duration, progress));
  }
  function startSelectedSpeed() {
    const pace = selectedPace(speedMode);
    if (pace) {
      savePreference(speedMode + '.pace', pace.id);
      document.dispatchEvent(new CustomEvent('game-start-request', { detail: { pace } }));
      return;
    }
    savePreference('practiceSpeed', practiceSpeeds[practiceIndex]);
    document.dispatchEvent(new CustomEvent('practice-start-request', { detail: { startingSpeed: practiceSpeeds[practiceIndex] } }));
  }

  function cancelHold() {
    if (!activeHold) return;
    const { frame, ring, label, normalLabel } = activeHold;
    cancelAnimationFrame(frame);
    ring?.removeAttribute('data-holding');
    ring?.style.removeProperty('--hold-progress');
    if (label && label.textContent !== normalLabel) {
      label.textContent = normalLabel;
      scheduleEdgeFit();
    }
    activeHold = undefined;
  }

  function completeHold(held, longPress) {
    cancelHold();
    if (view !== held.view || blocksInput() || GameSession.phase !== 'idle') return;
    if (longPress) held.action.hold(held.navigateTo);
    else held.action.tap?.(held.navigateTo);
  }

  function beginHold(direction, action, navigateTo) {
    const container = view === 'home' ? lobbyControls : panels.get(view);
    const ring = container.querySelector(`.camera-arrow[data-arrow="${direction}"]`);
    const hint = ring?.closest('.camera-hint');
    const label = hint?.querySelector('.camera-hint-label');
    const held = { direction, action, navigateTo, view, ring, label, normalLabel: label?.textContent, startedAt: performance.now() };
    activeHold = held;
    ring?.setAttribute('data-holding', '');
    if (label && action.label) {
      label.textContent = action.label;
      scheduleEdgeFit();
    }
    function tick(now) {
      const progress = Math.max(0, Math.min(1, (now - held.startedAt) / action.duration));
      ring?.style.setProperty('--hold-progress', progress);
      if (progress >= 1) completeHold(held, true);
      else held.frame = requestAnimationFrame(tick);
    }
    held.frame = requestAnimationFrame(tick);
  }

  document.addEventListener('game-button-release', ({ detail: { color, cancelled } }) => {
    if (pendingNameEdit?.color === color) {
      const { kind } = pendingNameEdit;
      pendingNameEdit = undefined;
      if (!cancelled && canEditMenu()) startNameEdit(kind);
      return;
    }
    const held = activeHold;
    if (!held || held.direction !== directions[color]) return;
    if (cancelled) cancelHold();
    else completeHold(held, performance.now() - held.startedAt >= held.action.duration);
  });

  document.addEventListener('game-button-press', ({ detail: { color } }) => navigate(directions[color], color));

  function navigate(direction, color, source) {
    cancelAnimationFrame(settingsScrollFrame);
    if (blocksInput() || window.GameSession?.blocksMenu) return;
    if (!direction) return;
    const navigateTo = (target, outgoing) => go(target, outgoing, !color);
    cancelHold();
    pendingNameEdit = undefined;
    if (GameSession.phase === 'practice-result') {
      if (direction === 'right') {
        startSelectedSpeed();
      } else if (direction === 'left') {
        GameSession.leave();
        navigateTo('home', null); // The practice menu was already hidden by the run.
        GameLights.standby(standbyIdleSeconds);
      }
      return;
    }
    GameLights.standby(standbyIdleSeconds);
    if (nameEdit) {
      if (direction === 'right') applyNameEdit();
      else if (direction === 'left') cancelNameEdit();
      return;
    }
    if (profileMode) {
      if (direction === 'left') pendingNameEdit = { color, kind: 'create' };
      else if (direction === 'right') selectBrowsedProfile();
      else if (!draggingNames) stepCarousel(carouselStep(direction), !color);
      return;
    }
    if (view === 'home' && direction === 'right' && GameMenu.gameMode === 'PI CODE') {
      // Finish dispatching the menu press before accepting the first decimal.
      queueMicrotask(() => menuHolds.home.right.tap(navigateTo));
      return;
    }
    const holdAction = menuHolds[view]?.[direction];
    if (holdAction && !color) return holdAction.tap(navigateTo);
    if (holdAction) return beginHold(direction, holdAction, navigateTo);
    if (view === 'home') {
      navigateTo({ left: 'characters', down: 'settings', up: 'highscores' }[direction]);
    } else if (view === 'settings') {
      const rows = visibleSettings();
      if (direction === 'up' && settingsIndex === 0) return navigateTo('home');
      lightSettingsIndicators();
      if (direction === 'up' || direction === 'down') {
        const nextIndex = Math.min(rows.length - 1, settingsIndex + (direction === 'up' ? -1 : 1));
        if (nextIndex !== settingsIndex) settingsConfirmed = false;
        settingsIndex = nextIndex;
      } else {
        const setting = rows[settingsIndex];
        if (setting.type === 'placeholder') return;
        if (setting.type === 'rename') {
          if (direction === 'right' && !color) return startNameEdit('rename');
          if (direction === 'right') pendingNameEdit = { color, kind: 'rename' };
          return;
        }
        if (setting.type === 'confirm') {
          if (color && direction === 'right' && !settingsConfirmed) {
            beginHold(direction, {
              duration: setting.holdMs,
              hold: () => {
                if (setting.id === 'deleteProfile') {
                  if (!GameRecords.deleteProfile()) {
                    announcement.textContent = 'COULD NOT DELETE PROFILE';
                    return;
                  }
                  restoreProfile(setting.id);
                } else if (setting.id === 'resetProgress') {
                  if (!GameRecords.resetProgress()) {
                    announcement.textContent = 'COULD NOT RESET PROGRESS';
                    return;
                  }
                  restoreProfile(setting.id);
                }
                settingsConfirmed = true;
                lightSettingsIndicators();
                drawSettings();
                announcement.textContent = settingsValue(setting);
              }
            });
          }
          return;
        }
        const step = direction === 'right' ? 1 : -1;
        if (setting.type === 'toggle') {
          const enabled = !(settingsSelections.get(setting) ?? setting.defaultOn);
          settingsSelections.set(setting, enabled);
          savePreference(setting.id, enabled);
          if (setting.id === 'crt') CrtEffect.configure({ enabled });
          if (setting.id === 'curvature') CrtEffect.configure({ curvatureEnabled: enabled });
          if (setting.id === 'glow' && GRAPHICS_CONFIG.glowEnabled !== enabled) {
            GRAPHICS_CONFIG.glowEnabled = enabled;
            document.dispatchEvent(new Event('glow-change'));
          }
        } else if (setting.type === 'choice') {
          const index = settingsSelections.get(setting) ?? 0;
          const count = setting.options.length;
          settingsSelections.set(setting, (index + step + count) % count);
          savePreference(setting.id, settingsValue(setting));
          if (setting === buttonLayout || setting === buttonColours) applyButtons();
          if (setting.id === 'gameMode') {
            applyModeLayout();
          }
        } else if (setting.type === 'level') {
          const level = Math.max(0, Math.min(setting.max, settingsValue(setting) + step));
          settingsSelections.set(setting, level);
          savePreference(setting.id, level);
          if (setting === dimLights) applyDimLights();
        } else {
          GameAudio.setVolume(setting.channel, GameAudio.getVolume(setting.channel) + step);
          if (setting.preview) GameAudio.tone(GameButtons.toneColor(color ?? 'red'));
          if (setting.previewEffect) GameAudio.effect(setting.previewEffect);
        }
      }
      drawSettings();
      const setting = rows[settingsIndex];
      announcement.textContent = `${setting.label}: ${settingsLabel(setting)}`;
    } else if (view === 'characters') {
      if (direction === 'left') navigateTo('themes');
      else if (direction === 'up' || direction === 'down') stepCarousel(carouselStep(direction), !color);
      else if (direction === 'right') {
        const runner = runners[runnerIndex];
        if (carouselGoal !== undefined) return;
        if ((color || source === 'label') && canBuy(runner.id) && GameRecords.coins >= runner.price) {
          if (!GameRecords.unlockRunner(runner.id, runner.price)) announcement.textContent = 'COULD NOT SAVE PURCHASE';
          else {
            GameAudio.menuEffect('purchase');
            drawCharacters();
            announcement.textContent = `${runner.name} PURCHASED`;
          }
          return;
        }
        if (ownsRunner(runner.id)) GameRecords.setPreference('runner', runner.id);
        navigateTo('home');
      }
    } else if (view === 'themes') {
      if (direction === 'right') {
        if (draggingNames || carouselGoal !== undefined) return;
        const theme = themes[themeIndex];
        if (ThemeManager.owns(theme)) navigateTo('characters');
        else if (GameRecords.coins < theme.price) announcement.textContent = 'NOT ENOUGH COINS';
        else if (!GameRecords.unlockTheme(theme.id, theme.price)) announcement.textContent = 'COULD NOT SAVE UNLOCK';
        else {
          GameAudio.menuEffect('purchase');
          ThemeManager.select(theme.id);
          drawThemes();
          announcement.textContent = `${theme.name} UNLOCKED`;
        }
      }
      else if (direction === 'left') navigateTo('home');
      else if (direction === 'up' || direction === 'down') {
        if (!draggingNames) stepCarousel(carouselStep(direction), !color);
      }
    } else if (view === 'highscores') {
      if (direction === 'right') navigateTo('home');
      else if (direction === 'left') changeScoreBoard(-1);
      else navigateTo(direction === 'up' ? 'statistics' : 'home');
    } else if (view === 'statistics') {
      const upFirst = GameButtons.gamepadOrder?.[0] === 'up';
      if (direction === 'right' || (upFirst && direction === 'left')) navigateTo('home');
      else if (direction === 'down' || (upFirst && direction === 'up')) navigateTo('highscores');
    } else if (view === 'practice') {
      if (direction === 'left') navigateTo('home');
      else if (direction === 'right') startSelectedSpeed();
      else {
        const step = direction === 'up' ? 1 : -1;
        const paces = paceMenus[speedMode]?.paces;
        if (paces) {
          paceSelections.set(speedMode, Math.max(0, Math.min(paces.length - 1, paceSelections.get(speedMode) + step)));
        } else {
          practiceIndex = Math.max(0, Math.min(practiceSpeeds.length - 1, practiceIndex + step));
        }
        Platformer.setPracticeTempo(previewBpm());
        drawSpeedMenu();
        announcement.textContent = `${selectedPace(speedMode)?.title ?? 'Starting speed'}, ${previewBpm()} BPM`;
      }
    }
  }

  function selectSetting(index, scroll = 0) {
    const rows = visibleSettings();
    index = Math.max(0, Math.min(rows.length - 1, Math.round(index)));
    if (settingsIndex === index && !scroll) return;
    settingsTop = Math.max(0, settingsTop + scroll);
    settingsConfirmed = false;
    settingsIndex = index;
    lightSettingsIndicators();
    drawSettings(scroll < 0);
    announcement.textContent = rows[index].label + ': ' + settingsLabel(rows[index]);
    GameAudio.menuEffect('tick');
  }

  function settingsGesture(x, y) {
    cancelAnimationFrame(settingsScrollFrame);
    const origin = settingsIndex;
    const pitch = settingsPitch;
    const rows = [...settingsPanel.querySelectorAll('.settings-menu-list > li')];
    const hit = rows.findIndex(row => {
      if (row.hidden) return false;
      const rect = row.getBoundingClientRect();
      return x >= rect.left && x <= rect.right && Math.abs(y - rect.top - rect.height / 2) <= pitch / 2;
    });
    const setting = visibleSettings()[origin];
    let toggleDirection;
    return {
      pitch, origin,
      tap() {
        // The triangles overlay the rows. Resolve taps here so drags still work.
        let nearest, distance = Infinity;
        for (const arrow of settingsPanel.querySelectorAll('.list-scroll-arrow:not([hidden])')) {
          const box = arrow.getBoundingClientRect();
          const dx = Math.abs(x - box.left - box.width / 2);
          const dy = Math.abs(y - box.top - box.height / 2);
          if (dx <= Math.max(box.width, 18) && dy <= pitch / 2 && dx < distance) {
            nearest = arrow;
            distance = dx;
          }
        }
        if (nearest) {
          const step = nearest.classList.contains('list-scroll-up') ? -1 : 1;
          const edge = Number(nearest.dataset.row);
          // With only one visible row, move the selection along with the window.
          const single = rows.filter(row => !row.hidden).length === 1;
          selectSetting(single ? edge + step : edge, step);
          return;
        }
        if (hit < 0) return false;
        lightSettingsIndicators();
        selectSetting(hit);
      },
      adjust(direction) {
        if (!setting) return;
        if (['rename', 'confirm', 'placeholder'].includes(setting.type)) return;
        if (setting.type === 'toggle') {
          if (toggleDirection === direction) return;
          toggleDirection = direction;
        }
        screenNavigate(direction);
      },
      move: selectSetting,
      release(speed, dy) {
        if (origin === 0 && dy >= SCREEN_CONTROLS.swipeDistance && settingsIndex === 0) {
          screenNavigate('up');
          return;
        }
        if (MenuCamera.reducedMotion) return;
        const from = settingsIndex;
        const goal = Math.max(0, Math.min(rows.length - 1, from + Math.round(Math.max(-5, Math.min(5, speed * .16)))));
        if (from === goal) return;
        const started = performance.now();
        const duration = 130 + Math.abs(goal - from) * 70;
        function coast() {
          if (view !== 'settings' || blocksInput() || nameEdit) return;
          const t = Math.min(1, (performance.now() - started) / duration);
          selectSetting(goal + (from - goal) * (1 - t) ** 2);
          if (t < 1) settingsScrollFrame = requestAnimationFrame(coast);
        }
        settingsScrollFrame = requestAnimationFrame(coast);
      }
    };
  }

  function screenNavigate(direction, source) {
    const before = view;
    const index = settingsIndex;
    const tempo = view === 'practice' && previewBpm();
    const setting = view === 'settings' && visibleSettings()[index];
    const value = setting && settingsValue(setting);
    navigate(direction, undefined, source);
    if (MenuCamera.moving || view !== before) return;
    // Carousel motion, purchases and volume previews provide their own feedback.
    if (!blocksInput()) {
      if (view === 'characters' || profileMode) return;
      if (view === 'themes' && direction !== 'left') return;
      if (view === 'practice' && tempo === previewBpm()) return;
      if (setting && index === settingsIndex &&
          (setting.preview || setting.previewEffect || value === settingsValue(setting))) return;
    }
    GameAudio.menuEffect('tick');
  }

  let wheelDistance = 0, wheelTime = 0, wheelContext;
  document.addEventListener('wheel', event => {
    if (event.ctrlKey || blocksInput() || nameEdit || activeHold ||
        window.GameSession?.phase !== 'idle' || window.GameSession?.blocksMenu) return;
    const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
    const delta = horizontal ? event.deltaX : event.deltaY;
    if (!delta) return;
    if (view === 'highscores' && !horizontal && event.target.closest('.scores-viewport')) {
      wheelDistance = 0;
      return;
    }
    event.preventDefault();
    const context = `${view}:${profileMode}:${horizontal}`;
    if (context !== wheelContext || event.timeStamp - wheelTime > 180 ||
        Math.sign(wheelDistance) !== Math.sign(delta)) wheelDistance = 0;
    wheelTime = event.timeStamp;
    wheelContext = context;
    wheelDistance += event.deltaMode ? Math.sign(delta) * SCREEN_CONTROLS.swipeDistance : delta;
    if (Math.abs(wheelDistance) < SCREEN_CONTROLS.swipeDistance) return;
    const step = Math.sign(wheelDistance);
    wheelDistance = 0;
    if (profileMode || view === 'characters' || view === 'themes') {
      if (!draggingNames) stepCarousel(step);
    } else if (view === 'highscores') {
      if (horizontal) {
        changeScoreBoard(step);
        GameAudio.menuEffect('tick');
      } else go(step > 0 ? 'home' : 'statistics');
    } else if (horizontal) {
      if (view === 'settings') {
        const setting = visibleSettings()[settingsIndex];
        if (!['rename', 'confirm', 'placeholder'].includes(setting.type)) screenNavigate(step > 0 ? 'right' : 'left');
      }
    } else screenNavigate(step > 0 ? 'down' : 'up');
  }, { passive: false });

  bindScreenControls(document.querySelector('.score-screen'),
    () => !blocksInput() && !nameEdit && !activeHold && window.GameSession?.phase === 'idle' && (profileMode ? 'profiles' : view),
    screenNavigate, (x, y) => {
      if (!profileMode && view === 'home' && Math.min(x, 1 - x, y, 1 - y) > .15) {
        screenNavigate('right');
        return true;
      }
      if ((profileMode || view === 'themes') && inThemeRow(y)) {
        const dx = Math.abs(x - .5);
        const side = Math.sign(x - .5);
        let step;
        if (y < themeTop + .13 && dx > .06 && dx < .32) step = side * 2;
        else if (y > themeTop + .21 && dx < .24) step = 0;
        else if (dx >= .17 && dx < .44) step = side;
        else return;
        if (step) {
          const target = (profileMode ? profileIndex : themeIndex) + step;
          if (target === clampCarousel(target)) stepCarousel(step);
        }
        else if (profileMode || ThemeManager.owns(themes[themeIndex])) screenNavigate('right');
        return true;
      }
      if (view !== 'characters') return;
      const index = Platformer.previewAt(x, y);
      if (index === undefined) return;
      if (index !== runnerIndex) stepCarousel(index - runnerIndex);
      else {
        const runner = runners[index];
        if (ownsRunner(runner.id) || (canBuy(runner.id) && GameRecords.coins >= runner.price)) {
          screenNavigate('right');
        }
      }
      return true;
    }, {
      spacing(x, y) {
        if (profileMode || view === 'themes') return inThemeRow(y, .09) && x > .04 && x < .96 ? themePitch : 0;
        return Platformer.previewSpacing(x, y);
      },
      catchSpin() {
        if (carouselGoal === undefined) return false;
        draggingNames = profileMode || view === 'themes';
        stopCarousel();
        return true;
      },
      begin() {
        draggingNames = profileMode || view === 'themes';
        if (view === 'themes') panels.get('themes').setAttribute('data-spinning', '');
        return stopCarousel();
      },
      move: position => moveCarousel(position, true),
      release(velocity) {
        draggingNames = false;
        const speed = MenuCamera.reducedMotion ? 0 : Math.max(-18, Math.min(18, velocity));
        const goal = clampCarousel(Math.round(carouselPosition + speed * .32));
        settleCarousel(goal, Math.min(960, 200 + Math.abs(goal - carouselPosition) * 145));
      }
    }, direction => {
      if (profileMode) {
        if (direction === 'left' || direction === 'right') stepCarousel(direction === 'left' ? -1 : 1);
      } else if (view === 'highscores' && (direction === 'left' || direction === 'right')) {
        changeScoreBoard(direction === 'left' ? -1 : 1);
        GameAudio.menuEffect('tick');
      } else if (direction === 'right' && view === 'themes') {
        go('characters');
      } else screenNavigate(direction);
    }, settingsGesture, () => {
      if (GameMenu.gameMode === 'PI CODE') return false;
      menuHolds.home.right.hold(go);
      return true;
    });

  window.GameMenu = {
    get current() { return view; },
    get currentRunner() { return runners[runnerIndex]; },
    get gameMode() {
      return settingsValue(SETTINGS_MENU.rows.find(row => row.id === 'gameMode'));
    },
    get sprintDistance() {
      return Number(settingsValue(SETTINGS_MENU.rows.find(row => row.id === 'sprintDistance')));
    },
    get lives() {
      const setting = livesSetting(this.gameMode);
      return setting ? Number(settingsValue(setting)) : 0;
    },
    get piHints() {
      const setting = SETTINGS_MENU.rows.find(row => row.id === 'piHints');
      return settingsSelections.get(setting) ?? setting.defaultOn;
    },
    get movementSounds() {
      const setting = SETTINGS_MENU.rows.find(row => row.id === 'movementSounds');
      return settingsSelections.get(setting) ?? setting.defaultOn;
    },
    get bpmIndicator() {
      const setting = SETTINGS_MENU.rows.find(row => row.id === 'bpmIndicator');
      return settingsSelections.get(setting) ?? setting?.defaultOn ?? false;
    },
    get blocksInput() { return blocksInput() || profileMode || Boolean(nameEdit); },
    startupComplete() {
      startingUp = false;
      Platformer.setVisible(true);
      selectPanel('home');
      enterHome({ welcome: true });
      GameLights.standby();
    },
    restoreAfterReady() {
      runBar.hidden = true;
      if (view === 'home') enterHome();
      else {
        Platformer.setPracticeTempo(previewBpm());
        drawSpeedMenu();
      }
      selectPanel(view);
      GameLights.standby();
    },
    reenterRunner() {
      if (view === 'home' || view === 'results' || view === 'practice') {
        Platformer.enterRunner(runners[runnerIndex], view === 'practice' ? 'practice' : 'home');
      }
    },
    showRunResults(result, onContinue) {
      view = 'results';
      footer.hidden = true;
      ScreenText.clear();
      if (result.decimal !== undefined) runBar.hidden = true;
      ResultsScreen.show(result, onContinue);
    },
    returnFromResults(fromButton = false, discoveries = []) {
      ResultsScreen.hide();
      runBar.hidden = true;
      if (discoveries.length) {
        revealQueue = discoveries;
        runnerIndex = runners.findIndex(r => r.id === discoveries[0]);
        go('characters', null, !fromButton);
        return;
      }
      if (MenuCamera.position === MENU_TRANSITIONS.positions.practice) {
        go('home', null, !fromButton);
        return;
      }
      view = 'home';
      selectPanel(view);
      prepareHome();
      playHomeSequence();
    },
    prepareForGame(practice) {
      const target = view;
      lobbyControls.hidden = true;
      runBar.hidden = practice;
      footer.hidden = !practice;
      panels.get('practice').hidden = true;
      panels.get('practice').inert = true;
      panels.get('practice').setAttribute('aria-hidden', 'true');
      hud.hidden = false;
      hud.inert = false;
      hud.removeAttribute('aria-hidden');
      if (target === 'practice') Platformer.setPracticeTempo(0);
    }
  };
  function applyModeLayout() {
    const keypad = GameMenu.gameMode === 'PI CODE';
    document.documentElement.toggleAttribute('data-pi-mode', keypad);
    GameButtons.setKeypad(keypad);
  }
  applyModeLayout();
  GameButtons.setInputGuard(blocksInput);
})();
