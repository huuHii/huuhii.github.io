/* Gameplay controls the countdown, cues, and result screen. */
(() => {
  const colors = ['red', 'yellow', 'blue', 'green'];
  const query = new URLSearchParams(location.search);
  const skipHitScoreDisplay = query.get('perf') === '1' && query.get('score') === '0';
  const footer = document.querySelector('.screen-bottom-row');
  const banner = document.querySelector('.practice-mode-label');
  const runBar = document.querySelector('.run-bar');
  const barItems = new Map();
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
  const sprintDisplay = document.querySelector('.sprint-display');
  const sprintTime = sprintDisplay.querySelector('.sprint-time');
  const sprintProgress = sprintDisplay.querySelector('.sprint-progress');
  let sprintGoal = 0, sprintFrame, sprintInterval, sprintLitAt;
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
  let animalRun, discoveries;
  let mode, pace, tempo, peakBpm;
  let initialLives, lifeMode, lives = 0, resumeAt = 0;
  let runStartedAt = 0, taps = 0, coinsCollected = 0, cueAudio = false;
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
      if (sprintGoal && (item.id === 'time' || item.id === 'bpm')) continue;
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
    const displayValue = id === 'coins' ? formatCoins(Number(value) || 0) : value;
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
    Platformer.resetMilestones();
    ResultConfetti.stop();
    cancelAnimationFrame(sprintFrame);
    sprintDisplay.hidden = true;
    sprintGoal = 0;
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
    GameAudio.effect('hurt');
    ScreenText.clear();
    const timeMs = failedAt - runStartedAt;
    if (lifeMode) lives--;
    const final = !sprintGoal && lives === 0;
    if (final && !pi && cueAudio) GameAudio.gameOver();
    let newHighscore = false;
    if (!practice) {
      newHighscore = GameRecords.saveLife({ mode, pace: pace?.id, lives: pi ? initialLives - lives : initialLives,
        score, taps, timeMs, final });
    }
    if (lifeMode) renderLives();
    if (!final) {
      phase = 'recovering';
      queue.length = plannedColors.length = 0;
      if (!pi && !sprintGoal) beats--; // Replace the interrupted cue.
      const delay = Math.max(0, GAME_RULES.lifeRecoverySeconds * 1000);
      Platformer.trip(delay);
      if (sprintGoal) GameLights.all(false);
      else if (!pi) GameLights.gameOver(() => {});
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
          Platformer.showResultPass();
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
          : { mode, pace: pace?.title, score, speed: Math.round(peakBpm), timeMs, coinsCollected };
        GameMenu.showRunResults({ ...result, newHighscore, rare: animalRun.rare }, continueToLobby);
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
      if (sprintGoal) { startSprint(true); return; }
      nextBeat = performance.now();
      ScreenText.show(String(score), 'static', { variant: 'score' });
      beat(true);
    }, Math.max(0, resumeAt - performance.now()));
  }
  function continueToLobby(fromButton = false) {
    if (phase !== 'result') return;
    phase = 'idle';
    if (discoveries.length && recoveryTimer !== null) recoverRunner();
    GameMenu.returnFromResults(fromButton === true, discoveries);
    GameLights.standby();
  }
  function nextColor() {
    const candidates = colors.filter(color => color !== lastColor);
    lastColor = candidates[Math.floor(Math.random() * candidates.length)];
    return lastColor;
  }
  function tickSprint() {
    sprintTime.textContent = formatSprintTime(performance.now() - runStartedAt);
    sprintFrame = requestAnimationFrame(tickSprint);
  }
  function startSprint(resuming = false) {
    if (!resuming) sprintInterval = 350;
    beats = score;
    Platformer.startSprint(score, () => 60000 / sprintInterval);
    if (!resuming) {
      ScreenText.clear();
      sprintDisplay.hidden = false;
      runStartedAt = performance.now();
      tickSprint();
    }
    sprintCue();
  }
  function sprintCue() {
    planColors(1);
    const color = plannedColors.shift();
    beats++;
    sprintLitAt = performance.now();
    queue.push(color);
    GameLights.all(false);
    GameButtons.setLit(color, true);
    if (cueAudio) GameAudio.tone(GameButtons.toneColor(color), taps === 0);
    sprintProgress.textContent = score + '/' + sprintGoal;
    planColors(Math.min(OBSTACLE_SETTINGS.previewBeats, sprintGoal - beats));
  }
  function finishSprint() {
    const timeMs = performance.now() - runStartedAt;
    phase = 'result';
    cancelAnimationFrame(sprintFrame);
    sprintDisplay.hidden = true;
    GameLights.all(false);
    GameAudio.stopTone();
    Platformer.endRun();
    const newHighscore = GameRecords.saveLife({ mode, lives: 0, score, taps, timeMs, final: true });
    GameButtons.setMenuFeedback(true);
    GameMenu.showRunResults({ mode, score, timeMs, newHighscore }, continueToLobby);
  }
  function planColors(count) {
    while (plannedColors.length < count) {
      plannedColors.push(nextColor());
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
      Platformer.startRun(scheduledBeat, nextBeat, beats + 1, followingBeatMs, tempo.bpmAt, score, mode);
    } else if (!beats) {
      Platformer.startRun(scheduledBeat, nextBeat, undefined, followingBeatMs, tempo.bpmAt, score, mode);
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
    if (cueAudio) GameAudio.tone(GameButtons.toneColor(color), !resuming && beats === 0);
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
    sprintGoal = mode === 'REACTION' ? GameMenu.sprintDistance : 0;
    discoveries = [];
    const options = CHARACTERS_MENU.options.filter(r =>
      r.id !== GameMenu.currentRunner.id &&
      (!isPractice || r.milestone.rarity === 'common') &&
      (!sprintGoal || r.milestone.taps <= sprintGoal));
    animalRun = pi ? { encounters: [] } : planAnimalRun(
      options, GameRecords.statistics, id => GameRecords.discoveredRunner(id)
    );
    Platformer.setEncounters(animalRun.encounters);
    GameMenu.prepareForGame(isPractice);
    practice = isPractice;
    lives = initialLives = practice ? 0 : GameMenu.lives;
    lifeMode = lives > 0;
    const startingScore = isPractice ? selectedScore : 0;
    score = startingScore;
    beats = 0;
    taps = 0;
    coinsCollected = 0;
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
      const cameo = animalRun.encounters.find(r => r.milestone === animalRun.rare);
      // Use 95% of the two holds, leaving time to clear the screen before GO.
      if (cameo) Platformer.showAnimalPass(cameo.id, 2 * holdSeconds * 1000 * .95);
      if (cueAudio) GameAudio.countdown();
      ScreenText.show('READY', 'scroll-stop', { onComplete() {
        GameLights.ready(holdSeconds, () => {
          if (cueAudio) GameAudio.countdown();
          ScreenText.show('SET', 'static');
          beatTimer = setTimeout(() => {
            Platformer.stopResultPass();
            phase = 'playing';
            nextBeat = runStartedAt = performance.now();
            if (sprintGoal) startSprint();
            else beat();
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
  document.addEventListener('coin-bonus', () => renderBarItem('coins', GameRecords.coins));
  document.addEventListener('coins-collected', event => {
    coinsCollected += event.detail.count;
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
    score++;
    const passed = animalRun.encounters.filter(r => r.milestone.taps === score);
    if (passed.length) {
      // The final Reaction tap ends the scene before another animation frame.
      Platformer.recordPass(passed.at(-1).id);
      if (!practice) discoveries.push(...GameRecords.discoverRunners(passed.map(r => r.id)));
    }
    if (sprintGoal) {
      if (score === sprintGoal) finishSprint();
      else {
        // Bound the influence of a pause or an unusually quick tap.
        const interval = performance.now() - sprintLitAt;
        const sample = Math.max(100, sprintInterval * 0.5, Math.min(1200, sprintInterval * 1.6, interval));
        sprintInterval += (sample - sprintInterval) * 0.25;
        Platformer.sprintAction(GameButtons.actionColor(event.detail.color), beats, interval, sprintInterval);
        sprintCue();
      }
      return;
    }
    Platformer.act(GameButtons.actionColor(event.detail.color), beats - queue.length);
    if (!skipHitScoreDisplay) ScreenText.show(String(score), 'static', { variant: 'score' });
  });
  document.addEventListener('visibilitychange', () => {
    if (phase === 'recovering') { scheduleResume(); return; }
    if (!document.hidden) return;
    if (phase === 'playing' && !pi && !sprintGoal) fail();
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
