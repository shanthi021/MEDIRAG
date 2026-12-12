// Centralized Doctor Specialization Catalog & Clinical Specialty Routing Engine

export const SPECIALIZATION_CATEGORIES = [
  {
    id: "primary_care",
    label: "PRIMARY CARE",
    items: [
      "General Physician",
      "Family Medicine Specialist",
      "Internal Medicine Specialist",
      "Preventive Medicine Specialist",
      "Geriatrician"
    ]
  },
  {
    id: "medical",
    label: "MEDICAL SPECIALTIES",
    items: [
      "Cardiologist",
      "Neurologist",
      "Pulmonologist",
      "Gastroenterologist",
      "Nephrologist",
      "Endocrinologist",
      "Rheumatologist",
      "Hematologist",
      "Oncologist",
      "Infectious Disease Specialist",
      "Dermatologist",
      "Allergist / Immunologist"
    ]
  },
  {
    id: "surgical",
    label: "SURGICAL SPECIALTIES",
    items: [
      "General Surgeon",
      "Cardiothoracic Surgeon",
      "Neurosurgeon",
      "Orthopedic Surgeon",
      "Plastic Surgeon",
      "Vascular Surgeon",
      "Urologist",
      "ENT Surgeon",
      "Surgical Oncologist"
    ]
  },
  {
    id: "other",
    label: "OTHER SPECIALTIES",
    items: [
      "Pediatrician",
      "Neonatologist",
      "Gynecologist",
      "Obstetrician",
      "Psychiatrist",
      "Psychologist",
      "Ophthalmologist",
      "ENT Specialist",
      "Dentist",
      "Anesthesiologist",
      "Radiologist",
      "Pathologist",
      "Emergency Medicine Specialist",
      "Critical Care / Intensivist",
      "Pain Management Specialist",
      "Physical Medicine and Rehabilitation Specialist",
      "Sports Medicine Specialist",
      "Palliative Care Specialist",
      "Sleep Medicine Specialist"
    ]
  }
];

export const SPECIALIZATIONS_FLAT = [];
export const SPECIALIZATION_MAP = new Map();

{
  let order = 1;
  for (const cat of SPECIALIZATION_CATEGORIES) {
    for (const name of cat.items) {
      const id = `spec_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")}`;
      const entry = {
        id,
        name,
        categoryId: cat.id,
        categoryLabel: cat.label,
        sortOrder: order++
      };
      SPECIALIZATIONS_FLAT.push(entry);
      SPECIALIZATION_MAP.set(name.toLowerCase(), entry);
    }
  }
}

const SPECIALIZATION_ALIASES = new Map([
  ["general medicine", "General Physician"],
  ["primary care", "General Physician"],
  ["internal medicine", "Internal Medicine Specialist"],
  ["internal medicine & primary care", "Internal Medicine Specialist"],
  ["family medicine", "Family Medicine Specialist"],
  ["preventive medicine", "Preventive Medicine Specialist"],
  ["geriatrics", "Geriatrician"],
  ["cardiology", "Cardiologist"],
  ["neurology", "Neurologist"],
  ["pulmonology", "Pulmonologist"],
  ["pulmonology & neurology", "Pulmonologist"],
  ["gastroenterology", "Gastroenterologist"],
  ["nephrology", "Nephrologist"],
  ["endocrinology", "Endocrinologist"],
  ["rheumatology", "Rheumatologist"],
  ["hematology", "Hematologist"],
  ["oncology", "Oncologist"],
  ["infectious disease", "Infectious Disease Specialist"],
  ["dermatology", "Dermatologist"],
  ["allergy", "Allergist / Immunologist"],
  ["allergist", "Allergist / Immunologist"],
  ["immunology", "Allergist / Immunologist"],
  ["general surgery", "General Surgeon"],
  ["cardiothoracic surgery", "Cardiothoracic Surgeon"],
  ["neurosurgery", "Neurosurgeon"],
  ["orthopedics", "Orthopedic Surgeon"],
  ["orthopaedic surgeon", "Orthopedic Surgeon"],
  ["plastic surgery", "Plastic Surgeon"],
  ["vascular surgery", "Vascular Surgeon"],
  ["urology", "Urologist"],
  ["ent", "ENT Specialist"],
  ["otolaryngology", "ENT Specialist"],
  ["pediatrics", "Pediatrician"],
  ["neonatology", "Neonatologist"],
  ["gynecology", "Gynecologist"],
  ["obstetrics", "Obstetrician"],
  ["psychiatry", "Psychiatrist"],
  ["psychology", "Psychologist"],
  ["ophthalmology", "Ophthalmologist"],
  ["dental", "Dentist"],
  ["anesthesiology", "Anesthesiologist"],
  ["radiology", "Radiologist"],
  ["pathology", "Pathologist"],
  ["emergency medicine", "Emergency Medicine Specialist"],
  ["critical care", "Critical Care / Intensivist"],
  ["intensivist", "Critical Care / Intensivist"],
  ["pain management", "Pain Management Specialist"],
  ["rehabilitation", "Physical Medicine and Rehabilitation Specialist"],
  ["pm&r", "Physical Medicine and Rehabilitation Specialist"],
  ["sports medicine", "Sports Medicine Specialist"],
  ["palliative care", "Palliative Care Specialist"],
  ["sleep medicine", "Sleep Medicine Specialist"]
]);

