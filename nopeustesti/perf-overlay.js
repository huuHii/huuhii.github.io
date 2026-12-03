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
  const baselineGaps = [];
  const inputSamples = {
    pointerdown: { frames: 0, max: 0 },
    pointerup: { frames: 0, max: 0 }
  };
  let worldTime, worldPosition, lastStep, tapSteps, lastTapSteps;
  function recordWorld(now, position) {
    if (position === null) {
      worldTime = worldPosition = lastStep = tapSteps = undefined;
      return;
    }
    if (worldTime !== undefined && now > worldTime) {
      const step = { px: position - worldPosition, ms: now - worldTime };
      if (tapSteps) {
        tapSteps.push(step);
        if (tapSteps.length === 3) {
          lastTapSteps = tapSteps;
          tapSteps = undefined;
        }
      }
      lastStep = step;
    }
    worldTime = now;
    worldPosition = position;
  }
  function recordInput(event) {
    if (event.button !== 0 || !event.target.closest('.game-button')) return;
    const sample = inputSamples[event.type];
    sample.frames = 2;
    sample.max = 0;
    if (event.type === 'pointerdown' && lastStep) tapSteps = [lastStep];
  }
  for (const type of Object.keys(inputSamples)) document.addEventListener(type, recordInput, true);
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
      baselineGaps.sort((a, b) => a - b);
      const baseline = baselineGaps[Math.ceil(baselineGaps.length * .95) - 1];
      if (baseline !== undefined) metrics += ` · outside taps p95 ${baseline.toFixed(1)} ms`;
      if (samples.some(sample => sample.last !== undefined)) {
        metrics += ` · press/release max ${samples.map(sample => sample.last?.toFixed(1) ?? '–').join('/')} ms`;
      }
      if (lastTapSteps) {
        const steps = lastTapSteps.map(({ px, ms }) => `${px.toFixed(1)}px/${ms.toFixed(1)}ms`);
        metrics += ` · ground before → after press: ${steps.join(' → ')}`;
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

      overlay.textContent = metrics;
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
      worldTime = worldPosition = lastStep = tapSteps = lastTapSteps = undefined;
      taskObserver?.disconnect();
      frameGaps.length = baselineGaps.length = longTasks.length = 0;
      for (const sample of samples) {
        sample.frames = 0;
        sample.last = undefined;
      }
      previousFrame = windowStart = undefined;
      return;
    }

    overlay.textContent = 'Sampling performance…';
    Platformer.setFrameObserver(recordWorld);
    taskObserver?.observe({ type: 'longtask' });
    frame = requestAnimationFrame(sample);
  }

  overlay.addEventListener('click', () => {
    cancelAnimationFrame(frame);
    Platformer.setFrameObserver(null);
    taskObserver?.disconnect();
    for (const type of Object.keys(inputSamples)) document.removeEventListener(type, recordInput, true);
    document.removeEventListener('visibilitychange', updateVisibility);
    overlay.remove();
  });
  document.addEventListener('visibilitychange', updateVisibility);
  updateVisibility();
}
