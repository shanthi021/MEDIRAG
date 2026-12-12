import sharp from "sharp";
import { createWorker } from "tesseract.js";
import english from "@tesseract.js-data/eng";
import { parseMedicalReport, deterministicTranslateText, detectLanguage } from "./reportParser.js";
import { getLanguageMeta, normalizeLang } from "./languages.js";
import { getUiPack } from "./locales.js";

function getOllamaBaseUrl() {
  return (process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434").replace(/\/+$/, "");
}

export function getAiConfigStatus() {
  const provider = process.env.LLM_PROVIDER || "ollama";
  const textModel =
    (provider === "openai_compatible"
      ? process.env.LLM_MODEL || process.env.ATLAS_TEXT_MODEL
      : process.env.ATLAS_TEXT_MODEL) || "";
  const visionModel =
    (provider === "openai_compatible"
      ? process.env.ATLAS_VISION_MODEL || process.env.LLM_MODEL
      : process.env.ATLAS_VISION_MODEL) || "";
  return {
    provider,
    textModelConfigured: Boolean(textModel),
    textModelName: textModel || null,
    visionModelConfigured: Boolean(visionModel),
    visionModelName: visionModel || null,
    ollamaBaseUrl: getOllamaBaseUrl(),
    externalAdapterConfigured: Boolean(
      provider === "openai_compatible" && process.env.LLM_API_BASE && process.env.LLM_API_KEY && process.env.LLM_MODEL
    )
  };
}

/**
 * Send a generation request to the configured local Ollama instance or external OpenAI-compatible adapter.
 */
export async function modelRequest(model, prompt, images) {
  const provider = process.env.LLM_PROVIDER || "ollama";

  if (provider === "openai_compatible") {
    const apiBase = (process.env.LLM_API_BASE || "").replace(/\/+$/, "");
    const apiKey = process.env.LLM_API_KEY || "";
    const targetModel = model || process.env.LLM_MODEL;
    if (!apiBase || !apiKey || !targetModel) {
      throw new Error("External LLM adapter is not fully configured.");
    }
    const userContent = images?.length
      ? [
          { type: "text", text: prompt },
          ...images.map(img => ({
            type: "image_url",
            image_url: { url: `data:image/png;base64,${img}` }
          }))
        ]
      : prompt;
    const res = await fetch(`${apiBase}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: targetModel,
        temperature: 0,
        max_tokens: 550,
        messages: [
          {
            role: "system",
            content:
              "You are a cautious clinical decision-support assistant. Only use provided context, never invent citations, never prescribe medications or dosages, and always respond strictly in the requested language."
          },
          { role: "user", content: userContent }
        ]
      }),
      signal: AbortSignal.timeout(45000)
    });
    if (!res.ok) throw new Error(`External LLM returned HTTP ${res.status}`);
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) throw new Error("External LLM returned empty response");
    return content.trim().slice(0, 5000);
  }

  const baseUrl = getOllamaBaseUrl();
  const res = await fetch(`${baseUrl}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      prompt,
      images,
      stream: false,
      options: { temperature: 0, num_predict: 200 }
    }),
    signal: AbortSignal.timeout(120000)
  });
  if (!res.ok) throw new Error("Local model unavailable");
  const { response } = await res.json();
  if (typeof response !== "string" || !response.trim()) throw new Error("Local model returned no text");
  return response.trim().slice(0, 5000);
}

/**
 * Generate an evidence-grounded educational summary strictly in the selected language (`en` or `te`),
 * or return an honest single-language fallback notice when no model is available.
 */
