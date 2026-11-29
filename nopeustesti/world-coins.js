const WorldCoins = (() => {
  const config = COINS_CONFIG;
  const poses = PLAYER_ANIMATION_SETTINGS.actions;

  function gap(speedPosition) {
    return Math.max(config.gap.minBeats, config.gap.minSeconds * GameRules.bpmAt(speedPosition) / 60);
  }

  function createPlanner(random) {
    let trail, previous;
    let lastPickup = -Infinity;
    function reset() {
      trail = previous = null;
      lastPickup = -Infinity;
    }
    function countBetween([min, max]) {
      return min + Math.floor(random() * (max - min + 1));
    }
    function start(beat, color, score, speedPosition) {
      const { milestone, randomPickup } = config;
      const major = milestone.every > 0 && score % milestone.every === 0;
      const band = config.scoreBands.reduce((found, rule) =>
        rule.fromScore <= score && (!found || rule.fromScore >= found.fromScore) ? rule : found, null);
      if (!major && (!band || random() >= band.chance)) return;
      const count = major ? countBetween(milestone.count) :
        random() < randomPickup.singleChance ? 1 : countBetween(randomPickup.stringCount);
      const offset = count === 1 ? config.singleOffsets[poses[color].lane ? 'lane' : 'center']
        : random() < config.offbeatStartChance ? 1 : 0.5;
      if (!major && beat + offset - lastPickup < gap(speedPosition)) return;
      // Leave the next hundred enough room to begin on its own cue.
      if (!major && milestone.every > 0) {
        const untilMilestone = milestone.every - score % milestone.every;
        const nextStart = beat + untilMilestone + 0.5;
        const lastPosition = beat + offset + (count - 1) * 0.5;
        if (lastPosition + gap(speedPosition + untilMilestone) > nextStart) return;
      }
      return { remaining: count, offset, curve: major && random() < milestone.curveChance };
    }

    function next(beat, color, score, speedPosition) {
      if (!config.enabled) return;
      if (!trail) trail = start(beat, color, score, speedPosition);
      if (!trail) return;
      const pose = poses[color];
      const depth = PLATFORMER_LAYOUT.lanes[pose.lane ?? 'center'];
      const group = { beat, coins: [], replace: random() < config.replaceObstacleChance[color] };
      const turning = trail.curve && previous?.beat === beat - 1 && previous.pose.lane &&
        pose.lane && previous.pose.lane !== pose.lane;
      if (turning) {
        previous.group.holdUntil = beat;
        group.enterBeats = config.curveEnterBeats;
      }
      // The offbeat belongs to the outgoing action, whose pose holds to the next beatline.
      const count = Math.min(trail.offset === 1 ? 1 : 2, trail.remaining);
      for (let i = 0; i < count; i++) {
        const position = beat + trail.offset + i * 0.5;
        let laneDepth = depth, xOffset = pose.xOffset ?? 0;
        if (turning && group.enterBeats > 0) {
          const t = Math.min(1, (position - beat) / group.enterBeats);
          const remaining = (1 + Math.cos(Math.PI * t)) / 2;
          laneDepth += (PLATFORMER_LAYOUT.lanes[previous.pose.lane] - depth) * remaining;
          xOffset += ((previous.pose.xOffset ?? 0) - xOffset) * remaining;
        }
        group.coins.push({ position, depth: laneDepth, xOffset, lift: pose.lift ?? 0, heightScale: pose.heightScale ?? 1 });
        lastPickup = group.holdUntil = position;
      }
      previous = { beat, pose, group };
      trail.offset = 0.5;
      trail.remaining -= count;
      if (!trail.remaining) trail = previous = null;
      return group;
    }
    return { next, reset };
  }
  return { createPlanner };
})();
