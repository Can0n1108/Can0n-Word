import { create } from 'zustand';
import type { Dictionary, Word, Settings, DailyLog, ImportWord } from '@/types';
import {
  getDictionaries,
  saveDictionaries,
  getWords,
  saveWords,
  getSettings,
  saveSettings,
  getDailyLogs,
  saveDailyLogs,
  exportAllData,
  importAllData,
  clearAllData,
} from '@/utils/storage';
import {
  selectDailyWords,
  getNextReviewDate,
  getTodayStr,
} from '@/utils/wordSelector';

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

interface WordStore {
  // State
  dictionaries: Dictionary[];
  words: Word[];
  settings: Settings;
  dailyLogs: DailyLog[];
  todayWords: Word[];

  // Init
  loadData: () => void;

  // Dictionary
  addDictionary: (name: string, importWords: ImportWord[]) => void;
  deleteDictionary: (id: string) => void;
  renameDictionary: (id: string, newName: string) => void;
  setActiveDictionary: (id: string | null) => void;

  // Settings
  updateSettings: (partial: Partial<Settings>) => void;

  // Daily learning
  initTodaySession: () => void;
  markWordCompleted: (wordId: string, isCorrect: boolean) => void;
  isTodayComplete: () => boolean;

  // Data management
  exportData: () => string;
  importData: (json: string) => boolean;
  clearData: () => void;

  // Stats
  getLearnedDays: () => number;
  getMasteredCount: () => number;
  getWrongWords: () => Word[];

  // Bookmark
  addToWrongWords: (wordId: string) => void;

  // Add unknown word from sentence
  addUnknownWord: (wordText: string, sourceDictId?: string) => void;

  // Update a single word entry
  updateWord: (id: string, data: Partial<Word>) => void;

  // Batch sync part of speech
  syncAllPartOfSpeech: () => Promise<void>;

  // Built-in dictionary
  loadBuiltinDict: () => Promise<void>;
}

