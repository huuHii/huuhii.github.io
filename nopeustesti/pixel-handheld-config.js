// Geometry is in artwork pixels. pixelSize is the preferred CSS size of one pixel.
// Stripes run outside to inside. shade faces down/right; dither adds a second ink.
const PIXEL_HANDHELD_CONFIG = {
  screenFrame: {
    pixelSize: 2, radius: 22,
    stripes: [
      { width: 2, color: '#6b2330', shade: '#43182b' },
      { width: 1, color: '#ffac72', shade: '#8c3040' },
      { width: 6, color: '#a0393c', shade: '#c14c41', dither: '#8f303c' },
      { width: 2, color: '#561c30', shade: '#81323b' },
      { width: 2, color: '#2d121e' }
    ]
  },
  outerBorder: {
    outsideColor: GAME_THEME.handheldBg,
    pixelSize: 2, radius: 12,
    stripes: [
      { width: 2, color: GAME_THEME.handheldBg, shade: '#552131' },
      { width: 3, color: '#f6865d', shade: '#a8393e', dither: '#cc5348' },
      { width: 1, color: '#ffc086', shade: '#eb7459' }
    ]
  }
};
