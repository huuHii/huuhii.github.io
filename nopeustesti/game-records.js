const GameRecords = (() => {
  const key = 'nopeustesti.records.v1';
  const profileDataVersion = 3;
  const profileNameLimit = 20;
  const count = value => Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
  function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function parse(value) {
    try { return JSON.parse(value); } catch { return null; }
  }
  function statistics(saved) {
    return Object.fromEntries(['runs', 'score', 'totalTaps', 'totalTimeMs', 'totalDeaths']
      .map(metric => [metric, count(saved?.[metric])]));
  }
  function newProfile(name) {
    return profileData({ id: crypto.getRandomValues(new Uint32Array(4)).join('-'), name });
  }
  function runnerUnlocks(value) {
    return Array.isArray(value) ? [...new Set(value.filter(id => typeof id === 'string'))] : [];
  }
  function profileData(profile) {
    return {
      ...profile, preferences: profile.preferences ?? {}, totals: statistics(profile.totals),
      coins: count(profile.coins), unlockedRunners: runnerUnlocks(profile.unlockedRunners),
      unlockedThemes: runnerUnlocks(profile.unlockedThemes)
    };
  }
  const cleanName = name => name.trim().slice(0, profileNameLimit);
  const defaultProfileName = HIGHSCORES_MENU.defaultProfileName;
  const saved = parse(read(key));
  const firstProfile = profileData({
    id: 'player-1', name: read('nopeustesti.profileName')?.trim() || defaultProfileName
  });
  let profiles = Array.isArray(saved?.profiles) && saved.profiles.length
    ? saved.profiles.map(profileData)
    : [firstProfile];
  let activeProfileId = profiles.some(profile => profile.id === saved?.activeProfileId)
    ? saved.activeProfileId : profiles[0].id;
  const activeProfile = () => profiles.find(profile => profile.id === activeProfileId);
  if (!saved?.profileDataVersion) {
    const profile = activeProfile();
    profile.totals = statistics(saved?.totals);
    for (const id of ['theme', 'runner', 'audio', 'settings.gameMode', 'settings.piHints', 'settings.lives',
      'settings.bpmIndicator', 'settings.crt', 'settings.curvature', 'settings.glow', 'settings.practiceSpeed']) {
      const value = read('nopeustesti.' + id);
      if (value !== null) profile.preferences[id] = value;
    }
  }
  if ((saved?.profileDataVersion ?? 0) < 2) {
    const profile = activeProfile();
    profile.coins = count(Number(read('nopeustesti.coins')));
    profile.unlockedRunners = runnerUnlocks(parse(read('nopeustesti.unlockedRunners')));
    for (const player of profiles) {
      const selectedRunner = player.preferences.runner;
      if (selectedRunner && !player.unlockedRunners.includes(selectedRunner)) player.unlockedRunners.push(selectedRunner);
    }
  }
  if ((saved?.profileDataVersion ?? 0) < 3) {
    for (const { preferences } of profiles) {
      const oldLives = preferences['settings.lives'];
      if (['1', '2', '3'].includes(oldLives)) preferences['settings.marathonLives'] = oldLives;
      if (preferences['settings.gameMode'] === 'CLASSIC') {
        preferences['settings.gameMode'] = Number(oldLives) > 1 ? 'MARATHON' : 'SPRINT';
      }
    }
  }

  const savedEntries = Array.isArray(saved?.entries) ? saved.entries.filter(entry =>
    Number.isFinite(entry?.score) && entry.score >= 0 &&
    (entry.profile === null || typeof entry.profile === 'string') &&
    (entry.date === null || (typeof entry.date === 'string' && Number.isFinite(Date.parse(entry.date))))
  ).map(entry => {
    const record = {
      ...entry,
      profileId: entry.profileId ?? (!saved?.profiles && entry.profile === firstProfile.name ? firstProfile.id : undefined)
    };
    if (!record.mode || record.mode === 'CLASSIC') {
      // Older multi-life scores used the Sprint tempo, so keep them on a legacy board.
      if (record.lives > 1) return { ...record, mode: 'MARATHON', pace: 'legacy' };
      return { ...record, mode: 'SPRINT', lives: 0 };
    }
    return { ...record, lives: record.lives ?? 1 };
  }) : [];
  const oldHighscore = count(Number(read('nopeustesti.highscore')));
  if (!Array.isArray(saved?.entries) && oldHighscore > 0) {
    savedEntries.push({ score: oldHighscore, profile: null, profileId: firstProfile.id, date: null,
      mode: 'SPRINT', lives: 0 });
  }
  const compareScores = (a, b) => b.score - a.score || (b.date || '').localeCompare(a.date || '');
  const seenScores = new Set();
  const entries = savedEntries.sort(compareScores).filter(entry => {
    const identity = entry.profileId ? ['id', entry.profileId] : ['legacy', entry.profile];
    const scoreKey = JSON.stringify([entry.mode, entry.lives, entry.pace, ...identity]);
    if (seenScores.has(scoreKey)) return false;
    seenScores.add(scoreKey);
    return true;
  });
  function rank(mode, lives, pace) {
    return entries.filter(entry => entry.mode === mode && entry.lives === lives && entry.pace === pace)
      .sort(compareScores);
  }
  function persist(nextProfiles = profiles, nextActiveId = activeProfileId) {
    try {
      localStorage.setItem(key, JSON.stringify({
        entries, profiles: nextProfiles, activeProfileId: nextActiveId, profileDataVersion
      }));
      return true;
    } catch { return false; }
  }
  function updateProfiles(nextProfiles, nextActiveId) {
    if (!persist(nextProfiles, nextActiveId)) return false;
    profiles = nextProfiles;
    activeProfileId = nextActiveId;
    return true;
  }
  function resolveName(entry) {
    return profiles.find(profile => profile.id === entry.profileId)?.name ?? entry.profile;
  }

  function unlock(field, id, amount) {
    const profile = activeProfile();
    if (profile[field].includes(id)) return true;
    const cost = count(amount);
    if (profile.coins < cost) return false;
    const updated = { ...profile, coins: profile.coins - cost, [field]: [...profile[field], id] };
    return updateProfiles(profiles.map(player => player === profile ? updated : player), profile.id);
  }
  return {
    get coins() { return activeProfile().coins; },
    get highscore() {
      return entries.reduce((best, entry) =>
        entry.profileId === activeProfileId ? Math.max(best, entry.score) : best, 0);
    },
    get profileName() { return activeProfile().name; },
    get hasCustomProfile() {
      const profile = activeProfile();
      return profile.customName ?? (profile.name !== defaultProfileName);
    },
    get activeProfileId() { return activeProfileId; },
    get profiles() { return profiles.map(({ id, name }) => ({ id, name })); },
    profileNameLimit,
    preference(id) { return activeProfile().preferences[id] ?? null; },
    setPreference(id, value) {
      activeProfile().preferences[id] = String(value);
      persist();
    },
    selectProfile(id) {
      return profiles.some(profile => profile.id === id) &&
        (id === activeProfileId || updateProfiles(profiles, id));
    },
    createProfile(value) {
      const name = cleanName(value);
      if (!name) return false;
      const profile = newProfile(name);
      profile.customName = true;
      return updateProfiles([...profiles, profile], profile.id);
    },
    renameProfile(value) {
      const name = cleanName(value);
      if (!name) return false;
      return updateProfiles(profiles.map(profile =>
        profile.id === activeProfileId ? { ...profile, name, customName: true } : profile), activeProfileId);
    },
    deleteProfile() {
      const remaining = profiles.filter(profile => profile.id !== activeProfileId);
      if (!remaining.length) remaining.push(newProfile(defaultProfileName));
      const previousEntries = entries.slice();
      entries.forEach((entry, index) => {
        if (entry.profileId === activeProfileId) entries[index] = { ...entry, profile: activeProfile().name };
      });
      if (updateProfiles(remaining, remaining[0].id)) return true;
      entries.splice(0, entries.length, ...previousEntries);
      return false;
    },
    addCoins(amount) {
      const profile = activeProfile();
      profile.coins += count(amount);
      persist();
      return profile.coins;
    },
    ownsRunner(id) { return activeProfile().unlockedRunners.includes(id); },
    unlockRunner(id, amount) { return unlock('unlockedRunners', id, amount); },
    ownsTheme(id) { return activeProfile().unlockedThemes.includes(id); },
    unlockTheme(id, amount) { return unlock('unlockedThemes', id, amount); },
    resetUnlocks() {
      const profile = activeProfile();
      const preferences = { ...profile.preferences };
      delete preferences.runner;
      if (profile.unlockedThemes.includes(preferences.theme)) delete preferences.theme;
      const updated = { ...profile, preferences, unlockedRunners: [], unlockedThemes: [] };
      return updateProfiles(profiles.map(player => player === profile ? updated : player), profile.id);
    },
    leaderboard(mode, lives, pace) {
      return rank(mode, lives, pace).slice(0, HIGHSCORES_MENU.entryLimit)
        .map(entry => ({ ...entry, profile: resolveName(entry) }));
    },
    get statistics() {
      const totals = activeProfile().totals;
      return { ...totals, averageScore: totals.runs ? totals.score / totals.runs : 0 };
    },
    saveLife({ mode, lives, pace, score, taps, timeMs, final }) {
      const profile = activeProfile();
      let newHighscore = false;
      if (final || mode === 'PI CODE') {
        const personalBest = entries.findIndex(entry =>
          entry.profileId === profile.id && entry.mode === mode && entry.lives === lives && entry.pace === pace);
        if (personalBest < 0 || score > entries[personalBest].score) {
          newHighscore = score > 0;
          const entry = { mode, lives, pace, score, profile: profile.name, profileId: profile.id, date: new Date().toISOString() };
          if (personalBest < 0) entries.push(entry);
          else entries[personalBest] = entry;
        }
      }
      const totals = profile.totals;
      totals.totalDeaths++;
      if (final) {
        totals.runs++;
        totals.score += score;
        totals.totalTaps += taps;
        totals.totalTimeMs += count(timeMs);
      }
      persist();
      return newHighscore;
    }
  };
})();
