import { Badge } from "@/components/ui/badge";
import { formatINR } from "@/lib/costConfig";

interface CostLineItemProps {
  label: string;
  amount: number;
  note?: string;
  included?: boolean;
  estimated?: boolean;
  muted?: boolean;
}

export function CostLineItem({
  label,
  amount,
  note,
  included = false,
  estimated = false,
  muted = false,
}: CostLineItemProps) {
  return (
    <div className="flex items-start justify-between gap-3 py-2.5 border-b border-border last:border-b-0">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={
              muted ? "text-sm text-muted-foreground" : "text-sm font-medium text-foreground"
            }
          >
            {label}
          </span>
          {included && (
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
              Included
            </Badge>
          )}
          {estimated && (
            <Badge variant="outline" className="text-[10px] px-1.5 py-0">
              Estimated
            </Badge>
          )}
        </div>
        {note && <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{note}</p>}
      </div>
      <div className="text-right shrink-0">
        <span
          className={
            muted ? "text-sm text-muted-foreground" : "text-sm font-semibold text-foreground"
          }
        >
          {included ? "Included" : formatINR(amount)}
        </span>
      </div>
    </div>
  );
}
