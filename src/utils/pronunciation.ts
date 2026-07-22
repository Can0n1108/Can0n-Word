import type { PhoneticsCache } from '@/types';

const PHONETICS_PREFIX = 'word_phonetics_';
const CACHE_TTL = 30 * 24 * 60 * 60 * 1000; // 30 天

function getCacheKey(word: string): string {
  return PHONETICS_PREFIX + word.toLowerCase();
}

function getCached(word: string): PhoneticsCache | null {
  try {
    const raw = localStorage.getItem(getCacheKey(word));
    if (!raw) return null;
    const cache = JSON.parse(raw) as PhoneticsCache;
    if (Date.now() - cache.fetchedAt > CACHE_TTL) {
      localStorage.removeItem(getCacheKey(word));
      return null;
    }
    return cache;
  } catch {
    return null;
  }
}

function setCache(word: string, data: PhoneticsCache): void {
  try {
    localStorage.setItem(getCacheKey(word), JSON.stringify(data));
  } catch {
    // ignore
  }
}

async function tryFetch(url: string, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

function parsePhonetics(data: unknown): PhoneticsCache {
  const empty: PhoneticsCache = {
    phoneticUS: null,
    phoneticUK: null,
    audioUS: null,
    audioUK: null,
    partOfSpeech: null,
    fetchedAt: Date.now(),
  };

  if (!Array.isArray(data) || data.length === 0) return empty;

  const phonetics = (data[0] as any)?.phonetics || [];
  let phoneticUS: string | null = null;
  let phoneticUK: string | null = null;
  let audioUS: string | null = null;
  let audioUK: string | null = null;

  for (const p of phonetics) {
    const audio = p.audio || '';
    const text = p.text || '';

    const isUS =
      audio.includes('-us.') ||
      audio.includes('-us_') ||
      (audio.includes('us') && !audio.includes('uk')) ||
      p.text?.includes('US');
    const isUK =
      audio.includes('-uk.') ||
      audio.includes('-gb.') ||
      (audio.includes('uk') && !audio.includes('us')) ||
      p.text?.includes('UK');

    if (isUS) {
      if (!phoneticUS) phoneticUS = text;
      if (!audioUS && audio) audioUS = audio;
    } else if (isUK) {
      if (!phoneticUK) phoneticUK = text;
      if (!audioUK && audio) audioUK = audio;
    } else {
      if (!phoneticUK) {
        phoneticUK = text;
        if (audio && !audioUK) audioUK = audio;
      } else if (!phoneticUS) {
        phoneticUS = text;
        if (audio && !audioUS) audioUS = audio;
      }
    }
  }

  if (!phoneticUK && phoneticUS) phoneticUK = phoneticUS;
  if (!phoneticUS && phoneticUK) phoneticUS = phoneticUK;

  let partOfSpeech: string | null = null;
  const meanings = (data[0] as any)?.meanings || [];
  for (const m of meanings) {
    if (m.partOfSpeech) { partOfSpeech = m.partOfSpeech; break; }
  }

  return {
    phoneticUS,
    phoneticUK,
    audioUS,
    audioUK,
    partOfSpeech,
    fetchedAt: Date.now(),
  };
}

export async function fetchPhonetics(word: string): Promise<PhoneticsCache> {
  const cached = getCached(word);
  if (cached) return cached;

  const empty: PhoneticsCache = {
    phoneticUS: null,
    phoneticUK: null,
    audioUS: null,
    audioUK: null,
    partOfSpeech: null,
    fetchedAt: Date.now(),
  };

  const encoded = encodeURIComponent(word);
  const urls = [
    `https://api.dictionaryapi.dev/api/v2/entries/en/${encoded}`,
    `https://api.dictionaryapi.dev/api/v2/entries/en_GB/${encoded}`,
  ];

  for (const url of urls) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        if (attempt > 0) {
          await new Promise((r) => setTimeout(r, 1000));
        }
        const res = await tryFetch(url, 6000);
        if (!res.ok) continue;
        const data = await res.json();
        const result = parsePhonetics(data);
        if (result.phoneticUS || result.phoneticUK) {
          setCache(word, result);
          return result;
        }
      } catch {
        // try next attempt or next URL
      }
    }
  }

  // Cache the empty result too, to avoid repeated failed requests
  setCache(word, empty);
  return empty;
}

