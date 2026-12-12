import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MODEL_PATH = path.join(__dirname, "model", "trained_disease_model.json");

let loadedModel = null;
if (existsSync(MODEL_PATH)) {
  try {
    loadedModel = JSON.parse(readFileSync(MODEL_PATH, "utf8"));
  } catch {
    loadedModel = null;
  }
}

export const TRAINED_MODEL_META = loadedModel?.meta || null;

// Build symptom lookup maps and inverted index for O(active_symptoms) scoring across all 773 diseases
export const DATASET_FEATURES = {};
export const DATASET_LABELS = {};

const keyToSymptomIndices = new Map();
const symptomList = loadedModel?.symptoms || [];
const diseaseList = loadedModel?.diseases || [];
const invertedIndex = Array.from({ length: symptomList.length }, () => []);

for (const s of symptomList) {
  if (!DATASET_FEATURES[s.key]) DATASET_FEATURES[s.key] = [];
  if (!DATASET_FEATURES[s.key].includes(s.name)) DATASET_FEATURES[s.key].push(s.name);
  if (!DATASET_LABELS[s.key]) DATASET_LABELS[s.key] = s.label;

  if (!keyToSymptomIndices.has(s.key)) keyToSymptomIndices.set(s.key, []);
  keyToSymptomIndices.get(s.key).push(s.idx);
}

diseaseList.forEach((d, dIdx) => {
  for (const [sIdx, prob] of d.symptoms) {
    const sym = symptomList[sIdx];
    if (!sym) continue;
    const weight = sym.idf * (0.4 + 1.6 * prob) + 0.15 * Math.log(prob + 0.01);
    invertedIndex[sIdx].push({ dIdx, prob, weight });
  }
});

export const DATASET_L1_MAP = {
  cat_neuro: { id: "cat_neuro", label: "Neurological Disorders", label_te: "నాడీ సంబంధిత వ్యాధులు" },
  cat_resp: { id: "cat_resp", label: "Respiratory & ENT Disorders", label_te: "శ్వాసకోశ & ENT వ్యాధులు" },
  cat_allergy: { id: "cat_allergy", label: "Allergic & Dermatologic Disorders", label_te: "అలెర్జీ & చర్మ వ్యాధులు" },
  cat_gi: { id: "cat_gi", label: "Gastrointestinal Disorders", label_te: "జీర్ణాశయ వ్యాధులు" },
  cat_endo: { id: "cat_endo", label: "Endocrine & Metabolic Disorders", label_te: "ఎండోక్రైన్ & మెటబాలిక్ వ్యాధులు" },
  cat_cardio: { id: "cat_cardio", label: "Cardiovascular Disorders", label_te: "హృదయ సంబంధిత వ్యాధులు" },
  cat_infectious: { id: "cat_infectious", label: "Infectious Diseases", label_te: "అంటు వ్యాధులు" },
  cat_renal: { id: "cat_renal", label: "Renal & Genitourinary Disorders", label_te: "మూత్రపిండ & యూరినరీ వ్యాధులు" },
  cat_oncology: { id: "cat_oncology", label: "Oncology & Hematology", label_te: "ఆంకాలజీ & రక్త సంబంధిత వ్యాధులు" },
  cat_mental: { id: "cat_mental", label: "Mental & Behavioral Health", label_te: "మానసిక ఆరోగ్య సమస్యలు" },
  cat_musculo: { id: "cat_musculo", label: "Musculoskeletal Disorders", label_te: "కీళ్ళు & కండరాల వ్యాధులు" },
  cat_sensory_skin: { id: "cat_sensory_skin", label: "Ophthalmology & Skin Conditions", label_te: "కంటి & చర్మ సంబంధిత వ్యాధులు" },
  cat_general: { id: "cat_general", label: "General Clinical Conditions", label_te: "సాధారణ క్లినికల్ వ్యాధులు" }
};

