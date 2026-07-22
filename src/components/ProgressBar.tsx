interface Props {
  current: number;
  total: number;
}

export default function ProgressBar({ current, total }: Props) {
  const percent = total > 0 ? (current / total) * 100 : 0;

  return (
    <div className="flex items-center gap-3 w-full">
      <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--color-border)' }}>
        <div
          className="h-full rounded-full transition-all duration-500 ease-out"
          style={{
            width: `${percent}%`,
            backgroundColor: 'var(--color-accent)',
          }}
        />
      </div>
      <span className="font-sans text-sm font-medium tabular-nums" style={{ color: 'var(--color-muted)' }}>
        {current}/{total}
      </span>
    </div>
  );
}
