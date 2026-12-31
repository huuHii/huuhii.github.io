/* Named sounds and tone assignments are ready for the later game logic. */
const GAME_AUDIO = {
  clackVolume: 5,
  beepVolume: 5,
  sfxVolume: 3,
  maxVolume: 5,
  sounds: { press: 'button-press.mp3', release: 'button-release.mp3', gameOver: 'gameover.mp3', countdown: 'sfx/countdown-low.wav', countdownGo: 'sfx/countdown-high.wav' },
  effects: {
    transition: 'sfx/menu-transition.wav', hurt: 'sfx/hurt.mp3',
    coin: 'sfx/retrocoin2.wav', whoosh: 'sfx/retrojump4.wav', roll: 'sfx/jump.wav',
    tick: 'sfx/tick.wav?v=2', scoreTick: 'sfx/score-tick.wav?v=3', scoreLand: 'sfx/score-land.mp3?v=1',
    unlockHighscore: 'sfx/unlock-highscore-sound.mp3?v=1', purchase: 'sfx/purchase.wav'
  },
  tones: { red: 'd#3_1.mp3', yellow: 'g#3_1.mp3', blue: 'd#4_1.mp3', green: 'g#4_1.mp3' }
};
(() => {
  const disabledForComparison = new URLSearchParams(location.search).get('audio') === '0';
  const channels = ['clackVolume', 'beepVolume', 'sfxVolume'];
  const defaultVolumes = Object.fromEntries(channels.map(channel => [channel, GAME_AUDIO[channel]]));
  function applyVolume(channel, value) {
    if (channels.includes(channel) && Number.isFinite(value)) {
      GAME_AUDIO[channel] = Math.max(0, Math.min(GAME_AUDIO.maxVolume, value));
    }
  }
  let context;
  let pendingResume;
  let activeTone = null;
  let toneRequest = 0;
  let generation = 0;
  let needsFreshContext = false;
  const sources = new Set();
  const bytes = new Map();
  const buffers = new Map();
  let clackGain;
  function channelGain(channel) {
    // Beeps and clicks now peak at the previous level 3 of 5.
    const peak = channel === 'sfxVolume' ? 1 : 3 / 5;
    return GAME_AUDIO[channel] / GAME_AUDIO.maxVolume * peak;
  }

  function updateClackGain() {
    if (clackGain?.context && clackGain.context === context) {
      clackGain.gain.value = channelGain('clackVolume');
    }
  }
  function loadProfile() {
    let saved;
    try { saved = JSON.parse(GameRecords.preference('audio')); } catch {}
    for (const channel of channels) {
      applyVolume(channel, Number.isFinite(saved?.[channel]) ? saved[channel] : defaultVolumes[channel]);
    }
    updateClackGain();
  }
  loadProfile();
  function prepareClackGain(audioContext) {
    if (clackGain?.context !== audioContext) {
      clackGain = audioContext.createGain();
      clackGain.gain.value = channelGain('clackVolume');
      clackGain.connect(audioContext.destination);
    }
    return clackGain;
  }
  function download(file) {
    if (!bytes.has(file)) {
      bytes.set(file, fetch(`assets/${file.replaceAll('#', '%23')}`).then(r => {
        if (!r.ok) throw new Error(`Sound not found: ${file}`);
        return r.arrayBuffer();
      }).catch(error => {
        bytes.delete(file);
        console.warn(error);
        return null;
      }));
    }
    return bytes.get(file);
  }
  const cueFiles = [...Object.values(GAME_AUDIO.tones), GAME_AUDIO.sounds.gameOver, GAME_AUDIO.sounds.countdown, GAME_AUDIO.sounds.countdownGo];
  function soundEnabled() {
    return !disabledForComparison && (GAME_AUDIO.clackVolume || GAME_AUDIO.beepVolume || GAME_AUDIO.sfxVolume);
  }
  async function prepareSounds() {
    if (!soundEnabled()) return;
    const files = [...Object.values(GAME_AUDIO.sounds), ...Object.values(GAME_AUDIO.tones),
      ...Object.values(GAME_AUDIO.effects)];
    // Creating the output context can itself take several frames on the first tap.
    // Decode during startup; gesture listeners resume a suspended context.
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (Audio && !document.hidden) {
      try { context = new Audio(); } catch { /* Retry inside a gesture if required. */ }
    }
    const decoder = context;
    return Promise.all(files.map(file => decoder ? decode(file, decoder) : download(file)));
  }
  function decode(file, audioContext) {
    if (!buffers.has(file)) {
      buffers.set(file, download(file).then(async data => {
        if (!data) throw new Error(`Sound unavailable: ${file}`);
        return audioContext.decodeAudioData(data.slice(0));
      }).catch(error => {
        buffers.delete(file);
        console.warn(error);
        return null;
      }));
    }
    return buffers.get(file);
  }
  const ready = prepareSounds();
  function unlock(retryOnGesture = false) {
    if (document.hidden || !soundEnabled() || context?.state === 'running') return;
    if (context?.state === 'closed') {
      context = null;
      pendingResume = null;
    }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    context ??= new Audio();
    // Safari also uses "interrupted" after a lock, call, or app switch.
    if (context.state === 'running') return;
    if (pendingResume && !retryOnGesture) return pendingResume;
    const attempt = context.resume().catch(console.warn).finally(() => {
      if (pendingResume === attempt) pendingResume = null;
    });
    pendingResume = attempt;
    return attempt;
  }
  function stopAll() {
    generation++;
    toneRequest++;
    for (const source of sources) {
      try { source.stop(); } catch { /* Already ended. */ }
    }
    sources.clear();
    activeTone = null;
  }
  function restoreOnGesture() {
    if (document.hidden) return;
    if (needsFreshContext) {
      // Some iOS versions report "running" even when the old context is silent.
      // Replace it once per background session, inside the next real gesture.
      stopAll();
      const previous = context;
      context = null;
      pendingResume = null;
      needsFreshContext = false;
      if (previous && previous.state !== 'closed') previous.close().catch(console.warn);
    }
    // An earlier touch-down may still be waiting for activation at touch-up.
    unlock(true);
  }
  function background() {
    stopAll();
    needsFreshContext = Boolean(context);
  }
  document.addEventListener('pointerdown', restoreOnGesture, { capture: true });
  document.addEventListener('pointerup', restoreOnGesture, { capture: true });
  document.addEventListener('keydown', restoreOnGesture, { capture: true });
  document.addEventListener('click', restoreOnGesture, { capture: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) background();
    else if (context) unlock();
  });
  addEventListener('pagehide', background);
  addEventListener('pageshow', () => { if (context) unlock(); });
  const countdownGain = 2.4;
  async function play(file, channel, gainScale = 1, withCountdown = false, signal) {
    // Don't queue sounds to unexpectedly play when the app is reopened.
    if (disabledForComparison || document.hidden || needsFreshContext) return;
    const isTone = channel === 'beepVolume';
    const request = isTone ? ++toneRequest : null;
    if (isTone && activeTone) {
      activeTone.stop();
      activeTone = null;
    }
    try {
      const trim = file === GAME_AUDIO.effects.roll ? 0.6 : file === GAME_AUDIO.effects.tick ? 0.7 : 1;
      const volume = channelGain(channel) * trim * gainScale;
      if (!volume) return;
      const resume = context?.state === 'running' ? null : unlock();
      const audioContext = context;
      const playbackGeneration = generation;
      if (!audioContext) return;
      const requestedAt = resume ? performance.now() : 0;
      let buffer = await decode(file, audioContext);
      if (buffer && withCountdown) {
        const countdown = await decode(GAME_AUDIO.sounds.countdownGo, audioContext);
        if (countdown) {
          const mixed = audioContext.createBuffer(buffer.numberOfChannels,
            Math.max(buffer.length, countdown.length), buffer.sampleRate);
          for (let channel = 0; channel < mixed.numberOfChannels; channel++) {
            const samples = mixed.getChannelData(channel);
            samples.set(buffer.getChannelData(channel));
            const overlay = countdown.getChannelData(0);
            for (let i = 0; i < overlay.length; i++) samples[i] += overlay[i] * countdownGain;
          }
          buffer = mixed;
        }
      }
      if (resume && buffer) {
        await resume;
        // A gesture that unlocked audio late mustn't replay a backlog of old taps.
        if (!signal && performance.now() - requestedAt >= buffer.duration * 1000) return;
      }
      if (signal?.aborted) return;
      if (!buffer || document.hidden || playbackGeneration !== generation || audioContext !== context || audioContext.state !== 'running' || (isTone && request !== toneRequest)) return;
      const source = audioContext.createBufferSource();
      const sharedGain = channel === 'clackVolume';
      const gain = sharedGain ? prepareClackGain(audioContext) : audioContext.createGain();
      source.buffer = buffer;
      if (!sharedGain) {
        gain.gain.value = isTone ? volume * .19 : volume;
        gain.connect(audioContext.destination);
      }
      source.connect(gain);
      source.onended = () => {
        sources.delete(source);
        if (activeTone === source) activeTone = null;
        source.disconnect();
        if (!sharedGain) gain.disconnect();
      };
      if (isTone) activeTone = source;
      sources.add(source);
      source.start();
    } catch (error) { console.warn('Audio could not play:', error); }
  }
  window.GameAudio = {
    unlock,
    ready,
    async prepareRun() {
      if (disabledForComparison) return true;
      let timer;
      try {
        const resume = unlock();
        const audioContext = context;
        if (audioContext && GAME_AUDIO.clackVolume) {
          prepareClackGain(audioContext);
          decode(GAME_AUDIO.sounds.press, audioContext);
          decode(GAME_AUDIO.sounds.release, audioContext);
        }
        if (audioContext && GAME_AUDIO.sfxVolume) {
          for (const file of Object.values(GAME_AUDIO.effects)) decode(file, audioContext);
        }
        if (!GAME_AUDIO.beepVolume) return true;
        if (!audioContext) return false;
        const timeout = new Promise(resolve => { timer = setTimeout(() => resolve(false), 6000); });
        const prepare = Promise.all([resume, ...cueFiles.map(file => decode(file, audioContext))])
          .then(([, ...decoded]) => context === audioContext && audioContext.state === 'running' && decoded.every(Boolean));
        return await Promise.race([prepare, timeout]);
      } catch (error) {
        console.warn('Cue audio could not be prepared:', error);
        return false;
      } finally {
        clearTimeout(timer);
      }
    },
    press: () => play(GAME_AUDIO.sounds.press, 'clackVolume'),
    release: () => play(GAME_AUDIO.sounds.release, 'clackVolume'),
    menuEffect: name => play(GAME_AUDIO.effects[name], 'sfxVolume', 10 ** ((name === 'transition' ? 6 : 1.5) / 20)),
    effect(name, signal) {
      const gain = name === 'coin' ? 0.7 : name === 'hurt' ? 0.44 : name === 'whoosh' ? 1.15 : name === 'scoreLand' ? 0.562 : 1;
      return play(GAME_AUDIO.effects[name], 'sfxVolume', gain, false, signal);
    },
    tone: (color, withCountdown = false) => play(GAME_AUDIO.tones[color], 'beepVolume', 1, withCountdown),
    countdown: () => play(GAME_AUDIO.sounds.countdown, 'beepVolume', countdownGain),
    gameOver: () => play(GAME_AUDIO.sounds.gameOver, 'beepVolume'),
    stopTone() {
      toneRequest++;
      if (activeTone) { activeTone.stop(); activeTone = null; }
    },
    getVolume: channel => GAME_AUDIO[channel],
    loadProfile,
    setVolume(channel, value) {
      applyVolume(channel, value);
      if (channel === 'clackVolume') updateClackGain();
      GameRecords.setPreference('audio', JSON.stringify(Object.fromEntries(channels.map(key => [key, GAME_AUDIO[key]]))));
    }
  };
})();
