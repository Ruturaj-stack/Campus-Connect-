import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  BadgeCheck,
  Bus,
  Check,
  ChevronDown,
  Copy,
  Info,
  ListChecks,
  MapPin,
  Send,
  ShieldAlert,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Tag } from "@/components/campus/tag";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { formatINR } from "@/lib/costConfig";
import type { ConciergePick } from "@/lib/concierge-schema";
import { cn } from "@/lib/utils";

const DRAFT_LIMIT = 900;

type TrustInfo = {
  level: "high" | "medium" | "low" | null;
  score: number | null;
  label: string;
};

type DisplayWarning = {
  key: string;
  text: string;
  tone: "caution" | "info";
};

function distanceFromCommute(commute: string): string {
  const match = commute.match(/(\d+(?:\.\d+)?)\s*km/i);
  return match ? `${match[1]} km` : "Not recorded";
}

function trustFromWarnings(warnings: string[]): TrustInfo {
  const match = warnings
    .join(" ")
    .match(/automated trust check:\s*(high|medium|low)\s*\((\d+)\/100\)/i);
  if (!match) return { level: null, score: null, label: "Not shown" };
  const levelText = match[1]!.toLowerCase();
  const level = levelText as NonNullable<TrustInfo["level"]>;
  return {
    level,
    score: Number(match[2]),
    label: `${levelText.charAt(0).toUpperCase() + levelText.slice(1)} trust`,
  };
}

function TrustIcon({ level }: { level: TrustInfo["level"] }) {
  if (level === "high") {
    return <ShieldCheck className="h-3.5 w-3.5 text-[var(--success)]" aria-hidden="true" />;
  }
  if (level === "medium") {
    return <BadgeCheck className="h-3.5 w-3.5 text-[var(--warning-ink)]" aria-hidden="true" />;
  }
  if (level === "low") {
    return <ShieldAlert className="h-3.5 w-3.5 text-[var(--destructive)]" aria-hidden="true" />;
  }
  return <Info className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />;
}

function costLabel(pick: ConciergePick): string {
  const lines = pick.cost_breakdown;
  const counted = (line: ConciergePick["cost_breakdown"][number]) =>
    line.included || line.amount > 0 || /included in rent/i.test(line.note);
  const available = (line: ConciergePick["cost_breakdown"][number]) =>
    !/not offered|no meal plan selected/i.test(line.note);

  const rent = lines.some((line) => /rent/i.test(line.label) && counted(line));
  const utilities = lines.some(
    (line) =>
      /electricity|\bac\b|water|wi-?fi|maintenance|laundry|housekeep|parking/i.test(line.label) &&
      counted(line),
  );
  const travel =
    distanceFromCommute(pick.commute) !== "Not recorded" ||
    lines.some((line) => /commute|travel/i.test(line.label) && counted(line));
  const food =
    pick.listing.food &&
    lines.some(
      (line) => /food|meal/i.test(line.label) && counted(line) && available(line),
    );

  const parts = [rent ? "Rent" : "", utilities ? "utilities" : "", travel ? "travel" : "", food ? "food" : ""].filter(
    Boolean,
  );
  if (parts.length === 0) return "Cost details unavailable";

  const approximate = !rent || !utilities || !travel;
  return `${approximate ? "approx. " : ""}${parts.join(" + ")}`;
}

function shortenWarning(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  const rules: { re: RegExp; text: string }[] = [
    {
      re: /automated trust check/i,
      text: clean.replace(/^automated trust check:\s*/i, "Automated trust: ").split(/\s+[—-]\s+/)[0] ?? clean,
    },
    { re: /food is not offered/i, text: "No food on site; budget for a mess nearby." },
    { re: /record food availability, not veg/i, text: "Veg / non-veg isn't recorded; confirm with owner." },
    { re: /full running costs are not available/i, text: "Confirm utilities and food charges." },
    { re: /stays locked until the refund terms/i, text: "Deposit stays locked until refund terms are met." },
    { re: /commute distance is not recorded/i, text: "Commute distance not recorded." },
    { re: /gender-specific availability/i, text: "Confirm gender-specific availability with owner." },
  ];
  const rule = rules.find((item) => item.re.test(clean));
  let result = rule?.text ?? clean.replace(/\s+[—;]\s+.*$/, "").trim();
  result = result.replace(/[.;\s]+$/, "");
  if (result.length > 92) result = `${result.slice(0, 88).replace(/\s+\S*$/, "")}…`;
  return result || clean;
}

