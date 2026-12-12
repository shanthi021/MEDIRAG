import { createReadStream, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

const DEFAULT_CSV =
  "C:/Users/HP/.gemini/antigravity/brain/17240fa2-04f0-4e13-b3bf-3f11b0881c45/scratch/dataset_inspect/Final_Augmented_dataset_Diseases_and_Symptoms.csv";
const csvPath = process.argv[2] || DEFAULT_CSV;
const modelPath = path.join(projectRoot, "backend", "model", "trained_disease_model.json");
const outDir = path.join(projectRoot, "training");

function titleCase(str) {
  return str.replace(/\b([a-z])/g, (_, ch) => ch.toUpperCase());
}

async function main() {
  const trained = JSON.parse(readFileSync(modelPath, "utf8"));
  const diseaseLookup = new Map(trained.diseases.map(d => [d.rawName.toLowerCase(), d]));
  const symNames = trained.symptoms.map(s => s.name);

  const rl = createInterface({
    input: createReadStream(csvPath, { encoding: "utf8" }),
    crlfDelay: Infinity
  });

  let header = null;
  const seenPerDisease = new Map();
  const trainCountPerDisease = new Map();
  const valCountPerDisease = new Map();
  const trainRows = [];
  const valRows = [];
  const MAX_TRAIN_PER_DISEASE = 8;
  const MAX_VAL_PER_DISEASE = 2;

  for await (const line of rl) {
    if (!line.trim()) continue;
    if (!header) {
      header = line.split(",");
      continue;
    }
    const parts = line.split(",");
    const disease = parts[0].trim();
    const active = [];
    for (let i = 1; i < parts.length; i++) {
      if (parts[i] === "1") active.push(symNames[i - 1]);
    }
    if (active.length < 2) continue;

    const count = (seenPerDisease.get(disease) || 0) + 1;
    seenPerDisease.set(disease, count);

    const dMeta = diseaseLookup.get(disease.toLowerCase());
    if (!dMeta) continue;

    // Pick one unmentioned characteristic symptom from the disease profile as follow-up target
    const topSymptoms = dMeta.symptoms.slice(0, 6).map(([idx]) => symNames[idx]);
    const unmentioned = topSymptoms.find(s => !active.includes(s));

    const systemPrompt =
      "You are MedRAG+, an educational healthcare decision-support assistant. Only use provided symptoms and context, never claim a confirmed diagnosis, never prescribe medications, and suggest at most one relevant follow-up symptom to check.";
    const userPrompt = `Reported symptoms: ${active.join(", ")}.\nKnowledge Graph category: ${dMeta.category}.\nDataset candidate: ${titleCase(disease)} (key dataset symptoms: ${topSymptoms.join(", ")}).\nSummarize educational possibilities concisely in 2-3 sentences.`;

    const followUp = unmentioned
      ? ` As a follow-up, asking whether ${unmentioned} is also present would help clarify this pattern.`
      : "";
    const assistantReply = `Based on the reported symptoms (${active.slice(0, 5).join(", ")}), ${titleCase(disease)} (${dMeta.category}) is an educational possibility to discuss with a qualified clinician.${followUp} This summary is for educational decision support only and is not a confirmed medical diagnosis.`;

    const sample = JSON.stringify({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
        { role: "assistant", content: assistantReply }
      ]
    });

    const vCount = valCountPerDisease.get(disease) || 0;
    const tCount = trainCountPerDisease.get(disease) || 0;
    if (count % 5 === 0 && vCount < MAX_VAL_PER_DISEASE) {
      valCountPerDisease.set(disease, vCount + 1);
      valRows.push(sample);
    } else if (tCount < MAX_TRAIN_PER_DISEASE) {
      trainCountPerDisease.set(disease, tCount + 1);
      trainRows.push(sample);
    }
  }

  mkdirSync(outDir, { recursive: true });
  const trainPath = path.join(outDir, "medrag_finetune_train.jsonl");
  const valPath = path.join(outDir, "medrag_finetune_val.jsonl");
  writeFileSync(trainPath, trainRows.join("\n") + "\n");
  writeFileSync(valPath, valRows.join("\n") + "\n");
  console.log(`Generated ${trainRows.length} training examples -> ${trainPath}`);
  console.log(`Generated ${valRows.length} validation examples -> ${valPath}`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
