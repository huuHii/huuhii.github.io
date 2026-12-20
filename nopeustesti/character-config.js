// FPS at the starting tempo. acceleration = 1 tracks tempo proportionally,
// 0 keeps a constant rate. Override any rate on an individual sheet.
const CHARACTER_RATES = {
  idle: { fps: 6, acceleration: 0 },
  run: { fps: 12, acceleration: 1, minFps: 7, maxFps: 30 },
  jump: { fps: 18, acceleration: 1, maxFps: 48 },
  roll: { fps: 12, acceleration: 1, maxFps: 36 }
};

function characterSheet(file, columns, rates = {}) {
  const [, width, height, count] = file.match(/-(\d+)x(\d+)-(\d+)\.png$/);
  return { file: 'assets/characters/' + file, columns, width: +width, height: +height, count: +count, ...rates };
}
const BALL_ROLL = characterSheet('ball-roll/Ball Roll-Animation-44x43-3.png', 2);

function placeholder(id, name, file, sizeScale, ballSizeScale, price = 0) {
  return { id, name, description: '', price, sprite: 'assets/characters/' + id + '/' + file,
    sizeScale, ballSizeScale, animations: { roll: BALL_ROLL } };
}

// Both scales multiply the base runner height. Only BALL_ROLL uses ballSizeScale.
// Other sheets keep the idle sheet's pixel scale. Omit animations for code motion.
const CHARACTER_CONFIG = [
  {
    id: 'snail', name: 'Snail', description: 'Snails can sleep for years. This one prefers a victory lap.',
    price: 0, sizeScale: .7, ballSizeScale: .6,
    animations: {
      idle: characterSheet('snail/Snail-Idle-55x43-15.png', 4),
      run: characterSheet('snail/Snail-Run-60x43-9.png', 3),
      jump: characterSheet('snail/Snail-Jump-58x58-10.png', 3, { fps: 24 }),
      roll: BALL_ROLL
    }
  },
  {
    id: 'gorilla', name: 'Gorilla', description: 'Gorillas hum while eating. Expect a very confident soundtrack.',
    price: 100, sizeScale: 1.4, ballSizeScale: .8,
    animations: {
      idle: characterSheet('gorilla/Gorilla-Idle-106x110-6.png', 2),
      run: characterSheet('gorilla/Gorilla-Running-149x110-10.png', 3),
      jump: characterSheet('gorilla/Gorilla-Jumping-150x92-7.png', 3),
      roll: BALL_ROLL
    }
  },
  placeholder('cow', 'Cow', 'cow-placeholder.png', 1.2, 0.7),
  placeholder('duck', 'Duck', 'duck-placeholder.png', 1, 0.6),
  placeholder('kangaroo', 'Kangaroo', 'kangaroo.png', 1.5, 0.8),
  placeholder('ostrich', 'Ostrich', 'ostrich.png', 1.6, 0.85),
  placeholder('penguin', 'Penguin', 'penguin.png', 1.2, 0.65),
  placeholder('pig', 'Pig', 'pig-placeholder.png', .86, 0.6),
  placeholder('rabbit', 'Rabbit', 'rabbit.png', 1, 0.6),
  placeholder('shark', 'Shark', 'shark.png', 1.2, 0.6),
  placeholder('turtle', 'Turtle', 'turtle-placeholder.png', .8, 0.5)
];
