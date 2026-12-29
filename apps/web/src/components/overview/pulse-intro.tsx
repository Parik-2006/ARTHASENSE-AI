import Link from "next/link";

export function PulseIntro() {
  return (
    <>
      <div className="kicker">India · Economic intelligence</div>
      <h1>
        India’s Economic <em>Pulse.</em>
      </h1>
      <p>
        See how India is growing, what prices mean for your money and what
        models expect next.{" "}
        <Link href="/ask" prefetch={false} className="font-semibold text-accent underline">Ask ArthaSense →</Link>
      </p>
    </>
  );
}
