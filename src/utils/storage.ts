import type { Dictionary, Word, Settings, DailyLog } from '@/types';

const KEYS = {
  dictionaries: 'word_dictionaries',
  words: 'word_words',
  settings: 'word_settings',
  dailyLogs: 'word_daily_logs',
} as const;

function getItem<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function setItem(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // localStorage full or unavailable
  }
}

// Dictionaries
export function getDictionaries(): Dictionary[] {
  return getItem<Dictionary[]>(KEYS.dictionaries, []);
}

export function saveDictionaries(dicts: Dictionary[]): void {
  setItem(KEYS.dictionaries, dicts);
}

// Words
export function getWords(): Word[] {
  return getItem<Word[]>(KEYS.words, []);
}

export function saveWords(words: Word[]): void {
  setItem(KEYS.words, words);
}

// Settings
const SETTINGS_DEFAULTS: Settings = {
  userName: '',
  dailyQuota: 20,
  autoSpeak: true,
  reminderTime: null,
  pronunciationAccent: 'US',
  activeDictionaryId: null,
};

export function getSettings(): Settings {
  const stored = getItem<Partial<Settings>>(KEYS.settings, {});
  return { ...SETTINGS_DEFAULTS, ...stored };
}

export function saveSettings(settings: Settings): void {
  setItem(KEYS.settings, settings);
}

// DailyLogs
export function getDailyLogs(): DailyLog[] {
  return getItem<DailyLog[]>(KEYS.dailyLogs, []);
}

export function saveDailyLogs(logs: DailyLog[]): void {
  setItem(KEYS.dailyLogs, logs);
}

// Data export / import
export function exportAllData(): string {
  const data = {
    dictionaries: getDictionaries(),
    words: getWords(),
    settings: getSettings(),
    dailyLogs: getDailyLogs(),
  };
  return JSON.stringify(data, null, 2);
}

export function importAllData(json: string): boolean {
  try {
    const data = JSON.parse(json);
    if (data.dictionaries) saveDictionaries(data.dictionaries);
    if (data.words) saveWords(data.words);
    if (data.settings) saveSettings(data.settings);
    if (data.dailyLogs) saveDailyLogs(data.dailyLogs);
    return true;
  } catch {
    return false;
  }
}

export function clearAllData(): void {
  Object.values(KEYS).forEach((key) => localStorage.removeItem(key));
}
