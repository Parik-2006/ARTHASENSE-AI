import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-rule">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p>
          ArthaSense AI · Research and decision support. Forecasts are uncertain and are not
          investment advice.
        </p>
        <nav aria-label="Explore ArthaSense" className="flex flex-wrap gap-x-4 gap-y-2">
          <Link href="/report-card">Report Card</Link>
          <Link href="/status">Releases</Link>
          <Link href="/methodology" className="hover:text-ink">
            Methodology
          </Link>
        </nav>
      </div>
    </footer>
  );
}
