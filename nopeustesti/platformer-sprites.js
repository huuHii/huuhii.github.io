const PlatformerSprites = (() => {
  const maxCachedSizes = 12;
  let pixelRatio = 1;
  let glowBlur = 0; // Backing-store pixels, including the display scale and pixel ratio.
  let glowOffsets = [];
  let glowPadding = 0;
  let groundGlow;
  let particleGlowKey;
  const particleTextures = new Map();

  function makeLayers(image, left, width) {
    const height = image.naturalHeight;
    const fill = document.createElement('canvas');
    const highlights = document.createElement('canvas');
    fill.width = highlights.width = width;
    fill.height = highlights.height = height;
    const fillCtx = fill.getContext('2d');
    const highlightCtx = highlights.getContext('2d');
    fillCtx.drawImage(image, left, 0, width, height, 0, 0, width, height);
    const fillPixels = fillCtx.getImageData(0, 0, width, height);
    const highlightPixels = highlightCtx.createImageData(width, height);
    const pixels = fillPixels.data;
    for (let i = 0; i < pixels.length; i += 4) {
      if (Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) < 230) continue;
      highlightPixels.data[i + 3] = pixels[i + 3];
      pixels[i + 3] = 0;
    }
    fillCtx.putImageData(fillPixels, 0, 0);
    fillCtx.globalCompositeOperation = 'source-in';
    fillCtx.fillStyle = GAME_THEME.screenColor;
    fillCtx.fillRect(0, 0, width, height);
    highlightCtx.putImageData(highlightPixels, 0, 0);
    highlightCtx.globalCompositeOperation = 'source-in';
    highlightCtx.fillStyle = GAME_THEME.ledColor;
    highlightCtx.fillRect(0, 0, width, height);
    return { fill, highlights };
  }

  function loadFrames(file, count, onReady) {
    const image = new Image();
    const frames = Array.from({ length: count }, () => ({ image, layers: null, glow: new Map() }));
    const ready = new Promise(resolve => {
      image.addEventListener('error', resolve, { once: true });
      image.addEventListener('load', () => {
        frames.forEach((sprite, index) => {
          sprite.width = image.naturalWidth / count;
          sprite.left = index * sprite.width;
          try { sprite.layers = makeLayers(image, sprite.left, sprite.width); } catch {
            // Draw the source frame directly if pixel access is restricted.
          }
        });
        onReady();
        resolve();
      }, { once: true });
      image.src = `assets/proto-assets/${file}`;
    });
    for (const sprite of frames) sprite.ready = ready;
    return frames;
  }

  function load(file, onReady) {
    return loadFrames(file, 1, onReady)[0];
  }

  function drawLit(ctx, paint) {
    if (glowPadding) {
      ctx.save();
      const { a, b, c, d, e, f } = ctx.getTransform();
      const offset = 2 * (ctx.canvas.width + ctx.canvas.height);
      // Keep the source off canvas while drawing only its shadow at the original position.
      ctx.setTransform(a, b, c, d, e - offset, f);
      ctx.shadowColor = GAME_THEME.ledGlowColor;
      ctx.globalAlpha *= ledSampleOpacity;
      ctx.shadowBlur = glowBlur;
      for (const [x, y] of glowOffsets) {
        ctx.shadowOffsetX = offset + x;
        ctx.shadowOffsetY = y;
        paint();
      }
      ctx.restore();
    }
    paint();
  }

  function prepareGroundGlow(pixel) {
    if (!glowPadding) return;
    const rows = Math.max(1, Math.round(pixel * pixelRatio));
    const key = [rows, glowBlur, glowPadding].join('/');
    if (groundGlow?.key !== key) {
      const pad = glowPadding;
      const texture = document.createElement('canvas');
      texture.width = pad * 2 + 1;
      texture.height = pad * 2 + rows;
      const brush = texture.getContext('2d');
      drawLit(brush, () => brush.fillRect(0, pad, texture.width, rows));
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
    const key = [rows, glowBlur, glowPadding].join('/');
    if (particleGlowKey !== key) {
      particleTextures.clear();
      particleGlowKey = key;
    }
    if (particleTextures.has(columns)) return particleTextures.get(columns);
    const pad = glowPadding;
    const texture = document.createElement('canvas');
    texture.width = columns + pad * 2;
    texture.height = rows + pad * 2;
    const brush = texture.getContext('2d');
    brush.fillStyle = GAME_THEME.ledColor;
    drawLit(brush, () => brush.fillRect(pad, pad, columns, rows));
    const stamp = { texture, pad };
    particleTextures.set(columns, stamp);
    return stamp;
  }

  function cachedGlow(sprite, width, height) {
    const w = Math.max(1, Math.round(width * pixelRatio));
    const h = Math.max(1, Math.round(height * pixelRatio));
    const key = [w, h, glowBlur, glowPadding].join('/');
    let result = sprite.glow.get(key);
    if (result) {
      sprite.glow.delete(key);
      sprite.glow.set(key, result);
      return result;
    }
    const padding = glowPadding;
    const texture = document.createElement('canvas');
    texture.width = w + padding * 2;
    texture.height = h + padding * 2;
    const ctx = texture.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    drawLit(ctx, () => ctx.drawImage(sprite.layers.highlights, padding, padding, w, h));
    result = { texture, u: padding / w, v: padding / h };
    sprite.glow.set(key, result);
    if (sprite.glow.size > maxCachedSizes) sprite.glow.delete(sprite.glow.keys().next().value);
    return result;
  }

  function draw(ctx, sprite, x, y, width, height) {
    if (!sprite.width) return;
    if (!sprite.layers) {
      ctx.drawImage(sprite.image, sprite.left, 0, sprite.width, sprite.image.naturalHeight, x, y, width, height);
      return;
    }
    const { fill, highlights } = sprite.layers;
    ctx.drawImage(fill, x, y, width, height);
    if (glowPadding) {
      const { texture, u, v } = cachedGlow(sprite, width, height);
      const padX = width * u;
      const padY = height * v;
      ctx.drawImage(texture, x - padX, y - padY, width + padX * 2, height + padY * 2);
    } else ctx.drawImage(highlights, x, y, width, height);
  }

  function prepare(sprite, width, height) {
    if (sprite.layers && glowPadding) cachedGlow(sprite, width, height);
  }

  return { load, loadFrames, draw, drawLit, prepare, prepareGroundGlow, drawGroundGlow, prepareParticle,
    setDisplayScale(ratio, displayWidth) {
      pixelRatio = ratio;
      const { radius, blur } = ledGlowAtWidth(displayWidth * ratio);
      glowBlur = blur;
      glowOffsets = ledHaloOffsets(radius);
      glowPadding = GAME_THEME.ledGlowOpacity > 0 ? Math.ceil(blur * 2 + radius) : 0;
    } };
})();
