import { features } from "./knowledge.js";
import { detectLanguage, normalizeLang } from "./languages.js";
import { getSymptomLabel } from "./locales.js";

export { detectLanguage };

/**
 * Deterministic educational medical report parser for lab values and vitals.
 * Formats output strictly in the selected language (`en` or `te`).
 */
export function parseMedicalReport(text, language = "en") {
  const lang = normalizeLang(language);
  if (typeof text !== "string" || !text.trim()) {
    return { values: [], summary: "", hasFlaggedValues: false, language: lang };
  }

  const rawValues = [];
  const raw = text;

  const tempF = raw.match(/\b(?:temp(?:erature)?)\s*[:=\-]?\s*(\d{2,3}(?:\.\d+)?)\s*°?\s*f\b/i);
  const tempC = raw.match(/\b(?:temp(?:erature)?)\s*[:=\-]?\s*(\d{2}(?:\.\d+)?)\s*°?\s*c\b/i);
  if (tempF) {
    const val = parseFloat(tempF[1]);
    const flagged = val >= 100.4 || val < 95.0;
    rawValues.push({
      termEn: "Body Temperature",
      termTe: "శరీర ఉష్ణోగ్రత",
      observed: `${val} °F`,
      rangeEn: "97.0–99.5 °F (typical oral adult range)",
      rangeTe: "97.0–99.5 °F (సాధారణ పెద్దల పరిధి)",
      expEn: "Measures body heat; elevated readings can accompany infection or inflammatory responses.",
      expTe: "శరీర ఉష్ణోగ్రతను చూపుతుంది; ఎక్కువగా ఉంటే జ్వరం లేదా ఇన్ఫెక్షన్ సూచన కావచ్చు.",
      needsReview: flagged,
      noteEn: flagged ? "Outside typical resting range — warrants professional review." : "Within typical resting range.",
      noteTe: flagged ? "సాధారణ పరిధి దాటింది — వైద్యుని పరిశీలన అవసరం." : "సాధారణ పరిధిలో ఉంది.",
      mappedFeature: val >= 100.4 ? "fever" : null
    });
  } else if (tempC) {
    const val = parseFloat(tempC[1]);
    const flagged = val >= 38.0 || val < 35.0;
    rawValues.push({
      termEn: "Body Temperature",
      termTe: "శరీర ఉష్ణోగ్రత",
      observed: `${val} °C`,
      rangeEn: "36.1–37.5 °C (typical oral adult range)",
      rangeTe: "36.1–37.5 °C (సాధారణ పెద్దల పరిధి)",
      expEn: "Measures body heat; readings at or above 38.0 °C generally indicate fever.",
      expTe: "శరీర ఉష్ణోగ్రతను చూపుతుంది; 38.0 °C లేదా అంతకంటే ఎక్కువ ఉంటే జ్వరం ఉన్నట్లు సూచిస్తుంది.",
      needsReview: flagged,
      noteEn: flagged ? "Outside typical resting range — warrants professional review." : "Within typical resting range.",
      noteTe: flagged ? "సాధారణ పరిధి దాటింది — వైద్యుని పరిశీలన అవసరం." : "సాధారణ పరిధిలో ఉంది.",
      mappedFeature: val >= 38.0 ? "fever" : null
    });
  }

  const bp = raw.match(/\b(?:bp|blood\s*pressure)\s*[:=\-]?\s*(\d{2,3})\s*\/\s*(\d{2,3})\b/i);
  if (bp) {
    const sys = parseInt(bp[1], 10);
    const dia = parseInt(bp[2], 10);
    const flagged = sys >= 130 || dia >= 85 || sys < 90 || dia < 60;
    rawValues.push({
      termEn: "Blood Pressure",
      termTe: "రక్తపోటు (BP)",
      observed: `${sys}/${dia} mmHg`,
      rangeEn: "Around 90/60 to 120/80 mmHg (typical adult resting range)",
      rangeTe: "సుమారు 90/60 నుండి 120/80 mmHg (సాధారణ విశ్రాంతి పరిధి)",
      expEn: "Systolic (top) measures pressure during heartbeats; diastolic (bottom) measures pressure between beats.",
      expTe: "పై సంఖ్య గుండె కొట్టుకున్నప్పుడు, కింది సంఖ్య విశ్రాంతి సమయంలో రక్తపోటును చూపుతుంది.",
      needsReview: flagged,
      noteEn: flagged ? "Outside typical resting range — discuss repeated readings with a clinician." : "Within typical resting range.",
      noteTe: flagged ? "సాధారణ పరిధి దాటింది — వైద్యునితో చర్చించండి." : "సాధారణ పరిధిలో ఉంది.",
      mappedFeature: null
    });
  }

  const glucose = raw.match(/\b(?:fbs|rbs|fasting\s*glucose|blood\s*(?:sugar|glucose)|glucose)\s*[:=\-]?\s*(\d{2,3}(?:\.\d+)?)\s*(?:mg\/dl)?\b/i);
  if (glucose) {
    const val = parseFloat(glucose[1]);
    const flagged = val >= 126 || val < 70;
    rawValues.push({
      termEn: "Blood Glucose",
      termTe: "రక్తంలో చక్కెర (గ్లూకోజ్)",
      observed: `${val} mg/dL`,
      rangeEn: "70–99 mg/dL fasting; <140 mg/dL 2-hr post-meal",
      rangeTe: "70–99 mg/dL ఉపవాసం; <140 mg/dL భోజనం తర్వాత",
      expEn: "Indicates circulating blood sugar available for cellular energy; fasting vs post-meal timing matters for interpretation.",
      expTe: "రక్తంలోని చక్కెర స్థాయిని చూపుతుంది; పరీక్ష ఉపవాసంలో చేశారా లేదా భోజనం తర్వాత చేశారా అనేది వైద్యుడు పరిశీలిస్తారు.",
      needsReview: flagged,
      noteEn: flagged ? "Value warrants clinician correlation with fasting status and HbA1c." : "Within typical fasting reference range.",
      noteTe: flagged ? "వైద్యుని పరిశీలన అవసరం." : "సాధారణ పరిధిలో ఉంది.",
      mappedFeature: null
    });
  }

  const hba1c = raw.match(/\b(?:hba1c|a1c)\s*[:=\-]?\s*(\d{1,2}(?:\.\d+)?)\s*%?/i);
  if (hba1c) {
    const val = parseFloat(hba1c[1]);
    const flagged = val >= 5.7;
    rawValues.push({
      termEn: "HbA1c (Glycated Hemoglobin)",
      termTe: "HbA1c (3 నెలల సగటు చక్కెర)",
      observed: `${val}%`,
      rangeEn: "Below 5.7% (typical reference)",
      rangeTe: "5.7% కంటే తక్కువ (సాధారణ పరిధి)",
      expEn: "Reflects average blood sugar levels over roughly the past 2 to 3 months.",
      expTe: "గత 2 నుండి 3 నెలల సగటు రక్తపు చక్కెర స్థాయిని తెలియజేస్తుంది.",
      needsReview: flagged,
      noteEn: flagged ? "Elevated above typical baseline — requires physician interpretation." : "Within typical reference range.",
      noteTe: flagged ? "సాధారణ స్థాయి కంటే ఎక్కువగా ఉంది — వైద్యుని పరిశీలన అవసరం." : "సాధారణ పరిధిలో ఉంది.",
      mappedFeature: null
    });
  }

  const spo2 = raw.match(/\b(?:spo2|oxygen\s*sat(?:uration)?|o2\s*sat)\s*[:=\-]?\s*(\d{2,3})\s*%?/i);
  if (spo2) {
    const val = parseInt(spo2[1], 10);
    const flagged = val < 95;
    rawValues.push({
      termEn: "Oxygen Saturation (SpO2)",
      termTe: "రక్తంలో ఆక్సిజన్ స్థాయి (SpO2)",
      observed: `${val}%`,
      rangeEn: "95%–100% at sea level",
      rangeTe: "95%–100% (సాధారణ పరిధి)",
      expEn: "Estimates the percentage of oxygen-carrying hemoglobin in the blood.",
      expTe: "రక్తంలో ఆక్సిజన్ శాతాన్ని చూపుతుంది.",
      needsReview: flagged,
      noteEn: flagged ? "Below 95% — requires prompt clinical review." : "Within typical resting range.",
      noteTe: flagged ? "95% కంటే తక్కువ — వెంటనే వైద్యుని పరిశీలన అవసరం." : "సాధారణ పరిధిలో ఉంది.",
      mappedFeature: val < 94 ? "shortness_of_breath" : null
    });
  }

  const hr = raw.match(/\b(?:hr|heart\s*rate|pulse)\s*[:=\-]?\s*(\d{2,3})\s*(?:bpm)?\b/i);
  if (hr) {
    const val = parseInt(hr[1], 10);
    const flagged = val > 100 || val < 60;
    rawValues.push({
      termEn: "Heart Rate / Pulse",
      termTe: "నాడీ / గుండె వేగం",
      observed: `${val} bpm`,
      rangeEn: "60–100 bpm (typical adult resting range)",
      rangeTe: "60–100 bpm (సాధారణ విశ్రాంతి పరిధి)",
      expEn: "Counts heartbeats per minute; fever, stress, activity, or medications can influence it.",
      expTe: "నిమిషానికి గుండె కొట్టుకునే వేగాన్ని చూపుతుంది.",
      needsReview: flagged,
      noteEn: flagged ? "Outside typical resting range — discuss context with a clinician." : "Within typical resting range.",
      noteTe: flagged ? "సాధారణ పరిధి దాటింది — వైద్యునితో చర్చించండి." : "సాధారణ పరిధిలో ఉంది.",
      mappedFeature: null
    });
  }

  const hb = raw.match(/\b(?:hb|hgb|hemoglobin)\s*[:=\-]?\s*(\d{1,2}(?:\.\d+)?)\s*(?:g\/dl)?\b/i);
  if (hb) {
    const val = parseFloat(hb[1]);
    const flagged = val < 12.0 || val > 17.5;
    rawValues.push({
      termEn: "Hemoglobin (Hb)",
      termTe: "హిమోగ్లోబిన్ (Hb)",
      observed: `${val} g/dL`,
      rangeEn: "12.0–17.5 g/dL (varies by sex and lab)",
      rangeTe: "12.0–17.5 g/dL (సాధారణ పరిధి)",
      expEn: "Protein in red blood cells that carries oxygen throughout the body.",
      expTe: "శరీరమంతా ఆక్సిజన్‌ను తీసుకువెళ్ళే ఎర్ర రక్త కణాల ప్రోటీన్.",
      needsReview: flagged,
      noteEn: flagged ? "Outside general adult range — correlate with age, sex, and clinician review." : "Within general adult reference range.",
      noteTe: flagged ? "సాధారణ పరిధి దాటింది — వైద్యుని పరిశీలన అవసరం." : "సాధారణ పరిధిలో ఉంది.",
      mappedFeature: null
    });
  }

  const wbc = raw.match(/\b(?:wbc|white\s*blood\s*cells?)\s*[:=\-]?\s*(\d{1,2}(?:,\d{3})|\d{4,5})\b/i);
  if (wbc) {
    const val = parseInt(wbc[1].replace(/,/g, ""), 10);
    const flagged = val > 11000 || val < 4000;
    rawValues.push({
      termEn: "White Blood Cell Count (WBC)",
      termTe: "తెల్ల రక్త కణాలు (WBC)",
      observed: `${val.toLocaleString("en-US")} /µL`,
      rangeEn: "4,000–11,000 /µL",
      rangeTe: "4,000–11,000 /µL",
      expEn: "Immune cells that often change during infection, inflammation, or stress.",
      expTe: "ఇన్ఫెక్షన్ లేదా వాపు ఉన్నప్పుడు మారే రోగనిరోధక కణాల సంఖ్య.",
      needsReview: flagged,
      noteEn: flagged ? "Outside typical adult reference range — requires clinician interpretation." : "Within typical reference range.",
      noteTe: flagged ? "సాధారణ పరిధి దాటింది — వైద్యుని పరిశీలన అవసరం." : "సాధారణ పరిధిలో ఉంది.",
      mappedFeature: null
    });
  }

  const values = rawValues.map(v => ({
    term: lang === "te" ? v.termTe : v.termEn,
    observed: v.observed,
    referenceRange: lang === "te" ? v.rangeTe : v.rangeEn,
    plainExplanation: lang === "te" ? v.expTe : v.expEn,
    needsReview: v.needsReview,
    reviewNote: lang === "te" ? v.noteTe : v.noteEn,
    mappedFeature: v.mappedFeature
  }));

  const flaggedCount = values.filter(v => v.needsReview).length;
  const summary = values.length
    ? lang === "te"
      ? `నివేదిక నుండి ${values.length} విలువలు గుర్తించబడ్డాయి: ${values.map(v => `${v.term} (${v.observed})`).join(", ")}. ${flaggedCount ? `${flaggedCount} విలువలు వైద్యుని పరిశీలనకు సూచించబడ్డాయి.` : "గుర్తించిన విలువలు సాధారణ పరిధిలో ఉన్నాయి."} ల్యాబ్ విలువలు మాత్రమే రోగ నిర్ధారణ కాదు.`
      : `Extracted ${values.length} report parameter(s): ${values.map(v => `${v.term} (${v.observed})`).join(", ")}. ${flaggedCount ? `${flaggedCount} value(s) flagged for professional review.` : "All parsed values are within broad adult reference bounds."} Laboratory numbers alone are not a diagnosis.`
    : "";

  return { values, summary, hasFlaggedValues: flaggedCount > 0, language: lang };
}

