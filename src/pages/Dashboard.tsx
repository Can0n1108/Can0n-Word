import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, ChevronDown } from 'lucide-react';
import { useWordStore } from '@/store/useWordStore';
import { getTodayStr } from '@/utils/wordSelector';
import ProgressRing from '@/components/ProgressRing';
import CalendarHeatmap from '@/components/CalendarHeatmap';
import StatsCards from '@/components/StatsCards';

export default function DashboardPage() {
  const navigate = useNavigate();
  const syncAllPartOfSpeech = useWordStore((s) => s.syncAllPartOfSpeech);
  const {
    loadData,
    dailyLogs,
    isTodayComplete,
    getLearnedDays,
    getMasteredCount,
    getWrongWords,
    loadBuiltinDict,
    setActiveDictionary,
  } = useWordStore();

  const words = useWordStore((s) => s.words);
  const dictionaries = useWordStore((s) => s.dictionaries);
  const settings = useWordStore((s) => s.settings);
  const syncedRef = useRef(false);

  useEffect(() => {
    loadData();
    loadBuiltinDict();
    if (!syncedRef.current) {
      syncedRef.current = true;
      syncAllPartOfSpeech();
    }
  }, [loadData, syncAllPartOfSpeech, loadBuiltinDict]);

  const activeId = settings.activeDictionaryId;
  const activeDict = dictionaries.find((d) => d.id === activeId);
  const [dictMenuOpen, setDictMenuOpen] = useState(false);

  // 今日进度（按活跃词典）
  const todayLog = dailyLogs.find(
    (l) => l.date === getTodayStr() && (activeId ? l.dictionaryId === activeId : true)
  );
  const completed = todayLog?.completedCount ?? 0;
  const total = todayLog?.totalCount ?? settings.dailyQuota;
  const complete = isTodayComplete();
  const mastered = getMasteredCount();
  const wrongCount = getWrongWords().length;
  const learnedDays = getLearnedDays();
  const activeWords = activeId ? words.filter((w) => w.dictionaryId === activeId) : words;
  const hasWords = words.length > 0;

  const handleStart = () => {
    navigate('/learn');
  };

  return (
    <div className="page-container flex flex-col gap-6">
      {/* 头部 */}
      <header className="flex items-center justify-between pt-2">
        <h1 className="font-display text-2xl" style={{ color: 'var(--color-text)' }}>
          CanWord
        </h1>
        <span className="font-sans text-xs" style={{ color: 'var(--color-muted)' }}>
          {new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' })}
        </span>
      </header>

      {/* 词典切换器 — 下拉列表 */}
      {dictionaries.length > 0 && (
        <div className="relative">
          <button
            onClick={() => setDictMenuOpen(!dictMenuOpen)}
            className="card flex items-center justify-between w-full text-left"
          >
            <div className="flex flex-col gap-0.5">
              <span className="font-body text-sm" style={{ color: 'var(--color-text)' }}>
                {activeDict ? activeDict.name : '选择词典'}
              </span>
              <span className="font-sans text-xs" style={{ color: 'var(--color-muted)' }}>
                {activeDict ? `${activeWords.length} 个单词` : `${dictionaries.length} 本词典`}
              </span>
            </div>
            <ChevronDown
              size={18}
              strokeWidth={1.5}
              style={{
                color: 'var(--color-muted)',
                transform: dictMenuOpen ? 'rotate(180deg)' : 'none',
                transition: 'transform 0.2s',
              }}
            />
          </button>

          {dictMenuOpen && (
            <div
              className="absolute top-full left-0 right-0 mt-1 z-30 rounded-xl overflow-hidden shadow-lg border"
              style={{
                backgroundColor: 'var(--color-card)',
                borderColor: 'var(--color-border)',
              }}
            >
              {dictionaries.map((d) => {
                const wordCount = words.filter((w) => w.dictionaryId === d.id).length;
                const dictProgress = dailyLogs.find(
                  (l) => l.date === getTodayStr() && l.dictionaryId === d.id
                );
                const progressText = dictProgress
                  ? `${dictProgress.completedCount}/${dictProgress.totalCount}`
                  : '';
                const isActive = activeId === d.id;
                return (
                  <button
                    key={d.id}
                    onClick={() => {
                      setActiveDictionary(d.id);
                      setDictMenuOpen(false);
                    }}
                    className="flex items-center justify-between w-full px-4 py-3 font-body text-sm transition-colors"
                    style={{
                      backgroundColor: isActive ? 'var(--color-accent)' : 'transparent',
                      color: isActive ? 'white' : 'var(--color-text)',
                    }}
                  >
                    <div className="flex flex-col items-start gap-0.5">
                      <span>{d.name}</span>
                      <span
                        className="font-sans text-xs"
                        style={{ color: isActive ? 'rgba(255,255,255,0.7)' : 'var(--color-muted)' }}
                      >
                        {wordCount} 个单词
                      </span>
                    </div>
                    {progressText && (
                      <span
                        className="font-sans text-xs"
                        style={{ color: isActive ? 'rgba(255,255,255,0.7)' : 'var(--color-muted)' }}
                      >
                        {progressText}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 进度环 */}
      {hasWords && (
        <div className="flex justify-center">
          <ProgressRing completed={completed} total={total || settings.dailyQuota} />
        </div>
      )}

      {/* 无数据引导 */}
      {!hasWords && (
        <div className="card flex flex-col items-center gap-4 py-10">
          <p className="font-body text-lg text-center" style={{ color: 'var(--color-muted)' }}>
            还没有导入词典
          </p>
          <p className="font-body text-sm text-center" style={{ color: 'var(--color-muted)' }}>
            先去词典页面导入你的第一本词典吧
          </p>
          <button onClick={() => navigate('/dictionaries')} className="btn-primary">
            去导入词典
          </button>
        </div>
      )}

      {/* 当前词典信息 */}
      {activeDict && (
        <div className="text-center">
          <p className="font-sans text-xs" style={{ color: 'var(--color-muted)' }}>
            当前词典：{activeDict.name}（{activeWords.length} 个单词）
          </p>
        </div>
      )}

      {/* 今日状态 */}
      {hasWords && (
        <div className="text-center">
          {complete ? (
            <div className="card py-5">
              <p className="font-display text-xl mb-1" style={{ color: 'var(--color-accent)' }}>
                今日已完成！
              </p>
              <p className="font-body text-sm" style={{ color: 'var(--color-muted)' }}>
                共完成 {completed} 个单词，明天继续加油
              </p>
            </div>
          ) : todayLog ? (
            <button onClick={handleStart} className="btn-primary w-full max-w-xs mx-auto text-lg flex items-center justify-center gap-2">
              <Play size={20} />
              继续学习
            </button>
          ) : activeWords.length === 0 ? (
            <div className="card py-5">
              <p className="font-body text-sm" style={{ color: 'var(--color-muted)' }}>
                该词典中没有单词
              </p>
            </div>
          ) : (
            <button onClick={handleStart} className="btn-primary w-full max-w-xs mx-auto text-lg flex items-center justify-center gap-2">
              <Play size={20} />
              开始今日学习
            </button>
          )}
        </div>
      )}

      {/* 统计卡片 */}
      {hasWords && (
        <StatsCards days={learnedDays} mastered={mastered} total={activeWords.length} wrong={wrongCount} />
      )}

      {/* 学习日历 */}
      {hasWords && (
        <div className="flex flex-col gap-3">
          <h2 className="font-sans text-sm font-medium" style={{ color: 'var(--color-muted)' }}>
            学习日历
          </h2>
          <CalendarHeatmap logs={dailyLogs} />
        </div>
      )}
    </div>
  );
}
