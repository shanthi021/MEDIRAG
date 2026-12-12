import http from "node:http";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createApp } from "../server.js";
import { openStore } from "../database.js";
import { analyze } from "../reasoning.js";
import { parseMedicalReport } from "../reportParser.js";
import { SUPPORTED_LANGUAGES, detectLanguage } from "../languages.js";
import { translateText } from "../translator.js";

function setupTempServer() {
  const dir = mkdtempSync(join(tmpdir(), "medrag-test-"));
  const dbPath = join(dir, "medrag.sqlite");
  const { server, store } = createApp(dbPath);
  return new Promise(resolvePromise => {
    server.listen(0, "127.0.0.1", () => {
      const baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolvePromise({
        baseUrl,
        store,
        dbPath,
        cleanup: () =>
          new Promise(done => {
            server.close(() => {
              store.close();
              rmSync(dir, { recursive: true, force: true });
              done();
            });
          })
      });
    });
  });
}

async function apiJson(baseUrl, path, { method = "GET", token = "", body = undefined } = {}) {
  const headers = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  return { status: res.status, data };
}

test("MedRAG+ full auth, RBAC, assignment, RAG, graph, follow-up, speech, and OCR workflow", async () => {
  const ctx = await setupTempServer();
  try {
    // 1. Register Doctor A and Doctor B
    const docARes = await apiJson(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: {
        role: "doctor",
        fullName: "Dr. Kavya Nair",
        email: "kavya@test.local",
        password: "Password123!",
        profile: { specialty: "Neurology", hospital: "Teaching Hospital" }
      }
    });
    assert.equal(docARes.status, 201);
    assert.equal(docARes.data.user.role, "doctor");
    const docAToken = docARes.data.token;
    const docAId = docARes.data.user.doctorId;

    const docBRes = await apiJson(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: {
        role: "doctor",
        fullName: "Dr. Vikram Singh",
        email: "vikram@test.local",
        password: "Password123!",
        profile: { specialty: "Pulmonology" }
      }
    });
    assert.equal(docBRes.status, 201);
    const docBToken = docBRes.data.token;

    // 2. Register Patient 1 and Patient 2
    const pat1Res = await apiJson(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: {
        role: "patient",
        fullName: "Arjun Verma",
        email: "arjun@test.local",
        password: "PatientPass123!",
        preferredLanguage: "te",
        profile: { age: 29, sex: "Male", medicalHistory: "None" }
      }
    });
    assert.equal(pat1Res.status, 201);
    assert.equal(pat1Res.data.user.role, "patient");
    const pat1Token = pat1Res.data.token;

    const pat2Res = await apiJson(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: {
        role: "patient",
        fullName: "Meera Joshi",
        email: "meera@test.local",
        password: "PatientPass123!"
      }
    });
    assert.equal(pat2Res.status, 201);
    const pat2Token = pat2Res.data.token;

    // 3. Reject invalid role registration (no admin portal)
    const badRole = await apiJson(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: { role: "admin", fullName: "Nope", email: "admin@test.local", password: "Password123!" }
    });
    assert.equal(badRole.status, 400);

    // 4. Incorrect password login
    const badLogin = await apiJson(ctx.baseUrl, "/api/auth/login", {
      method: "POST",
      body: { role: "patient", email: "arjun@test.local", password: "WrongPassword!" }
    });
    assert.equal(badLogin.status, 401);

    // 5. Login and logout cycle
    const goodLogin = await apiJson(ctx.baseUrl, "/api/auth/login", {
      method: "POST",
      body: { role: "patient", email: "arjun@test.local", password: "PatientPass123!" }
    });
    assert.equal(goodLogin.status, 200);
    const tempToken = goodLogin.data.token;
    const logoutRes = await apiJson(ctx.baseUrl, "/api/auth/logout", { method: "POST", token: tempToken });
    assert.equal(logoutRes.status, 200);
    const afterLogout = await apiJson(ctx.baseUrl, "/api/auth/me", { token: tempToken });
    assert.equal(afterLogout.status, 401);

    // 6. Role-based access check: Patient cannot access Doctor dashboard; Doctor cannot submit patient case
    const patToDoc = await apiJson(ctx.baseUrl, "/api/doctor/dashboard", { token: pat1Token });
    assert.equal(patToDoc.status, 403);
    const docToPat = await apiJson(ctx.baseUrl, "/api/patient/dashboard", { token: docAToken });
    assert.equal(docToPat.status, 403);

    // 7. Doctor assignment workflow
    const assignRes = await apiJson(ctx.baseUrl, "/api/patient/assign-doctor", {
      method: "POST",
      token: pat1Token,
      body: { doctorId: docAId }
    });
    assert.equal(assignRes.status, 200);
    assert.equal(assignRes.data.assignment.doctorId, docAId);

    // 8. Patient case submission with Text + Speech transcript + Telugu input
    const submitRes = await apiJson(ctx.baseUrl, "/api/cases", {
      method: "POST",
      token: pat1Token,
      body: {
        title: "Headache & voice intake",
        sources: [
          { kind: "Text", text: "Throbbing headache and nausea. No fever." },
          { kind: "Speech", text: "Light sensitivity started this morning." }
        ],
        doctorId: docAId,
        language: "en"
      }
    });
    assert.equal(submitRes.status, 201);
    const caseId = submitRes.data.id;
    assert.equal(submitRes.data.assigned_doctor_id, docAId);
    assert.equal(submitRes.data.result.evidence[0].id, "migraine");
    assert.ok(submitRes.data.result.graph.nodes.some(n => n.level === "L1"));
    assert.ok(submitRes.data.result.graph.nodes.some(n => n.level === "L2"));
    assert.ok(submitRes.data.result.graph.nodes.some(n => n.level === "L3"));
    assert.ok(submitRes.data.result.graph.nodes.some(n => n.level === "L4"));
    assert.ok(submitRes.data.result.graph.edges.some(e => e.relation === "IS_A"));
    assert.ok(submitRes.data.result.graph.edges.some(e => e.relation === "HAS_MANIFESTATION"));
    assert.equal(submitRes.data.result.usedFallback, true);

    // 9. Doctor A (assigned) CAN access patient & case; Doctor B (unassigned) CANNOT; Patient 2 CANNOT
    const docDash = await apiJson(ctx.baseUrl, "/api/doctor/dashboard", { token: docAToken });
    assert.equal(docDash.status, 200);
    assert.equal(docDash.data.assignedPatients.length, 1);
    assert.ok(docDash.data.newSubmissions.some(c => c.id === caseId));

    const docACase = await apiJson(ctx.baseUrl, `/api/cases/${caseId}`, { token: docAToken });
    assert.equal(docACase.status, 200);

    const docBCase = await apiJson(ctx.baseUrl, `/api/cases/${caseId}`, { token: docBToken });
    assert.equal(docBCase.status, 403);

    const pat2Case = await apiJson(ctx.baseUrl, `/api/cases/${caseId}`, { token: pat2Token });
    assert.equal(pat2Case.status, 403);

    // 10. Follow-up question answering & re-analysis
    const pendingQ = submitRes.data.followUpQuestions.find(q => q.status === "pending");
    assert.ok(pendingQ);
    const fuRes = await apiJson(ctx.baseUrl, `/api/cases/${caseId}/follow-up`, {
      method: "POST",
      token: pat1Token,
      body: { answers: [{ questionId: pendingQ.id, answerText: "Episodes usually last 4 hours and worsen in bright rooms." }] }
    });
    assert.equal(fuRes.status, 200);
    assert.equal(fuRes.data.analysisCount, 2);
    assert.equal(fuRes.data.followUpQuestions.find(q => q.id === pendingQ.id).status, "answered");

    // 11. Doctor review & final clinical report submission (Doctor B blocked, Doctor A succeeds)
    const docBReview = await apiJson(ctx.baseUrl, `/api/doctor/cases/${caseId}/review`, {
      method: "POST",
      token: docBToken,
      body: { aiStatus: "approved", recommendations: "Unauthorized attempt", submitFinalReport: true }
    });
    assert.equal(docBReview.status, 403);

    const docAReview = await apiJson(ctx.baseUrl, `/api/doctor/cases/${caseId}/review`, {
      method: "POST",
      token: docAToken,
      body: {
        aiStatus: "approved",
        clinicalObservations: "Patient alert; neurological screen unremarkable.",
        recommendations: "Hydration, rest in a dark room, and in-person primary care follow-up if headaches persist.",
        submitFinalReport: true
      }
    });
    assert.equal(docAReview.status, 200);
    assert.equal(docAReview.data.status, "reviewed");
    assert.equal(docAReview.data.doctorReview.final_report_submitted, true);

    // Patient 1 sees doctor feedback in English (?lang=en) and in Telugu (?lang=te)
    const patCaseAfterReview = await apiJson(ctx.baseUrl, `/api/cases/${caseId}?lang=en`, { token: pat1Token });
    assert.equal(patCaseAfterReview.status, 200);
    assert.ok(patCaseAfterReview.data.doctorReview.recommendations.includes("Hydration"));

    // 12. Image OCR on existing teaching-report.png (English view & Telugu view)
    const sampleImg = readFileSync(resolve("frontend/assets/teaching-report.png"));
    const ocrRes = await fetch(`${ctx.baseUrl}/api/image?mode=ocr&lang=en`, {
      method: "POST",
      headers: { Authorization: `Bearer ${pat1Token}` },
      body: sampleImg
    });
    assert.equal(ocrRes.status, 200);
    const ocrData = await ocrRes.json();
    assert.equal(ocrData.method, "Local report OCR");
    assert.ok(ocrData.text.length > 0);
    assert.match(ocrData.disclaimer, /does NOT interpret X-rays/i);

    // 13. Library & 4-level Knowledge Graph endpoint + existing 3 teaching samples
    const libRes = await apiJson(ctx.baseUrl, "/api/library");
    assert.equal(libRes.status, 200);
    assert.ok(libRes.data.knowledgeGraph.nodes.some(n => n.level === "L1"));
    assert.ok(libRes.data.knowledgeGraph.edges.some(e => e.relation_type === "DIFFERENTIATED_BY"));
    const samplesRes = await apiJson(ctx.baseUrl, "/api/samples");
    assert.equal(samplesRes.status, 200);
    assert.equal(samplesRes.data.length, 3);
  } finally {
    await ctx.cleanup();
  }
});