export function resolveSpecialization(inputName) {
  const raw = String(inputName || "").trim();
  if (!raw) return null;
  const direct = SPECIALIZATION_MAP.get(raw.toLowerCase());
  if (direct) return direct;
  const aliasTarget = SPECIALIZATION_ALIASES.get(raw.toLowerCase());
  if (aliasTarget) return SPECIALIZATION_MAP.get(aliasTarget.toLowerCase()) || null;
  return null;
}

export function normalizeDoctorSpecializations({ primarySpecialization, specialty, additionalSpecializations = [] } = {}) {
  const rawPrimary = String(primarySpecialization || specialty || "").trim();
  const resolvedPrimary = resolveSpecialization(rawPrimary);
  const additionalList = Array.isArray(additionalSpecializations)
    ? additionalSpecializations
    : typeof additionalSpecializations === "string"
    ? additionalSpecializations.split(",").map(s => s.trim()).filter(Boolean)
    : [];

  // Preserve dual-specialty legacy seeds like "Pulmonology & Neurology"
  if (rawPrimary.includes("&")) {
    const parts = rawPrimary.split("&").map(s => s.trim()).filter(Boolean);
    for (const part of parts.slice(1)) {
      const r = resolveSpecialization(part);
      if (r) additionalList.push(r.name);
    }
  }
  if (/primary care/i.test(rawPrimary) && resolvedPrimary?.name !== "General Physician") {
    additionalList.push("General Physician");
  }

  const normalizedPrimary = resolvedPrimary ? resolvedPrimary.name : rawPrimary || "General Physician";
  const categoryLabel = resolvedPrimary ? resolvedPrimary.categoryLabel : "PRIMARY CARE";

  const seen = new Set([normalizedPrimary.toLowerCase()]);
  const cleanAdditional = [];
  for (const item of additionalList) {
    const res = resolveSpecialization(item);
    const name = res ? res.name : String(item || "").trim();
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    cleanAdditional.push(name);
  }

  return {
    primarySpecialization: normalizedPrimary,
    primaryCategory: categoryLabel,
    isKnownCatalogPrimary: Boolean(resolvedPrimary),
    additionalSpecializations: cleanAdditional,
    allSpecializations: [normalizedPrimary, ...cleanAdditional]
  };
}

