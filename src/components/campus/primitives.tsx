import type { ReactNode } from "react";

export function GlowCard({
  children,
  className = "",
  featured = false,
}: {
  children: ReactNode;
  className?: string;
  featured?: boolean;
}) {
  return (
    <div
      className={`rounded-[16px] border border-border bg-surface p-6 ${
        featured ? "border-[var(--primary)]" : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
}) {
  return (
    <div className="rounded-[16px] border border-border bg-surface p-6">
      <div className="flex items-center justify-between gap-3">
        <span className="mono-label">{label}</span>
        {icon ? <span className="text-[var(--primary)]">{icon}</span> : null}
      </div>
      <p className="mt-3 font-sans text-[2rem] font-bold tracking-[-0.01em] text-foreground">
        {value}
      </p>
      {hint ? <p className="mt-1 text-sm text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function Tag({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "teal" | "coral";
}) {
  const tones = {
    neutral: "tag-neutral",
    teal: "tag-teal",
    coral: "tag-coral",
  };
  return <span className={`tag ${tones[tone]}`}>{children}</span>;
}
