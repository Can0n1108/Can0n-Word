import { useEffect, useState } from 'react';
import { Plus, Upload, Trash2, FileJson, FileText, X, Pencil, Check } from 'lucide-react';
import { useWordStore } from '@/store/useWordStore';
import type { ImportWord } from '@/types';

export default function DictionaryPage() {
  const { loadData, dictionaries, words, addDictionary, deleteDictionary, renameDictionary } = useWordStore();
  const [showImport, setShowImport] = useState(false);
  const [importMode, setImportMode] = useState<'paste' | 'file'>('paste');
  const [pasteContent, setPasteContent] = useState('');
  const [dictName, setDictName] = useState('');
  const [error, setError] = useState('');
  const [selectedDict, setSelectedDict] = useState<string | null>(null);
  const [editingDictId, setEditingDictId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  useEffect(() => {
    loadData();
  }, [loadData]);

  const getWordCount = (dictId: string) => words.filter((w) => w.dictionaryId === dictId).length;

  const selectedWords = selectedDict
    ? words.filter((w) => w.dictionaryId === selectedDict)
    : [];

  const parseImportData = (text: string): ImportWord[] | null => {
    const trimmed = text.trim();
    if (!trimmed) return null;

    // Try JSON
    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        const data = JSON.parse(trimmed);
        const arr = Array.isArray(data) ? data : [data];
        return arr.map((item: Record<string, string>) => ({
          word: item.word || item.Word || '',
          translation: item.translation || item.Translation || '',
          sentence: item.sentence || item.Sentence || '',
          sentenceTranslation: item.sentenceTranslation || '',
          phoneticUS: item.phoneticUS || null,
          phoneticUK: item.phoneticUK || null,
          audioUS: item.audioUS || null,
          audioUK: item.audioUK || null,
        })).filter((w: ImportWord) => w.word && w.translation);
      } catch {
        // fall through to CSV
      }
    }

    // Try CSV
    const lines = trimmed.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) {
      // single line: maybe "word,translation,sentence" format with different separators
      const result = parseFlexLine(lines[0] || '');
      if (result) return result;
    }

    const header = lines[0].toLowerCase();
    if (header.includes('word') && header.includes('translation')) {
      const dataLines = lines.slice(1);
      const wordIdx = header.split(',').findIndex((h) => h.trim() === 'word');
      const transIdx = header.split(',').findIndex((h) => h.trim() === 'translation');
      const sentIdx = header.split(',').findIndex((h) => h.trim() === 'sentence');
      const sentTransIdx = header.split(',').findIndex((h) => h.trim() === 'sentencetranslation');
      const phUSIdx = header.split(',').findIndex((h) => h.trim() === 'phoneticus');
      const phUKIdx = header.split(',').findIndex((h) => h.trim() === 'phoneticuk');
      const auUSIdx = header.split(',').findIndex((h) => h.trim() === 'audious');
      const auUKIdx = header.split(',').findIndex((h) => h.trim() === 'audiouk');
      return dataLines.map((line) => {
        const parts = parseCSVLine(line);
        return {
          word: parts[wordIdx] || '',
          translation: parts[transIdx] || '',
          sentence: sentIdx >= 0 ? (parts[sentIdx] || '') : '',
          sentenceTranslation: sentTransIdx >= 0 ? (parts[sentTransIdx] || '') : '',
          phoneticUS: phUSIdx >= 0 ? (parts[phUSIdx] || null) : null,
          phoneticUK: phUKIdx >= 0 ? (parts[phUKIdx] || null) : null,
          audioUS: auUSIdx >= 0 ? (parts[auUSIdx] || null) : null,
          audioUK: auUKIdx >= 0 ? (parts[auUKIdx] || null) : null,
        };
      }).filter((w) => w.word && w.translation);
    }

    return null;
  };

  const parseFlexLine = (line: string): ImportWord[] | null => {
    // Try different separators
    const parts = line.includes('\t') ? line.split('\t') :
      line.includes(';') ? line.split(';') :
      line.split(',');

    if (parts.length >= 2) {
      return [{
        word: parts[0].trim(),
        translation: parts[1].trim(),
        sentence: parts[2]?.trim() || '',
      }];
    }
    return null;
  };

  const parseCSVLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (const ch of line) {
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = reader.result as string;
      setPasteContent(text);
    };
    reader.readAsText(file);
  };

  const handleImport = () => {
    setError('');
    if (!dictName.trim()) {
      setError('请先为词典命名');
      return;
    }
    const parsed = parseImportData(pasteContent);
    if (!parsed || parsed.length === 0) {
      setError('无法解析内容，请检查格式（支持 JSON 数组和 CSV）');
      return;
    }
    addDictionary(dictName.trim(), parsed);
    setShowImport(false);
    setPasteContent('');
    setDictName('');
    setError('');
  };

  const handleDelete = (id: string) => {
    if (confirm('确定要删除这个词典及其所有单词吗？')) {
      deleteDictionary(id);
      if (selectedDict === id) setSelectedDict(null);
    }
  };

  const handleStartRename = (id: string, currentName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingDictId(id);
    setEditName(currentName);
  };

  const handleConfirmRename = (id: string) => {
    const name = editName.trim();
    if (name) {
      renameDictionary(id, name);
    }
    setEditingDictId(null);
    setEditName('');
  };

  const handleCancelRename = () => {
    setEditingDictId(null);
    setEditName('');
  };

  return (
    <div className="page-container flex flex-col gap-4">
      <header className="flex items-center justify-between pt-2">
        <h1 className="font-display text-2xl" style={{ color: 'var(--color-text)' }}>
          词典管理
        </h1>
        <button
          onClick={() => setShowImport(true)}
          className="btn-primary text-sm flex items-center gap-1.5 px-4 py-2"
        >
          <Plus size={16} />
          导入
        </button>
      </header>

      {/* 词典列表 */}
      {dictionaries.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 py-10 mt-8">
          <FileJson size={40} strokeWidth={1.5} style={{ color: 'var(--color-muted)' }} />
          <p className="font-body text-base" style={{ color: 'var(--color-muted)' }}>
            还没有词典
          </p>
          <p className="font-body text-sm text-center" style={{ color: 'var(--color-muted)' }}>
            支持导入 JSON 或 CSV 格式的词典文件
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {dictionaries.map((dict) => (
            <div
              key={dict.id}
              className="card flex items-center gap-3 cursor-pointer group"
              onClick={() => setSelectedDict(selectedDict === dict.id ? null : dict.id)}
            >
              <FileText size={20} strokeWidth={1.5} style={{ color: 'var(--color-accent)' }} />
              <div className="flex-1 min-w-0">
                {editingDictId === dict.id ? (
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="flex-1 font-body font-medium text-sm px-2 py-1 rounded-lg border outline-none"
                      style={{
                        borderColor: 'var(--color-accent)',
                        backgroundColor: 'var(--color-bg)',
                        color: 'var(--color-text)',
                      }}
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleConfirmRename(dict.id);
                        if (e.key === 'Escape') handleCancelRename();
                      }}
                    />
                    <button
                      onClick={() => handleConfirmRename(dict.id)}
                      className="p-1.5 rounded-lg"
                      style={{ color: 'var(--color-accent)' }}
                    >
                      <Check size={16} />
                    </button>
                    <button
                      onClick={handleCancelRename}
                      className="p-1.5 rounded-lg"
                      style={{ color: 'var(--color-muted)' }}
                    >
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <span className="font-body font-medium" style={{ color: 'var(--color-text)' }}>
                    {dict.name}
                  </span>
                )}
                <span className="font-sans text-xs ml-2" style={{ color: 'var(--color-muted)' }}>
                  {getWordCount(dict.id)} 词
                </span>
              </div>
              {editingDictId !== dict.id && (
                <button
                  onClick={(e) => handleStartRename(dict.id, dict.name, e)}
                  className="p-2 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                  style={{ color: 'var(--color-muted)' }}
                >
                  <Pencil size={14} />
                </button>
              )}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleDelete(dict.id);
                }}
                className="p-2 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                style={{ color: 'var(--color-muted)' }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 词典详情 */}
      {selectedDict && selectedWords.length > 0 && (
        <div className="flex flex-col gap-2 mt-2">
          <h2 className="font-sans text-sm font-medium" style={{ color: 'var(--color-muted)' }}>
            词表预览 ({selectedWords.length} 词)
          </h2>
          <div className="max-h-64 overflow-y-auto flex flex-col gap-1">
            {selectedWords.map((w) => (
              <div
                key={w.id}
                className="flex items-center gap-2 p-2 rounded-lg text-sm"
                style={{ backgroundColor: 'var(--color-card)' }}
              >
                <span className="font-display font-bold" style={{ color: 'var(--color-text)' }}>
                  {w.word}
                </span>
                <span className="font-body" style={{ color: 'var(--color-muted)' }}>
                  {w.translation}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 导入弹窗 */}
      {showImport && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
          onClick={() => setShowImport(false)}
        >
          <div
            className="absolute inset-0 bg-black/30 backdrop-blur-sm"
          />
          <div
            className="relative w-full max-w-md rounded-t-2xl sm:rounded-2xl p-6 flex flex-col gap-4 max-h-[85dvh] overflow-y-auto"
            style={{ backgroundColor: 'var(--color-bg)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl" style={{ color: 'var(--color-text)' }}>
                导入词典
              </h2>
              <button onClick={() => setShowImport(false)} className="p-1">
                <X size={22} strokeWidth={1.5} style={{ color: 'var(--color-muted)' }} />
              </button>
            </div>

            {/* 词典名称 */}
            <input
              type="text"
              value={dictName}
              onChange={(e) => setDictName(e.target.value)}
              placeholder="为词典命名（必填）"
              className="w-full font-body px-4 py-3 rounded-xl border outline-none"
              style={{
                borderColor: 'var(--color-border)',
                backgroundColor: 'var(--color-card)',
              }}
            />

            {/* 导入方式 */}
            <div className="flex gap-2">
              {(['paste', 'file'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setImportMode(mode)}
                  className={`flex-1 font-sans text-sm py-2 rounded-lg transition-colors ${
                    importMode === mode ? '' : ''
                  }`}
                  style={{
                    backgroundColor: importMode === mode ? 'var(--color-accent)' : 'var(--color-card)',
                    color: importMode === mode ? 'white' : 'var(--color-text)',
                  }}
                >
                  {mode === 'paste' ? '粘贴内容' : '上传文件'}
                </button>
              ))}
            </div>

            {importMode === 'paste' ? (
              <textarea
                value={pasteContent}
                onChange={(e) => setPasteContent(e.target.value)}
                placeholder={`粘贴 JSON 或 CSV 内容...\n\nJSON 格式：\n[{"word":"hello","translation":"你好","sentence":"Hello world!"}]\n\nCSV 格式：\nword,translation,sentence\nhello,你好,Hello world!`}
                rows={8}
                className="w-full font-body text-sm p-4 rounded-xl border outline-none resize-none"
                style={{
                  borderColor: 'var(--color-border)',
                  backgroundColor: 'var(--color-card)',
                }}
              />
            ) : (
              <label
                className="flex flex-col items-center gap-3 py-10 rounded-xl border-2 border-dashed cursor-pointer transition-colors"
                style={{
                  borderColor: 'var(--color-border)',
                  backgroundColor: 'var(--color-card)',
                }}
              >
                <Upload size={28} strokeWidth={1.5} style={{ color: 'var(--color-muted)' }} />
                <span className="font-body text-sm" style={{ color: 'var(--color-muted)' }}>
                  {pasteContent ? '已选择文件' : '点击上传 JSON/CSV/TXT 文件'}
                </span>
                <input
                  type="file"
                  accept=".json,.csv,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            )}

            {error && (
              <p className="font-body text-sm" style={{ color: 'var(--color-error)' }}>
                {error}
              </p>
            )}

            <button
              onClick={handleImport}
              disabled={!pasteContent.trim() || !dictName.trim()}
              className="btn-primary w-full"
            >
              确认导入
            </button>

            {/* 格式说明 */}
            <div className="text-xs font-sans" style={{ color: 'var(--color-muted)' }}>
              <p className="font-medium mb-1">支持格式：</p>
              <p>JSON：[{'{'} "word": "...", "translation": "...", "sentence": "..." {'}'}]</p>
              <p>CSV：word,translation,sentence 为表头的三列</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
