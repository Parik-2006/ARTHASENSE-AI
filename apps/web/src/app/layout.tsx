import type { Metadata } from "next";
import { Suspense } from "react";
import "@fontsource-variable/newsreader";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "./globals.css";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { PRODUCTION_SITE_URL } from "@/lib/api-config";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.ARTHASENSE_SITE_URL?.trim() || PRODUCTION_SITE_URL,
  ),
  title: {
    default: "ArthaSense AI",
    template: "%s · ArthaSense AI",
  },
  description:
    "Indian economic intelligence: official statistics, evaluated forecasts and an honest record of forecast accuracy.",
};

import { Transitions } from "@/components/layout/transitions";
import "./experience.css";
import { Directory } from "@/components/intelligence/story/directory";
import { AskEntry } from "@/components/ask/entry";
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col bg-bg text-ink">
        {process.env.NEXT_PUBLIC_ARTHASENSE_LOCAL_FIXTURES === "1" && (
          <aside
            className="bg-warn px-4 py-2 text-center text-white"
            role="note"
          >
            Local test preview · GDP figures and GDP forecasts are synthetic,
            including exports. Other series use cached snapshots with incomplete
            coverage.
          </aside>
        )}
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-surface focus:px-3 focus:py-2"
        >
          Skip to content
        </a>
        <Suspense
          fallback={
            <div className="h-[var(--mast)] border-b border-rule bg-surface" />
          }
        >
          <SiteHeader />
        </Suspense>
        <main
          id="main"
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8"
        >
          {children}
          <Suspense fallback={null}>
            <Directory />
          </Suspense>
          <Suspense fallback={null}>
            <AskEntry />
          </Suspense>
        </main>
        <Suspense fallback={null}>
          <Transitions />
        </Suspense>
        <SiteFooter />
      </body>
    </html>
  );
}
