import Link from "next/link";
import { connection } from "next/server";
import { readFile } from "node:fs/promises";
import { Art } from "../forecasting/predict/art";
import type { Code } from "../research/math";
const routes = [
  [
    "gdp",
    "/intelligence",
    "Explore economic history",
    "See how India’s economy has changed.",
    "M10 50H105M20 46V28H34V46M48 46V21H62V46M76 46V12H90V46M10 22L45 10L63 13L99 2",
  ],
  [
    "iip",
    "/forecasting",
    "Explore predictions",
    "Compare models and try a prediction.",
    "M5 48L24 28L41 34L58 23Q78 25 104 6M58 23L104 27M58 23Q85 29 104 48",
  ],
  [
    "cpi",
    "/scenarios",
    "Your money",
    "Explore how prices affect your salary.",
    "M18 12H90V52H18ZM19 12L73 2V12M90 22H67Q54 32 67 42H96V22ZM74 32H76",
  ],
  [
    "wpi",
    "/methodology",
    "How it works",
    "Follow the data behind each result.",
    "M55 50Q38 39 9 44V6Q36 1 55 12Q78 1 101 6V44Q78 39 55 50V12M22 18L42 21M22 28L42 31M68 21L89 18M68 31L89 28",
  ],
];
export function Routes() {
  return (
    <section className="home-block">
      <h2>Where would you like to go?</h2>
      <div className="routeShelf">
        {routes.map(([k, href, title, desc, d]) => (
          <Link
            key={k}
            prefetch={false}
            href={href}
            style={{ color: "var(--ind-" + k + ")" }}
          >
            <svg
              viewBox="0 -3 112 60"
              aria-hidden="true"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              fill="none"
            >
              <circle
                cx="58"
                cy="28"
                r="28"
                fill="currentColor"
                opacity=".09"
              />
              <path d={d} />
            </svg>
            <strong>{title} →</strong>
            <span>{desc}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
type Edition = {
  updated: string;
  articles: {
    title: string;
    link: string;
    date: string;
    code: Code | "Money";
    why: string;
    what: string;
  }[];
};
export async function Weekly() {
  await connection();
  const data: Edition | null = await readFile("weekly.json", "utf8")
    .then((t) => JSON.parse(t))
    .catch(() => null);
  const now = new Date(new Date().getTime() + 19800000 - 7 * 3600000);
  now.setUTCDate(now.getUTCDate() - ((now.getUTCDay() + 6) % 7));
  now.setUTCHours(0, 0, 0, 0);
  const stale =
    data &&
    new Date(data.updated).getTime() < now.getTime() - 19800000 + 7 * 3600000;
  return (
    <section className="home-block" id="insights" data-tour="insight">
      <div className="title-row">
        <h2>India This Week</h2>
        {data && (
          <span>
            {stale ? "Older edition · refresh overdue" : "Weekly edition"} ·
            Last updated {data.updated.slice(0, 10)} IST
          </span>
        )}
      </div>
      <p>
        Discover the developments shaping India, from household credit to
        industry and growth.
      </p>
      <div className="edition">
        {data?.articles.map(({ title, date, code, why, what, link }, i) => (
          <article key={link}>
            {i === 0 && <Art code={code === "Money" ? "cpi" : code} />}
            <small>
              Reserve Bank of India · <time>{date}</time>
            </small>
            <h3>
              <a href={link} rel="noreferrer" target="_blank">
                {title} ↗
              </a>
            </h3>
            <p>{what}</p>
            <p>
              <strong>Why it matters</strong> · {why}
            </p>
            <Link
              prefetch={false}
              href={
                code === "Money"
                  ? "/scenarios"
                  : "/intelligence?indicator=" + code
              }
            >
              Explore {code === "Money" ? "Your Money" : code.toUpperCase()} →
            </Link>
          </article>
        )) ?? (
          <p>
            Weekly releases unavailable.{" "}
            <a href="https://www.rbi.org.in/">Visit the RBI ↗</a>
          </p>
        )}
      </div>
    </section>
  );
}
