import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { ThemeProvider } from "../lib/theme";
import { AuthProvider } from "../lib/auth";
import { registerRadarMeServiceWorker } from "../lib/register-service-worker";
import { AppShell } from "../components/layout/AppShell";
import { RadarSitePreloader } from "../components/loading/RadarSitePreloader";
import { ErrorBoundary } from "../components/ErrorBoundary";

function NotFoundComponent() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    console.error("[RADARMe] Root route error", error);
  }, [error]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn&apos;t load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // Preserve arbitrary query parameters used by previews, E2E checks, and integrations.
  validateSearch: (search) => search,
  head: ({ matches }) => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content:
          "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover",
      },
      { title: "RADARMe" },
      {
        name: "description",
        content: "The iNDUSTRYKit.",
      },
      { name: "author", content: "RADARCharts by REM" },
      { name: "theme-color", content: "#0a0a0a" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "RADARMe" },
      { property: "og:title", content: "RADARMe" },
      {
        property: "og:description",
        content: "The iNDUSTRYKit.",
      },
      { property: "og:url", content: "https://remradar-radarme.remradar.workers.dev/" },
      { property: "og:type", content: "website" },
      {
        property: "og:image",
        content:
          "https://remradar-radarme.remradar.workers.dev/media/radar-assets/magazine-interview.jpg",
      },
      { property: "og:image:alt", content: "RADARMe artist interview in a recording studio" },
      { property: "og:image:width", content: "1600" },
      { property: "og:image:height", content: "900" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "RADARMe" },
      {
        name: "twitter:description",
        content: "The iNDUSTRYKit.",
      },
      {
        name: "twitter:image",
        content:
          "https://remradar-radarme.remradar.workers.dev/media/radar-assets/magazine-interview.jpg",
      },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800&family=DM+Mono:wght@400;500&family=Newsreader:ital,opsz,wght@0,6..72,400..500;1,6..72,400&family=Oswald:wght@500;600&family=Space+Mono:wght@400;700&display=swap",
      },
      { rel: "manifest", href: "/manifest.webmanifest" },
      ...(matches.some((match) => String(match.routeId) === "/remradar")
        ? []
        : [{ rel: "canonical", href: "https://remradar-radarme.remradar.workers.dev/" }]),
      // App identity: the STAY AKTIV mark is the official icon.
      {
        rel: "preload",
        as: "image",
        href: "/media/brand/stay-aktiv-mark.webp",
        type: "image/webp",
      },
      { rel: "icon", href: "/media/brand/stay-aktiv-icon.svg", type: "image/svg+xml" },
      { rel: "icon", href: "/media/brand/app-icon-32.png", type: "image/png", sizes: "32x32" },
      { rel: "icon", href: "/media/brand/app-icon-192.png", type: "image/png", sizes: "192x192" },
      { rel: "apple-touch-icon", href: "/media/brand/apple-touch-icon.png", sizes: "180x180" },
      { rel: "mask-icon", href: "/media/brand/stay-aktiv-icon.svg", color: "#0a0c10" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <HeadContent />
      </head>
      <body className="min-h-dvh bg-background text-foreground">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const routerStatus = useRouterState({ select: (s) => s.status });
  const initialPathname = useRef(pathname).current;
  const [initialLoading, setInitialLoading] = useState(true);

  useEffect(() => {
    registerRadarMeServiceWorker();
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(
      () => setInitialLoading(false),
      initialPathname === "/" ? 720 : 420,
    );
    return () => window.clearTimeout(timer);
  }, [initialPathname]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Home") return;
      const target = event.target as HTMLElement | null;
      if (
        target?.isContentEditable ||
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      )
        return;
      event.preventDefault();
      void router.navigate({ to: "/" });
    };
    const preventPinchZoom = (event: TouchEvent) => {
      if (event.touches.length > 1) event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("touchmove", preventPinchZoom, { passive: false });
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("touchmove", preventPinchZoom);
    };
  }, [router]);

  const showPreloader = initialLoading || routerStatus === "pending";
  const preloaderLabel = pathname === "/" ? "Tuning the signal…" : "Loading RADAR Studio…";
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <AppShell>
              <div key={pathname} className="route-transition">
                <Outlet />
              </div>
            </AppShell>
            <RadarSitePreloader visible={showPreloader} label={preloaderLabel} minVisibleMs={260} />
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
