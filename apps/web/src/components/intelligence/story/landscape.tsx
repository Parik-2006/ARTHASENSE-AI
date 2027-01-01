import { useState } from "react";
import views from "./views.json";
export type View = keyof typeof views;
export function sources(name: View, ext = "avif") {
  return views[name].widths
    .map(
      (w) =>
        "/images/economic-story/views/" +
        name +
        "-" +
        w +
        "." +
        ext +
        " " +
        w +
        "w",
    )
    .join(", ");
}
export function Landscape({
  name,
  kind = "wall",
  hero = false,
}: {
  name: View;
  kind?: "wall" | "tile" | "process";
  hero?: boolean;
}) {
  const [shown, setShown] = useState(name);
  const sizes =
    kind === "tile"
      ? "(max-width:700px) 40vw, 200px"
      : kind === "process"
        ? "(max-width:700px) 90vw, 680px"
        : "(max-width:1300px) 100vw, 1240px";
  return (
    <div className={"landscape " + kind} aria-hidden="true">
      {(shown === name ? [shown] : [shown, name]).map((id) => (
        <picture
          key={id}
          data-view={id}
          className={shown !== id ? "incoming" : ""}
        >
          <source type="image/avif" srcSet={sources(id)} sizes={sizes} />
          <img
            src={"/images/economic-story/views/" + id + "-480.webp"}
            srcSet={sources(id, "webp")}
            sizes={sizes}
            alt=""
            decoding="async"
            fetchPriority={hero && shown === id ? "high" : "auto"}
            onLoad={async (e) => {
              const img = e.currentTarget;
              if (id === shown) return;
              try {
                await img.decode();
              } catch {
                if (!img.naturalWidth) return;
              }
              if (!img.isConnected) return;
              const noMotion = matchMedia(
                "(prefers-reduced-motion: reduce)",
              ).matches;
              if (!noMotion)
                await img
                  .animate(
                    [
                      { opacity: 0, transform: "scale(1.03)" },
                      { opacity: 1, transform: "scale(1)" },
                    ],
                    { duration: 510, easing: "ease-out", fill: "forwards" },
                  )
                  .finished.catch(() => {});
              if (img.isConnected) setShown(id);
            }}
            onError={(e) => {
              e.currentTarget.hidden = true;
            }}
          />
        </picture>
      ))}
    </div>
  );
}
export function ViewCredits() {
  return (
    <details>
      <summary>Industrial and sector photography</summary>
      <p>
        Wikimedia Commons · resized and cropped for display. Each adaptation
        retains the linked licence. Industrial processes include international
        examples.
      </p>
      {Object.entries(views).map(([id, m]) => (
        <p key={id}>
          <a href={m.source}>{id}</a> · {m.author} ·{" "}
          {m.terms ? <a href={m.terms}>{m.licence}</a> : m.licence}
        </p>
      ))}
    </details>
  );
}
