import {
  cards,
  features,
  labels,
  l1Categories,
  l2Subcategories,
  graphAssociations,
  graphDifferentiators
} from "./knowledge.js";
import {
  DATASET_FEATURES,
  DATASET_LABELS,
  DATASET_L1_MAP,
  DATASET_L2_MAP,
  TRAINED_MODEL_META,
  scoreTrainedDiseases
} from "./trainedModel.js";
import { parseMedicalReport, detectLanguage } from "./reportParser.js";
import { getDisclaimer, getEngineName, getStatusLabel, normalizeLang } from "./i18n.js";
import { SYMPTOM_PACKS, getDiseaseTitle, getSymptomLabel, getUiPack } from "./locales.js";
import { recommendSpecializationsForAnalysis } from "./specializations.js";

const l1Map = { ...DATASET_L1_MAP, ...Object.fromEntries(l1Categories.map(c => [c.id, c])) };
const l2Map = { ...DATASET_L2_MAP, ...Object.fromEntries(l2Subcategories.map(s => [s.id, s])) };
const curatedCardMap = new Map(cards.map(c => [c.id, c]));

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function getAllFeatureTerms(key) {
  const set = new Set([...(features[key] || []), ...(DATASET_FEATURES[key] || [])]);
  for (const pack of Object.values(SYMPTOM_PACKS)) {
    if (pack[key]) set.add(pack[key]);
  }
  return [...set].map(s => s.trim()).filter(Boolean);
}

const ALL_FEATURE_KEYS = [...new Set([...Object.keys(features), ...Object.keys(DATASET_FEATURES)])];
const FEATURE_PATTERNS = ALL_FEATURE_KEYS.map(key => [key, buildTermPattern(getAllFeatureTerms(key))]);

function buildTermPattern(terms) {
  const asciiTerms = [];
  const unicodeTerms = [];
  for (const t of terms) {
    if (/^[a-z0-9\s\-]+$/i.test(t)) asciiTerms.push(escapeRegex(t));
    else unicodeTerms.push(escapeRegex(t));
  }
  const parts = [];
  if (asciiTerms.length) parts.push("\\b(?:" + asciiTerms.join("|") + ")\\b");
  if (unicodeTerms.length) parts.push("(?:" + unicodeTerms.join("|") + ")");
  return new RegExp(parts.join("|"), "ig");
}

function assertion(prefix, suffix) {
  const scope = prefix.split(/\b(?:but|however|although|with|pero|mais|aber|ma|اما|но)\b|(?:కానీ|అయితే|लेकिन|ஆனால்)/i).at(-1);
  if (/\b(?:family history of|mother has|father has)\b/i.test(scope) || /(?:కుటుంబ చరిత్ర|తల్లికి|తండ్రికి|पारिवारिक इतिहास)/.test(scope)) {
    return "family history";
  }
  if (/\b(?:history of|previously|last year)\b/i.test(scope) || /(?:గతంలో|పూర్వం|पिछला इतिहास)/.test(scope)) {
    return "historical";
  }
  if (
    /\b(?:no|denies|denied|without|negative for|not experiencing|no sign of|sin|sans|pas de|kein|keine|ohne|sem|não|senza|non|tidak|tanpa)\b/i.test(scope) ||
    /^\s*(?::|is|was)?\s*(?:absent|denied|negative)\b/i.test(suffix) ||
    /(?:لا|بدون|ليس|нет|без|无|没有)/.test(scope) ||
    /(?:లేదు|లేవు|కాదు|లేకపోవడం|नहीं|न|இல்லை|ಇಲ್ಲ|ഇല്ല|नाही|না|નથી|ਨਹੀਂ|ନାହିଁ|نہیں|ない|ません|없다|없음)/.test(suffix.slice(0, 36)) ||
    /(?:లేకుండా|రహితంగా|बिना|yok)/.test(scope + " " + suffix.slice(0, 24))
  ) {
    return "denied";
  }
  if (
    /\b(?:possibly|possible|uncertain|unsure|may have|suspected|might have|posiblemente|peut-être|vielleicht|forse)\b/i.test(scope) ||
    /(?:బహుశా|సందేహం|కావచ్చు|शायद|संभवतः|ربما|возможно|可能)/.test(scope + " " + suffix.slice(0, 24))
  ) {
    return "uncertain";
  }
  return "reported";
}

