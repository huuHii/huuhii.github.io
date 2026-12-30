/* Gameplay controls the countdown, cues, and result screen. */
(() => {
  const colors = ['red', 'yellow', 'blue', 'green'];
  const query = new URLSearchParams(location.search);
  const skipHitScoreDisplay = query.get('perf') === '1' && query.get('score') === '0';
  const footer = document.querySelector('.screen-bottom-row');
  const banner = document.querySelector('.practice-mode-label');
  const runBar = document.querySelector('.run-bar');
  const barItems = new Map();
  const coinFormat = new Intl.NumberFormat();
  const { topBar } = GAME_UI;
  for (const [name, value] of Object.entries({
    'top-padding': topBar.topPadding,
    'horizontal-padding': topBar.horizontalPadding,
    'font-size': topBar.fontSize,
    gap: topBar.gap,
    justify: topBar.justifyContent
  })) runBar.style.setProperty('--game-bar-' + name, value);
  let phase = 'idle', practice = false, score = 0, bpm = 0;
  let beats = 0, queue = [], lastColor = null;
  const plannedColors = [];
  let beatTimer = null, clockTimer = null, session = 0, nextBeat = 0;
  let recoveryTimer = null;
  let pi = false, decimals, expected, history, slide, cursorDelay;
  const piDisplay = document.querySelector('.pi-display');
  const piHistory = piDisplay.querySelector('.pi-history');
  const piScore = piDisplay.querySelector('.pi-score');
  function showPi(advance = false) {
    piDisplay.hidden = false;
    piDisplay.toggleAttribute('data-first', score === 0);
    piHistory.textContent = history;
    piScore.textContent = 'SCORE ' + score;
    slide?.cancel();
    cursorDelay?.cancel();
    if (advance && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      cursorDelay = piDisplay.querySelector('.pi-cursor').animate([{ visibility: 'hidden' },
        { visibility: 'hidden' }], PI_RULES.slideMs);
      slide = piHistory.animate([{ transform: 'translateX(1ch)' }, { transform: 'translateX(0)' }],
        { duration: PI_RULES.slideMs, easing: 'ease-out' });
    }
  }
  function startPiWorld() {
    Platformer.startPi(GameMenu.piHints);
    Platformer.previewPi(expected, score);
    showPi();
  }
  let mode, pace, tempo, peakBpm;
  let initialLives, lifeMode, lives = 0, resumeAt = 0;
  let runStartedAt = 0, taps = 0, cueAudio = false;
  let practiceTempo;
  function element(className, value) {
    const node = document.createElement('span');
    node.className = className;
    if (value !== undefined) node.textContent = String(value);
    return node;
  }
  function icon(className) {
    const node = element(`led-icon ${className}`);
    node.setAttribute('aria-hidden', 'true');
    return node;
  }
  function metric(symbol, value) {
    const group = element('game-metric');
    group.append(icon(symbol), element('', value));
    return group;
  }
  function prepareRunBar() {
    barItems.clear();
    runBar.replaceChildren();
    for (const item of topBar.items) {
      if (item.id === 'bpm' && (pi || !GameMenu.bpmIndicator)) continue;
      if (item.id === 'lives' && !lifeMode) continue;
      const node = element('game-metric');
      const text = element('');
      if (item.fontSize) node.style.fontSize = item.fontSize;
      if (item.icon) {
        const symbol = icon(item.icon);
        if (item.iconLabel) {
          symbol.removeAttribute('aria-hidden');
          symbol.setAttribute('role', 'img');
          symbol.setAttribute('aria-label', item.iconLabel);
        }
        node.append(symbol);
      }
      node.append(text);
      runBar.append(node);
      barItems.set(item.id, { text, label: item.label });
      if (item.id === 'lives') {
        const hearts = element('game-hearts');
        hearts.setAttribute('role', 'img');
        node.append(hearts);
        barItems.get(item.id).hearts = hearts;
        renderLives();
        continue;
      }
      renderBarItem(item.id, item.id === 'coins' ? GameRecords.coins : item.value ?? '');
    }
  }
  function renderLives(result = false) {
    const item = barItems.get('lives');
    if (!item?.hearts) return;
    const count = result ? initialLives : lives;
    item.text.textContent = result ? `${count} ${count === 1 ? 'LIFE' : 'LIVES'}` : item.label;
    item.hearts.replaceChildren(...Array.from({ length: count }, () => icon('led-heart')));
    item.hearts.setAttribute('aria-label', result ? `${count} lives` : `${count} remaining`);
  }
  function renderBarItem(id, value) {
    const item = barItems.get(id);
    if (!item) return;
    const displayValue = id === 'coins' ? coinFormat.format(Number(value) || 0) : value;
    const text = [item.label, displayValue].filter(part => part !== '' && part != null).join(' ');
    if (item.text.textContent !== text) item.text.textContent = text;
  }
  function renderFooter(result = false) {
    const tempo = Math.round(bpm);
    if (!practice) {
      renderBarItem('bpm', tempo);
      return;
    }
    const view = result ? 'practice-result' : 'practice-game';
    if (footer.dataset.view === view) {
      if (practiceTempo) updateMetric(practiceTempo, 'BPM', tempo);
      return;
    }
    const nodes = [];
    function footerArrow(direction) {
      const arrow = element('camera-arrow');
      arrow.append(icon(`led-arrow led-arrow-${direction}`));
      return arrow;
    }
    if (result) {
      const menu = element('camera-hint screen-bottom-left');
      menu.append(footerArrow('left'), element('', 'RETURN'));
      nodes.push(menu);
    }
    practiceTempo = GameMenu.bpmIndicator ? metric('led-metronome', tempo) : null;
    if (practiceTempo) {
      updateMetric(practiceTempo, 'BPM', tempo);
      nodes.push(practiceTempo);
    }
    if (result) {
      const replay = element('camera-hint screen-bottom-right');
      replay.append(element('', 'RETRY'), footerArrow('right'));
      nodes.push(replay);
    }
    footer.dataset.view = view;
    footer.replaceChildren(...nodes);
  }
  function updateMetric(node, label, value) {
    const text = String(value);
    if (node.lastElementChild.textContent !== text) node.lastElementChild.textContent = text;
    const name = `${label} ${text}`;
    if (node.getAttribute('aria-label') !== name) node.setAttribute('aria-label', name);
  }
  function renderTime(timeMs) {
    renderBarItem('time', formatRunTime(timeMs));
  }
  function tickClock() {
    const elapsed = performance.now() - runStartedAt;
    renderTime(elapsed);
    clockTimer = setTimeout(tickClock, 1000 - elapsed % 1000);
  }
  function leave() {
    session++;
    pi = false;
    piDisplay.hidden = true;
    delete document.documentElement.dataset.piScreen;
    clearTimeout(beatTimer);
    clearTimeout(clockTimer);
    GameLights.cancel();
    ScreenText.clear();
    GameAudio.stopTone();
    GameButtons.setMenuFeedback(true);
    banner.hidden = true;
    phase = 'idle';
    queue = [];
    if (recoveryTimer !== null) recoverRunner();
    else Platformer.endRun();
  }
  function recoverRunner() {
    clearTimeout(recoveryTimer);
    recoveryTimer = null;
    Platformer.endRun();
    GameMenu.reenterRunner();
  }
  function fail() {
    if (phase !== 'playing') return;
    const failedAt = performance.now();
    clearTimeout(beatTimer);
    GameAudio.stopTone();
    if (!pi && cueAudio) GameAudio.gameOver();
    ScreenText.clear();
    const timeMs = failedAt - runStartedAt;
    if (lifeMode) lives--;
    const final = lives === 0;
    let newHighscore = false;
    if (!practice) {
      newHighscore = GameRecords.saveLife({ mode, pace: pace?.id, lives: pi ? initialLives - lives : initialLives,
        score, taps, timeMs, final });
    }
    if (lifeMode) renderLives();
    if (!final) {
      phase = 'recovering';
      queue.length = plannedColors.length = 0;
      if (!pi) beats--; // Replace the interrupted cue.
      const delay = Math.max(0, GAME_RULES.lifeRecoverySeconds * 1000);
      Platformer.trip(delay);
      if (!pi) GameLights.gameOver(() => {});
      resumeAt = failedAt + delay;
      scheduleResume();
      return;
    }
    phase = 'ending';
    clearTimeout(clockTimer);
    const tripMs = Platformer.trip();
    if (!practice) renderTime(timeMs);
    if (practice) {
      GameLights.gameOver(() => {
        beatTimer = setTimeout(() => {
          recoverRunner();
          GameButtons.setMenuFeedback(true);
          phase = 'practice-result';
          ScreenText.show(String(score), 'static', { variant: 'score' });
          renderFooter(true);
          GameLights.standby();
        }, Math.max(0, failedAt + tripMs - performance.now()));
      });
    } else {
      const resultsSettings = pi ? PI_RESULTS_SCREEN : RESULTS_SCREEN;
      const revealMs = resultsSettings.failureDelaySeconds * 1000;
      if (!pi) GameLights.gameOver(() => {});
      beatTimer = setTimeout(() => {
        GameButtons.setMenuFeedback(true);
        phase = 'result';
        if (lifeMode) renderLives(true);
        piDisplay.hidden = true;
        delete document.documentElement.dataset.piScreen;
        const result = pi ? { score, decimal: '#' + (score + 1) + ' = ' + expected, timeMs }
          : { mode, pace: pace?.title, score, speed: Math.round(peakBpm), timeMs };
        GameMenu.showRunResults({ ...result, newHighscore }, continueToLobby);
      }, revealMs);
      recoveryTimer = setTimeout(recoverRunner, Math.max(tripMs, revealMs));
    }
  }
  function scheduleResume() {
    clearTimeout(beatTimer);
    if (document.hidden) return;
    beatTimer = setTimeout(() => {
      if (phase !== 'recovering' || document.hidden) return;
      GameLights.cancel();
      phase = 'playing';
      if (pi) { startPiWorld(); return; }
      nextBeat = performance.now();
      ScreenText.show(String(score), 'static', { variant: 'score' });
      beat(true);
    }, Math.max(0, resumeAt - performance.now()));
  }
  function continueToLobby(fromButton = false) {
    if (phase !== 'result') return;
    phase = 'idle';
    GameMenu.returnFromResults(fromButton === true);
    GameLights.standby();
  }
  function planColors(count) {
    while (plannedColors.length < count) {
      const candidates = colors.filter(color => color !== lastColor);
      lastColor = candidates[Math.floor(Math.random() * candidates.length)];
      plannedColors.push(lastColor);
      const ahead = plannedColors.length;
      Platformer.planBeat(beats + ahead, GameButtons.actionColor(lastColor), score + queue.length + ahead, beats + ahead);
    }
  }
  function planObstacleCues() {
    planColors(OBSTACLE_SETTINGS.previewBeats);
  }
  let beatObserver;
  function beat(resuming = false) {
    if (phase !== 'playing') return;
    // maxLateBeeps excludes the current beep: 0 requires clearing each before the next.
    if (queue.length > GAME_RULES.maxLateBeeps) { fail(); return; }
    const started = beatObserver && performance.now();
    // Apply a confirmed checkpoint when the next cue takes over the beat timeline.
    const tempoChanged = tempo.confirmScore?.(score, beats);
    bpm = tempo.bpmAt(beats);
    peakBpm = Math.max(peakBpm, bpm);
    const scheduledBeat = nextBeat;
    nextBeat += 60000 / tempo.bpmAt(beats + 1);
    const followingBeatMs = 60000 / tempo.bpmAt(beats + 2);
    if (resuming) {
      Platformer.startRun(scheduledBeat, nextBeat, beats + 1, followingBeatMs, tempo.bpmAt);
    } else if (!beats) {
      Platformer.startRun(scheduledBeat, nextBeat, undefined, followingBeatMs, tempo.bpmAt);
      ScreenText.show('GO!', 'static');
      if (!practice) tickClock();
    } else {
      Platformer.beat(scheduledBeat, nextBeat, followingBeatMs, tempoChanged);
    }
    planColors(1);
    const color = plannedColors.shift();
    GameLights.all(false);
    const litAt = performance.now();
    GameButtons.setLit(color, true);
    queue.push(color);
    if (cueAudio) GameAudio.tone(GameButtons.toneColor(color));
    Platformer.cueLit(litAt);
    beats++;
    renderFooter();
    planObstacleCues();
    beatTimer = setTimeout(() => {
      // Avoid a burst of missed beats after a stalled/hidden browser.
      if (performance.now() - nextBeat > 60000 / bpm) fail();
      else beat();
    }, Math.max(0, nextBeat - performance.now()));
    beatObserver?.({ scheduledMs: scheduledBeat, startMs: started, endMs: performance.now() });
  }
  function start(isPractice, selectedScore = 0, selectedPace) {
    if (window.GameSession.blocksMenu || GameMenu.blocksInput ||
      GameMenu.current !== (isPractice || selectedPace ? 'practice' : 'home')) return;
    leave();
    mode = isPractice ? 'PRACTICE' : GameMenu.gameMode;
    pace = selectedPace;
    pi = mode === 'PI CODE';
    GameMenu.prepareForGame(isPractice);
    practice = isPractice;
    lives = initialLives = practice ? 0 : GameMenu.lives;
    lifeMode = lives > 0;
    const startingScore = isPractice ? selectedScore : 0;
    score = startingScore;
    beats = 0;
    taps = 0;
    lastColor = null;
    plannedColors.length = 0;
    tempo = GameRules.createTempo(mode, pace, startingScore);
    peakBpm = bpm = tempo.bpmAt(0);
    phase = 'ready';
    if (!practice) {
      prepareRunBar();
      renderTime(0);
    }
    banner.hidden = !practice;
    GameButtons.setMenuFeedback(false);
    renderFooter();
    if (pi) {
      document.documentElement.dataset.piScreen = 'playing';
      decimals = piDecimals();
      expected = decimals.next().value;
      history = '3.';
      phase = 'playing';
      runStartedAt = performance.now();
      GameAudio.prepareRun();
      startPiWorld();
      tickClock();
      return;
    }
    const token = session;
    const { holdSeconds } = GAME_COUNTDOWN;
    function showReady() {
      ScreenText.show('READY', 'scroll-stop', { onComplete() {
        GameLights.ready(holdSeconds, () => {
          ScreenText.show('SET', 'static');
          beatTimer = setTimeout(() => {
            phase = 'playing';
            nextBeat = runStartedAt = performance.now();
            beat();
          }, holdSeconds * 1000);
        });
      } });
    }
    GameAudio.prepareRun().then(available => {
      if (session !== token || phase !== 'ready') return;
      cueAudio = available;
      if (available) {
        showReady();
      } else {
        ScreenText.show('VISUAL ONLY', 'static');
        beatTimer = setTimeout(showReady, 900);
      }
    });
  }
  document.addEventListener('game-start-request', event => start(false, 0, event.detail?.pace));
  document.addEventListener('practice-start-request', event => start(true, event.detail.startingSpeed));
  document.addEventListener('coins-collected', event => {
    renderBarItem('coins', GameRecords.addCoins(event.detail.count));
  });
  document.addEventListener('game-button-press', event => {
    if (phase === 'result' && event.detail.color === (pi ? '6' : 'green')) {
      continueToLobby(true);
      return;
    }
    if (phase !== 'playing') return;
    taps++;
    if (pi) {
      const digit = event.detail.color;
      if (digit !== expected) { fail(); return; }
      // Only a short tail can fit on the glass. The generator keeps its full precision.
      history = (history + digit).slice(-40);
      score++;
      expected = decimals.next().value;
      Platformer.stepPi(digit, score, expected);
      showPi(true);
      return;
    }
    if (!queue.length) return;
    if (event.detail.color !== queue[0]) { fail(); return; }
    queue.shift();
    Platformer.act(GameButtons.actionColor(event.detail.color), beats - queue.length);
    score++;
    if (!skipHitScoreDisplay) ScreenText.show(String(score), 'static', { variant: 'score' });
  });
  document.addEventListener('visibilitychange', () => {
    if (phase === 'recovering') { scheduleResume(); return; }
    if (!document.hidden) return;
    if (phase === 'playing' && !pi) fail();
    if (phase === 'ready') {
      leave();
      GameMenu.restoreAfterReady();
    }
  });
  window.GameSession = {
    setBeatObserver(observer) { beatObserver = observer; },
    get phase() { return phase; },
    get blocksMenu() { return phase !== 'idle' && phase !== 'practice-result'; },
    get score() { return score; },
    get bpm() { return bpm; },
    leave
  };
})();
