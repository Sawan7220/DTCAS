/**
 * storage.js
 * LocalStorage persistence for user preferences, simulation history,
 * favorite techniques, and quiz assessment records.
 */

const KEYS = {
  PREFS: 'dtcas_preferences_v1',
  HISTORY: 'dtcas_sim_history_v1',
  FAVORITES: 'dtcas_favorites_v1',
  QUIZ: 'dtcas_quiz_scores_v1'
};

const DEFAULT_PREFS = {
  theme: 'dark',
  defaultBits: 20000,
  outageThresholdDb: 5,
  deterministicSeed: true,
  seedValue: 1337
};

function safeRead(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function getPreferences() {
  return { ...DEFAULT_PREFS, ...safeRead(KEYS.PREFS, {}) };
}

export function savePreferences(prefs) {
  const merged = { ...getPreferences(), ...prefs };
  safeWrite(KEYS.PREFS, merged);
  return merged;
}

export function getSimulationHistory() {
  return safeRead(KEYS.HISTORY, []);
}

export function addSimulationRun(runRecord) {
  const history = getSimulationHistory();
  history.unshift(runRecord);
  const trimmed = history.slice(0, 40);
  safeWrite(KEYS.HISTORY, trimmed);
  return trimmed;
}

export function clearSimulationHistory() {
  safeWrite(KEYS.HISTORY, []);
  return [];
}

export function getFavorites() {
  return safeRead(KEYS.FAVORITES, ['Space', 'MIMO']);
}

export function toggleFavorite(technique) {
  const favs = new Set(getFavorites());
  if (favs.has(technique)) {
    favs.delete(technique);
  } else {
    favs.add(technique);
  }
  const arr = Array.from(favs);
  safeWrite(KEYS.FAVORITES, arr);
  return arr;
}

export function getQuizHistory() {
  return safeRead(KEYS.QUIZ, []);
}

export function saveQuizAttempt(attempt) {
  const records = getQuizHistory();
  records.unshift(attempt);
  const trimmed = records.slice(0, 25);
  safeWrite(KEYS.QUIZ, trimmed);
  return trimmed;
}
