import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  CalendarDays,
  DoorOpen,
  House,
  MapPin,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Empty } from "@/components/campus/empty";
import { DetailPhotoGallery } from "@/components/campus/photo-gallery";
import { useAccount } from "@/features/account";
import { useRecordUpdates } from "@/hooks/use-record-updates";
import { supabase } from "@/integrations/supabase/client";
import {
  getUserInitials,
  isValidHttpUrl,
  type MyRequestItem,
  type RequestHomeInfo,
} from "@/lib/requests-helpers";
import { getMyRequests } from "@/lib/requests.functions";

type SharedPostHome = Extract<RequestHomeInfo, { kind: "shared_post" }>;
type FilterMode = "all" | "outgoing" | "incoming";

function CounterpartAvatar({ name, avatarUrl }: { name: string; avatarUrl: string | null }) {
  const [failed, setFailed] = useState(false);
  const showImage = isValidHttpUrl(avatarUrl) && !failed;

  return (
    <span
      className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-[var(--primary)] font-sans text-xs font-bold text-[var(--primary-foreground)]"
      aria-hidden="true"
    >
      {showImage ? (
        <img
          src={avatarUrl}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        getUserInitials(name)
      )}
    </span>
  );
}

function statusBadgeClass(status: string): string {
  if (status === "accepted" || status === "responded") {
    return "status-badge status-available";
  }
  if (status === "rejected" || status === "withdrawn" || status === "closed") {
    return "status-badge opacity-75";
  }
  return "status-badge";
}

function directionHeading(item: MyRequestItem): string {
  if (item.source === "property_enquiry") return "Enquiry sent";
  return item.direction === "outgoing" ? "Request sent" : "Request received";
}

