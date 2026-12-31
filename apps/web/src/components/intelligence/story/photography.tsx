import { useEffect, useRef, useState, type ReactNode } from "react";
import photos from "./photos.json";
export type Photo = keyof typeof photos;
export function Frame({
  name,
  alt = "",
  hero = false,
  backdrop = false,
}: {
  name: Photo;
  alt?: string;
  hero?: boolean;
  backdrop?: boolean;
}) {
  const info = photos[name],
    scene = backdrop;
  const [failed, fail] = useState(false);
  const path = "/images/economic-story/" + info.path + "-";
  const set = (widths: number[], ext: string, prefix = "") =>
    widths.map((w) => path + prefix + w + "." + ext + " " + w + "w").join(", ");
  const sizes =
    alt && name === "fields"
      ? "580px"
      : scene
        ? "(max-width: 1300px) 100vw, 1240px"
        : name === "basket"
          ? "(min-width: 600px) 200px, 38vw"
          : info.path.startsWith("places")
            ? "(max-width: 700px) 45vw, 260px"
            : "110px";
  return failed ? (
    <span className="unpictured">{alt && "Photo unavailable"}</span>
  ) : (
    <picture className={scene ? "scenic" : "still"}>
      {info.mobile.length > 0 && (
        <>
          <source
            media="(max-width: 700px)"
            type="image/avif"
            srcSet={set(info.mobile, "avif", "m")}
            sizes={sizes}
          />
          <source
            media="(max-width: 700px)"
            type="image/webp"
            srcSet={set(info.mobile, "webp", "m")}
            sizes={sizes}
          />
          <source
            type="image/avif"
            srcSet={set(info.widths, "avif")}
            sizes={sizes}
          />
        </>
      )}
      {/* Local pre-encoded picture sources include separately composed mobile crops. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        alt={alt}
        src={path + info.widths[0] + ".webp"}
        srcSet={set(info.widths, "webp")}
        sizes={sizes}
        width={scene ? 1200 : 320}
        height={scene ? 800 : 240}
        loading={hero ? "eager" : "lazy"}
        fetchPriority={hero ? "high" : "low"}
        decoding="async"
        onError={() => fail(true)}
      />
    </picture>
  );
}
export function Nearby({ children }: { children: ReactNode }) {
  const el = useRef<HTMLSpanElement>(null);
  const [ready, show] = useState(false);
  useEffect(() => {
    const target = el.current;
    if (!target) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          show(true);
          observer.disconnect();
        }
      },
      { rootMargin: "100px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  return (
    <span className="nearby" ref={el}>
      {ready && children}
    </span>
  );
}
export function Images({
  items,
  value,
  onPick,
  label,
}: {
  items: readonly (readonly [Photo, string])[];
  value: number;
  onPick: (i: number) => void;
  label: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={"photoChoices count" + items.length}
    >
      {items.map(([photo, text], i) => (
        <button
          type="button"
          key={photo}
          aria-pressed={i === value}
          onClick={() => onPick(i)}
        >
          <Frame name={photo} />
          <span>{text}</span>
        </button>
      ))}
    </div>
  );
}
export function Credits() {
  const [open, set] = useState(false);
  return (
    <details
      className="photoCredits"
      onToggle={(e) => set(e.currentTarget.open)}
    >
      <summary>Photography & licences</summary>
      {open && (
        <>
          <p>
            Representative photographs from Wikimedia Commons. They illustrate
            places and objects independently of observation dates. We cropped,
            isolated, resized and compressed images. Each adaptation retains its
            source licence.
          </p>
          <ul>
            {Object.values(photos).map((p) => (
              <li key={p.source}>
                <a href={p.source} target="_blank" rel="noreferrer">
                  {p.title.replaceAll("_", " ")}
                </a>{" "}
                · {p.author} ·{" "}
                {p.terms ? <a href={p.terms}>{p.licence}</a> : p.licence}
              </li>
            ))}
          </ul>
        </>
      )}
    </details>
  );
}
