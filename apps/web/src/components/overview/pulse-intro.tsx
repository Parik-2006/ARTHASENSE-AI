import Link from "next/link";

export function PulseIntro() {
  return (
    <>
      <div className="kicker">You’re viewing · Overview</div>
      <h1>
        <span>India’s</span> Economic <em>Pulse.</em>
      </h1>
      <p>
        Explore India’s economy in simple words. Discover what’s happening today, understand the past and explore what the future could look like.{" "}
        <Link
          href="/ask"
          prefetch={false}
          className="font-semibold text-accent underline"
        >
          Ask ArthaSense →
        </Link>
      </p>
    </>
  );
}
