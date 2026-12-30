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

function placeholder(id, name, description, file, sizeScale, ballSizeScale, price = 0) {
  return { id, name, description, price, sprite: 'assets/characters/' + id + '/' + file,
    sizeScale, ballSizeScale, animations: { roll: BALL_ROLL } };
}

// Both scales multiply the base runner height. Only BALL_ROLL uses ballSizeScale.
// Other sheets keep the idle sheet's pixel scale. Omit animations for code motion.
const CHARACTER_CONFIG = [
  {
    id: 'snail', name: 'Snail', description: 'A garden snail raced at 2.3 mm/s.',
    price: 0, sizeScale: .7, ballSizeScale: .6,
    animations: {
      idle: characterSheet('snail/Snail-Idle-55x43-15.png', 4),
      run: characterSheet('snail/Snail-Run-60x43-9.png', 3),
      jump: characterSheet('snail/Snail-Jump-58x58-10.png', 3, { fps: 24 }),
      roll: BALL_ROLL
    }
  },
  {
    id: 'gorilla', name: 'Gorilla', description: 'Gorillas can sprint at about 40 km/h.',
    price: 100, sizeScale: 1.4, ballSizeScale: .8,
    animations: {
      idle: characterSheet('gorilla/Gorilla-Idle-106x110-6.png', 2),
      run: characterSheet('gorilla/Gorilla-Running-149x110-10.png', 3),
      jump: characterSheet('gorilla/Gorilla-Jumping-150x92-7.png', 3),
      roll: BALL_ROLL
    }
  },
  placeholder('cow', 'Cow', 'Cows can run up to 40 km/h.', 'cow-placeholder.png', 1.2, 0.7),
  placeholder('duck', 'Duck', 'Mallards fly at about 80 km/h.', 'duck-placeholder.png', 1, 0.6),
  placeholder('kangaroo', 'Kangaroo', 'Red kangaroos can hop at 64 km/h.', 'kangaroo.png', 1.5, 0.8),
  placeholder('ostrich', 'Ostrich', 'Ostriches can sprint at 70 km/h.', 'ostrich.png', 1.6, 0.85),
  placeholder('penguin', 'Penguin', 'Gentoo penguins can swim at 36 km/h.', 'penguin.png', 1.2, 0.65),
  placeholder('pig', 'Pig', 'Pigs can run up to 18 km/h.', 'pig-placeholder.png', .86, 0.6),
  placeholder('rabbit', 'Rabbit', 'Cottontails can run at 29 km/h.', 'rabbit.png', 1, 0.6),
  placeholder('shark', 'Shark', 'Shortfin makos can swim at 70 km/h.', 'shark.png', 1.2, 0.6),
  placeholder('turtle', 'Turtle', 'A leatherback turtle has been clocked at 35 km/h.', 'turtle-placeholder.png', .8, 0.5)
];
