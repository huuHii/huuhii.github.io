/* Acceleration milestones use cue positions. In Marathon they restart at each checkpoint. */
const SPRINT_RULES = {
  startingBpm: 60,
  maxBpm: 600,
  milestones: [
    { at: 0, everyBeeps: 1, bpmIncrease: 4 },
    { at: 10, everyBeeps: 1, bpmIncrease: 2 },
    { at: 25, everyBeeps: 1, bpmIncrease: 1 },
    // at: 50, everyBeeps: 1, bpmIncrease: 1 },
    { at: 100, everyBeeps: 2, bpmIncrease: 1 },
    { at: 150, everyBeeps: 4, bpmIncrease: 1 },
    { at: 200, everyBeeps: 8, bpmIncrease: 1 },
    { at: 250, everyBeeps: 12, bpmIncrease: 1 },
    { at: 300, everyBeeps: 16, bpmIncrease: 1 },
    { at: 350, everyBeeps: 24, bpmIncrease: 1 },
    { at: 400, everyBeeps: 32, bpmIncrease: 1 },
    { at: 500, everyBeeps: 64, bpmIncrease: 1 },
  ]
};

const MARATHON_RULES = {
  paces: [
    { id: 'turtle', title: 'TURTLETHON', bpm: 90 },
    { id: 'zebra', title: 'ZEBRATHON', bpm: 115 },
    { id: 'gazelle', title: 'GAZELLETHON', bpm: 145 }
  ],
  checkpointScore: 1000,
  checkpointBpmIncrease: 2,
  distanceGoals: [
    { score: 21098, title: 'HALF MARATHON' },
    { score: 42195, title: 'MARATHON' }
  ],
  maxBpm: 600,
  milestones: [
    { at: 0, everyBeeps: 8, bpmIncrease: 1 },
    { at: 400, everyBeeps: 12, bpmIncrease: 1 },
    { at: 750, everyBeeps: 16, bpmIncrease: 1 }
  ]
};

const ENDURANCE_RULES = {
  paces: [
    { id: 'snail', title: 'SNAIL RUN', bpm: 80 },
    { id: 'goat', title: 'GOAT RUN', bpm: 120 },
    { id: 'cheetah', title: 'CHEETAH RUN', bpm: 160 }
  ]
};

const GAME_RULES = {
  maxLateBeeps: 3, // allowed backlog in addition to the current beep
  lifeRecoverySeconds: 2
};

window.GameRules = (() => {
  function acceleration({ milestones, maxBpm }) {
    const rules = [...milestones].sort((a, b) => a.at - b.at);
    return (startingBpm, position) => {
      let bpm = startingBpm;
      for (let i = 0; i < rules.length; i++) {
        const rule = rules[i];
        const end = Math.min(position, rules[i + 1]?.at ?? position);
        const length = Math.max(0, end - rule.at);
        bpm += Math.floor(length / Math.max(1, rule.everyBeeps)) * rule.bpmIncrease;
      }
      return Math.max(1, Math.min(maxBpm, bpm));
    };
  }
  const sprintBpm = acceleration(SPRINT_RULES);
  const marathonBpm = acceleration(MARATHON_RULES);
  const bpmAt = position => sprintBpm(SPRINT_RULES.startingBpm, position);

  function createTempo(mode, pace, startingScore) {
    if (mode === 'ENDURANCE') return { bpmAt: () => pace.bpm };
    if (mode !== 'MARATHON') return { bpmAt: position => bpmAt(startingScore + position) };

    const { checkpointScore, checkpointBpmIncrease } = MARATHON_RULES;
    let section = 0;
    let sectionStart = 0;
    return {
      bpmAt: position => marathonBpm(pace.bpm + section * checkpointBpmIncrease, position - sectionStart),
      confirmScore(score, nextCue) {
        const reached = Math.floor(score / checkpointScore);
        if (reached === section) return false;
        section = reached;
        sectionStart = nextCue;
        return true;
      }
    };
  }
  return { bpmAt, createTempo };
})();
