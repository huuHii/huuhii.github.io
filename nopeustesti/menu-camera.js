const MenuCamera = (() => {
  const world = document.querySelector('.camera-menu-world');
  const positions = MENU_TRANSITIONS.positions;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const ease = t => (1 - Math.cos(Math.PI * t)) / 2;
  const samples = Array.from({ length: 49 }, (_, index) => index / 48);
  const transform = ({ x, y }) => `translate(${-x * 100}%, ${-y * 100}%)`;
  let position = positions.home;
  let transition;

  function place(element, view) {
    const { x, y } = positions[view];
    element.style.left = `${x * 100}%`;
    element.style.top = `${y * 100}%`;
  }

  function finish() {
    const { to, animation, arrived } = transition;
    position = to;
    world.style.transform = transform(to);
    world.removeAttribute('data-moving');
    transition = undefined;
    if (animation) {
      animation.onfinish = null;
      animation.cancel();
    }
    Platformer.finishMenuMove();
    arrived();
    Platformer.drawMenuArrival();
  }

  function move(view, arrived) {
    if (transition) return;
    const from = position;
    const to = positions[view];
    const duration = from.y === to.y ? MENU_TRANSITIONS.horizontalMs : MENU_TRANSITIONS.verticalMs;
    transition = { to, arrived };
    if (motion.matches || duration <= 0) {
      finish();
      return;
    }

    const cameraFrames = samples.map(offset => ({
      offset,
      x: from.x + (to.x - from.x) * ease(offset),
      y: from.y + (to.y - from.y) * ease(offset)
    }));
    world.setAttribute('data-moving', '');
    const animation = world.animate(cameraFrames.map(frame => ({ offset: frame.offset, transform: transform(frame) })),
      { duration, fill: 'both' });
    transition.animation = animation;
    const startScene = Platformer.prepareMenuMove({ from, to, duration, cameraFrames });
    const startTime = performance.now();
    animation.startTime = startTime;
    startScene(startTime);
    animation.onfinish = finish;
  }

  motion.addEventListener('change', () => {
    if (motion.matches && transition) finish();
  });
  return { place, move, get moving() { return Boolean(transition); }, get position() { return position; },
    get reducedMotion() { return motion.matches; } };
})();