export async function generateGroundedSummary(analysis, language = "en") {
  const lang = normalizeLang(language);
  const langMeta = getLanguageMeta(lang);
  const pack = getUiPack(lang);
  const status = getAiConfigStatus();
  const targetModel = status.textModelName;

  if (!targetModel) {
    return {
      modelSummary: "",
      modelUsed: "",
      usedFallback: true,
      language: lang,
      modelNotice:
        lang === "te"
          ? "స్థానిక LLM మోడల్ కాన్ఫిగర్ చేయబడలేదు. డిటర్మినిస్టిక్ RAG + నాలెడ్జ్ గ్రాఫ్ సమీక్ష చూపబడుతోంది."
          : lang === "en"
          ? "No local text LLM configured (set ATLAS_TEXT_MODEL and start Ollama for generative synthesis). Showing deterministic RAG + Knowledge Graph review."
          : `${pack.engineFallback}.`
    };
  }

  const payload = {
    patientReported: analysis.positiveFindings.map(f => f.label || f.key),
    deniedFindings: analysis.negativeFindings.map(f => f.label || f.key),
    uncertainFindings: analysis.uncertainFindings.map(f => f.label || f.key),
    conflicts: analysis.conflicts,
    reportValues:
      analysis.reportExplanation?.values?.map(v => ({
        term: v.term,
        observed: v.observed,
        needsReview: v.needsReview
      })) || [],
    doctorObservations: analysis.doctorObservations || [],
    retrievedEvidence: analysis.evidence.map(e => ({
      title: e.title,
      category: e.category,
      matched: e.matchedLabels || e.matched,
      score: e.score,
      text: (e.text || "").slice(0, 220),
      differentiatingNotes: e.differentiatingNotes || []
    })),
    graphDistinctions: (analysis.questionItems || []).slice(0, 3).map(q => ({
      feature: q.featureKey,
      question: q.question,
      reason: q.reason
    })),
    missingInformation: (analysis.missingInfo || []).slice(0, 4).map(m => m.label)
  };

  const languageRule =
    lang === "en"
      ? "Write the ENTIRE response strictly in English only. Do NOT include any other languages."
      : `Write the ENTIRE response strictly in ${langMeta.name} (${langMeta.nativeName}) only. Do NOT include English prose or headings; keep only standard medical abbreviations/units (such as BP, SpO2, mg/dL) if needed.`;

  const prompt = [
    "You are MedRAG+, an educational healthcare decision-support system.",
    languageRule,
    "Distinguish clearly between patient-reported symptoms, extracted report values, doctor observations (if present), and AI interpretation.",
    "Only use the supplied JSON data. Never invent medical references, lab results, or citations.",
    "Present conditions strictly as educational possibilities, NOT confirmed diagnoses. Do NOT prescribe medication, dosages, or treatment.",
    "Keep the summary concise (3–4 sentences) and cite only reference titles present in retrievedEvidence.",
    "Context JSON:",
    JSON.stringify(payload)
  ].join("\n");

  try {
    const text = await modelRequest(targetModel, prompt);
    return {
      modelSummary: text,
      modelUsed: targetModel,
      usedFallback: false,
      language: lang,
      modelNotice: ""
    };
  } catch {
    return {
      modelSummary: "",
      modelUsed: "",
      usedFallback: true,
      language: lang,
      modelNotice:
        lang === "te"
          ? `కాన్ఫిగర్ చేసిన మోడల్ (${targetModel}) అందుబాటులో లేదు. డిటర్మినిస్టిక్ RAG + నాలెడ్జ్ గ్రాఫ్ ఫాల్‌బ్యాక్ ఇంజిన్ ఉపయోగించబడింది.`
          : lang === "en"
          ? `Configured model (${targetModel}) is currently unreachable at ${status.ollamaBaseUrl}. Using deterministic RAG + Knowledge Graph fallback engine.`
          : `${pack.engineFallback} (${targetModel}).`
    };
  }
}

/**
 * Translate clinical text between English ('en') and Telugu ('te').
 * Uses configured LLM if available, else deterministic clinical glossary fallback.
 */
