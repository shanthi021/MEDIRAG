# MedRAG+ – Multimodal & Speech-Enabled Healthcare Decision Support System

**MedRAG+** is an upgraded clinical decision-support application built directly on the **CaseAtlas** architecture. It combines **Retrieval-Augmented Generation (RAG)**, a **4-level Medical Knowledge Graph**, **multimodal intake** (text, browser SpeechRecognition, and medical report OCR/image processing), **English and Telugu bilingual workflows**, and **role-separated Patient and Doctor portals** backed by SQLite.

> **Safety Notice:** MedRAG+ provides educational clinical decision support only — **not a confirmed medical diagnosis**. Final clinical decisions must be made by a qualified healthcare professional. Use synthetic cases for development and demonstration.

---

## Features

### Two Role-Separated Portals (No Admin Portal)
- **Patient Portal:** Register/login, dashboard, select/assign a reviewing doctor, submit symptoms via text, voice dictation (`en-US` / `te-IN`), or medical report image upload (PNG/JPEG/WebP), review and edit OCR/speech text before submission, view AI analysis & 4-level Knowledge Graph, answer follow-up questions to trigger re-analysis, track review status, and read doctor feedback.
- **Doctor Portal:** Register/login, dashboard, view assigned patients, review new patient submissions, inspect original patient wording vs translations, extracted OCR report values, AI observations, conflicts, and retrieved MedlinePlus references, add clinical observations, **approve / edit / reject** AI draft suggestions, and submit final doctor-reviewed reports.

### AI, RAG & 4-Level Knowledge Graph
- **4-Level Knowledge Graph:**
  - `L1`: Disease Categories (`Neurological Disorders`, `Respiratory Disorders`, `Immunologic & Allergic Disorders`, `Gastrointestinal Disorders`, `Endocrine & Metabolic Disorders`, `Cardiovascular & Vascular Disorders`)
  - `L2`: Disease Subcategories
  - `L3`: Individual Conditions (10 curated MedlinePlus-referenced educational cards including all original CaseAtlas cards)
  - `L4`: Clinical Features & Symptoms (26 English + Telugu symptom concepts)
  - **Typed Edges:** `IS_A`, `HAS_MANIFESTATION`, `ASSOCIATED_WITH`, `DIFFERENTIATED_BY`
- **Intelligent Symptom Analysis:** Positive, negative (denied), uncertain, historical, and family-history detection (English and Telugu negation), cross-source conflict detection, missing-information detection, and context-aware follow-up questions.
- **Medical Report Parser:** Extracts common lab/vital readings (Temperature, BP, Blood Glucose, HbA1c, SpO2, Heart Rate, Hemoglobin, WBC), explains them in plain language, and flags out-of-range values for clinician review without diagnosing.
- **Configurable AI Providers + Deterministic Fallback:** Supports local Ollama (`ATLAS_TEXT_MODEL`, `ATLAS_VISION_MODEL`, `OLLAMA_BASE_URL`) or a server-side OpenAI-compatible adapter (`LLM_PROVIDER=openai_compatible`), and transparently falls back to deterministic RAG + Knowledge Graph synthesis when no LLM is running.

---

## Technology Stack

- **Backend:** Node.js (`>=22.13.0`, tested on Node 24) native `node:http`, `node:sqlite`, `node:crypto`
- **Frontend:** Vanilla HTML, CSS, JavaScript (ES modules)
- **Database:** SQLite (WAL mode with foreign keys)
- **Image & OCR:** `sharp` + `tesseract.js` (`@tesseract.js-data/eng`)
- **Speech Input:** Browser Web `SpeechRecognition` API (`en-US` & `te-IN`)
- **Optional LLM / Vision:** Ollama (or OpenAI-compatible backend adapter)

---

## Architecture & Folder Structure