function warningTopic(text: string): string {
  if (/trust/i.test(text)) return "trust";
  if (/food|meal|mess|veg/i.test(text)) return "food";
  if (/commute|distance|travel/i.test(text)) return "commute";
  if (/deposit|refund/i.test(text)) return "deposit";
  if (/gender/i.test(text)) return "gender";
  if (/cost|utilit|charge|running/i.test(text)) return "cost";
  return `other-${text.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 28)}`;
}

function displayWarnings(warnings: string[]): DisplayWarning[] {
  const groups = new Map<string, string[]>();
  for (const warning of warnings) {
    const key = warningTopic(warning);
    const list = groups.get(key) ?? [];
    list.push(warning);
    groups.set(key, list);
  }
  const priority = ["trust", "cost", "food", "commute", "deposit", "gender"];
  return [...groups.entries()]
    .sort(([a], [b]) => {
      const ai = priority.indexOf(a);
      const bi = priority.indexOf(b);
      return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
    })
    .map(([key, group]) => {
      const unique = [...new Set(group.map(shortenWarning))].slice(0, 2);
      const text = unique.join(" · ");
      const informational =
        key === "gender" ||
        key.startsWith("other-") ||
        (key === "trust" && /^automated trust:\s*high/i.test(text));
      const tone: DisplayWarning["tone"] = informational ? "info" : "caution";
      return { key, text, tone };
    });
}

function missingCostNotes(pick: ConciergePick): string[] {
  const notes = pick.cost_breakdown
    .filter((line) => /not available|not offered|not recorded|no meal plan selected|unknown|estimated/i.test(`${line.label} ${line.note}`))
    .map((line) => line.note)
    .filter(Boolean);
  if (distanceFromCommute(pick.commute) === "Not recorded") notes.push("Commute distance not recorded.");
  return [...new Set(notes)].slice(0, 2);
}

function StatTile({
  label,
  value,
  badge,
}: {
  label: string;
  value: string;
  badge?: React.ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-[12px] border border-border bg-[var(--surface-2)] px-2.5 py-2.5 md:px-3 md:py-3">
      <p className="m-0 text-[10px] font-bold uppercase tracking-wide text-muted-foreground md:text-[11px]">
        {label}
      </p>
      <div className="mt-1 flex min-w-0 flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-1.5">
        <span className="min-w-0 text-[12px] font-bold leading-tight text-foreground [overflow-wrap:anywhere] sm:text-[15px]">
          {value}
        </span>
        {badge}
      </div>
    </div>
  );
}

