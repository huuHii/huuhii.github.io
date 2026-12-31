/* Personal bests. Positions are fractions of the glass so rotation preserves the shower. */
const ResultConfetti = (() => {
  const canvas = document.createElement('canvas');
  canvas.className = 'result-confetti';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  const scene = document.querySelector('.crt-scene');
  const resize = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    // Keep the pixel pieces crisp without allocating a full-resolution mobile surface.
    const scale = Math.min(1, 960 / Math.max(width, height, 1));
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
  });
  let frame;
  function stop() {
    cancelAnimationFrame(frame);
    resize.disconnect();
    canvas.remove();
  }
  function show() {
    stop();
    if (!ctx || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    scene.append(canvas);
    resize.observe(scene);
    const random = Math.random;
    const glow = GAME_THEME.textGlow.color;
    const colors = [glow, GAME_THEME.ledColor,
      `color-mix(in srgb, ${glow} 78%, black)`,
      `color-mix(in srgb, ${glow} 85%, white)`,
      `color-mix(in srgb, ${glow} 65%, white)`];
    const ground = PLATFORMER_LAYOUT['ground-line'];
    const pieces = Array.from({ length: 112 }, (_, i) => ({
      x: random(), drift: (random() - 0.5) * 0.18,
      phase: random() * Math.PI * 2, spin: 5 + random() * 7,
      delay: random() * 1.15, duration: 1.45 + random() * 1.2,
      // Foreground pieces pass the near edge of the track.
      floor: i % 3 === 0 ? 1.08 : 1 - ground * (0.12 + random() * 0.84),
      size: 0.012 + random() * 0.011, color: colors[i % colors.length],
      hold: 1.5 + random() * 1.4
    }));
    const start = performance.now();
    function draw(now) {
      const elapsed = (now - start) / 1000;
      const { width, height } = canvas;
      ctx.resetTransform();
      ctx.clearRect(0, 0, width, height);
      let active = false;
      for (const p of pieces) {
        const age = elapsed - p.delay;
        const landed = age - p.duration;
        if (landed >= 0 && (p.floor > 1 || landed >= p.hold + 1)) continue;
        active = true;
        if (age < 0) continue;
        const t = Math.min(1, age / p.duration);
        const angle = p.phase + p.spin * Math.min(age, p.duration);
        const x = width * (p.x + p.drift * t) + height * 0.035 * Math.sin(angle * 0.55);
        const y = height * ((p.floor + 0.05) * t * (0.65 + 0.35 * t) - 0.05);
        const size = Math.max(3, Math.round(height * p.size));
        const flat = landed >= 0;
        const h = Math.max(1, Math.round(size * (flat ? 0.28 : 0.65 * Math.abs(Math.cos(angle)))));
        ctx.setTransform(1, 0, 0, 1, Math.round(x), Math.round(y));
        ctx.rotate(flat ? Math.sin(angle) * 0.3 : angle * 0.65);
        ctx.globalAlpha = flat ? 0.85 * Math.min(1, 1 + p.hold - landed) : 0.95;
        ctx.fillStyle = p.color;
        ctx.fillRect(-Math.floor(size / 2), -Math.floor(h / 2), size, h);
      }
      if (active) frame = requestAnimationFrame(draw);
      else stop();
    }
    frame = requestAnimationFrame(draw);
  }
  return { show, stop };
})();
