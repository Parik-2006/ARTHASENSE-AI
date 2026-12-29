export const starters = [
  "Latest CPI inflation",
  "How is India doing?",
  "Show WPI history",
  "Compare five years of inflation",
  "Why did IIP growth change?",
  "Salary vs inflation",
  "Can I trust AI forecasts?",
  "CPI vs WPI",
];
const groups = [
  ["India in numbers", 0, 1],
  ["Follow a trend", 2, 3],
  ["Investigate", 4, 7],
  ["Your decisions", 5, 6],
] as const;
export function Starts({ ask, questions = starters }: { ask: (q: string) => void; questions?: string[] }) {
  return (
    <div className="ways">
      {groups.map(([title, a, b], i) => (
        <section key={title}>
          <div className="way-label">
            <span>0{i + 1}</span>
            {title}
          </div>
          {[a, b].map((index) => (
            <button key={index} onClick={() => ask(questions[index])}>
              {questions[index]}
              <span aria-hidden="true">↗</span>
            </button>
          ))}
        </section>
      ))}
    </div>
  );
}
