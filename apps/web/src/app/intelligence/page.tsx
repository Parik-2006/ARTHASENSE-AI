import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { load } from "@/components/intelligence/story/load";
import { Atlas } from "@/components/intelligence/story/atlas";
import "./story.css";
export const metadata = { title: "India’s Economic Story" };
async function Readings() {
  await connection();
  return <Atlas data={await load()} />;
}
export default function Page() {
  return (
    <div className="econ">
      <div className="eyeline">India · Economic intelligence</div>
      <h1>India’s Economic Story</h1>
      <p>
        Discover how prices change, industries operate and India’s economy
        grows. Travel through the past and experience economics through
        interactive stories.
      </p>
      <p>
        <Link prefetch={false} href="/">
          Today’s numbers · Overview ↗
        </Link>{" "}
        ·{" "}
        <Link prefetch={false} href="/forecasting">
          Explore forecasts ↗
        </Link>
      </p>
      <Suspense
        fallback={
          <div className="econLoad" role="status">
            Loading economic readings…
          </div>
        }
      >
        <Readings />
      </Suspense>
    </div>
  );
}
