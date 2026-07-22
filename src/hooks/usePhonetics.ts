import { useState, useEffect } from 'react';
import { fetchPhonetics, pronounceWord } from '@/utils/pronunciation';
import { useWordStore } from '@/store/useWordStore';
import type { PhoneticsCache } from '@/types';

export function usePhonetics(word: string, wordId?: string) {
  const [phonetics, setPhonetics] = useState<PhoneticsCache | null>(null);
  const [loading, setLoading] = useState(false);
  const updateWord = useWordStore((s) => s.updateWord);

  useEffect(() => {
    if (!word) return;

    // 1. 优先从 store 读取最新数据（可能已被 syncAllPartOfSpeech 更新）
    const state = useWordStore.getState();
    const stored = wordId ? state.words.find((w) => w.id === wordId) : null;
    if (stored?.phoneticUS || stored?.phoneticUK) {
      setPhonetics({
        phoneticUS: stored.phoneticUS ?? null,
        phoneticUK: stored.phoneticUK ?? null,
        audioUS: null,
        audioUK: null,
        partOfSpeech: stored.partOfSpeech ?? null,
        fetchedAt: Date.now(),
      });
      return;
    }

    // 2. API 请求（fetchPhonetics 内部有 localStorage 缓存防重）
    let cancelled = false;
    setLoading(true);

    fetchPhonetics(word).then((data) => {
      if (cancelled) return;
      setPhonetics(data);
      setLoading(false);

      // 3. 回写到 Word 对象持久化
      if (wordId && (data.phoneticUS || data.phoneticUK || data.partOfSpeech)) {
        const state2 = useWordStore.getState();
        const cur = wordId ? state2.words.find((w) => w.id === wordId) : null;
        const patch: Record<string, string> = {};
        if (data.phoneticUS && !cur?.phoneticUS) patch.phoneticUS = data.phoneticUS;
        if (data.phoneticUK && !cur?.phoneticUK) patch.phoneticUK = data.phoneticUK;
        if (data.partOfSpeech && !cur?.partOfSpeech) patch.partOfSpeech = data.partOfSpeech;
        if (Object.keys(patch).length > 0) {
          updateWord(wordId, patch);
        }
      }
    }).catch(() => {
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [word, wordId, updateWord]);

  const playUS = () => {
    pronounceWord(word, 'US', phonetics?.audioUS ?? null);
  };

  const playUK = () => {
    pronounceWord(word, 'UK', phonetics?.audioUK ?? null);
  };

  return { phonetics, loading, playUS, playUK };
}
