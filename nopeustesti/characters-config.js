const CHARACTERS_MENU = {
  title: '',
  caption: '',
  options: CHARACTER_CONFIG,
  defaultId: 'snail',
  // Add/remove rows to change the number on each side. x is distance from center
  // in screen widths, rise is distance above front feet in screen heights.
  carousel: {
    durationMs: 320, feet: .79, scale: 1.12, maxHeight: .32, maxWidth: .33,
    // Reserve some of the unused height above shorter runners to clear the neighbors.
    detailsGap: .055, reserveFraction: .55,
    rows: [
      { x: .23, rise: .085, scale: .68, opacity: .73 },
      { x: .50, rise: .17, scale: .46, opacity: .46 }
    ],
    // Set to null to share the landscape rows.
    portraitRows: [
      { x: .275, rise: .085, scale: .64, opacity: .73 },
      { x: .50, rise: .17, scale: .46, opacity: .46 }
    ]
  },
  groundSpeed: 1.1, // display heights per second
  stridesPerHeight: 2.5,
  strideBounce: 0.025 // fraction of screen height
};