export function Requests() {
  const { user } = useAccount();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<FilterMode>("all");
  const [selectedSharedHome, setSelectedSharedHome] = useState<{
    home: SharedPostHome;
    personName: string;
  } | null>(null);

  const query = useQuery({
    queryKey: ["requests", user?.id],
    enabled: !!user,
    queryFn: () => getMyRequests(),
  });

  useRecordUpdates(
    "roommate_requests",
    `sender_id=eq.${user?.id ?? ""}`,
    ["requests", user?.id],
    !!user,
  );
  useRecordUpdates(
    "roommate_requests",
    `recipient_id=eq.${user?.id ?? ""}`,
    ["requests", user?.id],
    !!user,
  );

  async function respond(id: string, decision: "accepted" | "rejected" | "withdrawn") {
    setBusy(true);
    const { error } = await supabase.rpc("respond_request", { request_id: id, decision });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Request ${decision}.`);
    await query.refetch();
    await qc.invalidateQueries({ queryKey: ["sidebar-counts"] });
    await qc.invalidateQueries({ queryKey: ["stats"] });
  }

  const allItems = query.data ?? [];
  const filteredItems = allItems.filter((item) =>
    filter === "all" ? true : item.direction === filter,
  );

  return (
    <>
      <div className="section-header">
        <div>
          <span className="eyebrow">ROOMMATE REQUESTS</span>
          <h2>Your requests</h2>
          <p>When someone accepts or replies, you&apos;ll be able to chat privately.</p>
        </div>
        {allItems.length > 0 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter requests">
            {(
              [
                { key: "all", label: `All (${allItems.length})` },
                {
                  key: "outgoing",
                  label: `Sent (${allItems.filter((i) => i.direction === "outgoing").length})`,
                },
                {
                  key: "incoming",
                  label: `Received (${allItems.filter((i) => i.direction === "incoming").length})`,
                },
              ] as const
            ).map((option) => (
              <Button
                key={option.key}
                type="button"
                size="sm"
                variant={filter === option.key ? "default" : "outline"}
                onClick={() => setFilter(option.key)}
              >
                {option.label}
              </Button>
            ))}
          </div>
        )}
      </div>

      {query.isPending ? (
        <div className="record-list">
          {[0, 1, 2].map((i) => (
            <div key={i} className="record">
              <div className="flex items-start gap-3 flex-1">
                <div className="h-11 w-11 rounded-full bg-muted animate-pulse shrink-0" />
                <div className="space-y-2 flex-1">
                  <div className="h-5 w-44 rounded bg-muted animate-pulse" />
                  <div className="h-4 w-64 rounded bg-muted animate-pulse" />
                  <div className="h-10 w-full max-w-md rounded bg-muted animate-pulse" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : query.isError ? (
        <div className="error-state flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <span>Couldn&apos;t load requests.</span>
          <Button variant="outline" onClick={() => query.refetch()}>
            Try again
          </Button>
        </div>
      ) : filteredItems.length ? (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const roleDetail = [item.counterpart.course, item.counterpart.academicYear]
              .filter(Boolean)
              .join(" · ");
            const directionPrefix = item.direction === "outgoing" ? "To" : "From";
            const isRoommatePending =
              item.source === "roommate_request" && item.status === "pending";

            return (
              <article
                key={`${item.source}-${item.id}`}
                className="flex flex-col gap-4 rounded-[16px] border border-border bg-[var(--surface)] p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="flex items-start gap-3">
                    <CounterpartAvatar
                      name={item.counterpart.fullName}
                      avatarUrl={item.counterpart.avatarUrl}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {item.direction === "outgoing" ? (
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {directionHeading(item)}
                        </span>
                        <span className={statusBadgeClass(item.status)}>{item.status}</span>
                        <span className="text-xs text-muted-foreground">
                          {new Date(item.createdAt).toLocaleDateString()}
                        </span>
                      </div>

                      <h3 className="mt-1 mb-0 truncate text-base font-bold text-foreground">
                        <span className="font-semibold text-muted-foreground">
                          {directionPrefix}{" "}
                        </span>
                        {item.counterpart.fullName}
                      </h3>

                      {roleDetail ? (
                        <p className="mt-0.5 mb-0 text-xs text-muted-foreground">{roleDetail}</p>
                      ) : null}
                    </div>
                  </div>

                  {item.home ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-border bg-secondary/45 px-3.5 py-2.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-[var(--tint)] text-[var(--primary)]">
                          {item.home.kind === "property" ? (
                            <House className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <DoorOpen className="h-4 w-4" aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="m-0 truncate text-sm font-bold text-foreground">
                            {item.home.name}
                          </p>
                          <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                            <span>
                              {item.home.kind === "property"
                                ? `${item.home.type} · ${item.home.location}`
                                : `Shared room · ${item.home.capacity} ${item.home.capacity === 1 ? "bed" : "beds"}`}
                            </span>
                            <span>· ₹{item.home.rent.toLocaleString("en-IN")}/mo</span>
                          </p>
                        </div>
                      </div>

                      {item.home.kind === "property" ? (
                        <Button variant="outline" size="sm" asChild>
                          <Link to="/properties/$id" params={{ id: item.home.id }}>
                            View Home
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setSelectedSharedHome({
                              home: item.home as SharedPostHome,
                              personName: item.counterpart.fullName,
                            })
                          }
                        >
                          View Home
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                  ) : (
                    <p className="m-0 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Direct roommate connection · No property attached
                    </p>
                  )}

                  {item.message ? (
                    <p className="m-0 rounded-[10px] border border-border/70 bg-background/60 px-3 py-2 text-xs text-muted-foreground">
                      “{item.message}”
                    </p>
                  ) : null}
                </div>

                {isRoommatePending && (
                  <div className="record-actions self-start lg:self-center">
                    {item.direction === "outgoing" ? (
                      <Button
                        disabled={busy}
                        variant="outline"
                        onClick={() => respond(item.id, "withdrawn")}
                      >
                        Withdraw
                      </Button>
                    ) : (
                      <>
                        <Button disabled={busy} onClick={() => respond(item.id, "accepted")}>
                          Accept
                        </Button>
                        <Button
                          disabled={busy}
                          variant="outline"
                          onClick={() => respond(item.id, "rejected")}
                        >
                          Decline
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : allItems.length > 0 ? (
        <div className="rounded-[16px] border border-border bg-[var(--surface)] p-6 text-center">
          <p className="m-0 text-sm text-muted-foreground">
            No {filter === "outgoing" ? "sent" : "received"} requests match this filter.
          </p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => setFilter("all")}>
            Show all requests
          </Button>
        </div>
      ) : (
        <Empty
          title="No requests yet"
          description="When you find someone who feels like a good fit, send a request. It’s low pressure."
          action="Find roommates"
          to="/roommates"
        />
      )}

      <Dialog
        open={selectedSharedHome !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedSharedHome(null);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          {selectedSharedHome && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-xl">
                  <DoorOpen className="h-5 w-5 text-[var(--primary)]" aria-hidden="true" />
                  {selectedSharedHome.home.location}
                </DialogTitle>
                <DialogDescription>
                  Shared room details · Connected with {selectedSharedHome.personName}
                </DialogDescription>
              </DialogHeader>

              <DetailPhotoGallery
                paths={selectedSharedHome.home.imageUrls}
                alt={`Shared room in ${selectedSharedHome.home.location}`}
                fallback={
                  <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                    <DoorOpen size={36} />
                    <span className="text-sm">No photos added</span>
                  </div>
                }
              />

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-[12px] border border-border bg-secondary/40 p-3">
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                    Rent / person
                  </span>
                  <strong className="mt-1 block text-base text-foreground">
                    ₹{selectedSharedHome.home.rent.toLocaleString("en-IN")}/mo
                  </strong>
                </div>
                <div className="rounded-[12px] border border-border bg-secondary/40 p-3">
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    Beds available
                  </span>
                  <strong className="mt-1 block text-base text-foreground">
                    {selectedSharedHome.home.capacity}{" "}
                    {selectedSharedHome.home.capacity === 1 ? "bed" : "beds"}
                  </strong>
                </div>
                <div className="rounded-[12px] border border-border bg-secondary/40 p-3">
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                    Available
                  </span>
                  <strong className="mt-1 block text-base text-foreground">
                    {selectedSharedHome.home.availableFrom || "Available now"}
                  </strong>
                </div>
              </div>

              {selectedSharedHome.home.deposit > 0 && (
                <p className="m-0 text-sm text-muted-foreground">
                  Deposit: ₹{selectedSharedHome.home.deposit.toLocaleString("en-IN")}
                  {selectedSharedHome.home.totalRent > 0
                    ? ` · Total flat rent: ₹${selectedSharedHome.home.totalRent.toLocaleString("en-IN")}/mo`
                    : ""}
                </p>
              )}

              {selectedSharedHome.home.facilities.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selectedSharedHome.home.facilities.map((facility) => (
                    <Badge key={facility} variant="secondary" className="normal-case font-semibold">
                      {facility}
                    </Badge>
                  ))}
                </div>
              )}

              {selectedSharedHome.home.preferences && (
                <p className="m-0 text-sm text-muted-foreground">
                  <span className="font-semibold text-foreground">Looking for: </span>
                  {selectedSharedHome.home.preferences}
                </p>
              )}

              {selectedSharedHome.home.description && (
                <p className="m-0 whitespace-pre-line text-sm text-muted-foreground">
                  {selectedSharedHome.home.description}
                </p>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
