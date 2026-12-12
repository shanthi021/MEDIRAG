import http from "node:http";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { openStore } from "./database.js";
import { analyze } from "./reasoning.js";
import { cards, samples, labels, l1Categories, l2Subcategories } from "./knowledge.js";
import { extractImage, generateGroundedSummary, getAiConfigStatus } from "./media.js";
import { extractTokenFromRequest, sessionCookieHeader } from "./auth.js";
import { parseMedicalReport } from "./reportParser.js";
import { detectLanguage, getLanguageMeta, isSupportedLanguage, normalizeLang, SUPPORTED_LANGUAGES } from "./languages.js";
import { getDiseaseTitle, getSymptomLabel, getUiPack } from "./locales.js";
import { getTranslationProviderStatus, translateText } from "./translator.js";
import { localizeError, localizeNotification, getDisclaimer, getEngineName } from "./i18n.js";
import { generateCasePdfBuffer } from "./pdfReport.js";
import { retrieveReferencesForDisease } from "./references.js";
import {
  SPECIALIZATION_CATEGORIES,
  recommendSpecializationsForAnalysis,
  resolveSpecialization
} from "./specializations.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const frontend = path.resolve(root, "../frontend");
const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8"
};

const bad = (msg, status = 400) => Object.assign(new Error(msg), { status });
const isStr = (s, min, max) => typeof s === "string" && s.trim().length >= min && s.trim().length <= max;

async function readBody(req, limit) {
  const parts = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw bad("This file or message is too large.", 413);
    parts.push(chunk);
  }
  return Buffer.concat(parts);
}

async function readJson(req, limit = 120000) {
  if (!req.headers["content-type"]?.startsWith("application/json")) {
    throw bad("Use JSON for this request.", 415);
  }
  let input;
  try {
    input = JSON.parse((await readBody(req, limit)).toString("utf8"));
  } catch (e) {
    throw e.status ? e : bad("Invalid JSON.");
  }
  if (!input || Array.isArray(input) || typeof input !== "object") {
    throw bad("Expected a JSON object.");
  }
  return input;
}

function sendJson(res, value, status = 200, extraHeaders = {}) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders
  });
  res.end(JSON.stringify(value));
}

function requireAuth(store, req) {
  const token = extractTokenFromRequest(req);
  const user = store.authenticateToken(token);
  if (!user) throw bad("Authentication required. Please sign in.", 401);
  return { user, token };
}

function requireRole(store, req, role) {
  const { user, token } = requireAuth(store, req);
  if (user.role !== role) {
    throw bad(`This action requires a ${role} account.`, 403);
  }
  return { user, token };
}

function canAccessCase(store, user, record) {
  if (!record) return false;
  if (record.sample) return true;
  if (user.role === "patient") {
    return record.patient_id === user.patientId;
  }
  if (user.role === "doctor") {
    return record.assigned_doctor_id
      ? record.assigned_doctor_id === user.doctorId
      : store.isDoctorAssignedToPatient(user.doctorId, record.patient_id);
  }
  return false;
}

function requestLanguage(req, url, user = null) {
  const qLang = url.searchParams.get("lang");
  const hLang = req.headers["x-medrag-lang"];
  return normalizeLang(qLang || hLang || user?.preferred_language || "en");
}

/**
 * Localize an entire case record strictly into `targetLang` across all 24 supported languages,
 * translating dynamic text via the centralized translation service (with caching) and preserving
 * original patient wording separately.
 */