export const DATASET_L2_MAP = {
  sub_cardio_ds: { id: "sub_cardio_ds", parentId: "cat_cardio", label: "Cardiovascular Clinical Patterns", label_te: "హృదయ సంబంధిత నమూనాలు" },
  sub_resp_ds: { id: "sub_resp_ds", parentId: "cat_resp", label: "Respiratory & ENT Conditions", label_te: "శ్వాసకోశ & ENT పరిస్థితులు" },
  sub_neuro_ds: { id: "sub_neuro_ds", parentId: "cat_neuro", label: "Neurological Syndromes", label_te: "నాడీ సంబంధిత సిండ్రోమ్స్" },
  sub_gi_ds: { id: "sub_gi_ds", parentId: "cat_gi", label: "Gastrointestinal & Hepatobiliary", label_te: "జీర్ణాశయ & కాలేయ వ్యాధులు" },
  sub_endo_ds: { id: "sub_endo_ds", parentId: "cat_endo", label: "Endocrine & Metabolic Syndromes", label_te: "ఎండోక్రైన్ & మెటబాలిక్ పరిస్థితులు" },
  sub_renal_ds: { id: "sub_renal_ds", parentId: "cat_renal", label: "Renal, Urinary & Pelvic Conditions", label_te: "మూత్రపిండ & యూరినరీ పరిస్థితులు" },
  sub_mental_ds: { id: "sub_mental_ds", parentId: "cat_mental", label: "Psychiatric & Behavioral Conditions", label_te: "మానసిక & ప్రవర్తన పరిస్థితులు" },
  sub_musculo_ds: { id: "sub_musculo_ds", parentId: "cat_musculo", label: "Musculoskeletal & Joint Conditions", label_te: "కీళ్ళు & ఎముకల పరిస్థితులు" },
  sub_oncology_ds: { id: "sub_oncology_ds", parentId: "cat_oncology", label: "Oncologic & Hematologic Entities", label_te: "క్యాన్సర్ & రక్త పరిస్థితులు" },
  sub_allergy_ds: { id: "sub_allergy_ds", parentId: "cat_allergy", label: "Allergic & Immune Conditions", label_te: "అలెర్జీ & రోగనిరోధక పరిస్థితులు" },
  sub_infectious_ds: { id: "sub_infectious_ds", parentId: "cat_infectious", label: "Infectious Etiologies", label_te: "ఇన్ఫెక్షన్ పరిస్థితులు" },
  sub_sensory_skin_ds: { id: "sub_sensory_skin_ds", parentId: "cat_sensory_skin", label: "Ocular & Dermatologic Conditions", label_te: "కంటి & చర్మ పరిస్థితులు" },
  sub_general_ds: { id: "sub_general_ds", parentId: "cat_general", label: "General Clinical Entities", label_te: "సాధారణ క్లినికల్ పరిస్థితులు" }
};

/**
 * Score all trained diseases against observed positive & denied symptom keys.
 * Returns top ranked dataset disease candidates compatible with MedRAG+ evidence cards.
 */
export function scoreTrainedDiseases(positiveKeys, deniedKeys, topN = 6) {
  if (!diseaseList.length || !positiveKeys.size) return [];

  const activeIndices = [];
  for (const k of positiveKeys) {
    const idxs = keyToSymptomIndices.get(k);
    if (idxs) activeIndices.push(...idxs);
  }
  if (!activeIndices.length) return [];

  const deniedIndices = [];
  for (const k of deniedKeys || []) {
    const idxs = keyToSymptomIndices.get(k);
    if (idxs) deniedIndices.push(...idxs);
  }

  const scores = new Float64Array(diseaseList.length);
  const matchedCounts = new Uint16Array(diseaseList.length);
  const matchedKeysPerDisease = new Map();

  for (const sIdx of activeIndices) {
    const sKey = symptomList[sIdx].key;
    for (const posting of invertedIndex[sIdx]) {
      scores[posting.dIdx] += posting.weight;
      let set = matchedKeysPerDisease.get(posting.dIdx);
      if (!set) {
        set = new Set();
        matchedKeysPerDisease.set(posting.dIdx, set);
      }
      if (!set.has(sKey)) {
        set.add(sKey);
        matchedCounts[posting.dIdx]++;
      }
    }
  }

  for (const sIdx of deniedIndices) {
    for (const posting of invertedIndex[sIdx]) {
      if (matchedCounts[posting.dIdx] > 0) {
        scores[posting.dIdx] -= symptomList[sIdx].idf * posting.prob * 0.85;
      }
    }
  }

  const candidates = [];
  for (let dIdx = 0; dIdx < diseaseList.length; dIdx++) {
    const mCount = matchedCounts[dIdx];
    if (mCount === 0) continue;
    const d = diseaseList[dIdx];
    const coverageBonus = mCount / Math.max(1, positiveKeys.size);
    const rawScore = scores[dIdx] + 0.25 * d.priorLog + 0.45 * coverageBonus;
    // Scale onto MedRAG+ curated card score range (~1.2–1.8 per strong symptom match)
    const score = Math.max(0.1, rawScore * 0.42);

    // Top defining symptoms for L4 Knowledge Graph edges & follow-up questions
    const topEdges = d.symptoms
      .slice(0, 6)
      .map(([idx]) => symptomList[idx]?.key)
      .filter(Boolean);
    const matchedList = [...matchedKeysPerDisease.get(dIdx)];
    const edgeSet = [...new Set([...matchedList, ...topEdges])].slice(0, 7);

    candidates.push({
      id: d.id,
      curatedId: d.curatedId,
      title: d.title,
      category: d.category,
      l1Id: d.l1Id,
      l2Id: d.l2Id,
      caseCount: d.caseCount,
      edges: edgeSet,
      matched: matchedList,
      score: Number(score.toFixed(3)),
      topSymptomNames: d.symptoms
        .slice(0, 5)
        .map(([idx]) => symptomList[idx]?.name)
        .filter(Boolean)
    });
  }

  candidates.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return candidates.slice(0, topN);
}
