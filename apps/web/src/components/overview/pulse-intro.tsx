import Link from "next/link";

export function PulseIntro() {
  return (
    <>
      <div className="kicker">India · Economic intelligence</div>
      <h1>
        <span>India’s</span> Economic <em>Pulse.</em>
      </h1>
      <p>
        Understand how India’s economy is growing, how prices are changing and
        what it means for your money.{" "}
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