async function localizeCaseRecord(record, targetLang, store = null) {
  const lang = normalizeLang(targetLang);
  const existingResult = record.result || {};
  const existingLang = normalizeLang(existingResult.language || "en");
  const pack = getUiPack(lang);

  // Build English-bridged sources if original inputs are in another language not directly matched by offline dictionary
  const analysisSources = await Promise.all(
    (record.sources || []).map(async s => {
      const orig = s.originalText || s.text || "";
      const srcLang = s.language || detectLanguage(orig);
      let bridged = orig;
      if (srcLang !== "en") {
        const tr = await translateText(orig, "en", { sourceLang: srcLang, dbStore: store });
        if (tr.translated && tr.translatedText && tr.provider !== "deterministic-glossary") {
          bridged = `${orig}\n${tr.translatedText}`;
        }
      }
      return { kind: s.kind, text: bridged, language: srcLang };
    })
  );

  let result = existingResult;
  const needsRecompute = existingLang !== lang || "summaryTe" in existingResult || "modelSummaryTe" in existingResult;

  if (needsRecompute) {
    const recomputed = analyze(analysisSources, {
      language: lang,
      doctorObservations: existingResult.doctorObservations || []
    });

    // If target language is neither English nor Telugu, translate deterministic summary/rationales/questions
    // via the configured translation service (LLM / LibreTranslate) when available.
    let summary = recomputed.summary;
    if (lang !== "en" && lang !== "te" && summary) {
      const trSum = await translateText(summary, lang, { sourceLang: "en", dbStore: store });
      if (trSum.translated && trSum.provider !== "deterministic-glossary") {
        summary = trSum.translatedText;
      } else {
        const matched = recomputed.evidence?.[0]?.matchedLabels?.join(", ");
        summary = recomputed.evidence?.length
          ? `${recomputed.evidence[0].title}${matched ? ` (${matched})` : ""} — ${pack.pdfDisclaimer}`
          : pack.noMatchedConditions;
      }
    }

    let modelSummary = "";
    let modelNotice = "";
    if (existingResult.modelSummary) {
      if (existingLang === lang) {
        modelSummary = existingResult.modelSummary;
      } else {
        const tr = await translateText(existingResult.modelSummary, lang, { sourceLang: existingLang, dbStore: store });
        modelSummary = tr.translated ? tr.translatedText : "";
        if (!tr.translated) modelNotice = tr.notice;
      }
    } else if (existingResult.usedFallback !== false) {
      const aiGen = await generateGroundedSummary(recomputed, lang);
      modelSummary = aiGen.modelSummary;
      modelNotice = aiGen.modelNotice;
    }

    // Translate evidence descriptions & rationales for international / additional Indian languages if provider active
    if (lang !== "en" && lang !== "te") {
      for (const ev of recomputed.evidence || []) {
        const trDesc = await translateText(ev.text, lang, { sourceLang: "en", dbStore: store });
        if (trDesc.translated && trDesc.provider !== "deterministic-glossary") ev.text = trDesc.translatedText;
        const trRat = await translateText(ev.rationale, lang, { sourceLang: "en", dbStore: store });
        if (trRat.translated && trRat.provider !== "deterministic-glossary") ev.rationale = trRat.translatedText;
      }
    }

    result = {
      ...recomputed,
      summary,
      modelSummary,
      modelUsed: existingResult.modelUsed || "",
      usedFallback: modelSummary ? false : existingResult.usedFallback ?? true,
      modelNotice: modelSummary ? "" : modelNotice || `${pack.engineFallback}`,
      disclaimer: getDisclaimer(lang),
      engine: getEngineName(lang, Boolean(modelSummary))
    };
  }

  // Always localize observation quotes cleanly into targetLang
  const quoteCache = new Map();
  const localizeText = async (txt, fallbackLang = "auto") => {
    if (!txt) return { text: "", machineTranslated: false, translated: true, notice: "" };
    const detected = fallbackLang === "auto" ? detectLanguage(txt) : fallbackLang;
    if (detected === lang) return { text: txt, machineTranslated: false, translated: true, notice: "" };
    if (quoteCache.has(txt)) return quoteCache.get(txt);
    const tr = await translateText(txt, lang, { sourceLang: detected, dbStore: store });
    const res = {
      text: tr.translated ? tr.translatedText : txt,
      machineTranslated: tr.machineTranslated,
      translated: tr.translated,
      notice: tr.notice || ""
    };
    quoteCache.set(txt, res);
    return res;
  };

  for (const obs of result.observations || []) {
    const loc = await localizeText(obs.quote);
    obs.quote = loc.text;
  }
  for (const group of [
    ...(result.positiveFindings || []),
    ...(result.negativeFindings || []),
    ...(result.uncertainFindings || []),
    ...(result.historyFindings || [])
  ]) {
    group.quotes = await Promise.all((group.quotes || []).map(async q => (await localizeText(q)).text));
  }

  // Enrich every matched condition in evidence with verified multi-organization references (WHO -> CDC -> NIH -> Mayo -> NHS -> MedlinePlus)
  for (const ev of result.evidence || []) {
    const refs = await retrieveReferencesForDisease(ev.id, ev.title, store, {
      liveVerify: process.env.LIVE_REF_VERIFY === "true"
    });
    if (refs.length) {
      if (lang !== "en") {
        for (const r of refs) {
          const tr = await translateText(r.description, lang, { sourceLang: "en", dbStore: store });
          if (tr.translated && tr.provider !== "deterministic-glossary") {
            r.description = tr.translatedText;
          }
        }
      }
      ev.references = refs;
      ev.url = refs[0].url;
      ev.sourceName = refs[0].organizationFullName || refs[0].organization;
    } else if (!Array.isArray(ev.references)) {
      ev.references = [];
    }
  }

  if (!result.recommendedSpecialty) {
    result.recommendedSpecialty = recommendSpecializationsForAnalysis(result);
  }
  if (lang !== "en" && result.recommendedSpecialty?.rationale) {
    const trRec = await translateText(result.recommendedSpecialty.rationale, lang, { sourceLang: "en", dbStore: store });
    if (trRec.translated && trRec.provider !== "deterministic-glossary") {
      result.recommendedSpecialty = { ...result.recommendedSpecialty, rationale: trRec.translatedText };
    }
  }

  // Localize follow-up questions & answers
  const localizedQuestions = await Promise.all(
    (record.followUpQuestions || []).map(async q => {
      let questionText = q.question_text;
      let reason = q.reason || "";
      const matchedItem = (result.questionItems || []).find(
        item => item.featureKey && q.feature_key && item.featureKey === q.feature_key
      );
      if (matchedItem && (lang === "en" || lang === "te" || lang === "hi" || lang === "es" || lang === "fr" || lang === "de")) {
        questionText = matchedItem.question;
        reason = matchedItem.reason || reason;
      } else {
        const locQ = await localizeText(questionText);
        questionText = locQ.text;
        if (reason) reason = (await localizeText(reason)).text;
      }

      const answers = await Promise.all(
        (q.answers || []).map(async a => {
          const locA = await localizeText(a.answer_text);
          return {
            ...a,
            display_text: locA.text,
            machine_translated: locA.machineTranslated
          };
        })
      );

      return {
        id: q.id,
        case_id: q.case_id,
        question_text: questionText,
        reason,
        feature_key: q.feature_key,
        status: q.status,
        created_at: q.created_at,
        answers
      };
    })
  );

  // Localize case sources while preserving original wording separately
  const localizedSources = await Promise.all(
    (record.caseSources || []).map(async s => {
      const srcLang = s.language || detectLanguage(s.original_text);
      if (srcLang === lang) {
        return {
          id: s.id,
          kind: s.kind,
          language: srcLang,
          extraction_method: s.extraction_method,
          display_text: s.original_text,
          original_text: s.original_text,
          machine_translated: false,
          translation_notice: "",
          created_at: s.created_at
        };
      }
      const tr = await translateText(s.original_text, lang, { sourceLang: srcLang, dbStore: store });
      return {
        id: s.id,
        kind: s.kind,
        language: srcLang,
        extraction_method: s.extraction_method,
        display_text: tr.translated ? tr.translatedText : s.original_text,
        original_text: s.original_text,
        machine_translated: tr.machineTranslated,
        translation_notice: tr.translated ? "" : tr.notice || pack.translationUnavailableBadge,
        created_at: s.created_at
      };
    })
  );

  // Localize doctor review
  let localizedReview = null;
  if (record.doctorReview) {
    const dr = record.doctorReview;
    let recSource = dr.recommendations || "";
    if (lang === "te" && dr.recommendations_te) {
      recSource = dr.recommendations_te;
    }
    const locRec = await localizeText(recSource);
    const locObs = await localizeText(dr.clinical_observations || "");
    const locSum = await localizeText(dr.edited_summary || "");
    const locFu = await localizeText(dr.follow_up_notes || "");

    localizedReview = {
      id: dr.id,
      doctor_name: dr.doctor_name,
      doctor_specialty: dr.doctor_specialty,
      ai_status: dr.ai_status,
      clinical_observations: locObs.text,
      edited_summary: locSum.text,
      recommendations: locRec.text,
      follow_up_notes: locFu.text,
      machine_translated: locRec.machineTranslated || locObs.machineTranslated,
      final_report_submitted: dr.final_report_submitted,
      updated_at: dr.updated_at
    };
  }

  return {
    ...record,
    language: lang,
    result,
    caseSources: localizedSources,
    followUpQuestions: localizedQuestions,
    doctorReview: localizedReview
  };
}

