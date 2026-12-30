// Sample the rendered pose by distance so braking and delayed frames don't
// change the density. Nothing here participates in cue or camera prediction.
const RunnerEffects = (() => {
  const { trail, dust } = PLATFORMER_SETTINGS.effects;
  const query = new URLSearchParams(location.search);
  const streams = [];
  function reset() {
    for (const stream of streams) stream.last = undefined;
  }

  function prepare(unit) {
    streams.length = 0;
    const pixels = n => Math.max(1, Math.round(n * unit));
    for (const [name, config] of Object.entries({ trail, dust })) {
      const actions = query.get(name)?.split(',') ?? config.actions;
      if (!actions.length || actions.includes('off') || config.spacing <= 0 || config.travel <= 0) continue;
      const line = config === trail;
      const h = pixels(line ? config.thickness : config.pixelSize);
      const stamps = line ? config.lengths.map(length => PlatformerSprites.prepareMark(pixels(length), h))
        : [PlatformerSprites.prepareMark(h, h)];
      if (!stamps.length) continue;
      const count = Math.min(32, Math.ceil(config.travel / config.spacing));
      streams.push({ config, actions, stamps, unit, line, marks: Array.from({ length: count }, () => ({})) });
    }
  }

  function draw(ctx, clip, distance, left, bottom, height, camera, bounds) {
    for (const stream of streams) {
      const { config, actions, stamps, marks, unit, line } = stream;
      const spacing = config.spacing * unit;
      const travel = config.travel * unit;
      const slot = Math.floor(distance / spacing);
      if (stream.last === undefined) {
        for (const mark of marks) mark.stamp = null;
        stream.last = slot - 1;
      }
      if (actions.includes(clip)) {
        // Bounded catch-up even after a background tab resumes.
        for (let i = Math.max(stream.last + 1, slot - marks.length + 1); i <= slot; i++) {
          const mark = marks[i % marks.length];
          mark.stamp = stamps[i % stamps.length];
          mark.start = i * spacing;
          mark.x = left - camera;
          mark.y = bottom - (line ? height * (.32 + .16 * (i * 3 % 4)) : mark.stamp.h);
          mark.rise = line ? 0 : config.rise * unit * (.4 + .15 * (i * 2 % 5));
        }
      }
      stream.last = slot;
      for (const mark of marks) {
        if (!mark.stamp) continue;
        const age = (distance - mark.start) / travel;
        if (age >= 1) { mark.stamp = null; continue; }
        const { texture, pad, w } = mark.stamp;
        const x = Math.round(mark.x + camera - w - age * travel * (line ? .55 : 1)) - pad;
        const y = Math.round(mark.y - mark.rise * age * (2 - age)) - pad;
        ctx.globalAlpha = config.opacity * (1 - age * age);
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
  return { prepare, reset, draw };
})();
