/* Font sizes and gaps are relative to the LED glass height. */
// Speedtest results UI settings
const RESULTS_SCREEN = {
  failureDelaySeconds: 0.35,
  // Use 'upper' for all caps or 'sentence' to capitalize only the first letter.
  title: { text: 'SPEEDTEST RESULTS', casing: 'upper', entrySeconds: 0.45, fontSize: '8.25cqh', gapAboveScore: '2cqh' },
  score: { fontSize: '25cqh', verticalOffset: '5cqh' },
  milestone: { casing: 'upper', revealSeconds: 0.2, fontSize: '6.75cqh', gapBelowScore: '2cqh' },
  details: { itemGap: '25cqh', continueGap: '5cqh', widthsPerSecond: 0.32 },
  continue: { entryDelaySeconds: 0.15, entrySeconds: 0.3 },
  countUp: {
    pointsPerSecond: 60,
    maxTicksPerSecond: 24,
    minSeconds: 1,
    maxSeconds: 5,
    easeOutPower: 3 // 1 is linear. Higher values slow down more near the final score.
  }
};

// Pi Code results UI settings
const PI_RESULTS_SCREEN = {
  failureDelaySeconds: 0.35,
  title: { text: 'PI CODE RESULTS', casing: 'upper', fontSize: '8.25cqh', gapAboveScore: '2cqh' },
  score: { fontSize: '25cqh', verticalOffset: '5cqh' },
  decimal: { label: 'Decimal', revealSeconds: 0.2, fontSize: '6.75cqh', gapBelowScore: '2cqh' },
  details: { timeLabel: 'Time', continueGap: '5cqh' },
  continue: { entryDelaySeconds: 0.15, entrySeconds: 0.3 }
};

