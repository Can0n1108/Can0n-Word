import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Play, Trash2, Sparkles, ChevronDown, ChevronUp, Save, Volume2, ArrowRight } from 'lucide-react';
import { useWordStore } from '@/store/useWordStore';
import { playTTS } from '@/utils/pronunciation';
import type { Word } from '@/types';

export default function WrongWordsPage() {
  const navigate = useNavigate();
  const { loadData, getWrongWords, updateWord, words } = useWordStore();
  const [completing, setCompleting] = useState(false);
  const [completedCount, setCompletedCount] = useState(0);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const wrongWords = getWrongWords();

  // 找出需要补全的词条
  const needsCompletion = wrongWords.filter(
    (w) => !w.translation || w.translation === '(待补充)' || !w.sentence || w.sentence.startsWith('The word "')
  );

  const handleReview = () => {
    navigate('/learn', { state: { reviewWords: wrongWords } });
  };

  const handleRemove = (id: string) => {
    const updated = words.map((w) => (w.id === id ? { ...w, wrongCount: 0 } : w));
    useWordStore.setState({ words: updated });
  };

  const handleStartLearn = (w: Word) => {
    navigate('/learn', { state: { reviewWords: [w] } });
  };

  const handleAIComplete = async () => {
    if (needsCompletion.length === 0) return;
    setCompleting(true);
    setCompletedCount(0);

    for (const word of needsCompletion) {
      try {
        const data = await generateEntry(word.word);
        if (data) {
          updateWord(word.id, {
            translation: data.translation,
            sentence: data.sentence,
            sentenceTranslation: data.sentenceTranslation,
            partOfSpeech: data.partOfSpeech ?? '',
            phoneticUS: data.phoneticUS,
            phoneticUK: data.phoneticUK,
            audioUS: data.audioUS || null,
            audioUK: data.audioUK || null,
          });
        }
      } catch {
        // skip failed word
      }
      setCompletedCount((c) => c + 1);
    }
    setCompleting(false);
  };

  return (
    <div className="page-container flex flex-col gap-4">
      <header className="flex items-center justify-between pt-2">
        <h1 className="font-display text-2xl" style={{ color: 'var(--color-text)' }}>
          生词本
        </h1>
        <div className="flex items-center gap-2">
          {needsCompletion.length > 0 && (
            <button
              onClick={handleAIComplete}
              disabled={completing}
              className="btn-gold text-sm flex items-center gap-1.5 px-3 py-2"
            >
              <Sparkles size={16} />
              {completing ? `${completedCount}/${needsCompletion.length}` : `AI补全(${needsCompletion.length})`}
            </button>
          )}
          {wrongWords.length > 0 && (
            <button onClick={handleReview} className="btn-primary text-sm flex items-center gap-1.5 px-4 py-2">
              <Play size={16} />
              重练
            </button>
          )}
        </div>
      </header>

      {/* 补全进度 */}
      {completing && (
        <div className="card text-center py-3">
          <p className="font-body text-sm" style={{ color: 'var(--color-muted)' }}>
            正在从词典 API 获取词条数据...
          </p>
        </div>
      )}

      {wrongWords.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 py-10 mt-8">
          <AlertTriangle size={40} strokeWidth={1.5} style={{ color: 'var(--color-muted)' }} />
          <p className="font-body text-base" style={{ color: 'var(--color-muted)' }}>
            暂无生词
          </p>
          <p className="font-body text-sm text-center" style={{ color: 'var(--color-muted)' }}>
            学习过程中拼写错误或在句中长按的单词会自动收集到这里
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <span className="font-sans text-xs" style={{ color: 'var(--color-muted)' }}>
            共 {wrongWords.length} 个生词{needsCompletion.length > 0 && `，${needsCompletion.length} 个待补全`}
          </span>
          {wrongWords.map((w) => (
            <WordCard
              key={w.id}
              word={w}
              isExpanded={expandedId === w.id}
              onToggle={() => setExpandedId(expandedId === w.id ? null : w.id)}
              onRemove={() => handleRemove(w.id)}
              onStartLearn={() => handleStartLearn(w)}
              onUpdateNote={(note) => updateWord(w.id, { note })}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function WordCard({
  word,
  isExpanded,
  onToggle,
  onRemove,
  onStartLearn,
  onUpdateNote,
}: {
  word: Word;
  isExpanded: boolean;
  onToggle: () => void;
  onRemove: () => void;
  onStartLearn: () => void;
  onUpdateNote: (note: string) => void;
}) {
  const [draftNote, setDraftNote] = useState(word.note ?? '');
  const [saved, setSaved] = useState(false);

  const handleSaveNote = () => {
    onUpdateNote(draftNote);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const handlePlaySentence = (e: React.MouseEvent) => {
    e.stopPropagation();
    playTTS(word.sentence, 'US');
  };

  const isPlaceholder = !word.translation || word.translation === '(待补充)'
    || word.sentence.startsWith('The word "');

  return (
    <div
      className="card cursor-pointer select-none"
      onClick={onToggle}
    >
      {/* 折叠行 */}
      <div className="flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-display text-lg font-bold" style={{ color: 'var(--color-text)' }}>
              {word.word}
            </span>
            {word.partOfSpeech && (
              <span className="font-sans text-[10px] px-1.5 py-0.5 rounded-full"
                style={{ backgroundColor: 'rgba(45, 90, 76, 0.08)', color: 'var(--color-accent)' }}>
                {word.partOfSpeech}
              </span>
            )}
            <span
              className="font-sans text-xs px-2 py-0.5 rounded-full"
              style={{
                backgroundColor: 'rgba(192, 57, 43, 0.1)',
                color: 'var(--color-error)',
              }}
            >
              错{word.wrongCount}次
            </span>
            {isPlaceholder && (
              <span
                className="font-sans text-[10px] px-1.5 py-0.5 rounded-full"
                style={{
                  backgroundColor: 'rgba(212, 168, 83, 0.15)',
                  color: 'var(--color-gold)',
                }}
              >
                待补全
              </span>
            )}
            {!isExpanded && word.note && (
              <span className="font-sans text-[10px] px-1.5 py-0.5 rounded-full"
                style={{ backgroundColor: 'rgba(45, 90, 76, 0.1)', color: 'var(--color-accent)' }}>
                有备注
              </span>
            )}
          </div>
          <p className="font-body text-sm mt-0.5 truncate" style={{ color: 'var(--color-muted)' }}>
            {word.translation}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={(e) => { e.stopPropagation(); onRemove(); }}
            className="p-2 rounded-lg"
            style={{ color: 'var(--color-muted)' }}
          >
            <Trash2 size={16} />
          </button>
          {isExpanded ? (
            <ChevronUp size={18} style={{ color: 'var(--color-muted)' }} />
          ) : (
            <ChevronDown size={18} style={{ color: 'var(--color-muted)' }} />
          )}
        </div>
      </div>

      {/* 展开详情 */}
      {isExpanded && (
        <div
          className="mt-3 pt-3 flex flex-col gap-3"
          style={{ borderTop: '1px solid var(--color-border)' }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* 释义 */}
          <div>
            <span className="font-sans text-[10px] uppercase tracking-wide" style={{ color: 'var(--color-border)' }}>
              释义
            </span>
            <p className="font-body text-sm mt-0.5 whitespace-pre-line" style={{ color: 'var(--color-text)' }}>
              {word.translation.split(/[，,；;]/).map((s) => s.trim()).filter(Boolean).map((item) =>
                word.partOfSpeech ? `${word.partOfSpeech} ${item}` : item
              ).join('\n')}
            </p>
          </div>

          {/* 例句 */}
          <div>
            <div className="flex items-center justify-between">
              <span className="font-sans text-[10px] uppercase tracking-wide" style={{ color: 'var(--color-border)' }}>
                例句
              </span>
              <button
                onClick={handlePlaySentence}
                className="flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-sans transition-colors active:scale-95"
                style={{ backgroundColor: 'var(--color-card)', color: 'var(--color-muted)' }}
              >
                <Volume2 size={11} strokeWidth={1.5} />
                朗读
              </button>
            </div>
            <p className="font-body text-sm mt-0.5 italic" style={{ color: 'var(--color-text)' }}>
              {word.sentence}
            </p>
            {word.sentenceTranslation && (
              <p className="font-body text-xs mt-0.5" style={{ color: 'var(--color-muted)' }}>
                {word.sentenceTranslation}
              </p>
            )}
          </div>

          {/* 音标 */}
          {(word.phoneticUK || word.phoneticUS) && (
            <div>
              <span className="font-sans text-[10px] uppercase tracking-wide" style={{ color: 'var(--color-border)' }}>
                音标
              </span>
              <div className="flex gap-4 mt-0.5">
                {word.phoneticUK && (
                  <span className="font-sans text-sm" style={{ color: 'var(--color-muted)' }}>
                    英 {word.phoneticUK}
                  </span>
                )}
                {word.phoneticUS && (
                  <span className="font-sans text-sm" style={{ color: 'var(--color-muted)' }}>
                    美 {word.phoneticUS}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* 备注编辑 */}
          <div>
            <span className="font-sans text-[10px] uppercase tracking-wide" style={{ color: 'var(--color-border)' }}>
              备注
            </span>
            <div className="flex gap-2 mt-1">
              <input
                type="text"
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
                placeholder="添加备注…"
                className="flex-1 font-body text-sm px-3 py-2 rounded-lg border outline-none"
                style={{
                  backgroundColor: 'var(--color-bg)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
                onFocus={(e) => (e.target.style.borderColor = 'var(--color-accent)')}
                onBlur={(e) => (e.target.style.borderColor = 'var(--color-border)')}
              />
              <button
                onClick={handleSaveNote}
                className="flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-sans transition-colors"
                style={{
                  backgroundColor: saved ? 'var(--color-accent)' : 'var(--color-card)',
                  color: saved ? 'white' : 'var(--color-accent)',
                  border: '1px solid var(--color-accent)',
                }}
              >
                <Save size={14} />
                {saved ? '已保存' : '保存'}
              </button>
            </div>
          </div>

          {/* 开始学习按钮 */}
          <button
            onClick={onStartLearn}
            className="btn-primary w-full flex items-center justify-center gap-2 text-sm"
          >
            <ArrowRight size={16} />
            开始学习
          </button>
        </div>
      )}
    </div>
  );
}

// 翻译英文到中文
async function translateToZh(text: string): Promise<string> {
  if (!text) return '';
  try {
    const res = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|zh`
    );
    if (!res.ok) return text;
    const data = await res.json();
    return data.responseData?.translatedText || text;
  } catch {
    return text;
  }
}

// 通过 Free Dictionary API 生成词条
async function generateEntry(word: string): Promise<{
  translation: string;
  sentence: string;
  sentenceTranslation: string;
  partOfSpeech: string | null;
  phoneticUS: string | null;
  phoneticUK: string | null;
  audioUS: string | null;
  audioUK: string | null;
} | null> {
  try {
    const res = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return null;

    const entry = data[0];
    const meanings = entry.meanings || [];

    // 提取词性
    let partOfSpeech: string | null = null;
    for (const m of meanings) {
      if (m.partOfSpeech) {
        partOfSpeech = m.partOfSpeech;
        break;
      }
    }

    // 提取释义并翻译为中文
    const defs: string[] = [];
    for (const m of meanings.slice(0, 2)) {
      for (const d of (m.definitions || []).slice(0, 2)) {
        defs.push(d.definition);
      }
    }
    const enDef = defs.slice(0, 3).join('; ');
    const translation = enDef ? await translateToZh(enDef) : '(释义未找到)';

    // 提取例句
    let sentence = '';
    for (const m of meanings) {
      for (const d of (m.definitions || [])) {
        if (d.example) {
          sentence = d.example;
          break;
        }
      }
      if (sentence) break;
    }
    if (!sentence) {
      sentence = `The word "${word}" is commonly used in English.`;
    }
    const sentenceTranslation = await translateToZh(sentence);

    // 提取音标
    const phonetics = entry.phonetics || [];
    let phoneticUS: string | null = null;
    let phoneticUK: string | null = null;
    let audioUS: string | null = null;
    let audioUK: string | null = null;

    for (const p of phonetics) {
      const audio = p.audio || '';
      const text = p.text || '';
      const isUS = audio.includes('-us.') || audio.includes('-us_');
      const isUK = audio.includes('-uk.') || audio.includes('-gb.');

      if (isUS) {
        if (!phoneticUS) phoneticUS = text;
        if (!audioUS && audio) audioUS = audio;
      } else if (isUK) {
        if (!phoneticUK) phoneticUK = text;
        if (!audioUK && audio) audioUK = audio;
      } else {
        if (!phoneticUK) { phoneticUK = text; if (audio && !audioUK) audioUK = audio; }
        else if (!phoneticUS) { phoneticUS = text; if (audio && !audioUS) audioUS = audio; }
      }
    }
    if (!phoneticUK && phoneticUS) phoneticUK = phoneticUS;
    if (!phoneticUS && phoneticUK) phoneticUS = phoneticUK;

    return {
      translation,
      sentence,
      sentenceTranslation,
      partOfSpeech,
      phoneticUS,
      phoneticUK,
      audioUS,
      audioUK,
    };
  } catch {
    return null;
  }
}
