import { createFileRoute } from "@tanstack/react-router";
import { Bath, BedDouble, MapPin, Sparkles, Wifi } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SectionHeader } from "@/components/campus/section-header";
import { StatCard } from "@/components/campus/primitives";
import { Tag } from "@/components/campus/tag";
import { EmptyState } from "@/components/campus/empty";
import { ListingCardSkeleton } from "@/components/campus/skeletons";
import { ThemeToggle } from "@/features/theme";
import { pageHead } from "@/lib/campus";

export const Route = createFileRoute("/styleguide")({
  head: () => pageHead("Styleguide", "Sunny Teal design system for CampusConnect."),
  component: StyleguidePage,
});

const colors = [
  ["--bg", "Background"],
  ["--surface", "Surface"],
  ["--text", "Text"],
  ["--muted", "Muted"],
  ["--primary", "Primary"],
  ["--primary-strong", "Primary strong"],
  ["--accent", "Accent (coral)"],
  ["--border", "Border"],
  ["--success", "Success"],
  ["--warning", "Warning"],
  ["--danger", "Danger"],
] as const;

function Swatch({ token, label }: { token: string; label: string }) {
  return (
    <div className="rounded-[16px] border border-border bg-surface p-3">
      <div
        className="h-16 rounded-[12px] border border-border"
        style={{ background: `var(${token})` }}
        aria-hidden="true"
      />
      <p className="mt-3 mb-0 font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 mb-0 text-sm font-semibold text-foreground">{token}</p>
    </div>
  );
}

function DemoListingCard() {
  return (
    <article className="property-card">
      <div className="property-photo pattern-teal">
        <span className="property-type">PG</span>
        <span className="absolute right-3 bottom-3 z-[2]">
          <span className="sticker">Made for NMITD</span>
        </span>
      </div>
      <div className="property-body">
        <div className="property-meta">
          <span>
            <BedDouble size={13} aria-hidden="true" />2 beds available
          </span>
          <span className="price-pill">
            ₹8,500 <small>/mo</small>
          </span>
        </div>
        <h3 className="text-[1.2rem]">Sunny room near campus</h3>
        <p>
          <MapPin size={13} aria-hidden="true" />
          <span>Shelar Nagar, Dombivli East</span>
        </p>
        <p className="text-[12px] text-muted-foreground">9 min walk to NMITD</p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Tag tone="coral">Girls only</Tag>
          <Tag tone="coral">Food included</Tag>
          <Tag tone="teal">Verified</Tag>
        </div>
        <div className="property-price">
          <span className="text-[12px] text-muted-foreground">Deposit ₹10,000</span>
          <span className="ml-auto inline-flex items-center gap-1 text-sm font-bold text-[var(--primary-strong)]">
            View room
          </span>
        </div>
      </div>
    </article>
  );
}

