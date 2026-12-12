import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../reasoning.js";
import { TRAINED_MODEL_META } from "../trainedModel.js";

test("Trained 773-disease model is loaded and surfaces dataset conditions with 4-level KG", () => {
  assert.ok(TRAINED_MODEL_META);
  assert.equal(TRAINED_MODEL_META.uniqueDiseases, 773);
  assert.equal(TRAINED_MODEL_META.symptomCount, 382);
  assert.equal(TRAINED_MODEL_META.totalRows, 246945);

  const panicResult = analyze([
    {
      kind: "Text",
      text: "Experiencing anxiety and nervousness, palpitations, irregular heartbeat, breathing fast, insomnia, and chest tightness."
    }
  ]);

  assert.ok(panicResult.evidence.length > 0);
  assert.ok(panicResult.evidence.some(e => e.id === "ds_panic_disorder"));
  assert.ok(panicResult.graph.nodes.some(n => n.level === "L1"));
  assert.ok(panicResult.graph.nodes.some(n => n.level === "L2"));
  assert.ok(panicResult.graph.nodes.some(n => n.level === "L3" && n.id === "ds_panic_disorder"));
  assert.ok(panicResult.graph.nodes.some(n => n.level === "L4"));
  assert.ok(panicResult.questions.length > 0);

  const urinaryResult = analyze([
    {
      kind: "Text",
      text: "Painful urination, frequent urination, blood in urine, involuntary urination, side pain, and suprapubic pain."
    }
  ]);
  assert.ok(urinaryResult.evidence.length > 0);
  assert.ok(urinaryResult.evidence.some(e => e.l1Id === "cat_renal" && e.id.startsWith("ds_")));
});
