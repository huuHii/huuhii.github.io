// Each threshold is a standard run score (number of successful taps).
// List order also sets carousel order, including animals sharing a threshold.
const SPEED_MILESTONES = [
  { taps: 0, animal: 'Snail', rarity: 'common' },
  { taps: 50, animal: 'Turtle', rarity: 'common' },
  { taps: 75, animal: 'Pig', rarity: 'rare' },
  { taps: 75, animal: 'Duck', rarity: 'rare' },
  { taps: 100, animal: 'Rabbit', rarity: 'common' },
  { taps: 100, animal: 'Cow', rarity: 'rare' },
  { taps: 125, animal: 'Penguin', rarity: 'rare' },
  { taps: 150, animal: 'Gorilla', rarity: 'common' },
  { taps: 150, animal: 'Kangaroo', rarity: 'common' },
  { taps: 200, animal: 'Shark', rarity: 'rare' },
  { taps: 300, animal: 'Ostrich', rarity: 'common' }

];

const RARE_RUN_CHANCE = .10;

function planAnimalRun(options, discovered, random = Math.random) {
  const common = options.filter(r => r.milestone.rarity === 'common');
  const rares = options.filter(r => r.milestone.rarity === 'rare');
  const rare = random() < RARE_RUN_CHANCE ? rares[Math.floor(random() * rares.length)] : undefined;
  const at = rare?.milestone.taps;
  const before = common.findLast(r => r.milestone.taps < at)?.milestone.taps;
  const after = common.find(r => r.milestone.taps > at)?.milestone.taps;
  const encounters = options.filter(r => {
    const { taps, rarity } = r.milestone;
    if (rarity === 'rare') return r === rare;
    if (!taps || taps === before) return false;
    return (taps !== after && taps !== at) || !discovered(r.id);
  });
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
