import type { Answer } from "./answer";
export type Language = "en" | "kn" | "hi";
export function detect(q: string): Language {
  return /[\u0c80-\u0cff]|andre enu|mattu|aagide|jaasti|kannadadalli|yaake|nanna|eshtu|hegide|maadi|percent ide/i.test(
    q,
  )
    ? "kn"
    : /[\u0900-\u097f]|kitn[ai]|kya hai|mehangai|mahngai|kyun|batao|badh|samjhao|dikhao|mah[e]ngai/i.test(q)
      ? "hi"
      : "en";
}
export function translateTerms(q: string) {
  const rules: [RegExp, string][] = [
    [/सीपीआई/g, "cpi"],
    [/जीडीपी/g, "gdp"],
    [/डब्ल्यूपीआई/g, "wpi"],
    [/आईआईपी/g, "iip"],
    [/ग्राहक कीमतें|ಉಪಭೋಕ್ತೃ ಬೆಲೆಗಳು|ಚಿಲ್ಲರೆ ಬೆಲೆ/g, "consumer prices"],
    [/का मतलब|मतलब|अर्थ बताओ|ಅರ್ಥವೇನು|andre yenu/g, "define"],
    [/कमी|बढ़ रही|ಹೆಚ್ಚಾಗುತ್ತಿವೆ|yaake|kyun/g, "why"],
    [/पिछले पाँच साल|ಐದು ವರ್ಷಗಳ/g, "last five years"],
    [/ಮೌಲ್ಯ|कीमत का मूल्य|क्रय क्षमता/g, "purchasing power"],
    [/हिंदी में|ಕನ್ನಡದಲ್ಲಿ/g, " "],
    [/महँगाइ|महंगाइ|mah[e]ngai|mehengai/g, "inflation"],
    [/ಹಣದುಬ್ಬರ|ಬೆಲೆ ಏರಿಕೆ|महँगाई|महंगाई|मुद्रास्फीति|mehangai|mahngai/g, "inflation"],
    [/ಬೆಲೆಗಳು|कीमतें|कीमतों/g, "prices"],
    [/ಆರ್ಥಿಕ ಬೆಳವಣಿಗೆ\S*|आर्थिक वृद्धि|आर्थिक विकास/g, "economic growth"],
    [/ಒಟ್ಟು ದೇಶೀಯ ಉತ್ಪನ್ನ|सकल घरेलू उत्पाद/g, "gdp"],
    [/ಗ್ರಾಹಕ ಬೆಲೆ ಸೂಚ್ಯಂಕ|उपभोक्ता मूल्य सूचकांक/g, "cpi"],
    [/ಸಗಟು|थोक/g, "wholesale"],
    [/ಕೈಗಾರಿಕಾ ಉತ್ಪಾದನೆ|औद्योगिक उत्पादन/g, "industrial production"],
    [/ಸಂಬಳ|ವೇತನ|वेतन|तनख्वाह/g, "salary"],
    [/ಖರ್ಚು|खर्च/g, "expenses"],
    [/ಖರೀದಿ ಶಕ್ತಿ|क्रय शक्ति/g, "purchasing power"],
    [/ಏಕೆ|ಯಾಕೆ|क्यों/g, "why"],
    [/ಎಂದರೇನು|ಅಂದರೆ|andre enu|क्या है|kya hai/g, "define"],
    [/ಮೂಲ|स्रोत/g, "source"],
    [/ಹಿಂದಿನ ವರ್ಷ|पिछले साल/g, "previous year"],
    [/ಇತಿಹಾಸ|चार्ट|इतिहास|ಚಾರ್ಟ್/g, "history"],
    [/ಮುನ್ಸೂಚನೆ|पूर्वानुमान|भविष्यवाणी/g, "forecast"],
    [/ಬೆಳವಣಿಗೆ|वृद्धि/g, "growth"],
    [/ದರ|दर/g, "rate"],
    [/ಹೋಲಿಸಿ|तुलना/g, "compare"],
    [/ಹಿಂದಿನ ತಿಂಗಳು|पिछले महीने/g, "previous month"],
  ];
  return rules
    .reduce((text, [re, term]) => text.replace(re, " " + term + " "), q)
    .replace(/\s+/g, " ")
    .trim();
}
export const labels = {
  en: ["Ask about the economy", "Ask ArthaSense →", "Clear conversation", "Local answer"],
  kn: ["ಆರ್ಥಿಕತೆಯ ಬಗ್ಗೆ ಕೇಳಿ", "ಪ್ರಶ್ನೆ ಕೇಳಿ →", "ಸಂಭಾಷಣೆ ಅಳಿಸಿ", "ಸ್ಥಳೀಯ ಉತ್ತರ"],
  hi: ["अर्थव्यवस्था के बारे में पूछें", "प्रश्न पूछें →", "बातचीत मिटाएँ", "स्थानीय उत्तर"],
};
export function explain(a: Answer, language: Language) {
  if (language === "en") return a.note;
  const kn = language === "kn",
    p = a.points.at(-1);
  if (a.plan.intent === "private")
    return kn ? "ಇದು ಕೇವಲ ಉದಾಹರಣೆ. ಆದಾಯ ಮತ್ತು ವೆಚ್ಚದ ಊಹೆಗಳನ್ನು ಪರಿಶೀಲಿಸಿ." : "यह केवल एक उदाहरण है। आय और खर्च की मान्यताएँ जाँचें।";
  if (a.plan.intent === "forecast")
    return kn
      ? "ಮುನ್ಸೂಚನೆ ಖಚಿತ ಫಲಿತಾಂಶವಲ್ಲ. ಹಿಂದಿನ ಪರೀಕ್ಷೆಗಳು ಭವಿಷ್ಯದ ನಿಖರತೆಯನ್ನು ತೋರಿಸುವುದಿಲ್ಲ."
      : "पूर्वानुमान निश्चित नतीजा नहीं है। पुराने परीक्षण भविष्य की सटीकता साबित नहीं करते।";
  if (a.plan.intent === "compare")
    return kn
      ? "CPI ಗ್ರಾಹಕರ ಬೆಲೆಗಳನ್ನು ಅಳೆಯುತ್ತದೆ. WPI ಸಗಟು ಬೆಲೆಗಳನ್ನು ಅಳೆಯುತ್ತದೆ."
      : "CPI उपभोक्ता कीमतें मापता है। WPI थोक कीमतें मापता है।";
  if (!a.plan.code || (!p && a.plan.intent !== "definition"))
    return kn ? "ಸಾಕಷ್ಟು ಮಾಹಿತಿ ಇಲ್ಲ. ಸೂಚಕ ಮತ್ತು ಅವಧಿಯನ್ನು ತಿಳಿಸಿ." : "पर्याप्त जानकारी नहीं है। संकेतक और अवधि बताइए।";
  const topics = {
    cpi: kn
      ? "CPI ಮನೆಗಳು ಖರೀದಿಸುವ ಸರಕು ಮತ್ತು ಸೇವೆಗಳ ಬೆಲೆಗಳನ್ನು ಅಳೆಯುತ್ತದೆ. ಹಣದುಬ್ಬರ ಎಂದರೆ ಒಟ್ಟಾರೆ ಬೆಲೆ ಮಟ್ಟದ ಏರಿಕೆ."
      : "CPI घरों में खरीदी जाने वाली वस्तुओं और सेवाओं की कीमतें मापता है। महंगाई का अर्थ है सामान्य मूल्य स्तर में बढ़ोतरी।",
    wpi: kn ? "WPI ಸಗಟು ಸರಕುಗಳ ಬೆಲೆಗಳನ್ನು ಅಳೆಯುತ್ತದೆ." : "WPI वस्तुओं की थोक कीमतें मापता है।",
    gdp: kn ? "ನೈಜ GDP ಸ್ಥಿರ ಬೆಲೆಗಳಲ್ಲಿ ದೇಶದ ಉತ್ಪಾದನೆಯನ್ನು ಅಳೆಯುತ್ತದೆ." : "वास्तविक GDP स्थिर कीमतों पर देश का उत्पादन मापता है।",
    iip: kn ? "IIP ಕೈಗಾರಿಕಾ ಉತ್ಪಾದನೆಯ ಬದಲಾವಣೆಯನ್ನು ತೋರಿಸುತ್ತದೆ." : "IIP औद्योगिक उत्पादन में बदलाव दिखाता है।",
  };
  const metric =
    p?.metric === "annual"
      ? kn
        ? "ಕಳೆದ ವರ್ಷದ ಇದೇ ಅವಧಿಗೆ ಹೋಲಿಸಿದ ಬದಲಾವಣೆ."
        : "पिछले वर्ष की इसी अवधि से बदलाव।"
      : p?.metric === "level"
        ? kn
          ? "ಇದು ಮಟ್ಟ, ಬೆಳವಣಿಗೆಯ ದರವಲ್ಲ."
          : "यह स्तर है, वृद्धि दर नहीं।"
        : "";
  const limit =
    a.plan.intent === "investigate"
      ? kn
        ? "ಈ ಅಂಕಿಅಂಶಗಳಿಂದ ಮಾತ್ರ ಕಾರಣ ತಿಳಿಯುವುದಿಲ್ಲ."
        : "केवल इन आँकड़ों से कारण तय नहीं होता।"
      : "";
  return [topics[a.plan.code], metric, limit].join(" ");
}
