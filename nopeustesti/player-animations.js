const PLAYER_ANIMATION_SETTINGS = {
  stride: { stepsPerBeat: 2, sway: 0.004 }, // sway is a fraction of display height
  clearance: 0.025, // extra space before returning, in display heights
  fall: {
    durationSeconds: 0.65,
    blinkIntervalSeconds: 0.1, // time between switching visible and invisible; 0 disables blinking
    rotationDegrees: 470, // clockwise
    jumpHeight: 0.075 // fraction of display height
  },
  // Times are in beats. The pose holds until both the minimum and obstacle clearance are met.
  // Lane offsets are fractions of display width; jump height is a fraction of display height.
  actions: {
    straight: { enterBeats: 0, holdBeats: 0, returnBeats: 0 },
    red: { lane: 'left', xOffset: 0.02, enterBeats: 0.17, holdBeats: 0.08, returnBeats: 0.18 },
    green: { lane: 'right', xOffset: -0.02, enterBeats: 0.17, holdBeats: 0.08, returnBeats: 0.18 },
    blue: { lift: 0.19, enterBeats: 0.22, holdBeats: 0.06, returnBeats: 0.22 },
    yellow: {
      heightScale: 0.38, turnsPerBeat: 1.5, enterBeats: 0.16, holdBeats: 0.08, returnBeats: 0.18,
      // Visual arcs in beats and fractions of display height, independent of obstacle entry.
      apexFraction: 0.45,
      leapHeight: { min: 0.055, max: 0.075 },
      leapBeats: { min: 0.24, max: 0.28 },
      bounceHeight: { min: 0.018, max: 0.030 },
      bounceBeats: { min: 0.13, max: 0.17 }
    }
  }
};

const PlayerAnimations = (() => {
  const layout = PLATFORMER_LAYOUT;
  const settings = PLAYER_ANIMATION_SETTINGS;
  const turn = 2 * Math.PI;
  const rest = { x: layout.player.x, fromBottom: layout.lanes.center,
    lift: 0, heightScale: 1, roll: 0, stride: 1 };
  const clamp = progress => Math.min(1, Math.max(0, progress));
  const ease = progress => (1 - Math.cos(Math.PI * clamp(progress))) / 2;
  const phase = (elapsed, duration) => duration > 0 ? elapsed / duration : 1;
  const nearestTurn = roll => Math.round(roll / turn) * turn;

  const poseKeys = Object.keys(rest);
  function blend(from, to, amount) {
    const pose = {};
    for (const key of poseKeys) pose[key] = from[key] + (to[key] - from[key]) * amount;
    return pose;
  }

  function sampleRange({ min, max }) {
    return min + Math.random() * (max - min);
  }

  function start(color, from, position, distance) {
    const base = settings.actions[color];
    // Sample once so every frame of this roll follows the same arcs.
    const config = base.turnsPerBeat ? {
      ...base,
      leapHeight: sampleRange(base.leapHeight),
      leapBeats: sampleRange(base.leapBeats),
      bounceHeight: sampleRange(base.bounceHeight),
      bounceBeats: sampleRange(base.bounceBeats)
    } : base;
    return {
      from: { ...from, roll: from.roll - nearestTurn(from.roll) },
      position, distance, config,
      target: { ...rest, x: rest.x + (config.xOffset ?? 0),
        fromBottom: layout.lanes[config.lane ?? 'center'],
        lift: config.lift ?? rest.lift, heightScale: config.heightScale ?? rest.heightScale, stride: 0 }
    };
  }

  function playerPose(action, position, distance, approach, clear) {
    const { from, config } = action;
    if (action.returning) {
      const { at, pose } = action.returning;
      const amount = ease(phase(position - at, config.returnBeats));
      return amount === 1 ? rest : blend(pose, { ...rest, roll: nearestTurn(pose.roll) }, amount);
    }
    const timeProgress = phase(position - action.position, config.enterBeats);
    // Reach the pose by the obstacle's leading edge when the gap is short.
    const distanceProgress = !clear && action.approach > 0 ? 1 - approach / action.approach : 0;
    action.entry = clamp(Math.max(action.entry ?? 0, timeProgress, distanceProgress));
    const target = config.turnsPerBeat
      ? { ...action.target, roll: (distance - action.distance) / layout.beatSpacing * config.turnsPerBeat * turn }
      : action.target;
    if (action.entry < 1) return blend(from, target, ease(action.entry));
    action.heldAt ??= position;
    if (clear && position >= action.heldAt + config.holdBeats) {
      action.returning = { at: position, pose: target };
    }
    return target;
  }

  // Keep the ball visible throughout both arcs, including the return to running.
  function rollFrame(action, position, pose) {
    const { leapHeight, leapBeats, apexFraction, bounceHeight, bounceBeats, returnBeats } = action.config;
    let elapsed = position - action.position;
    // A shortened entry can leave less time. Fit the remaining motion into the return.
    if (action.returning) {
      const start = action.returning.at - action.position;
      const extra = Math.max(0, leapBeats + bounceBeats - start - returnBeats);
      elapsed += extra * clamp(phase(elapsed - start, returnBeats));
    }
    const entry = clamp(phase(elapsed, leapBeats));
    let lift;
    if (entry < apexFraction) {
      const t = phase(entry, apexFraction);
      lift = leapHeight * t * (2 - t);
    } else if (entry < 1) {
      const drop = phase(entry - apexFraction, 1 - apexFraction);
      lift = leapHeight * (1 - drop * drop);
    } else {
      const bounce = clamp(phase(elapsed - leapBeats, bounceBeats));
      lift = bounceHeight * 4 * bounce * (1 - bounce);
    }
    return { clip: 'roll', pose: { ...pose, lift: pose.lift + lift } };
  }

  function runOffset(distance) {
    const { stepsPerBeat, sway } = settings.stride;
    const steps = distance / layout.beatSpacing * stepsPerBeat;
    return sway * Math.sin(steps * Math.PI);
  }

  function fallPose(from, elapsedSeconds) {
    const { durationSeconds, blinkIntervalSeconds, rotationDegrees, jumpHeight } = settings.fall;
    const t = clamp(phase(elapsedSeconds, durationSeconds));
    const rotation = rotationDegrees * Math.PI / 180;
    return {
      ...from,
      fromBottom: from.fromBottom + (rest.fromBottom - from.fromBottom) * t,
      lift: from.lift * (1 - t) + jumpHeight * 4 * t * (1 - t),
      roll: from.roll + rotation * ease(t),
      heightScale: from.heightScale + (1 - from.heightScale) * t,
      visible: blinkIntervalSeconds <= 0 || Math.floor(elapsedSeconds / blinkIntervalSeconds) % 2 === 0
    };
  }

  function recoveryPose(fall, seconds, leftEdge) {
    const duration = fall.recoveryMs / 1000;
    const fallSeconds = Math.min(settings.fall.durationSeconds, duration / 2);
    if (seconds < fallSeconds) {
      const pose = fallPose(fall.pose, seconds);
      const t = ease(seconds / fallSeconds);
      return { ...pose, x: fall.startX + (Math.min(fall.startX, leftEdge) - fall.startX) * t };
    }
    const t = ease(phase(seconds - fallSeconds, duration - fallSeconds));
    const blink = settings.fall.blinkIntervalSeconds;
    return { ...rest, x: leftEdge + (rest.x - leftEdge) * t,
      visible: blink <= 0 || Math.floor(seconds / blink) % 2 === 0 };
  }

  return { rest, start, playerPose, rollFrame, runOffset, fallPose, recoveryPose };
})();
