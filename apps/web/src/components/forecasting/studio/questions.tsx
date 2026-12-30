import Link from "next/link";
export function Questions({ id }: { id?: string }) {
  return (
    <div className="studio">
      <nav className="questions" aria-label="Economic questions">
        {Object.entries({
          cpi: "How might household prices change?",
          wpi: "Where could wholesale prices go?",
          iip: "How much might industry produce?",
          gdp: "What could India’s real output be?",
        }).map(([k, v]) => (
          <Link
            key={k}
            aria-current={k === id ? "page" : undefined}
            href={"/forecasting/" + k}
          >
            <b>{k.toUpperCase()} ↗</b>
            {v}
          </Link>
        ))}
      </nav>
    </div>
  );
}