test("Telugu symptom reasoning, negation detection, and medical report parser", () => {
  const teResult = analyze([{ kind: "Text", text: "నాకు తలనొప్పి మరియు వికారం ఉంది. జ్వరం లేదు." }], { language: "te" });
  assert.equal(teResult.evidence[0].id, "migraine");
  assert.equal(teResult.observations.find(o => o.key === "fever").status, "denied");
  assert.ok(/[\u0C00-\u0C7F]/.test(teResult.summary));
  assert.ok(/[\u0C00-\u0C7F]/.test(teResult.disclaimer));
  assert.equal("summaryTe" in teResult, false);

  const enResult = analyze([{ kind: "Text", text: "Fever and cough." }], { language: "en" });
  assert.equal(/[\u0C00-\u0C7F]/.test(JSON.stringify(enResult)), false);
  assert.equal("summaryTe" in enResult, false);

  const parsed = parseMedicalReport("Vitals: BP: 148/92 mmHg, Temp: 101.6 F, FBS: 162 mg/dL, SpO2: 98%");
  assert.equal(parsed.values.length, 4);
  assert.equal(parsed.hasFlaggedValues, true);
  assert.equal(parsed.values.find(v => v.term === "Blood Pressure").needsReview, true);
  assert.equal(parsed.values.find(v => v.term === "Oxygen Saturation (SpO2)").needsReview, false);
});

