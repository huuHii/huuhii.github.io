const BACKGROUND_DITHER_CONFIG = {
  pixelSize: 1,          // Width and height of a dither pixel before viewport scaling.
  layers: 17,            // Equal-height bands mixing the two theme colors (1–63).
  flannel: {
    checkSizeVmin: 15,   // Square size as a percentage of the shorter shell edge.
    weavePixelSize: 3    // Size of a twill step before viewport scaling.
  }
};
