// FPS at the starting tempo. acceleration = 1 tracks tempo proportionally,
// 0 keeps a constant rate. Override any rate on an individual sheet.
const CHARACTER_RATES = {
  idle: { fps: 6, acceleration: 0 },
  run: { fps: 12, acceleration: 1, minFps: 7, maxFps: 80 },
  jump: { fps: 18, acceleration: 1, maxFps: 48 },
  roll: { fps: 12, acceleration: 1, maxFps: 36 }
};

function characterSheet(file, columns, rates = {}) {
  const [, width, height, count] = file.match(/-(\d+)x(\d+)-(\d+)\.png$/);
  return { file: 'assets/characters/' + file, columns, width: +width, height: +height, count: +count, ...rates };
}
const BALL_ROLL = characterSheet('ball-roll/Ball Roll-Animation-44x43-3.png', 2);

// Set fps on each idle, run and jump sheet below. The second argument is the grid column count.
// Both scales multiply the base runner height. Only BALL_ROLL uses ballSizeScale.
// Other sheets keep the idle sheet's pixel scale. Omit animations for code motion.
const CHARACTER_CONFIG = [
  {
    id: 'snail', name: 'Snail', description: 'A garden snail raced at 2.3 mm/s.',
    price: 0, sizeScale: .7, ballSizeScale: .6,
    animations: {
      idle: characterSheet('snail/Snail-Idle-55x43-15.png', 4, { fps: 6 }),
      run: characterSheet('snail/Snail-Run-60x43-9.png', 3, { fps: 12 }),
      jump: characterSheet('snail/Snail-Jump-58x58-10.png', 3, { fps: 24 }),
      roll: BALL_ROLL
    }
  },
  {
    id: 'pig', name: 'Pig', description: 'Pigs can run up to 18 km/h.',
    price: 175, sizeScale: .86, ballSizeScale: 0.73,
    animations: {
      idle: characterSheet('pig/Pig-Idle-132x75-12.png', 3, { fps: 6 }),
      run: characterSheet('pig/Pig-Run-132x76-20.png', 4, { fps: 45 }),
      jump: characterSheet('pig/Pig-Jump-138x75-13.png', 4, { fps: 26 }),
      roll: BALL_ROLL
    }
  },
  {
    id: 'rabbit', name: 'Rabbit', description: 'Cottontails can run at 29 km/h.',
    price: 100, sizeScale: 1.03, ballSizeScale: 0.62,
    animations: {
      idle: characterSheet('rabbit/Rabbit-Idle-90x104-12.png', 3, { fps: 6 }),
      run: characterSheet('rabbit/Rabbit-Run-138x107-24.png', 5, { fps: 38 }),
      jump: characterSheet('rabbit/Rabbit-Jump-138x85-12.png', 3, { fps: 24 }),
      roll: BALL_ROLL
    }
  },
  {
    id: 'turtle', name: 'Turtle', description: 'A leatherback turtle has been clocked at 35 km/h.',
    price: 50, sizeScale: .75, ballSizeScale: .67,
    animations: {
      idle: characterSheet('turtle/Turtle-Idle-118x60-12.png', 3, { fps: 8 }),
      run: characterSheet('turtle/Turtle-Run-118x62-20.png', 4, { fps: 30 }),
      jump: characterSheet('turtle/Turtle-Jump-116x65-21.png', 4, { fps: 42 }),
      roll: BALL_ROLL
    }
  },
  {
    id: 'penguin', name: 'Penguin', description: 'Gentoo penguins can swim at 36 km/h.',
    price: 250, sizeScale: 1.2, ballSizeScale: 0.65,
    animations: {
      idle: characterSheet('penguin/Penguin-Idle-58x94-12.png', 3, { fps: 6 }),
      run: characterSheet('penguin/Penguin-Run-65x93-12.png', 3, { fps: 28 }),
      jump: characterSheet('penguin/Penguin-Jump-105x60-12.png', 3, { fps: 24 }),
      roll: BALL_ROLL
    }
  },
  {
    id: 'cow', name: 'Cow', description: 'Cows can run up to 40 km/h.',
    price: 225, sizeScale: 1.2, ballSizeScale: 0.7,
    animations: {
      idle: characterSheet('cow/Cow-Idle-166x105-12.png', 3, { fps: 6 }),
      run: characterSheet('cow/Cow-Run-200x105-24.png', 5, { fps: 40 }),
      jump: characterSheet('cow/Cow-Jump-210x105-12.png', 3, { fps: 24 }),
      roll: BALL_ROLL
    }
  },
  {
    id: 'gorilla', name: 'Gorilla', description: 'Gorillas can sprint at about 40 km/h.',
    price: 150, sizeScale: 1.4, ballSizeScale: .8,
    animations: {
      idle: characterSheet('gorilla/Gorilla-Idle-106x110-6.png', 2, { fps: 6 }),
      run: characterSheet('gorilla/Gorilla-Running-149x110-10.png', 3, { fps: 14 }),
      jump: characterSheet('gorilla/Gorilla-Jumping-150x92-7.png', 3, { fps: 18 }),
      roll: BALL_ROLL
    }
  },
  {
    id: 'kangaroo', name: 'Kangaroo', description: 'Kangaroos can hop at 64 km/h.',
    price: 175, sizeScale: 1.5, ballSizeScale: 0.7,
    animations: {
      idle: characterSheet('kangaroo/Kangaroo-Idle-139x139-12.png', 3, { fps: 6 }),
      run: characterSheet('kangaroo/Kangaroo-Run-180x131-26.png', 5, { fps: 40 }),
      jump: characterSheet('kangaroo/Kangaroo-Jump-173x128-12.png', 3, { fps: 24 }),
      roll: BALL_ROLL
    }
  },
  {
    id: 'ostrich', name: 'Ostrich', description: 'Ostriches can sprint at 70 km/h.',
    price: 300, sizeScale: 1.5, ballSizeScale: 0.65,
    animations: {
      idle: characterSheet('ostrich/Ostrich-Idle-126x156-12.png', 3, { fps: 6 }),
      run: characterSheet('ostrich/Ostrich-Run-130x157-24.png', 5, { fps: 34 }),
      jump: characterSheet('ostrich/Ostrich-Jump-118x154-12.png', 3, { fps: 24 }),
      roll: BALL_ROLL
    }
  },
  {
    id: 'shark', name: 'Shark', description: 'Sharks can swim at 70 km/h.',
    price: 350, sizeScale: 1.15, ballSizeScale: 0.73,
    animations: {
      idle: characterSheet('shark/Shark-Idle-211x91-16.png', 4, { fps: 6 }),
      run: characterSheet('shark/Shark-Run-211x91-16.png', 4, { fps: 20 }),
      jump: characterSheet('shark/Shark-Jump-214x118-12.png', 3, { fps: 24 }),
      roll: BALL_ROLL
    }
  },
  {
    id: 'duck', name: 'Duck', description: 'Ducks fly at about 80 km/h.',
    price: 175, sizeScale: 1, ballSizeScale: 0.65,
    animations: {
      idle: characterSheet('duck/Duck-Idle-106x109-12.png', 3, { fps: 6 }),
      run: characterSheet('duck/Duck-Run-112x111-12.png', 3, { fps: 32 }),
      jump: characterSheet('duck/Duck-Jump-99x117-12.png', 3, { fps: 24 }),
      roll: BALL_ROLL
    }
  }
];