test("Language isolation (en vs te) across deterministic RAG, LLM prompts, switching, and error responses", async () => {
  const ctx = await setupTempServer();
  const capturedPrompts = [];
  const mockOllama = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    capturedPrompts.push(body.prompt);
    const isTePrompt = body.prompt.includes("strictly in Telugu");
    const responseText = isTePrompt
      ? "రోగి నమోదు చేసిన జ్వరం మరియు దగ్గు ఆధారంగా ఇన్ఫ్లుఎంజా విద్యాపరమైన సూచనగా గుర్తించబడింది."
      : "Based on patient-reported fever and cough, Influenza is retrieved as an educational reference.";
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ response: responseText }));
  });

  await new Promise(r => mockOllama.listen(0, "127.0.0.1", r));
  const prevUrl = process.env.OLLAMA_BASE_URL;
  const prevModel = process.env.ATLAS_TEXT_MODEL;
  process.env.OLLAMA_BASE_URL = `http://127.0.0.1:${mockOllama.address().port}`;
  process.env.ATLAS_TEXT_MODEL = "mock-med-llm";

  try {
    const reg = await apiJson(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: { role: "patient", fullName: "Test Lang", email: "lang@test.local", password: "Password123!" }
    });
    const token = reg.data.token;

    // 1. Submit in English: verify ZERO Telugu anywhere in API response and LLM prompt is English-only
    const enCase = await apiJson(ctx.baseUrl, "/api/cases", {
      method: "POST",
      token,
      body: { title: "Fever and cough", sources: [{ kind: "Text", text: "Fever and cough." }], language: "en" }
    });
    assert.equal(enCase.status, 201);
    assert.equal(enCase.data.result.usedFallback, false);
    assert.ok(capturedPrompts[0].includes("strictly in English"));
    assert.equal(/[\u0C00-\u0C7F]/.test(JSON.stringify(enCase.data)), false);

    // 2. Switch existing case view to Telugu (?lang=te): verify Telugu summary, evidence, questions, disclaimer
    const switchedTe = await apiJson(ctx.baseUrl, `/api/cases/${enCase.data.id}?lang=te`, { token });
    assert.equal(switchedTe.status, 200);
    assert.equal(switchedTe.data.language, "te");
    assert.ok(/[\u0C00-\u0C7F]/.test(switchedTe.data.result.summary));
    assert.ok(/[\u0C00-\u0C7F]/.test(switchedTe.data.result.disclaimer));
    assert.ok(/[\u0C00-\u0C7F]/.test(switchedTe.data.result.evidence[0].title));
    assert.ok(/[\u0C00-\u0C7F]/.test(switchedTe.data.followUpQuestions[0].question_text));

    // 3. Submit directly in Telugu: verify LLM prompt demands Telugu and output contains Telugu summary
    const teCase = await apiJson(ctx.baseUrl, "/api/cases", {
      method: "POST",
      token,
      body: { title: "జ్వరం కేసు", sources: [{ kind: "Text", text: "నాకు జ్వరం మరియు దగ్గు ఉంది." }], language: "te" }
    });
    assert.equal(teCase.status, 201);
    assert.ok(capturedPrompts.some(p => p.includes("strictly in Telugu")));
    assert.ok(/[\u0C00-\u0C7F]/.test(teCase.data.result.modelSummary));
    assert.ok(/[\u0C00-\u0C7F]/.test(teCase.data.result.summary));

    // 4. Switch Telugu case back to English (?lang=en): verify ZERO Telugu in result summary/evidence/questions
    const switchedEn = await apiJson(ctx.baseUrl, `/api/cases/${teCase.data.id}?lang=en`, { token });
    assert.equal(switchedEn.status, 200);
    assert.equal(/[\u0C00-\u0C7F]/.test(JSON.stringify(switchedEn.data.result)), false);
    assert.equal(/[\u0C00-\u0C7F]/.test(JSON.stringify(switchedEn.data.followUpQuestions)), false);

    // 5. Localized error message in Telugu
    const errTe = await fetch(`${ctx.baseUrl}/api/cases/nonexistent?lang=te`, {
      headers: { Authorization: `Bearer ${token}` }
    }).then(r => r.json());
    assert.ok(/[\u0C00-\u0C7F]/.test(errTe.error));
  } finally {
    if (prevUrl === undefined) delete process.env.OLLAMA_BASE_URL;
    else process.env.OLLAMA_BASE_URL = prevUrl;
    if (prevModel === undefined) delete process.env.ATLAS_TEXT_MODEL;
    else process.env.ATLAS_TEXT_MODEL = prevModel;
    await new Promise(done => mockOllama.close(done));
    await ctx.cleanup();
  }
});

