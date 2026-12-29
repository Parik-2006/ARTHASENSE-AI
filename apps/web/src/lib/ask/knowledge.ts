import type { Code } from "@/components/research/math";
const lessons = [
  [
    "Disinflation",
    "inflation falling slower rising prices cost cheaper",
    "When inflation slows but stays positive, the same basket still costs more. Deflation means the overall price level falls.",
    "cpi",
  ],
  [
    "Base year",
    "reference index rebasing reference period",
    "An index measures change relative to a reference period. Levels on different bases cannot be subtracted directly.",
    "",
  ],
  [
    "Revision",
    "provisional release updated revised vintage",
    "A later estimate can replace an early one when the publisher has more information. Keep the original vintage when checking a prediction.",
    "",
  ],
  [
    "Financial year",
    "fiscal year quarter april march",
    "India’s financial year starts in April. January to March is its last quarter.",
    "gdp",
  ],
  [
    "Purchasing power",
    "real income buying ability salary inflation",
    "Divide income growth factors by the matching price growth factors to understand what pay can buy.",
    "cpi",
  ],
  [
    "Compound growth",
    "compounding future value exponent",
    "Each change applies to the previous result. A loss and an equal percentage gain need not cancel.",
    "",
  ],
  [
    "Historical evaluation",
    "backtesting benchmark model test replay",
    "A backtest moves the cutoff through history. Published revisions can affect results, and live accuracy needs eligible observations after issue.",
    "",
  ],
  [
    "Prediction interval",
    "forecast range uncertainty band",
    "Intervals express model uncertainty under assumptions. Observations can land outside the range.",
    "",
  ],
  [
    "Wholesale and consumer prices",
    "wholesale retail baskets prices difference",
    "Wholesale prices concern traded goods. Consumer prices include a different basket and services. Their rates can move in different directions.",
    "wpi",
  ],
  [
    "Industrial production",
    "manufacturing electricity mining output activity",
    "Industrial production combines several sectors. A headline index alone cannot isolate a factory or sector.",
    "iip",
  ],
  [
    "Real GDP",
    "economic growth output volume gross domestic product",
    "Constant prices help separate changes in output volume from price changes. A slower positive growth rate still implies expansion.",
    "gdp",
  ],
  [
    "Evidence Passport",
    "application trace prediction report card inspect",
    "Use Report Card to check a run’s inputs, dates and benchmark before interpreting its error.",
    "",
  ],
];
const tokens = (s: string) => new Set(s.toLowerCase().match(/[a-z]{3,}/g) ?? []);
export const library = lessons.map(([title, keywords, text, code], id) => ({
  id: "guide-" + id,
  title,
  text,
  code,
  language: "en",
  version: 1,
  source: "/methodology",
  type: "education",
  limit: "Concept only, no live values",
  terms: tokens(title + " " + keywords),
}));
export function retrieve(query: string, code?: Code) {
  const words = tokens(query);
  return library
    .map((doc) => {
      let score = 0;
      for (const w of words)
        if (doc.terms.has(w)) score += Math.log(1 + library.length / library.filter((x) => x.terms.has(w)).length);
      return { doc, score: score ? score + (doc.code === code ? 1 : 0) : 0 };
    })
    .filter((x) => x.score > 1)
    .sort((a, b) => b.score - a.score)[0]?.doc;
}
