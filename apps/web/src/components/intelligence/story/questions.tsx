import { useState } from "react";
const questions = [
  [
    "What is GDP?",
    "Gross domestic product measures the value of final goods and services produced within a country. Farming, manufacturing and transport all contribute.",
    "Farm · Factory · Services → Economic output",
  ],
  [
    "What is inflation?",
    "Inflation means prices rise on average. At 5% annual inflation, the same basket costs about 5% more a year later.",
    "Example · ₹100 → ₹105",
  ],
  [
    "Does falling inflation mean prices are falling?",
    "Usually prices are rising more slowly. If inflation drops from 6% to 4%, average prices still rise by 4%.",
    "Example over two years · ₹100 → ₹106 → ₹110.24",
  ],
  [
    "What is the difference between CPI and WPI?",
    "CPI tracks what households pay for goods and services. WPI tracks wholesale prices of goods. They cover different items and stages, so they can move differently.",
    "One possible path · Wholesale goods → Retail market → Consumer",
  ],
  [
    "Does GDP growth mean my salary will increase?",
    "No. GDP covers the whole economy. Your salary also depends on your employer, industry, skills and working conditions.",
    "Economy-wide growth ≠ a guaranteed pay rise",
  ],
  [
    "What does industrial production mean?",
    "It measures output from manufacturing, mining and electricity generation. It helps us follow how India’s industries are performing.",
    "Factory goods · Minerals · Electricity",
  ],
  [
    "What is an index?",
    "An index is a number that tracks change over time. A rise from 100 to 120 means the measured value increased by 20%.",
    "Example · 100 → 110 → 120",
  ],
  [
    "What does year-on-year mean?",
    "It compares a value with the same period one year earlier. For quarterly data, compare the same quarter.",
    "Example · Last November → This November",
  ],
  [
    "Why does the government revise economic figures?",
    "Early estimates often arrive before all the information is available. New evidence can change an earlier estimate.",
    "Initial estimate → More information → Revised figure",
  ],
  [
    "What is the difference between growth and inflation?",
    "Real growth measures changes in output after adjusting for prices. Inflation measures how average prices change.",
    "More goods produced ≠ higher prices",
  ],
];
export function Questions() {
  const [more, set] = useState(false);
  return (
    <section id="learn">
      <h2>Understand the economy</h2>
      <p>Simple answers to everyday economic questions.</p>
      {questions.slice(0, more ? 10 : 5).map(([q, a, example]) => (
        <details key={q}>
          <summary>{q}</summary>
          <p>{a}</p>
          <b>{example}</b>
        </details>
      ))}
      <button aria-expanded={more} onClick={() => set(!more)}>
        {more ? "Show fewer questions" : "Show more questions"}
      </button>
    </section>
  );
}
