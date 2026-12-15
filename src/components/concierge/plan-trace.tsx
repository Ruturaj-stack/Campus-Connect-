import { AlertTriangle, CheckCircle2, Loader2, MinusCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PlanStep } from "@/lib/concierge-schema";

function StepIcon({ status }: { status: PlanStep["status"] }) {
  if (status === "done") {
    return <CheckCircle2 className="h-4 w-4 text-[var(--primary-strong)]" aria-hidden="true" />;
  }
  if (status === "skipped") {
    return <MinusCircle className="h-4 w-4 text-muted-foreground" aria-hidden="true" />;
  }
  return <AlertTriangle className="h-4 w-4 text-[var(--destructive)]" aria-hidden="true" />;
}

export function ConciergeTrace({
  steps,
  running,
  visibleCount,
  error,
}: {
  steps: PlanStep[];
  running: boolean;
  visibleCount: number;
  error?: string | null;
}) {
  const shown = running || error ? steps.slice(0, visibleCount) : steps;
  const waiting = running && visibleCount >= steps.length;
  const total = Math.max(steps.length, 1);
  const progress = running
    ? steps.length === 0
      ? 8
      : Math.min(100, Math.round((visibleCount / total) * 100))
    : 100;

  if (!shown.length && !running && !error) return null;

  return (
    <section
      className="mx-auto w-full max-w-xl rounded-[16px] border border-border bg-[var(--surface)] p-5 md:p-6"
      aria-live="polite"
      aria-busy={running}
      aria-label="Concierge progress"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 inline-flex items-center gap-2 text-[15px] font-bold text-foreground">
          {running ? (
            <Loader2 className="h-4 w-4 animate-spin text-[var(--primary-strong)]" aria-hidden="true" />
          ) : error ? (
            <AlertTriangle className="h-4 w-4 text-[var(--destructive)]" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-[var(--primary-strong)]" aria-hidden="true" />
          )}
          {running ? "Planning your move" : error ? "Plan stopped" : "How the plan was built"}
        </h2>
        <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
          {running ? `${Math.min(visibleCount, steps.length)} of ${steps.length || "—"} steps` : `${shown.length} steps`}
        </span>
      </div>

      <div
        className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[var(--secondary)]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
        aria-label="Plan progress"
      >
        <div
          className="h-full rounded-full bg-[var(--primary-strong)] transition-[width] duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>

      <ol className="m-0 mt-5 list-none space-y-2 p-0">
        {shown.map((step, index) => {
          const active = running && index === visibleCount - 1;
          return (
            <li
              key={`${step.tool}-${index}-${step.status}`}
              className={cn(
                "flex items-start gap-2.5 rounded-[10px] text-[13px] leading-[1.5]",
                active && "border border-[var(--border-hover)] bg-[var(--surface-2)] px-3 py-2",
              )}
            >
              <span className="mt-0.5 shrink-0">
                <StepIcon status={step.status} />
              </span>
              <span className="min-w-0">
                <span className="font-semibold text-foreground [overflow-wrap:anywhere]">{step.label}</span>
                {step.detail && (
                  <span className="ml-1 font-normal text-muted-foreground [overflow-wrap:anywhere]">
                    — {step.detail}
                  </span>
                )}
              </span>
            </li>
          );
        })}

        {running && visibleCount === 0 && (
          <li className="flex items-start gap-2.5 rounded-[10px] border border-[var(--border-hover)] bg-[var(--surface-2)] px-3 py-2 text-[13px] text-muted-foreground">
            <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
            <span>Reading your plan and choosing the first tool…</span>
          </li>
        )}

        {waiting && steps.length > 0 && (
          <li className="flex items-start gap-2.5 rounded-[10px] border border-[var(--border-hover)] bg-[var(--surface-2)] px-3 py-2 text-[13px] text-muted-foreground">
            <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
            <span>Writing your final picks and safety checklist…</span>
          </li>
        )}
      </ol>

      {error && (
        <p className="mb-0 mt-4 text-[13px] font-semibold text-[var(--destructive)] [overflow-wrap:anywhere]">
          {error}
        </p>
      )}
    </section>
  );
}
