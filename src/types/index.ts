export interface Dictionary {
  id: string;
  name: string;
  createdAt: string;
}

export type WordStatus = 'new' | 'learning' | 'mastered';

export interface WordPhonetics {
  text: string;
  audio: string;
}

export interface PhoneticsCache {
  phoneticUS: string | null;
  phoneticUK: string | null;
  audioUS: string | null;
  audioUK: string | null;
  partOfSpeech: string | null;
  fetchedAt: number;
}

export interface Word {
  id: string;
  dictionaryId: string;
  word: string;
  translation: string;
  sentence: string;
  sentenceTranslation: string;
  partOfSpeech?: string;
  status: WordStatus;
  lastReviewedAt: string | null;
  reviewCount: number;
  nextReviewAt: string | null;
  wrongCount: number;
  phoneticUS: string | null;
  phoneticUK: string | null;
  audioUS: string | null;
  audioUK: string | null;
  note?: string;
}

export interface Settings {
  userName: string;
  dailyQuota: number;
  autoSpeak: boolean;
  reminderTime: string | null;
  pronunciationAccent: 'US' | 'UK';
  activeDictionaryId: string | null;
}

export interface DailyLog {
  date: string;
  dictionaryId: string | null;
  wordIds: string[];
  completedCount: number;
  totalCount: number;
}

export interface ImportWord {
  word: string;
  translation: string;
  sentence: string;
  partOfSpeech?: string;
  sentenceTranslation?: string;
  phoneticUS?: string;
  phoneticUK?: string;
  audioUS?: string;
  audioUK?: string;
  note?: string;
}

export type LearnPhase = 'sentence' | 'fillblank';
