import type { DailyLog } from '@/types';

interface Props {
  logs: DailyLog[];
}

function localDateStr(year: number, month: number, day: number): string {
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export default function CalendarHeatmap({ logs }: Props) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-based

  // Build date -> completedCount map
  const dateMap = new Map<string, number>();
  logs.forEach((l) => dateMap.set(l.date, l.completedCount));

  // today in local date format (matching getTodayStr format)
  const todayStr = localDateStr(year, month, now.getDate());

  // Generate calendar grid for current month
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = new Date(year, month, 1).getDay(); // 0=Sun

  // Build weeks
  const weeks: { day: number; date: string; count: number; isToday: boolean }[][] = [];
  let day = 1;

  // First week
  const firstWeek: typeof weeks[0] = [];
  for (let i = 0; i < 7; i++) {
    if (i < firstDayOfWeek) {
      firstWeek.push({ day: 0, date: '', count: 0, isToday: false });
    } else {
      const dateStr = localDateStr(year, month, day);
      firstWeek.push({
        day,
        date: dateStr,
        count: dateMap.get(dateStr) ?? 0,
        isToday: dateStr === todayStr,
      });
      day++;
    }
  }
  weeks.push(firstWeek);

  // Remaining weeks
  while (day <= daysInMonth) {
    const week: typeof weeks[0] = [];
    for (let i = 0; i < 7 && day <= daysInMonth; i++) {
      const dateStr = localDateStr(year, month, day);
      week.push({
        day,
        date: dateStr,
        count: dateMap.get(dateStr) ?? 0,
        isToday: dateStr === todayStr,
      });
      day++;
    }
    while (week.length < 7) {
      week.push({ day: 0, date: '', count: 0, isToday: false });
    }
    weeks.push(week);
  }

  const getColor = (count: number, isEmpty: boolean): string => {
    if (isEmpty) return 'transparent';
    return count > 0 ? 'var(--color-accent)' : '#e8e4dd';
  };

  const monthNames = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

  return (
    <div className="flex flex-col items-center gap-2">
      <h3 className="font-display text-sm" style={{ color: 'var(--color-text)' }}>
        {monthNames[month]} {year}
      </h3>

      <div className="flex gap-1">
        <div className="flex gap-1">
          {['日', '一', '二', '三', '四', '五', '六'].map((label, i) => (
            <div
              key={i}
              className="flex items-center justify-center"
              style={{ width: 30, height: 18 }}
            >
              <span
                className="text-[10px] font-sans leading-none"
                style={{ color: 'var(--color-muted)' }}
              >
                {label}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1">
        {weeks.map((week, wi) => (
          <div key={wi} className="flex gap-1">
            {week.map((cell, di) => {
              const isEmpty = cell.day === 0;
              return (
                <div
                  key={di}
                  className="rounded-md flex items-center justify-center transition-colors duration-150 relative"
                  style={{
                    width: 30,
                    height: 30,
                    backgroundColor: getColor(cell.count, isEmpty),
                    outline: cell.isToday ? '2px solid var(--color-accent)' : 'none',
                    outlineOffset: -1,
                  }}
                  title={cell.date ? `${cell.date}: ${cell.count} 个单词` : ''}
                >
                  {!isEmpty && (
                    <span
                      className="text-xs font-sans leading-none"
                      style={{
                        color: cell.count > 0 ? 'white' : 'var(--color-muted)',
                        fontWeight: cell.isToday ? 600 : 400,
                      }}
                    >
                      {cell.day}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-2">
        <div className="rounded-sm" style={{ width: 12, height: 12, backgroundColor: '#e8e4dd' }} />
        <span className="text-[10px] font-sans" style={{ color: 'var(--color-muted)' }}>未学</span>
        <div className="rounded-sm" style={{ width: 12, height: 12, backgroundColor: 'var(--color-accent)' }} />
        <span className="text-[10px] font-sans" style={{ color: 'var(--color-muted)' }}>已学</span>
      </div>
    </div>
  );
}
