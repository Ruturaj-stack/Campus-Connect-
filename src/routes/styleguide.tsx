import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, House, ShieldCheck, Tag, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { SectionHeader } from "@/components/campus/section-header";
import { Empty } from "@/components/campus/empty";
import { pageHead } from "@/lib/campus";
import { BRAND_NAME, BRAND_TAGLINE } from "@/lib/brand";

export const Route = createFileRoute("/styleguide")({
  head: () =>
    pageHead(
      "Style guide",
      `Sunny Teal design system for ${BRAND_NAME}: colors, type, components, and states.`,
    ),
  component: Styleguide,
});

const colors = [
  { name: "Background", token: "--background", value: "#F4FAF8" },
  { name: "Surface", token: "--surface", value: "#FFFFFF" },
  { name: "Text", token: "--foreground", value: "#0E2A2B" },
  { name: "Muted", token: "--muted-foreground", value: "#53706F" },
  { name: "Primary", token: "--primary", value: "#0E8C84" },
  { name: "Primary strong", token: "--primary-strong", value: "#0B7A73" },
  { name: "Accent", token: "--accent", value: "#FF8A5B" },
  { name: "Border", token: "--border", value: "#CFE4DF" },
  { name: "Success", token: "--success", value: "#2E9E6B" },
  { name: "Warning", token: "--warning", value: "#E0A526" },
  { name: "Danger", token: "--danger/destructive", value: "#D9483B" },
];

function Swatch({ name, token, value }: { name: string; token: string; value: string }) {
  return (
    <div className="rounded-[16px] border border-border bg-card overflow-hidden">
      <div className="h-20 border-b border-border" style={{ background: `var(${token})` }} />
      <div className="p-4">
        <p className="text-sm font-bold text-foreground m-0">{name}</p>
        <p className="text-xs text-muted-foreground m-0 mt-1 font-mono">{token}</p>
        <p className="text-xs text-muted-foreground m-0 mt-1">{value}</p>
      </div>
    </div>
  );
}

