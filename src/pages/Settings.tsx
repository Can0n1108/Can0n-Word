import { useEffect, useState } from 'react';
import { Download, Upload, Trash2, Volume2, VolumeX, User } from 'lucide-react';
import { useWordStore } from '@/store/useWordStore';

export default function SettingsPage() {
  const { loadData, settings, updateSettings, exportData, importData, clearData } = useWordStore();
  const [quota, setQuota] = useState(settings.dailyQuota);
  const [userName, setUserName] = useState(settings.userName);
  const [importError, setImportError] = useState('');
  const [importSuccess, setImportSuccess] = useState('');

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    setQuota(settings.dailyQuota);
    setUserName(settings.userName);
  }, [settings]);

  const handleQuotaChange = (value: number) => {
    const clamped = Math.max(1, Math.min(200, value));
    setQuota(clamped);
    updateSettings({ dailyQuota: clamped });
  };

  const handleUserNameChange = (name: string) => {
    setUserName(name);
    updateSettings({ userName: name });
  };

  const handleAutoSpeakToggle = () => {
    updateSettings({ autoSpeak: !settings.autoSpeak });
  };

  const [exportMsg, setExportMsg] = useState('');
  const [exportText, setExportText] = useState(''); // 导出失败时展示文本区

  const handleExport = async () => {
    setExportMsg('');
    setExportText('');
    const json = exportData();
    const baseName = settings.userName?.trim() || 'canword';
    const filename = `${baseName}_backup.json`;

    // 1. Android: 弹出系统文件保存对话框，让用户选择路径
    const nativeTTS = (window as any).NativeTTS;
    if (nativeTTS?.saveFileDialog) {
      const callbackId = 'sfd_' + Date.now();
      (window as any).__nativeSaveResolve = (id: string, ok: boolean) => {
        if (id !== callbackId) return;
        (window as any).__nativeSaveResolve = undefined;
        if (ok) {
          setExportMsg('导出成功');
        }
        // 用户取消则不提示
      };
      nativeTTS.saveFileDialog(filename, json, callbackId);
      return;
    }

    // 2. Android 降级：静默保存到 Downloads
    if (nativeTTS?.saveToFile) {
      const callbackId = 'sav_' + Date.now();
      (window as any).__nativeSaveResolve = (id: string, ok: string) => {
        if (id !== callbackId) return;
        (window as any).__nativeSaveResolve = undefined;
        if (ok === 'true') {
          setExportMsg(`已保存到 Downloads/${filename}`);
        } else {
          setExportText(json);
        }
      };
      nativeTTS.saveToFile(filename, json, callbackId);
      return;
    }

    // 3. 弹出分享面板
    if (navigator.share && navigator.canShare) {
      const blob = new Blob([json], { type: 'application/json' });
      const file = new File([blob], filename, { type: 'application/json' });
      const shareData = { files: [file], title: '导出数据' };
      if (navigator.canShare(shareData)) {
        try {
          await navigator.share(shareData);
          setExportMsg('导出成功');
          return;
        } catch {
          // 用户取消或分享失败，继续走后续方案
        }
      }
    }

    // 4. Web: 剪贴板
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(json).then(() => {
        setExportMsg('已复制到剪贴板');
      }).catch(() => {
        setExportText(json);
      });
      return;
    }

    // 5. 桌面端：<a download>
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setExportMsg('导出成功');
    } catch {
      setExportText(json);
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    setImportSuccess('');
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const text = ev.target?.result as string;
        const ok = importData(text);
        if (ok) {
          setImportSuccess('数据导入成功！');
          loadData();
        } else {
          setImportError('文件格式不正确');
        }
      } catch {
        setImportError('文件读取失败');
      }
    };
    reader.onerror = () => setImportError('文件读取失败');
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleClearAll = () => {
    if (confirm('确定要清除所有数据吗？此操作不可恢复！')) {
      clearData();
      setImportSuccess('数据已清除');
    }
  };

  return (
    <div className="page-container flex flex-col gap-6">
      <header className="flex items-center justify-between pt-2">
        <h1 className="font-display text-2xl" style={{ color: 'var(--color-text)' }}>
          设置
        </h1>
      </header>

      {/* 用户名 */}
      <section className="flex flex-col gap-3">
        <h2 className="font-sans text-sm font-medium" style={{ color: 'var(--color-muted)' }}>
          个人信息
        </h2>
        <div className="card flex items-center justify-between">
          <div className="flex items-center gap-2">
            <User size={20} strokeWidth={1.5} style={{ color: 'var(--color-accent)' }} />
            <span className="font-body text-sm" style={{ color: 'var(--color-text)' }}>
              用户名
            </span>
          </div>
          <input
            type="text"
            value={userName}
            onChange={(e) => handleUserNameChange(e.target.value)}
            placeholder="你的名字"
            className="font-sans text-sm p-2 rounded-lg border outline-none w-36 text-right"
            style={{
              borderColor: 'var(--color-border)',
              backgroundColor: 'var(--color-card)',
              color: 'var(--color-text)',
            }}
            onFocus={(e) => (e.target.style.borderColor = 'var(--color-accent)')}
            onBlur={(e) => (e.target.style.borderColor = 'var(--color-border)')}
          />
        </div>
      </section>

      {/* 每日学习量 */}
      <section className="flex flex-col gap-3">
        <h2 className="font-sans text-sm font-medium" style={{ color: 'var(--color-muted)' }}>
          学习设置
        </h2>
        <div className="card flex items-center justify-between">
          <span className="font-body text-sm" style={{ color: 'var(--color-text)' }}>
            每日学习量
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleQuotaChange(quota - 5)}
              className="px-3 py-1 rounded-lg font-sans text-sm"
              style={{ backgroundColor: 'var(--color-card)', color: 'var(--color-text)' }}
            >
              -5
            </button>
            <span
              className="font-display text-lg w-10 text-center"
              style={{ color: 'var(--color-text)' }}
            >
              {quota}
            </span>
            <button
              onClick={() => handleQuotaChange(quota + 5)}
              className="px-3 py-1 rounded-lg font-sans text-sm"
              style={{ backgroundColor: 'var(--color-card)', color: 'var(--color-text)' }}
            >
              +5
            </button>
          </div>
        </div>

        {/* 英美发音 */}
        <div className="card flex items-center justify-between">
          <span className="font-body text-sm" style={{ color: 'var(--color-text)' }}>
            发音偏好
          </span>
          <div className="flex gap-1">
            <button
              onClick={() => updateSettings({ pronunciationAccent: 'US' })}
              className="px-3 py-1.5 rounded-lg font-body text-sm transition-colors"
              style={{
                backgroundColor:
                  settings.pronunciationAccent === 'US' ? 'var(--color-accent)' : 'var(--color-card)',
                color: settings.pronunciationAccent === 'US' ? 'white' : 'var(--color-text)',
              }}
            >
              🇺🇸 美式
            </button>
            <button
              onClick={() => updateSettings({ pronunciationAccent: 'UK' })}
              className="px-3 py-1.5 rounded-lg font-body text-sm transition-colors"
              style={{
                backgroundColor:
                  settings.pronunciationAccent === 'UK' ? 'var(--color-accent)' : 'var(--color-card)',
                color: settings.pronunciationAccent === 'UK' ? 'white' : 'var(--color-text)',
              }}
            >
              🇬🇧 英式
            </button>
          </div>
        </div>

        {/* 自动朗读 */}
        <div className="card flex items-center justify-between">
          <div className="flex items-center gap-2">
            {settings.autoSpeak ? (
              <Volume2 size={20} strokeWidth={1.5} style={{ color: 'var(--color-accent)' }} />
            ) : (
              <VolumeX size={20} strokeWidth={1.5} style={{ color: 'var(--color-muted)' }} />
            )}
            <span className="font-body text-sm" style={{ color: 'var(--color-text)' }}>
              自动朗读
            </span>
          </div>
          <button
            onClick={handleAutoSpeakToggle}
            className="px-3 py-1.5 rounded-lg font-body text-sm"
            style={{
              backgroundColor: settings.autoSpeak ? 'var(--color-accent)' : 'var(--color-card)',
              color: settings.autoSpeak ? 'white' : 'var(--color-text)',
            }}
          >
            {settings.autoSpeak ? '关闭' : '开启'}
          </button>
        </div>
      </section>

      {/* 数据管理 */}
      <section className="flex flex-col gap-3">
        <h2 className="font-sans text-sm font-medium" style={{ color: 'var(--color-muted)' }}>
          数据管理
        </h2>

        {/* 导出 */}
        <button
          onClick={handleExport}
          className="card flex items-center gap-3 w-full text-left"
        >
          <Download size={20} strokeWidth={1.5} style={{ color: 'var(--color-accent)' }} />
          <div>
            <p className="font-body text-sm" style={{ color: 'var(--color-text)' }}>
              导出数据
            </p>
            <p className="font-sans text-xs" style={{ color: 'var(--color-muted)' }}>
              备份为 JSON 文件
            </p>
          </div>
        </button>

        {/* 导入 */}
        <label className="card flex items-center gap-3 w-full cursor-pointer">
          <Upload size={20} strokeWidth={1.5} style={{ color: 'var(--color-gold)' }} />
          <div>
            <p className="font-body text-sm" style={{ color: 'var(--color-text)' }}>
              导入数据
            </p>
            <p className="font-sans text-xs" style={{ color: 'var(--color-muted)' }}>
              选择之前导出的 JSON 文件
            </p>
          </div>
          <input
            type="file"
            accept=".json"
            onChange={handleImportFile}
            className="hidden"
          />
        </label>

        {exportMsg && (
          <p className="font-sans text-xs" style={{ color: 'var(--color-accent)' }}>
            {exportMsg}
          </p>
        )}
        {exportText && (
          <div className="card flex flex-col gap-2">
            <p className="font-sans text-xs" style={{ color: 'var(--color-muted)' }}>
              长按下方文本全选复制：
            </p>
            <textarea
              readOnly
              value={exportText}
              className="w-full h-32 font-mono text-xs p-2 rounded-lg border resize-none"
              style={{
                borderColor: 'var(--color-border)',
                backgroundColor: 'var(--color-bg)',
                color: 'var(--color-text)',
              }}
              onFocus={(e) => e.target.select()}
            />
            <button
              onClick={() => setExportText('')}
              className="self-end font-sans text-xs px-3 py-1 rounded-lg"
              style={{ color: 'var(--color-muted)', backgroundColor: 'var(--color-card)' }}
            >
              关闭
            </button>
          </div>
        )}
        {importError && (
          <p className="font-sans text-xs" style={{ color: 'var(--color-error)' }}>
            {importError}
          </p>
        )}
        {importSuccess && (
          <p className="font-sans text-xs" style={{ color: 'var(--color-accent)' }}>
            {importSuccess}
          </p>
        )}

        {/* 清除数据 */}
        <button
          onClick={handleClearAll}
          className="card flex items-center gap-3 w-full text-left"
        >
          <Trash2 size={20} strokeWidth={1.5} style={{ color: 'var(--color-error)' }} />
          <div>
            <p className="font-body text-sm" style={{ color: 'var(--color-error)' }}>
              清除所有数据
            </p>
            <p className="font-sans text-xs" style={{ color: 'var(--color-muted)' }}>
              删除所有词典和进度
            </p>
          </div>
        </button>
      </section>
    </div>
  );
}
