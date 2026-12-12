// Centralized Registry of Supported Languages in MedRAG+
// Adding a new language only requires appending an entry here and optional overrides in locales.js.

export const SUPPORTED_LANGUAGES = [
  // Indian Languages
  { code: "en", name: "English", nativeName: "English", region: "indian", speechCode: "en-US", dir: "ltr", script: "latin" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు", region: "indian", speechCode: "te-IN", dir: "ltr", script: "indic" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी", region: "indian", speechCode: "hi-IN", dir: "ltr", script: "indic" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்", region: "indian", speechCode: "ta-IN", dir: "ltr", script: "indic" },
  { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ", region: "indian", speechCode: "kn-IN", dir: "ltr", script: "indic" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം", region: "indian", speechCode: "ml-IN", dir: "ltr", script: "indic" },
  { code: "mr", name: "Marathi", nativeName: "मराठी", region: "indian", speechCode: "mr-IN", dir: "ltr", script: "indic" },
  { code: "bn", name: "Bengali", nativeName: "বাংলা", region: "indian", speechCode: "bn-IN", dir: "ltr", script: "indic" },
  { code: "gu", name: "Gujarati", nativeName: "ગુજરાતી", region: "indian", speechCode: "gu-IN", dir: "ltr", script: "indic" },
  { code: "pa", name: "Punjabi", nativeName: "ਪੰਜਾਬੀ", region: "indian", speechCode: "pa-IN", dir: "ltr", script: "indic" },
  { code: "or", name: "Odia", nativeName: "ଓଡ଼ିଆ", region: "indian", speechCode: "or-IN", dir: "ltr", script: "indic" },
  { code: "ur", name: "Urdu", nativeName: "اردو", region: "indian", speechCode: "ur-IN", dir: "rtl", script: "arabic" },

  // International Languages
  { code: "es", name: "Spanish", nativeName: "Español", region: "international", speechCode: "es-ES", dir: "ltr", script: "latin" },
  { code: "fr", name: "French", nativeName: "Français", region: "international", speechCode: "fr-FR", dir: "ltr", script: "latin" },
  { code: "de", name: "German", nativeName: "Deutsch", region: "international", speechCode: "de-DE", dir: "ltr", script: "latin" },
  { code: "pt", name: "Portuguese", nativeName: "Português", region: "international", speechCode: "pt-PT", dir: "ltr", script: "latin" },
  { code: "zh", name: "Chinese (Simplified)", nativeName: "简体中文", region: "international", speechCode: "zh-CN", dir: "ltr", script: "cjk_sc" },
  { code: "ja", name: "Japanese", nativeName: "日本語", region: "international", speechCode: "ja-JP", dir: "ltr", script: "cjk_jp" },
  { code: "ko", name: "Korean", nativeName: "한국어", region: "international", speechCode: "ko-KR", dir: "ltr", script: "hangul" },
  { code: "ar", name: "Arabic", nativeName: "العربية", region: "international", speechCode: "ar-SA", dir: "rtl", script: "arabic" },
  { code: "ru", name: "Russian", nativeName: "Русский", region: "international", speechCode: "ru-RU", dir: "ltr", script: "cyrillic" },
  { code: "it", name: "Italian", nativeName: "Italiano", region: "international", speechCode: "it-IT", dir: "ltr", script: "latin" },
  { code: "tr", name: "Turkish", nativeName: "Türkçe", region: "international", speechCode: "tr-TR", dir: "ltr", script: "latin" },
  { code: "id", name: "Indonesian", nativeName: "Bahasa Indonesia", region: "international", speechCode: "id-ID", dir: "ltr", script: "latin" }
];

const LANG_MAP = Object.fromEntries(SUPPORTED_LANGUAGES.map(l => [l.code, l]));

export function isSupportedLanguage(code) {
  return Boolean(code && LANG_MAP[String(code).toLowerCase()]);
}

export function normalizeLang(code) {
  if (!code) return "en";
  const clean = String(code).trim().toLowerCase().split(/[-_]/)[0];
  return LANG_MAP[clean] ? clean : "en";
}

export function getLanguageMeta(code) {
  return LANG_MAP[normalizeLang(code)];
}

/**
 * Automatically detect the most likely language from text using Unicode script blocks
 * and high-frequency Latin-script language cues.
 */
export function detectLanguage(text) {
  if (typeof text !== "string" || !text.trim()) return "en";
  const s = text.trim();

  // Indic, Asian, Cyrillic, and RTL scripts
  if (/[\u0C00-\u0C7F]/.test(s)) return "te";
  if (/[\u0B80-\u0BFF]/.test(s)) return "ta";
  if (/[\u0C80-\u0CFF]/.test(s)) return "kn";
  if (/[\u0D00-\u0D7F]/.test(s)) return "ml";
  if (/[\u0980-\u09FF]/.test(s)) return "bn";
  if (/[\u0A80-\u0AFF]/.test(s)) return "gu";
  if (/[\u0A00-\u0A7F]/.test(s)) return "pa";
  if (/[\u0B00-\u0B7F]/.test(s)) return "or";
  if (/[\u0900-\u097F]/.test(s)) {
    if (/(?:आहे|नाही|मला|डोकेदुखी|ताप|खोकला)/.test(s)) return "mr";
    return "hi";
  }
  if (/[\u0600-\u06FF\u0750-\u077F]/.test(s)) {
    if (/[\u0679\u0688\u0691\u06BA\u06BE\u06C1\u06D2\u067E\u0686\u0698\u06AF\u06A9]/.test(s) || /(?:مجھے|نہیں|بخار|سردرد)/.test(s)) {
      return "ur";
    }
    return "ar";
  }
  if (/[\u3040-\u30FF]/.test(s)) return "ja";
  if (/[\uAC00-\uD7AF\u1100-\u11FF]/.test(s)) return "ko";
  if (/[\u4E00-\u9FFF]/.test(s)) return "zh";
  if (/[\u0400-\u04FF]/.test(s)) return "ru";

  // Latin-script language cues
  const lower = " " + s.toLowerCase() + " ";
  if (/[ğüşİıĞÜŞ]/.test(s) || /\b(?:ateş|baş ağrısı|öksürük|yok|mide bulantısı)\b/i.test(lower)) return "tr";
  if (/[ñ¿¡]/.test(s) || /\b(?:tengo|fiebre|dolor de cabeza|tos|náuseas|sin fiebre|escalofríos)\b/i.test(lower)) return "es";
  if (/[àâêîôûéèëï]/i.test(s) && /\b(?:j'ai|fièvre|toux|maux de tête|nausées|sans|douleur|depuis)\b/i.test(lower)) return "fr";
  if (/\b(?:j'ai|fièvre|toux|maux de tête|nausées|sans fièvre)\b/i.test(lower)) return "fr";
  if (/[äöß]/i.test(s) || /\b(?:ich habe|fieber|kopfschmerzen|husten|übelkeit|kein fieber|schmerzen)\b/i.test(lower)) return "de";
  if (/[ãõ]/.test(s) || /\b(?:tenho|febre|dor de cabeça|náusea|sem febre|sem tosse|calafrios)\b/i.test(lower)) return "pt";
  if (/\b(?:ho la|ho il|febbre|mal di testa|senza febbre|senza tosse|dolore alla testa)\b/i.test(lower)) return "it";
  if (/\b(?:saya|demam|sakit kepala|batuk|mual|tanpa demam|tidak ada)\b/i.test(lower)) return "id";

  return "en";
}
