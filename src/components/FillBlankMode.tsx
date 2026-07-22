import { useState, useRef, useEffect } from 'react';
import { Check, X, ArrowRight, Volume2, SkipForward } from 'lucide-react';
import { usePhonetics } from '@/hooks/usePhonetics';
import { pronounceWordAsync } from '@/utils/pronunciation';
import { useWordStore } from '@/store/useWordStore';
import type { Word } from '@/types';

interface Props {
  word: Word;
  onCorrect: () => void;
  onWrong: () => void;
  onSkip: () => void;
}

export default function FillBlankMode({ word, onCorrect, onWrong, onSkip }: Props) {
  const [input, setInput] = useState('');
  const [status, setStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [attempts, setAttempts] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { phonetics, playUS, playUK } = usePhonetics(word.word, word.id);
  const accent = useWordStore((s) => s.settings.pronunciationAccent);
  const autoSpeak = useWordStore((s) => s.settings.autoSpeak);
  const pos = useWordStore((s) => s.words.find((w) => w.id === word.id)?.partOfSpeech) || word.partOfSpeech;

  const maskedSentence = word.sentence.replace(
    new RegExp(`\\b${escapeRegExp(word.word)}\\b`, 'gi'),
    '________'
  );

  useEffect(() => {
    setInput('');
    setStatus('idle');
    setAttempts(0);
    inputRef.current?.focus();
  }, [word.id]);

  const handleSubmit = () => {
    const trimmed = input.trim();
    if (!trimmed) return;

    if (trimmed.toLowerCase() === word.word.toLowerCase()) {
      setStatus('correct');
      const audioUrl = accent === 'US' ? phonetics?.audioUS ?? null : phonetics?.audioUK ?? null;
      if (autoSpeak) {
        setSpeaking(true);
        let moved = false;
        const done = () => { if (!moved) { moved = true; onCorrect(); } };
        const timeout = setTimeout(done, 4000);
        pronounceWordAsync(word.word, accent, audioUrl).finally(() => {
          setSpeaking(false);
          clearTimeout(timeout);
          done();
        });
      } else {
        onCorrect();
      }
    } else {
      const newAttempts = attempts + 1;
      setAttempts(newAttempts);
      if (newAttempts >= 3) {
        setStatus('wrong');
      } else {
        setStatus('wrong');
        setTimeout(() => {
          setStatus('idle');
          setInput('');
          inputRef.current?.focus();
        }, 800);
      }
    }
  };

  const handleShowAnswer = () => {
    onWrong();
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[70dvh] gap-5 px-4">
      {/* 释义 + 音标 + 发音 */}
      <div className="flex flex-col items-center gap-1">
        <div
          className="w-full max-w-sm max-h-20 overflow-y-auto font-body text-lg text-center px-2 whitespace-pre-line"
          style={{ color: 'var(--color-muted)' }}
        >
          {word.translation.split(/[，,；;]/).map((s) => s.trim()).filter(Boolean).map((item) =>
            pos ? `${pos} ${item}` : item
          ).join('\n')}
        </div>
        {phonetics && (phonetics.phoneticUK || phonetics.phoneticUS) && (
          <div className="flex items-center gap-3">
            {phonetics.phoneticUK && (
              <span className="font-sans text-xs tracking-wide" style={{ color: 'var(--color-muted)' }}>
                英 {phonetics.phoneticUK}
              </span>
            )}
            {phonetics.phoneticUS && (
              <span className="font-sans text-xs tracking-wide" style={{ color: 'var(--color-muted)' }}>
                美 {phonetics.phoneticUS}
              </span>
            )}
          </div>
        )}
        <div className="flex items-center gap-2 mt-1">
          <button
            onClick={playUK}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-sans transition-colors active:scale-95"
            style={{ backgroundColor: 'var(--color-card)', color: 'var(--color-muted)' }}
          >
            <Volume2 size={12} strokeWidth={1.5} />
            英式
          </button>
          <button
            onClick={playUS}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-sans transition-colors active:scale-95"
            style={{ backgroundColor: 'var(--color-card)', color: 'var(--color-muted)' }}
          >
            <Volume2 size={12} strokeWidth={1.5} />
            美式
          </button>
        </div>
      </div>

      {/* 句子（挖空）+ 翻译 */}
      <div className="card w-full max-w-sm flex flex-col gap-3">
        <p
          className="font-display text-xl text-center leading-relaxed"
          style={{ color: 'var(--color-text)' }}
        >
          {maskedSentence}
        </p>
        {word.sentenceTranslation && (
          <p
            className="font-body text-sm text-center"
            style={{ color: 'var(--color-muted)', borderTop: '1px solid var(--color-border)', paddingTop: 8 }}
          >
            {word.sentenceTranslation}
          </p>
        )}
      </div>

      {/* 输入区域 */}
      <div className="w-full max-w-xs flex flex-col gap-3">
        <div className="relative">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (status === 'wrong') setStatus('idle');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && status !== 'correct') handleSubmit();
            }}
            placeholder="输入单词..."
            disabled={status === 'correct'}
            className="w-full font-body text-xl text-center py-4 px-4 rounded-xl border-2 outline-none transition-all"
            style={{
              backgroundColor: 'var(--color-card)',
              borderColor:
                status === 'correct'
                  ? 'var(--color-success)'
                  : status === 'wrong'
                    ? 'var(--color-error)'
                    : 'var(--color-border)',
              color: 'var(--color-text)',
            }}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
          />
          {status === 'correct' && (
            speaking ? (
              <span
                className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-sans"
                style={{ color: 'var(--color-success)' }}
              >
                播放中...
              </span>
            ) : (
              <Check
                className="absolute right-4 top-1/2 -translate-y-1/2"
                size={22}
                style={{ color: 'var(--color-success)' }}
              />
            )
          )}
          {status === 'wrong' && (
            <X
              className="absolute right-4 top-1/2 -translate-y-1/2"
              size={22}
              style={{ color: 'var(--color-error)' }}
            />
          )}
        </div>

        <div className="text-center">
          <span className="font-sans text-xs" style={{ color: 'var(--color-muted)' }}>
            {word.word.length} 个字母
            {input.length > 0 && ` — 已输入 ${input.length} 个`}
          </span>
        </div>

        {status === 'wrong' && attempts >= 3 && (
          <div className="flex flex-col items-center gap-3 mt-2">
            <div
              className="card w-full text-center py-3"
              style={{ borderColor: 'var(--color-error)', borderWidth: 1, borderStyle: 'solid' }}
            >
              <span className="font-sans text-xs" style={{ color: 'var(--color-muted)' }}>
                正确答案：
              </span>
              <span
                className="font-display text-xl font-bold ml-1"
                style={{ color: 'var(--color-error)' }}
              >
                {word.word}
              </span>
            </div>
            <button onClick={handleShowAnswer} className="btn-primary w-full flex items-center justify-center gap-2">
              下一词
              <ArrowRight size={18} />
            </button>
          </div>
        )}

        {(status === 'idle' || (status === 'wrong' && attempts < 3)) && (
          <div className="flex gap-2">
            <button onClick={handleSubmit} className="btn-primary flex-1">
              确认
            </button>
            <button
              onClick={onSkip}
              className="flex items-center justify-center gap-1 px-4 py-3 rounded-xl text-sm font-sans transition-colors active:scale-95"
              style={{
                backgroundColor: 'var(--color-card)',
                color: 'var(--color-muted)',
                border: '1px solid var(--color-border)',
              }}
            >
              <SkipForward size={16} />
              跳过
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function escapeRegExp(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