function Styleguide() {
  return (
    <main className="container py-12 md:py-16 space-y-14">
      <div className="max-w-[760px]">
        <span className="eyebrow">DESIGN SYSTEM</span>
        <h1 className="mt-3 text-[40px] md:text-[48px] font-extrabold tracking-[-0.01em]">
          Sunny Teal
        </h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Friendly, clean, and trustworthy. This page is the shared visual source of truth for{" "}
          {BRAND_NAME} UI. The theme toggle in the navbar switches light/dark tokens.
        </p>
      </div>

      <section className="space-y-5">
        <SectionHeader
          eyebrow="TOKENS"
          title="Color palette"
          description="Flat colors only. Accent is for small highlights, never body text."
        />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {colors.map((c) => (
            <Swatch key={c.token} {...c} />
          ))}
        </div>
      </section>

      <section className="space-y-5">
        <SectionHeader
          eyebrow="TYPE"
          title="Typography"
          description="One family: Nunito Sans. DM Mono for tiny labels only."
        />
        <Card>
          <CardContent className="p-6 md:p-8 space-y-5">
            <div>
              <p className="text-xs font-mono uppercase tracking-[0.08em] text-muted-foreground mb-2">
                Hero / 800
              </p>
              <div className="text-[44px] md:text-[56px] font-extrabold leading-[1.1] tracking-[-0.01em] text-foreground">
                {BRAND_TAGLINE}
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-6 pt-2">
              <div className="space-y-3">
                <p className="text-xs font-mono uppercase tracking-[0.08em] text-muted-foreground">
                  Headings
                </p>
                <h1 className="text-[36px]">H1 - Page title (36)</h1>
                <h2 className="text-[28px]">H2 - Section title (28)</h2>
                <h3 className="text-[22px]">H3 - Card title (22)</h3>
                <h4 className="text-[18px]">H4 - Small heading (18)</h4>
              </div>
              <div className="space-y-3">
                <p className="text-xs font-mono uppercase tracking-[0.08em] text-muted-foreground">
                  Body
                </p>
                <p className="text-base text-foreground m-0">
                  Body 16 - A clear, friendly line that reads well on mobile.
                </p>
                <p className="text-sm text-muted-foreground m-0">
                  Small 14 - Secondary text for metadata and helper copy.
                </p>
                <p className="text-xs text-muted-foreground m-0">
                  Caption 12 - Used sparingly for timestamps and hints.
                </p>
                <p className="text-xs font-mono uppercase tracking-[0.08em] text-muted-foreground m-0 pt-2">
                  EYEBROW LABEL / DM MONO 12
                </p>
                <p className="text-[32px] font-bold text-foreground m-0">
                  ₹8,500{" "}
                  <span className="text-sm font-semibold text-muted-foreground">/ month</span>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="space-y-5">
        <SectionHeader
          eyebrow="COMPONENTS"
          title="Buttons & inputs"
          description="Pressable primary, calm secondary, visible focus."
        />
        <Card>
          <CardContent className="p-6 md:p-8 space-y-8">
            <div className="flex flex-wrap gap-3 items-center">
              <Button>
                Primary action <ArrowUpRight />
              </Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Destructive</Button>
              <Button disabled>Disabled</Button>
            </div>
            <div className="grid md:grid-cols-2 gap-6 max-w-[760px]">
              <div>
                <label className="field-label" htmlFor="sg-name">
                  Full name
                </label>
                <Input id="sg-name" placeholder="Aditi Sharma" />
              </div>
              <div>
                <label className="field-label" htmlFor="sg-budget">
                  Monthly budget
                </label>
                <Input id="sg-budget" type="number" placeholder="10000" />
              </div>
              <div className="md:col-span-2">
                <label className="field-label" htmlFor="sg-msg">
                  Message to owner
                </label>
                <textarea
                  id="sg-msg"
                  className="field"
                  rows={3}
                  placeholder="Hi, is this room available from next month?"
                />
                <p className="text-xs text-muted-foreground mt-2">
                  Labels sit above fields. Placeholder is a hint, not the label.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="space-y-5">
        <SectionHeader
          eyebrow="COMPONENTS"
          title="Tags & badges"
          description="Coral for attributes. Teal outline for verified/trust."
        />
        <div className="flex flex-wrap gap-3 items-center">
          <Badge variant="accent">Girls only</Badge>
          <Badge variant="accent">Food included</Badge>
          <Badge variant="accent">Near campus</Badge>
          <Badge variant="verified">
            <ShieldCheck className="size-3.5 mr-1" /> Verified
          </Badge>
          <Badge variant="outline">PG</Badge>
          <Badge>Default</Badge>
          <Badge variant="secondary">Secondary</Badge>
        </div>
      </section>

      <section className="space-y-5">
        <SectionHeader
          eyebrow="COMPONENTS"
          title="Listing card"
          description="Photo-first, calm surface, real content."
        />
        <div className="grid md:grid-cols-3 gap-6">
          <article className="property-card">
            <div className="property-photo">
              <div className="absolute inset-0 grid place-items-center bg-[linear-gradient(135deg,#DCEDEA_0%,#DCEDEA_50%,#C9DDDA_50%,#C9DDDA_100%)] text-[#53706F]">
                <House size={40} strokeWidth={1.5} />
              </div>
              <span className="property-type">PG</span>
              <button
                className="save-button inline-flex h-10 w-10 items-center justify-center"
                aria-label="Save home"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                >
                  <path d="M20.8 8.6a4.5 4.5 0 00-7.8-3L12 6.6l-1-1a4.5 4.5 0 00-7.8 3c0 1.4.6 2.7 1.6 3.6l7.2 7.2 7.2-7.2c1-.9 1.6-2.2 1.6-3.6z" />
                </svg>
              </button>
            </div>
            <div className="property-meta">
              <span>
                <ShieldCheck size={14} /> Verified listing
              </span>
              <span>
                <Users size={14} /> 2 beds
              </span>
            </div>
            <h3>Shree Sai PG</h3>
            <p>
              <span className="inline-flex items-center gap-1.5">
                <Tag size={14} /> 8 min walk to NMITD
              </span>
            </p>
            <div className="px-5 pb-1 flex gap-2 flex-wrap">
              <Badge variant="accent">Girls only</Badge>
              <Badge variant="verified">Verified</Badge>
            </div>
            <div className="property-price">
              ₹8,500<span>/ month</span>
              <Link to="/explore">View stay →</Link>
            </div>
          </article>

          <Card className="p-6 flex flex-col justify-center gap-4">
            <p className="text-xs font-mono uppercase tracking-[0.08em] text-muted-foreground m-0">
              Loading state
            </p>
            <Skeleton className="h-40 w-full rounded-[14px]" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-10 w-full" />
          </Card>

          <div className="flex items-center">
            <Empty
              title="No stays match this filter"
              description="Try a nearby area or a slightly higher budget. Good places show up fast around NMITD."
              action="Clear filters"
              to="/explore"
            />
          </div>
        </div>
      </section>

      <section className="space-y-5 pb-8">
        <SectionHeader
          eyebrow="VOICE"
          title="Copy examples"
          description="Friendly senior energy. Short. Useful."
        />
        <div className="grid md:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Do</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground space-y-2">
              <p className="m-0">"8 min walk to NMITD. Mess available."</p>
              <p className="m-0">"No rooms match this budget yet. Try ₹1,000 more?"</p>
              <p className="m-0">"Saved. You can compare it later."</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Don't</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground space-y-2">
              <p className="m-0">"Unlock seamless student living solutions."</p>
              <p className="m-0">"Revolutionize your accommodation journey."</p>
              <p className="m-0">"No data found." (say what's missing and what to do)</p>
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  );
}
