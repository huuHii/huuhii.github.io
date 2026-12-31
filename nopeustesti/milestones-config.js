// Each threshold is a standard run score (number of successful taps).
// List order also sets the character selection carousel order.
const SPEED_MILESTONES = [
  { taps: 0, animal: 'Snail', rarity: 'common' },
  { taps: 50, animal: 'Turtle', rarity: 'common' },
  { taps: 60, animal: 'Pig', rarity: 'rare' },
  { taps: 80, animal: 'Duck', rarity: 'rare' },
  { taps: 100, animal: 'Rabbit', rarity: 'common' },
  { taps: 120, animal: 'Cow', rarity: 'rare' },
  { taps: 140, animal: 'Penguin', rarity: 'rare' },
  { taps: 160, animal: 'Gorilla', rarity: 'common' },
  { taps: 200, animal: 'Kangaroo', rarity: 'common' },
  { taps: 220, animal: 'Shark', rarity: 'rare' },
  { taps: 300, animal: 'Ostrich', rarity: 'common' }

];

const RARE_RUN_CHANCE = .10;
const RARE_MIN_COMPLETED_RUNS = 3;

function planAnimalRun(options, { personalBest: best, runs }, discovered, random = Math.random) {
  const rares = discovered('turtle') ? options.filter(r => r.milestone.rarity === 'rare') : [];
  const reached = rares.filter(r => r.milestone.taps <= best);
  const pool = reached.filter(r => !discovered(r.id));
  // A completed tier opens just the next rare, never a shortcut on a new profile.
  if (reached.length && !pool.length) {
    const next = rares.find(r => r.milestone.taps > best);
    if (next && !discovered(next.id)) pool.push(next);
  }
  const rare = runs >= RARE_MIN_COMPLETED_RUNS && pool.length && random() < RARE_RUN_CHANCE
    ? pool[Math.floor(random() * pool.length)] : undefined;
  const encounters = options.filter(r => r === rare ||
    (r.milestone.rarity === 'common' && r.milestone.taps > 0));
  return { encounters, rare: rare?.milestone };
}

function resultMilestone(score, rare) {
  const common = SPEED_MILESTONES.filter(m => m.rarity === 'common');
  const reached = common.findLast(m => m.taps <= score);
  return {
    reached: rare && rare.taps <= score && rare.taps >= reached.taps ? rare : reached,
    next: common.find(m => m.taps > score)
  };
}