// Mapping from L3 disease IDs in knowledge.js to ranked suggested doctor specializations
export const DISEASE_SPECIALIZATION_MAP = {
  migraine: ["Neurologist", "General Physician", "Pain Management Specialist"],
  tension_headache: ["Neurologist", "General Physician", "Family Medicine Specialist"],
  stroke: ["Neurologist", "Emergency Medicine Specialist", "Neurosurgeon"],
  epilepsy: ["Neurologist", "Emergency Medicine Specialist", "Internal Medicine Specialist"],
  cold: ["General Physician", "ENT Specialist", "Family Medicine Specialist"],
  flu: ["General Physician", "Internal Medicine Specialist", "Infectious Disease Specialist"],
  covid19: ["Infectious Disease Specialist", "Pulmonologist", "Internal Medicine Specialist"],
  allergy: ["Allergist / Immunologist", "ENT Specialist", "General Physician"],
  pneumonia: ["Pulmonologist", "Internal Medicine Specialist", "Infectious Disease Specialist"],
  asthma: ["Pulmonologist", "Allergist / Immunologist", "General Physician"],
  gerd: ["Gastroenterologist", "Internal Medicine Specialist", "General Physician"],
  liver_disease: ["Gastroenterologist", "Internal Medicine Specialist", "General Surgeon"],
  diabetes: ["Endocrinologist", "Internal Medicine Specialist", "Family Medicine Specialist"],
  hypertension: ["Cardiologist", "Internal Medicine Specialist", "General Physician"],
  heart_disease: ["Cardiologist", "Cardiothoracic Surgeon", "Emergency Medicine Specialist"],
  dengue: ["Infectious Disease Specialist", "Internal Medicine Specialist", "General Physician"],
  malaria: ["Infectious Disease Specialist", "Internal Medicine Specialist", "General Physician"],
  tuberculosis: ["Pulmonologist", "Infectious Disease Specialist", "Internal Medicine Specialist"],
  kidney_disease: ["Nephrologist", "Urologist", "Internal Medicine Specialist"],
  cancer_warning: ["Oncologist", "Surgical Oncologist", "Internal Medicine Specialist"],
  depression: ["Psychiatrist", "Psychologist", "Family Medicine Specialist"],
  arthritis: ["Rheumatologist", "Orthopedic Surgeon", "Physical Medicine and Rehabilitation Specialist"]
};

// Fallback symptom-level routing when no full L3 card dominates
export const SYMPTOM_SPECIALIZATION_MAP = {
  chest_pain: ["Cardiologist", "Emergency Medicine Specialist", "Pulmonologist"],
  palpitations: ["Cardiologist", "Internal Medicine Specialist"],
  shortness_of_breath: ["Pulmonologist", "Cardiologist", "Emergency Medicine Specialist"],
  wheezing: ["Pulmonologist", "Allergist / Immunologist"],
  chest_tightness: ["Pulmonologist", "Cardiologist"],
  sputum: ["Pulmonologist", "General Physician"],
  hemoptysis: ["Pulmonologist", "Infectious Disease Specialist"],
  headache: ["Neurologist", "General Physician"],
  throbbing: ["Neurologist", "Pain Management Specialist"],
  photophobia: ["Neurologist", "Ophthalmologist"],
  facial_droop: ["Neurologist", "Emergency Medicine Specialist"],
  arm_weakness: ["Neurologist", "Emergency Medicine Specialist"],
  slurred_speech: ["Neurologist", "Emergency Medicine Specialist"],
  seizure: ["Neurologist", "Emergency Medicine Specialist"],
  blurred_vision: ["Ophthalmologist", "Neurologist", "Endocrinologist"],
  retro_orbital_pain: ["Infectious Disease Specialist", "Ophthalmologist"],
  heartburn: ["Gastroenterologist", "General Physician"],
  abdominal_pain: ["Gastroenterologist", "General Surgeon"],
  jaundice: ["Gastroenterologist", "Internal Medicine Specialist"],
  excessive_thirst: ["Endocrinologist", "Internal Medicine Specialist"],
  frequent_urination: ["Endocrinologist", "Nephrologist", "Urologist"],
  edema: ["Nephrologist", "Cardiologist", "Internal Medicine Specialist"],
  rash: ["Dermatologist", "Allergist / Immunologist"],
  itching: ["Allergist / Immunologist", "Dermatologist"],
  sneezing: ["ENT Specialist", "Allergist / Immunologist"],
  congestion: ["ENT Specialist", "General Physician"],
  throat: ["ENT Specialist", "General Physician"],
  depressed_mood: ["Psychiatrist", "Psychologist"],
  anhedonia: ["Psychiatrist", "Psychologist"],
  joint_pain: ["Rheumatologist", "Orthopedic Surgeon"],
  joint_swelling: ["Rheumatologist", "Orthopedic Surgeon"],
  morning_stiffness: ["Rheumatologist", "Physical Medicine and Rehabilitation Specialist"],
  persistent_lump: ["Oncologist", "General Surgeon", "Surgical Oncologist"],
  fever: ["General Physician", "Infectious Disease Specialist"],
  chills: ["General Physician", "Infectious Disease Specialist"],
  night_sweats: ["Infectious Disease Specialist", "Pulmonologist"],
  weight_loss: ["Internal Medicine Specialist", "Oncologist"]
};