```text
project/
├── .env.example
├── package.json
├── README.md
├── backend/
│   ├── auth.js              # scrypt password hashing, SHA-256 session tokens, cookie/bearer extraction
│   ├── database.js          # SQLite schema, non-destructive CaseAtlas migration, RBAC queries
│   ├── knowledge.js         # 4-level Knowledge Graph (L1-L4), typed edges, MedlinePlus cards, samples
│   ├── media.js             # Sharp + Tesseract OCR, Ollama & external LLM adapter, translation
│   ├── reasoning.js         # Assertion/negation (EN+TE), RAG ranking, graph traversal, follow-up Q&A
│   ├── reportParser.js      # Lab/vital extractor, plain-language explanations, EN/TE glossary fallback
│   ├── server.js            # Same-origin HTTP server, REST API, role-based access enforcement
│   ├── data/
│   │   └── caseatlas.sqlite # Persisted SQLite database (migrated in-place without data loss)
│   └── test/
│       ├── review.test.js   # Preserved CaseAtlas core tests
│       └── medrag.test.js   # MedRAG+ auth, RBAC, assignment, RAG, KG, follow-up, OCR, migration tests
└── frontend/
    ├── index.html
    ├── styles.css           # Responsive #2563EB / #0D9488 / #F8FAFC healthcare UI
    ├── i18n.js              # English & Telugu UI dictionary
    ├── graphView.js         # Interactive 4-level SVG Knowledge Graph visualizer
    ├── components.js        # Role-aware shell, navigation, status pills, case rows
    ├── workspace.js         # Multimodal intake (Text, EN/TE Speech, Image OCR + report preview)
    ├── app.js               # Patient & Doctor portal views, Auth, Case Detail, Review forms
    └── assets/
        ├── atlas.webp
        └── teaching-report.png
```

---

## Database Structure

`backend/database.js` preserves existing `cases`, `tickets`, and `settings` records from CaseAtlas via non-destructive `ALTER TABLE` and row migrations, and maintains:
- `users`, `sessions`, `patients`, `doctors`, `doctor_patient_assignments`
- `cases`, `case_sources`, `symptoms`, `ai_analyses`, `retrieved_evidence`
- `follow_up_questions`, `follow_up_answers`, `doctor_reviews`
- `medical_references`, `knowledge_graph_nodes`, `knowledge_graph_edges`
- `notifications`, `tickets`, `settings`

---

## Installation & Running

### Prerequisites
- **Node.js 22.13+** (tested with Node 24.18.0)

### 1. Install dependencies
```powershell
npm.cmd ci
```

### 2. Environment configuration
See `.env.example`. All AI model variables are optional; the server starts cleanly with zero external API keys.

### 3. Run the application
```powershell
npm.cmd start
```
Open `http://127.0.0.1:4173` in your browser.

**Synthetic Demo Accounts** (seeded once when `users` is empty, also selectable via quick-fill buttons on the login screen):
- **Patient:** `patient.demo@medrag.local` / `PatientPass123!`
- **Doctor 1:** `dr.ananya@medrag.local` / `DoctorPass123!`
- **Doctor 2 (Telugu):** `dr.rajesh@medrag.local` / `DoctorPass123!`

---

## Configuring Optional Ollama Models

Start Ollama locally (`http://127.0.0.1:11434`), pull a text and/or vision model, and set environment variables before starting:

```powershell
$env:OLLAMA_BASE_URL = "http://127.0.0.1:11434"
$env:ATLAS_TEXT_MODEL = "llama3.2:3b"
$env:ATLAS_VISION_MODEL = "gemma3:4b"
npm.cmd start
```

When `ATLAS_TEXT_MODEL` is unset or Ollama is offline, MedRAG+ automatically uses its deterministic RAG + Knowledge Graph fallback and displays a clear indicator on every analysis.

---

## Testing

Run the automated test suite:
```powershell
npm.cmd test
```
Tests verify patient/doctor registration, login/logout, password failures, role isolation, doctor assignment, unauthorized access blocking (`403`), multimodal submission, 4-level Knowledge Graph retrieval, follow-up answering + re-analysis, Telugu negation, lab report parsing, Tesseract OCR on `teaching-report.png`, and legacy CaseAtlas SQLite migration.

---

## Current Limitations

- **Clinical Scope:** Uses a curated 10-condition educational library and 26-feature vocabulary; it is not a validated diagnostic tool and cannot rule out unrepresented conditions.
- **OCR Scope:** Local Tesseract.js (`@tesseract.js-data/eng`) extracts English printed report text only; OCR alone does not interpret radiological images (X-ray/CT/MRI), which require `ATLAS_VISION_MODEL` and clinician review.
- **Speech & Translation:** Live dictation relies on browser `SpeechRecognition` support (`en-US` / `te-IN`). Free-form Telugu-English translation uses the configured LLM when available and otherwise falls back to a deterministic clinical concept glossary while always preserving original text.

---

## Deployment Instructions

1. Set `PORT`, `ATLAS_DB` (persistent disk path), and optional Ollama/LLM environment variables.
2. Put a reverse proxy (Nginx / Caddy) with HTTPS/TLS in front of Node.js in multi-user environments (and set `Secure` cookies over HTTPS).
3. Back up the SQLite database file (`ATLAS_DB`) regularly.
4. Run `npm.cmd test` after upgrades to verify migrations and authorization checks.
