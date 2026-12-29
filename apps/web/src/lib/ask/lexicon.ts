import { translateTerms } from "./language";
const synonyms: [RegExp, string][] = [
  [/\b(?:inflaton|infltion|inflasion|inflantion|retail inflation|consumer inflation)\b/g, "inflation"],
  [/\b(?:graph|plot|draw|trajectory)\b/g, "chart"],
  [/\b(?:gpd|national output|india'?s? output|economic expansion|economic slowdown|india grow)\b/g, "gdp growth"],
  [
    /\b(?:industrial prodction|industrial activity|factory output|factories|factory production)\b/g,
    "industrial production",
  ],
  [/\b(?:bulk goods prices|bulk prices|wholesale prices)\b/g, "wholesale prices"],
  [/\b(?:costly|expensive|shopping|groceries|retail prices)\b/g, "prices"],
  [/\b(?:outlook|projection|reliability|prediciton)\b/g, "forecast"],
  [/\b(?:pay hike|paycheck|wages|raise|hike|increment|expenditure)\b/g, "salary"],
  [/\b(?:mean by|defined|full form|stands for|explain like|difference between gdp level)\b/g, "define"],
  [/\b(?:speeding up|slowed|unusual|drop|happened before)\b/g, "investigate"],
  [/\b(?:past|previous) (six|twelve|6|12) months/g, "last $1 months"],
];
export function normalize(raw: string) {
  const q = translateTerms(raw.normalize("NFKC").toLowerCase().replace(/[–—]/g, "-").replaceAll("’", "'"));
  return synonyms
    .reduce((s, [pattern, term]) => s.replace(pattern, term), q)
    .replace(/\s+/g, " ")
    .trim();
}
export function splitTasks(query: string) {
  const segments = query
    .split(
      /\s*(?:[?;]\s*|,\s*(?:and )?|\band\s+)(?=(?:what|how|which|show|why|explain|give|when|plot|compare|define)\b)/i,
    )
    .filter(Boolean);
  return [...new Set(segments)].slice(0, 3);
}
