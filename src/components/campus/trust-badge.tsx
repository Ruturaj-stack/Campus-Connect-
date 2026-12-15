import { AlertTriangle, BadgeCheck, ShieldAlert, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TrustScore } from "@/lib/trust-score";

const config = {
  high: {
    label: "High trust",
    Icon: ShieldCheck,
    className: "border-[rgba(14,140,132,0.35)] bg-[var(--tint)] text-[var(--primary-strong)]",
  },
  medium: {
    label: "Medium trust",
    Icon: BadgeCheck,
    className: "border-[rgba(214,153,34,0.35)] bg-[rgba(214,153,34,0.12)] text-[var(--brand-amber)]",
  },
  low: {
    label: "Low trust",
    Icon: ShieldAlert,
    className: "border-[rgba(209,93,74,0.35)] bg-[rgba(209,93,74,0.10)] text-[var(--destructive)]",
  },
} as const;

export function TrustBadge({
  score,
  compact = false,
  className,
}: {
  score: TrustScore;
  compact?: boolean;
  className?: string;
}) {
  const c = config[score.level];
  const Icon = c.Icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap",
        c.className,
        className,
      )}
      aria-label={`${c.label} score ${score.score} out of 100. Automated checks, not a guarantee.`}
      title="Automated checks, not a guarantee."
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{c.label}</span>
      {!compact && <span className="font-mono text-[10px] opacity-80">{score.score}/100</span>}
    </span>
  );
}

export function TrustScorePanel({ score }: { score: TrustScore }) {
  return (
    <div className="rounded-xl border border-border bg-[var(--surface)] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <TrustBadge score={score} />
            <span className="text-sm font-semibold text-foreground">Trust score</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Automated checks, not a guarantee. It helps you spot things to verify.
          </p>
        </div>
      </div>

      <ul className="mt-4 space-y-3">
        {score.signals.map((signal) => (
          <li key={signal.key} className="flex gap-3 text-sm">
            <SignalIcon impact={signal.impact} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-foreground">{signal.label}</span>
                <span className="text-[11px] text-muted-foreground">
                  {signal.impact === "unknown" ? "Not enough data" : `${signal.points}/${signal.maxPoints}`}
                </span>
              </div>
              <p className="mt-0.5 text-muted-foreground [overflow-wrap:anywhere]">{signal.detail}</p>
              {signal.tip && (
                <p className="mt-1 text-[12px] text-[var(--primary-strong)] [overflow-wrap:anywhere]">
                  Tip: {signal.tip}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-4 rounded-lg border border-dashed border-border bg-[var(--surface-2)] px-3 py-2 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">Before you pay:</span> visit in person, confirm the
        owner&apos;s identity, and never transfer money outside the platform.
      </div>
    </div>
  );
}

function SignalIcon({ impact }: { impact: TrustScore["signals"][number]["impact"] }) {
  if (impact === "positive") {
    return <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary-strong)]" aria-label="Positive signal" />;
  }
  if (impact === "risk") {
    return <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--destructive)]" aria-label="Risk signal" />;
  }
  if (impact === "neutral") {
    return <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-amber)]" aria-label="Neutral signal" />;
  }
  return <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-label="Not enough data" />;
}
