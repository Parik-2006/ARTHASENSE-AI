import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { load } from "@/components/intelligence/story/load";
import { Atlas } from "@/components/intelligence/story/atlas";
import "./story.css";
import photos from "@/components/intelligence/story/photos.json";
async function Hero({
  query,
}: {
  query: PageProps<"/intelligence">["searchParams"];
}) {
  const params = await query,
    k = params.indicator ?? params.topic ?? "cpi";
  if (k === "gdp" || k === "iip") {
    const name = k === "gdp" ? "fields" : "plant";
    return (
      <link
        rel="preload"
        as="image"
        fetchPriority="high"
        type="image/avif"
        imageSizes="(max-width:1300px) 100vw, 1240px"
        imageSrcSet={[160, 320, 480, 768, 1280, 1920]
          .map(
            (w) =>
              "/images/economic-story/views/" +
              name +
              "-" +
              w +
              ".avif " +
              w +
              "w",
          )
          .join(", ")}
      />
    );
  }
  if (k !== "wpi" && k !== "cpi") return null;
  const photo = photos[k === "wpi" ? "dock" : "market"];
  return (
    <>
      {[true, false].map((mobile) => (
        <link
          key={String(mobile)}
          rel="preload"
          as="image"
          type="image/avif"
          media={mobile ? "(max-width: 700px)" : "(min-width: 701px)"}
          fetchPriority="high"
          imageSizes="(max-width: 1300px) 100vw, 1240px"
          imageSrcSet={(mobile ? photo.mobile : photo.widths)
            .map(
              (w) =>
                "/images/economic-story/" +
                photo.path +
                "-" +
                (mobile ? "m" : "") +
                w +
                ".avif " +
                w +
                "w",
            )
            .join(", ")}
        />
      ))}
    </>
  );
}
export const metadata = { title: "India’s Economic Story" };
async function Readings() {
  await connection();
  return <Atlas data={await load()} />;
}
export default function Page({ searchParams }: PageProps<"/intelligence">) {
  return (
    <div className="econ">
      <Suspense fallback={null}>
        <Hero query={searchParams} />
      </Suspense>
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