export async function translateClinicalText(text, targetLang) {
  const target = normalizeLang(targetLang);
  if (!text || !text.trim()) return { translatedText: "", method: "none", sourceLang: target };
  const sourceLang = detectLanguage(text);
  if (sourceLang === target) {
    return { translatedText: text, method: "same-language", sourceLang };
  }

  const status = getAiConfigStatus();
  if (status.textModelName) {
    const langName = target === "te" ? "Telugu (తెలుగు)" : "English";
    const prompt = `Translate the following clinical text accurately into ${langName} only, without adding diagnoses or omitting negations. Return only the translated text in ${langName}.\n\nText: ${text}`;
    try {
      const translated = await modelRequest(status.textModelName, prompt);
      return { translatedText: translated, method: `LLM (${status.textModelName})`, sourceLang };
    } catch {
      // Fall through to deterministic translator
    }
  }

  return {
    translatedText: deterministicTranslateText(text, target),
    method: "Deterministic clinical glossary fallback",
    sourceLang
  };
}

let processing = false;

/**
 * Extract text or visual observations from an uploaded medical image (PNG, JPEG, WebP).
 */
export async function extractImage(buffer, mode = "ocr", language = "en") {
  const lang = normalizeLang(language);
  if (processing) {
    throw Object.assign(new Error("Another image is being processed. Try again shortly."), { status: 429 });
  }
  processing = true;
  let worker;
  try {
    let image;
    try {
      const input = sharp(buffer, { limitInputPixels: 16000000 });
      const meta = await input.metadata();
      if (!["jpeg", "png", "webp"].includes(meta.format)) throw new Error();
      image = await input
        .rotate()
        .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
        .png()
        .toBuffer();
    } catch {
      throw Object.assign(new Error("Choose a readable PNG, JPEG or WebP under 16 megapixels."), { status: 400 });
    }

    if (mode === "vision") {
      const visionStatus = getAiConfigStatus();
      const targetVisionModel = visionStatus.visionModelName;
      if (!targetVisionModel) {
        throw Object.assign(
          new Error(
            "Configure ATLAS_VISION_MODEL and start Ollama (or external vision adapter) before using AI image interpretation. OCR remains available for text reports."
          ),
          { status: 400 }
        );
      }
      const visionLangRule =
        lang === "te"
          ? "Respond strictly in Telugu (తెలుగు) script only."
          : "Respond strictly in English only.";
      const text = await modelRequest(
        targetVisionModel,
        `${visionLangRule} Describe only visible observations in this medical or teaching image. Clearly state uncertainty. Do not diagnose, recommend treatment, or pretend OCR/vision replaces a radiologist or physician.`,
        [image.toString("base64")]
      );
      return {
        text,
        method:
          visionStatus.provider === "openai_compatible"
            ? lang === "te"
              ? "క్లౌడ్ విజన్ మోడల్"
              : "Cloud vision model"
            : lang === "te"
            ? "స్థానిక విజన్ మోడల్"
            : "Local vision model",
        modelUsed: targetVisionModel,
        disclaimer:
          lang === "te"
            ? "AI ఆధారిత చిత్ర వివరణ — ఇది రేడియాలజీ లేదా వైద్య నిర్ధారణ కాదు. వైద్యునితో సమీక్షించండి."
            : "AI-generated image description — not a radiological or clinical diagnosis. Review with a qualified clinician.",
        reportFindings: { values: [], summary: "", hasFlaggedValues: false, language: lang }
      };
    }

    worker = await createWorker("eng", 1, { langPath: english.langPath, cacheMethod: "none" });
    const output = await worker.recognize(image);
    const extracted = output.data.text.trim().slice(0, 5000);
    const reportFindings = parseMedicalReport(extracted, lang);

    return {
      text: extracted,
      method: lang === "te" ? "స్థానిక నివేదిక OCR" : "Local report OCR",
      disclaimer:
        lang === "te"
          ? "OCR నివేదికలపై కనిపించే అక్షరాలను మాత్రమే చదువుతుంది; X-ray, CT లేదా MRI స్కాన్‌లను విశ్లేషించదు. సమర్పించే ముందు సరిచూసుకోండి."
          : "OCR extracts visible text from reports only; it does NOT interpret X-rays, CT scans, or MRI scans. Review and edit the text before submission.",
      reportFindings
    };
  } finally {
    try {
      if (worker) await worker.terminate();
    } finally {
      processing = false;
    }
  }
}