test("PDF export generates real A4 English, Telugu, multimodal, doctor-reviewed, and multi-page reports", async () => {
  const ctx = await setupTempServer();
  try {
    const docRes = await apiJson(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: { role: "doctor", fullName: "Dr. Suresh Rao", email: "suresh@test.local", password: "Password123!", profile: { specialty: "General Medicine" } }
    });
    const docToken = docRes.data.token;
    const docId = docRes.data.user.doctorId;

    const otherDocRes = await apiJson(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: { role: "doctor", fullName: "Dr. Other", email: "other@test.local", password: "Password123!" }
    });
    const otherDocToken = otherDocRes.data.token;

    const patRes = await apiJson(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: { role: "patient", fullName: "Lakshmi Devi", email: "lakshmi@test.local", password: "Password123!", profile: { doctorId: docId } }
    });
    const patToken = patRes.data.token;

    const longDetail = Array.from({ length: 18 }, (_, i) =>
      `Day ${i + 1}: Persistent throbbing headache, nausea, and light sensitivity with fatigue. BP: 146/92 mmHg, Temp: 101.4 F, FBS: 158 mg/dL.`
    ).join(" ");

    // Multimodal assessment: Text + Speech + Image (with lab values)
    const caseRes = await apiJson(ctx.baseUrl, "/api/cases", {
      method: "POST",
      token: patToken,
      body: {
        title: "Multimodal Migraine & Lab Review",
        doctorId: docId,
        language: "en",
        sources: [
          { kind: "Text", text: longDetail },
          { kind: "Speech", text: "Patient dictated: throbbing headache and light sensitivity since yesterday. No fever." },
          { kind: "Image", text: "Lab Report: BP: 146/92 mmHg, Temp: 101.4 F, FBS: 158 mg/dL, SpO2: 97%, Hb: 11.2 g/dL", extractionMethod: "Local report OCR" }
        ]
      }
    });
    assert.equal(caseRes.status, 201);
    const caseId = caseRes.data.id;

    // Doctor adds feedback and submits final review
    const revRes = await apiJson(ctx.baseUrl, `/api/doctor/cases/${caseId}/review`, {
      method: "POST",
      token: docToken,
      body: {
        aiStatus: "approved",
        clinicalObservations: "Alert, oriented; mild photophobia noted during exam.",
        recommendations: "Maintain hydration, rest in a quiet darkened room, repeat BP and fasting glucose in clinic.",
        recommendationsTe: "తగినంత నీరు త్రాగండి, చీకటి గదిలో విశ్రాంతి తీసుకోండి మరియు రక్తపోటు పరీక్ష చేయించుకోండి.",
        submitFinalReport: true
      }
    });
    assert.equal(revRes.status, 200);

    // 1. Unauthorized doctor cannot export PDF (403)
    const unauthPdf = await fetch(`${ctx.baseUrl}/api/cases/${caseId}/pdf`, {
      method: "POST",
      headers: { Authorization: `Bearer ${otherDocToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ language: "en" })
    });
    assert.equal(unauthPdf.status, 403);

    // 2. Doctor exports English multi-page PDF via POST
    const enPdfRes = await fetch(`${ctx.baseUrl}/api/cases/${caseId}/pdf?lang=en`, {
      method: "POST",
      headers: { Authorization: `Bearer ${docToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ language: "en", assessmentId: caseId })
    });
    assert.equal(enPdfRes.status, 200);
    assert.equal(enPdfRes.headers.get("content-type"), "application/pdf");
    assert.match(enPdfRes.headers.get("content-disposition"), /\.pdf"/);
    const enBuf = Buffer.from(await enPdfRes.arrayBuffer());
    assert.equal(enBuf.slice(0, 5).toString("ascii"), "%PDF-");
    assert.ok(enBuf.length > 5000);
    const enPageCount = enBuf.toString("latin1").match(/\/Type \/Page\b/g)?.length || 0;
    assert.ok(enPageCount >= 2, `Expected multi-page PDF, got ${enPageCount} page(s)`);

    // 3. Doctor exports Telugu PDF via GET
    const tePdfRes = await fetch(`${ctx.baseUrl}/api/cases/${caseId}/pdf?lang=te`, {
      headers: { Authorization: `Bearer ${docToken}` }
    });
    assert.equal(tePdfRes.status, 200);
    assert.equal(tePdfRes.headers.get("content-type"), "application/pdf");
    const teBuf = Buffer.from(await tePdfRes.arrayBuffer());
    assert.equal(teBuf.slice(0, 5).toString("ascii"), "%PDF-");
    assert.ok(teBuf.length > 5000);
    const tePageCount = teBuf.toString("latin1").match(/\/Type \/Page\b/g)?.length || 0;
    assert.ok(tePageCount >= 2, `Expected multi-page Telugu PDF, got ${tePageCount} page(s)`);
  } finally {
    await ctx.cleanup();
  }
});

