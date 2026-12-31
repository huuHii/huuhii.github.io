// These emitters sample actual runner travel. Once emitted, particles have
// their own clock and trajectory, independent of the current animation.
const RunnerEffects = (() => {
  const { trail, dust, jumpDust, startBpm, maxBpm } = PLATFORMER_SETTINGS.effects;
  const query = new URLSearchParams(location.search);
  const streams = [];
  let burst, unit;
  // Keep visual variation out of the game's random sequence.
  let seed = 173;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const sample = ([min, max]) => min + random() * (max - min);
  const ramp = (bpm, onset) => Math.max(0, Math.min(1, (bpm - onset) / (maxBpm - onset)));
  const mix = ([low, high], amount) => low + (high - low) * amount;

  function reset() {
    for (const stream of streams) {
      stream.time = undefined;
      stream.credit = 0;
      stream.index = 0;
      stream.next = 0;
      for (const mark of stream.marks) mark.stamp = null;
    }
  }

  function prepare(scale) {
    unit = scale;
    streams.length = 0;
    burst = undefined;
    const pixels = n => Math.max(1, Math.round(n * unit));
    for (const [name, config] of Object.entries({ trail, dust, jumpDust })) {
      const actions = query.get(name)?.split(',') ?? config.actions;
      if (actions?.includes('off') || actions?.length === 0) continue;
      const line = config === trail;
      const h = pixels(line ? config.thickness : config.pixelSize);
      const stamps = line ? config.lengths.map(length => PlatformerSprites.prepareMark(pixels(length), h))
        : [...new Set([h, Math.max(1, Math.round(h * .6))])].map(size => PlatformerSprites.prepareMark(size, size));
      if (!stamps.length) continue;
      const stream = { config, actions, stamps, next: 0, marks: Array.from({ length: 32 }, () => ({})) };
      if (config === jumpDust) burst = stream;
      streams.push(stream);
    }
    reset();
  }

  function emit(stream, time, x, y, height, index, intensity) {
    const { config, marks, stamps } = stream;
    const line = config === trail;
    const jump = config === jumpDust;
    const mark = marks[stream.next];
    stream.next = (stream.next + 1) % marks.length;
    mark.stamp = stamps[line ? index % stamps.length : Math.floor(random() * stamps.length)];
    mark.start = time;
    mark.life = sample(config.lifetime);
    mark.opacity = config.opacity * (jump ? 1 : .55 + .45 * intensity);
    mark.x = x - mark.stamp.w;
    mark.y = y - (line ? height * (.32 + .16 * (index * 3 % 4)) : mark.stamp.h);
    const direction = jump && index % 2 ? 1 : -1;
    if (jump) mark.x += mark.stamp.w / 2 + direction * random() * config.spread * unit;
    mark.vx = direction * sample(config.speed) * unit * (jump ? 1 : .65 + .35 * intensity);
    mark.vy = line ? 0 : -sample(config.lift) * unit;
  }

  // Called once when the confirmed action crosses its beat, never by prediction.
  function takeoff(now, bpm, x, ground) {
    if (!burst) return;
    // Keep the puff under the takeoff point as the ground scrolls past.
    const count = Math.round(mix(jumpDust.count, ramp(bpm, startBpm)));
    for (let i = 0; i < Math.min(count, burst.marks.length); i++) {
      emit(burst, now, x, ground, 0, i, 1);
    }
  }

  function draw(ctx, now, clip, position, beatMs, left, bottom, height, camera, bounds) {
    const bpm = 60000 / beatMs;
    for (const stream of streams) {
      const { config, actions, marks } = stream;
      if (stream !== burst) {
        const onset = config.startBpm ?? startBpm;
        const pace = ramp(bpm, onset);
        // Start bounce dust halfway up the ramp, preserving the same peak.
        const intensity = config === dust && clip === 'roll' ? .5 + .5 * pace : pace;
        const rate = mix(config.rate, intensity);
        if (actions.includes(clip) && rate > 0 && stream.time != null) {
          // Braking can reduce emission, but catch-up and faster beats cannot
          // push it above the configured particles per second.
          const elapsed = now - stream.time;
          const moving = Math.max(0, Math.min(elapsed, (position - stream.position) * beatMs));
          const added = moving * rate / 1000;
          stream.credit += added;
          const count = Math.floor(stream.credit);
          stream.credit -= count;
          for (let i = Math.min(count, marks.length) - 1; i >= 0; i--) {
            const lag = (i + stream.credit) * elapsed / added;
            emit(stream, now - lag, left - camera, bottom, height, stream.index++, intensity);
          }
        }
        stream.time = now;
        stream.position = position;
      }
      for (const mark of marks) {
        if (!mark.stamp) continue;
        const t = (now - mark.start) / 1000;
        const dy = (mark.vy + .5 * (config.gravity ?? 0) * unit * t) * t;
        if (t >= mark.life || dy > 0) { mark.stamp = null; continue; }
        const { texture, pad } = mark.stamp;
        const x = Math.round(mark.x + camera + mark.vx * t) - pad;
        const y = Math.round(mark.y + dy) - pad;
        if (x + texture.width <= 0 || x >= ctx.canvas.width) continue;
        ctx.globalAlpha = mark.opacity * (1 - (t / mark.life) ** 2);
        ctx.drawImage(texture, x, y);
        if (bounds) {
          bounds.left = Math.min(bounds.left, x);
          bounds.top = Math.min(bounds.top, y);
          bounds.right = Math.max(bounds.right, x + texture.width);
          bounds.bottom = Math.max(bounds.bottom, y + texture.height);
        }
      }
    }
    ctx.globalAlpha = 1;
  }
  return { prepare, reset, takeoff, draw };
})();