function featLabel(key, lang) {
  const lbl = getSymptomLabel(key, lang);
  if (lbl === key && DATASET_LABELS[key]) return DATASET_LABELS[key];
  return lbl;
}

function cardTitle(card, lang) {
  return getDiseaseTitle(card.id, lang, card.title);
}

function cardText(card, lang) {
  if (lang === "te") return card.text_te || card.text;
  return card.text;
}

function buildQuestion(key, kind, lang) {
  const lbl = featLabel(key, lang);
  if (lang === "te") {
    return kind === "conflict"
      ? `సమర్పించిన వివరాలలో "${lbl}" గురించి పరస్పర విరుద్ధమైన సమాచారం ఉంది. ఈ లక్షణం ప్రస్తుతం ఉందా లేదా?`
      : `ఈ సమస్య సమయంలో మీకు "${lbl}" ఉందా?`;
  }
  if (lang === "hi") {
    return kind === "conflict"
      ? `प्रस्तुत विवरणों में "${lbl}" के बारे में विरोधाभासी जानकारी है। क्या यह लक्षण अभी मौजूद है?`
      : `क्या इस दौरान आपको "${lbl}" की समस्या हुई?`;
  }
  if (lang === "es") {
    return kind === "conflict"
      ? `Las fuentes difieren sobre "${lbl}". ¿Cuál afirmación aplica?`
      : `¿Presentó "${lbl}" durante este episodio?`;
  }
  if (lang === "fr") {
    return kind === "conflict"
      ? `Les sources divergent à propos de "${lbl}". Quelle information s'applique ?`
      : `Avez-vous ressenti "${lbl}" durant cet épisode ?`;
  }
  if (lang === "de") {
    return kind === "conflict"
      ? `Die Angaben zu "${lbl}" widersprechen sich. Was trifft aktuell zu?`
      : `Trat "${lbl}" während dieser Beschwerden auf?`;
  }
  if (kind === "conflict") {
    return "The sources disagree about " + lbl + ". Which statement applies to this encounter?";
  }
  return "Was " + lbl + " present during this episode?";
}

function contextualFollowUp(matchedCardIds, positive, known, lang) {
  const extra = [];
  if ((matchedCardIds.includes("migraine") || matchedCardIds.includes("tension_headache")) && positive.has("headache")) {
    extra.push({
      question:
        lang === "te"
          ? "తలనొప్పి సాధారణంగా ఎంతసేపు ఉంటుంది మరియు దీనిని తగ్గించే లేదా పెంచే అంశాలు ఏమిటి?"
          : lang === "hi"
          ? "सिरदर्द आमतौर पर कितने समय तक रहता है और इसे क्या बढ़ाता या कम करता है?"
          : "How long do the headache episodes typically last, and what triggers or relieves them?",
      reason:
        lang === "te"
          ? "వ్యవధి, తీవ్రత మరియు ప్రేరేపక అంశాలు ప్రాథమిక తలనొప్పి రకాలను వేరు చేయడంలో సహాయపడతాయి."
          : "Duration, severity, and triggers help clinicians distinguish primary headache patterns.",
      featureKey: "headache_duration"
    });
  }
  if (matchedCardIds.includes("flu") || matchedCardIds.includes("pneumonia") || matchedCardIds.includes("cold")) {
    if (!known.has("shortness_of_breath") && (positive.has("cough") || positive.has("fever"))) {
      extra.push({
        question:
          lang === "te"
            ? "శ్వాస తీసుకోవడంలో ఇబ్బంది లేదా ఛాతీ నొప్పి ఉందా, మరియు లక్షణాలు ఎన్ని రోజులుగా ఉన్నాయి?"
            : lang === "hi"
            ? "क्या सांस लेने में तकलीफ या सीने में दर्द है, और लक्षण कितने दिनों से हैं?"
            : "Are you experiencing shortness of breath, chest pain while breathing, or how many days have symptoms lasted?",
        reason:
          lang === "te"
            ? "దిగువ శ్వాసకోశ లక్షణాలు మరియు వ్యవధిని స్పష్టం చేస్తుంది."
            : "Clarifies lower respiratory involvement and illness timeline.",
        featureKey: "shortness_of_breath"
      });
    }
  }
  return extra;
}

