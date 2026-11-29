const BACKGROUND_DITHER_CONFIG = {
  pixelSize: 2,          // Width and height of a dither pixel, in whole CSS pixels.
  transitionStart: 0.05, // Fraction of the height where the first bottom-color pixels appear.
  transitionEnd: 0.95,   // Fraction where the background becomes solid bottomColor.
  curve: 1               // 1 is linear. Above 1 keeps more topColor, below 1 adds bottomColor sooner.
};
