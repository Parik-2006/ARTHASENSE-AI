import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { connection } from "next/server";
async function Year() {
  await connection();
  return (
    <>
      {new Date().toLocaleDateString("en-IN", {
        year: "numeric",
        timeZone: "Asia/Kolkata",
      })}
    </>
  );
}
export function SiteFooter() {
  return (
    <footer className="border-t border-rule">
      <div className="mx-auto max-w-7xl px-6 py-9 text-sm text-ink-muted">
        <Link
          className="flex items-center gap-3 text-xl font-semibold text-ink"
          href="/"
        >
          <Image src="/brand.webp" unoptimized width={58} height={34} alt="" />
          ArthaSense AI
        </Link>
        <p className="my-3">
          Explore India’s economy in simple words. Forecasts are uncertain and
          are not investment advice.
        </p>
        <nav
          className="flex flex-wrap gap-x-5 gap-y-3 font-semibold text-ink"
          aria-label="Explore ArthaSense"
          data-tour="sources"
        >
          {[
            ["/", "Overview"],
            ["/intelligence", "Economic Story"],
            ["/indicators", "Indicators"],
            ["/forecasting", "Forecasts"],
            ["/scenarios", "Your Money"],
            ["/ask", "Ask ArthaSense"],
            ["/report-card", "Report Card"],
            ["/status", "Releases"],
            ["/methodology", "Methodology"],
            ["#main", "Back to top ↑"],
          ].map(([href, label]) => (
            <Link key={href} prefetch={false} href={href}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-6 flex flex-wrap justify-between gap-3 border-t border-rule pt-5">
          <span>
            ©{" "}
            <Suspense>
              <Year />
            </Suspense>{" "}
            ArthaSense AI
          </span>
          <span>
            Designed &amp; Developed by{" "}
            <strong
              className="tracking-wider"
              style={{ color: "var(--ind-gdp)" }}
            >
              TEAM KRODHA
            </strong>
          </span>
        </div>
      </div>
    </footer>
  );
}
