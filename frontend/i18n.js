// Centralized Frontend Language Manager (synced with /api/i18n)

const DEFAULT_LANGUAGES = [
  { code: "en", name: "English", nativeName: "English", region: "indian", speechCode: "en-US", dir: "ltr" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు", region: "indian", speechCode: "te-IN", dir: "ltr" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी", region: "indian", speechCode: "hi-IN", dir: "ltr" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்", region: "indian", speechCode: "ta-IN", dir: "ltr" },
  { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ", region: "indian", speechCode: "kn-IN", dir: "ltr" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം", region: "indian", speechCode: "ml-IN", dir: "ltr" },
  { code: "mr", name: "Marathi", nativeName: "मराठी", region: "indian", speechCode: "mr-IN", dir: "ltr" },
  { code: "bn", name: "Bengali", nativeName: "বাংলা", region: "indian", speechCode: "bn-IN", dir: "ltr" },
  { code: "gu", name: "Gujarati", nativeName: "ગુજરાતી", region: "indian", speechCode: "gu-IN", dir: "ltr" },
  { code: "pa", name: "Punjabi", nativeName: "ਪੰਜਾਬੀ", region: "indian", speechCode: "pa-IN", dir: "ltr" },
  { code: "or", name: "Odia", nativeName: "ଓଡ଼ିଆ", region: "indian", speechCode: "or-IN", dir: "ltr" },
  { code: "ur", name: "Urdu", nativeName: "اردو", region: "indian", speechCode: "ur-IN", dir: "rtl" },
  { code: "es", name: "Spanish", nativeName: "Español", region: "international", speechCode: "es-ES", dir: "ltr" },
  { code: "fr", name: "French", nativeName: "Français", region: "international", speechCode: "fr-FR", dir: "ltr" },
  { code: "de", name: "German", nativeName: "Deutsch", region: "international", speechCode: "de-DE", dir: "ltr" },
  { code: "pt", name: "Portuguese", nativeName: "Português", region: "international", speechCode: "pt-PT", dir: "ltr" },
  { code: "zh", name: "Chinese (Simplified)", nativeName: "简体中文", region: "international", speechCode: "zh-CN", dir: "ltr" },
  { code: "ja", name: "Japanese", nativeName: "日本語", region: "international", speechCode: "ja-JP", dir: "ltr" },
  { code: "ko", name: "Korean", nativeName: "한국어", region: "international", speechCode: "ko-KR", dir: "ltr" },
  { code: "ar", name: "Arabic", nativeName: "العربية", region: "international", speechCode: "ar-SA", dir: "rtl" },
  { code: "ru", name: "Russian", nativeName: "Русский", region: "international", speechCode: "ru-RU", dir: "ltr" },
  { code: "it", name: "Italian", nativeName: "Italiano", region: "international", speechCode: "it-IT", dir: "ltr" },
  { code: "tr", name: "Turkish", nativeName: "Türkçe", region: "international", speechCode: "tr-TR", dir: "ltr" },
  { code: "id", name: "Indonesian", nativeName: "Bahasa Indonesia", region: "international", speechCode: "id-ID", dir: "ltr" }
];

const FALLBACK_EN = {
  brand: "MedRAG+",
  tagline: "Multimodal & Speech-Enabled Clinical Decision Support",
  safetyBanner: "AI-generated decision support – Not a confirmed medical diagnosis. Final clinical decisions must be made by a qualified healthcare professional.",
  patientPortal: "Patient Portal",
  doctorPortal: "Doctor Portal",
  portalNavPatient: "PATIENT PORTAL",
  portalNavDoctor: "DOCTOR PORTAL",
  resourcesNav: "RESOURCES",
  signIn: "Sign in",
  register: "Register",
  logout: "Sign out",
  email: "Email address",
  password: "Password",
  fullName: "Full name",
  displayLanguage: "Display language",
  inputLanguage: "Input language",
  autoDetect: "Auto-detect",
  indianLanguages: "Indian Languages",
  internationalLanguages: "International Languages",
  dashboard: "Dashboard",
  newAssessment: "New assessment",
  assessmentHistory: "Assessment history",
  followUps: "Follow-up questions",
  doctorFeedback: "Doctor feedback",
  assignedPatients: "Assigned patients",
  newSubmissions: "New submissions",
  reviewedCases: "Reviewed cases",
  knowledgeLibrary: "Knowledge Graph & Library",
  support: "Support",
  about: "About MedRAG+",
  settingsNav: "Language settings",
  textInput: "Clinical text",
  speechInput: "Voice intake",
  imageInput: "Image & Report OCR",
  textDesc: "Type symptoms and clinical history.",
  speechDesc: "Dictate an encounter using SpeechRecognition and verify the transcript.",
  imageDesc: "Upload lab reports (PNG/JPEG/WebP), extract text, and review findings.",
  startAssessment: "New assessment",
  submitAnalysis: "Submit for AI analysis",
  assignedDoctor: "Assigned doctor",
  selectDoctor: "Assign reviewing doctor",
  saveAssignment: "Update doctor",
  pendingQuestions: "Pending follow-up questions",
  submitAnswers: "Submit answers & re-analyze",
  positiveFindings: "Positive findings",
  negativeFindings: "Negative (denied) findings",
  uncertainFindings: "Uncertain findings",
  conflictingObservations: "Conflicting observations",
  missingInfo: "Missing information",
  possibleConditions: "Possible conditions (educational)",
  retrievedEvidence: "Retrieved medical references",
  knowledgeGraph: "4-Level Knowledge Graph",
  knowledgeGraphHint: "Interactive 4-level reasoning paths: L1 Category → L2 Subcategory → L3 Condition → L4 Clinical Feature.",
  reportExplanation: "Medical report explanation",
  reportExplanationHint: "Extracted laboratory/vital readings with simple explanations. Values alone are not a medical diagnosis.",
  originalInputs: "Submitted clinical inputs",
  originalInputsHint: "Original patient wording is preserved separately from machine translations and AI interpretations.",
  showOriginalToggle: "View original patient input",
  hideOriginalToggle: "Hide original input",
  machineTranslatedBadge: "Machine-translated",
  translationUnavailableBadge: "Translation provider unavailable — original text preserved",
  observationTrace: "Observation trace",
  doctorReviewSection: "Doctor review & recommendations",
  submitFinalReport: "Submit final doctor-reviewed report",
  saveDraftReview: "Save draft / request follow-up",
  noCases: "No cases match this view.",
  teachingSamples: "Synthetic teaching samples",
  engineFallback: "Deterministic RAG + Knowledge Graph Fallback",
  engineLlm: "AI Model + RAG + Knowledge Graph",
  aiSummaryHeading: "AI-Generated Educational Summary",
  llmSynthesisHeading: "LLM Grounded Synthesis",
  symptomFindingsHeading: "Symptom Findings & Conflicts",
  noneLabel: "None",
  noConflicts: "No conflicting observations detected.",
  noMissingInfo: "No critical missing graph nodes identified.",
  noMatchedConditions: "No condition in the knowledge graph matched an affirmed feature.",
  noObservations: "No vocabulary features matched in submitted text.",
  noFollowUpQuestions: "No follow-up questions generated for this assessment.",
  noDoctorReviewYet: "No doctor review has been submitted for this case yet.",
  whyRetrieved: "Why retrieved:",
  differentiation: "Differentiation:",
  relevanceScore: "Relevance score:",
  medicalReferencesCount: "medical reference(s)",
  analysisVersionsCount: "analysis version(s)",
  exportPdf: "Export PDF",
  exportingPdf: "Generating PDF…",
  recentAssessments: "Recent assessments",
  viewAll: "View all",
  notificationsTitle: "Notifications",
  markAllRead: "Mark all read",
  noNotifications: "No notifications yet.",
  yourAssessments: "Your assessments",
  doctorReviewsCompleted: "Doctor reviews completed",
  submissionsAwaiting: "Submissions awaiting review",
  clinicalAlerts: "Clinical alerts",
  manageAssignedPatients: "Manage assigned patients",
  loading: "Loading…",
  statusSubmitted: "Awaiting doctor",
  statusInReview: "In review",
  statusFollowUp: "Follow-up needed",
  statusReviewed: "Doctor reviewed",
  patientRoleLabel: "Patient",
  doctorRoleLabel: "Doctor",
  patientPrefix: "Patient:",
  doctorPrefix: "Doctor:",
  teachingSampleLabel: "Teaching sample",
  noDoctorAssigned: "No doctor assigned",
  openLabel: "Open",
  refsLabel: "refs",
  followupCountLabel: "follow-up(s)",
  footerNote: "Educational clinical decision support only",
  kgLevelL1: "L1 · Category",
  kgLevelL2: "L2 · Subcategory",
  kgLevelL3: "L3 · Condition",
  kgLevelL4: "L4 · Feature",
  kgPositive: "Positive",
  kgDenied: "Denied",
  kgConflict: "Conflict",
  kgMissing: "Missing",
  kgCandidate: "Candidate L3",
  kgSubcat: "IS_A / L2",
  kgInspectPrompt: "Click any node in the graph to inspect its level and relationships.",
  kgNoPaths: "No active 4-level knowledge graph paths were triggered for this input.",
  kgLinksLabel: "Links:",
  kgStatusLabel: "Status:",
  answerPlaceholder: "Enter your answer…",
  patientAnswerLabel: "Patient answer:",
  startDictation: "Start dictation",
  stopDictation: "Stop dictation",
  extractOcr: "Extract report text (OCR)",
  loadSampleReport: "Load synthetic sample report",
  saveFeedbackBtn: "Save feedback",
  primarySpecialization: "Primary specialization",
  additionalSpecializations: "Additional specializations (optional)",
  searchSpecializations: "Search specializations…",
  allSpecializations: "All specializations",
  allCategories: "All categories",
  qualificationLabel: "Qualification",
  registrationNumberLabel: "Medical registration number",
  yearsExperienceLabel: "Years of experience",
  hospitalClinicLabel: "Hospital / clinic name",
  consultationAvailabilityLabel: "Consultation availability",
  doctorBioLabel: "Clinical focus / bio",
  findSpecialistHeading: "Find & assign a specialist doctor",
  searchDoctorsPlaceholder: "Search doctors by name, specialty, qualification, hospital…",
  filterBySpecialization: "Filter by specialization",
  filterByStatus: "Filter by status",
  requestDoctorAssignment: "Request assignment",
  assignToCase: "Assign to case",
  suggestedSpecialtyHeading: "Suggested Medical Specialty (Educational Routing)",
  suggestedSpecialtyDisclaimer: "Educational routing suggestion based on submitted symptoms and matched references — not a confirmed medical diagnosis.",
  matchingSpecialistsLabel: "Matching specialists",
  confirmSuggestedAssignment: "Confirm suggested specialist",
  manualDoctorAssignment: "Or choose any doctor manually",
  experienceYearsUnit: "yrs exp",
  doctorProfileHeading: "Doctor profile & specializations",
  noMatchingDoctors: "No doctors match the selected specialization filter.",
  profileNav: "Profile & account",
  saveDraftBtn: "Save draft",
  draftAssessmentsHeading: "Saved assessment drafts",
  editLabel: "Edit",
  deleteLabel: "Delete",
  clearAllNotifications: "Clear all",
  changePasswordHeading: "Change password",
  deleteAccountHeading: "Delete account",
  auditTrailHeading: "Clinical audit trail"
};

let languagesList = DEFAULT_LANGUAGES;
const packsCache = { en: FALLBACK_EN };
let translationStatus = null;

export function getLanguages() {
  return languagesList;
}

export function getLanguageMeta(code) {
  return languagesList.find(l => l.code === code) || languagesList[0];
}

export function getTranslationStatus() {
  return translationStatus;
}

export async function loadLanguagePack(lang = "en") {
  const code = languagesList.some(l => l.code === lang) ? lang : "en";
  const meta = getLanguageMeta(code);
  document.documentElement.lang = code;
  document.documentElement.dir = meta.dir || "ltr";

  if (packsCache[code] && translationStatus) {
    return packsCache[code];
  }
  try {
    const res = await fetch(`/api/i18n?lang=${encodeURIComponent(code)}`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.languages) && data.languages.length) {
        languagesList = data.languages;
      }
      if (data.pack) packsCache[code] = { ...FALLBACK_EN, ...data.pack };
      if (data.translationStatus) translationStatus = data.translationStatus;
    }
  } catch {}
  return packsCache[code] || FALLBACK_EN;
}

export function t(key, lang = "en") {
  return packsCache[lang]?.[key] ?? FALLBACK_EN[key] ?? key;
}

export function renderLanguageOptions(selectedCode = "en", { includeAuto = false, autoLabel = "Auto-detect", indianLabel = "Indian Languages", internationalLabel = "International Languages" } = {}) {
  const indian = languagesList.filter(l => l.region === "indian");
  const intl = languagesList.filter(l => l.region === "international");
  const escAttr = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const opt = l =>
    `<option value="${escAttr(l.code)}" ${selectedCode === l.code ? "selected" : ""}>${escAttr(l.nativeName)} (${escAttr(l.name)})</option>`;

  return `
    ${includeAuto ? `<option value="auto" ${selectedCode === "auto" ? "selected" : ""}>${escAttr(autoLabel)}</option>` : ""}
    <optgroup label="${escAttr(indianLabel)}">${indian.map(opt).join("")}</optgroup>
    <optgroup label="${escAttr(internationalLabel)}">${intl.map(opt).join("")}</optgroup>
  `;
}
