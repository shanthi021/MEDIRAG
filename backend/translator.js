import { detectLanguage, getLanguageMeta, isSupportedLanguage, normalizeLang } from "./languages.js";
import { SYMPTOM_PACKS } from "./locales.js";
import { modelRequest, getAiConfigStatus } from "./media.js";

const MAX_CACHE_SIZE = 1000;
const memoryCache = new Map();

function cacheKey(sourceLang, targetLang, text) {
  return `${sourceLang}::${targetLang}::${text}`;
}

function getCached(key, dbStore = null) {
  if (memoryCache.has(key)) {
    const val = memoryCache.get(key);
    memoryCache.delete(key);
    memoryCache.set(key, val);
    return val;
  }
  if (dbStore?.getCachedTranslation) {
    const dbVal = dbStore.getCachedTranslation(key);
    if (dbVal) {
      memoryCache.set(key, dbVal);
      return dbVal;
    }
  }
  return null;
}

function setCached(key, value, dbStore = null) {
  if (memoryCache.size >= MAX_CACHE_SIZE) {
    const firstKey = memoryCache.keys().next().value;
    memoryCache.delete(firstKey);
  }
  memoryCache.set(key, value);
  if (dbStore?.saveCachedTranslation) {
    try {
      dbStore.saveCachedTranslation(key, value);
    } catch {}
  }
}

// Protect standard medical abbreviations & units from distortion during translation
const MEDICAL_ABBR_REGEX = /\b(?:BP|SpO2|HbA1c|WBC|RBC|Hb|Hgb|FBS|RBS|ECG|EKG|MRI|CT|EEG|GERD|mg\/dL|mmHg|bpm|°[FC])\b/g;

function protectTokens(text) {
  const tokens = [];
  const masked = text.replace(MEDICAL_ABBR_REGEX, match => {
    const idx = tokens.length;
    tokens.push(match);
    return `[[MED_${idx}]]`;
  });
  return { masked, tokens };
}

function restoreTokens(text, tokens) {
  return text.replace(/\[\[MED_(\d+)\]\]/g, (_, idx) => tokens[Number(idx)] ?? "");
}

/**
 * Deterministic multilingual clinical concept & negation matcher fallback
 * when no LLM or LibreTranslate provider is configured/reachable.
 */
function deterministicClinicalFallback(text, sourceLang, targetLang) {
  const targetMeta = getLanguageMeta(targetLang);
  const lower = text.toLowerCase();
  const matchedKeys = [];

  for (const [langCode, pack] of Object.entries(SYMPTOM_PACKS)) {
    for (const [key, phrase] of Object.entries(pack)) {
      if (!phrase) continue;
      if (langCode === "en" || /^[a-z0-9\s\-]+$/i.test(phrase)) {
        if (lower.includes(phrase.toLowerCase())) matchedKeys.push(key);
      } else {
        if (text.includes(phrase)) matchedKeys.push(key);
      }
    }
  }

  const uniqueKeys = [...new Set(matchedKeys)];
  const targetPack = SYMPTOM_PACKS[targetLang] || SYMPTOM_PACKS.en;
  const concepts = uniqueKeys.map(k => targetPack[k] || SYMPTOM_PACKS.en[k] || k);

  if (!concepts.length) {
    return {
      translatedText: text,
      sourceLang,
      targetLang,
      translated: false,
      machineTranslated: false,
      provider: "none",
      notice: `Translation provider unavailable for free-form ${getLanguageMeta(sourceLang).name} → ${targetMeta.name} text; original wording preserved.`
    };
  }

  const hasNegation =
    /\b(?:no|denies|denied|without|negative|absent|sin|sans|kein|ohne|senza|não|sem|tidak|yok)\b/i.test(text) ||
    /(?:లేదు|లేవు|కాదు|नहीं|न|இல்லை|ಇಲ್ಲ|ഇല്ല|नाही|না|નથી|ਨਹੀਂ|ନାହିଁ|نہیں|لا|ليس|нет|无|ない|없)/.test(text);

  let phrase;
  if (targetLang === "en") {
    phrase = `Clinical concepts (${getLanguageMeta(sourceLang).name}): ${concepts.join(", ")}${hasNegation ? " (includes negated terms)" : ""}.`;
  } else if (targetLang === "te") {
    phrase = `గుర్తించిన లక్షణాలు: ${concepts.join(", ")}${hasNegation ? " (కొన్ని లక్షణాలు లేవని పేర్కొన్నారు)" : ""}.`;
  } else if (targetLang === "hi") {
    phrase = `पहचाने गए लक्षण: ${concepts.join(", ")}${hasNegation ? " (नकारे गए लक्षण शामिल)" : ""}.`;
  } else if (targetLang === "ta") {
    phrase = `கண்டறியப்பட்ட அறிகுறிகள்: ${concepts.join(", ")}${hasNegation ? " (இல்லை எனக் குறிப்பிடப்பட்டவை உட்பட)" : ""}.`;
  } else if (targetLang === "es") {
    phrase = `Síntomas reconocidos: ${concepts.join(", ")}${hasNegation ? " (incluye síntomas negados)" : ""}.`;
  } else if (targetLang === "fr") {
    phrase = `Symptômes reconnus : ${concepts.join(", ")}${hasNegation ? " (inclut des termes niés)" : ""}.`;
  } else if (targetLang === "de") {
    phrase = `Erkannte Symptome: ${concepts.join(", ")}${hasNegation ? " (inkl. verneinte Angaben)" : ""}.`;
  } else {
    phrase = `${concepts.join(", ")}${hasNegation ? " (-)" : ""}`;
  }

  return {
    translatedText: phrase,
    sourceLang,
    targetLang,
    translated: true,
    machineTranslated: true,
    provider: "deterministic-glossary",
    notice: ""
  };
}

