import { it, expect } from "vitest";
import { interpret } from "./query";
import { detect, explain } from "./language";
import { codes } from "@/components/research/math";
const templates = [
  ["kn", "@ ಎಂದರೇನು?", "definition"],
  ["kn", "@ ಇತಿಹಾಸ", "history"],
  ["kn", "@ ಮುನ್ಸೂಚನೆ", "forecast"],
  ["kn", "@ ಏಕೆ ಬದಲಾಯಿತು?", "investigate"],
  ["kn", "@ ಮೂಲ", "source"],
  ["kn", "@ ಬೆಳವಣಿಗೆ", "reading"],
  ["kn", "@ ಹಿಂದಿನ ವರ್ಷ", "reading"],
  ["kn", "@ ಹೋಲಿಸಿ", "history"],
  ["hi", "@ क्या है?", "definition"],
  ["hi", "@ इतिहास", "history"],
  ["hi", "@ पूर्वानुमान", "forecast"],
  ["hi", "@ क्यों बदला?", "investigate"],
  ["hi", "@ स्रोत", "source"],
  ["hi", "@ वृद्धि", "reading"],
  ["hi", "@ पिछले साल", "reading"],
  ["hi", "@ तुलना", "history"],
  ["kn", "@ andre enu?", "definition"],
  ["hi", "@ growth kitna hai?", "reading"],
  ["hi", "@ kya hai?", "definition"],
  ["kn", "@ chart ತೋರಿಸಿ", "history"],
  ["hi", "@ forecast दिखाओ", "forecast"],
  ["kn", "@ source ತೋರಿಸಿ", "source"],
  ["hi", "@ level बताइए", "reading"],
];
it.each(
  templates.flatMap(([lang, q, intent]) =>
    codes.map((code) => ({ lang, code, intent, query: q.replace("@", code.toUpperCase()) })),
  ),
)("$lang $query", ({ lang, code, intent, query }) => {
  expect(detect(query)).toBe(lang);
  expect(interpret(query)).toMatchObject({ code, intent });
});
it.each([
  ["ಹಣದುಬ್ಬರ ಎಂದರೇನು?", "definition"],
  ["महंगाई क्या है?", "definition"],
  ["भारत की आर्थिक वृद्धि को आसान भाषा में समझाइए।", "reading"],
  ["ಬೆಲೆಗಳು ಏಕೆ ಹೆಚ್ಚಾಗುತ್ತಿವೆ?", "investigate"],
  ["कीमतें क्यों बढ़ रही हैं?", "investigate"],
  ["CPI mattu WPI difference enu?", "compare"],
  ["Inflation andre enu?", "definition"],
  ["पाँच साल बाद ₹50,000 की क्रय शक्ति कितनी होगी?", "private"],
  ["Salary increase aagide but expenses jaasti agide.", "private"],
])("example %s", (q, intent) => {
  const plan = interpret(q);
  expect(plan.intent).toBe(intent);
  expect(explain({ plan, summary: "", points: [] }, detect(q))).toBeTruthy();
});
