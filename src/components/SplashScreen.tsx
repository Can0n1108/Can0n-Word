import { useEffect, useState } from 'react';

interface SplashScreenProps {
  onFinish: () => void;
}

export default function SplashScreen({ onFinish }: SplashScreenProps) {
  const [fadeOut, setFadeOut] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFadeOut(true), 1800);
    const finishTimer = setTimeout(() => onFinish(), 2500);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(finishTimer);
    };
  }, [onFinish]);

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center gap-8 transition-opacity duration-700"
      style={{
        backgroundColor: '#0A0B0D',
        opacity: fadeOut ? 0 : 1,
      }}
    >
      {/* CW Logo */}
      <div className="flex items-baseline gap-1">
        <span
          className="font-bold tracking-tight"
          style={{ fontSize: '64px', color: '#32F08C', fontFamily: 'DM Sans, sans-serif' }}
        >
          C
        </span>
        <span
          className="font-bold tracking-tight"
          style={{ fontSize: '64px', color: '#32F08C', fontFamily: 'DM Sans, sans-serif' }}
        >
          W
        </span>
      </div>

      {/* 副标题 */}
      <p
        className="font-body text-base tracking-wider"
        style={{ color: 'rgba(50, 240, 140, 0.6)', fontFamily: 'DM Sans, sans-serif' }}
      >
        轻松背单词
      </p>

      {/* 底部 loading 指示器 */}
      <div className="absolute bottom-16 flex gap-2">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="w-2 h-2 rounded-full animate-bounce"
            style={{
              backgroundColor: '#32F08C',
              animationDelay: `${i * 0.15}s`,
              animationDuration: '0.8s',
            }}
          />
        ))}
      </div>
    </div>
  );
}
