import PDFDocument from "pdfkit";
import { existsSync } from "node:fs";
import { detectLanguage, getLanguageMeta, normalizeLang } from "./languages.js";
import { getUiPack } from "./locales.js";

const COLORS = {
  primary: "#2563EB",
  teal: "#0D9488",
  navy: "#0F172A",
  slate: "#475569",
  muted: "#64748B",
  border: "#CBD5E1",
  lightBg: "#F8FAFC",
  softBlue: "#EFF6FF",
  softTeal: "#F0FDFA",
  softWarn: "#FEF3C7",
  warnText: "#B45309",
  softRed: "#FEE2E2",
  redText: "#B91C1C",
  white: "#FFFFFF"
};

function findFontPair(script) {
  if (process.env.ATLAS_PDF_FONT && existsSync(process.env.ATLAS_PDF_FONT)) {
    return { regular: [process.env.ATLAS_PDF_FONT], bold: [process.env.ATLAS_PDF_FONT] };
  }
  const win = "C:\\Windows\\Fonts";
  if (script === "indic") {
    const p = `${win}\\Nirmala.ttc`;
    if (existsSync(p)) return { regular: [p, "NirmalaUI"], bold: [p, "NirmalaUI-Bold"] };
    const lin = "/usr/share/fonts/truetype/noto/NotoSansTelugu-Regular.ttf";
    if (existsSync(lin)) return { regular: [lin], bold: [lin] };
  }
  if (script === "arabic") {
    const r = `${win}\\tahoma.ttf`;
    const b = `${win}\\tahomabd.ttf`;
    if (existsSync(r)) return { regular: [r], bold: [existsSync(b) ? b : r] };
  }
  if (script === "cjk_sc") {
    const p = `${win}\\simsun.ttc`;
    if (existsSync(p)) return { regular: [p, "SimSun"], bold: [p, "SimSun"] };
  }
  if (script === "cjk_jp") {
    const r = `${win}\\YuGothR.ttc`;
    const b = `${win}\\YuGothB.ttc`;
    if (existsSync(r)) return { regular: [r, "YuGothic-Regular"], bold: [existsSync(b) ? b : r, existsSync(b) ? "YuGothic-Bold" : "YuGothic-Regular"] };
  }
  if (script === "hangul") {
    const r = `${win}\\malgun.ttf`;
    const b = `${win}\\malgunbd.ttf`;
    if (existsSync(r)) return { regular: [r], bold: [existsSync(b) ? b : r] };
  }
  const arialR = `${win}\\arial.ttf`;
  const arialB = `${win}\\arialbd.ttf`;
  if (existsSync(arialR)) return { regular: [arialR], bold: [existsSync(arialB) ? arialB : arialR] };

  return { regular: ["Helvetica"], bold: ["Helvetica-Bold"] };
}