const CATEGORY_SPECIALIZATION_MAP = {
  cat_cardio: ["Cardiologist", "Internal Medicine Specialist"],
  cat_resp: ["Pulmonologist", "ENT Specialist", "General Physician"],
  cat_neuro: ["Neurologist", "General Physician"],
  cat_gi: ["Gastroenterologist", "General Physician"],
  cat_endo: ["Endocrinologist", "Internal Medicine Specialist"],
  cat_renal: ["Nephrologist", "Urologist"],
  cat_mental: ["Psychiatrist", "Psychologist"],
  cat_musculo: ["Orthopedic Surgeon", "Rheumatologist"],
  cat_oncology: ["Oncologist", "Surgical Oncologist"],
  cat_allergy: ["Allergist / Immunologist", "Dermatologist"],
  cat_infectious: ["Infectious Disease Specialist", "General Physician"],
  cat_sensory_skin: ["Ophthalmologist", "Dermatologist"],
  cat_general: ["General Physician", "Internal Medicine Specialist"]
};

export function recommendSpecializationsForAnalysis(analysisResult = {}) {
  const scores = new Map();
  const basisReasons = [];

  const addWeight = (specName, weight) => {
    const resolved = resolveSpecialization(specName);
    const key = resolved ? resolved.name : specName;
    if (!key) return;
    scores.set(key, (scores.get(key) || 0) + weight);
  };

  const evidence = Array.isArray(analysisResult.evidence) ? analysisResult.evidence : [];
  evidence.forEach((ev, idx) => {
    const mapped = DISEASE_SPECIALIZATION_MAP[ev.id] || CATEGORY_SPECIALIZATION_MAP[ev.l1Id] || [];
    const rankMultiplier = idx === 0 ? 3 : idx === 1 ? 1.8 : 1.1;
    const baseScore = Math.max(1, Number(ev.score || 1));
    mapped.forEach((spec, pos) => {
      const posFactor = pos === 0 ? 1.0 : pos === 1 ? 0.55 : 0.3;
      addWeight(spec, baseScore * rankMultiplier * posFactor);
    });
    if (idx === 0 && mapped.length) {
      basisReasons.push(`${ev.title || ev.id}`);
    }
  });

  const positiveKeys = Array.isArray(analysisResult.positiveFindings)
    ? analysisResult.positiveFindings.map(f => f.key)
    : (analysisResult.observations || []).filter(o => o.status === "reported").map(o => o.key);

  for (const key of positiveKeys) {
    const mapped = SYMPTOM_SPECIALIZATION_MAP[key] || [];
    mapped.forEach((spec, pos) => {
      addWeight(spec, pos === 0 ? 1.1 : 0.45);
    });
  }

  // Urgent neurological / cardiopulmonary red-flag boost for Emergency routing visibility
  const urgentRedFlags = ["facial_droop", "arm_weakness", "slurred_speech", "seizure", "hemoptysis"];
  if (positiveKeys.some(k => urgentRedFlags.includes(k))) {
    addWeight("Emergency Medicine Specialist", 2.2);
  }

  if (scores.size === 0) {
    addWeight("General Physician", 2.0);
    addWeight("Internal Medicine Specialist", 1.5);
    addWeight("Family Medicine Specialist", 1.0);
  }

  const ranked = [...scores.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 3)
    .map(([name, score]) => {
      const meta = resolveSpecialization(name);
      return {
        name,
        categoryLabel: meta?.categoryLabel || "PRIMARY CARE",
        relevanceScore: Number(score.toFixed(2))
      };
    });

  const primary = ranked[0] || { name: "General Physician", categoryLabel: "PRIMARY CARE", relevanceScore: 1 };
  const basisText = basisReasons.length
    ? `Based on educational matching (${basisReasons.join(", ")}) and reported clinical features`
    : "Based on the submitted symptom profile";

  return {
    primarySpecialization: primary.name,
    primaryCategory: primary.categoryLabel,
    suggestedSpecializations: ranked,
    rationale: `${basisText}, consultation with a ${primary.name} is suggested for workflow assignment. This routing suggestion is educational and does not confirm any diagnosis.`,
    isConfirmedDiagnosis: false
  };
}
