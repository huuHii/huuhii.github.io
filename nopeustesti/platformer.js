/* World coordinates are measured in display heights. Every ground sprite shares one scroll distance. */
const Platformer = (() => {
  const canvas = document.querySelector('.platformer-scene');
  const context = canvas.getContext('2d');
  let runnerBounds;
  const milestoneBounds = [];
  // Keep the menu runners above the text inside the existing CRT HUD.
  const runnerLayer = document.createElement('div');
  runnerLayer.className = 'menu-runner-layer';
  runnerLayer.setAttribute('aria-hidden', 'true');
  document.querySelector('.crt-hud').append(runnerLayer);
  const runnerWorld = document.createElement('div');
  runnerWorld.className = 'menu-runner-world';
  const runnerPreview = document.createElement('div');
  runnerPreview.className = 'menu-runner-preview';
  MenuCamera.place(runnerPreview, 'characters');
  const homeArt = document.createElement('canvas');
  const previewArt = Array.from({ length: 3 }, () => document.createElement('canvas'));
  runnerPreview.append(...previewArt);
  runnerWorld.append(homeArt, runnerPreview);
  runnerLayer.append(runnerWorld);
  let runnerCamera;
  let menuMove;
  // WebKit can delay canvas frames on touch. Keep scrolling on the compositor.
  const query = new URLSearchParams(location.search);
  const groundMode = query.get('ground') ?? 'objects';
  // Diagnostic runs keep the scoring clock, sounds and cue sequence unchanged.
  const motionTest = query.get('perf') === '1' ? query.get('motion') : null;
  const steady = motionTest === 'steady';
  const clockOnly = steady || motionTest === 'clock';
  const testCssGround = groundMode === 'css' || groundMode === 'compare' || groundMode === 'objects';
  const groundTileWidth = 128; // matches the repeating texture in .scrolling-ground-test
  let groundStrip, groundMotion, groundUntil = 0;
  let sceneryPlan;
  const scenery = new Map();
  // Keep a small reserve of matching backing stores only for the current run.
  const spareCanvases = [];
  function sceneryCanvas(w, h) {
    const index = spareCanvases.findIndex(image => image.width === w && image.height === h);
    if (index >= 0) {
      const image = spareCanvases.splice(index, 1)[0];
      image.style.cssText = '';
      const brush = image.getContext('2d');
      brush.resetTransform();
      brush.clearRect(0, 0, w, h);
      return image;
    }
    const image = document.createElement('canvas');
    image.width = w;
    image.height = h;
    return image;
  }
  function removeScenery({ element, motion }, reuse) {
    motion.cancel();
    element.remove();
    const image = element.querySelector('canvas');
    if (!image) return;
    if (reuse && spareCanvases.length < 32 && image.width * image.height <= 65536) {
      image.remove();
      spareCanvases.push(image);
    } else {
      image.width = 0;
    }
  }
  function clearScenery() {
    for (const node of scenery.values()) removeScenery(node, false);
    for (const image of spareCanvases) image.width = 0;
    spareCanvases.length = 0;
    scenery.clear();
    sceneryPlan = undefined;
  }
  // Simplify once before copying the same trajectory to every scenery layer.
  // Split at the worst sample until linear interpolation stays within 0.15 CSS px.
  function simplifyTravel(samples) {
    const tolerance = 0.15 / (height * scaleAt(0) * layout.beatSpacing);
    const result = [samples[0]];
    function segment(first, last) {
      const a = samples[first], b = samples[last];
      const slope = (b.beat - a.beat) / (b.time - a.time);
      let worst = tolerance, split;
      for (let i = first + 1; i < last; i++) {
        const point = samples[i];
        const error = Math.abs(point.beat - a.beat - slope * (point.time - a.time));
        if (error > worst) {
          worst = error;
          split = i;
        }
      }
      if (split === undefined) result.push(b);
      else {
        segment(first, split);
        segment(split, last);
      }
    }
    segment(0, samples.length - 1);
    return result;
  }
  function planSteadyTravel() {
    // One animation spans several cues. Only the startup ramp is nonlinear.
    const origin = run.beats;
    const beats = [];
    if (origin === 1 && run.rampBeats) {
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        beats.push({ time: run.beatMs * run.rampBeats * t, beat: run.rampBeats * (1 + t * t) / 2 });
      }
    } else beats.push({ time: 0, beat: 0 });
    let elapsed = run.beatMs;
    for (let i = 1; i <= 8; i++) {
      beats.push({ time: elapsed, beat: i });
      if (i < 8) elapsed += 60000 / run.bpmAt(origin + i);
    }
    sceneryPlan = { beats, elapsed, startedAt: run.startedAt,
      worldStart: beatOrigin + origin * layout.beatSpacing,
      cloudStart: run.cloudOrigin + origin * cloudBeatDistance };
    groundUntil = run.startedAt + elapsed;
  }
  function planScenery(now) {
    if (steady && !run.sprint) return planSteadyTravel();
    // Predict the current response until the next cue, plus headroom for a late
    // timer. A scored press changes the braking limit and invalidates this plan.
    const preview = { ...run };
    let nudge = cameraNudge;
    const elapsed = run.sprint ? 2000 : Math.max(100, run.startedAt + run.beatMs - now + 100);
    const steps = Math.ceil(elapsed / (1000 / 60));
    const dt = elapsed / steps;
    const beats = [{ time: 0, beat: 0 }];
    const cameraScale = width / (height * scaleAt(centerDepth));
    const origin = run.position - nudge * cameraScale / layout.beatSpacing;
    for (let i = 1; i <= steps; i++) {
      const time = i * dt;
      advanceRunPosition(now + time, preview);
      nudge = nextCameraNudge(now + time, dt / 1000, nudge);
      if (i % 2 === 0 || i === steps) {
        const beat = preview.position - nudge * cameraScale / layout.beatSpacing - origin;
        beats.push({ time: i === steps ? elapsed : time, beat });
      }
    }
    sceneryPlan = { beats: simplifyTravel(beats), elapsed, startedAt: now,
      worldStart: beatOrigin + origin * layout.beatSpacing,
      cloudStart: run.cloudOrigin + origin * cloudBeatDistance };
    groundUntil = now + elapsed;
  }
  function planGroundMotion() {
    const tile = groundTileWidth;
    const pixelsPerBeat = height * travelScale * layout.beatSpacing;
    const worldStart = beatOrigin + run.beats * layout.beatSpacing;
    const atBeat = worldStart * height * travelScale;
    let phase = ((atBeat % tile) + tile) % tile;
    let elapsed = 0;
    const frames = [];
    function point(ms, x) {
      frames.push({ offset: ms, transform: `translateX(${-x}px)` });
    }
    point(0, phase);
    const beatCount = 32;
    for (let ahead = 0; ahead < beatCount; ahead++) {
      const duration = ahead === 0 ? run.beatMs : 60000 / run.bpmAt(run.beats + ahead);
      // The diagnostic texture repeats every tile. Both transforms at a wrap show identical pixels.
      for (let edge = tile - phase; edge <= pixelsPerBeat; edge += tile) {
        const crossing = elapsed + duration * edge / pixelsPerBeat;
        point(crossing, tile);
        point(crossing, 0);
      }
      phase = (phase + pixelsPerBeat) % tile;
      point(elapsed + duration, phase);
      elapsed += duration;
    }
    groundUntil = run.startedAt + elapsed;
    for (const frame of frames) frame.offset /= elapsed;
    groundMotion?.cancel();
    groundMotion = groundStrip.animate(frames, { duration: elapsed, fill: 'both' });
    groundMotion.startTime = run.startedAt;
  }
  function hideGroundStrip() {
    if (!groundStrip || groundStrip.hidden) return;
    groundMotion?.cancel();
    groundMotion = null;
    groundUntil = 0;
    groundStrip.hidden = true;
    clearScenery();
  }
  function showGroundStrip(now) {
    if (!testCssGround) return false;
    if (!run || run.pi || fall || ((!groundStrip || groundStrip.hidden) && now < run.startedAt) ||
        (groundMode !== 'objects' && run.beats === 1 && now < run.startedAt + run.rampBeats * run.beatMs)) {
      hideGroundStrip();
      return false;
    }
    if (!groundStrip) {
      groundStrip = document.createElement(groundMode === 'objects' ? 'canvas' : 'div');
      groundStrip.className = groundMode === 'objects' ? 'scenery-ground-line' : 'scrolling-ground-test';
      groundStrip.hidden = true;
      groundStrip.setAttribute('aria-hidden', 'true');
      if (groundMode === 'compare') {
        const reference = document.createElement('div');
        reference.className = 'ground-reference-window';
        reference.setAttribute('aria-hidden', 'true');
        reference.append(document.createElement('span'));
        canvas.before(reference);
        groundStrip.classList.add('has-reference');
        // Keep both lanes under the same scene filter, but animate them independently.
        reference.after(groundStrip);
      } else {
        canvas.before(groundStrip);
      }
    }
    if (groundStrip.hidden || now >= groundUntil) {
      groundStrip.removeAttribute('hidden');
      if (groundMode === 'objects') {
        updateGroundLine();
      } else {
        const depthScale = travelScale / scaleAt(centerDepth);
        const { maxRight, maxLeft, warningLeft } = settings.timingCamera;
        groundStrip.style.top = (100 * (1 - layout['ground-line'])) + '%';
        groundStrip.style.setProperty('--camera-depth-scale', depthScale);
        groundStrip.style.setProperty('--camera-max-right', `${100 * maxRight * depthScale}%`);
        groundStrip.style.setProperty('--camera-max-left', `${100 * Math.max(maxLeft, warningLeft) * depthScale}%`);
      }
      if (groundMode === 'objects') planScenery(now);
      else planGroundMotion();
    }
    return true;
  }
  function updateGroundLine() {
    if (groundStrip.dataset.geometry === sceneGeometry) return;
    groundStrip.dataset.geometry = sceneGeometry;
    const py = height / canvas.height;
    const pixel = groundPixel(py);
    const y = horizonTop(pixel, py);
    const pad = PlatformerSprites.prepareGroundGlow(pixel)?.pad ?? 0;
    groundStrip.width = 1;
    groundStrip.height = Math.round(pixel / py) + 2 * pad;
    groundStrip.style.top = `${y - pad * py}px`;
    groundStrip.style.height = `${groundStrip.height * py}px`;
    const brush = groundStrip.getContext('2d');
    brush.scale(1, 1 / py);
    // Only the glow is continuous. The solid line travels with the bumps.
    PlatformerSprites.drawGroundGlow(brush, 1, pad * py, pixel);
    groundStrip.style.opacity = settings.groundLineOpacity;
  }
  const layout = PLATFORMER_LAYOUT;
  const settings = PLATFORMER_SETTINGS;
  const playerSettings = PLAYER_ANIMATION_SETTINGS;
  const obstacleSettings = OBSTACLE_SETTINGS;
  const idleBeatMs = 60000 / GameRules.bpmAt(0);
  const centerDepth = layout.lanes.center;
  const runnerSprites = new Map();
  const seed = Math.floor(Math.random() * 2 ** 32);
  const runnerFrames = [];
  function loadRunner(runner) {
    const clips = {};
    for (const [name, sheet] of Object.entries(runner.animations ?? {})) {
      const frames = PlatformerSprites.loadFrames(sheet.file, sheet.count, invalidate, sheet);
      clips[name] = { ...CHARACTER_RATES[name], ...sheet, frames };
      for (const frame of frames) {
        frame.sizeScale = sheet === BALL_ROLL ? runner.ballSizeScale : runner.sizeScale;
        frame.referenceHeight = sheet === BALL_ROLL ? sheet.height : runner.animations.idle.height;
        runnerFrames.push(frame);
      }
    }
    const sprite = clips.idle?.frames[0] ?? PlatformerSprites.load(runner.sprite, invalidate);
    if (!clips.idle) runnerFrames.push(sprite);
    sprite.clips = clips;
    return sprite;
  }
  function runnerSprite(runner) {
    if (!runnerSprites.has(runner.id)) {
      const sprite = loadRunner(runner);
      sprite.sizeScale = runner.sizeScale;
      runnerSprites.set(runner.id, sprite);
    }
    return runnerSprites.get(runner.id);
  }
  function runnerHeight(sprite) {
    return sprite?.pixelHeight ? sprite.pixelHeight / canvas.height : layout.player.size * (sprite?.sizeScale ?? 1) * objectScale;
  }
  const obstacleTypes = Object.fromEntries(Object.entries(obstacleSettings.types).map(([name, type]) =>
    [name, { ...type, sprite: PlatformerSprites.load(type.file, invalidate, type.repeatTop) }]
  ));
  const makeTrack = (config, gap, size, salt, makeItem) => ({
    config, salt, makeItem, items: [],
    spacing: (gap[0] + gap[1]) / 2 + size,
    sprites: config.files?.map(file => PlatformerSprites.load(file, invalidate)) ?? []
  });
  const cloudsConfig = BACKGROUND_ANIMATIONS.clouds;
  const cloudBeatDistance = layout.beatSpacing * cloudsConfig.speed;
  // A small set of sizes lets every cloud glow fit in the sprite cache.
  const cloudSizes = Array.from({ length: 8 }, (_, index) =>
    cloudsConfig.size[0] + (cloudsConfig.size[1] - cloudsConfig.size[0]) * index / 7);
  const bumps = makeTrack(settings.bumps, settings.bumps.gap, .12, 1, () => ({}));
  const clouds = makeTrack(cloudsConfig, cloudsConfig.spawnGap, .18, 2, random => ({
    size: cloudSizes[Math.floor(random() * cloudSizes.length)],
    fromBottom: randomBetween(cloudsConfig.fromBottom, random)
  }));
  const particleBand = salt => makeTrack(GROUND_PARTICLES, GROUND_PARTICLES.spawnGap, .025, salt, random =>
    random() < GROUND_PARTICLES.spawnChance ? {
      fraction: randomBetween(GROUND_PARTICLES.fromBottom, random),
      size: randomBetween(GROUND_PARTICLES.length, random)
    } : null);
  const particles = particleBand(3);
  const foreground = particleBand(5);
  const obstacles = [];
  const coinGroups = new Map();
  const coinFrames = PlatformerSprites.loadFrames(COINS_CONFIG.sprite.file, COINS_CONFIG.sprite.frames, invalidate);
  const coinRandom = slotRandom(0, 4);
  const planCoins = WorldCoins.createPlanner(coinRandom);
  const actions = [];
  const sceneInputs = [];
  let width = 0, height = 0, frame = null;
  let frameObserver;
  let objectScale = 1, travelScale = 1, perspectiveSpread = layout.perspectiveSpread;
  let run = null;
  let fall = null;
  let action = null;
  let updatedAt = performance.now();
  let groundDistance = 0;
  let cloudDistance = 0;
  let beatOrigin = 0;
  let cameraNudge = 0;
  let menuPlayer, runnerView, entranceAt, carousel;
  let practiceTempo = 0;
  CHARACTERS_MENU.options.forEach(runnerSprite);
  const sceneSprites = new Set([
    ...runnerFrames, ...bumps.sprites, ...clouds.sprites,
    ...Object.values(obstacleTypes).map(type => type.sprite), ...coinFrames
  ]);
  let warmSize, sceneGeometry, beatLineStamp;
  let spritesLoaded = false;
  const ready = Promise.all([...sceneSprites].map(sprite => sprite.ready)).then(() => {
    spritesLoaded = true;
    resize();
  });

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    ({ width, height } = bounds);
    if (!width || !height || !context) return;
    const portrait = run?.pi || document.documentElement.dataset.orientation === 'portrait' ? layout.portrait : null;
    objectScale = portrait?.objectScale ?? 1;
    travelScale = Math.max(0.05, portrait?.travelScale ?? 1);
    perspectiveSpread = portrait?.perspectiveSpread ?? layout.perspectiveSpread;
    if (run?.pi) {
      // A half step places the waiting obstacle on the right. One full step
      // farther along the same track starts the following obstacle offscreen.
      travelScale *= (0.85 - layout.player.x) * width /
        (0.5 * layout.beatSpacing * height * scaleAt(centerDepth));
    }
    const ratio = Math.min(GRAPHICS_CONFIG.canvasPixelRatioCap, window.devicePixelRatio || 1) * GRAPHICS_CONFIG.sceneScale;
    const size = [width, height, ratio, objectScale, travelScale, perspectiveSpread, GRAPHICS_CONFIG.glowFor('scene')].join('/');
    const geometryChanged = sceneGeometry !== size;
    if (geometryChanged) {
      groundUntil = 0;
      clearScenery();
      sceneGeometry = size;
    }
    const pixelWidth = Math.max(1, Math.round(width * ratio));
    const pixelHeight = Math.max(1, Math.round(height * ratio));
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    context.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
    context.imageSmoothingEnabled = false;
    const texturesChanged = spritesLoaded && warmSize !== size;
    if (texturesChanged) {
      PlatformerSprites.setDisplayScale(pixelHeight / height, height);
      prepareSceneTextures();
      warmSize = size;
    }
    if (carousel && (geometryChanged || texturesChanged)) placeRunnerDetails();
    if (menuMove && (geometryChanged || texturesChanged)) {
      buildMenuMove();
      startMenuScene(menuMove.startTime);
    }
    invalidate();
  }
  function darkScreenColor() {
    return GAME_THEME.screenColor.replace(/[0-9a-f]{2}/gi, channel =>
      Math.round(parseInt(channel, 16) * .74).toString(16).padStart(2, '0'));
  }
  let silhouetteColor = darkScreenColor();

  function refreshTheme() {
    silhouetteColor = darkScreenColor();
    PlatformerSprites.refreshTheme();
    clearScenery();
    if (groundStrip) {
      groundMotion?.cancel();
      groundMotion = null;
      groundUntil = 0;
      groundStrip.hidden = true;
      delete groundStrip.dataset.geometry;
    }
    warmSize = undefined;
    beatLineStamp = undefined;
    resize();
  }
  document.addEventListener('game-theme-change', refreshTheme);
  document.addEventListener('glow-change', resize);
  new ResizeObserver(resize).observe(canvas);
  window.addEventListener('resize', resize);
  function watchPixelRatio() {
    matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener('change', () => {
      resize();
      watchPixelRatio();
    }, { once: true });
  }
  watchPixelRatio();

  function cuePosition(now, state) {
    // The timer may have delivered the new beat before this frame's timestamp,
    // or may still be pending after the boundary. Sample the scheduled timeline.
    const previous = now < state.startedAt ? state.previousBeat : null;
    const { beats, startedAt, beatMs } = previous ?? state;
    // The timer may be late even though the next tempo is already scheduled.
    const pastBoundary = now - (startedAt + beatMs);
    if (!previous && pastBoundary >= 0) return beats + 1 + pastBoundary / state.followingBeatMs;
    const fraction = Math.max(0, (now - startedAt) / beatMs);
    if (beats === 1 && fraction < state.rampBeats) {
      // With linear acceleration, travel grows with the square of elapsed time.
      return 1 + (state.rampBeats + fraction ** 2 / state.rampBeats) / 2;
    }
    return beats + fraction;
  }
  function actionBeat(cueBeat) {
    return cueBeat + 1;
  }
  function advanceRunPosition(now, state = run) {
    const clockPosition = cuePosition(now, state);
    const elapsed = Math.max(0, clockPosition - state.clockPosition);
    state.clockPosition = Math.max(state.clockPosition, clockPosition);
    if (clockOnly && !state.sprint) {
      state.position = state.clockPosition;
      return;
    }
    const { graceBeats, brakeBeats, speedSmoothingBeats, maxRate } = settings.timingTravel;
    const target = state.clockPosition - graceBeats - state.responseDelay;
    const error = target - state.position;
    const targetRate = state.classic
      ? Math.min(1.12, Math.max(0.65, state.cadence + 0.55 * error))
      : Math.min(state.sprint ? 1.6 : maxRate, Math.max(0, 1 + error));
    const smoothing = state.classic ? 0.42 : speedSmoothingBeats;
    const rate = state.rate + (targetRate - state.rate) * -Math.expm1(-elapsed / smoothing);
    const travel = elapsed * (state.rate + rate) / 2;
    // Ease toward the next unconfirmed action line so a late press can still
    // start the full dodge before the obstacle.
    const limit = actionBeat(state.confirmedCue + 1);
    const gap = Math.max(0, limit - state.position);
    const braking = state.classic ? 0.36 : brakeBeats;
    const brakeAt = Math.max(0, gap - braking);
    const remaining = travel <= brakeAt ? gap - travel :
      (gap - brakeAt) * Math.exp(-(travel - brakeAt) / braking);
    state.position = limit - remaining;
    state.rate = rate;
    state.speed = rate * Math.min(1, remaining / braking);
  }
  function responseBeats(cue, now) {
    let remainingMs = Math.max(0, now - cue.litAt);
    for (let beat = 0; beat < cue.durations.length; beat++) {
      const duration = cue.durations[beat];
      if (remainingMs <= duration) return beat + remainingMs / duration;
      remainingMs -= duration;
    }
    return cue.durations.length;
  }
  function pressCameraTarget(beats) {
    const { maxRight, maxLeft, earlyPressBeats, optimalPressBeats, latePressBeats } = settings.timingCamera;
    if (beats <= earlyPressBeats) return maxRight;
    if (beats >= latePressBeats) return -maxLeft;
    if (beats <= optimalPressBeats) {
      return maxRight * (optimalPressBeats - beats) / (optimalPressBeats - earlyPressBeats);
    }
    return -maxLeft * (beats - optimalPressBeats) / (latePressBeats - optimalPressBeats);
  }
  function cueDurations() {
    const beats = Math.max(settings.timingCamera.latePressBeats, GAME_RULES.maxLateBeeps + 1);
    const durations = [run.beatMs, run.followingBeatMs];
    for (let ahead = 2; ahead < beats; ahead++) {
      durations.push(60000 / run.bpmAt(run.beats + ahead));
    }
    return durations;
  }
  function runnerDistance() {
    return run ? beatOrigin + run.position * layout.beatSpacing : groundDistance;
  }
  function queueSceneInput(apply) {
    sceneInputs.push({ at: performance.now(), apply });
    invalidate();
  }
  function advanceScene(now) {
    // A pending animation frame can be timestamped before a just-delivered tap.
    // Split the timeline at each input so that frame still shows the earlier position.
    while (sceneInputs.length && sceneInputs[0].at <= now) {
      const { at, apply } = sceneInputs.shift();
      advanceWorld(at);
      apply(at);
    }
    advanceWorld(now);
  }
  function nextCameraNudge(now, elapsed, cameraNudge) {
    const { maxRight, maxLeft, warningLeft, latePressBeats, maxSpeed, smoothingSeconds } = settings.timingCamera;
    if (run.sprint) {
      const age = (now - run.startedAt) / run.beatMs;
      const late = Math.min(1, Math.max(0, age - 1.25));
      const target = run.pressNudge * (1 - late) - maxLeft * late;
      const follow = Math.abs(target) > Math.abs(cameraNudge) ? 0.22 : 0.95;
      return cameraNudge + (target - cameraNudge) * -Math.expm1(-elapsed / follow);
    }
    const pending = run.pendingCues[0];
    const warningRange = GAME_RULES.maxLateBeeps - latePressBeats;
    const warningProgress = pending && warningRange > 0 ?
      Math.min(1, Math.max(0, (responseBeats(pending, now) - latePressBeats) / warningRange)) : 0;
    const warningLimit = Math.max(maxLeft, warningLeft);
    let targetNudge = warningProgress > 0 ? -maxLeft - (warningLimit - maxLeft) * warningProgress : run.pressNudge;
    if (run.beats === 1 && run.rampBeats > 0) {
      targetNudge *= Math.min(1, (now - run.startedAt) / (run.beatMs * run.rampBeats));
    }
    const blend = smoothingSeconds > 0 ? -Math.expm1(-elapsed / smoothingSeconds) : 1;
    const step = (targetNudge - cameraNudge) * blend;
    const maxStep = maxSpeed * elapsed;
    return cameraNudge + Math.max(-maxStep, Math.min(maxStep, step));
  }
  function advanceWorld(now) {
    if (now <= updatedAt) return;
    const elapsed = (now - updatedAt) / 1000;
    if (fall?.recoveryMs != null) {
      groundDistance += elapsed * 1000 / run.beatMs * layout.beatSpacing;
    } else if (fall) {
      const t = fall.stopMs > 0 ? Math.min(1, (now - fall.startedAt) / fall.stopMs) : 1;
      groundDistance = fall.startDistance + fall.travel * (1 - (1 - t) ** 2);
    } else if (run?.pi) {
      const travel = elapsed * 1000 / run.beatMs;
      const remaining = run.target - run.position;
      const step = Math.min(remaining, travel * Math.max(1, remaining));
      run.position += run.piHints ? step : Math.max(travel, step);
      groundDistance = runnerDistance();
    } else if (run) {
      advanceRunPosition(now);
      groundDistance = runnerDistance();
      if (!steady) cameraNudge = nextCameraNudge(now, elapsed, cameraNudge);
    } else if (!MenuCamera.reducedMotion) {
      const { x, y } = MenuCamera.position;
      if (practiceTempo) {
        groundDistance += Math.min(elapsed, 0.05) * practiceTempo / 60 * layout.beatSpacing;
      } else {
        const proximity = y >= 0 ? Math.max(0, Math.min(1, x / MENU_TRANSITIONS.positions.characters.x)) : 0;
        groundDistance += Math.min(elapsed, 0.05) * CHARACTERS_MENU.groundSpeed * proximity;
      }
    }
    if (run && !run.pi && !fall) {
      // Parallax follows the same adjusted travel as the runner.
      cloudDistance = run.cloudOrigin + run.position * cloudBeatDistance;
    } else if (!MenuCamera.reducedMotion || run) {
      // Clouds keep drifting even when the player and ground are at rest.
      cloudDistance += Math.min(elapsed, 0.05) * 1000 / (run?.beatMs ?? idleBeatMs) * cloudBeatDistance;
    }
    updatedAt = now;
  }
  function scaleAt(fromBottom) {
    return travelScale * (1 + perspectiveSpread * (1 - fromBottom / layout['ground-line']));
  }
  function projectX(worldX, fromBottom) {
    return width / 2 + worldX * height * scaleAt(fromBottom);
  }
  function menuCloudShift(cameraX) {
    return cameraX * MENU_TRANSITIONS.skyParallax * width / (height * travelScale);
  }
  function timingCameraShift() {
    return height ? cameraNudge * width / (height * scaleAt(centerDepth)) : 0;
  }
  function resetTimingCamera() {
    // Keep the view of both scenery layers when the timing offset is cleared.
    const shift = timingCameraShift();
    groundDistance -= shift;
    cloudDistance -= shift * cloudsConfig.speed;
    cameraNudge = 0;
  }
  function projectY(fromBottom) {
    return height * (1 - fromBottom);
  }
  function runnerX(x) {
    return (x - 0.5) * width / height;
  }
  function beatLineX(beat) {
    const restX = (layout.player.x - 0.5) * width / height / scaleAt(centerDepth);
    return beatOrigin + restX + beat * layout.beatSpacing;
  }
  function obstacleX(obstacle) {
    // The action starts at the leading line; the obstacle sits at the cell's center.
    return beatLineX(obstacle.beat + 0.5);
  }
  function spriteWidth(sprite, size) {
    return size * sprite.width / sprite.height;
  }
  function groundPixel(py) {
    return Math.max(1, Math.round(settings.groundLineWidth / py)) * py;
  }
  function horizonTop(pixel, py) {
    return Math.round((projectY(layout['ground-line']) - pixel / 2) / py) * py;
  }
  function bumpWidth(sprite, pixel, px) {
    return Math.round(sprite.image.naturalWidth * pixel / px) * px;
  }
  function warmRunner(player) {
    if (!player) return;
    PlatformerSprites.prepareRunner(player);
    for (const clip of Object.values(player.clips)) {
      for (const frame of clip.frames) PlatformerSprites.prepareRunner(frame);
    }
  }
  function previewFrames(players, position) {
    const result = [];
    const center = Math.round(position);
    for (let slot = Math.max(0, center - 1); slot <= Math.min(players.length - 1, center + 1); slot++) {
      const player = players[slot];
      const frames = !MenuCamera.reducedMotion && player.clips.run?.frames;
      if (frames) result.push(...frames);
      else result.push(player);
    }
    return result;
  }
  function warmPreview() {
    if (carousel) previewFrames(carousel.players, carousel.position).forEach(PlatformerSprites.prepareRunner);
  }
  // Use idle time in the lobby for the two neighboring animals. If the
  // user moves first, warmPreview finishes the visible clips before the pan.
  function queuePreview(runner) {
    if (!window.requestIdleCallback || !GRAPHICS_CONFIG.glowFor('scene')) return;
    const options = CHARACTERS_MENU.options;
    const pending = previewFrames(options.map(runnerSprite), options.indexOf(runner))
      .filter(sprite => !sprite.stamps.length);
    function next() {
      if (run || menuMove || carousel || menuPlayer !== runnerSprite(runner) || runnerView !== 'home') return;
      PlatformerSprites.prepareRunner(pending.pop());
      if (pending.length) requestIdleCallback(next);
    }
    if (pending.length) requestIdleCallback(next);
  }
  function prepareSceneTextures() {
    const px = width / canvas.width;
    const py = height / canvas.height;
    const pixel = groundPixel(py);
    for (const sprite of sceneSprites) sprite.stamps.length = 0;
    for (const sprite of runnerFrames) {
      if (!sprite.width) continue;
      const sourceHeight = sprite.height;
      const target = layout.player.size * sprite.sizeScale * objectScale * canvas.height;
      const scale = target / (sprite.referenceHeight ?? sourceHeight);
      sprite.pixelHeight = Math.max(1, Math.round(sourceHeight * scale));
      sprite.pixelWidth = Math.max(1, Math.round(sprite.width * sprite.pixelHeight / sourceHeight));
    }
    warmRunner(menuPlayer);
    warmPreview();
    RunnerEffects.prepare(canvas.height * objectScale / LED_REFERENCE_HEIGHT);
    for (const depth of Object.values(layout.lanes)) {
      const coinSize = COINS_CONFIG.sprite.size * objectScale * height * scaleAt(depth) / scaleAt(centerDepth);
      for (const sprite of coinFrames) {
        if (sprite.width) PlatformerSprites.prepare(sprite, coinSize * sprite.width / sprite.image.naturalHeight, coinSize);
      }
      for (const type of Object.values(obstacleTypes)) {
        const size = height * obstacleSize({ type, depth });
        if (type.sprite.width) PlatformerSprites.prepare(type.sprite, spriteWidth(type.sprite, size), size);
      }
    }
    if (settings.showBeatLines) beatLineStamp = PlatformerSprites.prepareBeatLine(settings.beatLineWidth, height * layout['ground-line']);
    for (const sprite of clouds.sprites) {
      for (const fraction of cloudSizes) {
        const size = fraction * height * objectScale;
        PlatformerSprites.prepare(sprite, spriteWidth(sprite, size), size);
      }
    }
    for (const sprite of bumps.sprites) {
      PlatformerSprites.prepare(sprite, bumpWidth(sprite, pixel, px), sprite.image.naturalHeight * pixel);
    }
    PlatformerSprites.prepareGroundGlow(pixel);
    const { length, opacity, spawnChance, thickness } = GROUND_PARTICLES;
    if (GRAPHICS_CONFIG.glowFor('scene') && opacity > 0 && spawnChance > 0) {
      const rows = Math.max(1, Math.round(thickness / py));
      for (let columns = Math.max(1, Math.round(length[0] / px)); columns <= Math.round(length[1] / px); columns++) {
        PlatformerSprites.prepareParticle(columns, rows);
      }
    }
  }
  function randomBetween([min, max], random) {
    return min + (max - min) * random();
  }
  function slotRandom(slot, salt) {
    let state = seed ^ Math.imul(slot, 0x9e3779b1) ^ Math.imul(salt, 0x85ebca6b);
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) | 0;
      const mixed = Math.imul(state ^ (state >>> 16), 0x21f0aaad);
      return ((mixed ^ (mixed >>> 15)) >>> 0) / 2 ** 32;
    };
  }
  function updateTrack(track, left, right) {
    const { config, items, sprites, spacing, salt } = track;
    const first = Math.floor(left / spacing) - 1;
    const last = Math.ceil(right / spacing) + 1;
    if (first === track.first && last === track.last) return;
    let start = first;
    // As the world scrolls forward, only generate slots entering the viewport.
    if (first >= track.first && first <= track.last && last >= track.last) {
      let expired = 0;
      while (expired < items.length && items[expired].slot < first) expired++;
      if (expired) items.splice(0, expired);
      start = track.last + 1;
    } else {
      items.length = 0;
    }
    track.first = first;
    track.last = last;
    for (let i = start; i <= last; i++) {
      const random = slotRandom(i, salt);
      const x = (i + random() * .7) * spacing;
      const item = track.makeItem(random);
      if (item) items.push({ ...item, slot: i, x, sprite: sprites[Math.floor(random() * sprites.length)],
        mirror: random() < config.mirrorChance });
    }
  }
  function drawSprite(brush, item, x, y, w, h) {
    if (item.mirror) {
      brush.save();
      brush.translate(x + w, y);
      brush.scale(-1, 1);
      PlatformerSprites.draw(brush, item.sprite, 0, 0, w, h);
      brush.restore();
    } else {
      PlatformerSprites.draw(brush, item.sprite, x, y, w, h);
    }
  }
  function drawScenery(item, x, y, w, h) {
    if (x + w >= -16 && x <= width + 16) drawSprite(context, item, x, y, w, h);
  }
  function sceneryStamp(sprite, w, h, existing) {
    const stamp = PlatformerSprites.closestStamp(sprite, h);
    const padX = w * (stamp?.u ?? 0);
    const padY = h * (stamp?.v ?? 0);
    const ratio = canvas.height / height;
    const image = existing ?? sceneryCanvas(Math.max(1, Math.round((w + 2 * padX) * ratio)),
      Math.max(1, Math.round((h + 2 * padY) * ratio)));
    const brush = image.getContext('2d');
    if (existing) brush.clearRect(0, 0, image.width / ratio, image.height / ratio);
    brush.setTransform(ratio, 0, 0, ratio, 0, 0);
    brush.imageSmoothingEnabled = false;
    PlatformerSprites.draw(brush, sprite, padX, padY, w, h);
    if (!existing) Object.assign(image.style, { position: 'absolute', left: -padX + 'px', top: -padY + 'px',
      width: w + 2 * padX + 'px', height: h + 2 * padY + 'px' });
    return image;
  }
  function animateScenery(item, x, y, depth, create, { parallax = 1, front = false, collectible = false } = {}) {
    let node = scenery.get(item);
    if (!node) {
      const element = document.createElement('div');
      element.className = 'composited-scenery';
      element.classList.toggle('scenery-coin', collectible);
      element.style.top = y + 'px';
      element.setAttribute('aria-hidden', 'true');
      element.append(create());
      canvas.before(element);
      node = { element, item };
      scenery.set(item, node);
    }
    if (node.plan !== sceneryPlan) {
      const { beats, elapsed, startedAt } = sceneryPlan;
      const frames = [];
      const pixelsPerBeat = height * scaleAt(depth) * layout.beatSpacing * parallax;
      beats.forEach(({ time, beat }) => {
        frames.push({ offset: time / elapsed, transform: `translateX(${x - beat * pixelsPerBeat}px)` });
      });
      if (node.motion) {
        node.motion.effect.setKeyframes(frames);
        node.motion.effect.updateTiming({ duration: elapsed });
      } else {
        node.motion = node.element.animate(frames, { duration: elapsed, fill: 'both' });
      }
      node.motion.startTime = startedAt;
      node.plan = sceneryPlan;
    }
    node.element.classList.toggle('scenery-foreground', front);
    node.visible = true;
    return node.element.firstElementChild;
  }
  function sceneryImage(sprite, w, h, x = 0, mirror = false) {
    const container = document.createElement('div');
    container.style.transform = `translateX(${x + (mirror ? w : 0)}px) scaleX(${mirror ? -1 : 1})`;
    container.append(sceneryStamp(sprite, w, h));
    return container;
  }
  function drawCompositedTrack(distance, cameraX, menuShift, cameraShift) {
    const horizon = layout['ground-line'];
    const halfSpan = width / (2 * height * travelScale);
    const px = width / canvas.width;
    const py = height / canvas.height;
    const pixel = groundPixel(py);
    const y = horizonTop(pixel, py);
    const origin = sceneryPlan.worldStart + menuShift;
    updateTrack(bumps, distance - halfSpan - .5, distance + halfSpan + .5);
    // updateTrack includes an extra slot on each side so every visible
    // segment has both endpoints, even when both bumps are offscreen.
    for (let i = 0; i + 1 < bumps.items.length; i++) {
      const bump = bumps.items[i];
      if (!bump.sprite?.width) continue;
      const w = bumpWidth(bump.sprite, pixel, px);
      const h = bump.sprite.image.naturalHeight * pixel;
      animateScenery(bump, projectX(bump.x - origin, horizon), y + pixel - h, horizon, () => {
        const art = document.createElement('div');
        const gap = (bumps.items[i + 1].x - bump.x) * height * travelScale - w;
        const line = document.createElement('div');
        Object.assign(line.style, {
          position: 'absolute', left: w + 'px', top: h - pixel + 'px',
          width: Math.max(0, gap) + 'px', height: pixel + 'px', background: GAME_THEME.ledColor
        });
        art.append(sceneryImage(bump.sprite, w, h, 0, bump.mirror), line);
        art.style.opacity = settings.groundLineOpacity;
        return art;
      });
    }

    const particleRows = Math.max(1, Math.round(GROUND_PARTICLES.thickness / py));
    const bottom = canvas.height - particleRows;
    const top = Math.ceil(projectY(horizon) / py);
    updateTrack(particles, distance - halfSpan - .15, distance + halfSpan + .5);
    for (const particle of GROUND_PARTICLES.opacity > 0 ? particles.items : []) {
      const { x, fraction, size } = particle;
      const depth = fraction * horizon;
      const row = Math.round(bottom - fraction * (bottom - top));
      animateScenery(particle, projectX(x - origin, depth), row * py, depth, () => {
        const columns = Math.max(1, Math.round(size / px));
        return particleArt(columns, particleRows, px, py);
      });
    }

    const cloudSpeed = clouds.config.speed;
    const skyShift = menuCloudShift(cameraX);
    const cloudOrigin = sceneryPlan.cloudStart + skyShift;
    const cloudView = cloudDistance + skyShift - cameraShift * cloudSpeed;
    updateTrack(clouds, cloudView - halfSpan - .5, cloudView + halfSpan + .3);
    for (const cloud of clouds.items) {
      if (!cloud.sprite?.width) continue;
      const h = cloud.size * height * objectScale;
      const w = spriteWidth(cloud.sprite, h);
      animateScenery(cloud, projectX(cloud.x - cloudOrigin, horizon), projectY(cloud.fromBottom) - h,
        horizon, () => {
          const art = sceneryImage(cloud.sprite, w, h, 0, cloud.mirror);
          art.style.opacity = clouds.config.opacity;
          return art;
        }, { parallax: cloudSpeed });
    }
  }
  function particleArt(columns, rows, px, py) {
    if (GRAPHICS_CONFIG.glowFor('scene')) {
      const { texture, pad } = PlatformerSprites.prepareParticle(columns, rows);
      const mark = sceneryCanvas(texture.width, texture.height);
      mark.getContext('2d').drawImage(texture, 0, 0);
      Object.assign(mark.style, { position: 'absolute', left: -pad * px + 'px', top: -pad * py + 'px',
        width: texture.width * px + 'px', height: texture.height * py + 'px', opacity: GROUND_PARTICLES.opacity });
      return mark;
    }
    const mark = document.createElement('div');
    Object.assign(mark.style, { width: columns * px + 'px', height: rows * py + 'px',
      background: GAME_THEME.ledColor, opacity: GROUND_PARTICLES.opacity });
    return mark;
  }
  function finishSceneryFrame() {
    for (const node of scenery.values()) {
      if (node.visible) {
        node.visible = false;
      } else {
        removeScenery(node, true);
        scenery.delete(node.item);
      }
    }
  }
  function drawClouds(camera, cameraShift) {
    const config = clouds.config;
    const travel = cloudDistance + menuCloudShift(camera.x) - cameraShift * config.speed;
    const cloudWidth = item => spriteWidth(item.sprite, item.size * height * objectScale);
    const halfSpan = width / (2 * height * travelScale);
    updateTrack(clouds, travel - halfSpan - .5, travel + halfSpan);
    context.globalAlpha = config.opacity;
    for (let band = Math.floor(camera.y); band <= Math.min(0, Math.ceil(camera.y)); band++) {
      for (const cloud of clouds.items) {
        if (!cloud.sprite?.image.naturalWidth) continue;
        const size = cloud.size * height * objectScale;
        // Stagger the cloud decks so each level of sky has a different silhouette.
        const fromBottom = band % 2 ? config.fromBottom[1] + config.fromBottom[0] - cloud.fromBottom : cloud.fromBottom;
        drawScenery(cloud, projectX(cloud.x - travel, layout['ground-line']),
          projectY(fromBottom) + band * height - size, cloudWidth(cloud), size);
      }
    }
    context.globalAlpha = 1;
  }
  // Continue the same projection below the normal viewport as the camera tilts down.
  function paintForeground(brush, distance, left, right, px, py, rows) {
    updateTrack(foreground, left, right);
    for (const { x, fraction, size } of foreground.items) {
      const depth = -fraction * MENU_TRANSITIONS.positions.characters.y;
      const column = Math.round(projectX(x - distance, depth) / px);
      const row = Math.round(projectY(depth) / py);
      paintParticle(brush, column, row, Math.max(1, Math.round(size / px)), rows, px, py);
    }
  }
  function drawGroundParticles(distance) {
    const { spawnChance, length, thickness, opacity } = GROUND_PARTICLES;
    if (opacity <= 0 || spawnChance <= 0) return;

    const horizon = layout['ground-line'];
    const px = width / canvas.width;
    const py = height / canvas.height;
    const top = Math.ceil(projectY(horizon) / py);
    const rows = Math.min(canvas.height - top, Math.max(1, Math.round(thickness / py)));
    if (rows <= 0) return;

    const worldPixel = 1 / (height * Math.min(scaleAt(0), scaleAt(horizon)));
    const halfSpan = width / 2 * worldPixel;
    updateTrack(particles, distance - halfSpan - (length[1] + px) * worldPixel, distance + halfSpan);

    const bottom = canvas.height - rows;
    context.globalAlpha = opacity;
    context.fillStyle = GAME_THEME.ledColor;
    for (const { x, fraction, size } of particles.items) {
      const column = Math.round(projectX(x - distance, fraction * horizon) / px);
      if (column * px < -length[1] || column * px > width) continue;
      const row = Math.round(bottom - fraction * (bottom - top));
      const columns = Math.max(1, Math.round(size / px));
      paintParticle(context, column, row, columns, rows, px, py);
    }
    if (carousel) paintForeground(context, distance, distance - halfSpan - .15, distance + halfSpan, px, py, rows);
    context.globalAlpha = 1;
  }
  function paintParticle(brush, column, row, columns, rows, px, py) {
    if (GRAPHICS_CONFIG.glowFor('scene')) {
      const { texture, pad } = PlatformerSprites.prepareParticle(columns, rows);
      brush.drawImage(texture, (column - pad) * px, (row - pad) * py, texture.width * px, texture.height * py);
    } else {
      brush.fillRect(column * px, row * py, columns * px, rows * py);
    }
  }
  function drawBeatLines(beatDistance) {
    const horizon = layout['ground-line'];
    const horizonY = projectY(horizon);
    if (beatLineStamp) {
      const halfSpan = width / (2 * height * travelScale);
      const firstBeat = Math.ceil((beatDistance - halfSpan - beatLineX(0)) / layout.beatSpacing);
      context.globalAlpha = settings.beatLineOpacity;
      const stamp = beatLineStamp;
      for (let beat = firstBeat; ; beat++) {
        const worldX = beatLineX(beat) - beatDistance;
        if (worldX > halfSpan) break;
        const x = projectX(worldX, horizon);
        const dx = projectX(worldX, 0) - x;
        const dy = height - horizonY;
        context.save();
        context.translate(x, horizonY);
        context.rotate(-Math.atan2(dx, dy));
        context.scale(1, Math.hypot(dx, dy) / stamp.height);
        context.drawImage(stamp.texture, -stamp.width / 2 - stamp.padding, -stamp.padding,
          stamp.width + 2 * stamp.padding, stamp.height + 2 * stamp.padding);
        context.restore();
      }
    }

  }
  function drawGround(distance, beatDistance) {
    drawBeatLines(beatDistance);
    const halfSpan = width / (2 * height * travelScale);
    updateTrack(bumps, distance - halfSpan - .5, distance + halfSpan);
    paintHorizon(context, distance, 0, width);
  }
  function paintHorizon(brush, distance, left, right) {
    const horizon = layout['ground-line'];
    // Align the line and the bottom row of each bump to the same backing pixels.
    const px = width / canvas.width;
    const py = height / canvas.height;
    const pixel = groundPixel(py);
    const y = horizonTop(pixel, py);
    brush.save();
    brush.fillStyle = GAME_THEME.ledColor;
    brush.globalAlpha = settings.groundLineOpacity;
    brush.save();
    brush.translate(left, 0);
    PlatformerSprites.drawGroundGlow(brush, right - left, y, pixel);
    brush.restore();
    brush.beginPath();
    let cursor = left;
    for (const bump of bumps.items) {
      if (!bump.sprite?.image.naturalWidth) continue;
      const x = Math.round(projectX(bump.x - distance, horizon) / px) * px;
      const w = bumpWidth(bump.sprite, pixel, px);
      if (x >= right) break;
      if (x + w <= left) continue;
      if (x > cursor) brush.rect(cursor, y, x - cursor, pixel);
      const h = bump.sprite.image.naturalHeight * pixel;
      drawSprite(brush, bump, x, y + pixel - h, w, h);
      cursor = Math.max(cursor, x + w);
    }
    if (cursor < right) brush.rect(cursor, y, right - cursor, pixel);
    brush.fill();
    brush.restore();
  }
  function obstacleSize({ type, depth }) {
    const size = type.size * objectScale;
    if (type.hangFromBottom === undefined) return size * scaleAt(depth) / scaleAt(centerDepth);
    return type.repeatTop && type.sprite.height ? size * type.sprite.height / (type.sprite.height - type.repeatTop) : size;
  }
  function drawObstacle(obstacle, viewDistance, front) {
    const { type, depth } = obstacle;
    if (!type.sprite.width) return;
    const hanging = type.hangFromBottom !== undefined;
    const size = obstacleSize(obstacle) * height;
    const w = spriteWidth(type.sprite, size);
    const x = projectX(obstacleX(obstacle) - viewDistance, depth);
    const preload = sceneryPlan ? width / 2 : 0;
    if (x < -size - preload || x > width + size + preload) return;
    const swingTravel = type.swingSeconds * 1000 / idleBeatMs * layout.beatSpacing;
    const y = projectY(hanging ? depth + (type.hangFromBottom - depth) * objectScale : depth) - size;
    // Keep the pivot at the original top so the extra chain doesn't widen the swing.
    const pivot = type.repeatTop ? size * type.repeatTop / type.sprite.height : 0;
    // Swing follows actual travel, including braking while a cue is pending.
    const swing = swingTravel > 0 ?
      Math.sin(groundDistance / swingTravel * 2 * Math.PI) * type.swingDegrees * Math.PI / 180 : 0;
    if (sceneryPlan) {
      const art = animateScenery(obstacle, projectX(obstacleX(obstacle) - sceneryPlan.worldStart, depth), y, depth,
        () => sceneryImage(type.sprite, w, size, -w / 2), { front });
      if (swingTravel > 0) {
        art.style.transformOrigin = `0 ${pivot}px`;
        art.style.transform = `rotate(${swing}rad) translateX(${-w / 2}px)`;
      }
    } else if (hanging) {
      context.save();
      context.translate(x, y + pivot);
      context.rotate(swing);
      PlatformerSprites.draw(context, type.sprite, -w / 2, -pivot, w, size);
      context.restore();
    } else {
      PlatformerSprites.draw(context, type.sprite, x - w / 2, y, w, size);
    }
  }
  function runnerFrame(player, name, now, followTravel = true) {
    if (!player.clips[name]) return player;
    const { frames, fps, acceleration, minFps = 0, maxFps = Infinity } = player.clips[name];
    const tempo = run ? idleBeatMs / run.beatMs : practiceTempo && runnerView === 'practice'
      ? practiceTempo * idleBeatMs / 60000 : 1;
    const rate = Math.max(minFps, Math.min(maxFps, fps * (1 + acceleration * (tempo - 1))));
    const cycle = name === 'jump' || name === 'roll' ? action : null;
    const position = followTravel && run && !run.pi && !fall ? run.position : null;
    if (player.clip !== name || player.cycle !== cycle) {
      player.clip = name;
      player.cycle = cycle;
      player.phase = 0;
    } else {
      // Convert visual beats back to clip time after applying the tempo limits.
      const elapsed = position != null && player.lastPosition != null ?
        (position - player.lastPosition) * run.beatMs : now - player.lastFrameAt;
      player.phase += Math.max(0, elapsed) * rate / 1000;
    }
    player.lastPosition = position;
    player.lastFrameAt = now;
    const index = Math.floor(player.phase);
    return frames[name === 'jump' ? Math.min(index, frames.length - 1) : index % frames.length];
  }

  let lastPassedAnimal, resultPass, encounters = [];
  function milestoneRunner(id) {
    // Share frame textures, but never the selected character's clip clock.
    return Object.assign(Object.create(runnerSprites.get(id)), { clip: null });
  }
  function planMilestone(runner, score, firstBeat, bpmAt) {
    const passBeat = actionBeat(firstBeat - 1 + runner.milestone.taps - score);
    // Count backwards through the tempo curve to keep the chase duration consistent.
    let remaining = settings.milestone.approachMs, lead = 0;
    for (let beat = passBeat - 1; beat >= 1 && remaining > 0; beat--) {
      const duration = 60000 / bpmAt(beat);
      lead += Math.min(1, remaining / duration);
      remaining -= duration;
    }
    // Separate runners sharing a score along the track.
    const pair = encounters.filter(other => other.milestone.taps === runner.milestone.taps);
    const offset = pair.indexOf(runner) - (pair.length - 1) / 2;
    return { passBeat, offset, lead: Math.max(1, lead), player: milestoneRunner(runner.id) };
  }

  function drawMilestone(chase, now) {
    if (chase.finished) return;
    // Approach with the track, then coast through the pass independently of
    // the next obstacle's braking, camera corrections and the player's dodge.
    const pass = chase.pass;
    const gap = pass ? pass.gap - (now - pass.at) * pass.speed : chase.passBeat - run.position;
    if (gap > chase.lead) return;
    const sprite = runnerFrame(chase.player, 'run', now, false);
    if (!sprite.pixelHeight) return;
    if (!sprite.stamps.length) PlatformerSprites.prepareRunner(sprite);
    const px = width / canvas.width, py = height / canvas.height;
    const w = sprite.pixelWidth, h = sprite.pixelHeight;
    const center = (layout.player.x + (pass?.nudge ?? cameraNudge)) * canvas.width + chase.offset * canvas.height * .25;
    const x = Math.round(center + (canvas.width + w / 2 - center) * gap / chase.lead - w / 2);
    const y = Math.round(projectY(layout.lanes.left) / py) - h;
    const pad = Math.ceil(PlatformerSprites.glowMargin / py) + 2;
    if (x + w + pad < 0) {
      chase.finished = true;
      return;
    }
    PlatformerSprites.draw(context, sprite, x * px, y * py, w * px, h * py);
    if (sceneryPlan) milestoneBounds.push([x - pad, y - pad, w + 2 * pad, h + 2 * pad]);
  }

  function drawPlayer(pose, player, x, name, now, brush = context) {
    if (!player?.pixelHeight) return;
    if (player.clips[name]) {
      player = runnerFrame(player, name, now);
      pose = { ...pose, roll: fall ? pose.roll : 0, heightScale: 1 };
    }
    const px = width / canvas.width;
    const py = height / canvas.height;
    const size = player.pixelHeight * py;
    const w = player.pixelWidth * px;
    if (x + w < 0 || x - w > width) return;
    const y = projectY(pose.fromBottom + (layout.player.fromBottom + pose.lift) * objectScale);
    // Object layers leave only the runner and its marks on this canvas.
    // Track their actual backing pixels, including the halo, for the next clear.
    if (sceneryPlan && !beatLineStamp && !pose.roll && !MenuCamera.position.y && brush === context) {
      const pad = Math.ceil(PlatformerSprites.glowMargin / py) + 2;
      runnerBounds = {
        left: Math.floor((x - w / 2) / px) - pad, right: Math.ceil((x + w / 2) / px) + pad,
        top: Math.floor(y / py - player.pixelHeight * pose.heightScale) - pad, bottom: Math.ceil(y / py) + pad
      };
    }
    if (run && !fall && !MenuCamera.reducedMotion) {
      brush.save();
      brush.scale(px, py);
      RunnerEffects.draw(brush, now, name, run.position, run.beatMs,
        (x - w / 2) / px, y / py, player.pixelHeight * pose.heightScale, cameraNudge * canvas.width, runnerBounds);
      brush.restore();
    } else RunnerEffects.reset();
    if (!pose.roll) {
      const h = Math.max(1, Math.round(player.pixelHeight * pose.heightScale)) * py;
      PlatformerSprites.draw(brush, player, Math.round((x - w / 2) / px) * px, Math.round(y / py) * py - h, w, h);
      return;
    }
    // Squash after rotating, and keep the rotated sprite's lower edge at lane height.
    const radiusY = (Math.abs(Math.sin(pose.roll)) * w + Math.abs(Math.cos(pose.roll)) * size) / 2;
    brush.save();
    brush.translate(x, y - radiusY * pose.heightScale);
    brush.scale(1, pose.heightScale);
    brush.rotate(pose.roll);
    PlatformerSprites.draw(brush, player, -w / 2, -size / 2, w, size);
    brush.restore();
  }
  function collectCoins() {
    let pickedUp = 0;
    for (const [beat, group] of coinGroups) {
      if (beat > actionBeat(run.confirmedCue)) break;
      while (group.coins.length && group.coins[0].position <= run.position) {
        group.coins.shift();
        pickedUp++;
      }
      if (!group.coins.length) coinGroups.delete(beat);
    }
    // A slow frame may cross several pickups. Play a single chime at that instant.
    if (pickedUp) {
      document.dispatchEvent(new CustomEvent('coins-collected', { detail: { count: pickedUp } }));
      GameAudio.effect('coin');
    }
  }
  function drawCoins(now, viewDistance, playerDepth, behindPlayer) {
    const sprite = coinFrames[Math.floor(now * COINS_CONFIG.sprite.fps / 1000) % coinFrames.length];
    if (!sprite.width) return;
    for (const group of coinGroups.values()) {
      for (const coin of group.coins) {
        if ((coin.depth >= playerDepth) !== behindPlayer) continue;
        const scale = scaleAt(coin.depth);
        const perspective = scale / scaleAt(centerDepth);
        const h = COINS_CONFIG.sprite.size * objectScale * height * perspective;
        const w = h * sprite.width / sprite.image.naturalHeight;
        const travel = beatOrigin + coin.position * layout.beatSpacing - viewDistance;
        const x = (layout.player.x + coin.xOffset) * width + travel * height * scale;
        const preload = sceneryPlan ? width / 2 : 0;
        if (x < -w - preload || x > width + w + preload) continue;
        const body = COINS_CONFIG.pickupHeight * runnerHeight(menuPlayer) * perspective * coin.heightScale;
        const y = projectY(coin.depth + (layout.player.fromBottom + coin.lift) * objectScale + body);
        if (sceneryPlan) {
          const startX = x + (viewDistance - sceneryPlan.worldStart) * height * scale;
          // All frames share dimensions. Repaint only when the spin advances.
          const art = animateScenery(coin, startX, y - h / 2, coin.depth,
            () => sceneryImage(sprite, w, h, -w / 2), { front: !behindPlayer, collectible: true });
          if (art.frame && art.frame !== sprite) sceneryStamp(sprite, w, h, art.firstElementChild);
          art.frame = sprite;
        } else {
          PlatformerSprites.draw(context, sprite, x - w / 2, y - h / 2, w, h);
        }
      }
    }
  }
  function menuRunnerPose(now, distance) {
    const { rest } = PlayerAnimations;
    const config = MENU_TRANSITIONS.homeEntrance;
    const t = entranceAt === undefined ? 1 : Math.max(0, Math.min(1, (now - entranceAt) / config.durationMs));
    const progress = 1 - (1 - t) ** 2;
    const anchor = MENU_TRANSITIONS.positions[runnerView].x;
    const stride = !menuPlayer.clips.run && runnerView === 'practice' && practiceTempo && !MenuCamera.reducedMotion ?
      PlayerAnimations.runOffset(distance) * height * t : 0;
    const x = (anchor + config.startX + (rest.x - config.startX) * progress) * width + stride;
    const lift = menuPlayer.clips.run ? 0 : Math.abs(Math.sin(Math.PI * config.strideCycles * t)) * config.bounce * (1 - t);
    return { x, lift, name: t < 1 || (runnerView === 'practice' && practiceTempo) ? 'run' : 'idle' };
  }

  const previewConfig = CHARACTERS_MENU.carousel;
  const front = { x: 0, rise: 0, scale: 1, opacity: 1 };
  function previewHeight(sprite) {
    const frame = sprite.clips.run?.frames[0] ?? sprite;
    const aspect = frame.pixelHeight ? frame.pixelWidth / frame.pixelHeight : 1;
    return Math.min(previewConfig.maxHeight, previewConfig.maxWidth * width / (height * aspect),
      runnerHeight(sprite) * previewConfig.scale);
  }
  function placeRunnerDetails() {
    const { feet, maxHeight, detailsGap, reserveFraction } = previewConfig;
    const h = previewHeight(carousel.players[carousel.target]);
    const bottom = 1 - feet + h + detailsGap + (maxHeight - h) * reserveFraction;
    canvas.closest('.score-screen').style.setProperty('--runner-details-bottom', bottom * 100 + '%');
  }
  function previewSide() {
    return document.documentElement.dataset.orientation === 'portrait'
      ? previewConfig.portraitSide : previewConfig.side;
  }
  // Keep each animal in a small backing store. Camera movement never
  // invalidates these pixels, even when JS misses a frame during a pan.
  function placeAnimal(art, sprite, x, y, w, h, opacity, silhouette = false, reveal = 0) {
    if (!sprite.stamps.length) PlatformerSprites.prepareRunner(sprite);
    const stamp = sprite.stamps[0];
    const source = stamp ?? sprite;
    if (art.source !== source || art.silhouette !== silhouette || art.reveal !== reveal) {
      const sourceWidth = stamp?.texture.width ?? sprite.width;
      const sourceHeight = stamp?.texture.height ?? sprite.height;
      if (art.width !== sourceWidth) art.width = sourceWidth;
      if (art.height !== sourceHeight) art.height = sourceHeight;
      const brush = art.getContext('2d');
      brush.globalCompositeOperation = 'copy';
      if (silhouette) {
        // Use the unsplit frame so fill and outline share one coverage mask, without glow.
        const w = stamp?.w ?? sprite.width, h = stamp?.h ?? sprite.height;
        const x = (art.width - w) / 2, y = (art.height - h) / 2;
        brush.drawImage(sprite.image, sprite.left, sprite.top, sprite.width, sprite.height, x, y, w, h);
        brush.globalCompositeOperation = 'source-in';
        brush.fillStyle = silhouette;
        brush.fillRect(0, 0, art.width, art.height);
        if (reveal > 0) {
          const edge = Math.ceil(y + h * (1 - reveal));
          brush.save();
          brush.beginPath();
          brush.rect(0, edge, art.width, art.height - edge);
          brush.clip();
          brush.globalCompositeOperation = 'copy';
          if (stamp) brush.drawImage(stamp.texture, 0, 0);
          else brush.drawImage(sprite.image, sprite.left, sprite.top, sprite.width, sprite.height, x, y, w, h);
          brush.globalCompositeOperation = 'source-atop';
          brush.fillStyle = GAME_THEME.ledColor;
          brush.fillRect(0, edge, art.width, Math.max(1, h * .055));
          brush.restore();
        }
      } else if (stamp) brush.drawImage(stamp.texture, 0, 0);
      else brush.drawImage(sprite.image, sprite.left, sprite.top, sprite.width, sprite.height, 0, 0, art.width, art.height);
      art.reveal = reveal;
      art.silhouette = silhouette;
      art.source = source;
    }
    const sx = w / (stamp?.w ?? sprite.width);
    const sy = h / (stamp?.h ?? sprite.height);
    const tx = x - w * (stamp?.u ?? 0);
    const ty = y - h * (stamp?.v ?? 0);
    if (art.tx !== tx || art.ty !== ty || art.sx !== sx || art.sy !== sy) {
      art.style.transform = `translate(${tx}px, ${ty}px) scale(${sx}, ${sy})`;
      Object.assign(art, { tx, ty, sx, sy });
    }
    if (art.alpha !== opacity) {
      art.style.opacity = opacity;
      art.alpha = opacity;
    }
  }
  function drawCarousel(now, distance) {
    const side = previewSide();
    const { position, players } = carousel;
    const stride = Math.PI * distance * CHARACTERS_MENU.stridesPerHeight;
    const visible = [];
    const center = Math.round(position);
    if (carousel.slide) {
      // Only the two discoveries travel through the shop during a reveal.
      const { from, to, progress } = carousel.slide;
      visible.push({ index: from, slot: position - progress * 1.5, depth: progress * 1.5 },
        { index: to, slot: position + (1 - progress) * 1.5, depth: (1 - progress) * 1.5 });
    } else {
      for (let slot = Math.max(0, center - 1); slot <= Math.min(players.length - 1, center + 1); slot++) {
        if (carousel.focus && slot !== center) continue;
        visible.push({ index: slot, slot, depth: Math.abs(slot - position) });
      }
    }
    visible.sort((a, b) => b.depth - a.depth);
    carousel.hits = [];
    // Keep the focused animal on the front canvas when the neighbors return.
    const firstLayer = previewArt.length - visible.length;
    for (let i = 0; i < firstLayer; i++) previewArt[i].toggleAttribute('hidden', true);
    for (const [layer, { index, slot, depth }] of visible.entries()) {
      const art = previewArt[firstLayer + layer];
      const player = carousel.players[index];
      const sprite = !MenuCamera.reducedMotion && player.clips.run ? runnerFrame(player, 'run', now) : player;
      if (!sprite.pixelHeight) {
        art.hidden = true;
        continue;
      }
      // Fade the outer slot away before switching neighbors at half a step.
      const near = depth <= 1 ? front : side;
      const far = depth <= 1 ? side : { ...side, x: side.x + .055, opacity: 0 };
      const t = depth <= 1 ? depth : (depth - 1) * 2;
      const mix = key => near[key] + (far[key] - near[key]) * t;
      const h = previewHeight(player) * mix('scale');
      const w = h * height / width * sprite.pixelWidth / sprite.pixelHeight;
      const x = .5 + Math.sign(slot - position) * mix('x');
      const bounce = MenuCamera.reducedMotion || player.clips.run ? 0 :
        Math.abs(Math.sin(stride)) * CHARACTERS_MENU.strideBounce * mix('scale');
      const feet = previewConfig.feet - (depth <= 1 ? far.rise * t * t : mix('rise'));
      placeAnimal(art, sprite, (x - w / 2) * width,
        (feet - bounce - h) * height, w * width, h * height, mix('opacity'), carousel.locked[index] && silhouetteColor,
        carousel.focus && index === carousel.target ? carousel.reveal : 0);
      if (art.hidden) art.hidden = false;
      if (Number.isInteger(position)) carousel.hits.push({ index, x, feet, w, h });
    }
  }
  function stopResultPass() {
    resultPass?.motion?.cancel();
    resultPass?.layer.remove();
    resultPass = undefined;
  }
  function showResultPass() {
    showAnimalPass(lastPassedAnimal, settings.milestone.resultPassMs);
  }
  function showAnimalPass(id, duration) {
    stopResultPass();
    if (!id || MenuCamera.reducedMotion) return;
    const layer = document.createElement('div');
    layer.className = 'menu-runner-world result-pass';
    layer.setAttribute('aria-hidden', 'true');
    const art = document.createElement('canvas');
    layer.append(art);
    resultPass = { player: milestoneRunner(id), layer, art, duration };
    invalidate();
  }
  function drawResultPass(now) {
    const { player, layer, art } = resultPass;
    const sprite = runnerFrame(player, 'run', now);
    if (!sprite.pixelHeight) return;
    const w = sprite.pixelWidth * width / canvas.width;
    const h = sprite.pixelHeight * height / canvas.height;
    placeAnimal(art, sprite, -w / 2, projectY(layout.lanes.left) - h, w, h, 1);
    // The browser keeps moving the animal
    // behind the HUD independently of sprite updates, including through resize.
    if (!resultPass.motion) {
      canvas.after(layer);
      const motion = layer.animate(
        [{ transform: 'translateX(-30%)' }, { transform: 'translateX(130%)' }],
        { duration: resultPass.duration, fill: 'forwards' }
      );
      resultPass.motion = motion;
      motion.onfinish = () => {
        if (resultPass?.motion === motion) stopResultPass();
      };
    }
  }
  function drawMenuRunners(now, distance = groundDistance) {
    if (resultPass) drawResultPass(now);
    if (runnerCamera !== MenuCamera.position) {
      runnerCamera = MenuCamera.position;
      runnerWorld.style.transform = MenuCamera.transform(runnerCamera);
    }
    homeArt.toggleAttribute('hidden', !menuPlayer?.pixelHeight);
    runnerPreview.toggleAttribute('hidden', !carousel);
    if (menuPlayer?.pixelHeight) {
      const { x, lift, name } = menuRunnerPose(now, distance);
      const sprite = runnerFrame(menuPlayer, MenuCamera.reducedMotion ? 'idle' : name, now);
      const px = width / canvas.width, py = height / canvas.height;
      const y = projectY(PlayerAnimations.rest.fromBottom + (layout.player.fromBottom + lift) * objectScale);
      placeAnimal(homeArt, sprite, Math.round(x / px - sprite.pixelWidth / 2) * px,
        (Math.round(y / py) - sprite.pixelHeight) * py, sprite.pixelWidth * px, sprite.pixelHeight * py, 1);
    }
    if (now >= entranceAt + MENU_TRANSITIONS.homeEntrance.durationMs) entranceAt = undefined;
    if (carousel) drawCarousel(now, distance);
  }
  function obstacleRange(action, distance) {
    if (!action.obstacle) return { approach: 0, clear: true };
    const { type, depth } = action.obstacle;
    const size = obstacleSize(action.obstacle);
    const obstacleRadius = type.sprite.width ? spriteWidth(type.sprite, size) / 2 : size / 2;
    // Include the spikeball's full sweep so it cannot swing back into a returning player.
    const swing = type.swingSeconds > 0 ? type.size * objectScale * Math.sin(Math.abs(type.swingDegrees) * Math.PI / 180) : 0;
    const playerSize = runnerHeight(menuPlayer);
    const playerWidth = menuPlayer?.image.naturalWidth ? spriteWidth(menuPlayer, playerSize) : playerSize;
    const rotating = action.config.turnsPerBeat || action.from.roll !== 0;
    const playerRadius = (rotating ? Math.hypot(playerWidth, playerSize) : playerWidth) / 2;
    const padding = playerRadius + playerSettings.stride.sway + playerSettings.clearance;
    const center = (obstacleX(action.obstacle) - distance) * scaleAt(depth);
    const left = runnerX(Math.min(action.from.x, action.target.x, layout.player.x)) - padding;
    const right = runnerX(Math.max(action.from.x, action.target.x, layout.player.x)) + padding;
    return {
      approach: center - obstacleRadius - swing - right,
      clear: center + obstacleRadius + swing <= left
    };
  }
  function poseAt(position, distance) {
    const { rest, playerPose } = PlayerAnimations;
    if (!action || (run.piHints && run.position === run.target && position === run.target)) return rest;
    const { approach, clear } = obstacleRange(action, distance);
    action.cleared ||= clear;
    const pose = playerPose(action, position, distance, approach, action.cleared && position >= action.holdUntil);
    if (pose === rest) action = null;
    return pose;
  }
  function updatePlayer(now) {
    const { rest, start } = PlayerAnimations;
    if (!run) return rest;
    while (actions.length && actions[0].beat <= run.position) {
      const { color, beat, obstacle, coins } = actions.shift();
      // Sample the pose at the crossing, even when a frame lands past the line.
      const distance = beatOrigin + beat * layout.beatSpacing;
      action = start(color, poseAt(beat, distance), beat, distance);
      if (now != null && action.config.lift > 0 && !MenuCamera.reducedMotion) {
        const ground = action.from.fromBottom + layout.player.fromBottom * objectScale;
        RunnerEffects.takeoff(now, 60000 / run.beatMs, action.from.x * canvas.width, (1 - ground) * canvas.height);
      }
      action.obstacle = obstacle;
      action.holdUntil = coins?.holdUntil ?? beat;
      if (coins?.enterBeats != null) action.config = { ...action.config, enterBeats: coins.enterBeats };
      action.approach = obstacleRange(action, distance).approach;
      if (GameMenu.movementSounds) {
        if (action.config.turnsPerBeat) GameAudio.effect('roll');
        else if (action.config.lift > 0) GameAudio.effect('whoosh');
      }
    }
    return poseAt(run.position, runnerDistance());
  }
  function endRun() {
    if (run) advanceScene(performance.now());
    hideGroundStrip();
    if (!run) return;
    const wasPi = run.pi;
    resetTimingCamera();
    run = fall = null;
    if (wasPi) resize();
    action = null;
    actions.length = 0;
    obstacles.length = 0;
    coinGroups.clear();
    planCoins.reset();
    invalidate();
  }
  function trackClassicPace(delay) {
    // Consecutive responses one cue apart take 1 + the change in delay, in beats.
    // A consistently late player can still be keeping perfect time.
    const interval = 1 + delay - (run.lastDelay ?? delay);
    run.lastDelay = delay;
    const pace = Math.min(1.12, Math.max(0.72, 1 / Math.max(0.5, interval)));
    run.cadence += (pace - run.cadence) * 0.3;

    // Leave room for ordinary timing variation before braking at an unconfirmed
    // obstacle. Build that reserve faster than we give it back after a catch-up.
    const lag = Math.max(0, delay - 1 + 0.55 - settings.timingTravel.graceBeats);
    run.responseDelay += (lag - run.responseDelay) * (lag > run.responseDelay ? 0.7 : 0.3);
  }
  function confirmAction(color, cueBeat, at) {
    const beat = actionBeat(cueBeat);
    actions.push({ color, beat, obstacle: obstacles.find(obstacle => obstacle.beat === beat), coins: coinGroups.get(beat) });
    run.confirmedCue = cueBeat;
    for (const chase of run.encounters) {
      if (chase.passBeat !== beat) continue;
      chase.pass = { at, gap: beat - run.position, nudge: cameraNudge,
        speed: Math.max(0.85, run.speed) / run.beatMs };
    }
    if (!run.pi && !steady) {
      const cue = run.pendingCues.shift();
      if (cue) {
        const delay = responseBeats(cue, at);
        run.pressNudge = pressCameraTarget(delay);
        if (run.classic) trackClassicPace(delay);
        else run.responseDelay = Math.max(0, delay - settings.timingCamera.optimalPressBeats);
      }
      run.rate = run.speed;
      if (sceneryPlan) groundUntil = 0;
    }
  }
  function beginFall(startedAt, recoveryMs) {
    const pose = updatePlayer();
    const { stopSeconds, piMinStopDistance } = settings.fallCamera;
    const cameraScale = height ? width / (height * scaleAt(centerDepth)) : 0;
    const ramp = !run.pi && run.beats === 1 && run.rampBeats > 0
      ? Math.min(1, Math.max(0, (startedAt - run.startedAt) / (run.beatMs * run.rampBeats)))
      : 1;
    const speed = layout.beatSpacing * 1000 / run.beatMs * ramp * (run.pi ? 1 : run.speed);
    // Quadratic ease-out starts at twice the average speed over the stop.
    const stopDistance = speed * stopSeconds / 2;
    const travel = run.pi ? Math.max(piMinStopDistance * cameraScale, stopDistance) : stopDistance;
    // Hold the timing offset while the world coasts to a stop.
    const startX = pose.x + cameraNudge + (cameraScale ? (runnerDistance() - groundDistance) / cameraScale : 0);
    fall = { startedAt, pose, startX, recoveryMs, startDistance: groundDistance, travel, stopMs: stopSeconds * 1000 };
  }
  function prepareMenuMove({ from, to, duration, cameraFrames, pan }) {
    if (!context || !width || !height || canvas.hidden) return () => {};
    const now = performance.now();
    advanceWorld(now);
    const startDistance = groundDistance;
    const startCloud = cloudDistance;
    const seconds = duration / 1000;
    const cloudTravel = duration / idleBeatMs * cloudBeatDistance;
    const warmth = ({ x, y }) => y >= 0 ? Math.max(0, Math.min(1, x / MENU_TRANSITIONS.positions.characters.x)) : 0;
    const fromWarmth = warmth(from);
    const warmthChange = warmth(to) - fromWarmth;
    const groundAt = offset => {
      if (practiceTempo) return startDistance + offset * seconds * practiceTempo / 60 * layout.beatSpacing;
      // Integrate the camera easing to retain the warm-up track's acceleration.
      const progress = offset / 2 - Math.sin(Math.PI * offset) / (2 * Math.PI);
      return startDistance + seconds * CHARACTERS_MENU.groundSpeed * (fromWarmth * offset + warmthChange * progress);
    };
    const viewport = document.createElement('div');
    viewport.className = 'menu-scene-viewport';
    viewport.setAttribute('aria-hidden', 'true');
    menuMove = { duration, cameraFrames, pan, groundAt, cloudAt: offset => startCloud + cloudTravel * offset, viewport, animations: [] };
    canvas.before(viewport);
    buildMenuMove();
    cancelAnimationFrame(frame);
    frame = null;
    return startMenuScene;
  }
  function startMenuScene(startTime) {
    menuMove.startTime = startTime;
    cancelAnimationFrame(menuMove.runnerRequest);
    if (menuPlayer || carousel) drawMovingRunners(Math.max(startTime, document.timeline.currentTime ?? startTime));
    for (const animation of menuMove.animations) animation.startTime = startTime;
  }
  // Only the local poses depend on JS. The parent follows the menu timeline.
  function drawMovingRunners(now) {
    const { duration, startTime, groundAt } = menuMove;
    const progress = Math.max(0, Math.min(1, (now - startTime) / duration));
    drawMenuRunners(now, groundAt(progress));
    if (progress < 1) menuMove.runnerRequest = requestAnimationFrame(drawMovingRunners);
  }

  function releaseMenuLayers({ viewport, animations }) {
    for (const animation of animations) animation.cancel();
    animations.length = 0;
    // Drop the large transition surfaces before allocating the next scene.
    for (const image of viewport.querySelectorAll('canvas')) image.width = 0;
  }
  function finishMenuMove() {
    if (!menuMove) return;
    const { startTime, duration, groundAt, cloudAt, viewport } = menuMove;
    const now = performance.now();
    const progress = Math.max(0, Math.min(1, ((document.timeline.currentTime ?? now) - startTime) / duration));
    groundDistance = groundAt(progress);
    cloudDistance = cloudAt(progress);
    updatedAt = now;
    releaseMenuLayers(menuMove);
    viewport.remove();
    cancelAnimationFrame(menuMove.runnerRequest);
    menuMove = undefined;
  }
  function buildMenuMove() {
    const { cameraFrames, duration, groundAt, cloudAt, viewport, animations } = menuMove;
    releaseMenuLayers(menuMove);
    const world = document.createElement('div');
    world.className = 'menu-scene-world';
    viewport.replaceChildren(world);
    runnerLayer.hidden = canvas.hidden || (!menuPlayer && !carousel);
    const animate = (element, frames) => {
      animations.push(element.animate(frames, { duration, fill: 'both' }));
    };
    if (!runnerLayer.hidden) animate(runnerWorld, menuMove.pan);
    animate(world, cameraFrames.map(({ offset, y }) => ({ offset, transform: `translateY(${-y * 100}%)` })));
    const px = width / canvas.width;
    const py = height / canvas.height;
    const horizon = layout['ground-line'];
    const unit = height * travelScale;
    const halfSpan = width / (2 * unit);
    const glowMargin = PlatformerSprites.glowMargin;
    const cameraScale = width / (height * scaleAt(centerDepth));
    const frames = cameraFrames.map(({ offset, x, y }) => ({
      offset, x, y, ground: groundAt(offset) + x * cameraScale,
      cloud: cloudAt(offset) + menuCloudShift(x)
    }));

    // Paint enough scenery to cover the camera's path. The browser moves the textures.
    function plate(travel, top, bottom, paint, spreadPerPixel = 0, depthOrigin = top) {
      const origin = travel[0];
      const shifts = travel.map(distance => (distance - origin) * unit);
      const maxSpread = 1 + spreadPerPixel * (bottom - depthOrigin);
      const left = Math.floor(Math.min(...shifts) * maxSpread / px) * px;
      const right = Math.ceil((width + Math.max(...shifts) * maxSpread) / px) * px;
      top = Math.floor(top / py) * py;
      const image = document.createElement('canvas');
      image.width = Math.round((right - left) / px);
      image.height = Math.ceil((bottom - top) / py);
      Object.assign(image.style, { left: `${left}px`, top: `${top}px`, transformOrigin: '0 0',
        width: `${image.width * px}px`, height: `${image.height * py}px` });
      const brush = image.getContext('2d');
      if (!brush) return;
      brush.setTransform(1 / px, 0, 0, 1 / py, -left / px, -top / py);
      brush.imageSmoothingEnabled = false;
      paint(brush, origin, left, right);
      world.append(image);
      animate(image, frames.map(({ offset }, index) => {
        const shift = -shifts[index];
        const shear = shift * spreadPerPixel;
        const x = shift + shear * (top - depthOrigin);
        return { offset, transform: `matrix(1, 0, ${shear}, 1, ${x}, 0)` };
      }));
    }

    const firstBand = Math.floor(Math.min(...frames.map(({ y }) => y)));
    const lastBand = Math.min(0, Math.ceil(Math.max(...frames.map(({ y }) => y))));
    if (firstBand <= lastBand) {
      const cloudTravel = frames.map(({ cloud }) => cloud);
      updateTrack(clouds, Math.min(...cloudTravel) - halfSpan - .5, Math.max(...cloudTravel) + halfSpan + .5);
      const { opacity, fromBottom: [low, high] } = clouds.config;
      const maxSize = clouds.config.size[1] * height * objectScale;
      for (let band = firstBand; band <= lastBand; band++) {
        plate(cloudTravel, projectY(high) + band * height - maxSize - glowMargin,
          projectY(low) + band * height + glowMargin, (brush, origin) => {
          brush.globalAlpha = opacity;
          for (const cloud of clouds.items) {
            if (!cloud.sprite?.width) continue;
            const size = cloud.size * height * objectScale;
            const depth = band % 2 ? high + low - cloud.fromBottom : cloud.fromBottom;
            drawSprite(brush, cloud, projectX(cloud.x - origin, horizon),
              projectY(depth) + band * height - size, spriteWidth(cloud.sprite, size), size);
          }
        });
      }
    }
    if (!frames.some(({ y }) => y > -horizon && y < 1)) return;

    const groundTravel = frames.map(({ ground }) => ground);
    const left = Math.min(...groundTravel) - halfSpan;
    const right = Math.max(...groundTravel) + halfSpan;
    const horizonY = projectY(horizon);
    const top = Math.ceil(horizonY / py);
    const rows = Math.min(canvas.height - top, Math.max(1, Math.round(GROUND_PARTICLES.thickness / py)));
    if (rows > 0 && GROUND_PARTICLES.opacity > 0 && GROUND_PARTICLES.spawnChance > 0) {
      updateTrack(particles, left - .15, right + .15);
      const bottom = canvas.height - rows;
      // Ground projection is linear with depth, so one shear gives each row its own scroll speed.
      const spreadPerPixel = bottom > top ? perspectiveSpread / ((bottom - top) * py) : 0;
      const extra = carousel ? MENU_TRANSITIONS.positions.characters.y : 0;
      plate(groundTravel, top * py - glowMargin, height * (1 + extra) + glowMargin, (brush, origin) => {
        brush.globalAlpha = GROUND_PARTICLES.opacity;
        brush.fillStyle = GAME_THEME.ledColor;
        for (const { x, fraction, size } of particles.items) {
          const column = Math.round(projectX(x - origin, fraction * horizon) / px);
          const row = Math.round(bottom - fraction * (bottom - top));
          paintParticle(brush, column, row, Math.max(1, Math.round(size / px)), rows, px, py);
        }
        if (extra) paintForeground(brush, origin, left - .15, right + .15, px, py, rows);
      }, spreadPerPixel, top * py);
    }
    if (beatLineStamp) addMenuBeatLines(world, animate, frames, left, right, horizonY);
    updateTrack(bumps, left - .5, right);
    const pixel = groundPixel(py);
    const bumpHeight = Math.max(0, ...bumps.sprites.map(sprite => sprite.image.naturalHeight)) * pixel;
    plate(groundTravel, horizonY - bumpHeight - pixel - glowMargin, horizonY + pixel + glowMargin, paintHorizon);
  }
  function addMenuBeatLines(world, animate, frames, left, right, top) {
    const { texture, width: w, height: h, padding } = beatLineStamp;
    const horizon = layout['ground-line'];
    const first = Math.ceil((left - beatLineX(0)) / layout.beatSpacing);
    for (let beat = first; beatLineX(beat) <= right; beat++) {
      const x = beatLineX(beat);
      const element = document.createElement('div');
      const image = document.createElement('canvas');
      image.width = texture.width;
      image.height = texture.height;
      image.getContext('2d').drawImage(texture, 0, 0);
      Object.assign(image.style, { left: `${-w / 2 - padding}px`, top: `${-padding}px`,
        width: `${w + padding * 2}px`, height: `${h + padding * 2}px`, opacity: settings.beatLineOpacity });
      element.append(image);
      world.append(element);
      animate(element, frames.map(({ offset, ground }) => {
        const near = projectX(x - ground, 0);
        const far = projectX(x - ground, horizon);
        const rise = height - top;
        const shift = near - far;
        return { offset, transform: `translate(${far}px, ${top}px) rotate(${-Math.atan2(shift, rise)}rad) scaleY(${Math.hypot(shift, rise) / h})` };
      }));
    }
  }
  function invalidate() {
    if (context && !menuMove && frame === null && !canvas.hidden && !document.hidden) {
      frame = requestAnimationFrame(render);
    }
  }
  function drawMenuArrival() {
    if (!context || canvas.hidden || document.hidden) return;
    cancelAnimationFrame(frame);
    render(performance.now());
  }
  function render(now) {
    const started = frameObserver && performance.now();
    frame = null;
    if (context && width && height) {
      advanceScene(now);
      if (runnerBounds) {
        const { left, top, right, bottom } = runnerBounds;
        context.save();
        context.resetTransform();
        context.clearRect(left, top, right - left, bottom - top);
        for (const bounds of milestoneBounds) context.clearRect(...bounds);
        context.restore();
        runnerBounds = undefined;
      } else context.clearRect(0, 0, width, height);
      milestoneBounds.length = 0;
      const camera = MenuCamera.position;
      const cameraScale = width / (height * scaleAt(centerDepth));
      const cameraShift = timingCameraShift();
      const menuShift = camera.x * cameraScale;
      const gameDistance = groundDistance - cameraShift;
      const distance = gameDistance + menuShift;
      let groundStart, groundEnd;
      context.save();
      context.translate(0, -Math.round(camera.y * canvas.height) * height / canvas.height);
      const stripActive = showGroundStrip(now);
      if (stripActive && !sceneryPlan) {
        const lag = (run.clockPosition - run.position) * layout.beatSpacing * height;
        const centerScale = scaleAt(centerDepth);
        // The diagnostic strip repeats every tile.
        const tilePhase = (lag * travelScale % groundTileWidth + groundTileWidth) % groundTileWidth;
        const correction = tilePhase * centerScale / travelScale;
        const shift = (cameraNudge * width + correction).toFixed(2) + 'px';
        const style = canvas.parentElement.style;
        if (style.getPropertyValue('--game-camera-shift') !== shift) style.setProperty('--game-camera-shift', shift);
      }
      if (!sceneryPlan) drawClouds(camera, cameraShift);
      const groundVisible = camera.y > -layout['ground-line'] && camera.y < 1;
      // Setting hidden=true again mutates the HUD on every gameplay frame.
      runnerLayer.toggleAttribute('hidden', !!run || !groundVisible || (!menuPlayer && !carousel));
      if (groundVisible) {
        if (frameObserver) groundStart = performance.now();
        if (sceneryPlan) {
          drawCompositedTrack(distance, camera.x, menuShift, cameraShift);
          if (beatLineStamp) drawBeatLines(gameDistance);
        } else if (!stripActive) {
          drawGroundParticles(distance);
          drawGround(distance, run ? gameDistance : distance);
        }
        if (frameObserver) groundEnd = performance.now();
        if (run) {
          const fallSeconds = fall ? Math.max(0, now - fall.startedAt) / 1000 : 0;
          const obstacleOpacity = fall && settings.obstacleFadeSeconds > 0 ?
            Math.max(0, 1 - fallSeconds / settings.obstacleFadeSeconds) : fall ? 0 : 1;
          const recovering = fall?.recoveryMs != null;
          let pose;
          if (recovering) {
            const leftEdge = -runnerHeight(menuPlayer) * height / width;
            pose = MenuCamera.reducedMotion ? PlayerAnimations.rest : PlayerAnimations.recoveryPose(fall, fallSeconds, leftEdge);
          } else {
            pose = fall ? PlayerAnimations.fallPose(fall.pose, fallSeconds) : updatePlayer(now);
          }
          if (!fall) collectCoins();
          const runner = recovering ? gameDistance : runnerDistance();
          const left = gameDistance - width / (2 * height * travelScale);
          // An obstacle can leave the camera before the runner reaches it.
          const discardBefore = Math.min(left, runner - layout.beatSpacing);
          while (obstacles.length && obstacleX(obstacles[0]) + obstacleSize(obstacles[0]) / travelScale < discardBefore) obstacles.shift();
          context.globalAlpha = obstacleOpacity;
          const scroll = (runner - gameDistance) * height * scaleAt(centerDepth);
          if (obstacleOpacity > 0) {
            for (const chase of run.encounters) drawMilestone(chase, now);
          }
          for (const obstacle of obstacles) {
            if (obstacle.depth >= pose.fromBottom) drawObstacle(obstacle, gameDistance);
          }
          drawCoins(now, gameDistance, pose.fromBottom, true);
          context.globalAlpha = 1;
          const stopped = fall || (run.piHints && run.position === run.target);
          let clip = stopped ? 'idle' : action?.config.lift ? 'jump' : 'run';
          if (!stopped && action?.config.turnsPerBeat) {
            ({ clip, pose } = PlayerAnimations.rollFrame(action, run.position, pose));
          }
          const stride = menuPlayer?.clips[clip] ? 0 : PlayerAnimations.runOffset(run.pi ? groundDistance : runner - beatOrigin) * height * pose.stride;
          if (pose.visible !== false) drawPlayer(pose, menuPlayer, pose.x * width + scroll + stride, clip, now);
          context.globalAlpha = obstacleOpacity;
          for (const obstacle of obstacles) {
            if (obstacle.depth < pose.fromBottom) drawObstacle(obstacle, gameDistance, true);
          }
          drawCoins(now, gameDistance, pose.fromBottom, false);
          context.globalAlpha = 1;
        } else {
          drawMenuRunners(now);
        }
      }
      if (sceneryPlan) finishSceneryFrame();
      context.restore();
      frameObserver?.(now, run ? distance * height * travelScale : null,
        started, groundStart, groundEnd, performance.now());
    }
    if (run || (!MenuCamera.reducedMotion && MenuCamera.position.y < 1)) invalidate();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = null;
    } else invalidate();
  });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', invalidate);
  return {
    invalidate,
    ready,
    prepareMenuMove,
    finishMenuMove,
    drawMenuArrival,
    setFrameObserver(observer) { frameObserver = observer; },
    showAnimalPass,
    showResultPass,
    stopResultPass,
    recordPass(id) { lastPassedAnimal = id; },
    setEncounters(plan) { encounters = plan; },
    resetMilestones() {
      encounters = [];
      stopResultPass();
      lastPassedAnimal = undefined;
    },
    get renderer() { return sceneryPlan ? 'Object layers' : groundMotion ? 'Strip + canvas objects' : 'Canvas'; },
    get motionMode() { return steady ? 'steady' : clockOnly ? 'clock' : 'adaptive'; },
    enterRunner(runner, view) {
      menuPlayer = runnerSprite(runner);
      warmRunner(menuPlayer);
      runnerView = view;
      if (view === 'home') queuePreview(runner);
      const config = MENU_TRANSITIONS.homeEntrance;
      entranceAt = config.enabled && config.durationMs > 0 && !MenuCamera.reducedMotion ? performance.now() + config.delayMs : undefined;
      invalidate();
    },
    hideRunner() { menuPlayer = undefined; invalidate(); },
    setPracticeTempo(bpm) {
      advanceWorld(performance.now());
      practiceTempo = bpm;
      invalidate();
    },
    previewRunner(runner, locked) {
      const target = CHARACTERS_MENU.options.indexOf(runner);
      // Keep separate clip clocks when the home runner and preview are both visible.
      const players = carousel?.players ?? CHARACTERS_MENU.options.map(option =>
        Object.assign(Object.create(runnerSprite(option)), { clip: null }));
      carousel = { players, locked, target, position: target, hits: [] };
      warmPreview();
      placeRunnerDetails();
      invalidate();
    },
    slideReveal(from, to, progress) {
      carousel.slide = { from, to, progress };
      carousel.reveal = 0;
      invalidate();
    },
    revealPreview(progress, focus) {
      carousel.slide = undefined;
      carousel.focus = focus;
      carousel.reveal = progress;
      if (progress === 1) carousel.locked[carousel.target] = false;
      invalidate();
    },
    previewSpacing(x, y) {
      const { feet, maxHeight } = previewConfig;
      const side = previewSide();
      if (carousel && Math.abs(x - .5) <= side.x + previewConfig.maxWidth * side.scale / 2 + .05 &&
          y >= feet - maxHeight - .115 && y <= feet + .115) return side.x;
    },
    movePreview(position, target) {
      if (!carousel) return;
      carousel.position = position;
      if (target !== carousel.target) {
        carousel.target = target;
        placeRunnerDetails();
      }
      invalidate();
    },
    previewAt(x, y) {
      return carousel?.hits.findLast(hit => Math.abs(x - hit.x) <= hit.w / 2 + .02 &&
        y >= hit.feet - hit.h - .035 && y <= hit.feet + .02)?.index;
    },
    hidePreview() { carousel = undefined; },
    setVisible(visible) {
      if (visible === !canvas.hidden) return;
      canvas.hidden = !visible;
      if (!visible) runnerLayer.hidden = true;
      if (visible) {
        if (!run) updatedAt = performance.now();
        resize();
      } else {
        cancelAnimationFrame(frame);
        frame = null;
      }
    },
    startRun(startedAt, nextBeat, resumeBeat, followingBeatMs = nextBeat - startedAt, bpmAt = GameRules.bpmAt, score, mode) {
      RunnerEffects.reset();
      advanceScene(startedAt);
      hideGroundStrip();
      sceneInputs.length = 0;
      entranceAt = undefined;
      practiceTempo = 0;
      const beatMs = nextBeat - startedAt;
      const { maxSeconds, maxBeatFraction } = settings.startAcceleration;
      const rampBeats = resumeBeat == null ? Math.min(maxBeatFraction, maxSeconds * 1000 / beatMs) : 0;
      // The ramp covers half the distance of full-speed travel over the same time.
      // Shift the beatlines and obstacles by that shortfall while keeping the ground continuous.
      const firstBeat = resumeBeat ?? 1;
      const position = firstBeat + rampBeats / 2;
      fall = action = null;
      actions.length = obstacles.length = 0;
      coinGroups.clear();
      planCoins.reset();
      resetTimingCamera();
      beatOrigin = groundDistance - position * layout.beatSpacing;
      run = { beats: firstBeat, startedAt, beatMs, followingBeatMs, bpmAt, rampBeats, position,
        encounters: encounters.filter(r => r.milestone.taps > score)
          .map(r => planMilestone(r, score, firstBeat, bpmAt)),
        classic: mode === 'SPRINT', cadence: 1, // Classic's persisted mode ID
        clockPosition: position, responseDelay: 0, rate: 1, speed: 1,
        cloudOrigin: cloudDistance - position * cloudBeatDistance, confirmedCue: firstBeat - 1, pendingCues: [], pressNudge: 0 };
      invalidate();
    },
    startSprint(score, bpmAt) {
      const now = performance.now();
      const interval = 60000 / bpmAt();
      this.startRun(now, now + interval, score ? score + 1 : undefined, interval, bpmAt, score);
      run.sprint = true;
    },
    sprintAction(color, cue, interval, nextInterval) {
      queueSceneInput(at => {
        confirmAction(color, cue, at);
        run.pressNudge = pressCameraTarget(interval / run.beatMs);
        // Reset the forecast without jumping the runner or changing instantaneous velocity.
        run.rate = run.speed * nextInterval / run.beatMs;
        run.startedAt = at;
        run.beats = run.clockPosition = cue + 1;
        run.beatMs = run.followingBeatMs = nextInterval;
        groundUntil = 0;
      });
    },
    startPi(hints) {
      const now = performance.now();
      this.startRun(now, now + PI_RULES.stepMs, 1);
      run.pi = true;
      run.piHints = hints;
      run.target = run.position;
      if (run.piHints) {
        run.position--;
        beatOrigin += layout.beatSpacing;
      }
      resize();
    },
    previewPi(digit, score) {
      if (run.piHints) this.planBeat(run.target - 1, PI_RULES.actions[digit], score + 1, score);
    },
    stepPi(digit, score, nextDigit) {
      queueSceneInput(at => {
        const color = PI_RULES.actions[digit];
        if (!run.piHints) {
          // Give every confirmed obstacle a beat to enter from beyond the right edge.
          run.target = Math.max(run.target, run.position + 1);
        }
        const cue = run.target - 1;
        if (!run.piHints) this.planBeat(cue, color, score, score - 1);
        confirmAction(color, cue, at);
        run.target++;
        this.previewPi(nextDigit, score);
      });
    },
    planBeat(beat, color, score, speedPosition) {
      if (!run) return;
      const at = actionBeat(beat);
      const group = planCoins.next(at, color, score, speedPosition, run.bpmAt);
      if (group) coinGroups.set(at, group);
      const { everyBeats, cues } = obstacleSettings;
      const cueIndex = run.pi ? score - 1 : beat;
      if ((!run.pi && group?.replace) || !everyBeats || (cueIndex - 1) % everyBeats) return;
      const cue = cues[color];
      if (!cue) return;
      // The first obstacle drives action timing. Extra lanes only add scenery.
      const type = obstacleTypes[cue.type];
      const depth = layout.lanes[cue.lane];
      obstacles.push({ beat: at, depth, type });
      if (cue.allLanes) {
        for (const other of Object.values(layout.lanes)) {
          if (other !== depth) obstacles.push({ beat: at, depth: other, type });
        }
      }
    },
    beat(scheduledAt, nextBeat, followingBeatMs = nextBeat - scheduledAt, tempoChanged = false) {
      if (!run) return;
      run.previousBeat = { beats: run.beats, startedAt: run.startedAt, beatMs: run.beatMs };
      run.beats++;
      run.startedAt = scheduledAt;
      run.beatMs = nextBeat - scheduledAt;
      run.followingBeatMs = followingBeatMs;
      if (tempoChanged || (sceneryPlan && !steady)) groundUntil = 0;
    },
    cueLit(litAt) {
      if (!steady) run.pendingCues.push({ litAt, durations: cueDurations() });
    },
    trip(recoveryMs = null) {
      if (!run || (recoveryMs === null && (MenuCamera.reducedMotion || document.hidden))) {
        endRun();
        return 0;
      }
      queueSceneInput(at => beginFall(at, recoveryMs));
      return Math.max(settings.fallCamera.stopSeconds, playerSettings.fall.durationSeconds, settings.obstacleFadeSeconds) * 1000;
    },
    endRun,
    act(color, cueBeat) {
      if (!run) return;
      queueSceneInput(at => confirmAction(color, cueBeat, at));
    }
  };
})();
