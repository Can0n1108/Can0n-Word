import type { Word, DailyLog } from '@/types';

const REVIEW_INTERVALS = [1, 3, 7, 14, 30];

export function getTodayStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getNextReviewDate(reviewCount: number): string {
  const intervals = Math.min(reviewCount, REVIEW_INTERVALS.length);
  const days = REVIEW_INTERVALS[intervals - 1] || 30;
  return addDays(getTodayStr(), days);
}

export function selectDailyWords(words: Word[], dailyQuota: number, dictionaryId?: string | null): Word[] {
  const today = getTodayStr();

  // 按词典过滤
  const pool = dictionaryId ? words.filter((w) => w.dictionaryId === dictionaryId) : words;

  // 需要复习的单词：非新单词、非已掌握、到达复习时间
  const reviewWords = pool.filter(
    (w) => w.status !== 'new' && w.status !== 'mastered' && w.nextReviewAt && w.nextReviewAt <= today
  );
  // 新单词
  const newWords = pool.filter((w) => w.status === 'new');

  // 洗牌函数
  const shuffle = <T>(arr: T[]): T[] => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const selected: Word[] = [];
  const shuffledOld = shuffle(reviewWords);
  const shuffledNew = shuffle(newWords);

  // 优先填充复习词
  for (const w of shuffledOld) {
    if (selected.length >= dailyQuota) break;
    selected.push(w);
  }
  // 再补新词
  for (const w of shuffledNew) {
    if (selected.length >= dailyQuota) break;
    selected.push(w);
  }

  return selected;
}

export function getTodayLog(logs: DailyLog[]): DailyLog | undefined {
  const today = getTodayStr();
  return logs.find((l) => l.date === today);
}

export function createTodayLog(wordIds: string[], dictionaryId?: string | null): DailyLog {
  return {
    date: getTodayStr(),
    dictionaryId: dictionaryId ?? null,
    wordIds,
    completedCount: 0,
    totalCount: wordIds.length,
  };
}
