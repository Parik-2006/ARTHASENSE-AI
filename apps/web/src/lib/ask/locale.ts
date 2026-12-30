import type { Language } from "./language";
export const prompts: Partial<Record<Language, string[]>> = {
  hi: [
    "CPI महंगाई दर",
    "भारत की आर्थिक वृद्धि",
    "WPI इतिहास",
    "महंगाई पिछले पाँच साल",
    "IIP वृद्धि क्यों बदली?",
    "वेतन और महंगाई",
    "पूर्वानुमान कितना भरोसेमंद है?",
    "CPI और WPI",
  ],
  kn: [
    "CPI ಹಣದುಬ್ಬರ ದರ",
    "ಭಾರತದ ಆರ್ಥಿಕ ಬೆಳವಣಿಗೆ",
    "WPI ಇತಿಹಾಸ",
    "ಐದು ವರ್ಷಗಳ ಹಣದುಬ್ಬರ",
    "IIP ಬೆಳವಣಿಗೆ ಏಕೆ ಬದಲಾಯಿತು?",
    "ಸಂಬಳ ಮತ್ತು ಹಣದುಬ್ಬರ",
    "ಮುನ್ಸೂಚನೆ ನಂಬಬಹುದೇ?",
    "CPI ಮತ್ತು WPI",
  ],
};
export const wordsByLanguage = {
  en: [
    "For example, why are prices rising?",
    "Previous year",
    "Show history",
    "Inspect evidence",
    "Try a different indicator or date.",
    "Some readings are unavailable.",
  ],
  hi: [
    "उदाहरण के लिए, कीमतें क्यों बढ़ रही हैं?",
    "पिछले साल",
    "इतिहास दिखाएँ",
    "स्रोत देखें",
    "संकेतक या तारीख बदलकर देखें।",
    "कुछ आँकड़े उपलब्ध नहीं हैं।",
  ],
  kn: [
    "ಉದಾಹರಣೆಗೆ, ಬೆಲೆಗಳು ಏಕೆ ಹೆಚ್ಚುತ್ತಿವೆ?",
    "ಹಿಂದಿನ ವರ್ಷ",
    "ಇತಿಹಾಸ ತೋರಿಸಿ",
    "ಮೂಲ ಪರಿಶೀಲಿಸಿ",
    "ಬೇರೆ ಸೂಚಕ ಅಥವಾ ದಿನಾಂಕ ಆಯ್ಕೆಮಾಡಿ.",
    "ಕೆಲವು ಅಂಕಿಅಂಶಗಳು ಲಭ್ಯವಿಲ್ಲ.",
  ],
};
