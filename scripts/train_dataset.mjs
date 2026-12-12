import { createReadStream, mkdirSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

const DEFAULT_CSV =
  "C:/Users/HP/.gemini/antigravity/brain/17240fa2-04f0-4e13-b3bf-3f11b0881c45/scratch/dataset_inspect/Final_Augmented_dataset_Diseases_and_Symptoms.csv";
const csvPath = process.argv[2] || DEFAULT_CSV;
const outDir = path.join(projectRoot, "backend", "model");
const outPath = path.join(outDir, "trained_disease_model.json");

// Canonical MedRAG+ symptom keys where dataset column names align directly
const CANONICAL_SYMPTOM_MAP = new Map([
  ["headache", "headache"],
  ["nausea", "nausea"],
  ["fever", "fever"],
  ["cough", "cough"],
  ["chills", "chills"],
  ["fatigue", "fatigue"],
  ["sneezing", "sneezing"],
  ["nasal congestion", "congestion"],
  ["sore throat", "throat"],
  ["shortness of breath", "shortness_of_breath"],
  ["wheezing", "wheezing"],
  ["chest tightness", "chest_tightness"],
  ["vomiting", "vomiting"],
  ["heartburn", "heartburn"],
  ["dizziness", "dizziness"],
  ["excessive thirst", "excessive_thirst"],
  ["frequent urination", "frequent_urination"],
  ["diminished vision", "blurred_vision"],
  ["skin rash", "rash"],
  ["pain in eye", "retro_orbital_pain"],
  ["joint pain", "joint_pain"],
  ["palpitations", "palpitations"],
  ["seizures", "seizure"],
  ["slurring words", "slurred_speech"],
  ["jaundice", "jaundice"],
  ["joint swelling", "joint_swelling"]
]);

// Map dataset disease names to curated MedRAG+ card IDs where they represent the same entity
const CURATED_DISEASE_ALIAS = new Map([
  ["migraine", "migraine"],
  ["common cold", "cold"],
  ["influenza", "flu"],
  ["allergic rhinitis", "allergy"],
  ["allergy", "allergy"],
  ["tension headache", "tension_headache"],
  ["pneumonia", "pneumonia"],
  ["asthma", "asthma"],
  ["gastroesophageal reflux disease (gerd)", "gerd"],
  ["gastritis", "gerd"],
  ["diabetes", "diabetes"],
  ["type 2 diabetes", "diabetes"],
  ["hypertension", "hypertension"],
  ["hypertensive heart disease", "hypertension"],
  ["dengue fever", "dengue"],
  ["malaria", "malaria"],
  ["tuberculosis", "tuberculosis"],
  ["covid-19", "covid19"],
  ["coronary atherosclerosis", "heart_disease"],
  ["ischemic heart disease", "heart_disease"],
  ["heart failure", "heart_disease"],
  ["chronic kidney disease", "kidney_disease"],
  ["depression", "depression"],
  ["rheumatoid arthritis", "arthritis"],
  ["osteoarthritis", "arthritis"],
  ["arthritis of the hip", "arthritis"]
]);

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

function titleCase(str) {
  return str.replace(/\b([a-z])/g, (_, ch) => ch.toUpperCase());
}

function inferL1Category(diseaseName, topSymptomNames) {
  const text = `${diseaseName} ${topSymptomNames.join(" ")}`.toLowerCase();
  if (/(heart|cardiac|arrhythmia|angina|coronary|hypertens|vascular|aneurysm|thromb|embol|pericard|endocard|atrial|ventricular|valve|palpitation)/.test(text)) {
    return { l1Id: "cat_cardio", l2Id: "sub_cardio_ds", category: "Cardiovascular" };
  }
  if (/(asthma|pneumonia|bronch|lung|pulmon|respirat|copd|sinus|rhinitis|laryng|pharyng|trache|pleur|apnea|cough|croup|tonsill|nasal|ear|otitis|mastoid|throat)/.test(text)) {
    return { l1Id: "cat_resp", l2Id: "sub_resp_ds", category: "Respiratory & ENT" };
  }
  if (/(migraine|headache|seizure|epilep|stroke|neuro|nerve|palsy|parkinson|alzheimer|dementia|sclerosis|mening|encephal|vertigo|concussion|carpal|sciatica|neuropath)/.test(text)) {
    return { l1Id: "cat_neuro", l2Id: "sub_neuro_ds", category: "Neurology" };
  }
  if (/(stomach|gastr|gerd|reflux|ulcer|bowel|colon|colitis|crohn|liver|hepat|gall|pancrea|appendic|hernia|divertic|celiac|esophag|diarrhea|constipat|hemorrhoid|biliary)/.test(text)) {
    return { l1Id: "cat_gi", l2Id: "sub_gi_ds", category: "Gastrointestinal" };
  }
  if (/(diabet|thyroid|adrenal|pituitary|hormone|metabol|gout|hyperlipid|obesity|hypoglyc|cushing|pcos)/.test(text)) {
    return { l1Id: "cat_endo", l2Id: "sub_endo_ds", category: "Endocrine & Metabolic" };
  }
  if (/(kidney|renal|urinary|bladder|cystitis|prostat|urethr|nephr|pelvic|vagin|vulv|ovarian|uter|cervic|testic|erectile|pregnan|endometrio|menstru)/.test(text)) {
    return { l1Id: "cat_renal", l2Id: "sub_renal_ds", category: "Renal & Genitourinary" };
  }
  if (/(depress|anxiety|panic|bipolar|schizo|adhd|autism|ptsd|obsessive|eating|insomnia|psych|substance|alcohol|drug)/.test(text)) {
    return { l1Id: "cat_mental", l2Id: "sub_mental_ds", category: "Mental Health" };
  }
  if (/(arthrit|fracture|sprain|strain|tendon|bursit|scoliosis|spondyl|disc|osteop|gout|myalg|fibromy|carpal|dislocation|bone|joint|muscle|knee|shoulder|back pain)/.test(text)) {
    return { l1Id: "cat_musculo", l2Id: "sub_musculo_ds", category: "Musculoskeletal" };
  }
  if (/(cancer|carcinoma|sarcoma|lymphoma|leukemia|melanoma|tumor|neoplasm|myeloma|malignan)/.test(text)) {
    return { l1Id: "cat_oncology", l2Id: "sub_oncology_ds", category: "Oncology" };
  }
  if (/(allergy|allergic|anaphyl|urticaria|eczema|dermat|psoriasis|lupus|autoimmune|immun)/.test(text)) {
    return { l1Id: "cat_allergy", l2Id: "sub_allergy_ds", category: "Allergy & Dermatology" };
  }
  if (/(infect|viral|bacter|fungal|malaria|dengue|tubercul|sepsis|abscess|cellulitis|herpes|hiv|hepatitis|influenza|typhoid|lyme|parasit|candida)/.test(text)) {
    return { l1Id: "cat_infectious", l2Id: "sub_infectious_ds", category: "Infectious Disease" };
  }
  if (/(eye|glaucoma|cataract|conjunctiv|retina|macular|cornea|astigmatism|myopia|blephar|skin|acne|rash|alopecia|nail|burn|wound)/.test(text)) {
    return { l1Id: "cat_sensory_skin", l2Id: "sub_sensory_skin_ds", category: "Ophthalmology & Dermatology" };
  }
  return { l1Id: "cat_general", l2Id: "sub_general_ds", category: "General Clinical" };
}

function buildTrainedStats(records, numSymptoms) {
  const diseaseMap = new Map();
  const symptomDocFreq = new Float64Array(numSymptoms);

  for (const rec of records) {
    let d = diseaseMap.get(rec.disease);
    if (!d) {
      d = { name: rec.disease, count: 0, symCounts: new Float64Array(numSymptoms) };
      diseaseMap.set(rec.disease, d);
    }
    d.count++;
    for (const sIdx of rec.active) {
      d.symCounts[sIdx]++;
    }
  }

  const numDiseases = diseaseMap.size;
  for (const d of diseaseMap.values()) {
    for (let i = 0; i < numSymptoms; i++) {
      if (d.symCounts[i] > 0) symptomDocFreq[i]++;
    }
  }

  const idf = new Float64Array(numSymptoms);
  for (let i = 0; i < numSymptoms; i++) {
    idf[i] = Math.log(1 + numDiseases / (symptomDocFreq[i] || 1));
  }

  const totalCases = records.length;
  const models = [];
  for (const d of diseaseMap.values()) {
    const entries = [];
    const alpha = 0.5;
    for (let i = 0; i < numSymptoms; i++) {
      const c = d.symCounts[i];
      if (c <= 0) continue;
      const prob = (c + alpha) / (d.count + 2 * alpha);
      const lift = prob * idf[i];
      entries.push({ sIdx: i, prob, lift, count: c });
    }
    entries.sort((a, b) => b.lift - a.lift);
    models.push({
      name: d.name,
      count: d.count,
      priorLog: Math.log((d.count + 1) / (totalCases + numDiseases)),
      symCounts: d.symCounts,
      entries
    });
  }

  // Inverted index from symptomIdx -> list of { diseaseIdx, prob, weight }
  const inverted = Array.from({ length: numSymptoms }, () => []);
  models.forEach((m, dIdx) => {
    const alpha = 0.5;
    for (let i = 0; i < numSymptoms; i++) {
      const c = m.symCounts[i];
      if (c <= 0) continue;
      const prob = (c + alpha) / (m.count + 2 * alpha);
      // Score contribution combines specificity (IDF) and conditional likelihood
      const weight = idf[i] * (0.4 + 1.6 * prob) + 0.15 * Math.log(prob + 0.01);
      inverted[i].push({ dIdx, prob, weight });
    }
  });

  return { models, idf, inverted };
}

function predictTopK(activeIndices, deniedIndices, stats, k = 5) {
  const scores = new Float64Array(stats.models.length);
  const matchedCounts = new Uint16Array(stats.models.length);

  for (const sIdx of activeIndices) {
    for (const posting of stats.inverted[sIdx]) {
      scores[posting.dIdx] += posting.weight;
      matchedCounts[posting.dIdx]++;
    }
  }

  if (deniedIndices && deniedIndices.length) {
    for (const sIdx of deniedIndices) {
      for (const posting of stats.inverted[sIdx]) {
        if (matchedCounts[posting.dIdx] > 0) {
          scores[posting.dIdx] -= stats.idf[sIdx] * posting.prob * 0.85;
        }
      }
    }
  }

  const candidates = [];
  for (let dIdx = 0; dIdx < stats.models.length; dIdx++) {
    if (matchedCounts[dIdx] === 0) continue;
    // Slight prior regularization + coverage factor
    const m = stats.models[dIdx];
    const coverageBonus = matchedCounts[dIdx] / Math.max(1, activeIndices.length);
    const finalScore = scores[dIdx] + 0.06 * m.priorLog + 0.35 * coverageBonus;
    candidates.push({ dIdx, name: m.name, score: finalScore });
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates.slice(0, k);
}

async function main() {
  console.log("Reading dataset:", csvPath);
  const rl = createInterface({
    input: createReadStream(csvPath, { encoding: "utf8" }),
    crlfDelay: Infinity
  });

  let header = null;
  let symptomNames = [];
  const trainRecords = [];
  const valRecords = [];
  const allRecords = [];
  const diseaseSeenCount = new Map();

  for await (const line of rl) {
    if (!line.trim()) continue;
    if (!header) {
      header = line.split(",").map(s => s.trim());
      symptomNames = header.slice(1);
      continue;
    }
    const parts = line.split(",");
    const disease = parts[0].trim();
    const active = [];
    for (let i = 1; i < parts.length; i++) {
      if (parts[i] === "1") active.push(i - 1);
    }
    if (!active.length) continue;

    const rec = { disease, active };
    allRecords.push(rec);

    const n = (diseaseSeenCount.get(disease) || 0) + 1;
    diseaseSeenCount.set(disease, n);
    // Stratified 80/20 split: every 5th instance of a disease goes to validation
    if (n % 5 === 0) valRecords.push(rec);
    else trainRecords.push(rec);
  }

  console.log(`Parsed ${allRecords.length} non-empty rows, ${diseaseSeenCount.size} unique diseases, ${symptomNames.length} symptoms.`);
  console.log(`Split: train=${trainRecords.length}, validation=${valRecords.length}`);

  // 1. Evaluate on held-out 20% validation set
  const evalStats = buildTrainedStats(trainRecords, symptomNames.length);
  let top1 = 0;
  let top3 = 0;
  let top5 = 0;
  for (const rec of valRecords) {
    const preds = predictTopK(rec.active, [], evalStats, 5);
    const idx = preds.findIndex(p => p.name === rec.disease);
    if (idx === 0) top1++;
    if (idx >= 0 && idx < 3) top3++;
    if (idx >= 0 && idx < 5) top5++;
  }

  const valMetrics = {
    validationSamples: valRecords.length,
    top1Accuracy: Number(((top1 / Math.max(1, valRecords.length)) * 100).toFixed(2)),
    top3Recall: Number(((top3 / Math.max(1, valRecords.length)) * 100).toFixed(2)),
    top5Recall: Number(((top5 / Math.max(1, valRecords.length)) * 100).toFixed(2))
  };
  console.log("Validation Metrics:", valMetrics);

  // 2. Train final production model on 100% of rows
  const fullStats = buildTrainedStats(allRecords, symptomNames.length);

  const symptomsOut = symptomNames.map((name, idx) => {
    const key = CANONICAL_SYMPTOM_MAP.get(name.toLowerCase()) || `ds_${slugify(name)}`;
    return {
      idx,
      key,
      name,
      label: name,
      idf: Number(fullStats.idf[idx].toFixed(4))
    };
  });

  const diseasesOut = fullStats.models.map(m => {
    const lower = m.name.toLowerCase();
    const curatedId = CURATED_DISEASE_ALIAS.get(lower) || null;
    const id = curatedId || `ds_${slugify(m.name)}`;
    const topNames = m.entries.slice(0, 6).map(e => symptomNames[e.sIdx]);
    const tax = inferL1Category(m.name, topNames);

    // Keep top 28 sparse symptom probabilities per disease (covers >99% of signal cleanly)
    const sparseSymptoms = m.entries.slice(0, 28).map(e => [
      e.sIdx,
      Number(e.prob.toFixed(4)),
      Number(e.lift.toFixed(4))
    ]);

    return {
      id,
      rawName: m.name,
      title: titleCase(m.name),
      curatedId,
      l1Id: tax.l1Id,
      l2Id: tax.l2Id,
      category: tax.category,
      caseCount: m.count,
      priorLog: Number(m.priorLog.toFixed(4)),
      symptoms: sparseSymptoms
    };
  });

  mkdirSync(outDir, { recursive: true });
  const payload = {
    meta: {
      sourceFile: path.basename(csvPath),
      totalRows: allRecords.length,
      uniqueDiseases: diseasesOut.length,
      symptomCount: symptomsOut.length,
      ...valMetrics,
      trainedAt: new Date().toISOString()
    },
    symptoms: symptomsOut,
    diseases: diseasesOut
  };

  const formatted = [
    "{",
    `  "meta": ${JSON.stringify(payload.meta, null, 2).replace(/\n/g, "\n  ")},`,
    '  "symptoms": [',
    payload.symptoms.map(s => `    ${JSON.stringify(s)}`).join(",\n"),
    "  ],",
    '  "diseases": [',
    payload.diseases.map(d => `    ${JSON.stringify(d)}`).join(",\n"),
    "  ]",
    "}"
  ].join("\n") + "\n";

  writeFileSync(outPath, formatted);
  console.log(`Saved trained model to ${outPath} (${(Buffer.byteLength(formatted) / (1024 * 1024)).toFixed(2)} MB)`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