// Shared results screen
const ResultsScreen = (() => {
  const section = document.querySelector('.run-results');
  const titleText = section.querySelector('#run-results-title');
  const scoreText = section.querySelector('.run-results-score');
  const milestoneText = section.querySelector('.run-results-animal');
  const track = section.querySelector('.run-results-track');
  const ticker = section.querySelector('.run-results-ticker');
  const continueButton = section.querySelector('.run-results-continue');
  const number = new Intl.NumberFormat();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let isPi = false;
  let frame = null;
  let resultId = 0;
  let titleEntry;
  let onContinue;
  function applyLayout({ title, score, details, continue: continueControl }, subtitle) {
    for (const [property, value] of Object.entries({
      'title-size': title.fontSize,
      'title-gap': title.gapAboveScore,
      'score-size': score.fontSize,
      'score-offset': score.verticalOffset,
      'milestone-size': subtitle.fontSize,
      'milestone-gap': subtitle.gapBelowScore,
      'milestone-reveal': `${subtitle.revealSeconds}s`,
      'footer-gap': details.continueGap,
      'continue-delay': `${continueControl.entryDelaySeconds}s`,
      'continue-entry': `${continueControl.entrySeconds}s`
    })) section.style.setProperty(`--results-${property}`, value);
  }

  function setScrollTiming() {
    if (isPi) return;
    const { details } = RESULTS_SCREEN;
    const width = ticker.getBoundingClientRect().width;
    if (!width || !track.firstElementChild || details.widthsPerSecond <= 0) return;
    const period = Math.max(width, track.getBoundingClientRect().width) / (width * details.widthsPerSecond);
    section.style.setProperty('--results-scroll-start', `${width}px`);
    section.style.setProperty('--results-scroll-period', `${period}s`);
  }
  const resize = new ResizeObserver(setScrollTiming);
  resize.observe(ticker);
  resize.observe(track);

  function applyCase(text, casing) {
    if (casing === 'upper') return text.toUpperCase();
    if (casing === 'sentence') return text.slice(0, 1).toUpperCase() + text.slice(1).toLowerCase();
    return text;
  }

  function cancelAnimations() {
    resultId++;
    ResultConfetti.stop();
    titleEntry?.cancel();
    titleEntry = undefined;
    cancelAnimationFrame(frame);
    frame = null;
  }

  async function landScore(newHighscore, sprint = false) {
    Platformer.showResultPass();
    milestoneText.hidden = false;
    if (!sprint) GameAudio.effect('scoreTick');
    const id = resultId;
    // Audio resolves after playback starts (or immediately when muted).
    await GameAudio.effect('scoreLand');
    if (!newHighscore || id !== resultId) return;
    if (!sprint) GameAudio.effect('unlockHighscore');
    ResultConfetti.show();
  }

  function countUp(finalScore, newHighscore) {
    const { pointsPerSecond, minSeconds, maxSeconds, easeOutPower } = RESULTS_SCREEN.countUp;
    const duration = Math.min(maxSeconds, Math.max(minSeconds, finalScore / pointsPerSecond)) * 1000;
    scoreText.setAttribute('aria-label', `Score ${number.format(finalScore)}`);
    const instant = motion.matches || duration <= 0 || finalScore === 0;
    scoreText.textContent = number.format(instant ? finalScore : 0);
    scoreText.hidden = false;
    if (instant) {
      landScore(newHighscore);
      return;
    }
    const startedAt = performance.now();
    const tickInterval = 1000 / RESULTS_SCREEN.countUp.maxTicksPerSecond;
    let lastTick = -Infinity;
    let displayed = 0;
    function tick(now) {
      const progress = motion.matches ? 1 : Math.max(0, Math.min(1, (now - startedAt) / duration));
      const eased = 1 - (1 - progress) ** easeOutPower;
      const score = progress === 1 ? finalScore : Math.min(finalScore - 1, Math.floor(finalScore * eased));
      if (score !== displayed) {
        displayed = score;
        scoreText.textContent = number.format(score);
        if (progress < 1 && now - lastTick >= tickInterval) {
          GameAudio.effect('scoreTick');
          lastTick = now;
        }
      }
      frame = progress < 1 ? requestAnimationFrame(tick) : null;
      if (progress === 1) landScore(newHighscore);
    }
    frame = requestAnimationFrame(tick);
  }

  section.closest('.score-screen').addEventListener('click', () => {
    if (!section.hidden) onContinue?.();
  });

  return {
    show({ mode, pace, score, speed, timeMs, decimal, coinsCollected = 0, rare, newHighscore }, confirm) {
      cancelAnimations();
      onContinue = confirm;
      isPi = decimal !== undefined;
      const sprint = mode === 'REACTION';
      section.toggleAttribute('data-sprint', sprint);
      continueButton.textContent = `CONTINUE ${GameButtons.label(isPi ? '6' : 'green').toUpperCase()}`;
      const settings = isPi ? PI_RESULTS_SCREEN : RESULTS_SCREEN;
      const { title } = settings;
      applyLayout(settings, isPi ? PI_RESULTS_SCREEN.decimal : RESULTS_SCREEN.milestone);
      section.toggleAttribute('data-pi', isPi);
      scoreText.hidden = true;
      milestoneText.hidden = true;
      titleText.textContent = applyCase(title.text, title.casing);
      let detailItems;
      if (sprint) {
        titleText.textContent = 'SPRINT ' + score;
        milestoneText.textContent = score + '/' + score;
        detailItems = [];
      } else if (isPi) {
        milestoneText.textContent = `${settings.decimal.label}: ${decimal}`;
        detailItems = [`${settings.details.timeLabel}: ${formatRunTime(timeMs)}`];
      } else {
        detailItems = [
          mode === 'ENDURANCE' ? `${speed} BPM pace` : `${speed} taps/min reached`
        ];
        const missedRare = rare && score < rare.taps;
        if (missedRare) addDistance(rare);
        if (mode === 'SPRINT') {
          const { reached, next } = resultMilestone(score, rare);
          milestoneText.textContent = applyCase(reached.animal, settings.milestone.casing);
          if (!missedRare) {
            if (next) addDistance(next);
            else detailItems.push('Top speed reached');
          }
        } else {
          milestoneText.textContent = pace;
          if (mode === 'MARATHON') {
            const goals = MARATHON_RULES.distanceGoals;
            const reached = goals.findLast(goal => goal.score <= score);
            const next = goals.find(goal => goal.score > score);
            if (reached) detailItems.push(`${reached.title} reached`);
            if (next) detailItems.push(`${(next.score - score).toLocaleString()} m to ${next.title}`);
          }
        }
        function addDistance(target) {
          const animal = document.createElement('span');
          animal.style.color = 'color-mix(in srgb, var(--led-color) 80%, white)';
          animal.textContent = target.animal;
          const remaining = target.taps - score;
          const distance = [`${remaining} ${remaining === 1 ? 'tap' : 'taps'} to `, animal];
          if (missedRare) detailItems.unshift(distance);
          else detailItems.push(distance);
        }
        section.style.setProperty('--results-details-gap', settings.details.itemGap);
      }
      const copy = document.createElement('div');
      copy.className = 'run-results-copy';
      for (const detail of detailItems) {
        const item = document.createElement('span');
        item.append(...[detail].flat());
        copy.append(item);
      }
      if (!isPi && !sprint) {
        const coins = document.createElement('span');
        coins.className = 'game-metric';
        const icon = document.createElement('span');
        icon.className = 'led-icon hud-coin';
        icon.setAttribute('aria-hidden', 'true');
        coins.append(icon, `${formatCoins(coinsCollected)} coins collected`);
        copy.append(coins);
      }
      const duplicate = copy.cloneNode(true);
      duplicate.setAttribute('aria-hidden', 'true');
      track.replaceChildren(copy, duplicate);
      section.hidden = false;
      setScrollTiming();
      if (sprint) {
        scoreText.textContent = formatSprintTime(timeMs);
        scoreText.setAttribute('aria-label', 'Time ' + scoreText.textContent);
        scoreText.hidden = false;
        landScore(newHighscore, true);
      } else if (isPi) {
        scoreText.textContent = number.format(score);
        scoreText.setAttribute('aria-label', 'Score ' + score);
        scoreText.hidden = false;
        landScore(newHighscore);
      } else if (motion.matches || title.entrySeconds <= 0) {
        countUp(score, newHighscore);
      } else {
        const entry = titleText.animate(
          [{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }],
          { duration: title.entrySeconds * 1000, easing: 'ease-out' }
        );
        titleEntry = entry;
        entry.onfinish = () => {
          if (titleEntry !== entry) return;
          titleEntry = undefined;
          countUp(score, newHighscore);
        };
      }
    },
    hide() {
      Platformer.stopResultPass();
      cancelAnimations();
      onContinue = undefined;
      section.hidden = true;
    }
  };
})();