function formatDate(iso, lang) {
  if (!iso) return "N/A";
  try {
    return new Date(iso).toLocaleString(getLanguageMeta(lang).speechCode || "en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    return String(iso);
  }
}

/**
 * Generate a real A4 PDF buffer containing the complete Clinical Assessment Report
 * in the selected display language, with automatic script font embedding across
 * Indian and International languages plus a preserved original-input appendix when needed.
 */
export async function generateCasePdfBuffer(caseRecord, language = "en") {
  const lang = normalizeLang(language || caseRecord?.language);
  const langMeta = getLanguageMeta(lang);
  const P = getUiPack(lang);
  const result = caseRecord?.result || {};
  const mainPair = findFontPair(langMeta.script);

  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 64, bottom: 58, left: 42, right: 42 },
    bufferPages: true,
    info: {
      Title: `${P.pdfTitle} - ${caseRecord?.title || caseRecord?.id || "MedRAG+"}`,
      Author: "MedRAG+ Clinical Decision Support System",
      Subject: P.pdfSubtitle
    }
  });

  doc.registerFont("MedRegular", ...mainPair.regular);
  doc.registerFont("MedBold", ...mainPair.bold);

  // Register script-specific fonts so original patient appendix always renders any Unicode script cleanly
  const scriptFonts = {};
  for (const sc of ["indic", "arabic", "cjk_sc", "cjk_jp", "hangul", "latin"]) {
    const pair = findFontPair(sc);
    const name = `Font_${sc}`;
    doc.registerFont(name, ...pair.regular);
    scriptFonts[sc] = name;
  }

  function fontForText(text, bold = false) {
    if (!text) return bold ? "MedBold" : "MedRegular";
    const detected = detectLanguage(text);
    const meta = getLanguageMeta(detected);
    if (meta.script === langMeta.script) return bold ? "MedBold" : "MedRegular";
    return scriptFonts[meta.script] || (bold ? "MedBold" : "MedRegular");
  }

  const chunks = [];
  doc.on("data", c => chunks.push(c));

  const pageWidth = doc.page.width;
  const left = doc.page.margins.left;
  const right = doc.page.margins.right;
  const contentWidth = pageWidth - left - right;
  const bottomLimit = () => doc.page.height - doc.page.margins.bottom;
  const textOpts = extra => (langMeta.dir === "rtl" ? { align: "right", ...extra } : extra);

  function ensureSpace(heightNeeded) {
    if (doc.y + heightNeeded > bottomLimit()) {
      doc.addPage();
    }
  }

  function sectionHeading(title) {
    ensureSpace(44);
    doc.moveDown(0.55);
    const y = doc.y;
    doc.save();
    doc.rect(left, y, 4, 16).fill(COLORS.primary);
    doc.restore();
    doc
      .font("MedBold")
      .fontSize(12)
      .fillColor(COLORS.navy)
      .text(title, left + 10, y + 1, { width: contentWidth - 10 });
    doc.moveDown(0.25);
    doc
      .save()
      .moveTo(left, doc.y)
      .lineTo(left + contentWidth, doc.y)
      .strokeColor(COLORS.border)
      .lineWidth(0.75)
      .stroke()
      .restore();
    doc.moveDown(0.45);
  }

  function drawKeyValueTable(rows) {
    const col1W = 155;
    const col2W = contentWidth - col1W;
    for (let i = 0; i < rows.length; i++) {
      const [k, v] = rows[i];
      const valText = String(v || "-");
      const valFont = fontForText(valText, false);
      doc.font("MedBold").fontSize(9.5);
      const h1 = doc.heightOfString(String(k), { width: col1W - 14 });
      doc.font(valFont).fontSize(9.5);
      const h2 = doc.heightOfString(valText, { width: col2W - 14 });
      const rowH = Math.max(h1, h2) + 12;

      ensureSpace(rowH + 4);
      const y = doc.y;
      doc.save();
      doc
        .rect(left, y, contentWidth, rowH)
        .fillAndStroke(i % 2 === 0 ? COLORS.lightBg : COLORS.white, COLORS.border);
      doc
        .moveTo(left + col1W, y)
        .lineTo(left + col1W, y + rowH)
        .strokeColor(COLORS.border)
        .lineWidth(0.6)
        .stroke();
      doc.restore();

      doc.font("MedBold").fontSize(9.5).fillColor(COLORS.slate).text(String(k), left + 7, y + 6, { width: col1W - 14 });
      doc.font(valFont).fontSize(9.5).fillColor(COLORS.navy).text(valText, left + col1W + 7, y + 6, textOpts({ width: col2W - 14 }));
      doc.y = y + rowH;
    }
    doc.moveDown(0.4);
  }

  function drawBox(text, { fill = COLORS.lightBg, border = COLORS.border, textColor = COLORS.navy, title = "", titleColor = COLORS.primary } = {}) {
    const pad = 10;
    const innerW = contentWidth - pad * 2;
    const bodyStr = String(text || "-");
    const bodyFont = fontForText(bodyStr, false);
    const titleFont = fontForText(title, true);

    let totalH = pad * 2;
    if (title) {
      doc.font(titleFont).fontSize(10);
      totalH += doc.heightOfString(title, { width: innerW }) + 4;
    }
    doc.font(bodyFont).fontSize(9.8);
    totalH += doc.heightOfString(bodyStr, { width: innerW });

    ensureSpace(totalH + 6);
    const y = doc.y;
    doc.save();
    doc.roundedRect(left, y, contentWidth, totalH, 6).fillAndStroke(fill, border);
    doc.restore();

    let curY = y + pad;
    if (title) {
      doc.font(titleFont).fontSize(10).fillColor(titleColor).text(title, left + pad, curY, { width: innerW });
      curY = doc.y + 4;
    }
    doc.font(bodyFont).fontSize(9.8).fillColor(textColor).text(bodyStr, left + pad, curY, textOpts({ width: innerW }));
    doc.y = y + totalH + 6;
  }

  // ===== A. REPORT HEADER =====
  const headerH = 82;
  const hy = doc.y - 16;
  doc.save();
  doc.roundedRect(left, hy, contentWidth, headerH, 8).fill(COLORS.navy);
  doc.roundedRect(left + 16, hy + 18, 34, 34, 7).fill(COLORS.primary);
  doc.rect(left + 30, hy + 23, 6, 24).fill(COLORS.white);
  doc.rect(left + 21, hy + 32, 24, 6).fill("#5EEAD4");
  doc.restore();

  doc.font("MedBold").fontSize(17).fillColor(COLORS.white).text("MedRAG+", left + 60, hy + 15);
  doc.font("MedBold").fontSize(12.5).fillColor("#5EEAD4").text(P.pdfTitle, left + 60, hy + 36);
  doc.font("MedRegular").fontSize(8.8).fillColor("#CBD5E1").text(P.pdfSubtitle, left + 60, hy + 54, { width: 290 });

  doc
    .font("MedRegular")
    .fontSize(8.2)
    .fillColor("#E2E8F0")
    .text(`${P.pdfAssessmentId}: ${String(caseRecord?.id || "-").slice(0, 18)}`, left + 355, hy + 18, {
      width: contentWidth - 368,
      align: "right"
    })
    .text(`${P.pdfGenerated}: ${formatDate(new Date().toISOString(), lang)}`, left + 355, hy + 34, {
      width: contentWidth - 368,
      align: "right"
    })
    .text(`${P.pdfLanguage}: ${langMeta.nativeName}`, left + 355, hy + 50, {
      width: contentWidth - 368,
      align: "right"
    });

  doc.y = hy + headerH + 14;

  // ===== B. PATIENT & DOCTOR INFORMATION =====
  sectionHeading(P.pdfSec1);
  const patientDisplayName = caseRecord?.patient_name || (caseRecord?.sample ? P.teachingSampleLabel : "-");
  const doctorDisplay = caseRecord?.doctor_name
    ? `${caseRecord.doctor_name}${caseRecord.doctor_specialty ? ` (${caseRecord.doctor_specialty})` : ""}`
    : P.noDoctorAssigned;
  const statusMap = {
    submitted: P.statusSubmitted,
    in_review: P.statusInReview,
    follow_up_needed: P.statusFollowUp,
    reviewed: P.statusReviewed
  };

  const recSpecText = result?.recommendedSpecialty?.primarySpecialization
    ? `${result.recommendedSpecialty.primarySpecialization}${
        result.recommendedSpecialty.suggestedSpecializations?.length > 1
          ? ` (${result.recommendedSpecialty.suggestedSpecializations.slice(1).map(s => s.name).join(", ")})`
          : ""
      }`
    : caseRecord?.recommended_specialization || "";

  drawKeyValueTable([
    [P.caseTitleLabel, caseRecord?.title || "-"],
    [P.patientNameLabel, patientDisplayName],
    [P.patientIdLabel, caseRecord?.patient_id || (caseRecord?.sample ? P.teachingSampleLabel : "-")],
    [P.assignedDoctor, doctorDisplay],
    ...(recSpecText ? [[P.suggestedSpecialtyHeading || "Suggested Specialty", recSpecText]] : []),
    [P.assessmentDateLabel, formatDate(caseRecord?.created, lang)],
    [P.caseStatusLabel, statusMap[caseRecord?.status] || caseRecord?.status || "-"]
  ]);

  // ===== C. PATIENT SUBMITTED INFORMATION =====
  sectionHeading(P.pdfSec2);
  const sourcesList = caseRecord?.caseSources?.length
    ? caseRecord.caseSources
    : (caseRecord?.sources || []).map(s => ({
        kind: s.kind,
        extraction_method: s.extractionMethod || s.kind,
        display_text: s.display_text || s.text || s.originalText || ""
      }));

  if (sourcesList.length) {
    for (const s of sourcesList) {
      const badge = s.machine_translated ? ` · ${P.machineTranslatedBadge}` : "";
      const title = `${s.kind} · ${s.extraction_method || s.kind}${badge}`;
      const bodyText = s.display_text || s.original_text || s.text || "-";
      drawBox(bodyText, { title, fill: COLORS.lightBg, border: COLORS.border, titleColor: COLORS.teal });
    }
  } else {
    drawBox(P.noneLabel);
  }

  const reportValues = result.reportExplanation?.values || [];
  if (reportValues.length) {
    ensureSpace(46);
    doc.font("MedBold").fontSize(10).fillColor(COLORS.navy).text(P.reportExplanation, left, doc.y);
    doc.moveDown(0.3);
    const widths = [130, 88, 165, contentWidth - 383];
    const headers = [P.reportExplanation, "Value", "Reference", P.caseStatusLabel];
    const drawRow = (cols, isHeader = false, flagged = false) => {
      doc.font(isHeader ? "MedBold" : "MedRegular").fontSize(8.8);
      const maxH = Math.max(...cols.map((c, idx) => doc.heightOfString(String(c), { width: widths[idx] - 10 })));
      const rh = maxH + 10;
      ensureSpace(rh + 3);
      const ry = doc.y;
      let cx = left;
      doc.save();
      doc
        .rect(left, ry, contentWidth, rh)
        .fillAndStroke(isHeader ? COLORS.softBlue : flagged ? COLORS.softWarn : COLORS.white, COLORS.border);
      doc.restore();
      cols.forEach((c, idx) => {
        doc
          .font(isHeader ? "MedBold" : "MedRegular")
          .fontSize(8.8)
          .fillColor(isHeader ? COLORS.primary : flagged && idx === 3 ? COLORS.warnText : COLORS.navy)
          .text(String(c), cx + 5, ry + 5, { width: widths[idx] - 10 });
        cx += widths[idx];
      });
      doc.y = ry + rh;
    };
    drawRow(headers, true, false);
    for (const v of reportValues) {
      drawRow([v.term, v.observed, v.referenceRange, v.reviewNote || "-"], false, Boolean(v.needsReview));
    }
    doc.moveDown(0.4);
  }

  // ===== D. AI-GENERATED EDUCATIONAL SUMMARY =====
  sectionHeading(P.pdfSec3);
  const engineLabel = result.usedFallback === false ? `${P.engineLlm} (${result.modelUsed || ""})` : P.engineFallback;
  drawBox(result.summary || "-", {
    title: `${engineLabel} · ${P.pdfLanguage}: ${langMeta.nativeName}`,
    fill: COLORS.softBlue,
    border: "#BFDBFE",
    titleColor: COLORS.primary
  });
  if (result.modelSummary) {
    drawBox(result.modelSummary, {
      title: `${P.llmSynthesisHeading} (${result.modelUsed || ""})`,
      fill: COLORS.softTeal,
      border: "#99F6E4",
      titleColor: COLORS.teal
    });
  } else if (result.modelNotice) {
    doc.font(fontForText(result.modelNotice)).fontSize(8.8).fillColor(COLORS.muted).text(result.modelNotice, left, doc.y, { width: contentWidth });
    doc.moveDown(0.35);
  }

  // ===== E. KNOWLEDGE GRAPH REASONING =====
  sectionHeading(P.pdfSec4);
  const evList = result.evidence || [];
  if (evList.length) {
    const kgW = [110, 120, 115, contentWidth - 345];
    const kgHeaders = [P.kgLevelL1, P.kgLevelL2, P.kgLevelL3, P.kgLevelL4];
    const drawKgRow = (cols, isHeader = false) => {
      doc.font(isHeader ? "MedBold" : "MedRegular").fontSize(8.8);
      const maxH = Math.max(...cols.map((c, idx) => doc.heightOfString(String(c), { width: kgW[idx] - 10 })));
      const rh = maxH + 10;
      ensureSpace(rh + 3);
      const ry = doc.y;
      let cx = left;
      doc.save();
      doc.rect(left, ry, contentWidth, rh).fillAndStroke(isHeader ? COLORS.softTeal : COLORS.white, COLORS.border);
      doc.restore();
      cols.forEach((c, idx) => {
        doc
          .font(isHeader ? "MedBold" : fontForText(String(c)))
          .fontSize(8.8)
          .fillColor(isHeader ? COLORS.teal : COLORS.navy)
          .text(String(c), cx + 5, ry + 5, { width: kgW[idx] - 10 });
        cx += kgW[idx];
      });
      doc.y = ry + rh;
    };
    drawKgRow(kgHeaders, true);
    for (const e of evList) {
      const matchedTxt = (e.matchedLabels || (e.matched || []).map(k => result.labels?.[k] || k)).join(", ");
      drawKgRow([e.l1Category || e.category || "-", e.l2Subcategory || "-", e.title, matchedTxt || "-"], false);
    }
    doc.moveDown(0.4);

    for (const e of evList) {
      const details = [e.rationale, ...(e.differentiatingNotes || [])].filter(Boolean).join(" ");
      if (details) {
        drawBox(details, { title: e.title, fill: COLORS.lightBg, border: COLORS.border, titleColor: COLORS.navy });
      }
    }
  } else {
    drawBox(P.kgNoPaths);
  }

  // ===== F. SYMPTOM FINDINGS =====
  sectionHeading(P.pdfSec5);
  const posList = result.positiveFindings || (result.observations || []).filter(o => o.status === "reported");
  const negList = result.negativeFindings || (result.observations || []).filter(o => o.status === "denied");
  const uncList = result.uncertainFindings || (result.observations || []).filter(o => o.status === "uncertain");
  const confList = result.conflictDetails || (result.conflicts || []).map(k => ({ key: k, label: result.labels?.[k] || k }));
  const missList = result.missingInfo || [];

  const fmtList = (arr, mapFn) => (arr.length ? arr.map(mapFn).join("; ") : P.noneLabel);
  drawKeyValueTable([
    [P.positiveFindings, fmtList(posList, f => f.label || f.key)],
    [P.negativeFindings, fmtList(negList, f => f.label || f.key)],
    [P.uncertainFindings, fmtList(uncList, f => f.label || f.key)],
    [
      P.conflictingObservations,
      fmtList(confList, cf =>
        cf.positiveSources
          ? `${cf.label} (${cf.positiveSources.join(", ")} vs ${cf.deniedSources.join(", ")})`
          : cf.label || cf.key
      )
    ],
    [P.missingInfo, fmtList(missList, m => `${m.label}: ${m.reason}`)]
  ]);

  // ===== G. POSSIBLE CONDITIONS & MEDICAL REFERENCES =====
  sectionHeading(P.pdfSec6);
  if (evList.length) {
    for (const e of evList) {
      const refs = Array.isArray(e.references) && e.references.length
        ? e.references
        : e.url
        ? [{ organization: e.sourceName || "Medical Reference", title: e.title, url: e.url, description: e.text, lastVerified: "" }]
        : [];
      const refLines = refs.length
        ? refs
            .map(
              (ref, idx) =>
                `${idx + 1}. ${ref.organizationFullName || ref.organization} – ${ref.title}\n   ${ref.url}${
                  ref.description ? `\n   ${ref.description}` : ""
                }${ref.lastVerified ? `\n   ${P.lastVerifiedLabel}: ${formatDate(ref.lastVerified, lang)}` : ""}`
            )
            .join("\n")
        : P.noVerifiedRefNotice;
      const body = `${e.text}\n${P.relevanceScore} ${e.score ?? 0}\n\n${P.medicalReferencesHeading} (${P.educationalInfoLabel}):\n${refLines}`;
      drawBox(body, {
        title: `${e.title} (${e.l1Category || e.category || ""})`,
        fill: COLORS.white,
        border: COLORS.border,
        titleColor: COLORS.primary
      });
    }
  } else {
    drawBox(P.noMatchedConditions);
  }

  // ===== H. FOLLOW-UP QUESTIONS =====
  sectionHeading(P.pdfSec7);
  const fqList = caseRecord?.followUpQuestions || [];
  if (fqList.length) {
    fqList.forEach((q, idx) => {
      const answersText = (q.answers || []).length
        ? q.answers.map(a => `${P.patientAnswerLabel} ${a.display_text || a.answer_text}`).join("\n")
        : q.status;
      const body = `${q.reason ? `${q.reason}\n` : ""}${answersText}`;
      drawBox(body, {
        title: `${idx + 1}. ${q.question_text}`,
        fill: COLORS.lightBg,
        border: COLORS.border,
        titleColor: COLORS.navy
      });
    });
  } else {
    drawBox(P.noFollowUpQuestions);
  }

  // ===== I. DOCTOR REVIEW =====
  sectionHeading(P.pdfSec8);
  const rev = caseRecord?.doctorReview;
  if (rev) {
    drawKeyValueTable([
      [P.assignedDoctor, rev.doctor_name || doctorDisplay],
      [P.caseStatusLabel, `${rev.ai_status || "-"} (${rev.final_report_submitted ? P.statusReviewed : P.statusInReview})`],
      [P.assessmentDateLabel, formatDate(rev.updated_at, lang)],
      [P.doctorReviewSection, rev.clinical_observations || P.noneLabel],
      [P.aiSummaryHeading, rev.edited_summary || P.noneLabel],
      [P.doctorFeedback, rev.recommendations || P.noneLabel],
      [P.followUps, rev.follow_up_notes || P.noneLabel]
    ]);
  } else {
    drawBox(P.noDoctorReviewYet, { fill: COLORS.softWarn, border: "#FDE68A", textColor: COLORS.warnText });
  }

  // ===== APPENDIX: ORIGINAL MULTILINGUAL PATIENT INPUT (IF PRESERVED SEPARATELY) =====
  const originalDiffs = sourcesList.filter(s => s.original_text && s.original_text !== s.display_text);
  if (originalDiffs.length) {
    sectionHeading(P.pdfSecOriginalAppendix);
    for (const s of originalDiffs) {
      const srcMeta = getLanguageMeta(s.language || detectLanguage(s.original_text));
      drawBox(s.original_text, {
        title: `${s.kind} · ${srcMeta.name} (${srcMeta.nativeName})`,
        fill: COLORS.lightBg,
        border: COLORS.border,
        titleColor: COLORS.slate
      });
    }
  }

  // ===== J. MEDICAL DISCLAIMER =====
  sectionHeading(P.pdfDisclaimerTitle);
  drawBox(P.pdfDisclaimer, {
    fill: COLORS.softRed,
    border: "#FECACA",
    textColor: COLORS.redText,
    title: P.pdfDisclaimerTitle,
    titleColor: COLORS.redText
  });

  // Running Headers (pages 2+) and Footers
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    const pageNum = i - range.start + 1;

    if (pageNum > 1) {
      doc.save();
      doc.font("MedBold").fontSize(8.5).fillColor(COLORS.primary).text("MedRAG+", left, 24, { width: 120, lineBreak: false });
      doc
        .font("MedRegular")
        .fontSize(8.5)
        .fillColor(COLORS.muted)
        .text(`${P.pdfTitle} · ${String(caseRecord?.title || "").slice(0, 48)}`, left + 120, 24, {
          width: contentWidth - 120,
          align: "right",
          lineBreak: false
        });
      doc.moveTo(left, 39).lineTo(left + contentWidth, 39).strokeColor(COLORS.border).lineWidth(0.5).stroke();
      doc.restore();
    }

    const footY = doc.page.height - 38;
    doc.save();
    doc.moveTo(left, footY - 8).lineTo(left + contentWidth, footY - 8).strokeColor(COLORS.border).lineWidth(0.5).stroke();
    doc
      .font("MedRegular")
      .fontSize(8.2)
      .fillColor(COLORS.muted)
      .text(`MedRAG+ · ${P.pdfTitle}`, left, footY, { width: contentWidth - 120, lineBreak: false });
    doc
      .font("MedBold")
      .fontSize(8.2)
      .fillColor(COLORS.slate)
      .text(`${pageNum} / ${range.count}`, left + contentWidth - 120, footY, {
        width: 120,
        align: "right",
        lineBreak: false
      });
    doc.restore();
  }

  return await new Promise((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.end();
  });
}
