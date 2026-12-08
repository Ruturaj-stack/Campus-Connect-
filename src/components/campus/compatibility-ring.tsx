export function CompatibilityRing({
  score,
  size = 64,
  label,
}: {
  score: number | null;
  size?: number;
  label?: string;
}) {
  const clamped = score === null ? 0 : Math.max(0, Math.min(100, score));
  const width = Math.max(72, Math.round(size * 1.8));

  return (
    <div
      className="shrink-0"
      style={{ width }}
      role="img"
      aria-label={
        label ?? (score === null ? "Not enough shared preferences" : `${score}% compatible`)
      }
    >
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="font-sans text-sm font-bold text-foreground">
          {score === null ? "—" : `${score}%`}
        </span>
        {label ? <span className="text-[11px] text-muted-foreground">{label}</span> : null}
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border)]">
        <div
          className="h-full rounded-full bg-[var(--primary)] transition-[width] duration-500"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