/**
 * Create the MedRAG+ HTTP server and SQLite store.
 */
export function createApp(dbPath = process.env.ATLAS_DB || path.join(root, "data", "caseatlas.sqlite")) {
  const store = openStore(dbPath);

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const route = url.pathname;
    let activeUser = null;
    try {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Referrer-Policy", "no-referrer");

      const tokenMaybe = extractTokenFromRequest(req);
      if (tokenMaybe) activeUser = store.authenticateToken(tokenMaybe);

      if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
        if (req.headers.origin && req.headers.host && new URL(req.headers.origin).host !== req.headers.host) {
          throw bad("Cross-origin writes are disabled.", 403);
        }

        if (req.method === "POST" && route === "/api/image") {
          const { user } = requireAuth(store, req);
          const lang = requestLanguage(req, url, user);
          const mode = url.searchParams.get("mode") || "ocr";
          if (!["ocr", "vision"].includes(mode)) throw bad("Unknown image mode.");
          const result = await extractImage(await readBody(req, 5 * 1024 * 1024), mode, lang);
          return sendJson(res, result);
        }

        if (req.method === "POST" && route === "/api/auth/logout") {
          const token = extractTokenFromRequest(req);
          if (token) store.revokeToken(token);
          return sendJson(res, { ok: true }, 200, { "Set-Cookie": sessionCookieHeader("", 0) });
        }

        if (req.method === "POST" && route === "/api/notifications/read") {
          const { user } = requireAuth(store, req);
          const body = req.headers["content-type"]?.startsWith("application/json") ? await readJson(req) : {};
          store.markNotificationsRead(user.id, body.id || null);
          return sendJson(res, { ok: true });
        }

        if (req.method === "DELETE" && route === "/api/notifications") {
          const { user } = requireAuth(store, req);
          return sendJson(res, store.clearNotifications(user.id));
        }

        const notifDelMatch = route.match(/^\/api\/notifications\/([^/]+)$/);
        if (req.method === "DELETE" && notifDelMatch) {
          const { user } = requireAuth(store, req);
          return sendJson(res, store.deleteNotification(decodeURIComponent(notifDelMatch[1]), user.id));
        }

        const input =
          req.headers["content-type"]?.startsWith("application/json")
            ? await readJson(req, 1200000)
            : req.method === "DELETE"
            ? {}
            : await readJson(req, 1200000);

        // ===== Profile CRUD (Patient & Doctor) =====
        if (req.method === "PUT" && route === "/api/profile") {
          const { user } = requireAuth(store, req);
          const updated = store.updateProfile(user.id, input);
          return sendJson(res, { user: updated });
        }

        if (req.method === "POST" && route === "/api/profile/password") {
          const { user } = requireAuth(store, req);
          return sendJson(res, store.changePassword(user.id, input.currentPassword, input.newPassword));
        }

        if (req.method === "DELETE" && route === "/api/profile") {
          const { user } = requireAuth(store, req);
          const out = store.deleteAccount(user.id, input.password, input.reason || "");
          return sendJson(res, out, 200, { "Set-Cookie": sessionCookieHeader("", 0) });
        }

        // ===== Draft Assessments CRUD (Patient only) =====
        if (req.method === "POST" && route === "/api/drafts") {
          const { user } = requireRole(store, req, "patient");
          return sendJson(res, { draft: store.saveDraft(user.patientId, user.id, input) }, 201);
        }

        const draftItemMatch = route.match(/^\/api\/drafts\/([^/]+)$/);
        if (draftItemMatch) {
          const { user } = requireRole(store, req, "patient");
          const draftId = decodeURIComponent(draftItemMatch[1]);
          if (req.method === "PUT") {
            return sendJson(res, { draft: store.saveDraft(user.patientId, user.id, { ...input, id: draftId }) });
          }
          if (req.method === "DELETE") {
            return sendJson(res, store.deleteDraft(draftId, user.patientId, user.id));
          }
        }

        if (req.method === "POST" && route === "/api/auth/register") {
          if (!isStr(input.fullName, 2, 100)) throw bad("Enter your full name (2–100 characters).");
          if (!isStr(input.email, 5, 254)) throw bad("Enter a valid email address.");
          if (!isStr(input.password, 8, 128)) throw bad("Password must be 8–128 characters.");
          if (!["patient", "doctor"].includes(input.role)) throw bad("Select Patient or Doctor role.");

          const prof = { ...(input.profile || {}), inputLanguage: input.inputLanguage || "auto" };
          if (input.role === "doctor") {
            const prim = String(prof.primarySpecialization || prof.specialty || "").trim();
            if (input.requireCompleteProfile) {
              if (!isStr(prim, 2, 100)) throw bad("Select your primary medical specialization.");
              if (!resolveSpecialization(prim)) throw bad("Select a valid specialization from the catalog.");
              if (!isStr(prof.qualification, 2, 150)) throw bad("Enter your medical qualification.");
              const regNo = String(prof.registrationNumber || prof.licenseNumber || "").trim();
              if (!isStr(regNo, 2, 80)) throw bad("Enter your medical registration number.");
              const yrs = Number(prof.yearsExperience);
              if (!Number.isFinite(yrs) || yrs < 0 || yrs > 75) {
                throw bad("Enter valid years of experience (0–75).");
              }
              if (!isStr(prof.hospital, 2, 150)) throw bad("Enter your hospital or clinic name.");
              if (!isStr(prof.consultationAvailability, 2, 150)) {
                throw bad("Enter your consultation availability.");
              }
            } else if (prof.yearsExperience !== undefined && prof.yearsExperience !== "") {
              const yrs = Number(prof.yearsExperience);
              if (!Number.isFinite(yrs) || yrs < 0 || yrs > 80) {
                throw bad("Years of experience must be between 0 and 80.");
              }
            }
          }

          const user = store.registerUser({
            email: input.email,
            password: input.password,
            role: input.role,
            fullName: input.fullName,
            preferredLanguage: normalizeLang(input.preferredLanguage || requestLanguage(req, url)),
            profile: prof
          });
          const { token, expiresAt } = store.createSession(user.id);
          return sendJson(res, { user, token, expiresAt }, 201, { "Set-Cookie": sessionCookieHeader(token) });
        }

        if (req.method === "POST" && route === "/api/auth/login") {
          if (!isStr(input.email, 3, 254) || !isStr(input.password, 1, 128)) {
            throw bad("Enter your email and password.");
          }
          const expectedRole = ["patient", "doctor"].includes(input.role) ? input.role : null;
          const user = store.verifyLogin(input.email, input.password, expectedRole);
          if (!user) {
            throw bad("Invalid email, password, or selected portal role.", 401);
          }
          const { token, expiresAt } = store.createSession(user.id);
          return sendJson(res, { user, token, expiresAt }, 200, { "Set-Cookie": sessionCookieHeader(token) });
        }

        if (req.method === "POST" && route === "/api/auth/language") {
          const { user } = requireAuth(store, req);
          const displayLang = input.displayLanguage || input.language || user.preferred_language;
          const inputLang = input.inputLanguage !== undefined ? input.inputLanguage : undefined;
          const updated = store.updateUserLanguage(user.id, displayLang, inputLang);
          return sendJson(res, { user: updated });
        }

        if (req.method === "POST" && route === "/api/patient/assign-doctor") {
          const { user } = requireRole(store, req, "patient");
          if (!isStr(input.doctorId, 1, 100)) throw bad("Select a doctor to assign.");
          const assignment = store.assignDoctorToPatient(user.patientId, input.doctorId.trim(), user.id, {
            caseId: isStr(input.caseId, 1, 100) ? input.caseId.trim() : null,
            assignmentMode: input.assignmentMode === "suggested" ? "suggested" : "manual",
            specialization: isStr(input.specialization, 1, 100) ? input.specialization.trim() : ""
          });
          return sendJson(res, { assignment });
        }

        if (req.method === "POST" && route === "/api/cases") {
          const { user } = requireRole(store, req, "patient");
          if (!isStr(input.title, 1, 120) || !Array.isArray(input.sources) || input.sources.length < 1 || input.sources.length > 3) {
            throw bad("Enter a case title and at least one observation source.");
          }

          const targetLang = normalizeLang(input.language || requestLanguage(req, url, user));
          const requestedInputLang =
            input.inputLanguage && input.inputLanguage !== "auto" && isSupportedLanguage(input.inputLanguage)
              ? normalizeLang(input.inputLanguage)
              : "auto";
          const seen = new Set();
          const enrichedSources = [];
          const analysisSources = [];

          for (const s of input.sources) {
            if (!s || !["Text", "Speech", "Image"].includes(s.kind) || seen.has(s.kind) || !isStr(s.text, 1, 5000)) {
              throw bad("Each input needs a unique modality (Text, Speech, or Image) and 1–5000 characters.");
            }
            seen.add(s.kind);
            const originalText = s.text.trim();
            const srcLang =
              s.language && s.language !== "auto" && isSupportedLanguage(s.language)
                ? normalizeLang(s.language)
                : requestedInputLang !== "auto"
                ? requestedInputLang
                : detectLanguage(originalText);

            let translatedText = "";
            if (srcLang !== targetLang) {
              const tr = await translateText(originalText, targetLang, { sourceLang: srcLang, dbStore: store });
              translatedText = tr.translated ? tr.translatedText : "";
            }

            // Bridge non-English text to English for deep RAG/KG analysis when a live translator is available
            let reasoningText = originalText;
            if (srcLang !== "en") {
              const enBridge = await translateText(originalText, "en", { sourceLang: srcLang, dbStore: store });
              if (enBridge.translated && enBridge.provider !== "deterministic-glossary") {
                reasoningText = `${originalText}\n${enBridge.translatedText}`;
              }
            }

            const extractionMethod = isStr(s.extractionMethod, 1, 100)
              ? s.extractionMethod.trim()
              : s.kind === "Text"
              ? "Direct text input"
              : s.kind === "Speech"
              ? "Verified speech transcript"
              : "Confirmed image/OCR report";

            const reportMetadata = s.kind === "Image" ? parseMedicalReport(originalText, targetLang) : {};

            enrichedSources.push({
              kind: s.kind,
              text: originalText,
              originalText,
              translatedText,
              language: srcLang,
              extractionMethod,
              reportMetadata
            });

            analysisSources.push({
              kind: s.kind,
              text: reasoningText,
              language: srcLang
            });
          }

          const result = analyze(analysisSources, { language: targetLang });
          const aiGen = await generateGroundedSummary(result, targetLang);
          result.modelSummary = aiGen.modelSummary;
          result.modelUsed = aiGen.modelUsed;
          result.usedFallback = aiGen.usedFallback;
          result.modelNotice = aiGen.modelNotice;

          let assignedDoctorId = user.assignedDoctor?.doctor_id || null;
          if (isStr(input.doctorId, 1, 100)) {
            const assignment = store.assignDoctorToPatient(user.patientId, input.doctorId.trim(), user.id, {
              assignmentMode: input.assignmentMode === "suggested" ? "suggested" : "manual"
            });
            assignedDoctorId = assignment.doctorId;
          }

          const saved = store.save(input.title.trim(), enrichedSources, result, false, {
            patientId: user.patientId,
            assignedDoctorId,
            recommendedSpecialization: result.recommendedSpecialty?.primarySpecialization || "",
            language: targetLang,
            status: "submitted"
          });
          if (isStr(input.draftId, 1, 100)) {
            try { store.deleteDraft(input.draftId.trim(), user.patientId, user.id); } catch {}
          }
          return sendJson(res, await localizeCaseRecord(saved, targetLang, store), 201);
        }

        const followUpMatch = route.match(/^\/api\/cases\/([^/]+)\/follow-up$/);
        if (req.method === "POST" && followUpMatch) {
          const { user } = requireRole(store, req, "patient");
          const caseId = decodeURIComponent(followUpMatch[1]);
          const targetLang = normalizeLang(input.language || requestLanguage(req, url, user));
          if (!Array.isArray(input.answers) || input.answers.length < 1) {
            throw bad("Provide at least one follow-up answer.");
          }

          const preparedAnswers = [];
          for (const a of input.answers) {
            if (!a || !isStr(a.questionId, 1, 100) || !isStr(a.answerText, 1, 2000)) continue;
            const clean = a.answerText.trim();
            const ansLang = detectLanguage(clean);
            let translatedText = "";
            if (ansLang !== targetLang) {
              const tr = await translateText(clean, targetLang, { sourceLang: ansLang, dbStore: store });
              translatedText = tr.translated ? tr.translatedText : "";
            }
            preparedAnswers.push({
              questionId: a.questionId.trim(),
              answerText: clean,
              translatedText,
              language: ansLang
            });
          }
          if (!preparedAnswers.length) throw bad("Provide valid answer text.");

          const updated = store.submitFollowUpAnswers(caseId, user.patientId, preparedAnswers, (updatedSources, existingCase) => {
            return analyze(updatedSources, {
              language: targetLang,
              doctorObservations: existingCase.result?.doctorObservations || []
            });
          });

          const aiGen = await generateGroundedSummary(updated.result, targetLang);
          updated.result.modelSummary = aiGen.modelSummary;
          updated.result.modelUsed = aiGen.modelUsed;
          updated.result.usedFallback = aiGen.usedFallback;
          updated.result.modelNotice = aiGen.modelNotice;
          store.db.prepare("UPDATE cases SET result = ?, language = ? WHERE id = ?").run(
            JSON.stringify(updated.result),
            targetLang,
            caseId
          );

          return sendJson(res, await localizeCaseRecord(store.get(caseId), targetLang, store));
        }

        const reviewMatch = route.match(/^\/api\/doctor\/cases\/([^/]+)\/review$/);
        if (["POST", "PUT"].includes(req.method) && reviewMatch) {
          const { user } = requireRole(store, req, "doctor");
          const caseId = decodeURIComponent(reviewMatch[1]);
          const targetLang = normalizeLang(input.language || requestLanguage(req, url, user));
          if (!["pending", "approved", "edited", "rejected"].includes(input.aiStatus || "pending")) {
            throw bad("Invalid AI review status.");
          }
          if (input.submitFinalReport && !isStr(input.recommendations, 3, 4000)) {
            throw bad("Enter clinical recommendations (at least 3 characters) before submitting the final report.");
          }

          let recommendationsTe = isStr(input.recommendationsTe, 1, 4000) ? input.recommendationsTe.trim() : "";
          if (!recommendationsTe && isStr(input.recommendations, 3, 4000)) {
            const tr = await translateText(input.recommendations.trim(), "te", { dbStore: store });
            recommendationsTe = tr.translated ? tr.translatedText : "";
          }

          const updated = store.saveDoctorReview(
            caseId,
            user.doctorId,
            {
              aiStatus: input.aiStatus || "approved",
              clinicalObservations: input.clinicalObservations || "",
              editedSummary: input.editedSummary || "",
              recommendations: input.recommendations || "",
              recommendationsTe,
              followUpNotes: input.followUpNotes || "",
              submitFinalReport: Boolean(input.submitFinalReport),
              requestFollowUp: Boolean(input.requestFollowUp)
            },
            (existingCase, doctorObsText) => {
              const combined = [...existingCase.sources, { kind: "Doctor", text: doctorObsText }];
              const caseLang = normalizeLang(existingCase.result?.language || targetLang);
              const next = analyze(combined, {
                language: caseLang,
                doctorObservations: [{ text: doctorObsText, doctorName: user.full_name, updatedAt: new Date().toISOString() }]
              });
              next.modelSummary = existingCase.result?.modelSummary || "";
              next.modelUsed = existingCase.result?.modelUsed || "";
              next.usedFallback = existingCase.result?.usedFallback ?? true;
              next.modelNotice = existingCase.result?.modelNotice || "";
              return next;
            }
          );

          return sendJson(res, await localizeCaseRecord(updated, targetLang, store));
        }

        const pdfPostMatch = route.match(/^\/api\/cases\/([^/]+)\/pdf$/);
        if (req.method === "POST" && pdfPostMatch) {
          const { user } = requireAuth(store, req);
          const caseId = decodeURIComponent(pdfPostMatch[1]);
          const record = store.get(caseId);
          if (!record) throw bad("Case not found.", 404);
          if (!canAccessCase(store, user, record)) {
            throw bad("You are not authorized to access this case record.", 403);
          }
          const lang = normalizeLang(input.language || requestLanguage(req, url, user));
          const localized = await localizeCaseRecord(record, lang, store);
          const pdfBuffer = await generateCasePdfBuffer(localized, lang);
          const safeName = `medrag-report-${caseId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 12)}.pdf`;
          res.writeHead(200, {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="${safeName}"`,
            "Content-Length": pdfBuffer.length,
            "Cache-Control": "no-store"
          });
          res.end(pdfBuffer);
          return;
        }

        if (req.method === "POST" && route === "/api/translate") {
          requireAuth(store, req);
          if (!isStr(input.text, 1, 5000)) throw bad("Provide text to translate.");
          const targetLang = input.targetLang || "en";
          const sourceLang = input.sourceLang || "auto";
          const out = await translateText(input.text.trim(), targetLang, { sourceLang, dbStore: store });
          return sendJson(res, out);
        }

        if (req.method === "POST" && route === "/api/support") {
          if (!isStr(input.email, 3, 254) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email) || !isStr(input.message, 8, 2000)) {
            throw bad("Enter a valid email and a message of 8–2000 characters.");
          }
          return sendJson(res, { id: store.ticket(input.email.trim(), input.message.trim()) }, 201);
        }

        // Case Metadata Edit (Patient non-clinical title/notes) & Retention-Safe Deletion
        const caseSingleMatch = route.match(/^\/api\/cases\/([^/]+)$/);
        if (caseSingleMatch) {
          const { user } = requireRole(store, req, "patient");
          const targetLang = requestLanguage(req, url, user);
          const caseId = decodeURIComponent(caseSingleMatch[1]);
          if (req.method === "PATCH") {
            const updated = store.updateCaseMetadata(caseId, user.patientId, user.id, {
              title: input.title,
              notes: input.notes
            });
            return sendJson(res, await localizeCaseRecord(updated, targetLang, store));
          }
          if (req.method === "DELETE") {
            return sendJson(res, store.deleteOrRequestCaseDeletion(caseId, user.patientId, user.id, input.reason || ""));
          }
        }

        // Follow-up Answer Edit (Patient only, before final doctor review)
        const fuAnsEditMatch = route.match(/^\/api\/cases\/([^/]+)\/follow-up\/([^/]+)$/);
        if (req.method === "PATCH" && fuAnsEditMatch) {
          const { user } = requireRole(store, req, "patient");
          const caseId = decodeURIComponent(fuAnsEditMatch[1]);
          const answerId = decodeURIComponent(fuAnsEditMatch[2]);
          const targetLang = normalizeLang(input.language || requestLanguage(req, url, user));
          const updated = store.editFollowUpAnswer(caseId, answerId, user.patientId, user.id, input.answerText, (updatedSources, existingCase) => {
            return analyze(updatedSources, {
              language: targetLang,
              doctorObservations: existingCase.result?.doctorObservations || []
            });
          });
          return sendJson(res, await localizeCaseRecord(updated, targetLang, store));
        }

        // Doctor Case Assignment Management (Update status / Reassign / Remove assignment without deleting medical history)
        const docAssignMatch = route.match(/^\/api\/doctor\/cases\/([^/]+)\/assignment$/);
        if (docAssignMatch) {
          const { user } = requireRole(store, req, "doctor");
          const targetLang = requestLanguage(req, url, user);
          const caseId = decodeURIComponent(docAssignMatch[1]);
          if (req.method === "DELETE") {
            const resObj = store.updateDoctorCaseAssignment(caseId, user.doctorId, user.id, {
              action: "remove",
              reason: input.reason || ""
            });
            return sendJson(res, resObj);
          }
          if (req.method === "PATCH") {
            const resObj = store.updateDoctorCaseAssignment(caseId, user.doctorId, user.id, {
              action: input.action || (input.newDoctorId ? "reassign" : "update_status"),
              status: input.status,
              newDoctorId: input.newDoctorId,
              reason: input.reason || ""
            });
            if (resObj.caseRecord && resObj.reassigned !== true) {
              resObj.caseRecord = await localizeCaseRecord(resObj.caseRecord, targetLang, store);
            }
            return sendJson(res, resObj);
          }
        }

        throw bad("Route not found.", 404);
      }

      if (req.method !== "GET") throw bad("Method not supported.", 405);

      if (route === "/api/i18n") {
        const lang = requestLanguage(req, url, activeUser);
        return sendJson(res, {
          language: lang,
          meta: getLanguageMeta(lang),
          languages: SUPPORTED_LANGUAGES,
          pack: getUiPack(lang),
          translationStatus: getTranslationProviderStatus()
        });
      }

      if (route === "/api/profile") {
        const { user } = requireAuth(store, req);
        return sendJson(res, { user });
      }

      if (route === "/api/drafts") {
        const { user } = requireRole(store, req, "patient");
        return sendJson(res, { drafts: store.listDrafts(user.patientId) });
      }

      const draftGetMatch = route.match(/^\/api\/drafts\/([^/]+)$/);
      if (draftGetMatch) {
        const { user } = requireRole(store, req, "patient");
        const draft = store.getDraft(decodeURIComponent(draftGetMatch[1]), user.patientId);
        if (!draft) throw bad("Draft not found.", 404);
        return sendJson(res, { draft });
      }

      if (route === "/api/audit") {
        const { user } = requireAuth(store, req);
        return sendJson(res, { auditLogs: store.getAuditLogsForUser(user) });
      }

      if (route === "/api/auth/me") {
        const { user } = requireAuth(store, req);
        return sendJson(res, { user });
      }

      if (route === "/api/specializations") {
        const query = url.searchParams.get("q") || "";
        const category = url.searchParams.get("category") || "";
        return sendJson(res, {
          categories: SPECIALIZATION_CATEGORIES,
          specializations: store.listSpecializations({ query, category })
        });
      }

      if (route === "/api/doctors") {
        const specialty = url.searchParams.get("specialty") || "";
        const category = url.searchParams.get("category") || "";
        const query = url.searchParams.get("q") || "";
        const availableOnly = url.searchParams.get("available") === "1";
        return sendJson(res, {
          doctors: store.listDoctors({ specialty, category, query, availableOnly }),
          categories: SPECIALIZATION_CATEGORIES
        });
      }

      if (route === "/api/library") {
        const lang = requestLanguage(req, url, activeUser);
        const aiStatus = getAiConfigStatus();
        const knowledgeGraph = store.getKnowledgeGraphData();
        const localizedCards = await Promise.all(
          cards.map(async c => {
            let text = lang === "te" ? c.text_te || c.text : c.text;
            if (lang !== "en" && lang !== "te") {
              const tr = await translateText(c.text, lang, { sourceLang: "en", dbStore: store });
              if (tr.translated && tr.provider !== "deterministic-glossary") text = tr.translatedText;
            }
            const refs = await retrieveReferencesForDisease(c.id, c.title, store);
            return {
              id: c.id,
              title: getDiseaseTitle(c.id, lang, c.title),
              category: lang === "te" ? l1Categories.find(x => x.id === c.l1Id)?.label_te || c.category : c.category,
              l1Id: c.l1Id,
              l2Id: c.l2Id,
              url: refs[0]?.url || c.url,
              sourceName: refs[0]?.organizationFullName || c.sourceName || "MedlinePlus",
              references: refs,
              text,
              edges: c.edges
            };
          })
        );
        const localizedLabels = Object.fromEntries(Object.keys(labels).map(k => [k, getSymptomLabel(k, lang)]));
        const localizedL1 = l1Categories.map(c => ({ id: c.id, label: lang === "te" ? c.label_te : c.label }));
        const localizedL2 = l2Subcategories.map(c => ({ id: c.id, parentId: c.parentId, label: lang === "te" ? c.label_te : c.label }));
        return sendJson(res, {
          language: lang,
          cards: localizedCards,
          samples,
          labels: localizedLabels,
          l1Categories: localizedL1,
          l2Subcategories: localizedL2,
          knowledgeGraph,
          aiStatus,
          translationStatus: getTranslationProviderStatus(),
          vision: aiStatus.visionModelConfigured,
          textModel: aiStatus.textModelConfigured
        });
      }

      if (route === "/api/references") {
        const diseaseParam = (url.searchParams.get("disease") || "").trim();
        const liveVerify = url.searchParams.get("verify") === "1";
        if (!diseaseParam) throw bad("Provide a disease ID or name.");
        const card = cards.find(
          c => c.id === diseaseParam.toLowerCase() || c.title.toLowerCase().includes(diseaseParam.toLowerCase())
        );
        const targetId = card ? card.id : diseaseParam.toLowerCase().replace(/\s+/g, "_");
        const targetName = card ? card.title : diseaseParam;
        const refs = await retrieveReferencesForDisease(targetId, targetName, store, { liveVerify });
        return sendJson(res, {
          diseaseId: targetId,
          diseaseName: targetName,
          verifiedCount: refs.length,
          references: refs,
          notice: refs.length ? "" : getUiPack(requestLanguage(req, url, activeUser)).noVerifiedRefNotice
        });
      }

      if (route === "/api/samples") {
        return sendJson(res, store.list({ onlySamples: true }));
      }

      if (route === "/api/patient/dashboard") {
        const { user } = requireRole(store, req, "patient");
        const lang = requestLanguage(req, url, user);
        const cases = store.list({ patientId: user.patientId, includeSamples: false });
        const notifications = store.getNotifications(user.id).map(n => localizeNotification(n, lang));
        return sendJson(res, {
          user,
          cases,
          drafts: store.listDrafts(user.patientId),
          notifications,
          doctors: store.listDoctors()
        });
      }

      if (route === "/api/doctor/dashboard") {
        const { user } = requireRole(store, req, "doctor");
        const lang = requestLanguage(req, url, user);
        const specialtyFilter = url.searchParams.get("specialty") || "all";
        const statusFilter = url.searchParams.get("status") || "all";
        const assignedPatients = store.getAssignedPatientsForDoctor(user.doctorId);
        const unfilteredCases = store.list({ doctorId: user.doctorId, includeSamples: false });
        const allCases = store.list({
          doctorId: user.doctorId,
          specialty: specialtyFilter,
          status: statusFilter,
          includeSamples: false
        });
        const newSubmissions = allCases.filter(c => c.status !== "reviewed");
        const reviewedCases = allCases.filter(c => c.status === "reviewed");
        const notifications = store.getNotifications(user.id).map(n => localizeNotification(n, lang));
        const availableCaseSpecs = [
          ...new Set(
            [
              ...(user.profile?.allSpecializations || []),
              ...unfilteredCases.flatMap(c => [c.case_specialization, c.recommended_specialization]).filter(Boolean)
            ].filter(Boolean)
          )
        ];
        return sendJson(res, {
          user,
          assignedPatients,
          newSubmissions,
          reviewedCases,
          allCases,
          notifications,
          availableCaseSpecs,
          specializationCategories: SPECIALIZATION_CATEGORIES
        });
      }

      if (route === "/api/doctor/patients") {
        const { user } = requireRole(store, req, "doctor");
        return sendJson(res, { patients: store.getAssignedPatientsForDoctor(user.doctorId) });
      }

      if (route === "/api/notifications") {
        const { user } = requireAuth(store, req);
        const lang = requestLanguage(req, url, user);
        return sendJson(res, { notifications: store.getNotifications(user.id).map(n => localizeNotification(n, lang)) });
      }

      if (route === "/api/cases") {
        const { user } = requireAuth(store, req);
        const includeSamples = url.searchParams.get("samples") === "1";
        const specialty = url.searchParams.get("specialty") || "all";
        const status = url.searchParams.get("status") || "all";
        if (user.role === "patient") {
          return sendJson(res, store.list({ patientId: user.patientId, status, includeSamples }));
        }
        return sendJson(res, store.list({ doctorId: user.doctorId, specialty, status, includeSamples }));
      }

      const pdfGetMatch = route.match(/^\/api\/cases\/([^/]+)\/pdf$/);
      if (pdfGetMatch) {
        const { user } = requireAuth(store, req);
        const lang = requestLanguage(req, url, user);
        const caseId = decodeURIComponent(pdfGetMatch[1]);
        const record = store.get(caseId);
        if (!record) throw bad("Case not found.", 404);
        if (!canAccessCase(store, user, record)) {
          throw bad("You are not authorized to access this case record.", 403);
        }
        const localized = await localizeCaseRecord(record, lang, store);
        const pdfBuffer = await generateCasePdfBuffer(localized, lang);
        const safeName = `medrag-report-${caseId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 12)}.pdf`;
        res.writeHead(200, {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${safeName}"`,
          "Content-Length": pdfBuffer.length,
          "Cache-Control": "no-store"
        });
        res.end(pdfBuffer);
        return;
      }

      if (route.startsWith("/api/cases/")) {
        const { user } = requireAuth(store, req);
        const lang = requestLanguage(req, url, user);
        const caseId = decodeURIComponent(route.slice(11));
        const record = store.get(caseId);
        if (!record) throw bad("Case not found.", 404);
        if (!canAccessCase(store, user, record)) {
          throw bad("You are not authorized to access this case record.", 403);
        }
        return sendJson(res, await localizeCaseRecord(record, lang, store));
      }

      if (route.startsWith("/api/")) throw bad("Route not found.", 404);

      const reqPath = decodeURIComponent(route === "/" ? "/index.html" : route);
      const file = path.resolve(frontend, "." + reqPath);
      if (!file.startsWith(frontend + path.sep) || !mimeTypes[path.extname(file)]) {
        throw bad("File not found.", 404);
      }
      let contents;
      try {
        contents = await readFile(file);
      } catch {
        throw bad("File not found.", 404);
      }
      res.writeHead(200, { "Content-Type": mimeTypes[path.extname(file)] });
      res.end(contents);
    } catch (e) {
      if (!res.headersSent) {
        const errLang = requestLanguage(req, url, activeUser);
        const rawMsg = e.status ? e.message : "Unable to complete this request. Check the local service and try again.";
        sendJson(res, { error: localizeError(rawMsg, errLang) }, e.status || 500);
      }
    }
  });

  return { server, store };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const envFile = path.resolve(root, "../.env");
  if (existsSync(envFile) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(envFile);
  }
  const { server } = createApp();
  server.listen(Number(process.env.PORT || 4173), "127.0.0.1", () => {
    console.log("MedRAG+ listening at http://127.0.0.1:" + server.address().port);
  });
}
