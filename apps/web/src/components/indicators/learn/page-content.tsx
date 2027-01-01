import { Suspense, type ReactNode } from "react";
import { getHeadlines } from "@/lib/api";
import { readHistory } from "@/components/intelligence/life/data";
import { validHistory } from "@/components/research/validation";
import { Health, snapshot } from "./release";
import { Refresh } from "@/components/intelligence/story/refresh";
import Link from "next/link";
import { monthNumber } from "@/lib/indicator";
import { indiaStamp } from "@/lib/presentation";

import { Experience } from "./experience";
import { type Story } from "./economics";

async function Release({ story }: { story: Story }) {
  const h = (await getHeadlines()).find(
    (r) =>
      r.indicator.toLowerCase() === story.id &&
      r.base_year === story.base &&
      monthNumber(r.period) === story.rows.at(-1)?.n,
  );
  const today = new Date().toLocaleDateString("sv-SE", {
    timeZone: "Asia/Kolkata",
  });
  return (
    <small>
      {h?.classification}{" "}
      {h?.published_at
        ? "· Published " + indiaStamp(h.published_at)
        : "Publication date unavailable"}{" "}
      ·{" "}
      {h?.next_release
        ? (today > h.next_release ? "Scheduled date passed · " : "Expected ") +
          indiaStamp(h.next_release)
        : "Next date unconfirmed"}{" "}
      ·{" "}
      <Link href={"/status?indicator=" + story.id + "#archive"}>
        Calendar &amp; revisions {h ? "(" + h.revised_periods + ")" : ""}
      </Link>
    </small>
  );
}
export async function PageContent({
  story,
  children,
}: {
  story: Story;
  children: ReactNode;
}) {
  const archive = async (id: Story["id"]) => {
    const r = await readHistory(id).catch(() => null);
    if (!r || r.status !== 200 || !validHistory(r.body, id)) return [];
    const records = r.body;
    return records.history.map((x) => ({
      ...x,
      revised: records.revisions.some((o) => o.period === x.period),
    }));
  };
  const [records, consumer] = await Promise.all([
    archive(story.id),
    story.id === "wpi" ? archive("cpi") : [],
  ]);
  const data = await snapshot(story.id);
  const rows = data.rows;
  return (
    <>
      <Refresh />
      <Experience
        story={story}
        health={
          <Health id={story.id} data={data} headline={story.rows.at(-1)?.n} />
        }
        release={
          <Suspense fallback={<small>Checking publication…</small>}>
            <Release story={story} />
          </Suspense>
        }
        dataset={{ rows, records, consumer }}
      >
        {children}
      </Experience>
    </>
  );
}