/**
 * Deterministic fallback bilingual phrase translator between Telugu and English
 * for clinical observations, returning only the requested target language.
 */
export function deterministicTranslateText(text, targetLang) {
  const target = normalizeLang(targetLang);
  if (!text || typeof text !== "string") return "";
  const sourceLang = detectLanguage(text);
  if (sourceLang === target) return text;

  const matchedLabels = [];
  const lower = text.toLowerCase();
  for (const [key, terms] of Object.entries(features)) {
    if (terms.some(t => lower.includes(t.toLowerCase()) || text.includes(t))) {
      matchedLabels.push(getSymptomLabel(key, target));
    }
  }
  const unique = [...new Set(matchedLabels)];
  if (!unique.length) {
    return target === "te"
      ? `స్థానిక అనువాద మోడల్ అందుబాటులో లేదు. అసలు నమోదు: ${text}`
      : `Local translation model unavailable. Original input: ${text}`;
  }

  const hasNegation = /\b(?:no|denies|without|negative|absent)\b/i.test(text) || /(?:లేదు|కాదు|లేవు)/.test(text);
  if (target === "te") {
    return `గుర్తించిన లక్షణాలు: ${unique.join(", ")}${hasNegation ? " (కొన్ని లక్షణాలు లేవని పేర్కొన్నారు)" : ""}.`;
  }
  return `Recognized clinical concepts: ${unique.join(", ")}${hasNegation ? " (includes negated terms)" : ""}.`;
}
