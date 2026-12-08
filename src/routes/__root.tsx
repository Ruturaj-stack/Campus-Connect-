import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { Compass, Home, RotateCcw } from "lucide-react";

import appCss from "../styles.css?url";
import { AccountProvider } from "@/features/account";
import { ThemeProvider } from "@/features/theme";
import { Header, Footer } from "@/components/campus/shell";
import { CompareBar } from "@/components/campus/compare-bar";
import { Toaster } from "@/components/ui/sonner";
import { registerOffline } from "@/lib/offline";
import { NotFoundIllustration } from "@/components/campus/illustrations";
import { Button } from "@/components/ui/button";

const storageOrigin = import.meta.env["VITE_SUPABASE_URL"]
  ? new URL(import.meta.env["VITE_SUPABASE_URL"]).origin
  : "";

function NotFoundComponent() {
  return (
    <div className="relative flex min-h-[70vh] items-center justify-center px-4 py-20">
      <div className="mx-auto max-w-lg text-center">
        <NotFoundIllustration className="mx-auto mb-6 w-full max-w-sm text-[var(--text)]" />
        <span className="eyebrow justify-center">Lost between lectures</span>
        <h1 className="mt-3 text-3xl font-bold tracking-[-0.01em] sm:text-4xl">
          This page moved out
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-sm text-muted-foreground">
          This page took a wrong turn. No broker involved, still confusing. Let&apos;s get you back
          somewhere useful.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg">
            <Link to="/">
              <Home className="h-4 w-4" />
              Back to home
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link to="/explore">
              <Compass className="h-4 w-4" />
              Browse stays
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-20">
      <div className="mx-auto max-w-lg text-center">
        <span className="empty-icon mb-5">
          <RotateCcw className="h-6 w-6" />
        </span>
        <h1 className="text-2xl font-bold tracking-[-0.01em] sm:text-3xl">
          Something interrupted the page
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-sm text-muted-foreground">
          That&apos;s on us. Give it another try — if it keeps happening, head home and we&apos;ll
          start fresh.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button
            size="lg"
            onClick={() => {
              router.invalidate();
              reset();
            }}
          >
            Try again
          </Button>
          <Button asChild variant="outline" size="lg">
            <a href="/">Go home</a>
          </Button>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Each content route sets its own head(); avoid global og:image/twitter:image here.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#F4FAF8" },
      { name: "theme-color", media: "(prefers-color-scheme: dark)", content: "#0C1B1C" },
      { title: "CampusConnect — Find your space. Find your people." },
      {
        name: "description",
        content: "Student accommodation and roommate connections, centered around your college.",
      },
      { name: "author", content: "CampusConnect" },
      { property: "og:title", content: "CampusConnect" },
      { property: "og:description", content: "Find your space. Find your people." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/icon-192.png" },
      ...(storageOrigin
        ? [{ rel: "preconnect", href: storageOrigin, crossOrigin: "anonymous" as const }]
        : []),
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  // Light is the default; system preference is applied before hydration to avoid flash.
  const themeScript = `(() => { try {
    const k = 'campusconnect-theme';
    const stored = localStorage.getItem(k);
    const sys = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    const resolved = stored === 'dark' || stored === 'light' ? stored : sys;
    document.documentElement.classList.toggle('dark', resolved === 'dark');
    document.documentElement.style.colorScheme = resolved;
  } catch {} })();`;

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  useEffect(() => {
    void registerOffline();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AccountProvider>
          <Header />
          <main id="main-content" className="min-h-[60vh]">
            <Outlet />
          </main>
          <Footer />
          <CompareBar />
          <Toaster />
        </AccountProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