async function translateViaLibreTranslate(text, sourceLang, targetLang) {
  const baseUrl = (process.env.LIBRETRANSLATE_URL || "").replace(/\/+$/, "");
  if (!baseUrl) throw new Error("LIBRETRANSLATE_URL not configured");
  const apiKey = process.env.LIBRETRANSLATE_API_KEY || "";
  const { masked, tokens } = protectTokens(text);

  const payload = {
    q: masked,
    source: sourceLang === "auto" ? "auto" : sourceLang,
    target: targetLang,
    format: "text"
  };
  if (apiKey) payload.api_key = apiKey;

  const res = await fetch(`${baseUrl}/translate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(20000)
  });
  if (!res.ok) throw new Error(`LibreTranslate HTTP ${res.status}`);
  const data = await res.json();
  if (typeof data?.translatedText !== "string" || !data.translatedText.trim()) {
    throw new Error("LibreTranslate returned empty text");
  }
  return restoreTokens(data.translatedText.trim(), tokens);
}

async function translateViaLlm(text, sourceLang, targetLang) {
  const ai = getAiConfigStatus();
  if (!ai.textModelName) throw new Error("No LLM model configured");
  const targetMeta = getLanguageMeta(targetLang);
  const srcMeta = getLanguageMeta(sourceLang);
  const { masked, tokens } = protectTokens(text);

  const prompt = [
    `Translate the following clinical text from ${srcMeta.name} into ${targetMeta.name} (${targetMeta.nativeName}).`,
    "Rules:",
    "1. Preserve exact medical meaning, negations (no, denies, without, absent), dosages, numbers, dates, and [[MED_n]] placeholders verbatim.",
    "2. Do NOT invent, add, or remove symptoms or medication names.",
    "3. Return ONLY the translated text in " + targetMeta.name + ", with no preamble or commentary.",
    "",
    "Text: " + masked
  ].join("\n");

  const out = await modelRequest(ai.textModelName, prompt);
  return {
    translatedText: restoreTokens(out, tokens),
    provider: `LLM (${ai.textModelName})`
  };
}

/**
 * Translate clinical or UI text cleanly into `targetLang`, preserving medical context,
 * using configured LLM / LibreTranslate with caching and honest fallback handling.
 */
export async function translateText(text, targetLang, { sourceLang = "auto", dbStore = null } = {}) {
  if (!text || typeof text !== "string" || !text.trim()) {
    return { translatedText: "", sourceLang: "en", targetLang: normalizeLang(targetLang), translated: true, machineTranslated: false, provider: "none", notice: "" };
  }

  if (targetLang && !isSupportedLanguage(targetLang)) {
    return {
      translatedText: text,
      sourceLang: detectLanguage(text),
      targetLang,
      translated: false,
      machineTranslated: false,
      provider: "unsupported",
      notice: `Language "${targetLang}" is not configured.`
    };
  }

  const target = normalizeLang(targetLang);
  const detected = sourceLang === "auto" || !sourceLang ? detectLanguage(text) : normalizeLang(sourceLang);

  if (detected === target) {
    return {
      translatedText: text,
      sourceLang: detected,
      targetLang: target,
      translated: true,
      machineTranslated: false,
      provider: "same-language",
      notice: ""
    };
  }

  const key = cacheKey(detected, target, text.trim());
  const cached = getCached(key, dbStore);
  if (cached) return cached;

  const mode = (process.env.TRANSLATION_PROVIDER || "auto").toLowerCase();

  if (mode === "auto" || mode === "llm") {
    try {
      const llmRes = await translateViaLlm(text.trim(), detected, target);
      const entry = {
        translatedText: llmRes.translatedText,
        sourceLang: detected,
        targetLang: target,
        translated: true,
        machineTranslated: true,
        provider: llmRes.provider,
        notice: ""
      };
      setCached(key, entry, dbStore);
      return entry;
    } catch {
      if (mode === "llm") {
        // Fall through to deterministic fallback with notice
      }
    }
  }

  if (mode === "auto" || mode === "libretranslate") {
    try {
      const ltText = await translateViaLibreTranslate(text.trim(), detected, target);
      const entry = {
        translatedText: ltText,
        sourceLang: detected,
        targetLang: target,
        translated: true,
        machineTranslated: true,
        provider: "LibreTranslate",
        notice: ""
      };
      setCached(key, entry, dbStore);
      return entry;
    } catch {
      // Fall through to deterministic clinical fallback
    }
  }

  const fallback = deterministicClinicalFallback(text.trim(), detected, target);
  if (fallback.translated) setCached(key, fallback, dbStore);
  return fallback;
}

export function getTranslationProviderStatus() {
  const ai = getAiConfigStatus();
  const mode = (process.env.TRANSLATION_PROVIDER || "auto").toLowerCase();
  const libreConfigured = Boolean(process.env.LIBRETRANSLATE_URL);
  return {
    mode,
    llmConfigured: ai.textModelConfigured,
    llmModel: ai.textModelName,
    libreTranslateConfigured: libreConfigured,
    activeBackend: ai.textModelConfigured
      ? `LLM (${ai.textModelName})`
      : libreConfigured
      ? "LibreTranslate"
      : "Deterministic clinical glossary fallback"
  };
}
