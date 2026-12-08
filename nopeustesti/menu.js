(() => {
  const world = document.querySelector('.camera-menu-world');
  const hud = document.querySelector('.game-hud-position');
  const footer = hud.querySelector('.screen-bottom-row');
  const lobbyControls = hud.querySelector('.lobby-controls');
  const runBar = hud.querySelector('.run-bar');
  const announcement = document.querySelector('.menu-announcement');
  const practiceSpeeds = PRACTICE_MENU.startingSpeeds;
  const standbyIdleSeconds = 5;
  const characterKey = 'nopeustesti.runner';
  const directions = { 1: 'up', 2: 'up', 3: 'up', 4: 'left', 6: 'right',
    7: 'down', 8: 'down', 9: 'down', red: 'left', yellow: 'down', blue: 'up', green: 'right' };
  const panels = new Map();
  let view = 'home';
  let lockedUntil = 0;
  let settingsIndex = 0;
  let settingsTop = 0;
  let scoresTop = 0;
  let scoresCanScrollDown = false;
  let themeIndex = Math.max(0, ThemeManager.themes.findIndex(theme => theme.id === ThemeManager.current.id));
  const listObservers = new Map();

  function fitList(id, viewport, rows, selected, update) {
    listObservers.get(id)?.disconnect();
    if (!rows.length) return;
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
      const windowBounds = viewport.getBoundingClientRect();
      const available = windowBounds.bottom - bounds[0].top;
      const fits = (start, end) => bounds[end].bottom - bounds[start].top <= available + 0.01;
      let top = Math.min(id === 'settings' ? settingsTop : scoresTop, selected ?? rows.length - 1);
      while (selected != null && top < selected && !fits(top, selected)) top++;
      if (selected != null && selected > top && selected + 1 < rows.length && !fits(top, selected + 1)) top++;
      while (top > 0 && fits(top - 1, rows.length - 1)) top--;
      let end = top;
      while (end + 1 < rows.length && fits(top, end + 1)) end++;
      rows.forEach((row, i) => { row.hidden = i < top || i > end; });
      up.hidden = top === 0;
      down.hidden = end === rows.length - 1;
      const hiddenHeight = bounds[top].top - bounds[0].top;
      function alignArrow(arrow, row) {
        const { top, height } = bounds[row];
        const center = top + height / 2 - hiddenHeight - windowBounds.top;
        arrow.style.top = `${100 * center / windowBounds.height}%`;
      }
      if (!up.hidden) alignArrow(up, top);
      if (!down.hidden) alignArrow(down, end);
      viewport.toggleAttribute('data-shared-arrow-row', top === end && !up.hidden && !down.hidden);
      update(top, end < rows.length - 1);
    }
    const observer = new ResizeObserver(fit);
    observer.observe(viewport);
    listObservers.set(id, observer);
    fit();
  }
  let settingsIndicatorTimer;
  let settingsDescriptionTimer;
  let settingsConfirmed = false;
  const settingsSelections = new Map();
  function readPreference(id) {
    try { return localStorage.getItem('nopeustesti.settings.' + id); } catch { return null; }
  }
  function savePreference(id, value) {
    try { localStorage.setItem('nopeustesti.settings.' + id, String(value)); } catch {}
  }
  for (const setting of SETTINGS_MENU.rows) {
    if (!setting.id || setting.id === 'glow') continue; // Glow may have a URL override.
    const saved = readPreference(setting.id);
    if (setting.type === 'choice') {
      const index = setting.options.indexOf(saved);
      if (index >= 0) settingsSelections.set(setting, index);
    } else if (setting.type === 'toggle' && (saved === 'true' || saved === 'false')) {
      settingsSelections.set(setting, saved === 'true');
    }
  }
  const savedPracticeIndex = practiceSpeeds.map(String).indexOf(readPreference('practiceSpeed'));
  let practiceIndex = savedPracticeIndex >= 0 ? savedPracticeIndex : Math.max(0, practiceSpeeds.indexOf(PRACTICE_MENU.initialSpeed));
  let activeHold;
  let startingUp = true;
  const menuHolds = {
    home: {
      right: {
        label: LOBBY_UI.practiceHoldLabel,
        duration: PRACTICE_MENU.holdMs,
        tap: () => document.dispatchEvent(new CustomEvent('game-start-request')),
        hold: () => go('practice')
      }
    }
  };
  let savedRunner;
  try { savedRunner = localStorage.getItem(characterKey); } catch {}
  const runners = CHARACTERS_MENU.options;
  let runnerIndex = runners.findIndex(runner => runner.id === savedRunner);
  if (runnerIndex < 0) runnerIndex = Math.max(0, runners.findIndex(runner => runner.id === CHARACTERS_MENU.defaultId));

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
  function arrow(direction) {
    const shell = element('span', 'camera-arrow');
    shell.dataset.arrow = direction;
    shell.append(icon(`led-arrow led-arrow-${direction}`));
    return shell;
  }
  function hint(direction, label, right = direction === 'right') {
    const node = element('span', 'camera-hint');
    const words = element('span', 'camera-hint-label', label);
    node.append(...(right ? [words, arrow(direction)] : [arrow(direction), words]));
    return node;
  }
  function panel(id, config) {
    const section = element('section', 'camera-panel');
    section.hidden = true;
    section.inert = true;
    section.dataset.menu = id;
    section.setAttribute('aria-label', config.title || (id === 'characters' ? 'Choose a runner' : id));
    section.setAttribute('aria-hidden', 'true');
    MenuCamera.place(section, id);
    world.append(section);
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
    target.style.setProperty('--customize-nav-size', config.navSize);
    if (config.descriptionSize) target.style.setProperty('--customize-description-size', config.descriptionSize);
    if (config.priceSize) target.style.setProperty('--customize-price-size', config.priceSize);
    if (config.nameTop) target.style.setProperty('--customize-name-top', config.nameTop);
    if (config.descriptionTop) target.style.setProperty('--customize-description-top', config.descriptionTop);
    if (config.priceTop) target.style.setProperty('--customize-price-top', config.priceTop);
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
    label.append(element('h2', '', config.title));
    header.append(label);
    if (counterAtEnd && counter) header.append(element('span', 'camera-caption camera-counter', counter));
    const nav = element('div', 'camera-panel-nav');
    nav.append(...hints);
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
  const date = new Intl.DateTimeFormat(undefined, HIGHSCORES_MENU.dateFormat);
  const counter = (index, total) => `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;

  function settingsValue(setting) {
    if (setting.type === 'placeholder') return '—';
    if (setting.type === 'toggle') return (settingsSelections.get(setting) ?? setting.defaultOn) ? 'ON' : 'OFF';
    if (setting.type === 'choice') return setting.options[settingsSelections.get(setting) ?? 0];
    if (setting.type === 'confirm') return settingsConfirmed ? 'UNLOCKS RESET' : 'HOLD TO CONFIRM';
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

  function drawSettings() {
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
      const value = settingsValue(setting);
      if (setting.type === 'confirm') {
        if (selected) {
          const confirmation = hint('right', value);
          confirmation.classList.add('settings-confirmation');
          if (settingsConfirmed) {
            const indicator = confirmation.lastElementChild;
            delete indicator.dataset.arrow;
            indicator.replaceChildren(icon('led-check'));
          }
          row.append(confirmation);
        }
      } else {
        if (setting.channel) {
          const meter = element('span', 'settings-meter');
          meter.setAttribute('aria-hidden', 'true');
          for (let i = 0; i < GAME_AUDIO.maxVolume; i++) {
            meter.append(element('span', i < value ? 'is-filled' : ''));
          }
          row.append(meter);
        }
        row.append(element('span', 'camera-row-value', value));
      }
      list.append(row);
    });
    const vertical = hint('down', settingsIndex === 0 ? 'NAVIGATE/RETURN' : 'NAVIGATE');
    vertical.classList.add('settings-nav-navigate');
    vertical.append(arrow('up'));
    const hints = [vertical];
    const selectedType = rows[settingsIndex].type;
    if (selectedType !== 'confirm' && selectedType !== 'placeholder') {
      const adjust = hint('right', 'ADJUST');
      adjust.classList.add('settings-nav-adjust');
      adjust.prepend(arrow('left'));
      hints.unshift(adjust);
    }
    drawPanel('settings', SETTINGS_MENU, viewport, hints, counter(settingsIndex, rows.length));
    fitList('settings', viewport, [...list.children], settingsIndex, top => { settingsTop = top; });
    if (view === 'settings') scheduleSettingsDescription();
  }

  const unlockedRunners = new Set([CHARACTERS_MENU.defaultId, savedRunner].filter(Boolean));
  try {
    for (const id of JSON.parse(localStorage.getItem('nopeustesti.unlockedRunners') || '[]')) unlockedRunners.add(id);
  } catch {}
  const customizeCoins = () => {
    const balance = number.format(GameRecords.coins);
    const wrap = element('span', 'customize-coins');
    wrap.setAttribute('aria-label', `Coins ${balance}`);
    wrap.append(icon('hud-coin'), element('span', '', balance));
    return wrap;
  };
  function drawCharacters() {
    const runner = runners[runnerIndex];
    const content = element('div', 'customize-content customize-runner-content');
    content.append(customizeCoins(),
      element('h2', 'customize-name', runner.name),
      element('p', 'customize-description', runner.description || ''),
      element('div', 'customize-price'));
    const price = content.querySelector('.customize-price');
    const owned = unlockedRunners.has(runner.id);
    const amount = number.format(runner.price || 0);
    price.append(icon('hud-coin'), element('span', '', runner.price > 0 ? amount : 'FREE'));
    if (runner.price > 0 && owned) price.append(element('span', 'customize-owned', 'OWNED'));
    const nav = element('div', 'camera-panel-nav customize-nav runner-customize-nav');
    const themeHint = hint('left', 'THEME', false);
    themeHint.classList.add('customize-nav-theme');
    nav.append(themeHint);
    const browse = element('span', 'camera-hint customize-nav-browse', 'BROWSE');
    browse.append(arrow('down'), arrow('up'));
    nav.append(browse, hint('right', owned ? 'RETURN' : runner.price > GameRecords.coins ? 'NOT ENOUGH COINS' : `BUY ${amount}`));
    const target = panels.get('characters');
    target.replaceChildren(content, nav);
    target.dataset.runnerLocked = String(!owned);
  }

  function drawThemes() {
    const theme = ThemeManager.themes[themeIndex];
    const content = element('div', 'customize-content customize-theme-content');
    content.append(customizeCoins(), element('h2', 'customize-name', theme.name), element('div', 'customize-price'));
    const price = content.querySelector('.customize-price');
    price.append(icon('hud-coin'), element('span', '', theme.price > 0 ? number.format(theme.price) : 'FREE'));
    const nav = element('div', 'camera-panel-nav customize-nav theme-customize-nav');
    nav.append(hint('left', 'RETURN'), element('span', 'camera-hint customize-nav-browse', 'BROWSE'),
      hint('right', 'RUNNER'));
    nav.children[1].append(arrow('down'), arrow('up'));
    const target = panels.get('themes');
    target.replaceChildren(content, nav);
    target.dataset.themeId = theme.id;
  }

  function setRunnerIndex(step) {
    const previous = runners[runnerIndex];
    runnerIndex = (runnerIndex + step + runners.length) % runners.length;
    Platformer.previewRunner(runners[runnerIndex], { previous, step });
    drawCharacters();
    announcement.textContent = runners[runnerIndex].name;
  }

  function setThemeIndex(step) {
    const themes = ThemeManager.themes;
    themeIndex = (themeIndex + step + themes.length) % themes.length;
    ThemeManager.select(themes[themeIndex].id);
    Platformer.invalidate();
    drawThemes();
    announcement.textContent = themes[themeIndex].name;
  }

  function drawHighscores() {
    const entries = GameRecords.entries;
    const content = element('div', 'records-content menu-list-window');
    if (!entries.length) {
      content.append(element('p', 'records-empty', 'NO RUNS ON RECORD'));
    } else {
      const table = element('table', 'scores-table');
      table.setAttribute('aria-label', 'Local highscore entries');
      const columns = table.createTHead().insertRow();
      for (const label of ['#', 'PROFILE', 'SCORE', 'DATE']) {
        const heading = element('th', '', label);
        heading.scope = 'col';
        columns.append(heading);
      }
      const rows = table.createTBody();
      entries.forEach((entry, index) => {
        const row = rows.insertRow();
        for (const value of [
          index + 1,
          entry.profile ?? '—',
          number.format(entry.score),
          entry.date ? date.format(new Date(entry.date)) : '—'
        ]) row.append(element('td', '', value));
      });
      content.append(table);
    }
    drawPanel('highscores', HIGHSCORES_MENU, content, [
      hint('down', 'RETURN'), hint('up', 'STATS')
    ]);
    const labels = panels.get('highscores').querySelectorAll('.camera-hint-label');
    fitList('highscores', content, [...content.querySelectorAll('tbody tr')], null, (top, more) => {
      scoresTop = top;
      scoresCanScrollDown = more;
      labels[0].textContent = more ? 'SCROLL' : 'RETURN';
      labels[1].textContent = top ? 'SCROLL' : 'STATS';
    });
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
      card.append(element('dt', '', label), element('dd', '',
        format === 'time' ? duration(value) : format === 'average' ? average.format(value) : number.format(value)
      ));
      list.append(card);
    }
    drawPanel('statistics', STATISTICS_MENU, list, [hint('left', 'RETURN'), hint('down', 'HIGHSCORES')]);
  }

  function drawPractice() {
    const content = element('div', 'practice-menu-value');
    content.append(element('strong', '', practiceSpeeds[practiceIndex]),
      element('span', '', `${Math.round(GameRules.bpmAt(practiceSpeeds[practiceIndex]))} BPM`));
    const speed = hint('up', 'SPEED');
    speed.append(arrow('down'));
    drawPanel('practice', PRACTICE_MENU, content, [
      hint('left', 'RETURN'), speed, hint('right', 'START')
    ], counter(practiceIndex, practiceSpeeds.length));
  }

  let lobbyHighscoreLabel;
  let lobbyHighscoreName;
  function buildHomeOptions() {
    const directions = { runner: 'left', scores: 'up', settings: 'down', play: 'right' };
    for (const side of ['top', 'bottom']) {
      const row = lobbyControls.querySelector(`.lobby-${side}`);
      const { offset, gap, fontSize, columns, justify, items } = LOBBY_UI[side];
      row.style.setProperty('--lobby-row-offset', offset);
      Object.assign(row.style, { gap, fontSize, gridAutoColumns: columns, justifyContent: justify });
      row.replaceChildren(...items.map(({ id, label, align }) => {
        const node = ['highscore', 'coins', 'profile'].includes(id) ? element('span', 'camera-hint') : hint(directions[id], label);
        node.classList.add(`lobby-item-${id}`);
        if (id === 'highscore') {
          lobbyHighscoreLabel = element('span', '');
          lobbyHighscoreName = label;
          node.append(icon('led-star'), lobbyHighscoreLabel);
        } else if (id === 'coins') {
          const coinIcon = icon('hud-coin');
          coinIcon.setAttribute('role', 'img');
          coinIcon.setAttribute('aria-label', 'Coins');
          node.append(coinIcon, element('span', 'lobby-coins-value', number.format(GameRecords.coins)));
          node.setAttribute('aria-label', `Coins ${number.format(GameRecords.coins)}`);
        } else if (id === 'profile') {
          const profileIcon = element('span', 'lobby-profile-icon');
          profileIcon.setAttribute('aria-hidden', 'true');
          node.append(profileIcon, element('span', 'lobby-profile-name', GameRecords.profileName || 'PLAYER 1'));
          node.setAttribute('aria-label', GameRecords.profileName || 'PLAYER 1');
        }
        node.style.justifySelf = align;
        return node;
      }));
    }
  }
  buildHomeOptions();

  function drawHomeOptions() {
    if (lobbyHighscoreLabel) {
      const best = number.format(GameRecords.highscore);
      const text = lobbyHighscoreName ? `${lobbyHighscoreName} ${best}` : best;
      if (lobbyHighscoreLabel.textContent !== text) {
        lobbyHighscoreLabel.textContent = text;
        lobbyHighscoreLabel.parentElement.setAttribute('aria-label', `${lobbyHighscoreName || 'Highscore'} ${best}`);
      }
    }
    const coinBalance = number.format(GameRecords.coins);
    const coinValue = lobbyControls.querySelector('.lobby-coins-value');
    if (coinValue) {
      coinValue.textContent = coinBalance;
      coinValue.parentElement.setAttribute('aria-label', `Coins ${coinBalance}`);
    }
    const profileName = GameRecords.profileName || 'PLAYER 1';
    const profileValue = lobbyControls.querySelector('.lobby-profile-name');
    if (profileValue) {
      profileValue.textContent = profileName;
      profileValue.parentElement.setAttribute('aria-label', profileName);
    }
    delete footer.dataset.view;
    footer.hidden = true;
    lobbyControls.hidden = false;
  }

  function prepareHome({ welcome = false } = {}) {
    MenuCamera.place(hud, 'home');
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
    if (GameMenu.gameMode === 'PI CODE') {
      if (welcome) drawHomeOptions();
      document.documentElement.dataset.piScreen = 'home';
      const steps = [{ ...LOBBY_UI.modeTitle, text: 'PI CODE', variant: 'lobby-mode-title' },
        { ...LOBBY_UI.pressToStart, variant: 'lobby-press-play' }];
      if (landscape.matches) steps.push({ ...LOBBY_UI.holdToPractice,
        text: document.querySelector('#pi-rotate-guide'), variant: 'lobby-press-play' });
      ScreenText.playSequence(steps);
      return;
    }
    const steps = [
      { ...LOBBY_UI.modeTitle, variant: 'lobby-mode-title' },
      { ...LOBBY_UI.pressToStart, variant: 'lobby-press-play' },
      { ...LOBBY_UI.holdToPractice, variant: 'lobby-press-play' }
    ];
    if (welcome) {
      steps.unshift({ ...LOBBY_UI.welcome, variant: 'lobby-mode-title' });
      ScreenText.playSequence(steps, { repeatFrom: 1, onLoopStart: drawHomeOptions });
    } else {
      ScreenText.playSequence(steps);
    }
  }

  const draw = { home: prepareHome, settings: drawSettings, characters: drawCharacters, themes: drawThemes,
    highscores: drawHighscores, statistics: drawStatistics, practice: drawPractice };
  function blocksInput() {
    return startingUp || MenuCamera.moving || performance.now() < lockedUntil;
  }
  function enterHome(options) {
    Platformer.enterRunner(runners[runnerIndex], 'home');
    prepareHome(options);
    playHomeSequence(options);
  }
  function go(target, outgoing = view) {
    cancelHold();
    clearTimeout(settingsDescriptionTimer);
    clearTimeout(settingsIndicatorTimer);
    settingsPanel.removeAttribute('data-indicators-lit');
    settingsPanel.querySelector('[data-show-description]')?.removeAttribute('data-show-description');
    settingsConfirmed = false;
    ScreenText.clear();
    if (target === 'characters') Platformer.previewRunner(runners[runnerIndex]);
    if (target === 'practice') {
      Platformer.setPracticeTempo(GameRules.bpmAt(practiceSpeeds[practiceIndex]));
    } else if (view === 'practice') {
      Platformer.setPracticeTempo(0);
    }
    delete document.documentElement.dataset.piScreen;
    selectPanel(outgoing, target);
    draw[target]();
    MenuCamera.move(target, () => {
      if (target !== 'characters') Platformer.hidePreview();
      view = target;
      lockedUntil = performance.now() + MENU_TRANSITIONS.settleMs;
      selectPanel(view);
      if (view === 'settings') scheduleSettingsDescription();
      if (view === 'home') {
        Platformer.enterRunner(runners[runnerIndex], 'home');
        playHomeSequence();
      }
      else if (view === 'practice') Platformer.enterRunner(runners[runnerIndex], 'practice');
      else Platformer.hideRunner();
      announcement.textContent = view === 'home' ? 'RETURN' : panels.get(view).getAttribute('aria-label');
    });
  }
  function startPractice() {
    savePreference('practiceSpeed', practiceSpeeds[practiceIndex]);
    document.dispatchEvent(new CustomEvent('practice-start-request', { detail: { startingSpeed: practiceSpeeds[practiceIndex] } }));
  }

  function cancelHold() {
    if (!activeHold) return;
    const { frame, ring, label, normalLabel } = activeHold;
    cancelAnimationFrame(frame);
    ring?.removeAttribute('data-holding');
    ring?.style.removeProperty('--hold-progress');
    if (label) label.textContent = normalLabel;
    activeHold = undefined;
  }

  function completeHold(held, longPress) {
    cancelHold();
    if (view !== held.view || blocksInput() || GameSession.phase !== 'idle') return;
    if (longPress) held.action.hold();
    else held.action.tap?.();
  }

  function beginHold(direction, action) {
    const container = view === 'home' ? lobbyControls : panels.get(view);
    const ring = container.querySelector(`.camera-arrow[data-arrow="${direction}"]`);
    const hint = ring?.closest('.camera-hint');
    const label = hint?.querySelector('.camera-hint-label');
    const held = { direction, action, view, ring, label, normalLabel: label?.textContent, startedAt: performance.now() };
    activeHold = held;
    ring?.setAttribute('data-holding', '');
    if (label && action.label) label.textContent = action.label;
    function tick(now) {
      const progress = Math.max(0, Math.min(1, (now - held.startedAt) / action.duration));
      ring?.style.setProperty('--hold-progress', progress);
      if (progress >= 1) completeHold(held, true);
      else held.frame = requestAnimationFrame(tick);
    }
    held.frame = requestAnimationFrame(tick);
  }

  document.addEventListener('game-button-release', ({ detail: { color, cancelled } }) => {
    const held = activeHold;
    if (!held || held.direction !== directions[color]) return;
    if (cancelled) cancelHold();
    else completeHold(held, performance.now() - held.startedAt >= held.action.duration);
  });

  document.addEventListener('game-button-press', ({ detail: { color } }) => {
    if (blocksInput() || window.GameSession?.blocksMenu) return;
    const direction = directions[color];
    if (!direction) return;
    cancelHold();
    if (GameSession.phase === 'practice-result') {
      if (direction === 'right') {
        startPractice();
      } else if (direction === 'left') {
        GameSession.leave();
        go('home', null); // The practice menu was already hidden by the run.
        GameLights.standby(standbyIdleSeconds);
      }
      return;
    }
    GameLights.standby(standbyIdleSeconds);
    if (view === 'home' && direction === 'right' && GameMenu.gameMode === 'PI CODE') {
      // Finish dispatching the menu press before accepting the first decimal.
      queueMicrotask(menuHolds.home.right.tap);
      return;
    }
    const holdAction = menuHolds[view]?.[direction];
    if (holdAction) return beginHold(direction, holdAction);
    if (view === 'home') {
      go({ left: 'characters', down: 'settings', up: 'highscores' }[direction]);
    } else if (view === 'settings') {
      const rows = visibleSettings();
      if (direction === 'up' && settingsIndex === 0) return go('home');
      lightSettingsIndicators();
      if (direction === 'up' || direction === 'down') {
        const nextIndex = Math.min(rows.length - 1, settingsIndex + (direction === 'up' ? -1 : 1));
        if (nextIndex !== settingsIndex) settingsConfirmed = false;
        settingsIndex = nextIndex;
      } else {
        const setting = rows[settingsIndex];
        if (setting.type === 'placeholder') return;
        if (setting.type === 'confirm') {
          if (direction === 'right' && !settingsConfirmed) {
            beginHold(direction, {
              duration: setting.holdMs,
              hold: () => {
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
          if (setting.id === 'gameMode') {
            applyModeLayout();
          }
        } else {
          GameAudio.setVolume(setting.channel, GameAudio.getVolume(setting.channel) + step);
          if (setting.preview) GameAudio.tone(color);
          if (setting.previewEffect) GameAudio.effect(setting.previewEffect);
        }
      }
      drawSettings();
      const setting = rows[settingsIndex];
      announcement.textContent = `${setting.label}: ${settingsValue(setting)}`;
    } else if (view === 'characters') {
      if (direction === 'left') go('themes');
      else if (direction === 'up' || direction === 'down') setRunnerIndex(direction === 'down' ? 1 : -1);
      else if (direction === 'right') {
        const runner = runners[runnerIndex];
        if (!unlockedRunners.has(runner.id)) {
          if (!GameRecords.spendCoins(runner.price || 0)) {
            announcement.textContent = 'NOT ENOUGH COINS';
            return;
          }
          unlockedRunners.add(runner.id);
          try { localStorage.setItem('nopeustesti.unlockedRunners', JSON.stringify([...unlockedRunners])); } catch {}
          drawCharacters();
          announcement.textContent = `${runner.name} UNLOCKED`;
          return;
        }
        try { localStorage.setItem(characterKey, runner.id); } catch {}
        go('home');
      }
    } else if (view === 'themes') {
      if (direction === 'right') go('characters');
      else if (direction === 'left') go('home');
      else if (direction === 'up' || direction === 'down') setThemeIndex(direction === 'down' ? 1 : -1);
    } else if (view === 'highscores') {
      if (direction === 'down' && scoresCanScrollDown) {
        scoresTop++;
        drawHighscores();
      } else if (direction === 'up' && scoresTop > 0) {
        scoresTop--;
        drawHighscores();
      } else if (direction === 'down') {
        scoresTop = 0;
        go('home');
      } else if (direction === 'up') go('statistics');
    } else if (view === 'statistics') {
      if (direction === 'left') go('home');
      else if (direction === 'down') go('highscores');
    } else if (view === 'practice') {
      if (direction === 'left') go('home');
      else if (direction === 'right') startPractice();
      else {
        practiceIndex = Math.max(0, Math.min(practiceSpeeds.length - 1, practiceIndex + (direction === 'up' ? 1 : -1)));
        Platformer.setPracticeTempo(GameRules.bpmAt(practiceSpeeds[practiceIndex]));
        drawPractice();
        announcement.textContent = `Starting speed ${practiceSpeeds[practiceIndex]}`;
      }
    }
  });

  window.GameMenu = {
    get current() { return view; },
    get gameMode() {
      return settingsValue(SETTINGS_MENU.rows.find(row => row.id === 'gameMode'));
    },
    get lives() { return Number(settingsValue(SETTINGS_MENU.rows.find(row => row.id === 'lives'))); },
    get piHints() {
      const setting = SETTINGS_MENU.rows.find(row => row.id === 'piHints');
      return settingsSelections.get(setting) ?? setting.defaultOn;
    },
    get bpmIndicator() {
      const setting = SETTINGS_MENU.rows.find(row => row.id === 'bpmIndicator');
      return settingsSelections.get(setting) ?? setting?.defaultOn ?? false;
    },
    get blocksInput() { return blocksInput(); },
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
        Platformer.setPracticeTempo(GameRules.bpmAt(practiceSpeeds[practiceIndex]));
        drawPractice();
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
    returnFromResults() {
      ResultsScreen.hide();
      runBar.hidden = true;
      view = 'home';
      selectPanel(view);
      prepareHome();
      playHomeSequence();
    },
    prepareForGame(practice) {
      const target = practice ? 'practice' : 'home';
      lobbyControls.hidden = true;
      runBar.hidden = practice;
      footer.hidden = !practice;
      MenuCamera.place(hud, target);
      panels.get('practice').hidden = true;
      panels.get('practice').inert = true;
      panels.get('practice').setAttribute('aria-hidden', 'true');
      hud.hidden = false;
      hud.inert = false;
      hud.removeAttribute('aria-hidden');
      if (practice) Platformer.setPracticeTempo(0);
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