function StyleguidePage() {
  return (
    <div className="container section space-y-16">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-8">
        <div>
          <span className="eyebrow">Design system</span>
          <h1 className="mt-4 text-[clamp(2.25rem,5vw,3.5rem)] font-extrabold leading-[1.15] tracking-[-0.01em]">
            Sunny Teal
          </h1>
          <p className="mt-3 max-w-2xl text-base">
            Flat, warm, and easy to trust. This page shows the core tokens and components used
            across CampusConnect. Toggle theme to check both modes.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="mono-label">Theme</span>
          <ThemeToggle />
        </div>
      </div>

      <section aria-labelledby="colors-heading">
        <SectionHeader
          eyebrow="01 / Tokens"
          title={<span id="colors-heading">Colors</span>}
          description="Flat colors only. Accent coral is for small highlights, not body text on white."
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {colors.map(([token, label]) => (
            <Swatch key={token} token={token} label={label} />
          ))}
        </div>
      </section>

      <section aria-labelledby="type-heading">
        <SectionHeader
          eyebrow="02 / Typography"
          title={<span id="type-heading">Type scale</span>}
          description="Nunito Sans for everything. DM Mono only for small eyebrow labels and price pills."
        />
        <div className="rounded-[16px] border border-border bg-surface p-6 md:p-8">
          <p className="mono-label mb-3">Hero / 48-56</p>
          <p className="font-sans text-[clamp(3rem,6vw,3.5rem)] leading-[1.1] font-extrabold tracking-[-0.01em] text-foreground">
            Find your <span className="text-[var(--primary)]">space.</span>
            <br />
            Find your <span className="text-[var(--primary)]">people.</span>
          </p>
          <div className="my-6 h-px bg-border" />
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-3">
              <p className="font-sans text-[2.25rem] font-bold leading-tight tracking-[-0.01em] text-foreground">
                H1 / 36px
              </p>
              <p className="font-sans text-[1.75rem] font-bold leading-tight tracking-[-0.01em] text-foreground">
                H2 / 28px
              </p>
              <p className="font-sans text-[1.375rem] font-bold leading-tight tracking-[-0.01em] text-foreground">
                H3 / 22px
              </p>
              <p className="font-sans text-[1.125rem] font-bold leading-tight tracking-[-0.01em] text-foreground">
                H4 / 18px
              </p>
            </div>
            <div className="space-y-3">
              <p className="text-base text-foreground">
                Body / 16px. Rooms and roommates near NMITD, checked by students.
              </p>
              <p className="text-sm text-muted-foreground">
                Small / 14px. No brokers. No random WhatsApp groups.
              </p>
              <p className="font-mono text-[12px] uppercase tracking-[0.12em] text-muted-foreground">
                Caption / 12px DM Mono
              </p>
              <p className="font-sans text-2xl font-bold text-[var(--primary-strong)]">
                ₹8,500<span className="text-sm text-muted-foreground"> /mo</span>
              </p>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="buttons-heading">
        <SectionHeader
          eyebrow="03 / Actions"
          title={<span id="buttons-heading">Buttons</span>}
          description="Primary uses the hard press shadow. Secondary is outlined. Ghost stays quiet."
        />
        <div className="flex flex-wrap items-center gap-4 rounded-[16px] border border-border bg-surface p-6">
          <Button>Primary action</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button disabled>Disabled</Button>
          <Button size="sm">Small</Button>
        </div>
      </section>

      <section aria-labelledby="inputs-heading">
        <SectionHeader
          eyebrow="04 / Forms"
          title={<span id="inputs-heading">Inputs</span>}
          description="Labels sit above fields. Focus uses a clear teal ring."
        />
        <div className="grid gap-6 rounded-[16px] border border-border bg-surface p-6 md:max-w-2xl">
          <div>
            <label htmlFor="sg-area" className="field-label mt-0">
              Area
            </label>
            <Input id="sg-area" placeholder="Dombivli East, Shelar Nagar" />
            <p className="field-hint">Try a neighbourhood or landmark near NMITD.</p>
          </div>
          <div>
            <label htmlFor="sg-budget" className="field-label mt-0">
              Monthly budget
            </label>
            <Input id="sg-budget" placeholder="₹8,000" inputMode="numeric" />
          </div>
          <div>
            <label htmlFor="sg-note" className="field-label mt-0">
              Note to owner
            </label>
            <Textarea id="sg-note" placeholder="Hi, I'm a first-year NMITD student..." />
          </div>
        </div>
      </section>

      <section aria-labelledby="tags-heading">
        <SectionHeader
          eyebrow="05 / Labels"
          title={<span id="tags-heading">Tags</span>}
          description="Coral for attributes. Teal for verification. Neutral for metadata."
        />
        <div className="flex flex-wrap gap-3 rounded-[16px] border border-border bg-surface p-6">
          <Tag tone="coral">Girls only</Tag>
          <Tag tone="coral">Food included</Tag>
          <Tag tone="coral">Curfew 10 PM</Tag>
          <Tag tone="teal">Verified</Tag>
          <Tag tone="teal">Owner replied</Tag>
          <Tag tone="neutral">PG</Tag>
          <Tag tone="neutral">2 beds</Tag>
          <Tag tone="success">Available</Tag>
          <Tag tone="warning">Filling fast</Tag>
          <Badge variant="default">Badge teal</Badge>
          <Badge variant="coral">Badge coral</Badge>
        </div>
      </section>

      <section aria-labelledby="cards-heading">
        <SectionHeader
          eyebrow="06 / Components"
          title={<span id="cards-heading">Cards</span>}
          description="Listing cards keep photos calm, prices readable, and details honest."
        />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,20rem)_minmax(0,1fr)]">
          <DemoListingCard />
          <ListingCardSkeleton />
          <div className="space-y-6">
            <StatCard
              label="Rooms near NMITD"
              value="12"
              hint="Real count from Supabase"
              icon={<Sparkles className="h-4 w-4" />}
            />
            <Card>
              <CardHeader>
                <CardTitle>Safety checklist</CardTitle>
                <CardDescription>Small checks before you pay any deposit.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-muted-foreground">
                <p className="flex items-center gap-2">
                  <Wifi className="h-4 w-4 text-[var(--primary)]" /> Visit the room in person.
                </p>
                <p className="flex items-center gap-2">
                  <Bath className="h-4 w-4 text-[var(--primary)]" /> Ask what rent includes.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <section aria-labelledby="empty-heading">
        <SectionHeader
          eyebrow="07 / States"
          title={<span id="empty-heading">Empty state</span>}
          description="A plain illustration, a useful message, and one clear next step."
        />
        <EmptyState
          title="No rooms match this filter."
          description="Try a wider budget or drop one amenity. NMITD area listings are limited, so small changes help."
          action="Clear filters"
          to="/explore"
        />
      </section>
    </div>
  );
}
