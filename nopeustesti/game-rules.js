/* Milestones are beep/starting-score positions. Add entries such as
   { at: 150, everyBeeps: 2, bpmIncrease: 1 }, between existing entries.
   At 200 the acceleration rate is halved, not the current BPM. */
const GAME_RULES = {
  startingBpm: 80,
  maxBpm: 600,
  maxLateBeeps: 3, // allowed backlog IN ADDITION to the current beep
  livesByMode: { '3 LIVES': 3, '2 LIVES': 2 },
  lifeRecoverySeconds: 2, // from losing a heart to the next playable cue
  milestones: [
    { at: 0, everyBeeps: 1, bpmIncrease: 1 },
    { at: 100, everyBeeps: 1, bpmIncrease: 1 },
    { at: 200, everyBeeps: 2, bpmIncrease: 1 }
  ]
};
(() => {
  function bpmAt(position) {
    const milestones = [...GAME_RULES.milestones].sort((a,b) => a.at - b.at);
    let bpm = GAME_RULES.startingBpm;
    for (let i = 0; i < milestones.length; i++) {
      const rule = milestones[i];
      const end = Math.min(position, milestones[i + 1]?.at ?? position);
      const length = Math.max(0, end - rule.at);
      bpm += Math.floor(length / Math.max(1, rule.everyBeeps)) * rule.bpmIncrease;
    }
    return Math.max(1, Math.min(GAME_RULES.maxBpm, bpm));
  }
  window.GameRules = { bpmAt };
})();