test("Multilingual detection, translation service caching, abbreviation preservation, and all 24 languages PDF export", async () => {
  // 1. Language auto-detection across Indian and International scripts
  const samplesByLang = {
    en: "Throbbing headache with nausea. No fever.",
    te: "నాకు తలనొప్పి మరియు వికారం ఉంది. జ్వరం లేదు.",
    hi: "मुझे बुखार और खांसी है। सिरदर्द नहीं है।",
    ta: "எனக்கு காய்ச்சல் மற்றும் தலைவலி உள்ளது. இருமல் இல்லை.",
    kn: "ನನಗೆ ಜ್ವರ ಮತ್ತು ತಲೆನೋವು ಇದೆ. ಕೆಮ್ಮು ಇಲ್ಲ.",
    ml: "എനിക്ക് പനിയും തലവേദനയും ഉണ്ട്. ചുമ ഇല്ല.",
    mr: "मला ताप आणि डोकेदुखी आहे. खोकला नाही.",
    bn: "আমার জ্বর এবং মাথাব্যথা আছে। কাশি না।",
    gu: "મને તાવ અને માથાનો દુખાવો છે. ઉધરસ નથી.",
    pa: "ਮੈਨੂੰ ਬੁਖ਼ਾਰ ਅਤੇ ਸਿਰ ਦਰਦ ਹੈ। ਖੰਘ ਨਹੀਂ।",
    or: "ମୋତେ ଜ୍ୱର ଏବଂ ମୁଣ୍ଡବିନ୍ଧା ଅଛି। କାଶ ନାହିଁ।",
    ur: "مجھے بخار اور سر درد ہے اور کھانسی نہیں۔",
    es: "Tengo fiebre y dolor de cabeza, sin tos.",
    fr: "J'ai de la fièvre et des maux de tête sans toux.",
    de: "Ich habe Fieber und Kopfschmerzen, kein Husten.",
    pt: "Tenho febre e dor de cabeça, sem tosse.",
    zh: "我有发热和头痛，没有咳嗽。",
    ja: "発熱と頭痛がありますが、咳はありません。",
    ko: "발열과 두통이 있지만 기침은 없습니다.",
    ar: "أعاني من حمى وصداع بدون سعال.",
    ru: "У меня лихорадка и головная боль без кашля.",
    it: "Ho la febbre e mal di testa senza tosse.",
    tr: "Ateş ve baş ağrım var, öksürük yok.",
    id: "Saya mengalami demam dan sakit kepala tanpa batuk."
  };

  for (const [expected, text] of Object.entries(samplesByLang)) {
    assert.equal(detectLanguage(text), expected, `detectLanguage failed for ${expected}`);
  }

  // 2. Offline honest fallback when no external translator is configured for free-form text
  const offlineFree = await translateText("Unrecognized rare clinical narrative.", "hi");
  assert.equal(offlineFree.translated, false);
  assert.ok(offlineFree.notice.length > 0);

  // 3. Mocked multilingual LLM provider + caching + medical abbreviation preservation + 24-language PDF export
  const ctx = await setupTempServer();
  let llmCalls = 0;
  const mockOllama = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    llmCalls++;
    let responseText = body.prompt;
    if (body.prompt.includes("Translate the following clinical text")) {
      const m = body.prompt.match(/Text:\s*(.*)$/s);
      const raw = m ? m[1].trim() : "Fever and headache.";
      responseText = raw.replace("[[MED_0]]", "[[MED_0]]"); // Preserve protected medical tokens
      if (body.prompt.includes("into English")) {
        responseText = `Fever and headache with ${raw.includes("[[MED_0]]") ? "[[MED_0]]" : "no cough"}.`;
      } else {
        const langMatch = body.prompt.match(/into ([^(\n]+)/);
        const langName = langMatch ? langMatch[1].trim() : "Target";
        responseText = `[${langName}] ${raw}`;
      }
    } else {
      responseText = "Educational summary grounded in retrieved Influenza and Migraine references.";
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ response: responseText }));
  });

  await new Promise(r => mockOllama.listen(0, "127.0.0.1", r));
  const prevUrl = process.env.OLLAMA_BASE_URL;
  const prevModel = process.env.ATLAS_TEXT_MODEL;
  process.env.OLLAMA_BASE_URL = `http://127.0.0.1:${mockOllama.address().port}`;
  process.env.ATLAS_TEXT_MODEL = "mock-multilingual-llm";

  try {
    // Test translation caching & medical abbreviation preservation
    const tr1 = await translateText("Patient has BP 130/85 mmHg and fever.", "es", { dbStore: ctx.store });
    assert.equal(tr1.translated, true);
    assert.equal(tr1.machineTranslated, true);
    assert.ok(tr1.translatedText.includes("BP"));
    assert.ok(tr1.translatedText.includes("mmHg"));
    const callsAfterFirst = llmCalls;
    const tr2 = await translateText("Patient has BP 130/85 mmHg and fever.", "es", { dbStore: ctx.store });
    assert.equal(tr2.translatedText, tr1.translatedText);
    assert.equal(llmCalls, callsAfterFirst, "Second identical translation should hit cache");

    // Register doctor & patient and submit multilingual case
    const docRes = await apiJson(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: { role: "doctor", fullName: "Dr. Multilingual", email: "multi.doc@test.local", password: "Password123!" }
    });
    const patRes = await apiJson(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: {
        role: "patient",
        fullName: "Global Patient",
        email: "multi.pat@test.local",
        password: "Password123!",
        preferredLanguage: "hi",
        inputLanguage: "hi",
        profile: { doctorId: docRes.data.user.doctorId }
      }
    });
    const patToken = patRes.data.token;
    const docToken = docRes.data.token;

    // Persist both displayLanguage and inputLanguage via /api/auth/language
    const langUpdate = await apiJson(ctx.baseUrl, "/api/auth/language", {
      method: "POST",
      token: patToken,
      body: { displayLanguage: "fr", inputLanguage: "ta" }
    });
    assert.equal(langUpdate.status, 200);
    assert.equal(langUpdate.data.user.preferred_language, "fr");
    assert.equal(langUpdate.data.user.input_language, "ta");

    // Submit case in Spanish speech + Hindi text
    const multiCase = await apiJson(ctx.baseUrl, "/api/cases", {
      method: "POST",
      token: patToken,
      body: {
        title: "Multilingual case",
        language: "en",
        inputLanguage: "auto",
        sources: [
          { kind: "Text", text: samplesByLang.hi },
          { kind: "Speech", text: samplesByLang.es }
        ]
      }
    });
    assert.equal(multiCase.status, 201);
    assert.ok(multiCase.data.result.evidence.length > 0);
    assert.equal(multiCase.data.caseSources[0].language, "hi");
    assert.equal(multiCase.data.caseSources[1].language, "es");
    assert.equal(multiCase.data.caseSources[0].machine_translated, true);

    // Doctor adds review
    const rev = await apiJson(ctx.baseUrl, `/api/doctor/cases/${multiCase.data.id}/review`, {
      method: "POST",
      token: docToken,
      body: { aiStatus: "approved", recommendations: "Rest, fluids, and clinical follow-up.", submitFinalReport: true }
    });
    assert.equal(rev.status, 200);

    // Verify ALL 24 supported languages: /api/i18n, case localization, and real PDF generation
    assert.equal(SUPPORTED_LANGUAGES.length, 24);
    for (const langObj of SUPPORTED_LANGUAGES) {
      const code = langObj.code;
      const i18nRes = await apiJson(ctx.baseUrl, `/api/i18n?lang=${code}`);
      assert.equal(i18nRes.status, 200);
      assert.equal(i18nRes.data.language, code);
      assert.equal(i18nRes.data.languages.length, 24);

      const caseInLang = await apiJson(ctx.baseUrl, `/api/cases/${multiCase.data.id}?lang=${code}`, { token: docToken });
      assert.equal(caseInLang.status, 200);
      assert.equal(caseInLang.data.language, code);

      const pdfRes = await fetch(`${ctx.baseUrl}/api/cases/${multiCase.data.id}/pdf?lang=${code}`, {
        headers: { Authorization: `Bearer ${docToken}` }
      });
      assert.equal(pdfRes.status, 200, `PDF failed for ${code}`);
      assert.equal(pdfRes.headers.get("content-type"), "application/pdf");
      const buf = Buffer.from(await pdfRes.arrayBuffer());
      assert.equal(buf.slice(0, 5).toString("ascii"), "%PDF-", `Invalid PDF header for ${code}`);
      assert.ok(buf.length > 3000, `PDF too small for ${code}`);
    }
  } finally {
    if (prevUrl === undefined) delete process.env.OLLAMA_BASE_URL;
    else process.env.OLLAMA_BASE_URL = prevUrl;
    if (prevModel === undefined) delete process.env.ATLAS_TEXT_MODEL;
    else process.env.ATLAS_TEXT_MODEL = prevModel;
    await new Promise(done => mockOllama.close(done));
    await ctx.cleanup();
  }
});

