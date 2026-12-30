export function showPerfOverlay() {
  if (document.querySelector('.perf-overlay')) return;

  const sampleMs = 1000;
  const overlay = document.createElement('button');
  overlay.type = 'button';
  overlay.className = 'perf-overlay';
  overlay.textContent = 'Sampling performance…';
  document.body.append(overlay);

  let frame;
  let windowStart;
  let previousFrame;
  const frameGaps = [];
  const scene = document.querySelector('.platformer-scene');
  const renderTimes = [];
  const baselineGaps = [];
  const inputSamples = {
    pointerdown: { frames: 0, max: 0 },
    pointerup: { frames: 0, max: 0 }
  };
  let worldTime, worldPosition, lastStep, tapSteps, lastTapSteps;
  const hitGaps = [];
  const recentHits = [];
  const displayTaps = [];
  let displayTap;
  let scoreBefore, downAt, pointerTimestampMs, lastHandlerMs, hit, worst;
  const recentBeats = [];
  const layoutEvents = [];
  function recordLayout(type, startMs, endMs) {
    layoutEvents.push({ type, startMs, endMs });
    if (layoutEvents.length > 128) layoutEvents.shift();
  }
  function recordViewport(event) {
    const now = performance.now();
    recordLayout((event.currentTarget === window ? 'window.' : 'visualViewport.') + event.type, now, now);
  }
  const viewportEvents = [[window, 'resize'], [window, 'focus'],
    [window.visualViewport, 'scroll'], [window.visualViewport, 'resize']];
  for (const [target, type] of viewportEvents) target?.addEventListener(type, recordViewport, { passive: true });
  function layoutDuring(frames) {
    const since = frames[0].frameTimestampMs - frames[0].ms;
    return layoutEvents.filter(event => event.endMs >= since && event.startMs <= frames[2].renderEndMs);
  }
  function recordBeat(beat) {
    recentBeats.push(beat);
    if (recentBeats.length > 8) recentBeats.shift();
  }
  const save = document.createElement('button');
  save.type = 'button';
  save.className = 'perf-trace-save';
  save.textContent = 'Save hit trace';
  save.hidden = true;
  document.body.append(save);
  const scrollTest = document.createElement('button');
  scrollTest.className = 'perf-trace-save';
  scrollTest.style.left = 'auto';
  scrollTest.style.right = 'env(safe-area-inset-right, 0px)';
  scrollTest.textContent = 'Standalone scroll test';
  document.body.append(scrollTest);
  scrollTest.onclick = () => {
    const { width, height } = document.querySelector('.platformer-scene').getBoundingClientRect();
    const params = new URLSearchParams({ w: width, h: height });
    const step = lastTapSteps?.[0] ?? lastStep;
    if (step?.px > 0) params.set('speed', Math.round(step.px * 1000 / step.ms));
    params.set('v', LOBBY_UI.version.slice(1));
    location.assign('scroll-test.html?' + params);
  };
  save.onclick = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ version: LOBBY_UI.version, ...worst, recentHits, displayTaps }, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'slowest-hit.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  function finishPress() {
    if (scoreBefore === undefined) return;
    if (GameSession.phase === 'playing' && GameSession.score > scoreBefore) {
      lastHandlerMs = performance.now() - downAt;
      hit = { score: GameSession.score, pointerTimestampMs, inputStartMs: downAt, handlerMs: lastHandlerMs,
        latestBeatStartMs: recentBeats.at(-1)?.startMs };
    } else tapSteps = undefined;
    scoreBefore = undefined;
  }
  function recordWorld(now, position, renderStartMs, groundStartMs, groundEndMs, renderEndMs) {
    renderTimes.push(renderEndMs - renderStartMs);
    if (position === null) {
      displayTap = undefined;
      worldTime = worldPosition = lastStep = tapSteps = undefined;
      return;
    }
    if (worldTime !== undefined && now > worldTime) {
      const step = { px: position - worldPosition, ms: now - worldTime, frameTimestampMs: now,
        renderStartMs, groundStartMs, groundEndMs, renderEndMs };
      if (displayTap) {
        displayTap.frames.push(step);
        if (displayTap.frames.length === 3) {
          displayTap.gapMs = Math.max(displayTap.frames[1].ms, step.ms);
          displayTap.layoutEvents = layoutDuring(displayTap.frames);
          displayTaps.push(displayTap);
          if (displayTaps.length > 20) displayTaps.shift();
          displayTap = undefined;
        }
      }
      if (tapSteps) {
        tapSteps.push(step);
        if (tapSteps.length === 3) {
          lastTapSteps = tapSteps;
          const gapMs = Math.max(tapSteps[1].ms, tapSteps[2].ms);
          hitGaps.push(gapMs);
          const sample = { ...hit, gapMs, frames: tapSteps, layoutEvents: layoutDuring(tapSteps),
            beats: recentBeats.filter(beat => beat.endMs >= tapSteps[0].frameTimestampMs - tapSteps[0].ms) };
          recentHits.push(sample);
          if (recentHits.length > 20) recentHits.shift();
          if (!worst || gapMs > worst.gapMs) {
            worst = sample;
            save.hidden = false;
          }
          if (hitGaps.length > 20) hitGaps.shift();
          tapSteps = undefined;
        }
      }
      lastStep = step;
    }
    worldTime = now;
    worldPosition = position;
  }
  function recordInput(event) {
    if (event.type === 'pointerdown' && event.button === 0) {
      // Discard overlapping samples so a scored press cannot contaminate the control.
      displayTap = undefined;
      if (event.target.closest('.display-housing') && !event.target.closest('button') &&
          GameSession.phase === 'playing' && lastStep) {
        tapSteps = undefined;
        displayTap = { score: GameSession.score, pointerTimestampMs: event.timeStamp,
          inputStartMs: performance.now(), latestBeatStartMs: recentBeats.at(-1)?.startMs, frames: [lastStep] };
        return;
      }
    }
    if (event.button !== 0 || !event.target.closest('.game-button')) return;
    const sample = inputSamples[event.type];
    sample.frames = 2;
    sample.max = 0;
    if (event.type === 'pointerdown' && GameSession.phase === 'playing') {
      scoreBefore = GameSession.score;
      downAt = performance.now();
      pointerTimestampMs = event.timeStamp;
      tapSteps = lastStep ? [lastStep] : undefined;
    }
  }
  for (const type of Object.keys(inputSamples)) window.addEventListener(type, recordInput, true);
  window.addEventListener('pointerdown', finishPress);
  const samples = Object.values(inputSamples);
  const longTasks = [];
  const taskObserver = globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')
    ? new PerformanceObserver(entries => longTasks.push(...entries.getEntries()))
    : null;

  function sample(now) {
    windowStart ??= now;
    if (previousFrame !== undefined) {
      const gap = now - previousFrame;
      frameGaps.push(gap);
      if (samples.every(sample => sample.frames === 0)) baselineGaps.push(gap);
      for (const sample of samples) {
        if (sample.frames === 0) continue;
        sample.max = Math.max(sample.max, gap);
        if (--sample.frames === 0) sample.last = sample.max;
      }
    }
    previousFrame = now;

    const elapsed = now - windowStart;
    if (elapsed >= sampleMs) {
      frameGaps.sort((a, b) => a - b);
      const fps = Math.round(frameGaps.length * 1000 / elapsed);
      const p95 = frameGaps[Math.ceil(frameGaps.length * .95) - 1];
      const peak = frameGaps[frameGaps.length - 1];
      let metrics = `${fps} FPS · frame p95/max ${p95.toFixed(1)}/${peak.toFixed(1)} ms`;
      if (renderTimes.length) {
        // Time spent issuing draw calls excludes subsequent GPU/compositor work.
        renderTimes.sort((a, b) => a - b);
        const renderP95 = renderTimes[Math.ceil(renderTimes.length * .95) - 1];
        metrics += ` · ${scene.width}×${scene.height} draw JS p95/max ${renderP95.toFixed(1)}/${renderTimes[renderTimes.length - 1].toFixed(1)} ms`;
        renderTimes.length = 0;
      }
      baselineGaps.sort((a, b) => a - b);
      const baseline = baselineGaps[Math.ceil(baselineGaps.length * .95) - 1];
      if (baseline !== undefined) metrics += ` · outside taps p95 ${baseline.toFixed(1)} ms`;
      if (samples.some(sample => sample.last !== undefined)) {
        metrics += ` · press/release max ${samples.map(sample => sample.last?.toFixed(1) ?? '–').join('/')} ms`;
      }
      if (lastTapSteps) {
        const sorted = [...hitGaps].sort((a, b) => a - b);
        const middle = Math.floor(sorted.length / 2);
        const median = (sorted[middle] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2;
        metrics += ` · ${sorted.length} correct hits: typical longest frame ${median.toFixed(1)} ms`;
        metrics += ` · last hit handler ${lastHandlerMs.toFixed(1)} ms`;
        metrics += ` · ground speed before → after ${lastTapSteps.map(s => Math.round(1000 * s.px / s.ms)).join(' → ')} px/s`;
      }

      if (taskObserver) {
        longTasks.push(...taskObserver.takeRecords());
        const since = now - sampleMs;
        let busyMs = 0;
        for (let i = longTasks.length - 1; i >= 0; i--) {
          const { startTime, duration } = longTasks[i];
          const end = startTime + duration;
          if (end <= since) longTasks.splice(i, 1);
          else busyMs += Math.max(0, Math.min(end, now) - Math.max(startTime, since, windowStart));
        }
        metrics += ` · long tasks ${Math.round(busyMs)} ms/s`;
      }

      const glow = GRAPHICS_CONFIG.glowEnabled ? glowScope || 'all' : 'off';
      overlay.textContent = `${LOBBY_UI.version} · ${Platformer.renderer} · glow ${glow} · ${Platformer.motionMode} · Display taps ${displayTaps.length} · ${metrics}`;
      frameGaps.length = 0;
      baselineGaps.length = 0;
      windowStart = now;
    }

    frame = requestAnimationFrame(sample);
  }

  function updateVisibility() {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      Platformer.setFrameObserver(null);
      GameSession.setBeatObserver(null);
      recentBeats.length = 0;
      layoutEvents.length = 0;
      setLayoutObserver(null);
      displayTap = undefined;
      worldTime = worldPosition = lastStep = tapSteps = lastTapSteps = undefined;
      scoreBefore = undefined;
      hitGaps.length = 0;
      taskObserver?.disconnect();
      frameGaps.length = baselineGaps.length = renderTimes.length = longTasks.length = 0;
      for (const sample of samples) {
        sample.frames = 0;
        sample.last = undefined;
      }
      previousFrame = windowStart = undefined;
      return;
    }

    overlay.textContent = 'Sampling performance…';
    Platformer.setFrameObserver(recordWorld);
    setLayoutObserver(recordLayout);
    GameSession.setBeatObserver(recordBeat);
    taskObserver?.observe({ type: 'longtask' });
    frame = requestAnimationFrame(sample);
  }

  overlay.addEventListener('click', () => {
    setLayoutObserver(null);
    for (const [target, type] of viewportEvents) target?.removeEventListener(type, recordViewport);
    cancelAnimationFrame(frame);
    Platformer.setFrameObserver(null);
    GameSession.setBeatObserver(null);
    taskObserver?.disconnect();
    for (const type of Object.keys(inputSamples)) window.removeEventListener(type, recordInput, true);
    window.removeEventListener('pointerdown', finishPress);
    document.removeEventListener('visibilitychange', updateVisibility);
    overlay.remove();
    save.remove();
    scrollTest.remove();
  });
  document.addEventListener('visibilitychange', updateVisibility);
  updateVisibility();
}