// 追踪当前播放的音频，避免重复叠加
let currentAudio: HTMLAudioElement | null = null;
function stopCurrentAudio(): void {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
}

export function playAudio(url: string): void {
  stopCurrentAudio();
  const audio = new Audio(url);
  currentAudio = audio;
  audio.onended = () => { if (currentAudio === audio) currentAudio = null; };
  audio.play().catch(() => { if (currentAudio === audio) currentAudio = null; });
}

// --- TTS ---
// Android: 通过 MainActivity 的原生 TextToSpeech 引擎
// Web/Browser: 回退到 Web Speech API

interface NativeTTSBridge {
  speak(text: string, lang: string, callbackId: string): void;
  stop(): void;
  fetchAudio(url: string, callbackId: string): void;
  ttsBaidu(text: string, callbackId: string): void;
  saveToFile(filename: string, content: string, callbackId: string): void;
  saveFileDialog(filename: string, content: string, callbackId: string): void;
}
declare global {
  interface Window {
    NativeTTS?: NativeTTSBridge;
    __nativeTTSResolve?: (id: string) => void;
    __nativeFetchResolve?: (id: string, base64: string | null) => void;
  }
}

// --- 获取本地音频路径（打包在 APK assets 中）---
function getLocalAudioPath(word: string, accent: 'US' | 'UK'): string {
  const prefix = accent === 'US' ? 'us' : 'uk';
  return `file:///android_asset/audio/${prefix}_${word}.mp3`;
}

// --- 原生 TTS（用于长句子朗读）---
function nativeSpeak(text: string, accent: 'US' | 'UK'): Promise<void> {
  return new Promise((resolve) => {
    const tts = window.NativeTTS;
    if (!tts?.speak) { resolve(); return; }

    const lang = accent === 'US' ? 'en-US' : 'en-GB';
    const callbackId = 'ntv_' + Date.now() + '_' + Math.random().toString(36).slice(2);
    let resolved = false;
    const done = () => {
      if (!resolved) {
        resolved = true;
        window.__nativeTTSResolve = undefined;
        resolve();
      }
    };
    const timeout = setTimeout(done, 15000); // 句子较长，给 15 秒

    const originalResolve = window.__nativeTTSResolve;
    window.__nativeTTSResolve = (id: string) => {
      if (id === callbackId) {
        clearTimeout(timeout);
        window.__nativeTTSResolve = originalResolve;
        done();
      } else if (originalResolve) {
        originalResolve(id);
      }
    };

    try {
      tts.speak(text, lang, callbackId);
    } catch {
      clearTimeout(timeout);
      window.__nativeTTSResolve = originalResolve;
      done();
    }
  });
}

// --- 百度翻译 TTS（用于长句子朗读，国内可用，无需注册）---
function baiduTTS(text: string): Promise<void> {
  return new Promise((resolve) => {
    stopCurrentAudio();
    const tts = window.NativeTTS;
    if (!tts?.ttsBaidu) { resolve(); return; }

    const callbackId = 'bd_' + Date.now() + '_' + Math.random().toString(36).slice(2);

    const timeout = setTimeout(() => {
      window.__nativeFetchResolve = undefined;
      resolve();
    }, 15000);

    window.__nativeFetchResolve = (id: string, base64: string | null) => {
      if (id !== callbackId) return;
      clearTimeout(timeout);
      window.__nativeFetchResolve = undefined;
      if (!base64) { resolve(); return; }
      try {
        const binaryStr = atob(base64);
        const bytes = new Uint8Array(binaryStr.length);
        for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i);
        const blob = new Blob([bytes], { type: 'audio/mpeg' });
        const objectUrl = URL.createObjectURL(blob);
        const audio = new Audio(objectUrl);
        const cleanup = () => {
          if (currentAudio === audio) currentAudio = null;
          URL.revokeObjectURL(objectUrl);
          resolve();
        };
        currentAudio = audio;
        audio.onended = cleanup;
        audio.onerror = cleanup;
        audio.play().catch(cleanup);
      } catch { resolve(); }
    };

    try {
      tts.ttsBaidu(text, callbackId);
    } catch {
      clearTimeout(timeout);
      window.__nativeFetchResolve = undefined;
      resolve();
    }
  });
}