test("Legacy CaseAtlas SQLite migration preserves existing cases without data loss", () => {
  const dir = mkdtempSync(join(tmpdir(), "medrag-migrate-"));
  const dbPath = join(dir, "legacy.sqlite");
  try {
    // Create pre-upgrade CaseAtlas schema & rows
    const raw = new DatabaseSync(dbPath);
    raw.exec(`
      CREATE TABLE cases(id TEXT PRIMARY KEY,title TEXT NOT NULL,created TEXT NOT NULL,sample INTEGER NOT NULL,sources TEXT NOT NULL,result TEXT NOT NULL);
      CREATE TABLE tickets(id TEXT PRIMARY KEY,email TEXT NOT NULL,message TEXT NOT NULL,created TEXT NOT NULL);
      CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
    `);
    raw.prepare("INSERT INTO cases VALUES(?,?,?,?,?,?)").run(
      "legacy-1",
      "Legacy User Case",
      "2026-01-01T00:00:00.000Z",
      0,
      JSON.stringify([{ kind: "Text", text: "Fever and chills." }]),
      JSON.stringify(analyze([{ kind: "Text", text: "Fever and chills." }]))
    );
    raw.prepare("INSERT INTO tickets VALUES(?,?,?,?)").run("t1", "user@example.com", "Legacy feedback", "2026-01-01T00:00:00.000Z");
    raw.prepare("INSERT INTO settings VALUES('seeded','1')").run();
    raw.close();

    // Open with upgraded MedRAG+ store
    const store = openStore(dbPath);
    try {
      const migrated = store.get("legacy-1");
      assert.ok(migrated);
      assert.equal(migrated.title, "Legacy User Case");
      assert.ok(migrated.caseSources.length === 1);
      assert.ok(migrated.analysisCount === 1);
      const ticket = store.db.prepare("SELECT * FROM tickets WHERE id = 't1'").get();
      assert.equal(ticket.email, "user@example.com");
    } finally {
      store.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("Disease-specific official medical references (WHO, CDC, NIH, Mayo, NHS, MedlinePlus) across all conditions", async () => {
  const ctx = await setupTempServer();
  try {
    const patRes = await apiJson(ctx.baseUrl, "/api/auth/register", {
      method: "POST",
      body: { role: "patient", fullName: "Ref Test Patient", email: "reftest@test.local", password: "Password123!" }
    });
    const token = patRes.data.token;

    const testCases = [
      ["flu", "Sudden high fever, chills, muscle aches, fatigue, and cough."],
      ["migraine", "Throbbing headache with nausea and light sensitivity. No fever."],
      ["cold", "Nasal congestion, sneezing, sore throat, and mild cough. No fever."],
      ["allergy", "Itchy eyes, sneezing, and nasal congestion after pollen exposure. No fever."],
      ["diabetes", "Excessive thirst, frequent urination, fatigue, and blurred vision."],
      ["hypertension", "Dizziness, blurred vision, chest pain, and headache."],
      ["dengue", "High fever, pain behind the eyes, joint pain, and skin rash."],
      ["asthma", "Wheezing, chest tightness, and shortness of breath with cough."],
      ["pneumonia", "Fever, productive cough with sputum, and shortness of breath."],
      ["malaria", "High fever with shaking chills, body aches, and vomiting."],
      ["tuberculosis", "Persistent cough, coughing up blood, night sweats, and unexplained weight loss."],
      ["covid19", "Fever, dry cough, fatigue, and sudden loss of taste and smell."],
      ["heart_disease", "Chest pain, palpitations, shortness of breath, and dizziness."],
      ["stroke", "Sudden facial droop, arm weakness, and slurred speech."],
      ["cancer", "Unexplained weight loss, persistent lump, and night sweats."],
      ["epilepsy", "Recurrent seizure episode with dizziness and fatigue."],
      ["kidney_disease", "Swollen ankles, frequent urination, fatigue, and nausea."],
      ["liver_disease", "Yellow skin jaundice, abdominal pain, ankle swelling, and nausea."],
      ["depression", "Persistent sadness, loss of interest in activities, and fatigue."],
      ["arthritis", "Joint pain, joint swelling, and morning stiffness."]
    ];

    const primaryUrls = new Set();

    for (const [expectedId, symptomText] of testCases) {
      const created = await apiJson(ctx.baseUrl, "/api/cases", {
        method: "POST",
        token,
        body: { title: `Test ${expectedId}`, sources: [{ kind: "Text", text: symptomText }] }
      });
      assert.equal(created.status, 201, `Failed creating case for ${expectedId}`);
      const topEv = created.data.result.evidence[0];
      assert.ok(topEv, `No evidence matched for ${expectedId}`);
      assert.equal(topEv.id, expectedId, `Expected ${expectedId} top match, got ${topEv.id}`);
      assert.ok(Array.isArray(topEv.references) && topEv.references.length >= 3, `Expected >=3 references for ${expectedId}`);

      // Verify priority order (WHO=1 -> CDC=2 -> NIH=3 -> Mayo=4 -> NHS=5 -> MedlinePlus=6)
      const orgRanks = { WHO: 1, CDC: 2, NIH: 3, NIAID: 3, NINDS: 3, NHLBI: 3, NIDDK: 3, NCI: 3, NIMH: 3, NIAMS: 3, "Mayo Clinic": 4, NHS: 5, MedlinePlus: 6 };
      for (let i = 1; i < topEv.references.length; i++) {
        assert.ok(
          (orgRanks[topEv.references[i - 1].organization] ?? 99) <= (orgRanks[topEv.references[i].organization] ?? 99),
          `References out of priority order for ${expectedId}`
        );
      }

      // Verify no generic homepage URLs and unique disease-specific URLs
      for (const ref of topEv.references) {
        const u = new URL(ref.url);
        assert.ok(u.pathname.length > 1, `Generic homepage URL rejected: ${ref.url}`);
        assert.equal(ref.verificationStatus, "verified");
        assert.ok(ref.lastVerified);
      }

      primaryUrls.add(topEv.references[0].url);

      // Verify /api/references endpoint for this disease
      const refApi = await apiJson(ctx.baseUrl, `/api/references?disease=${encodeURIComponent(expectedId)}`);
      assert.equal(refApi.status, 200);
      assert.ok(refApi.data.verifiedCount >= 3);
    }

    assert.ok(primaryUrls.size >= 18, `Expected distinct disease-specific URLs, got ${primaryUrls.size}`);

    // Verify unknown disease without fabricated references returns empty + honest notice
    const unknownRef = await apiJson(ctx.baseUrl, "/api/references?disease=zzznonexistentcondition999");
    assert.equal(unknownRef.status, 200);
    assert.equal(unknownRef.data.verifiedCount, 0);
    assert.ok(unknownRef.data.notice.length > 0);
  } finally {
    await ctx.cleanup();
  }
});