export const useWordStore = create<WordStore>((set, get) => ({
  dictionaries: [],
  words: [],
  settings: { userName: '', dailyQuota: 20, autoSpeak: true, reminderTime: null, pronunciationAccent: 'US', activeDictionaryId: null },
  dailyLogs: [],
  todayWords: [],

  loadData: () => {
    let dictionaries = getDictionaries();
    let words = getWords();
    const settings = getSettings();
    const dailyLogs = getDailyLogs();

    // 数据迁移：修正旧数据中 reviewCount>=1 但 status 未标记 mastered 的单词
    let migrated = false;
    words = words.map((w) => {
      if (w.reviewCount >= 1 && w.wrongCount === 0 && w.status !== 'mastered') {
        migrated = true;
        return { ...w, status: 'mastered' as const };
      }
      // 修正 reviewCount=0 但 status 为 learning 的单词
      if (w.reviewCount === 0 && w.status !== 'new') {
        migrated = true;
        return { ...w, status: 'new' as const };
      }
      return w;
    });
    if (migrated) saveWords(words);

    // 默认选中第一个词典
    let activeId = settings.activeDictionaryId;
    if (!activeId && dictionaries.length > 0) {
      activeId = dictionaries[0].id;
      const updatedSettings = { ...settings, activeDictionaryId: activeId };
      saveSettings(updatedSettings);
    }

    set({ dictionaries, words, settings: { ...settings, activeDictionaryId: activeId }, dailyLogs });

    // 加载今日单词（按活跃词典过滤）
    const todayLog = dailyLogs.find((l) => l.date === getTodayStr() && (activeId ? l.dictionaryId === activeId : true));
    if (todayLog) {
      // 每日学习量变更 → 修正日志
      if (todayLog.totalCount !== settings.dailyQuota) {
        const newTotal = settings.dailyQuota;
        const cappedCompleted = Math.min(todayLog.completedCount, newTotal);
        const completedIds = todayLog.wordIds.slice(0, cappedCompleted);
        const usedIds = new Set(todayLog.wordIds);
        const allWords = activeId ? words.filter((w) => w.dictionaryId === activeId) : words;
        const remaining = allWords.filter((w) => !usedIds.has(w.id));
        const newSelected = selectDailyWords(remaining, newTotal - cappedCompleted, activeId);
        const allIds = [...completedIds, ...newSelected.map((w) => w.id)];
        const newLog: DailyLog = {
          date: getTodayStr(),
          dictionaryId: activeId ?? null,
          wordIds: allIds,
          completedCount: cappedCompleted,
          totalCount: newTotal,
        };
        const updatedLogs = dailyLogs.map((l) => l.date === getTodayStr() && l.dictionaryId === (activeId ?? null) ? newLog : l);
        saveDailyLogs(updatedLogs);
        const todayWords = allIds.map((id) => allWords.find((w) => w.id === id)).filter(Boolean) as Word[];
        set({ todayWords, dailyLogs: updatedLogs });
        return;
      }

      set({
        todayWords: todayLog.wordIds
          .map((id) => words.find((w) => w.id === id))
          .filter(Boolean) as Word[],
      });
    } else {
      set({ todayWords: [] });
    }
  },

  // Dictionary operations
  addDictionary: (name, importWords) => {
    const dictId = generateId();
    const dict: Dictionary = {
      id: dictId,
      name,
      createdAt: new Date().toISOString(),
    };
    const newWords: Word[] = importWords.map((iw) => ({
      id: generateId(),
      dictionaryId: dictId,
      word: iw.word,
      translation: iw.translation,
      sentence: iw.sentence,
      status: 'new' as const,
      lastReviewedAt: null,
      reviewCount: 0,
      nextReviewAt: null,
      wrongCount: 0,
      sentenceTranslation: iw.sentenceTranslation ?? '',
      partOfSpeech: iw.partOfSpeech ?? '',
      phoneticUS: iw.phoneticUS ?? null,
      phoneticUK: iw.phoneticUK ?? null,
      audioUS: iw.audioUS ?? null,
      audioUK: iw.audioUK ?? null,
      note: iw.note ?? '',
    }));

    const dictionaries = [...get().dictionaries, dict];
    const words = [...get().words, ...newWords];
    saveDictionaries(dictionaries);
    saveWords(words);
    set({ dictionaries, words });
  },

  deleteDictionary: (id) => {
    const dictionaries = get().dictionaries.filter((d) => d.id !== id);
    const words = get().words.filter((w) => w.dictionaryId !== id);
    saveDictionaries(dictionaries);
    saveWords(words);
    set({ dictionaries, words });
  },

  renameDictionary: (id, newName) => {
    const dictionaries = get().dictionaries.map((d) =>
      d.id === id ? { ...d, name: newName } : d
    );
    saveDictionaries(dictionaries);
    set({ dictionaries });
  },

  setActiveDictionary: (id) => {
    const settings = { ...get().settings, activeDictionaryId: id };
    saveSettings(settings);
    set({ settings, todayWords: [] });
  },

  // Settings
  updateSettings: (partial) => {
    const settings = { ...get().settings, ...partial };
    saveSettings(settings);
    set({ settings });
  },

  // Daily learning
  initTodaySession: () => {
    const { words, settings, dailyLogs } = get();
    const activeId = settings.activeDictionaryId;
    const allWords = activeId ? words.filter((w) => w.dictionaryId === activeId) : words;
    const existingLog = dailyLogs.find((l) => l.date === getTodayStr() && (activeId ? l.dictionaryId === activeId : true));
    if (existingLog) {
      // 配额变更：做防御性重建
      if (existingLog.totalCount !== settings.dailyQuota) {
        const newTotal = settings.dailyQuota;
        const cappedCompleted = Math.min(existingLog.completedCount, newTotal);
        const completedIds = existingLog.wordIds.slice(0, cappedCompleted);
        const usedIds = new Set(existingLog.wordIds);
        const remaining = allWords.filter((w) => !usedIds.has(w.id));
        const newSelected = selectDailyWords(remaining, newTotal - cappedCompleted, activeId);
        const allIds = [...completedIds, ...newSelected.map((w) => w.id)];
        const newLog: DailyLog = {
          date: getTodayStr(),
          dictionaryId: activeId ?? null,
          wordIds: allIds,
          completedCount: cappedCompleted,
          totalCount: newTotal,
        };
        const updatedLogs = dailyLogs.map((l) => l.date === getTodayStr() && l.dictionaryId === (activeId ?? null) ? newLog : l);
        saveDailyLogs(updatedLogs);
        const todayWords = allIds.map((id) => allWords.find((w) => w.id === id)).filter(Boolean) as Word[];
        set({ todayWords, dailyLogs: updatedLogs });
        return;
      }

      const restored = existingLog.wordIds
        .map((id) => allWords.find((w) => w.id === id))
        .filter(Boolean) as Word[];
      set({ todayWords: restored });
      return;
    }

    // 没有今日日志 → 创建新 session
    const selected = selectDailyWords(allWords, settings.dailyQuota, activeId);
    const newLog: DailyLog = {
      date: getTodayStr(),
      dictionaryId: activeId ?? null,
      wordIds: selected.map((w) => w.id),
      completedCount: 0,
      totalCount: selected.length,
    };
    const updatedLogs = [...dailyLogs, newLog];
    saveDailyLogs(updatedLogs);
    set({ todayWords: selected, dailyLogs: updatedLogs });
  },

  markWordCompleted: (wordId, isCorrect) => {
    const now = new Date().toISOString();
    const words = get().words.map((w) => {
      if (w.id !== wordId) return w;

      // 答对 → reviewCount+1; 答错 → reviewCount-1(至少为0)
      const newReviewCount = isCorrect
        ? w.reviewCount + 1
        : Math.max(0, w.reviewCount - 1);
      // 答错 → wrongCount+1; 答对且 previously wrong → wrongCount-1
      const newWrongCount = isCorrect
        ? (w.wrongCount > 0 ? w.wrongCount - 1 : 0)
        : w.wrongCount + 1;
      // 掌握：至少1次答对（reviewCount >= 1），答错取消掌握
      const newStatus: Word['status'] =
        newReviewCount >= 1 && newWrongCount === 0 ? 'mastered' : 'learning';

      return {
        ...w,
        status: newStatus,
        lastReviewedAt: now,
        reviewCount: newReviewCount,
        nextReviewAt: getNextReviewDate(newReviewCount),
        wrongCount: newWrongCount,
      };
    });
    saveWords(words);

    // 更新今日日志
    const dailyLogs = get().dailyLogs.map((l) => {
      if (l.date !== getTodayStr()) return l;
      return { ...l, completedCount: l.completedCount + 1 };
    });
    saveDailyLogs(dailyLogs);

    set({ words, dailyLogs });
  },

  isTodayComplete: () => {
    const activeId = get().settings.activeDictionaryId;
    const log = get().dailyLogs.find(
      (l) => l.date === getTodayStr() && (activeId ? l.dictionaryId === activeId : true)
    );
    return log ? log.completedCount >= log.totalCount : false;
  },

  // Data
  exportData: () => exportAllData(),
  importData: (json) => {
    const ok = importAllData(json);
    if (ok) get().loadData();
    return ok;
  },
  clearData: () => {
    clearAllData();
    set({
      dictionaries: [],
      words: [],
      settings: { userName: '', dailyQuota: 20, autoSpeak: true, reminderTime: null, pronunciationAccent: 'US', activeDictionaryId: null },
      dailyLogs: [],
      todayWords: [],
    });
  },

  // Stats
  getLearnedDays: () => {
    const activeId = get().settings.activeDictionaryId;
    const logs = activeId
      ? get().dailyLogs.filter((l) => l.dictionaryId === activeId)
      : get().dailyLogs;
    const dates = new Set(logs.map((l) => l.date));
    return dates.size;
  },
  getMasteredCount: () => {
    const activeId = get().settings.activeDictionaryId;
    const words = activeId ? get().words.filter((w) => w.dictionaryId === activeId) : get().words;
    return words.filter((w) => w.status === 'mastered').length;
  },
  getWrongWords: () => {
    return get().words.filter((w) => w.wrongCount > 0).sort((a, b) => b.wrongCount - a.wrongCount);
  },

  // Bookmark
  addToWrongWords: (wordId) => {
    const words = get().words.map((w) =>
      w.id === wordId ? { ...w, wrongCount: w.wrongCount + 1 } : w
    );
    saveWords(words);
    set({ words });
  },

  // Add unknown word from sentence (sourceDictId = 来源词典 ID)
  addUnknownWord: (wordText: string, sourceDictId?: string) => {
    const clean = wordText.trim();
    const existing = get().words.find(
      (w) => w.word.toLowerCase() === clean.toLowerCase()
    );
    if (existing) {
      // 已存在则直接加入生词本
      get().addToWrongWords(existing.id);
      return;
    }

    // 按来源词典命名生词本
    let dictId: string;
    let dictName: string;
    if (sourceDictId) {
      const sourceDict = get().dictionaries.find((d) => d.id === sourceDictId);
      dictName = sourceDict ? `${sourceDict.name} 生词本` : '生词本';
      dictId = sourceDictId + '_wrong';
    } else {
      dictName = '生词本';
      dictId = 'unknown_dict';
    }

    let dicts = get().dictionaries;
    if (!dicts.find((d) => d.id === dictId)) {
      dicts = [...dicts, { id: dictId, name: dictName, createdAt: new Date().toISOString() }];
      saveDictionaries(dicts);
    }

    const newWord: Word = {
      id: generateId(),
      dictionaryId: dictId,
      word: clean,
      translation: '(待补充)',
      sentence: `The word "${clean}" is worth remembering.`,
      sentenceTranslation: `单词"${clean}"值得记忆。`,
      partOfSpeech: '',
      status: 'new',
      lastReviewedAt: null,
      reviewCount: 0,
      nextReviewAt: null,
      wrongCount: 1,
      phoneticUS: null,
      phoneticUK: null,
      audioUS: null,
      audioUK: null,
    };

    const words = [...get().words, newWord];
    saveWords(words);
    set({ words, dictionaries: dicts });
  },

  // Update a single word
  updateWord: (id, data) => {
    const updatedWords = get().words.map((w) =>
      w.id === id ? { ...w, ...data } : w
    );
    const updatedToday = get().todayWords.map((tw) =>
      updatedWords.find((nw) => nw.id === tw.id) || tw
    );
    saveWords(updatedWords);
    set({ words: updatedWords, todayWords: updatedToday });
  },

  // 首次启动自动导入内置词典
  loadBuiltinDict: async () => {
    try {
      const flag = localStorage.getItem('word_builtin_loaded');
      if (flag === '1') return;
      const { dictionaries } = get();
      if (dictionaries.length > 0) return;

      const resp = await fetch('/cet4-core.json');
      if (!resp.ok) return;
      const data = await resp.json();
      if (!Array.isArray(data) || data.length === 0) return;

      get().addDictionary('CET4 核心词汇', data);
      localStorage.setItem('word_builtin_loaded', '1');
    } catch {
      // ignore
    }
  },

  // 批量同步词性和音标数据
  syncAllPartOfSpeech: async () => {
    const { fetchPhonetics } = await import('@/utils/pronunciation');
    const words = get().words;
    // 同步所有缺少词性或音标的单词
    const toSync = words.filter((w) => !w.partOfSpeech || !w.phoneticUS || !w.phoneticUK);

    for (let i = 0; i < toSync.length; i++) {
      const w = toSync[i];
      try {
        const p = await fetchPhonetics(w.word);
        const patch: Record<string, string> = {};
        if (p.partOfSpeech && !w.partOfSpeech) patch.partOfSpeech = p.partOfSpeech;
        if (p.phoneticUS && !w.phoneticUS) patch.phoneticUS = p.phoneticUS;
        if (p.phoneticUK && !w.phoneticUK) patch.phoneticUK = p.phoneticUK;

        if (Object.keys(patch).length > 0) {
          const updatedWords = get().words.map((word) =>
            word.id === w.id ? { ...word, ...patch } : word
          );
          // 同步刷新 todayWords 引用，确保学习页也能拿到最新数据
          const updatedToday = get().todayWords.map((tw) =>
            updatedWords.find((nw) => nw.id === tw.id) || tw
          );
          saveWords(updatedWords);
          set({ words: updatedWords, todayWords: updatedToday });
        }
      } catch {
        // skip failed
      }
      // 避免 API 限流：每个请求间隔 200ms
      if (i < toSync.length - 1) {
        await new Promise((r) => setTimeout(r, 200));
      }
    }
  },
}));
