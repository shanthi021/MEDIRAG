import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { cards, samples, buildKnowledgeGraph } from "./knowledge.js";
import { analyze } from "./reasoning.js";
import { hashPassword, verifyPassword, createSessionToken, hashToken } from "./auth.js";
import { detectLanguage, isSupportedLanguage, normalizeLang } from "./languages.js";
import { VERIFIED_DISEASE_REFERENCES, ORG_PRIORITY, ORG_FULL_NAMES } from "./references.js";
import {
  SPECIALIZATIONS_FLAT,
  normalizeDoctorSpecializations,
  recommendSpecializationsForAnalysis,
  resolveSpecialization
} from "./specializations.js";

function ensureColumn(db, table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map(c => c.name);
  if (!cols.includes(column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function openStore(dbPath) {
  mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('patient','doctor')),
      full_name TEXT NOT NULL,
      preferred_language TEXT NOT NULL DEFAULT 'en',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT UNIQUE NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS patients (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      age INTEGER,
      sex TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      medical_history TEXT DEFAULT '',
      allergies TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS doctors (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      specialty TEXT NOT NULL DEFAULT 'General Medicine',
      license_number TEXT DEFAULT '',
      hospital TEXT DEFAULT '',
      bio TEXT DEFAULT '',
      available INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS doctor_patient_assignments (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      doctor_id TEXT NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
      assigned_by TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      assigned_at TEXT NOT NULL,
      UNIQUE(patient_id, doctor_id)
    );

    CREATE TABLE IF NOT EXISTS cases (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      created TEXT NOT NULL,
      sample INTEGER NOT NULL,
      sources TEXT NOT NULL,
      result TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS case_sources (
      id TEXT PRIMARY KEY,
      case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      original_text TEXT NOT NULL,
      translated_text TEXT DEFAULT '',
      language TEXT NOT NULL DEFAULT 'en',
      extraction_method TEXT DEFAULT '',
      report_metadata TEXT DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS symptoms (
      id TEXT PRIMARY KEY,
      case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
      feature_key TEXT NOT NULL,
      label TEXT NOT NULL,
      status TEXT NOT NULL,
      source_kind TEXT NOT NULL,
      quote TEXT NOT NULL,
      confidence REAL DEFAULT 1.0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_analyses (
      id TEXT PRIMARY KEY,
      case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
      version INTEGER NOT NULL DEFAULT 1,
      engine TEXT NOT NULL,
      model_used TEXT DEFAULT '',
      used_fallback INTEGER NOT NULL DEFAULT 1,
      summary TEXT NOT NULL,
      summary_te TEXT DEFAULT '',
      model_summary TEXT DEFAULT '',
      model_notice TEXT DEFAULT '',
      positive_findings TEXT NOT NULL,
      negative_findings TEXT NOT NULL,
      uncertain_findings TEXT NOT NULL,
      conflicts TEXT NOT NULL,
      missing_info TEXT NOT NULL,
      report_explanation TEXT DEFAULT '{}',
      graph_snapshot TEXT DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS retrieved_evidence (
      id TEXT PRIMARY KEY,
      analysis_id TEXT NOT NULL REFERENCES ai_analyses(id) ON DELETE CASCADE,
      case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
      reference_id TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      url TEXT NOT NULL,
      excerpt TEXT NOT NULL,
      score REAL NOT NULL,
      matched_features TEXT NOT NULL,
      rationale TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS follow_up_questions (
      id TEXT PRIMARY KEY,
      case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
      analysis_id TEXT REFERENCES ai_analyses(id) ON DELETE CASCADE,
      question_text TEXT NOT NULL,
      question_text_te TEXT DEFAULT '',
      reason TEXT DEFAULT '',
      feature_key TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS follow_up_answers (
      id TEXT PRIMARY KEY,
      question_id TEXT NOT NULL REFERENCES follow_up_questions(id) ON DELETE CASCADE,
      case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
      patient_id TEXT REFERENCES patients(id) ON DELETE SET NULL,
      answer_text TEXT NOT NULL,
      translated_text TEXT DEFAULT '',
      language TEXT NOT NULL DEFAULT 'en',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS doctor_reviews (
      id TEXT PRIMARY KEY,
      case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
      doctor_id TEXT NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
      ai_status TEXT NOT NULL DEFAULT 'pending',
      clinical_observations TEXT NOT NULL DEFAULT '',
      edited_summary TEXT NOT NULL DEFAULT '',
      recommendations TEXT NOT NULL DEFAULT '',
      recommendations_te TEXT DEFAULT '',
      follow_up_notes TEXT DEFAULT '',
      final_report_submitted INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS medical_references (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      subcategory TEXT DEFAULT '',
      url TEXT NOT NULL,
      summary TEXT NOT NULL,
      source_name TEXT NOT NULL DEFAULT 'MedlinePlus',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS knowledge_graph_nodes (
      id TEXT PRIMARY KEY,
      level TEXT NOT NULL CHECK(level IN ('L1','L2','L3','L4')),
      node_type TEXT NOT NULL,
      label TEXT NOT NULL,
      label_te TEXT DEFAULT '',
      description TEXT DEFAULT '',
      reference_id TEXT
    );

    CREATE TABLE IF NOT EXISTS knowledge_graph_edges (
      id TEXT PRIMARY KEY,
      source_node_id TEXT NOT NULL REFERENCES knowledge_graph_nodes(id) ON DELETE CASCADE,
      target_node_id TEXT NOT NULL REFERENCES knowledge_graph_nodes(id) ON DELETE CASCADE,
      relation_type TEXT NOT NULL CHECK(relation_type IN ('IS_A','HAS_MANIFESTATION','ASSOCIATED_WITH','DIFFERENTIATED_BY')),
      weight REAL NOT NULL DEFAULT 1.0,
      notes TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      case_id TEXT REFERENCES cases(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tickets (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      message TEXT NOT NULL,
      created TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS specializations (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      category TEXT NOT NULL,
      category_label TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS doctor_specializations (
      id TEXT PRIMARY KEY,
      doctor_id TEXT NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
      specialization_id TEXT REFERENCES specializations(id) ON DELETE SET NULL,
      specialization_name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT '',
      is_primary INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      UNIQUE(doctor_id, specialization_name)
    );

    CREATE TABLE IF NOT EXISTS assessment_drafts (
      id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
      title TEXT NOT NULL DEFAULT '',
      sources_json TEXT NOT NULL DEFAULT '[]',
      doctor_id TEXT DEFAULT '',
      input_language TEXT NOT NULL DEFAULT 'auto',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT,
      actor_role TEXT DEFAULT '',
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      action TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS translation_cache (
      cache_key TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  // Non-destructive column migrations for existing CaseAtlas `cases`, `users`, `doctors`, `doctor_patient_assignments`, and `medical_references` tables
  ensureColumn(db, "users", "input_language", "TEXT NOT NULL DEFAULT 'auto'");
  ensureColumn(db, "users", "avatar_url", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "users", "is_deleted", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "users", "deleted_at", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "doctors", "primary_specialization", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "doctors", "additional_specializations", "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn(db, "doctors", "qualification", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "doctors", "registration_number", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "doctors", "years_experience", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "doctors", "consultation_availability", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "doctor_patient_assignments", "specialization", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "doctor_patient_assignments", "assignment_mode", "TEXT NOT NULL DEFAULT 'manual'");
  ensureColumn(db, "doctor_patient_assignments", "notes", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "cases", "patient_id", "TEXT REFERENCES patients(id)");
  ensureColumn(db, "cases", "assigned_doctor_id", "TEXT REFERENCES doctors(id)");
  ensureColumn(db, "cases", "recommended_specialization", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "cases", "case_specialization", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "cases", "status", "TEXT NOT NULL DEFAULT 'submitted'");
  ensureColumn(db, "cases", "language", "TEXT NOT NULL DEFAULT 'en'");
  ensureColumn(db, "cases", "updated_at", "TEXT");
  ensureColumn(db, "cases", "is_deleted", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "cases", "deletion_requested", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "cases", "deletion_reason", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "cases", "notes", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "follow_up_answers", "updated_at", "TEXT DEFAULT ''");
  ensureColumn(db, "medical_references", "disease_id", "TEXT");
  ensureColumn(db, "medical_references", "organization", "TEXT DEFAULT 'MedlinePlus'");
  ensureColumn(db, "medical_references", "priority_rank", "INTEGER NOT NULL DEFAULT 6");
  ensureColumn(db, "medical_references", "last_verified", "TEXT");
  ensureColumn(db, "medical_references", "http_status", "INTEGER DEFAULT 200");
  ensureColumn(db, "medical_references", "verification_status", "TEXT NOT NULL DEFAULT 'verified'");

  // Indexes for performance & authorization lookups
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);
    CREATE INDEX IF NOT EXISTS idx_cases_patient ON cases(patient_id);
    CREATE INDEX IF NOT EXISTS idx_cases_doctor ON cases(assigned_doctor_id);
    CREATE INDEX IF NOT EXISTS idx_assign_patient ON doctor_patient_assignments(patient_id, status);
    CREATE INDEX IF NOT EXISTS idx_assign_doctor ON doctor_patient_assignments(doctor_id, status);
    CREATE INDEX IF NOT EXISTS idx_fuq_case ON follow_up_questions(case_id);
    CREATE INDEX IF NOT EXISTS idx_fua_case ON follow_up_answers(case_id);
    CREATE INDEX IF NOT EXISTS idx_reviews_case ON doctor_reviews(case_id);
    CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, is_read);
    CREATE INDEX IF NOT EXISTS idx_medref_disease ON medical_references(disease_id, priority_rank);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_medref_unique ON medical_references(disease_id, url);
    CREATE INDEX IF NOT EXISTS idx_spec_cat ON specializations(category, sort_order);
    CREATE INDEX IF NOT EXISTS idx_doc_spec_doc ON doctor_specializations(doctor_id, is_primary);
    CREATE INDEX IF NOT EXISTS idx_doc_spec_name ON doctor_specializations(specialization_name);
    CREATE INDEX IF NOT EXISTS idx_cases_spec ON cases(case_specialization, recommended_specialization);
    CREATE INDEX IF NOT EXISTS idx_drafts_pat ON assessment_drafts(patient_id, updated_at);
    CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type, entity_id, created_at);
  `);

  function recordAudit(actorUserId, actorRole, entityType, entityId, action, details = {}) {
    db.prepare(
      "INSERT INTO audit_logs (id, actor_user_id, actor_role, entity_type, entity_id, action, details, created_at) VALUES (?,?,?,?,?,?,?,?)"
    ).run(
      randomUUID(),
      actorUserId || null,
      actorRole || "",
      entityType,
      entityId,
      action,
      JSON.stringify(details || {}),
      new Date().toISOString()
    );
  }

  function syncSpecializationsCatalog() {
    const stmt = db.prepare(
      "INSERT OR REPLACE INTO specializations (id, name, category, category_label, sort_order) VALUES (?,?,?,?,?)"
    );
    for (const s of SPECIALIZATIONS_FLAT) {
      stmt.run(s.id, s.name, s.categoryId, s.categoryLabel, s.sortOrder);
    }
  }
  syncSpecializationsCatalog();

  function syncDoctorSpecializationsRows(doctorId, normSpec) {
    const now = new Date().toISOString();
    db.prepare("DELETE FROM doctor_specializations WHERE doctor_id = ?").run(doctorId);
    const ins = db.prepare(
      "INSERT OR IGNORE INTO doctor_specializations (id, doctor_id, specialization_id, specialization_name, category, is_primary, created_at) VALUES (?,?,?,?,?,?,?)"
    );
    const primMeta = resolveSpecialization(normSpec.primarySpecialization);
    ins.run(
      randomUUID(),
      doctorId,
      primMeta?.id || null,
      normSpec.primarySpecialization,
      primMeta?.categoryLabel || normSpec.primaryCategory || "PRIMARY CARE",
      1,
      now
    );
    for (const extra of normSpec.additionalSpecializations || []) {
      const meta = resolveSpecialization(extra);
      ins.run(
        randomUUID(),
        doctorId,
        meta?.id || null,
        meta?.name || extra,
        meta?.categoryLabel || "OTHER SPECIALTIES",
        0,
        now
      );
    }
  }

  // Seed / refresh medical_references and 4-level knowledge_graph tables
  function syncKnowledgeGraph() {
    const now = new Date().toISOString();
    const { nodes, edges } = buildKnowledgeGraph();
    db.exec("BEGIN");
    try {
      // Replace old un-categorized v2.0 rows while preserving custom verified rows
      db.exec("DELETE FROM medical_references WHERE disease_id IS NULL OR id IN (SELECT id FROM medical_references WHERE disease_id IS NOT NULL)");
      const refStmt = db.prepare(
        `INSERT OR REPLACE INTO medical_references
         (id, disease_id, title, category, subcategory, url, summary, source_name, organization, priority_rank, last_verified, http_status, verification_status, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
      );
      for (const c of cards) {
        const refs = VERIFIED_DISEASE_REFERENCES[c.id] || [];
        refs.forEach((r, idx) => {
          const refId = `${c.id}__${r.organization.toLowerCase().replace(/[^a-z0-9]+/g, "_")}__${idx}`;
          const rank = ORG_PRIORITY[r.organization] ?? 6;
          refStmt.run(
            refId,
            c.id,
            r.title,
            c.category,
            c.l2Id || "",
            r.url,
            r.description,
            ORG_FULL_NAMES[r.organization] || r.organization,
            r.organization,
            rank,
            r.lastVerified || now,
            200,
            "verified",
            now
          );
        });
      }
      db.exec("DELETE FROM knowledge_graph_edges");
      db.exec("DELETE FROM knowledge_graph_nodes");
      const nodeStmt = db.prepare(
        "INSERT INTO knowledge_graph_nodes (id, level, node_type, label, label_te, description, reference_id) VALUES (?,?,?,?,?,?,?)"
      );
      for (const n of nodes) {
        nodeStmt.run(n.id, n.level, n.node_type, n.label, n.label_te || "", n.description || "", n.reference_id || null);
      }
      const edgeStmt = db.prepare(
        "INSERT INTO knowledge_graph_edges (id, source_node_id, target_node_id, relation_type, weight, notes) VALUES (?,?,?,?,?,?)"
      );
      for (const e of edges) {
        edgeStmt.run(e.id, e.source_node_id, e.target_node_id, e.relation_type, e.weight ?? 1.0, e.notes || "");
      }
      db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('kg_version', '3.0')").run();
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }

  if (db.prepare("SELECT value FROM settings WHERE key='kg_version'").get()?.value !== "3.0") {
    syncKnowledgeGraph();
  }

  // Relational persistence helpers for cases and analyses
  function persistAnalysisArtifacts(caseId, sources, result, version = 1) {
    const now = new Date().toISOString();
    const analysisId = randomUUID();

    db.prepare(
      `INSERT INTO ai_analyses (
        id, case_id, version, engine, model_used, used_fallback, summary, summary_te,
        model_summary, model_notice, positive_findings, negative_findings, uncertain_findings,
        conflicts, missing_info, report_explanation, graph_snapshot, created_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
    ).run(
      analysisId,
      caseId,
      version,
      result.engine || "MedRAG+ RAG",
      result.modelUsed || "",
      result.usedFallback === false ? 0 : 1,
      result.summary || "",
      result.summaryTe || "",
      result.modelSummary || "",
      result.modelNotice || "",
      JSON.stringify(result.positiveFindings || []),
      JSON.stringify(result.negativeFindings || []),
      JSON.stringify(result.uncertainFindings || []),
      JSON.stringify(result.conflictDetails || result.conflicts || []),
      JSON.stringify(result.missingInfo || []),
      JSON.stringify(result.reportExplanation || {}),
      JSON.stringify(result.graph || {}),
      now
    );

    const symStmt = db.prepare(
      "INSERT INTO symptoms (id, case_id, feature_key, label, status, source_kind, quote, confidence, created_at) VALUES (?,?,?,?,?,?,?,?,?)"
    );
    db.prepare("DELETE FROM symptoms WHERE case_id = ?").run(caseId);
    for (const o of result.observations || []) {
      symStmt.run(randomUUID(), caseId, o.key, o.label, o.status, o.source, o.quote, 1.0, now);
    }

    const evStmt = db.prepare(
      "INSERT INTO retrieved_evidence (id, analysis_id, case_id, reference_id, title, category, url, excerpt, score, matched_features, rationale, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)"
    );
    for (const ev of result.evidence || []) {
      evStmt.run(
        randomUUID(),
        analysisId,
        caseId,
        ev.id,
        ev.title,
        ev.category,
        ev.url,
        ev.text,
        ev.score ?? 0,
        JSON.stringify(ev.matched || []),
        ev.rationale || "",
        now
      );
    }

    // Add newly generated follow-up questions if not already asked on this case
    const existingQuestions = new Set(
      db.prepare("SELECT question_text FROM follow_up_questions WHERE case_id = ?").all(caseId).map(r => r.question_text)
    );
    const qItems = result.questionItems?.length
      ? result.questionItems
      : (result.questions || []).map(q => ({ question: q, questionTe: "", reason: "", featureKey: "" }));
    const qStmt = db.prepare(
      "INSERT INTO follow_up_questions (id, case_id, analysis_id, question_text, question_text_te, reason, feature_key, status, created_at) VALUES (?,?,?,?,?,?,?,?,?)"
    );
    for (const q of qItems) {
      if (!existingQuestions.has(q.question)) {
        qStmt.run(randomUUID(), caseId, analysisId, q.question, q.questionTe || "", q.reason || "", q.featureKey || "", "pending", now);
      }
    }

    return analysisId;
  }

  function persistCaseSources(caseId, sources) {
    const now = new Date().toISOString();
    const stmt = db.prepare(
      "INSERT INTO case_sources (id, case_id, kind, original_text, translated_text, language, extraction_method, report_metadata, created_at) VALUES (?,?,?,?,?,?,?,?,?)"
    );
    for (const s of sources) {
      stmt.run(
        randomUUID(),
        caseId,
        s.kind,
        s.originalText || s.text,
        s.translatedText || "",
        s.language || detectLanguage(s.text),
        s.extractionMethod || (s.kind === "Text" ? "Direct text" : s.kind === "Speech" ? "Browser SpeechRecognition" : "Report OCR"),
        JSON.stringify(s.reportMetadata || {}),
        now
      );
    }
  }

  const insertCaseStmt = db.prepare(
    "INSERT INTO cases (id, title, created, sample, sources, result, patient_id, assigned_doctor_id, recommended_specialization, case_specialization, status, language, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)"
  );

  let txDepth = 0;
  function runTx(fn) {
    if (txDepth > 0) {
      txDepth++;
      try {
        return fn();
      } finally {
        txDepth--;
      }
    }
    txDepth++;
    db.exec("BEGIN");
    try {
      const res = fn();
      db.exec("COMMIT");
      return res;
    } catch (err) {
      try { db.exec("ROLLBACK"); } catch {}
      throw err;
    } finally {
      txDepth--;
    }
  }

  function save(title, sources, result, sample = false, meta = {}) {
    const id = randomUUID();
    const now = new Date().toISOString();
    const status = meta.status || (sample ? "reviewed" : "submitted");
    const language = meta.language || "en";
    const recSpec =
      meta.recommendedSpecialization ||
      result?.recommendedSpecialty?.primarySpecialization ||
      recommendSpecializationsForAnalysis(result).primarySpecialization ||
      "General Physician";
    let caseSpec = meta.caseSpecialization || "";
    if (!caseSpec && meta.assignedDoctorId) {
      const doc = db.prepare("SELECT primary_specialization, specialty FROM doctors WHERE id = ?").get(meta.assignedDoctorId);
      caseSpec = doc?.primary_specialization || doc?.specialty || "";
    }
    if (!caseSpec) caseSpec = recSpec;

    return runTx(() => {
      insertCaseStmt.run(
        id,
        title,
        now,
        Number(sample),
        JSON.stringify(sources),
        JSON.stringify(result),
        meta.patientId || null,
        meta.assignedDoctorId || null,
        recSpec,
        caseSpec,
        status,
        language,
        now
      );
      persistCaseSources(id, sources);
      persistAnalysisArtifacts(id, sources, result, 1);
      if (meta.assignedDoctorId && !sample) {
        const doc = db.prepare("SELECT user_id FROM doctors WHERE id = ?").get(meta.assignedDoctorId);
        if (doc) {
          db.prepare("INSERT INTO notifications (id, user_id, case_id, title, message, is_read, created_at) VALUES (?,?,?,?,?,0,?)").run(
            randomUUID(),
            doc.user_id,
            id,
            "New patient submission",
            `A new assessment "${title}" was submitted for your clinical review.`,
            now
          );
        }
      }
      return get(id);
    });
  }

  function get(id) {
    const row = db
      .prepare(
        `SELECT c.*,
          pu.full_name AS patient_name, pu.email AS patient_email, p.age AS patient_age, p.sex AS patient_sex, p.medical_history AS patient_history,
          du.full_name AS doctor_name, COALESCE(NULLIF(d.primary_specialization,''), d.specialty) AS doctor_specialty,
          d.qualification AS doctor_qualification, d.registration_number AS doctor_registration_number, d.years_experience AS doctor_years_experience, d.consultation_availability AS doctor_availability
        FROM cases c
        LEFT JOIN patients p ON c.patient_id = p.id
        LEFT JOIN users pu ON p.user_id = pu.id
        LEFT JOIN doctors d ON c.assigned_doctor_id = d.id
        LEFT JOIN users du ON d.user_id = du.id
        WHERE c.id = ? AND COALESCE(c.is_deleted, 0) = 0`
      )
      .get(id);
    if (!row) return null;

    const caseSources = db.prepare("SELECT * FROM case_sources WHERE case_id = ? ORDER BY created_at ASC").all(id);
    const analyses = db.prepare("SELECT * FROM ai_analyses WHERE case_id = ? ORDER BY version DESC").all(id);
    const questions = db.prepare("SELECT * FROM follow_up_questions WHERE case_id = ? ORDER BY created_at ASC").all(id);
    const answers = db.prepare("SELECT * FROM follow_up_answers WHERE case_id = ? ORDER BY created_at ASC").all(id);
    const review = db
      .prepare(
        `SELECT dr.*, u.full_name AS doctor_name, d.specialty AS doctor_specialty
         FROM doctor_reviews dr
         JOIN doctors d ON dr.doctor_id = d.id
         JOIN users u ON d.user_id = u.id
         WHERE dr.case_id = ?
         ORDER BY dr.updated_at DESC LIMIT 1`
      )
      .get(id);
    const auditTrail = db
      .prepare(
        `SELECT a.*, u.full_name AS actor_name
         FROM audit_logs a
         LEFT JOIN users u ON a.actor_user_id = u.id
         WHERE a.entity_id = ? AND a.entity_type IN ('case','doctor_review','assignment','follow_up')
         ORDER BY a.created_at DESC LIMIT 25`
      )
      .all(id)
      .map(a => ({ ...a, details: JSON.parse(a.details || "{}") }));

    const parsedSources = JSON.parse(row.sources);
    const parsedResult = JSON.parse(row.result);

    return {
      ...row,
      sample: Boolean(row.sample),
      is_deleted: Boolean(row.is_deleted),
      deletion_requested: Boolean(row.deletion_requested),
      sources: parsedSources,
      result: parsedResult,
      caseSources: caseSources.map(s => ({ ...s, reportMetadata: JSON.parse(s.report_metadata || "{}") })),
      analysisCount: analyses.length,
      followUpQuestions: questions.map(q => ({
        ...q,
        answers: answers.filter(a => a.question_id === q.id)
      })),
      doctorReview: review ? { ...review, final_report_submitted: Boolean(review.final_report_submitted) } : null,
      auditTrail
    };
  }

  function list({ patientId = null, doctorId = null, specialty = "", status = "", includeSamples = true, onlySamples = false } = {}) {
    let sql = `
      SELECT c.id, c.title, c.created, c.updated_at, c.sample, c.status, c.language, c.patient_id, c.assigned_doctor_id,
        c.recommended_specialization, c.case_specialization, c.deletion_requested, c.notes, c.sources, c.result,
        pu.full_name AS patient_name, du.full_name AS doctor_name,
        COALESCE(NULLIF(d.primary_specialization,''), d.specialty, '') AS doctor_specialty,
        (SELECT COUNT(*) FROM follow_up_questions fq WHERE fq.case_id = c.id AND fq.status = 'pending') AS pending_questions,
        (SELECT final_report_submitted FROM doctor_reviews dr WHERE dr.case_id = c.id ORDER BY dr.updated_at DESC LIMIT 1) AS review_submitted
      FROM cases c
      LEFT JOIN patients p ON c.patient_id = p.id
      LEFT JOIN users pu ON p.user_id = pu.id
      LEFT JOIN doctors d ON c.assigned_doctor_id = d.id
      LEFT JOIN users du ON d.user_id = du.id
      WHERE COALESCE(c.is_deleted, 0) = 0
    `;
    const params = [];
    if (onlySamples) {
      sql += " AND c.sample = 1";
    } else if (patientId) {
      sql += includeSamples ? " AND (c.patient_id = ? OR c.sample = 1)" : " AND c.patient_id = ?";
      params.push(patientId);
    } else if (doctorId) {
      sql += includeSamples ? " AND (c.assigned_doctor_id = ? OR c.sample = 1)" : " AND c.assigned_doctor_id = ?";
      params.push(doctorId);
    }
    if (status && status !== "all") {
      sql += " AND c.status = ?";
      params.push(status);
    }
    if (specialty && specialty !== "all") {
      sql += " AND (LOWER(c.case_specialization) = LOWER(?) OR LOWER(c.recommended_specialization) = LOWER(?) OR LOWER(d.primary_specialization) = LOWER(?))";
      params.push(specialty, specialty, specialty);
    }
    sql += " ORDER BY c.created DESC, c.rowid DESC";

    return db.prepare(sql).all(...params).map(row => {
      const result = JSON.parse(row.result);
      const sources = JSON.parse(row.sources);
      const recSpec =
        row.recommended_specialization ||
        result?.recommendedSpecialty?.primarySpecialization ||
        "";
      const caseSpec = row.case_specialization || row.doctor_specialty || recSpec || "";
      return {
        id: row.id,
        title: row.title,
        created: row.created,
        updated_at: row.updated_at || row.created,
        sample: Boolean(row.sample),
        status: row.status || (row.sample ? "reviewed" : "submitted"),
        language: row.language || "en",
        patient_id: row.patient_id,
        patient_name: row.patient_name || null,
        assigned_doctor_id: row.assigned_doctor_id,
        doctor_name: row.doctor_name || null,
        doctor_specialty: row.doctor_specialty || "",
        recommended_specialization: recSpec,
        case_specialization: caseSpec,
        deletion_requested: Boolean(row.deletion_requested),
        notes: row.notes || "",
        modes: sources.map(s => s.kind),
        references: (result.evidence || []).length,
        features: (result.observations || []).length,
        pendingQuestions: Number(row.pending_questions || 0),
        reviewSubmitted: Boolean(row.review_submitted)
      };
    });
  }

  // Seed original 3 CaseAtlas synthetic samples once
  if (!db.prepare("SELECT 1 FROM settings WHERE key='seeded'").get()) {
    runTx(() => {
      for (const example of samples) {
        const src = [{ kind: "Text", text: example.note }];
        save(example.title, src, analyze(src), true, { status: "reviewed" });
      }
      db.prepare("INSERT INTO settings (key, value) VALUES ('seeded','1')").run();
    });
  }

  // Migrate any existing CaseAtlas rows (e.g., pre-upgrade caseatlas.sqlite) into new relational tables
  function migrateLegacyCases() {
    const existingCases = db.prepare("SELECT * FROM cases").all();
    for (const row of existingCases) {
      const hasSources = db.prepare("SELECT 1 FROM case_sources WHERE case_id = ?").get(row.id);
      if (!hasSources) {
        const parsedSources = JSON.parse(row.sources || "[]");
        const parsedResult = JSON.parse(row.result || "{}");
        persistCaseSources(row.id, parsedSources);
        const hasAnalysis = db.prepare("SELECT 1 FROM ai_analyses WHERE case_id = ?").get(row.id);
        if (!hasAnalysis) {
          persistAnalysisArtifacts(row.id, parsedSources, parsedResult, 1);
        }
      }
    }
  }
  migrateLegacyCases();

  // Seed synthetic demo accounts once (non-destructive; only when users table is empty)
  function ensureSyntheticDemoUsers() {
    const userCount = db.prepare("SELECT COUNT(*) AS n FROM users").get().n;
    if (userCount > 0) return;

    const now = new Date().toISOString();
    db.exec("BEGIN");
    try {
      // Doctor 1
      const doc1UserId = randomUUID();
      const doc1Id = randomUUID();
      db.prepare("INSERT INTO users (id, email, password_hash, role, full_name, preferred_language, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)").run(
        doc1UserId,
        "dr.ananya@medrag.local",
        hashPassword("DoctorPass123!"),
        "doctor",
        "Dr. Ananya Rao",
        "en",
        now,
        now
      );
      db.prepare("INSERT INTO doctors (id, user_id, specialty, license_number, hospital, bio, available, created_at) VALUES (?,?,?,?,?,?,1,?)").run(
        doc1Id,
        doc1UserId,
        "Internal Medicine & Primary Care",
        "MED-IN-40218",
        "MedRAG Teaching Hospital",
        "Clinical faculty reviewing respiratory, headache, and metabolic teaching cases.",
        now
      );

      // Doctor 2
      const doc2UserId = randomUUID();
      const doc2Id = randomUUID();
      db.prepare("INSERT INTO users (id, email, password_hash, role, full_name, preferred_language, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)").run(
        doc2UserId,
        "dr.rajesh@medrag.local",
        hashPassword("DoctorPass123!"),
        "doctor",
        "Dr. Rajesh Kumar",
        "te",
        now,
        now
      );
      db.prepare("INSERT INTO doctors (id, user_id, specialty, license_number, hospital, bio, available, created_at) VALUES (?,?,?,?,?,?,1,?)").run(
        doc2Id,
        doc2UserId,
        "Pulmonology & Neurology",
        "MED-IN-51904",
        "Tirupati Academic Clinic",
        "Bilingual English/Telugu clinician supporting respiratory and headache evaluations.",
        now
      );

      // Synthetic Demo Patient
      const patUserId = randomUUID();
      const patId = randomUUID();
      db.prepare("INSERT INTO users (id, email, password_hash, role, full_name, preferred_language, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)").run(
        patUserId,
        "patient.demo@medrag.local",
        hashPassword("PatientPass123!"),
        "patient",
        "Kiran Reddy (Demo Patient)",
        "en",
        now,
        now
      );
      db.prepare("INSERT INTO patients (id, user_id, age, sex, phone, medical_history, allergies, created_at) VALUES (?,?,?,?,?,?,?,?)").run(
        patId,
        patUserId,
        34,
        "Male",
        "+91-90000-00001",
        "Seasonal allergic rhinitis; occasional tension headaches",
        "Pollen",
        now
      );

      db.prepare("INSERT INTO doctor_patient_assignments (id, patient_id, doctor_id, assigned_by, status, assigned_at) VALUES (?,?,?,?,?,?)").run(
        randomUUID(),
        patId,
        doc1Id,
        "system_seed",
        "active",
        now
      );

      // Link any pre-existing unowned non-sample CaseAtlas cases (like 'Getting Fever') to the synthetic demo patient & doctor
      db.prepare("UPDATE cases SET patient_id = ?, assigned_doctor_id = ?, updated_at = COALESCE(updated_at, created) WHERE sample = 0 AND patient_id IS NULL").run(
        patId,
        doc1Id
      );

      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }
  ensureSyntheticDemoUsers();

  // Non-destructive backfill for existing doctors (including seeded demo doctors) & legacy cases
  function migrateDoctorsAndCasesSpecializations() {
    const docs = db.prepare("SELECT d.*, u.email FROM doctors d JOIN users u ON d.user_id = u.id").all();
    for (const d of docs) {
      let qual = d.qualification || "";
      let regNo = d.registration_number || d.license_number || "";
      let yrs = Number(d.years_experience || 0);
      let avail = d.consultation_availability || "";
      let rawPrim = d.primary_specialization || d.specialty || "";
      let rawAdd = [];
      try {
        rawAdd = JSON.parse(d.additional_specializations || "[]");
      } catch {}

      if (d.email === "dr.ananya@medrag.local") {
        if (!d.primary_specialization) rawPrim = "Internal Medicine Specialist";
        if (!rawAdd.length) rawAdd = ["General Physician", "Preventive Medicine Specialist"];
        if (!qual) qual = "MD (Internal Medicine), MBBS";
        if (!yrs) yrs = 11;
        if (!avail) avail = "Mon-Fri, 09:00-17:00";
      } else if (d.email === "dr.rajesh@medrag.local") {
        if (!d.primary_specialization) rawPrim = "Pulmonologist";
        if (!rawAdd.length) rawAdd = ["Neurologist", "Sleep Medicine Specialist"];
        if (!qual) qual = "DM (Pulmonary Medicine), MD, MBBS";
        if (!yrs) yrs = 14;
        if (!avail) avail = "Mon-Sat, 10:00-18:00";
      }

      const norm = normalizeDoctorSpecializations({
        primarySpecialization: rawPrim,
        specialty: d.specialty,
        additionalSpecializations: rawAdd
      });

      const hasRows = db.prepare("SELECT COUNT(*) AS n FROM doctor_specializations WHERE doctor_id = ?").get(d.id).n;
      if (!d.primary_specialization || hasRows === 0) {
        db.prepare(
          `UPDATE doctors SET specialty = ?, primary_specialization = ?, additional_specializations = ?,
            qualification = ?, registration_number = ?, years_experience = ?, consultation_availability = ?
           WHERE id = ?`
        ).run(
          norm.primarySpecialization,
          norm.primarySpecialization,
          JSON.stringify(norm.additionalSpecializations),
          qual,
          regNo,
          yrs,
          avail,
          d.id
        );
        syncDoctorSpecializationsRows(d.id, norm);
      }
    }

    const legacyCases = db
      .prepare("SELECT id, result, assigned_doctor_id, recommended_specialization, case_specialization FROM cases WHERE recommended_specialization = '' OR case_specialization = ''")
      .all();
    for (const c of legacyCases) {
      let parsed = {};
      try { parsed = JSON.parse(c.result || "{}"); } catch {}
      const recSpec = c.recommended_specialization || recommendSpecializationsForAnalysis(parsed).primarySpecialization || "General Physician";
      let caseSpec = c.case_specialization || "";
      if (!caseSpec && c.assigned_doctor_id) {
        const doc = db.prepare("SELECT primary_specialization, specialty FROM doctors WHERE id = ?").get(c.assigned_doctor_id);
        caseSpec = doc?.primary_specialization || doc?.specialty || "";
      }
      if (!caseSpec) caseSpec = recSpec;
      db.prepare("UPDATE cases SET recommended_specialization = ?, case_specialization = ? WHERE id = ?").run(recSpec, caseSpec, c.id);
    }
  }
  migrateDoctorsAndCasesSpecializations();

  // Auth & User Management
  function registerUser({ email, password, role, fullName, preferredLanguage = "en", profile = {} }) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw Object.assign(new Error("Enter a valid email address."), { status: 400 });
    }
    if (!["patient", "doctor"].includes(role)) {
      throw Object.assign(new Error("Role must be patient or doctor."), { status: 400 });
    }
    if (typeof password !== "string" || password.length < 8) {
      throw Object.assign(new Error("Password must be at least 8 characters."), { status: 400 });
    }
    if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(cleanEmail)) {
      throw Object.assign(new Error("An account with this email already exists."), { status: 409 });
    }

    const now = new Date().toISOString();
    const userId = randomUUID();
    const roleRecordId = randomUUID();
    const passwordHash = hashPassword(password);
    const lang = normalizeLang(preferredLanguage);
    const inLang = profile.inputLanguage === "auto" || !profile.inputLanguage ? "auto" : normalizeLang(profile.inputLanguage);

    db.exec("BEGIN");
    try {
      db.prepare("INSERT INTO users (id, email, password_hash, role, full_name, preferred_language, input_language, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)").run(
        userId,
        cleanEmail,
        passwordHash,
        role,
        String(fullName || "").trim(),
        lang,
        inLang,
        now,
        now
      );

      if (role === "patient") {
        const age = profile.age ? Number(profile.age) : null;
        db.prepare("INSERT INTO patients (id, user_id, age, sex, phone, medical_history, allergies, created_at) VALUES (?,?,?,?,?,?,?,?)").run(
          roleRecordId,
          userId,
          Number.isFinite(age) ? age : null,
          String(profile.sex || "").trim(),
          String(profile.phone || "").trim(),
          String(profile.medicalHistory || "").trim(),
          String(profile.allergies || "").trim(),
          now
        );
        if (profile.doctorId) {
          const doc = db.prepare("SELECT id FROM doctors WHERE id = ?").get(profile.doctorId);
          if (doc) {
            db.prepare("INSERT INTO doctor_patient_assignments (id, patient_id, doctor_id, assigned_by, status, assigned_at) VALUES (?,?,?,?,?,?)").run(
              randomUUID(),
              roleRecordId,
              doc.id,
              userId,
              "active",
              now
            );
          }
        }
      } else {
        const normSpec = normalizeDoctorSpecializations({
          primarySpecialization: profile.primarySpecialization,
          specialty: profile.specialty,
          additionalSpecializations: profile.additionalSpecializations
        });
        const regNumber = String(profile.registrationNumber || profile.licenseNumber || "").trim();
        const qual = String(profile.qualification || "").trim();
        const hosp = String(profile.hospital || "").trim();
        const avail = String(profile.consultationAvailability || "").trim();
        const yearsExp = Math.max(0, Math.min(80, Number.isFinite(Number(profile.yearsExperience)) ? Math.trunc(Number(profile.yearsExperience)) : 0));

        db.prepare(
          `INSERT INTO doctors (
            id, user_id, specialty, primary_specialization, additional_specializations,
            qualification, registration_number, license_number, years_experience,
            hospital, consultation_availability, bio, available, created_at
          ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1,?)`
        ).run(
          roleRecordId,
          userId,
          normSpec.primarySpecialization,
          normSpec.primarySpecialization,
          JSON.stringify(normSpec.additionalSpecializations),
          qual,
          regNumber,
          regNumber,
          yearsExp,
          hosp,
          avail,
          String(profile.bio || "").trim(),
          now
        );
        syncDoctorSpecializationsRows(roleRecordId, normSpec);
      }

      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    return getUserById(userId);
  }

  function getUserById(userId) {
    const user = db
      .prepare(
        "SELECT id, email, role, full_name, preferred_language, input_language, avatar_url, COALESCE(is_deleted, 0) AS is_deleted, created_at FROM users WHERE id = ?"
      )
      .get(userId);
    if (!user || user.is_deleted) return null;
    if (user.role === "patient") {
      const patient = db.prepare("SELECT * FROM patients WHERE user_id = ?").get(userId);
      const assignment = patient
        ? db
            .prepare(
              `SELECT dpa.*, d.specialty, d.hospital, u.full_name AS doctor_name, u.email AS doctor_email
               FROM doctor_patient_assignments dpa
               JOIN doctors d ON dpa.doctor_id = d.id
               JOIN users u ON d.user_id = u.id
               WHERE dpa.patient_id = ? AND dpa.status = 'active' AND COALESCE(u.is_deleted, 0) = 0
               ORDER BY dpa.assigned_at DESC LIMIT 1`
            )
            .get(patient.id)
        : null;
      return { ...user, patientId: patient?.id || null, profile: patient || null, assignedDoctor: assignment || null };
    }
    const doctor = db.prepare("SELECT * FROM doctors WHERE user_id = ?").get(userId);
    const enrichedDoctor = doctor ? hydrateDoctorProfile(doctor) : null;
    return { ...user, doctorId: doctor?.id || null, profile: enrichedDoctor };
  }

  function hydrateDoctorProfile(d) {
    let additional = [];
    try {
      additional = JSON.parse(d.additional_specializations || "[]");
    } catch {}
    const primary = d.primary_specialization || d.specialty || "General Physician";
    const meta = resolveSpecialization(primary);
    const allSpecs = [primary, ...additional.filter(s => s && s.toLowerCase() !== primary.toLowerCase())];
    return {
      ...d,
      specialty: primary,
      primarySpecialization: primary,
      primaryCategory: meta?.categoryLabel || "PRIMARY CARE",
      additionalSpecializations: additional,
      allSpecializations: allSpecs,
      qualification: d.qualification || "",
      registrationNumber: d.registration_number || d.license_number || "",
      yearsExperience: Number(d.years_experience || 0),
      consultationAvailability: d.consultation_availability || "",
      available: Boolean(d.available)
    };
  }

  function createSession(userId) {
    const { token, tokenHash, expiresAt } = createSessionToken();
    db.prepare("INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?,?,?,?,?)").run(
      randomUUID(),
      userId,
      tokenHash,
      expiresAt,
      new Date().toISOString()
    );
    return { token, expiresAt };
  }

  function authenticateToken(token) {
    if (!token) return null;
    const tokenHash = hashToken(token);
    const session = db.prepare("SELECT * FROM sessions WHERE token_hash = ?").get(tokenHash);
    if (!session) return null;
    if (new Date(session.expires_at).getTime() < Date.now()) {
      db.prepare("DELETE FROM sessions WHERE id = ?").run(session.id);
      return null;
    }
    return getUserById(session.user_id);
  }

  function revokeToken(token) {
    if (!token) return;
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
  }

  function verifyLogin(email, password, expectedRole = null) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const row = db.prepare("SELECT * FROM users WHERE email = ? AND COALESCE(is_deleted, 0) = 0").get(cleanEmail);
    if (!row) return null;
    if (expectedRole && row.role !== expectedRole) return null;
    if (!verifyPassword(password, row.password_hash)) return null;
    return getUserById(row.id);
  }

  function listSpecializations({ query = "", category = "" } = {}) {
    let sql = "SELECT id, name, category, category_label, sort_order FROM specializations WHERE 1=1";
    const params = [];
    if (category && category !== "all") {
      sql += " AND (LOWER(category) = LOWER(?) OR LOWER(category_label) = LOWER(?))";
      params.push(category, category);
    }
    if (query) {
      sql += " AND (LOWER(name) LIKE LOWER(?) OR LOWER(category_label) LIKE LOWER(?))";
      params.push(`%${query}%`, `%${query}%`);
    }
    sql += " ORDER BY sort_order ASC";
    return db.prepare(sql).all(...params);
  }

  function listDoctors({ specialty = "", category = "", query = "", availableOnly = false } = {}) {
    let rows = db
      .prepare(
        `SELECT d.*, u.full_name, u.preferred_language, u.avatar_url
         FROM doctors d
         JOIN users u ON d.user_id = u.id
         WHERE COALESCE(u.is_deleted, 0) = 0
         ORDER BY d.years_experience DESC, u.full_name ASC`
      )
      .all()
      .map(d => hydrateDoctorProfile({ ...d, full_name: d.full_name, preferred_language: d.preferred_language, avatar_url: d.avatar_url || "" }));

    if (availableOnly) {
      rows = rows.filter(d => d.available);
    }
    if (specialty && specialty !== "all") {
      const resolved = resolveSpecialization(specialty)?.name || specialty;
      const needle = resolved.toLowerCase();
      rows = rows.filter(d => d.allSpecializations.some(s => s.toLowerCase() === needle || s.toLowerCase().includes(needle)));
    }
    if (category && category !== "all") {
      const needle = category.toLowerCase();
      rows = rows.filter(d =>
        d.allSpecializations.some(s => {
          const m = resolveSpecialization(s);
          return m && (m.categoryId.toLowerCase() === needle || m.categoryLabel.toLowerCase() === needle);
        })
      );
    }
    if (query) {
      const q = String(query).toLowerCase().trim();
      rows = rows.filter(d =>
        [d.full_name, d.primarySpecialization, ...d.additionalSpecializations, d.qualification, d.hospital, d.consultationAvailability, d.bio]
          .join(" ")
          .toLowerCase()
          .includes(q)
      );
    }
    return rows;
  }

  function assignDoctorToPatient(patientId, doctorId, assignedBy, opts = {}) {
    const patient = db.prepare("SELECT p.*, u.full_name FROM patients p JOIN users u ON p.user_id = u.id WHERE p.id = ?").get(patientId);
    const doctor = db.prepare("SELECT d.*, u.full_name, u.id AS doc_user_id FROM doctors d JOIN users u ON d.user_id = u.id WHERE d.id = ?").get(doctorId);
    if (!patient || !doctor) {
      throw Object.assign(new Error("Patient or doctor record not found."), { status: 404 });
    }
    const docSpec = doctor.primary_specialization || doctor.specialty || "General Physician";
    const mode = opts.assignmentMode === "suggested" ? "suggested" : "manual";
    const now = new Date().toISOString();
    db.exec("BEGIN");
    try {
      if (opts.caseId) {
        const targetCase = db.prepare("SELECT id, patient_id, title FROM cases WHERE id = ?").get(opts.caseId);
        if (!targetCase) throw Object.assign(new Error("Case not found."), { status: 404 });
        if (targetCase.patient_id !== patientId) throw Object.assign(new Error("Access denied."), { status: 403 });
        db.prepare("UPDATE cases SET assigned_doctor_id = ?, case_specialization = ?, updated_at = ? WHERE id = ?").run(
          doctorId,
          docSpec,
          now,
          opts.caseId
        );
      }
      db.prepare("UPDATE doctor_patient_assignments SET status = 'inactive' WHERE patient_id = ? AND status = 'active'").run(patientId);
      const existing = db.prepare("SELECT id FROM doctor_patient_assignments WHERE patient_id = ? AND doctor_id = ?").get(patientId, doctorId);
      if (existing) {
        db.prepare("UPDATE doctor_patient_assignments SET status = 'active', specialization = ?, assignment_mode = ?, assigned_by = ?, assigned_at = ? WHERE id = ?").run(
          docSpec,
          mode,
          assignedBy,
          now,
          existing.id
        );
      } else {
        db.prepare("INSERT INTO doctor_patient_assignments (id, patient_id, doctor_id, specialization, assignment_mode, assigned_by, status, assigned_at) VALUES (?,?,?,?,?,?,?,?)").run(
          randomUUID(),
          patientId,
          doctorId,
          docSpec,
          mode,
          assignedBy,
          "active",
          now
        );
      }
      // Assign any unassigned cases from this patient to the chosen doctor
      db.prepare("UPDATE cases SET assigned_doctor_id = ?, case_specialization = ?, updated_at = ? WHERE patient_id = ? AND assigned_doctor_id IS NULL").run(
        doctorId,
        docSpec,
        now,
        patientId
      );
      db.prepare("INSERT INTO notifications (id, user_id, case_id, title, message, is_read, created_at) VALUES (?,?,?,?,?,0,?)").run(
        randomUUID(),
        doctor.doc_user_id,
        opts.caseId || null,
        "New patient assigned",
        `${patient.full_name} selected you (${docSpec}) as their reviewing doctor.`,
        now
      );
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
    return { patientId, doctorId, doctorName: doctor.full_name, specialty: docSpec, assignmentMode: mode, caseId: opts.caseId || null };
  }

  function isDoctorAssignedToPatient(doctorId, patientId) {
    if (!doctorId || !patientId) return false;
    const direct = db
      .prepare("SELECT 1 FROM doctor_patient_assignments WHERE doctor_id = ? AND patient_id = ? AND status = 'active'")
      .get(doctorId, patientId);
    return Boolean(direct);
  }

  function getAssignedPatientsForDoctor(doctorId) {
    return db
      .prepare(
        `SELECT p.id AS patient_id, p.age, p.sex, p.medical_history, p.allergies,
          u.full_name, u.email, u.preferred_language, dpa.assigned_at,
          (SELECT COUNT(*) FROM cases c WHERE c.patient_id = p.id AND c.assigned_doctor_id = ?) AS case_count,
          (SELECT COUNT(*) FROM cases c WHERE c.patient_id = p.id AND c.assigned_doctor_id = ? AND c.status != 'reviewed') AS pending_count
         FROM doctor_patient_assignments dpa
         JOIN patients p ON dpa.patient_id = p.id
         JOIN users u ON p.user_id = u.id
         WHERE dpa.doctor_id = ? AND dpa.status = 'active'
         ORDER BY dpa.assigned_at DESC`
      )
      .all(doctorId, doctorId, doctorId);
  }

  function submitFollowUpAnswers(caseId, patientId, answersInput, reanalyzeFn) {
    const existing = get(caseId);
    if (!existing) throw Object.assign(new Error("Case not found."), { status: 404 });
    if (existing.patient_id !== patientId) throw Object.assign(new Error("Access denied."), { status: 403 });

    const now = new Date().toISOString();
    const addedLines = [];
    db.exec("BEGIN");
    try {
      const insertAns = db.prepare(
        "INSERT INTO follow_up_answers (id, question_id, case_id, patient_id, answer_text, translated_text, language, created_at) VALUES (?,?,?,?,?,?,?,?)"
      );
      const markAnswered = db.prepare("UPDATE follow_up_questions SET status = 'answered' WHERE id = ? AND case_id = ?");

      for (const item of answersInput) {
        const q = db.prepare("SELECT * FROM follow_up_questions WHERE id = ? AND case_id = ?").get(item.questionId, caseId);
        if (!q) continue;
        const cleanAnswer = String(item.answerText || "").trim();
        if (!cleanAnswer) continue;
        const lang = item.language || detectLanguage(cleanAnswer);
        insertAns.run(randomUUID(), q.id, caseId, patientId, cleanAnswer, item.translatedText || "", lang, now);
        markAnswered.run(q.id, caseId);
        addedLines.push(`${q.question_text} Patient answered: ${cleanAnswer}`);
      }

      if (!addedLines.length) {
        throw Object.assign(new Error("Provide at least one follow-up answer."), { status: 400 });
      }

      // Append follow-up source (never overwriting original patient sources!)
      const followUpText = addedLines.join("\n");
      const updatedSources = [...existing.sources, { kind: "Follow-up", text: followUpText }];
      persistCaseSources(caseId, [{ kind: "Follow-up", text: followUpText, extractionMethod: "Follow-up Q&A" }]);

      const nextResult = reanalyzeFn(updatedSources, existing);
      const nextVersion = (existing.analysisCount || 1) + 1;

      const nextRecSpec = nextResult?.recommendedSpecialty?.primarySpecialization || existing.recommended_specialization || "General Physician";
      db.prepare("UPDATE cases SET sources = ?, result = ?, recommended_specialization = ?, status = 'submitted', updated_at = ? WHERE id = ?").run(
        JSON.stringify(updatedSources),
        JSON.stringify(nextResult),
        nextRecSpec,
        now,
        caseId
      );

      persistAnalysisArtifacts(caseId, updatedSources, nextResult, nextVersion);

      if (existing.assigned_doctor_id) {
        const doc = db.prepare("SELECT user_id FROM doctors WHERE id = ?").get(existing.assigned_doctor_id);
        if (doc) {
          db.prepare("INSERT INTO notifications (id, user_id, case_id, title, message, is_read, created_at) VALUES (?,?,?,?,?,0,?)").run(
            randomUUID(),
            doc.user_id,
            caseId,
            "Follow-up answers submitted",
            `Patient submitted follow-up answers for "${existing.title}".`,
            now
          );
        }
      }
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    return get(caseId);
  }

  function saveDoctorReview(caseId, doctorId, payload, reanalyzeWithDoctorObsFn) {
    const existing = get(caseId);
    if (!existing) throw Object.assign(new Error("Case not found."), { status: 404 });
    const authorized = existing.assigned_doctor_id
      ? existing.assigned_doctor_id === doctorId
      : isDoctorAssignedToPatient(doctorId, existing.patient_id);
    if (!authorized) {
      throw Object.assign(new Error("You are not assigned to this patient's case."), { status: 403 });
    }

    const aiStatus = ["pending", "approved", "edited", "rejected"].includes(payload.aiStatus) ? payload.aiStatus : "pending";
    const finalSubmitted = Boolean(payload.submitFinalReport);
    const now = new Date().toISOString();

    db.exec("BEGIN");
    try {
      const existingReview = db.prepare("SELECT id FROM doctor_reviews WHERE case_id = ? AND doctor_id = ?").get(caseId, doctorId);
      if (existingReview) {
        const wasFinal = Boolean(
          db.prepare("SELECT final_report_submitted FROM doctor_reviews WHERE id = ?").get(existingReview.id)?.final_report_submitted
        );
        db.prepare(
          `UPDATE doctor_reviews SET ai_status = ?, clinical_observations = ?, edited_summary = ?, recommendations = ?, recommendations_te = ?, follow_up_notes = ?, final_report_submitted = ?, updated_at = ? WHERE id = ?`
        ).run(
          aiStatus,
          String(payload.clinicalObservations || "").trim(),
          String(payload.editedSummary || "").trim(),
          String(payload.recommendations || "").trim(),
          String(payload.recommendationsTe || "").trim(),
          String(payload.followUpNotes || "").trim(),
          Number(finalSubmitted),
          now,
          existingReview.id
        );
        const docRow = db.prepare("SELECT user_id FROM doctors WHERE id = ?").get(doctorId);
        recordAudit(
          docRow?.user_id || null,
          "doctor",
          "doctor_review",
          caseId,
          finalSubmitted ? (wasFinal ? "review.correction" : "review.finalize") : "review.draft_update",
          { aiStatus, finalSubmitted }
        );
      } else {
        db.prepare(
          `INSERT INTO doctor_reviews (id, case_id, doctor_id, ai_status, clinical_observations, edited_summary, recommendations, recommendations_te, follow_up_notes, final_report_submitted, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`
        ).run(
          randomUUID(),
          caseId,
          doctorId,
          aiStatus,
          String(payload.clinicalObservations || "").trim(),
          String(payload.editedSummary || "").trim(),
          String(payload.recommendations || "").trim(),
          String(payload.recommendationsTe || "").trim(),
          String(payload.followUpNotes || "").trim(),
          Number(finalSubmitted),
          now,
          now
        );
        const docRow = db.prepare("SELECT user_id FROM doctors WHERE id = ?").get(doctorId);
        recordAudit(
          docRow?.user_id || null,
          "doctor",
          "doctor_review",
          caseId,
          finalSubmitted ? "review.finalize" : "review.draft_create",
          { aiStatus, finalSubmitted }
        );
      }

      const newStatus = finalSubmitted ? "reviewed" : payload.requestFollowUp ? "follow_up_needed" : "in_review";
      let updatedResult = existing.result;
      if (typeof reanalyzeWithDoctorObsFn === "function" && payload.clinicalObservations?.trim()) {
        updatedResult = reanalyzeWithDoctorObsFn(existing, payload.clinicalObservations.trim());
      }
      db.prepare("UPDATE cases SET status = ?, result = ?, updated_at = ? WHERE id = ?").run(
        newStatus,
        JSON.stringify(updatedResult),
        now,
        caseId
      );

      if (existing.patient_id) {
        const pat = db.prepare("SELECT user_id FROM patients WHERE id = ?").get(existing.patient_id);
        if (pat) {
          db.prepare("INSERT INTO notifications (id, user_id, case_id, title, message, is_read, created_at) VALUES (?,?,?,?,?,0,?)").run(
            randomUUID(),
            pat.user_id,
            caseId,
            finalSubmitted ? "Doctor review completed" : "Doctor updated case status",
            finalSubmitted
              ? `Your doctor finalized clinical feedback for "${existing.title}".`
              : `Your doctor updated the review status for "${existing.title}".`,
            now
          );
        }
      }
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    return get(caseId);
  }

  function getNotifications(userId) {
    return db.prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30").all(userId).map(n => ({
      ...n,
      is_read: Boolean(n.is_read)
    }));
  }

  function markNotificationsRead(userId, notificationId = null) {
    if (notificationId) {
      db.prepare("UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?").run(notificationId, userId);
    } else {
      db.prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ?").run(userId);
    }
  }

  function deleteNotification(notificationId, userId) {
    const row = db.prepare("SELECT id FROM notifications WHERE id = ? AND user_id = ?").get(notificationId, userId);
    if (!row) throw Object.assign(new Error("Notification not found."), { status: 404 });
    db.prepare("DELETE FROM notifications WHERE id = ? AND user_id = ?").run(notificationId, userId);
    return { deleted: true, id: notificationId };
  }

  function clearNotifications(userId) {
    const info = db.prepare("DELETE FROM notifications WHERE user_id = ?").run(userId);
    return { cleared: Number(info.changes || 0) };
  }

  // ===== Profile CRUD (Patient & Doctor) =====
  function updateProfile(userId, payload = {}) {
    const user = db.prepare("SELECT * FROM users WHERE id = ? AND COALESCE(is_deleted, 0) = 0").get(userId);
    if (!user) throw Object.assign(new Error("User not found."), { status: 404 });
    const now = new Date().toISOString();
    const cleanName = payload.fullName !== undefined ? String(payload.fullName || "").trim() : user.full_name;
    if (!cleanName || cleanName.length < 2 || cleanName.length > 100) {
      throw Object.assign(new Error("Full name must be 2–100 characters."), { status: 400 });
    }
    let cleanAvatar = user.avatar_url || "";
    if (payload.avatarUrl !== undefined) {
      const av = String(payload.avatarUrl || "").trim();
      if (av && !/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(av) && !av.startsWith("/assets/")) {
        throw Object.assign(new Error("Profile photo must be a valid PNG, JPEG, or WebP image."), { status: 400 });
      }
      if (av.length > 750000) {
        throw Object.assign(new Error("Profile photo is too large (max ~500 KB)."), { status: 400 });
      }
      cleanAvatar = av;
    }

    db.exec("BEGIN");
    try {
      db.prepare("UPDATE users SET full_name = ?, avatar_url = ?, updated_at = ? WHERE id = ?").run(
        cleanName,
        cleanAvatar,
        now,
        userId
      );

      if (user.role === "patient") {
        const curPat = db.prepare("SELECT * FROM patients WHERE user_id = ?").get(userId);
        const ageVal = payload.age !== undefined ? (payload.age === "" || payload.age === null ? null : Number(payload.age)) : curPat?.age;
        if (ageVal !== null && (!Number.isFinite(ageVal) || ageVal < 1 || ageVal > 120)) {
          throw Object.assign(new Error("Age must be between 1 and 120."), { status: 400 });
        }
        const sex = payload.sex !== undefined ? String(payload.sex || "").trim().slice(0, 30) : curPat?.sex || "";
        const phone = payload.phone !== undefined ? String(payload.phone || "").trim().slice(0, 40) : curPat?.phone || "";
        const medHist =
          payload.medicalHistory !== undefined ? String(payload.medicalHistory || "").trim().slice(0, 2000) : curPat?.medical_history || "";
        const allergies =
          payload.allergies !== undefined ? String(payload.allergies || "").trim().slice(0, 1000) : curPat?.allergies || "";
        db.prepare("UPDATE patients SET age = ?, sex = ?, phone = ?, medical_history = ?, allergies = ? WHERE user_id = ?").run(
          ageVal,
          sex,
          phone,
          medHist,
          allergies,
          userId
        );
        recordAudit(userId, "patient", "profile", curPat?.id || userId, "profile.update", { fullName: cleanName });
      } else {
        const curDoc = db.prepare("SELECT * FROM doctors WHERE user_id = ?").get(userId);
        const rawPrimary = payload.primarySpecialization !== undefined ? payload.primarySpecialization : curDoc?.primary_specialization || curDoc?.specialty;
        const rawAdd =
          payload.additionalSpecializations !== undefined
            ? payload.additionalSpecializations
            : (() => {
                try { return JSON.parse(curDoc?.additional_specializations || "[]"); } catch { return []; }
              })();
        const normSpec = normalizeDoctorSpecializations({
          primarySpecialization: rawPrimary,
          specialty: curDoc?.specialty,
          additionalSpecializations: rawAdd
        });
        if (!resolveSpecialization(normSpec.primarySpecialization)) {
          throw Object.assign(new Error("Select a valid primary specialization from the catalog."), { status: 400 });
        }
        const qual = payload.qualification !== undefined ? String(payload.qualification || "").trim().slice(0, 150) : curDoc?.qualification || "";
        const regNo =
          payload.registrationNumber !== undefined
            ? String(payload.registrationNumber || "").trim().slice(0, 80)
            : curDoc?.registration_number || "";
        const expNum =
          payload.yearsExperience !== undefined ? Number(payload.yearsExperience) : Number(curDoc?.years_experience || 0);
        if (!Number.isFinite(expNum) || expNum < 0 || expNum > 75) {
          throw Object.assign(new Error("Years of experience must be between 0 and 75."), { status: 400 });
        }
        const hosp = payload.hospital !== undefined ? String(payload.hospital || "").trim().slice(0, 150) : curDoc?.hospital || "";
        const avail =
          payload.consultationAvailability !== undefined
            ? String(payload.consultationAvailability || "").trim().slice(0, 150)
            : curDoc?.consultation_availability || "";
        const bio = payload.bio !== undefined ? String(payload.bio || "").trim().slice(0, 1000) : curDoc?.bio || "";
        const availableFlag = payload.available !== undefined ? Number(Boolean(payload.available)) : Number(curDoc?.available ?? 1);

        db.prepare(
          `UPDATE doctors SET specialty = ?, primary_specialization = ?, additional_specializations = ?,
            qualification = ?, registration_number = ?, license_number = ?, years_experience = ?,
            hospital = ?, consultation_availability = ?, bio = ?, available = ?
           WHERE user_id = ?`
        ).run(
          normSpec.primarySpecialization,
          normSpec.primarySpecialization,
          JSON.stringify(normSpec.additionalSpecializations),
          qual,
          regNo,
          regNo,
          Math.trunc(expNum),
          hosp,
          avail,
          bio,
          availableFlag,
          userId
        );
        if (curDoc) {
          syncDoctorSpecializationsRows(curDoc.id, normSpec);
          recordAudit(userId, "doctor", "profile", curDoc.id, "profile.update", {
            primarySpecialization: normSpec.primarySpecialization
          });
        }
      }
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    return getUserById(userId);
  }

  function changePassword(userId, currentPassword, newPassword) {
    const user = db.prepare("SELECT * FROM users WHERE id = ? AND COALESCE(is_deleted, 0) = 0").get(userId);
    if (!user) throw Object.assign(new Error("User not found."), { status: 404 });
    if (!verifyPassword(String(currentPassword || ""), user.password_hash)) {
      throw Object.assign(new Error("Current password is incorrect."), { status: 401 });
    }
    if (typeof newPassword !== "string" || newPassword.length < 8 || newPassword.length > 128) {
      throw Object.assign(new Error("New password must be 8–128 characters."), { status: 400 });
    }
    const now = new Date().toISOString();
    db.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").run(hashPassword(newPassword), now, userId);
    recordAudit(userId, user.role, "profile", userId, "profile.password_change", {});
    return { updated: true };
  }

  function deleteAccount(userId, password, reason = "") {
    const user = db.prepare("SELECT * FROM users WHERE id = ? AND COALESCE(is_deleted, 0) = 0").get(userId);
    if (!user) throw Object.assign(new Error("Account not found."), { status: 404 });
    if (user.role !== "patient") {
      throw Object.assign(new Error("Doctor accounts require clinical handoff before deactivation."), { status: 403 });
    }
    if (!verifyPassword(String(password || ""), user.password_hash)) {
      throw Object.assign(new Error("Password confirmation failed."), { status: 401 });
    }
    const now = new Date().toISOString();
    db.exec("BEGIN");
    try {
      const pat = db.prepare("SELECT id FROM patients WHERE user_id = ?").get(userId);
      const caseCount = pat
        ? db.prepare("SELECT COUNT(*) AS n FROM cases WHERE patient_id = ? AND COALESCE(is_deleted, 0) = 0").get(pat.id).n
        : 0;
      db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
      if (pat) {
        db.prepare("DELETE FROM assessment_drafts WHERE patient_id = ?").run(pat.id);
        db.prepare("UPDATE doctor_patient_assignments SET status = 'inactive' WHERE patient_id = ?").run(pat.id);
      }
      db.prepare(
        "UPDATE users SET is_deleted = 1, deleted_at = ?, email = ?, full_name = ?, avatar_url = '', updated_at = ? WHERE id = ?"
      ).run(now, `deleted+${userId}@medrag.invalid`, "Former Patient (Account Deleted)", now, userId);
      if (pat) {
        db.prepare("UPDATE patients SET phone = '', medical_history = CASE WHEN ? > 0 THEN medical_history ELSE '' END WHERE id = ?").run(
          caseCount,
          pat.id
        );
      }
      recordAudit(userId, "patient", "account", userId, "account.delete_deactivate", {
        retainedClinicalCases: caseCount,
        reason: String(reason || "").slice(0, 300)
      });
      db.exec("COMMIT");
      return {
        deleted: true,
        retainedCases: caseCount,
        message: caseCount
          ? `Account deactivated. ${caseCount} clinical record(s) retained anonymously under medical retention policy.`
          : "Account deleted permanently."
      };
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }

  // ===== Draft Assessments CRUD (Patient only) =====
  function listDrafts(patientId) {
    return db
      .prepare("SELECT * FROM assessment_drafts WHERE patient_id = ? ORDER BY updated_at DESC")
      .all(patientId)
      .map(d => ({ ...d, sources: JSON.parse(d.sources_json || "[]") }));
  }

  function getDraft(draftId, patientId) {
    const row = db.prepare("SELECT * FROM assessment_drafts WHERE id = ?").get(draftId);
    if (!row) return null;
    if (row.patient_id !== patientId) throw Object.assign(new Error("Access denied."), { status: 403 });
    return { ...row, sources: JSON.parse(row.sources_json || "[]") };
  }

  function saveDraft(patientId, userId, payload = {}) {
    const now = new Date().toISOString();
    const sources = Array.isArray(payload.sources)
      ? payload.sources
          .filter(s => s && ["Text", "Speech", "Image"].includes(s.kind) && typeof s.text === "string" && s.text.trim())
          .map(s => ({ kind: s.kind, text: s.text.trim().slice(0, 5000), extractionMethod: s.extractionMethod || "" }))
      : [];
    const title = String(payload.title || "Untitled draft").trim().slice(0, 120) || "Untitled draft";
    const doctorId = String(payload.doctorId || "").trim().slice(0, 100);
    const inputLang = String(payload.inputLanguage || "auto").trim().slice(0, 20);

    if (payload.id) {
      const existing = db.prepare("SELECT * FROM assessment_drafts WHERE id = ?").get(payload.id);
      if (!existing) throw Object.assign(new Error("Draft not found."), { status: 404 });
      if (existing.patient_id !== patientId) throw Object.assign(new Error("Access denied."), { status: 403 });
      db.prepare(
        "UPDATE assessment_drafts SET title = ?, sources_json = ?, doctor_id = ?, input_language = ?, updated_at = ? WHERE id = ?"
      ).run(title, JSON.stringify(sources), doctorId, inputLang, now, existing.id);
      recordAudit(userId, "patient", "draft", existing.id, "draft.update", { title });
      return getDraft(existing.id, patientId);
    }

    const id = randomUUID();
    db.prepare(
      "INSERT INTO assessment_drafts (id, patient_id, title, sources_json, doctor_id, input_language, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)"
    ).run(id, patientId, title, JSON.stringify(sources), doctorId, inputLang, now, now);
    recordAudit(userId, "patient", "draft", id, "draft.create", { title });
    return getDraft(id, patientId);
  }

  function deleteDraft(draftId, patientId, userId) {
    const existing = db.prepare("SELECT * FROM assessment_drafts WHERE id = ?").get(draftId);
    if (!existing) throw Object.assign(new Error("Draft not found."), { status: 404 });
    if (existing.patient_id !== patientId) throw Object.assign(new Error("Access denied."), { status: 403 });
    db.prepare("DELETE FROM assessment_drafts WHERE id = ?").run(draftId);
    recordAudit(userId, "patient", "draft", draftId, "draft.delete", { title: existing.title });
    return { deleted: true, id: draftId };
  }

  // ===== Case Metadata Update & Retention-Safe Deletion =====
  function updateCaseMetadata(caseId, patientId, userId, { title, notes }) {
    const existing = get(caseId);
    if (!existing || existing.sample) throw Object.assign(new Error("Case not found."), { status: existing?.sample ? 403 : 404 });
    if (existing.patient_id !== patientId) throw Object.assign(new Error("Access denied."), { status: 403 });
    const nextTitle = title !== undefined ? String(title || "").trim() : existing.title;
    if (!nextTitle || nextTitle.length > 120) {
      throw Object.assign(new Error("Title must be 1–120 characters."), { status: 400 });
    }
    const nextNotes = notes !== undefined ? String(notes || "").trim().slice(0, 1000) : existing.notes || "";
    const now = new Date().toISOString();
    db.prepare("UPDATE cases SET title = ?, notes = ?, updated_at = ? WHERE id = ?").run(nextTitle, nextNotes, now, caseId);
    recordAudit(userId, "patient", "case", caseId, "case.edit_metadata", { title: nextTitle });
    return get(caseId);
  }

  function deleteOrRequestCaseDeletion(caseId, patientId, userId, reason = "") {
    const existing = get(caseId);
    if (!existing || existing.sample) throw Object.assign(new Error("Case not found."), { status: existing?.sample ? 403 : 404 });
    if (existing.patient_id !== patientId) throw Object.assign(new Error("Access denied."), { status: 403 });
    const now = new Date().toISOString();
    const cleanReason = String(reason || "").trim().slice(0, 500);

    // Submitted cases with no doctor review/notes yet can be soft-deleted immediately under audit trail
    if (!existing.doctorReview && existing.status === "submitted") {
      db.prepare("UPDATE cases SET is_deleted = 1, deletion_reason = ?, updated_at = ? WHERE id = ?").run(
        cleanReason || "Removed by patient before clinical review",
        now,
        caseId
      );
      recordAudit(userId, "patient", "case", caseId, "case.soft_delete", { title: existing.title, reason: cleanReason });
      return {
        softDeleted: true,
        deletionRequested: false,
        id: caseId,
        message: "Submitted assessment removed from active list (archived under audit trail)."
      };
    }

    // Reviewed or in-review clinical history cannot be silently altered or destroyed
    db.prepare("UPDATE cases SET deletion_requested = 1, deletion_reason = ?, updated_at = ? WHERE id = ?").run(
      cleanReason || "Patient requested removal",
      now,
      caseId
    );
    if (existing.assigned_doctor_id) {
      const doc = db.prepare("SELECT user_id FROM doctors WHERE id = ?").get(existing.assigned_doctor_id);
      if (doc) {
        db.prepare("INSERT INTO notifications (id, user_id, case_id, title, message, is_read, created_at) VALUES (?,?,?,?,?,0,?)").run(
          randomUUID(),
          doc.user_id,
          caseId,
          "Record deletion request",
          `Patient requested removal for reviewed case "${existing.title}". Medical retention rules apply.`,
          now
        );
      }
    }
    recordAudit(userId, "patient", "case", caseId, "case.deletion_request", { reason: cleanReason });
    return {
      softDeleted: false,
      deletionRequested: true,
      id: caseId,
      caseRecord: get(caseId),
      message: "Completed/active clinical records are retained per medical policy; your deletion request has been logged."
    };
  }

  // ===== Doctor Authorized Case Assignment Management (never deletes medical history) =====
  function updateDoctorCaseAssignment(caseId, doctorId, userId, { action, status, newDoctorId, reason = "" }) {
    const existing = get(caseId);
    if (!existing || existing.sample) throw Object.assign(new Error("Case not found."), { status: 404 });
    const authorized = existing.assigned_doctor_id
      ? existing.assigned_doctor_id === doctorId
      : isDoctorAssignedToPatient(doctorId, existing.patient_id);
    if (!authorized) {
      throw Object.assign(new Error("You are not authorized to modify this case's assignment."), { status: 403 });
    }
    const now = new Date().toISOString();

    if (action === "remove") {
      db.exec("BEGIN");
      try {
        db.prepare("UPDATE cases SET assigned_doctor_id = NULL, status = CASE WHEN status = 'reviewed' THEN 'reviewed' ELSE 'submitted' END, updated_at = ? WHERE id = ?").run(
          now,
          caseId
        );
        if (existing.patient_id) {
          db.prepare("UPDATE doctor_patient_assignments SET status = 'inactive' WHERE patient_id = ? AND doctor_id = ? AND status = 'active'").run(
            existing.patient_id,
            doctorId
          );
          const pat = db.prepare("SELECT user_id FROM patients WHERE id = ?").get(existing.patient_id);
          if (pat) {
            db.prepare("INSERT INTO notifications (id, user_id, case_id, title, message, is_read, created_at) VALUES (?,?,?,?,?,0,?)").run(
              randomUUID(),
              pat.user_id,
              caseId,
              "Doctor assignment removed",
              `Dr. assignment was removed from "${existing.title}". Your clinical record remains preserved so you can assign another specialist.`,
              now
            );
          }
        }
        recordAudit(userId, "doctor", "assignment", caseId, "assignment.remove", { previousDoctorId: doctorId, reason });
        db.exec("COMMIT");
      } catch (err) {
        db.exec("ROLLBACK");
        throw err;
      }
      return { removed: true, caseRecord: get(caseId) };
    }

    if (action === "reassign") {
      if (!newDoctorId || newDoctorId === doctorId) {
        throw Object.assign(new Error("Select another doctor to reassign this case."), { status: 400 });
      }
      const nextDoc = db.prepare("SELECT d.*, u.full_name, u.id AS doc_user_id FROM doctors d JOIN users u ON d.user_id = u.id WHERE d.id = ? AND COALESCE(u.is_deleted, 0) = 0").get(newDoctorId);
      if (!nextDoc) throw Object.assign(new Error("Target doctor not found."), { status: 404 });
      const nextSpec = nextDoc.primary_specialization || nextDoc.specialty || "General Physician";
      db.exec("BEGIN");
      try {
        db.prepare("UPDATE cases SET assigned_doctor_id = ?, case_specialization = ?, updated_at = ? WHERE id = ?").run(
          newDoctorId,
          nextSpec,
          now,
          caseId
        );
        if (existing.patient_id) {
          db.prepare("UPDATE doctor_patient_assignments SET status = 'inactive' WHERE patient_id = ? AND status = 'active'").run(existing.patient_id);
          const pair = db.prepare("SELECT id FROM doctor_patient_assignments WHERE patient_id = ? AND doctor_id = ?").get(existing.patient_id, newDoctorId);
          if (pair) {
            db.prepare("UPDATE doctor_patient_assignments SET status = 'active', specialization = ?, assignment_mode = 'doctor_reassigned', assigned_by = ?, assigned_at = ? WHERE id = ?").run(
              nextSpec,
              userId,
              now,
              pair.id
            );
          } else {
            db.prepare("INSERT INTO doctor_patient_assignments (id, patient_id, doctor_id, specialization, assignment_mode, assigned_by, status, assigned_at) VALUES (?,?,?,?,?,?,?,?)").run(
              randomUUID(),
              existing.patient_id,
              newDoctorId,
              nextSpec,
              "doctor_reassigned",
              userId,
              "active",
              now
            );
          }
          const pat = db.prepare("SELECT user_id FROM patients WHERE id = ?").get(existing.patient_id);
          if (pat) {
            db.prepare("INSERT INTO notifications (id, user_id, case_id, title, message, is_read, created_at) VALUES (?,?,?,?,?,0,?)").run(
              randomUUID(),
              pat.user_id,
              caseId,
              "Case reassigned to specialist",
              `Your case "${existing.title}" was reassigned to ${nextDoc.full_name} (${nextSpec}).`,
              now
            );
          }
        }
        db.prepare("INSERT INTO notifications (id, user_id, case_id, title, message, is_read, created_at) VALUES (?,?,?,?,?,0,?)").run(
          randomUUID(),
          nextDoc.doc_user_id,
          caseId,
          "Case reassigned to you",
          `A clinical case "${existing.title}" was reassigned to you (${nextSpec}).`,
          now
        );
        recordAudit(userId, "doctor", "assignment", caseId, "assignment.reassign", { fromDoctorId: doctorId, toDoctorId: newDoctorId, reason });
        db.exec("COMMIT");
      } catch (err) {
        db.exec("ROLLBACK");
        throw err;
      }
      return { reassigned: true, newDoctorId, caseRecord: get(caseId) };
    }

    if (action === "update_status") {
      if (!["submitted", "in_review", "follow_up_needed"].includes(status)) {
        throw Object.assign(new Error("Invalid assignment workflow status."), { status: 400 });
      }
      db.prepare("UPDATE cases SET status = ?, updated_at = ? WHERE id = ?").run(status, now, caseId);
      recordAudit(userId, "doctor", "assignment", caseId, "assignment.update_status", { status });
      return { updated: true, caseRecord: get(caseId) };
    }

    throw Object.assign(new Error("Unsupported assignment action."), { status: 400 });
  }

  function editFollowUpAnswer(caseId, answerId, patientId, userId, newText, reanalyzeFn) {
    const existing = get(caseId);
    if (!existing || existing.sample) throw Object.assign(new Error("Case not found."), { status: 404 });
    if (existing.patient_id !== patientId) throw Object.assign(new Error("Access denied."), { status: 403 });
    if (existing.status === "reviewed" || existing.doctorReview?.final_report_submitted) {
      throw Object.assign(new Error("Follow-up answers cannot be edited after final doctor review."), { status: 403 });
    }
    const ans = db.prepare("SELECT * FROM follow_up_answers WHERE id = ? AND case_id = ?").get(answerId, caseId);
    if (!ans) throw Object.assign(new Error("Follow-up answer not found."), { status: 404 });
    const clean = String(newText || "").trim();
    if (!clean || clean.length > 2000) throw Object.assign(new Error("Answer must be 1–2000 characters."), { status: 400 });
    const now = new Date().toISOString();
    const q = db.prepare("SELECT * FROM follow_up_questions WHERE id = ?").get(ans.question_id);

    db.exec("BEGIN");
    try {
      db.prepare("UPDATE follow_up_answers SET answer_text = ?, language = ?, updated_at = ? WHERE id = ?").run(
        clean,
        detectLanguage(clean),
        now,
        answerId
      );
      const updatedSources = existing.sources.filter(s => s.kind !== "Follow-up");
      const allAnswers = db
        .prepare(
          `SELECT fa.answer_text, fq.question_text FROM follow_up_answers fa
           JOIN follow_up_questions fq ON fa.question_id = fq.id
           WHERE fa.case_id = ? ORDER BY fa.created_at ASC`
        )
        .all(caseId);
      if (allAnswers.length) {
        updatedSources.push({
          kind: "Follow-up",
          text: allAnswers.map(a => `${a.question_text} Patient answered: ${a.answer_text}`).join("\n")
        });
      }
      const nextResult = reanalyzeFn(updatedSources, existing);
      db.prepare("UPDATE cases SET sources = ?, result = ?, updated_at = ? WHERE id = ?").run(
        JSON.stringify(updatedSources),
        JSON.stringify(nextResult),
        now,
        caseId
      );
      recordAudit(userId, "patient", "follow_up", caseId, "follow_up.edit", { questionId: q?.id || "" });
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
    return get(caseId);
  }

  function getAuditLogsForUser(user) {
    if (user.role === "doctor") {
      return db
        .prepare(
          `SELECT a.*, u.full_name AS actor_name
           FROM audit_logs a
           LEFT JOIN users u ON a.actor_user_id = u.id
           WHERE a.actor_user_id = ? OR a.entity_id IN (SELECT id FROM cases WHERE assigned_doctor_id = ?)
           ORDER BY a.created_at DESC LIMIT 40`
        )
        .all(user.id, user.doctorId)
        .map(a => ({ ...a, details: JSON.parse(a.details || "{}") }));
    }
    return db
      .prepare(
        `SELECT a.*, u.full_name AS actor_name
         FROM audit_logs a
         LEFT JOIN users u ON a.actor_user_id = u.id
         WHERE a.actor_user_id = ? OR a.entity_id IN (SELECT id FROM cases WHERE patient_id = ?)
         ORDER BY a.created_at DESC LIMIT 40`
      )
      .all(user.id, user.patientId)
      .map(a => ({ ...a, details: JSON.parse(a.details || "{}") }));
  }

  function getKnowledgeGraphData() {
    return {
      nodes: db.prepare("SELECT * FROM knowledge_graph_nodes").all(),
      edges: db.prepare("SELECT * FROM knowledge_graph_edges").all(),
      references: db.prepare("SELECT * FROM medical_references").all()
    };
  }

  function updateUserLanguage(userId, displayLang, inputLang = null) {
    const cleanDisplay = normalizeLang(displayLang);
    if (inputLang !== null && inputLang !== undefined) {
      const cleanInput = inputLang === "auto" ? "auto" : isSupportedLanguage(inputLang) ? normalizeLang(inputLang) : "auto";
      db.prepare("UPDATE users SET preferred_language = ?, input_language = ?, updated_at = ? WHERE id = ?").run(
        cleanDisplay,
        cleanInput,
        new Date().toISOString(),
        userId
      );
    } else {
      db.prepare("UPDATE users SET preferred_language = ?, updated_at = ? WHERE id = ?").run(
        cleanDisplay,
        new Date().toISOString(),
        userId
      );
    }
    return getUserById(userId);
  }

  function getCachedTranslation(cacheKey) {
    const row = db.prepare("SELECT payload FROM translation_cache WHERE cache_key = ?").get(cacheKey);
    if (!row) return null;
    try {
      return JSON.parse(row.payload);
    } catch {
      return null;
    }
  }

  function saveCachedTranslation(cacheKey, payload) {
    db.prepare("INSERT OR REPLACE INTO translation_cache (cache_key, payload, created_at) VALUES (?,?,?)").run(
      cacheKey,
      JSON.stringify(payload),
      new Date().toISOString()
    );
  }

  function getReferencesForDisease(diseaseId) {
    return db
      .prepare(
        "SELECT * FROM medical_references WHERE disease_id = ? ORDER BY priority_rank ASC, title ASC"
      )
      .all(diseaseId);
  }

  function updateReferenceVerification(diseaseId, url, httpStatus, verificationStatus, verifiedAt) {
    db.prepare(
      "UPDATE medical_references SET http_status = ?, verification_status = ?, last_verified = ?, updated_at = ? WHERE disease_id = ? AND url = ?"
    ).run(httpStatus, verificationStatus, verifiedAt, verifiedAt, diseaseId, url);
  }

  return {
    db,
    save,
    get,
    list,
    registerUser,
    getUserById,
    createSession,
    authenticateToken,
    revokeToken,
    verifyLogin,
    listSpecializations,
    listDoctors,
    assignDoctorToPatient,
    isDoctorAssignedToPatient,
    getAssignedPatientsForDoctor,
    submitFollowUpAnswers,
    editFollowUpAnswer,
    saveDoctorReview,
    getNotifications,
    markNotificationsRead,
    deleteNotification,
    clearNotifications,
    updateProfile,
    changePassword,
    deleteAccount,
    listDrafts,
    getDraft,
    saveDraft,
    deleteDraft,
    updateCaseMetadata,
    deleteOrRequestCaseDeletion,
    updateDoctorCaseAssignment,
    getAuditLogsForUser,
    getKnowledgeGraphData,
    getReferencesForDisease,
    updateReferenceVerification,
    updateUserLanguage,
    getCachedTranslation,
    saveCachedTranslation,
    ticket(email, message) {
      const id = randomUUID();
      db.prepare("INSERT INTO tickets VALUES(?,?,?,?)").run(id, email, message, new Date().toISOString());
      return id;
    },
    close() {
      db.close();
    }
  };
}
