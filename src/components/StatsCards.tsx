import { Trophy, BookOpen, Hash, AlertTriangle } from 'lucide-react';

interface StatItem {
  icon: typeof Trophy;
  label: string;
  value: string | number;
  color: string;
}

export default function StatsCards({
  days,
  mastered,
  total,
  wrong,
}: {
  days: number;
  mastered: number;
  total: number;
  wrong: number;
}) {
  const stats: StatItem[] = [
    { icon: Trophy, label: '坚持天数', value: days, color: 'var(--color-gold)' },
    { icon: BookOpen, label: '已掌握', value: mastered, color: 'var(--color-accent)' },
    { icon: Hash, label: '总单词', value: total, color: '#6B7B8D' },
    { icon: AlertTriangle, label: '错题', value: wrong, color: 'var(--color-error)' },
  ];

  return (
    <div className="grid grid-cols-4 gap-2">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="card flex flex-col items-center gap-1 py-3 px-1"
        >
          <stat.icon size={18} strokeWidth={1.5} style={{ color: stat.color }} />
          <span className="font-sans text-lg font-bold leading-none" style={{ color: stat.color }}>
            {stat.value}
          </span>
          <span className="text-[11px] font-sans" style={{ color: 'var(--color-muted)' }}>
            {stat.label}
          </span>
        </div>
      ))}
    </div>
  );
}
