const CHARACTERS_MENU = {
  title: '',
  caption: '',
  options: SPEED_MILESTONES.map(milestone => {
    const runner = CHARACTER_CONFIG.find(option => option.name === milestone.animal);
    if (!runner) throw new Error(`Missing character for ${milestone.animal}`);
    return { ...runner, milestone };
  }),
  defaultId: 'snail',
  carousel: {
    durationMs: 340, feet: .79, scale: 1.12, maxHeight: .32, maxWidth: .33,
    detailsGap: .055, reserveFraction: .55,
    side: { x: .23, rise: .085, scale: .68, opacity: .73 },
    portraitSide: { x: .275, rise: .085, scale: .64, opacity: .73 }
  },
  groundSpeed: 1.1, // display heights per second
  stridesPerHeight: 2.5,
  strideBounce: 0.025 // fraction of screen height
};
