import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useWordStore } from '@/store/useWordStore';
import { getTodayStr } from '@/utils/wordSelector';
import ProgressBar from '@/components/ProgressBar';
import SentenceMode from '@/components/SentenceMode';
import FillBlankMode from '@/components/FillBlankMode';
import type { Word, LearnPhase } from '@/types';

export default function LearnPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { markWordCompleted } = useWordStore();
  const [sessionWords, setSessionWords] = useState<Word[] | null>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [phase, setPhase] = useState<LearnPhase>('sentence');
  const [completedCount, setCompletedCount] = useState(0); // 实际完成数（不含跳过）

  // 入参：生词本重练时传入 reviewWords
  const reviewWords = (location.state as { reviewWords?: Word[] })?.reviewWords;
  useEffect(() => {
    const store = useWordStore.getState();
    let words: Word[];
    let startIndex = 0;

    if (reviewWords && reviewWords.length > 0) {
      // 生词本重练模式
      words = reviewWords;
    } else {
      if (store.words.length === 0) {
        navigate('/', { replace: true });
        return;
      }
      store.initTodaySession();
      const updatedStore = useWordStore.getState();
      words = updatedStore.todayWords;
      if (words.length === 0) {
        navigate('/', { replace: true });
        return;
      }
      // 从当日日志恢复进度（按活跃词典过滤）
      const activeId = updatedStore.settings.activeDictionaryId;
      const todayLog = updatedStore.dailyLogs.find(
        (l) => l.date === getTodayStr() && (activeId ? l.dictionaryId === activeId : true)
      );
      startIndex = todayLog?.completedCount ?? 0;
      setCompletedCount(todayLog?.completedCount ?? 0);
    }

    setSessionWords(words);
    setCurrentIndex(startIndex);
    setPhase('sentence');
  }, [navigate, reviewWords]);

  if (!sessionWords) {
    return (
      <div className="min-h-dvh flex items-center justify-center" style={{ backgroundColor: 'var(--color-bg)' }}>
        <p className="font-body text-base" style={{ color: 'var(--color-muted)' }}>加载中...</p>
      </div>
    );
  }

  const words = sessionWords;
  const total = words.length;

  if (currentIndex >= total) {
    return (
      <div className="page-container flex flex-col items-center justify-center min-h-dvh gap-8">
        <div className="flex flex-col items-center gap-4 card w-full py-10">
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center"
            style={{ backgroundColor: 'var(--color-accent)' }}
          >
            <span className="font-display text-3xl" style={{ color: 'white' }}>
              &#10003;
            </span>
          </div>
          <h2 className="font-display text-2xl" style={{ color: 'var(--color-text)' }}>
            学习完成！
          </h2>
          <p className="font-body text-base text-center" style={{ color: 'var(--color-muted)' }}>
            今天共完成 {completedCount} 个单词
          </p>
        </div>
        <button onClick={() => navigate('/')} className="btn-primary w-full max-w-xs">
          返回首页
        </button>
      </div>
    );
  }

  const currentWord = words[currentIndex];

  const handleSentenceDone = () => {
    setPhase('fillblank');
  };

  const handleCorrect = () => {
    markWordCompleted(currentWord.id, true);
    setCompletedCount((c) => c + 1);
    goNext();
  };

  const handleWrong = () => {
    markWordCompleted(currentWord.id, false);
    setCompletedCount((c) => c + 1);
    goNext();
  };

  // 跳过：不计数，单词移到末尾下次再考
  const handleSkip = () => {
    if (!sessionWords) return;
    const next = [...sessionWords];
    const skipped = next.splice(currentIndex, 1)[0];
    next.push(skipped);
    setSessionWords(next);
    setPhase('sentence');
    // currentIndex 不变，现在指向原本下一个单词
  };

  const goNext = () => {
    setPhase('sentence');
    setCurrentIndex((prev) => prev + 1);
  };

  return (
    <div className="min-h-dvh flex flex-col" style={{ backgroundColor: 'var(--color-bg)' }}>
      <header className="flex items-center gap-3 px-4 py-3">
        <button onClick={() => navigate('/')} className="p-1 -ml-1">
          <ArrowLeft size={22} strokeWidth={1.75} style={{ color: 'var(--color-text)' }} />
        </button>
        <ProgressBar current={completedCount} total={total} />
      </header>

      <div className="flex-1 flex flex-col">
        {phase === 'sentence' ? (
          <SentenceMode word={currentWord} onNext={handleSentenceDone} />
        ) : (
          <FillBlankMode word={currentWord} onCorrect={handleCorrect} onWrong={handleWrong} onSkip={handleSkip} />
        )}
      </div>
    </div>
  );
}
