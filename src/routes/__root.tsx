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

import appCss from "../styles.css?url";
import { AccountProvider } from "@/features/account";
import { Header, Footer } from "@/components/campus/shell";
import { ChatWidgetMount } from "@/components/chat/ChatWidgetMount";
import { Toaster } from "@/components/ui/sonner";
import { registerOffline } from "@/lib/offline";
import { BRAND_NAME, BRAND_TAGLINE } from "@/lib/brand";

const THEME_INIT = `(function(){try{var t=localStorage.getItem('cc-theme');var d=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';var theme=(t==='light'||t==='dark')?t:d;document.documentElement.classList.toggle('dark',theme==='dark');document.documentElement.style.colorScheme=theme;}catch(e){}})();`;

function NotFoundComponent() {
  return (
    <div className="flex items-center justify-center bg-background px-6 py-16 md:py-24">
      <div className="max-w-md text-center">
        <p className="eyebrow mb-3">WRONG TURN</p>
        <h1 className="text-6xl font-extrabold text-foreground">404</h1>
        <h2 className="mt-4 text-2xl font-bold text-foreground">Page not found</h2>
        <p className="mt-3 text-base text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-8">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-[12px] bg-(--primary-strong) px-5 py-3 text-sm font-bold text-[var(--primary-foreground)] shadow-[0_3px_0_var(--primary-strong)] transition-transform hover:-translate-y-px active:translate-y-0.5 active:shadow-none"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex items-center justify-center bg-background px-6 py-16 md:py-24">
      <div className="max-w-md text-center">
        <p className="eyebrow mb-3">SOMETHING BROKE</p>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">This page didn't load</h1>
        <p className="mt-3 text-base text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-[12px] bg-(--primary-strong) px-5 py-3 text-sm font-bold text-[var(--primary-foreground)] shadow-[0_3px_0_var(--primary-strong)] transition-transform hover:-translate-y-px active:translate-y-0.5 active:shadow-none"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-[12px] border border-border bg-card px-5 py-3 text-sm font-bold text-foreground transition-colors hover:bg-secondary"
          >
            Go home
          </a>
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
      { name: "theme-color", content: "#0E8C84" },
      { title: `${BRAND_NAME} - ${BRAND_TAGLINE}` },
      {
        name: "description",
        content: "Student accommodation and roommate connections, centered around your college.",
      },
      { name: "author", content: BRAND_NAME },
      { name: "apple-mobile-web-app-title", content: BRAND_NAME },
      { property: "og:title", content: BRAND_NAME },
      { property: "og:site_name", content: BRAND_NAME },
      { property: "og:description", content: BRAND_TAGLINE },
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
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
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
      <AccountProvider>
        <Header />
        <Outlet />
        <Footer />
        <ChatWidgetMount />
        <Toaster />
      </AccountProvider>
    </QueryClientProvider>
  );
}
