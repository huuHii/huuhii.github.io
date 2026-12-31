const PlatformerSprites = (() => {
  let pixelRatio = 1;
  const frameSets = [];
  let glowBlur = 0; // Backing-store pixels, including the display scale and pixel ratio.
  let glowDisplayScale = 1;
  let glowPadding = 0;
  let groundGlow;
  let particleGlowKey;
  const particleTextures = new Map();
  const haloBuffer = document.createElement('canvas');

  function makeLayers({ image, left, top, width, height }) {
    const fill = document.createElement('canvas');
    const highlights = document.createElement('canvas');
    fill.width = highlights.width = width;
    fill.height = highlights.height = height;
    const fillCtx = fill.getContext('2d');
    const highlightCtx = highlights.getContext('2d');
    fillCtx.drawImage(image, left, top, width, height, 0, 0, width, height);
    const fillPixels = fillCtx.getImageData(0, 0, width, height);
    const highlightPixels = highlightCtx.createImageData(width, height);
    const pixels = fillPixels.data;
    for (let i = 0; i < pixels.length; i += 4) {
      if (Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) < 230) continue;
      highlightPixels.data[i + 3] = pixels[i + 3];
      pixels[i + 3] = 0;
    }
    fillCtx.putImageData(fillPixels, 0, 0);
    highlightCtx.putImageData(highlightPixels, 0, 0);
    const layers = { fill, highlights };
    tintLayers(layers);
    return layers;
  }

  // Both theme colors are opaque, so source-in preserves the original
  // coverage. Changing themes never needs another pixel readback.
  function tintLayers({ fill, highlights }) {
    for (const layer of [fill, highlights]) {
      const brush = layer.getContext('2d');
      brush.globalCompositeOperation = 'source-in';
      brush.fillStyle = layer === fill ? GAME_THEME.screenColor : GAME_THEME.ledColor;
      brush.fillRect(0, 0, layer.width, layer.height);
    }
  }

  function loadFrames(file, count, onReady, grid, repeatTop = 0) {
    const image = new Image();
    const frames = Array.from({ length: count }, () => ({ image, layers: null, stamps: [] }));
    frameSets.push({ frames, onReady });
    const ready = new Promise(resolve => {
      image.addEventListener('error', resolve, { once: true });
      image.addEventListener('load', () => {
        frames.forEach((sprite, index) => {
          const columns = grid?.columns ?? count;
          sprite.width = grid?.width ?? image.naturalWidth / count;
          sprite.height = grid?.height ?? image.naturalHeight;
          sprite.left = index % columns * sprite.width;
          sprite.top = Math.floor(index / columns) * sprite.height;
          if (repeatTop) {
            // Extend the pattern once, before tinting and caching the glow.
            const extended = document.createElement('canvas');
            extended.width = sprite.width;
            extended.height = sprite.height + repeatTop;
            const brush = extended.getContext('2d');
            brush.drawImage(image, 0, 0, sprite.width, repeatTop, 0, 0, sprite.width, repeatTop);
            brush.drawImage(image, 0, repeatTop);
            sprite.image = extended;
            sprite.height = extended.height;
          }
          try { sprite.layers = makeLayers(sprite); } catch {
            // Draw the source frame directly if pixel access is restricted.
          }
        });
        onReady();
        resolve();
      }, { once: true });
      image.src = file.startsWith('assets/') ? file : `assets/proto-assets/${file}`;
    });
    for (const sprite of frames) sprite.ready = ready;
    return frames;
  }

  function load(file, onReady, repeatTop) {
    return loadFrames(file, 1, onReady, undefined, repeatTop)[0];
  }

  function drawHalo(ctx, paint, blur = glowBlur) {
    if (!glowPadding) return;
    ctx.save();
    const { a, b, c, d, e, f } = ctx.getTransform();
    const offset = 2 * (ctx.canvas.width + ctx.canvas.height);
    // Keep the source off canvas while drawing only its shadow at the original position.
    ctx.setTransform(a, b, c, d, e - offset, f);
    ctx.shadowColor = GAME_THEME.iconGlow.color;
    ctx.globalAlpha *= GAME_THEME.iconGlow.opacity;
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = offset;
    paint();
    ctx.restore();
  }

  function drawLit(ctx, paint) {
    drawHalo(ctx, paint);
    paint();
  }

  function prepareGroundGlow(pixel) {
    if (!glowPadding) return;
    const rows = Math.max(1, Math.round(pixel * pixelRatio));
    // Use the design thickness for the halo even when the sharp line snaps to a whole pixel.
    const thickness = PLATFORMER_SETTINGS.groundLineWidth * pixelRatio * glowDisplayScale;
    const key = [rows, thickness, glowBlur, glowPadding].join('/');
    if (groundGlow?.key !== key) {
      const pad = glowPadding;
      const texture = document.createElement('canvas');
      texture.width = pad * 2 + 1;
      texture.height = pad * 2 + rows;
      const brush = texture.getContext('2d');
      drawHalo(brush, () => brush.fillRect(0, pad + (rows - thickness) / 2, texture.width, thickness));
      // The sharp line is painted separately so the bumps can interrupt it.
      brush.clearRect(0, pad, texture.width, rows);
      groundGlow = { key, texture, pad };
    }
    return groundGlow;
  }

  function drawGroundGlow(ctx, width, y, pixel) {
    const prepared = prepareGroundGlow(pixel);
    if (!prepared) return;
    const { texture, pad } = prepared;
    const rows = texture.height - pad * 2;
    const padding = pad * pixel / rows;
    ctx.drawImage(texture, pad, 0, 1, texture.height, 0, y - padding, width, pixel + padding * 2);
  }

  function prepareParticle(columns, rows) {
    const key = [rows, glowDisplayScale, glowBlur, glowPadding].join('/');
    if (particleGlowKey !== key) {
      particleTextures.clear();
      particleGlowKey = key;
    }
    if (particleTextures.has(columns)) return particleTextures.get(columns);
    const pad = Math.min(glowPadding, Math.ceil(glowBlur));
    const texture = document.createElement('canvas');
    texture.width = columns + pad * 2;
    texture.height = rows + pad * 2;
    const brush = texture.getContext('2d');
    brush.fillStyle = GAME_THEME.ledColor;
    const haloWidth = columns * glowDisplayScale;
    const haloHeight = GROUND_PARTICLES.thickness * pixelRatio * glowDisplayScale;
    drawHalo(brush, () => brush.fillRect(pad + (columns - haloWidth) / 2, pad + (rows - haloHeight) / 2,
      haloWidth, haloHeight));
    brush.fillRect(pad, pad, columns, rows);
    const stamp = { texture, pad };
    particleTextures.set(columns, stamp);
    return stamp;
  }

  function prepare(sprite, width, height) {
    if (!sprite.layers) return;
    const w = Math.max(1, Math.round(width * pixelRatio));
    const h = Math.max(1, Math.round(height * pixelRatio));
    if (sprite.stamps.some(stamp => stamp.w === w && stamp.h === h)) return;
    const padding = glowPadding;
    const texture = document.createElement('canvas');
    texture.width = w + padding * 2;
    texture.height = h + padding * 2;
    const ctx = texture.getContext('2d');
    // Sample thin outlines once when the runner must fit below native resolution.
    ctx.imageSmoothingEnabled = sprite.sizeScale != null && h < sprite.height;
    ctx.imageSmoothingQuality = 'high';
    // The soft layer needs far fewer samples than the pixel-art outline.
    // Reuse one small scratch surface, then bake it behind the sharp pixels.
    const divisor = Math.min(4, Math.floor(glowBlur / 5));
    if (padding && divisor >= 2) {
      const sw = Math.ceil(texture.width / divisor);
      const sh = Math.ceil(texture.height / divisor);
      if (haloBuffer.width < sw) haloBuffer.width = sw;
      if (haloBuffer.height < sh) haloBuffer.height = sh;
      const halo = haloBuffer.getContext('2d');
      halo.resetTransform();
      halo.clearRect(0, 0, sw, sh);
      halo.scale(1 / divisor, 1 / divisor);
      drawHalo(halo, () => halo.drawImage(sprite.layers.highlights, padding, padding, w, h), glowBlur / divisor);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'low';
      ctx.drawImage(haloBuffer, 0, 0, sw, sh, 0, 0, sw * divisor, sh * divisor);
      ctx.restore();
      ctx.drawImage(sprite.layers.highlights, padding, padding, w, h);
    } else {
      drawLit(ctx, () => ctx.drawImage(sprite.layers.highlights, padding, padding, w, h));
    }
    ctx.globalCompositeOperation = 'destination-over';
    ctx.drawImage(sprite.layers.fill, padding, padding, w, h);
    sprite.stamps.push({ texture, w, h, u: padding / w, v: padding / h });
  }

  function closestStamp(sprite, height) {
    const target = height * pixelRatio;
    let best = sprite.stamps[0];
    for (const stamp of sprite.stamps) {
      if (Math.abs(stamp.h - target) < Math.abs(best.h - target)) best = stamp;
    }
    return best;
  }

  function refreshTheme() {
    groundGlow = undefined;
    particleGlowKey = undefined;
    particleTextures.clear();
    for (const { frames, onReady } of frameSets) {
      for (const sprite of frames) {
        if (!sprite.width) continue;
        if (sprite.layers) tintLayers(sprite.layers);
        sprite.stamps.length = 0;
      }
      onReady();
    }
  }

  function draw(ctx, sprite, x, y, width, height) {
    if (!sprite.width) return;
    const best = closestStamp(sprite, height);
    if (!best) {
      ctx.drawImage(sprite.image, sprite.left, sprite.top, sprite.width, sprite.height, x, y, width, height);
      return;
    }
    const padX = width * best.u;
    const padY = height * best.v;
    ctx.drawImage(best.texture, x - padX, y - padY, width + padX * 2, height + padY * 2);
  }

  function prepareBeatLine(lineWidth, length) {
    const pad = glowPadding;
    const w = Math.max(1, Math.round(lineWidth * pixelRatio));
    const h = Math.max(1, Math.round(length * pixelRatio));
    const texture = document.createElement('canvas');
    texture.width = w + pad * 2;
    texture.height = h + pad * 2;
    const ctx = texture.getContext('2d');
    ctx.fillStyle = GAME_THEME.ledColor;
    const haloWidth = lineWidth * pixelRatio * glowDisplayScale;
    drawHalo(ctx, () => ctx.fillRect(pad + (w - haloWidth) / 2, pad, haloWidth, h));
    ctx.fillRect(pad, pad, w, h);
    return { texture, padding: pad / pixelRatio, width: w / pixelRatio, height: h / pixelRatio };
  }

  function prepareRunner(sprite) {
    if (sprite.pixelHeight) prepare(sprite, sprite.pixelWidth / pixelRatio, sprite.pixelHeight / pixelRatio);
  }

  function prepareMark(w, h) {
    const pad = Math.min(glowPadding, Math.ceil(glowBlur));
    const texture = document.createElement('canvas');
    texture.width = w + pad * 2;
    texture.height = h + pad * 2;
    const ctx = texture.getContext('2d');
    ctx.fillStyle = GAME_THEME.ledColor;
    drawLit(ctx, () => ctx.fillRect(pad, pad, w, h));
    return { texture, pad, w, h };
  }

  return { load, loadFrames, draw, closestStamp, prepareRunner, prepareMark, prepareBeatLine, prepare, prepareGroundGlow, drawGroundGlow, prepareParticle, refreshTheme,
    get glowMargin() { return glowPadding / pixelRatio; },
    setDisplayScale(ratio, displayHeight) {
      pixelRatio = ratio;
      glowDisplayScale = displayHeight / LED_REFERENCE_HEIGHT;
      if (!GRAPHICS_CONFIG.glowFor('scene')) {
        glowPadding = 0;
        return;
      }
      const { radius, blur } = ledGlowAtHeight(GAME_THEME.iconGlow, displayHeight * ratio);
      // Match the variance of four offset shadows with one centered pass.
      // Canvas blur is twice sigma. Keep three sigma around each moving stamp.
      glowBlur = Math.hypot(blur, Math.SQRT2 * radius);
      glowPadding = GAME_THEME.iconGlow.opacity > 0 ? Math.ceil(glowBlur * 1.5) : 0;
    } };
})();
