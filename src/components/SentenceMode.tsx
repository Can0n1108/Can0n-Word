import { useState, useRef, useCallback } from 'react';
import { Volume2, Check } from 'lucide-react';
import { usePhonetics } from '@/hooks/usePhonetics';
import { useWordStore } from '@/store/useWordStore';
import { playTTS } from '@/utils/pronunciation';
import type { Word } from '@/types';

interface Props {
  word: Word;
  onNext: () => void;
}

export default function SentenceMode({ word, onNext }: Props) {
  const { phonetics, playUS, playUK } = usePhonetics(word.word, word.id);
  const addUnknownWord = useWordStore((s) => s.addUnknownWord);
  const pos = useWordStore((s) => s.words.find((w) => w.id === word.id)?.partOfSpeech) || word.partOfSpeech;
  const [bookmarkedWord, setBookmarkedWord] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const tokens = tokenize(word.sentence);

  const handleWordLongPress = useCallback(
    (tokenText: string) => {
      const cleanWord = tokenText.replace(/[^a-zA-Z'-]/g, '');
      if (cleanWord.length < 2) return;
      addUnknownWord(cleanWord, word.dictionaryId);
      setBookmarkedWord(cleanWord);
      setToast(`"${cleanWord}" 已添加至生词本`);
      setTimeout(() => setBookmarkedWord(null), 2500);
      setTimeout(() => setToast(null), 2000);
    },
    [addUnknownWord, word.dictionaryId]
  );

  const handlePlaySentence = () => {
    playTTS(word.sentence, 'US');
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[70dvh] gap-6 px-4">
      {/* 目标单词区域 */}
      <div className="flex flex-col items-center gap-2 select-none">
        <div className="flex items-center gap-3">
          <h1
            className="font-display text-4xl font-bold"
            style={{ color: 'var(--color-accent)' }}
          >
            {word.word}
          </h1>
        </div>

        {/* 音标 */}
        {phonetics && (phonetics.phoneticUK || phonetics.phoneticUS) && (
          <div className="flex items-center gap-4">
            {phonetics.phoneticUK && (
              <span className="font-sans text-sm tracking-wide" style={{ color: 'var(--color-muted)' }}>
                英 {phonetics.phoneticUK}
              </span>
            )}
            {phonetics.phoneticUS && (
              <span className="font-sans text-sm tracking-wide" style={{ color: 'var(--color-muted)' }}>
                美 {phonetics.phoneticUS}
              </span>
            )}
          </div>
        )}

        {/* 发音按钮 */}
        <div className="flex items-center gap-3 mt-1">
          <button
            onClick={playUK}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-sans transition-colors active:scale-95"
            style={{ backgroundColor: 'var(--color-card)', color: 'var(--color-muted)' }}
          >
            <Volume2 size={14} strokeWidth={1.5} />
            英式
          </button>
          <button
            onClick={playUS}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-sans transition-colors active:scale-95"
            style={{ backgroundColor: 'var(--color-card)', color: 'var(--color-muted)' }}
          >
            <Volume2 size={14} strokeWidth={1.5} />
            美式
          </button>
        </div>
      </div>

      {/* 释义 */}
      <div
        className="w-full max-w-sm max-h-24 overflow-y-auto font-body text-lg italic text-center px-2 whitespace-pre-line"
        style={{ color: 'var(--color-muted)' }}
      >
        {formatTranslation(word.translation, pos)}
      </div>

      {/* 句子区域 — 每个单词可长按 */}
      <div className="card w-full max-w-sm flex flex-col gap-3 relative">
        {/* 朗读句子按钮 */}
        <button
          onClick={handlePlaySentence}
          className="absolute top-2 right-2 flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-sans transition-colors active:scale-95"
          style={{ backgroundColor: 'var(--color-bg)', color: 'var(--color-muted)' }}
        >
          <Volume2 size={11} strokeWidth={1.5} />
          朗读
        </button>
        <p
          className="font-display text-xl text-center leading-relaxed select-none pr-14"
          style={{ color: 'var(--color-text)' }}
        >
          {tokens.map((t, i) => (
            <WordToken
              key={i}
              text={t}
              isTarget={t.replace(/[^a-zA-Z'-]/g, '').toLowerCase() === word.word.toLowerCase()}
              isBookmarked={
                bookmarkedWord?.toLowerCase() ===
                t.replace(/[^a-zA-Z'-]/g, '').toLowerCase()
              }
              onLongPress={handleWordLongPress}
            />
          ))}
        </p>
        {/* 例句翻译 */}
        {word.sentenceTranslation ? (
          <p
            className="font-body text-sm text-center"
            style={{
              color: 'var(--color-muted)',
              borderTop: '1px solid var(--color-border)',
              paddingTop: 8,
            }}
          >
            {word.sentenceTranslation}
          </p>
        ) : null}
      </div>

      {/* Toast */}
      {toast && (
        <div
          className="fixed top-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full shadow-lg transition-all animate-fade-in"
          style={{
            backgroundColor: 'var(--color-accent)',
            color: 'white',
          }}
        >
          <span className="font-sans text-sm">{toast}</span>
        </div>
      )}

      {/* 提示 */}
      <p className="font-sans text-xs" style={{ color: 'var(--color-border)' }}>
        长按句中任意单词可添加到生词本
      </p>

      {/* 按钮 */}
      <button onClick={onNext} className="btn-primary w-full max-w-xs">
        我记住了
      </button>
    </div>
  );
}

// Token 组件 — 支持长按
function WordToken({
  text,
  isTarget,
  isBookmarked,
  onLongPress,
}: {
  text: string;
  isTarget: boolean;
  isBookmarked: boolean;
  onLongPress: (text: string) => void;
}) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);

  const isWord = /[a-zA-Z]/.test(text);

  const start = useCallback(() => {
    if (!isWord) return;
    timerRef.current = setTimeout(() => {
      onLongPress(text);
      setShowFeedback(true);
      setTimeout(() => setShowFeedback(false), 2500);
    }, 500);
  }, [text, isWord, onLongPress]);

  const end = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  if (isTarget) {
    return (
      <span
        className="font-bold px-1 rounded relative"
        style={{
          color: 'var(--color-accent)',
          backgroundColor: 'rgba(45, 90, 76, 0.1)',
        }}
      >
        {text}
      </span>
    );
  }

  // 标点和空格原样显示，不添加长按
  if (!isWord) {
    return <span>{text}</span>;
  }

  return (
    <span
      className="relative inline-block cursor-pointer rounded px-0.5 transition-colors"
      style={{
        color: showFeedback ? 'var(--color-accent)' : undefined,
        backgroundColor: showFeedback ? 'rgba(45, 90, 76, 0.08)' : undefined,
      }}
      onTouchStart={start}
      onTouchEnd={end}
      onTouchMove={end}
      onMouseDown={start}
      onMouseUp={end}
      onMouseLeave={end}
    >
      {text}
      {(isBookmarked || showFeedback) && (
        <Check
          size={11}
          strokeWidth={3}
          className="absolute -top-1 -right-0.5"
          style={{ color: 'var(--color-accent)' }}
        />
      )}
    </span>
  );
}

// Tokenize sentence into word/space/punctuation tokens
function tokenize(sentence: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  while (i < sentence.length) {
    // 空格
    if (sentence[i] === ' ') {
      tokens.push(' ');
      i++;
      continue;
    }
    // 标点
    if (/[.,!?;:'"()\-—–\[\]{}…]/.test(sentence[i])) {
      tokens.push(sentence[i]);
      i++;
      continue;
    }
    // 单词
    let word = '';
    while (i < sentence.length && /[a-zA-Z'-]/.test(sentence[i])) {
      word += sentence[i];
      i++;
    }
    if (word) tokens.push(word);
  }
  return tokens;
}

// 拆分释义为多行，每行前置词性标签
function formatTranslation(text: string, pos?: string): string {
  const items = text.split(/[，,；;]/).map((s) => s.trim()).filter(Boolean);
  if (!pos) return items.join('\n');
  return items.map((item) => `${pos} ${item}`).join('\n');
}