export function ConciergePickCard({
  pick,
  draft,
  onDraftChange,
  onSend,
  sending,
  sent,
}: {
  pick: ConciergePick;
  draft: string;
  onDraftChange: (value: string) => void;
  onSend: (message: string) => void;
  sending: boolean;
  sent: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [showAllWarnings, setShowAllWarnings] = useState(false);
  const [draftOpen, setDraftOpen] = useState(false);
  const preview = draft.trim();

  const trust = useMemo(() => trustFromWarnings(pick.warnings), [pick.warnings]);
  const warnings = useMemo(() => displayWarnings(pick.warnings), [pick.warnings]);
  const label = useMemo(() => costLabel(pick), [pick]);
  const missingNotes = useMemo(() => missingCostNotes(pick), [pick]);
  const visibleWarnings = showAllWarnings ? warnings : warnings.slice(0, 3);
  const hiddenCount = warnings.length - visibleWarnings.length;

  async function copy() {
    if (!preview) return;
    try {
      await navigator.clipboard.writeText(preview);
      setCopied(true);
      toast.success("Draft copied");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Couldn't copy. Select the text and copy it manually.");
    }
  }

  return (
    <article
      data-rank={pick.rank}
      className="concierge-pick min-w-0 rounded-[16px] border border-border bg-[var(--surface)] p-5 md:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-[var(--border-hover)] bg-[var(--tint)] px-2.5 py-1 text-[11px] font-bold text-[var(--primary-strong)]">
              #{pick.rank}
            </span>
            {pick.rank === 1 ? <Tag tone="teal">Best overall fit</Tag> : null}
          </div>
          <h3 className="mb-0 mt-2 text-[20px] font-bold leading-snug text-foreground [overflow-wrap:anywhere]">
            {pick.listing.name}
          </h3>
          <p className="mb-0 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <MapPin size={14} aria-hidden="true" />
            <span className="[overflow-wrap:anywhere]">{pick.listing.area}</span>
            <span aria-hidden="true">·</span>
            <span className="[overflow-wrap:anywhere]">{pick.listing.type}</span>
          </p>
        </div>

        <div className="shrink-0 rounded-[14px] border border-border bg-[var(--surface-2)] px-4 py-3 sm:min-w-[190px] sm:text-right">
          <p className="m-0 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            Estimated monthly cost
          </p>
          <span className="mt-1.5 inline-flex rounded-[8px] border border-[var(--border-hover)] bg-[var(--surface)] px-2.5 py-1 font-mono text-[17px] font-medium text-foreground">
            {formatINR(pick.monthly_cost)}
          </span>
          <p className="mb-0 mt-1.5 text-[12px] leading-snug text-muted-foreground">{label}</p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2 max-[360px]:grid-cols-1 md:gap-3">
        <StatTile label="Distance to campus" value={distanceFromCommute(pick.commute)} />
        <StatTile label="Deposit" value={pick.listing.deposit > 0 ? formatINR(pick.listing.deposit) : "Not listed"} />
        <StatTile
          label="Trust score"
          value={trust.score !== null ? `${trust.score}/100` : "—"}
          badge={
            <span
              data-level={trust.level ?? "unknown"}
              className="trust-chip inline-flex max-w-full items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-bold leading-tight sm:text-[10px]"
            >
              <TrustIcon level={trust.level} />
              <span className="min-w-0 [overflow-wrap:anywhere]">{trust.label}</span>
            </span>
          }
        />
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <section aria-labelledby={`why-${pick.listing_id}`} className="min-w-0">
          <h4
            id={`why-${pick.listing_id}`}
            className="m-0 text-sm font-bold text-foreground"
          >
            Why this fits
          </h4>
          <ul className="m-0 mt-2 list-none space-y-2 p-0">
            {pick.why.slice(0, 4).map((point) => (
              <li key={point} className="flex items-start gap-2 text-[14px] leading-[1.55] text-foreground md:text-[15px]">
                <Check
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--primary-strong)]"
                  aria-hidden="true"
                />
                <span className="min-w-0 [overflow-wrap:anywhere]">{point}</span>
              </li>
            ))}
          </ul>
          <p className="mb-0 mt-3 flex items-start gap-2 border-t border-border pt-3 text-[13px] leading-[1.55] text-muted-foreground">
            <Bus size={14} className="mt-0.5 shrink-0 text-[var(--primary-strong)]" aria-hidden="true" />
            <span className="min-w-0 [overflow-wrap:anywhere]">{pick.commute}</span>
          </p>
        </section>

        <section aria-labelledby={`heads-${pick.listing_id}`} className="min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h4 id={`heads-${pick.listing_id}`} className="m-0 text-sm font-bold text-foreground">
              Heads-up
            </h4>
            <span className="text-[11px] text-muted-foreground">{warnings.length}</span>
          </div>
          {visibleWarnings.length > 0 ? (
            <ul className="m-0 mt-2 list-none space-y-2 p-0">
              {visibleWarnings.map((warning) => (
                <li
                  key={warning.key}
                  className="flex items-start gap-2 text-[14px] leading-[1.55] text-foreground"
                >
                  {warning.tone === "caution" ? (
                    <ShieldAlert
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--warning-ink)]"
                      aria-label="Caution"
                    />
                  ) : (
                    <Info
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--primary-strong)]"
                      aria-label="Note"
                    />
                  )}
                  <span className="min-w-0 [overflow-wrap:anywhere]">{warning.text}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-0 mt-2 text-[14px] leading-[1.55] text-muted-foreground">
              No specific warnings from the agent.
            </p>
          )}
          {hiddenCount > 0 ? (
            <button
              type="button"
              className="mt-3 inline-flex items-center gap-1 rounded-[8px] text-[12px] font-bold text-[var(--primary-strong)] hover:underline"
              onClick={() => setShowAllWarnings(true)}
            >
              Show {hiddenCount} more
              <ChevronDown size={13} aria-hidden="true" />
            </button>
          ) : null}
          {showAllWarnings && warnings.length > 3 ? (
            <button
              type="button"
              className="mt-2 inline-flex items-center gap-1 rounded-[8px] text-[12px] font-bold text-muted-foreground hover:underline"
              onClick={() => setShowAllWarnings(false)}
            >
              Show less
            </button>
          ) : null}
        </section>
      </div>

      <details className="concierge-disclosure mt-5 rounded-[12px] border border-border bg-[var(--surface-2)] px-4">
        <summary className="flex items-center justify-between gap-2 py-3 text-[13px] font-bold text-foreground">
          See cost breakdown
          <ChevronDown size={14} className="text-muted-foreground" aria-hidden="true" />
        </summary>
        <div className="border-t border-border pb-4 pt-3">
          <table className="w-full border-collapse text-[13px]">
            <thead className="sr-only">
              <tr>
                <th scope="col">Cost item</th>
                <th scope="col">Monthly amount</th>
              </tr>
            </thead>
            <tbody>
              {pick.cost_breakdown.map((line, index) => (
                <tr key={`${line.label}-${index}`} className="border-b border-border last:border-b-0">
                  <td className="py-2 pr-3 align-top">
                    <span className="block font-semibold text-foreground [overflow-wrap:anywhere]">
                      {line.label}
                    </span>
                    {line.note ? (
                      <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground [overflow-wrap:anywhere]">
                        {line.note}
                      </span>
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap py-2 pl-3 text-right align-top font-mono text-[12px] font-medium text-foreground">
                    {line.included ? "Included" : formatINR(line.amount)}
                  </td>
                </tr>
              ))}
              <tr className="border-t border-border">
                <th scope="row" className="py-2 pr-3 text-left text-[13px] font-bold text-foreground">
                  Estimated monthly cost
                </th>
                <td className="whitespace-nowrap py-2 pl-3 text-right font-mono text-[13px] font-bold text-foreground">
                  {formatINR(pick.monthly_cost)}
                </td>
              </tr>
            </tbody>
          </table>
          {missingNotes.length > 0 ? (
            <p className="mb-0 mt-3 text-[11px] leading-snug text-muted-foreground [overflow-wrap:anywhere]">
              Missing or estimated: {missingNotes.join(" · ")}
            </p>
          ) : null}
        </div>
      </details>

      <section className="mt-5 rounded-[14px] border border-border bg-[var(--surface)] p-4 md:p-5" aria-labelledby={`draft-${pick.listing_id}-title`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 id={`draft-${pick.listing_id}-title`} className="m-0 inline-flex items-center gap-2 text-sm font-bold text-foreground">
            <ListChecks size={15} className="text-[var(--primary-strong)]" aria-hidden="true" />
            Draft message to owner
          </h4>
          <span className="text-[11px] text-muted-foreground">
            Draft only. Nothing is sent until you confirm.
          </span>
        </div>

        {draftOpen ? (
          <div className="mt-3">
            <label className="sr-only" htmlFor={`draft-${pick.listing_id}`}>
              Edit enquiry draft
            </label>
            <textarea
              id={`draft-${pick.listing_id}`}
              className="field min-h-[112px] resize-y"
              value={draft}
              onChange={(event) => onDraftChange(event.target.value.slice(0, DRAFT_LIMIT))}
              maxLength={DRAFT_LIMIT}
              placeholder="Write a short, polite message to the owner…"
              aria-describedby={`draft-help-${pick.listing_id}`}
            />
            <p id={`draft-help-${pick.listing_id}`} className="mb-0 mt-1 text-[11px] text-muted-foreground">
              {draft.length}/{DRAFT_LIMIT} characters.
            </p>
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setDraftOpen((open) => !open)}
            aria-expanded={draftOpen}
            aria-controls={`draft-${pick.listing_id}`}
          >
            {draftOpen ? "Hide draft" : "Edit"}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={copy} disabled={!preview}>
            {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copied ? "Copied" : "Copy"}
          </Button>

          {sent ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-[var(--tint)] px-3 py-1.5 text-xs font-bold text-[var(--primary-strong)]">
              <Check size={14} aria-hidden="true" />
              Enquiry sent
            </span>
          ) : (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button type="button" size="sm" disabled={!preview || sending}>
                  <Send aria-hidden="true" />
                  {sending ? "Sending…" : "Send enquiry"}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Send this message to the owner?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This sends your enquiry for {pick.listing.name} through {""}
                    CampNest. You can still visit and confirm details before paying anything.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <div className="max-h-52 overflow-auto whitespace-pre-wrap rounded-[10px] border border-border bg-[var(--surface)] p-3 text-sm text-foreground [overflow-wrap:anywhere]">
                  {preview}
                </div>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={(event) => {
                      if (!preview) {
                        event.preventDefault();
                        return;
                      }
                      onSend(preview);
                    }}
                    disabled={sending}
                  >
                    {sending ? "Sending…" : "Send enquiry"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}

          <Button type="button" size="sm" variant="ghost" asChild>
            <Link to="/properties/$id" params={{ id: pick.listing_id }}>
              Open listing
              <ArrowUpRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </section>
    </article>
  );
}