// --- 有道 TTS（用于单词发音，国内可用）---
const YOUDAO_TTS = 'https://dict.youdao.com/dictvoice';

function youdaoTTS(text: string, accent: 'US' | 'UK'): Promise<void> {
  return new Promise((resolve) => {
    stopCurrentAudio();
    const tts = window.NativeTTS;
    if (!tts?.fetchAudio) { resolve(); return; }

    const type = accent === 'UK' ? '1' : '0';
    const url = `${YOUDAO_TTS}?audio=${encodeURIComponent(text)}&type=${type}`;
    const callbackId = 'yd_' + Date.now() + '_' + Math.random().toString(36).slice(2);

    const timeout = setTimeout(() => {
      window.__nativeFetchResolve = undefined;
      resolve();
    }, 8000);

    window.__nativeFetchResolve = (id: string, base64: string | null) => {
      if (id !== callbackId) return;
      clearTimeout(timeout);
      window.__nativeFetchResolve = undefined;
      if (!base64) { resolve(); return; }
      try {
        const binaryStr = atob(base64);
        const bytes = new Uint8Array(binaryStr.length);
        for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i);
        const blob = new Blob([bytes], { type: 'audio/mpeg' });
        const objectUrl = URL.createObjectURL(blob);
        const audio = new Audio(objectUrl);
        const cleanup = () => {
          if (currentAudio === audio) currentAudio = null;
          URL.revokeObjectURL(objectUrl);
          resolve();
        };
        currentAudio = audio;
        audio.onended = cleanup;
        audio.onerror = cleanup;
        audio.play().catch(cleanup);
      } catch { resolve(); }
    };

    try {
      tts.fetchAudio(url, callbackId);
    } catch {
      clearTimeout(timeout);
      window.__nativeFetchResolve = undefined;
      resolve();
    }
  });
}

// --- Web Speech API（浏览器端回退）---
function webSpeak(text: string, accent: 'US' | 'UK'): void {
  if (!('speechSynthesis' in window)) return;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return;
  const lang = accent === 'US' ? 'en-US' : 'en-GB';
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = 0.8;
  const match = voices.find((v) => v.lang.startsWith(lang)) || voices.find((v) => v.lang.startsWith('en-'));
  if (match) { u.voice = match; u.lang = match.lang; }
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

function webSpeakAsync(text: string, accent: 'US' | 'UK'): Promise<void> {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) { resolve(); return; }
    const voices = window.speechSynthesis.getVoices();
    if (voices.length === 0) { resolve(); return; }
    const lang = accent === 'US' ? 'en-US' : 'en-GB';
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = 0.8;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    const match = voices.find((v) => v.lang.startsWith(lang)) || voices.find((v) => v.lang.startsWith('en-'));
    if (match) { u.voice = match; u.lang = match.lang; }
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  });
}

// --- 播放音频（本地文件，失败时回调通知）---
function playAudioUrl(url: string, onFailed?: () => void): Promise<void> {
  return new Promise((resolve) => {
    stopCurrentAudio();
    const audio = new Audio(url);
    currentAudio = audio;
    let done = false;
    const cleanup = () => {
      if (done) return;
      done = true;
      if (currentAudio === audio) currentAudio = null;
      resolve();
    };
    audio.onended = cleanup;
    audio.onerror = () => { cleanup(); onFailed?.(); };
    audio.play().catch(() => { cleanup(); onFailed?.(); });
  });
}

// === 公开 API ===

export function playTTS(text: string, accent: 'US' | 'UK' = 'US'): void {
  if (window.NativeTTS) {
    baiduTTS(text);
  } else {
    webSpeak(text, accent);
  }
}

export function pronounceWord(
  word: string,
  accent: 'US' | 'UK',
  _audioUrl: string | null
): void {
  if (window.NativeTTS) {
    youdaoTTS(word, accent);
  } else {
    webSpeak(word, accent);
  }
}

export function pronounceWordAsync(
  word: string,
  accent: 'US' | 'UK',
  _audioUrl: string | null
): Promise<void> {
  if (window.NativeTTS) {
    return youdaoTTS(word, accent);
  }
  return webSpeakAsync(word, accent);
}