/**
 * Perform structured RAG + 4-level Knowledge Graph reasoning across multimodal sources.
 * Generates output in `options.language` across all supported languages.
 */
export function analyze(sources, options = {}) {
  const lang = normalizeLang(options.language);
  const activeLabels = Object.fromEntries(ALL_FEATURE_KEYS.map(k => [k, featLabel(k, lang)]));
  const pack = getUiPack(lang);
  const observations = [];
  const reportTextChunks = [];

  for (const src of sources) {
    const { kind, text } = src;
    if (!text || typeof text !== "string") continue;
    const srcLang = src.language || detectLanguage(text);
    if (kind === "Image" || /\b(?:bp|blood\s*pressure|fbs|rbs|glucose|hba1c|spo2|wbc|hb|hemoglobin|temp)\b/i.test(text)) {
      reportTextChunks.push(text);
    }

    for (const clause of text.split(/[.;!?\n।؟]+/).map(s => s.trim()).filter(Boolean)) {
      for (const [key, pattern] of FEATURE_PATTERNS) {
        pattern.lastIndex = 0;
        for (const match of clause.matchAll(pattern)) {
          const status = assertion(clause.slice(0, match.index), clause.slice(match.index + match[0].length));
          observations.push({
            key,
            label: featLabel(key, lang),
            source: kind,
            language: srcLang,
            quote: clause,
            status,
            statusLabel: getStatusLabel(status, lang)
          });
        }
      }
    }
  }

  const reportExplanation = parseMedicalReport(reportTextChunks.join("\n"), lang);

  const known = new Set(observations.map(o => o.key));
  const positive = new Set(observations.filter(o => o.status === "reported").map(o => o.key));
  const denied = new Set(observations.filter(o => o.status === "denied").map(o => o.key));
  const uncertain = new Set(observations.filter(o => o.status === "uncertain").map(o => o.key));
  const conflicts = [...positive].filter(k => denied.has(k));
  conflicts.forEach(k => positive.delete(k));

  const groupObservations = statusFilter => {
    const map = new Map();
    for (const o of observations) {
      if (!statusFilter(o)) continue;
      if (!map.has(o.key)) {
        map.set(o.key, {
          key: o.key,
          label: o.label,
          status: o.status,
          statusLabel: o.statusLabel,
          sources: new Set([o.source]),
          quotes: [o.quote]
        });
      } else {
        const entry = map.get(o.key);
        entry.sources.add(o.source);
        if (!entry.quotes.includes(o.quote)) entry.quotes.push(o.quote);
      }
    }
    return [...map.values()].map(e => ({ ...e, sources: [...e.sources] }));
  };

  const positiveFindings = groupObservations(o => o.status === "reported" && !conflicts.includes(o.key));
  const negativeFindings = groupObservations(o => o.status === "denied" && !conflicts.includes(o.key));
  const uncertainFindings = groupObservations(o => o.status === "uncertain");
  const historyFindings = groupObservations(o => o.status === "family history" || o.status === "historical");
  const conflictDetails = conflicts.map(key => ({
    key,
    label: featLabel(key, lang),
    positiveSources: [...new Set(observations.filter(o => o.key === key && o.status === "reported").map(o => o.source))],
    deniedSources: [...new Set(observations.filter(o => o.key === key && o.status === "denied").map(o => o.source))]
  }));

  // 4-Level Knowledge Graph scoring & RAG retrieval (curated cards + 773-disease trained model)
  const curatedScored = cards
    .map(card => {
      const allManifestations = [...new Set([...card.edges, ...(card.optionalEdges || [])])];
      const matched = card.edges.filter(k => positive.has(k));
      const optionalMatched = (card.optionalEdges || []).filter(k => positive.has(k));
      const deniedCardFeatures = card.edges.filter(k => denied.has(k));

      if (!matched.length && !optionalMatched.length) {
        return { ...card, matched: [], score: 0 };
      }

      const matchedAll = [...matched, ...optionalMatched];
      let score = matchedAll.reduce((sum, k) => {
        const freq = cards.filter(c => c.edges.includes(k)).length || 1;
        const idf = Math.log(1 + cards.length / freq);
        const weight = card.featureWeights?.[k] ?? 1.0;
        return sum + idf * weight;
      }, 0);

      const assocBoosts = [];
      for (const assoc of graphAssociations) {
        if (positive.has(assoc.source) && positive.has(assoc.target)) {
          if (allManifestations.includes(assoc.source) && allManifestations.includes(assoc.target)) {
            score += 0.25 * assoc.weight;
            assocBoosts.push(`${featLabel(assoc.source, lang)} + ${featLabel(assoc.target, lang)}`);
          }
        }
      }

      const differentiatingNotes = [];
      for (const diff of graphDifferentiators) {
        if (diff.diseaseId === card.id) {
          const noteText = lang === "te" ? diff.notes_te || diff.notes : diff.notes;
          if (positive.has(diff.featureKey)) {
            score += 0.35;
            differentiatingNotes.push(
              lang === "te"
                ? `విభేదక లక్షణం "${featLabel(diff.featureKey, lang)}" మద్దతు ఇచ్చింది: ${noteText}`
                : `Supported by differentiating feature "${featLabel(diff.featureKey, lang)}": ${noteText}`
            );
          } else if (denied.has(diff.featureKey)) {
            score = Math.max(0.1, score - 0.3);
            differentiatingNotes.push(
              lang === "te"
                ? `ముఖ్యమైన విభేదక లక్షణం "${featLabel(diff.featureKey, lang)}" లేదని నివేదించబడింది: ${noteText}`
                : `Key differentiating feature "${featLabel(diff.featureKey, lang)}" was reported absent: ${noteText}`
            );
          }
        }
      }

      // Curated MedRAG+ cards carry verified WHO/CDC/NIH/MedlinePlus references & clinical differentiators
      score += matched.length >= 2 ? 0.9 : 0.45;

      const l1 = l1Map[card.l1Id];
      const l2 = l2Map[card.l2Id];
      const l1Label = lang === "te" ? l1?.label_te || card.category : l1?.label || card.category;
      const l2Label = lang === "te" ? l2?.label_te || card.category : l2?.label || card.category;
      const localizedTitle = cardTitle(card, lang);
      const localizedText = cardText(card, lang);
      const matchedNames = matchedAll.map(k => featLabel(k, lang)).join(", ");
      const missingFeatures = card.edges.filter(k => !known.has(k));

      const rationaleParts =
        lang === "te"
          ? [
              `సరిపోలిన ${matchedAll.length} గ్రాఫ్ లక్షణ(ాలు): ${matchedNames}.`,
              `వర్గీకరణ మార్గం: ${l1Label} → ${l2Label} → ${localizedTitle}.`
            ]
          : [
              `Matched ${matchedAll.length} graph manifestation(s): ${matchedNames}.`,
              `Taxonomy path: ${l1Label} → ${l2Label} → ${localizedTitle}.`
            ];

      if (assocBoosts.length) {
        rationaleParts.push(
          lang === "te" ? `సహ-లక్షణ గ్రాఫ్ సంబంధాలు: ${assocBoosts.join("; ")}.` : `Co-occurring graph links: ${assocBoosts.join("; ")}.`
        );
      }
      if (deniedCardFeatures.length) {
        const deniedNames = deniedCardFeatures.map(k => featLabel(k, lang)).join(", ");
        rationaleParts.push(lang === "te" ? `లేవని నివేదించబడినవి: ${deniedNames}.` : `Reported absent: ${deniedNames}.`);
      }

      return {
        id: card.id,
        l1Id: card.l1Id,
        l2Id: card.l2Id,
        title: localizedTitle,
        category: l1Label,
        l1Category: l1Label,
        l2Subcategory: l2Label,
        url: card.url,
        sourceName: card.sourceName || "Medical Reference",
        references: (card.references || []).map(r => ({ ...r, verificationStatus: "verified" })),
        text: localizedText,
        edges: card.edges,
        matched: matched.length ? matched : optionalMatched,
        matchedAll,
        matchedLabels: matchedAll.map(k => featLabel(k, lang)),
        deniedFeatures: deniedCardFeatures,
        missingFeatures,
        score: Number(score.toFixed(3)),
        differentiatingNotes,
        rationale: rationaleParts.join(" ")
      };
    })
    .filter(c => c.matched.length > 0);

  // Merge scores from the 773-disease statistical model trained on 246,945 cases
  const mergedMap = new Map(curatedScored.map(c => [c.id, c]));
  const trainedCandidates = scoreTrainedDiseases(positive, denied, 6);
  for (const tc of trainedCandidates) {
    const existing = mergedMap.get(tc.id);
    if (existing) {
      // Combine curated graph score with trained dataset likelihood when both agree
      const mergedMatched = [...new Set([...existing.matched, ...tc.matched])];
      existing.score = Number((existing.score + 0.35 * tc.score).toFixed(3));
      existing.matched = mergedMatched;
      existing.matchedAll = [...new Set([...existing.matchedAll, ...tc.matched])];
      existing.matchedLabels = existing.matchedAll.map(k => featLabel(k, lang));
      existing.datasetCaseCount = tc.caseCount;
      continue;
    }

    const l1 = l1Map[tc.l1Id];
    const l2 = l2Map[tc.l2Id];
    const l1Label = lang === "te" ? l1?.label_te || tc.category : l1?.label || tc.category;
    const l2Label = lang === "te" ? l2?.label_te || tc.category : l2?.label || tc.category;
    const matchedNames = tc.matched.map(k => featLabel(k, lang)).join(", ");
    const deniedCardFeatures = tc.edges.filter(k => denied.has(k));
    const missingFeatures = tc.edges.filter(k => !known.has(k));
    const topSymptomsText = tc.topSymptomNames.join(", ");
    const searchUrl = `https://medlineplus.gov/`;

    const localizedDsTitle = lang === "te" ? `${tc.title} (${l1Label})` : tc.title;

    mergedMap.set(tc.id, {
      id: tc.id,
      l1Id: tc.l1Id,
      l2Id: tc.l2Id,
      title: localizedDsTitle,
      category: l1Label,
      l1Category: l1Label,
      l2Subcategory: l2Label,
      url: searchUrl,
      sourceName: "MedRAG+ Trained Clinical Dataset",
      references: [
        {
          organization: "MedRAG+ Dataset",
          organizationFullName: `MedRAG+ Trained Dataset (${TRAINED_MODEL_META?.totalRows?.toLocaleString() || "246,945"} cases)`,
          title: tc.title,
          url: searchUrl,
          description: `Commonly associated symptoms in dataset (${tc.caseCount} training cases): ${topSymptomsText}.`,
          verificationStatus: "dataset"
        }
      ],
      text:
        lang === "te"
          ? `శిక్షణ పొందిన డేటాసెట్ (${tc.caseCount} కేసులు) ప్రకారం ${tc.title} లో తరచుగా కనిపించే లక్షణాలు: ${topSymptomsText}. ఇది విద్యాపరమైన సమాచారం మాత్రమే.`
          : `Based on ${tc.caseCount} clinical cases in the trained dataset, ${tc.title} frequently presents with ${topSymptomsText}. This educational pattern match is not a confirmed diagnosis.`,
      edges: tc.edges,
      matched: tc.matched,
      matchedAll: tc.matched,
      matchedLabels: tc.matched.map(k => featLabel(k, lang)),
      deniedFeatures: deniedCardFeatures,
      missingFeatures,
      score: Number(tc.score.toFixed(3)),
      differentiatingNotes: [],
      datasetCaseCount: tc.caseCount,
      rationale:
        lang === "te"
          ? `శిక్షణ పొందిన డేటాసెట్ లక్షణ(ాలు) సరిపోలాయి: ${matchedNames}. వర్గీకరణ: ${l1Label} → ${l2Label} → ${tc.title}.`
          : `Matched ${tc.matched.length} trained dataset symptom(s): ${matchedNames}. Taxonomy path: ${l1Label} → ${l2Label} → ${tc.title}.`
    });
  }

  const evidence = [...mergedMap.values()]
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, 3);

  const questionItems = [];
  for (const k of conflicts) {
    questionItems.push({
      question: buildQuestion(k, "conflict", lang),
      reason:
        lang === "te"
          ? `"${featLabel(k, lang)}" గురించి విరుద్ధమైన సమాచారం నమోదైంది.`
          : `Conflicting positive and negative assertions for ${featLabel(k, lang)}.`,
      featureKey: k
    });
  }

  const candidates = [...new Set(evidence.flatMap(c => c.edges))].filter(k => !known.has(k));
  const count = k => evidence.filter(c => c.edges.includes(k)).length;
  candidates.sort((a, b) => count(a) - count(b));
  for (const key of candidates) {
    if (questionItems.length >= 3) break;
    const relatedTitles = evidence.filter(c => c.edges.includes(key)).map(c => c.title).join(", ");
    questionItems.push({
      question: buildQuestion(key, "missing", lang),
      reason:
        lang === "te"
          ? `${relatedTitles} కు సంబంధించిన గ్రాఫ్ లక్షణాన్ని స్పష్టం చేస్తుంది.`
          : `Clarifies missing graph manifestation associated with ${relatedTitles}.`,
      featureKey: key
    });
  }

  for (const extra of contextualFollowUp(evidence.map(e => e.id), positive, known, lang)) {
    if (questionItems.length >= 4) break;
    if (!questionItems.some(q => q.featureKey === extra.featureKey)) {
      questionItems.push(extra);
    }
  }

  const questions = questionItems.map(q => q.question);

  const missingInfo = candidates.map(key => {
    const conds = evidence.filter(c => c.edges.includes(key)).map(c => c.title);
    return {
      key,
      label: featLabel(key, lang),
      relevantConditions: conds,
      reason:
        lang === "te"
          ? `సమర్పించిన వివరాలలో ప్రస్తావించబడలేదు; ${conds.join(" / ")} అంచనాకు ఉపయోగపడుతుంది.`
          : `Not mentioned in submitted history; helps evaluate ${conds.join(" / ")}.`
    };
  });

  const graphNodes = new Map();
  const graphEdges = [];
  const addNode = node => {
    if (!graphNodes.has(node.id)) graphNodes.set(node.id, node);
  };

  for (const card of evidence) {
    const fullCard = curatedCardMap.get(card.id) || card;
    const l1 = l1Map[fullCard?.l1Id];
    const l2 = l2Map[fullCard?.l2Id];
    if (l1) addNode({ id: l1.id, level: "L1", label: lang === "te" ? l1.label_te : l1.label, status: "category" });
    if (l2) {
      addNode({ id: l2.id, level: "L2", label: lang === "te" ? l2.label_te : l2.label, status: "subcategory" });
      if (l1) graphEdges.push({ source: l2.id, target: l1.id, relation: "IS_A" });
    }
    addNode({ id: card.id, level: "L3", label: card.title, status: "candidate", score: card.score });
    if (l2) graphEdges.push({ source: card.id, target: l2.id, relation: "IS_A" });

    for (const k of card.edges) {
      const featStatus = conflicts.includes(k)
        ? "conflict"
        : positive.has(k)
        ? "positive"
        : denied.has(k)
        ? "denied"
        : uncertain.has(k)
        ? "uncertain"
        : "missing";
      const featNodeId = `feat_${k}`;
      addNode({ id: featNodeId, level: "L4", label: featLabel(k, lang), status: featStatus });
      graphEdges.push({ source: card.id, target: featNodeId, relation: "HAS_MANIFESTATION" });
    }
  }

  for (const o of observations) {
    const featStatus = conflicts.includes(o.key) ? "conflict" : o.status === "reported" ? "positive" : o.status;
    addNode({ id: `feat_${o.key}`, level: "L4", label: featLabel(o.key, lang), status: featStatus });
  }
  for (const assoc of graphAssociations) {
    if (graphNodes.has(`feat_${assoc.source}`) && graphNodes.has(`feat_${assoc.target}`)) {
      graphEdges.push({ source: `feat_${assoc.source}`, target: `feat_${assoc.target}`, relation: "ASSOCIATED_WITH" });
    }
  }
  for (const diff of graphDifferentiators) {
    if (graphNodes.has(diff.diseaseId) && graphNodes.has(`feat_${diff.featureKey}`)) {
      graphEdges.push({ source: diff.diseaseId, target: `feat_${diff.featureKey}`, relation: "DIFFERENTIATED_BY" });
    }
  }

  const summary =
    lang === "te"
      ? evidence.length
        ? `అత్యంత దగ్గరి విద్యాపరమైన సూచన: ${evidence[0].title} (సరిపోలిన లక్షణాలు: ${evidence[0].matched.map(k => featLabel(k, lang)).join(", ")}). అసలు లక్షణ చరిత్రతో పోల్చి చూడండి. ఇది నిర్ధారిత వైద్య నిర్ధారణ కాదు; విద్యాపరమైన సమాచారం మాత్రమే.`
        : reportExplanation.values.length
        ? "నివేదికలోని విలువలు గుర్తించబడ్డాయి కానీ లక్షణాల నాలెడ్జ్ గ్రాఫ్‌లో స్పష్టమైన సరిపోలిక లేదు. దయచేసి వైద్యునితో ఈ విలువలను సమీక్షించండి."
        : "ఈ నాలెడ్జ్ గ్రాఫ్‌లో నిర్ధారించబడిన లక్షణాలతో సరిపోలిన అంశం లేదు. అసలు వివరాలు మరియు లేని లక్షణాలను పరిశీలించండి."
      : evidence.length
      ? "The closest reference topic is " +
        evidence[0].title +
        ", linked through " +
        evidence[0].matched.map(k => featLabel(k, lang)).join(", ") +
        ". Compare the source material with the original history. These matches represent educational possibilities only, not a confirmed diagnosis."
      : reportExplanation.values.length
      ? "Report parameters were extracted for educational explanation, but no symptom pattern matched an affirmed condition in the knowledge graph. Review the extracted report values with a clinician."
      : "No reference topic matched an affirmed feature in this knowledge graph. Review the account, qualifiers, and any missing clinical details.";

  const baseResult = {
    language: lang,
    observations,
    positiveFindings,
    negativeFindings,
    uncertainFindings,
    historyFindings,
    conflicts,
    conflictDetails,
    evidence,
    missingInfo,
    questions,
    questionItems,
    reportExplanation,
    doctorObservations: options.doctorObservations || [],
    graph: {
      nodes: [...graphNodes.values()],
      edges: graphEdges
    },
    summary,
    disclaimer: getDisclaimer(lang),
    engine: getEngineName(lang, false),
    labels: activeLabels,
    uiPackName: pack.brand,
    replayTrace: {
      extractedObservations: observations.map(o => ({
        key: o.key,
        source: o.source,
        status: o.status
      })),
      retrievedIds: evidence.map(e => e.id),
      graphDistinctions: questionItems.map(q => ({
        featureKey: q.featureKey,
        reason: q.reason
      })),
      missingFeatures: missingInfo.map(m => m.key)
    }
  };
  baseResult.recommendedSpecialty = recommendSpecializationsForAnalysis(baseResult);
  return baseResult;
}
