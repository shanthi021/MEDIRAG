import { VERIFIED_DISEASE_REFERENCES, ORG_FULL_NAMES } from "./references.js";

// MedRAG+ 4-Level Medical Knowledge Graph & Curated Educational Reference Library
// Preserves all original CaseAtlas feature keys, card IDs, and synthetic teaching samples,
// while expanding coverage to 22 clinical conditions with verified WHO/CDC/NIH/Mayo/NHS/MedlinePlus references.

export const features = {
  headache: ["headache", "head pain", "head ache", "తలనొప్పి", "తల నొప్పి"],
  throbbing: ["throbbing", "pulsating", "pulsing", "కొట్టుకునే నొప్పి", "దడదడ"],
  nausea: ["nausea", "nauseated", "nauseous", "వికారం", "వాంతి వచ్చే భావన"],
  photophobia: ["light sensitivity", "sensitive to light", "photophobia", "bright light bothers", "వెలుతురు తట్టుకోలేకపోవడం", "కాంతి సున్నితత్వం"],
  fever: ["fever", "febrile", "high temperature", "జ్వరం", "వేడిగా ఉండటం"],
  cough: ["cough", "coughing", "దగ్గు", "దగ్గడం"],
  aches: ["body aches", "muscle aches", "aching muscles", "body pain", "ఒళ్ళు నొప్పులు", "కండరాల నొప్పులు"],
  chills: ["chills", "shivering", "చలి", "వణుకు"],
  fatigue: ["fatigue", "tiredness", "tired", "exhaustion", "అలసట", "నీరసం"],
  sneezing: ["sneezing", "sneeze", "తుమ్ములు", "తుమ్మడం"],
  congestion: ["nasal congestion", "stuffy nose", "congestion", "runny nose", "ముక్కు దిబ్బడ", "ముక్కు కారడం"],
  throat: ["sore throat", "throat pain", "గొంతు నొప్పి"],
  itching: ["itchy eyes", "itching eyes", "itchy nose", "కళ్ళు దురద", "ముక్కు దురద"],
  shortness_of_breath: ["shortness of breath", "breathlessness", "difficulty breathing", "dyspnea", "ఊపిరి ఆడకపోవడం", "శ్వాస తీసుకోవడంలో ఇబ్బంది"],
  wheezing: ["wheezing", "whistling breath", "గురక శ్వాస", "పిల్లికూతలు"],
  chest_tightness: ["chest tightness", "tight chest", "ఛాతీ బిగుతు", "ఛాతీ బరువు"],
  chest_pain: ["chest pain", "pleuritic pain", "ఛాతీ నొప్పి"],
  sputum: ["sputum", "phlegm", "productive cough", "కఫం", "తెమడ"],
  vomiting: ["vomiting", "emesis", "threw up", "వాంతులు", "వాంతి"],
  heartburn: ["heartburn", "acid reflux", "burning chest", "ఛాతీలో మంట", "ఎసిడిటీ"],
  abdominal_pain: ["abdominal pain", "stomach pain", "epigastric pain", "కడుపు నొప్పి", "పొట్ట నొప్పి"],
  dizziness: ["dizziness", "lightheaded", "vertigo", "తలతిరగడం", "మైకం"],
  excessive_thirst: ["excessive thirst", "polydipsia", "very thirsty", "అధిక దాహం"],
  frequent_urination: ["frequent urination", "polyuria", "urinating often", "తరచుగా మూత్రవిసర్జన"],
  blurred_vision: ["blurred vision", "blurry vision", "మసక చూపు", "చూపు మసక"],
  bilateral_pressure: ["tight band", "band-like pain", "bilateral pressure", "dull aching head", "నుదిటి బిగుతు"],
  rash: ["skin rash", "rash", "red spots", "దద్దుర్లు"],
  retro_orbital_pain: ["pain behind the eyes", "pain behind eyes", "eye pain", "retro-orbital pain", "కళ్ళ వెనుక నొప్పి"],
  joint_pain: ["joint pain", "arthralgia", "achy joints", "stiff joints", "కీళ్ళ నొప్పులు"],
  night_sweats: ["night sweats", "sweating at night", "రాత్రి చెమటలు"],
  weight_loss: ["unexplained weight loss", "weight loss", "lost weight", "బరువు తగ్గడం"],
  hemoptysis: ["coughing up blood", "blood in sputum", "hemoptysis", "దగ్గులో రక్తం"],
  loss_of_taste_smell: ["loss of taste", "loss of smell", "anosmia", "cannot taste", "cannot smell", "రుచి వాసన కోల్పోవడం"],
  palpitations: ["palpitations", "racing heart", "irregular heartbeat", "గుండె దడ"],
  facial_droop: ["facial droop", "face drooping", "one side of face", "ముఖం వంకర"],
  arm_weakness: ["arm weakness", "one-sided weakness", "numbness on one side", "చేయి బలహీనత"],
  slurred_speech: ["slurred speech", "trouble speaking", "difficulty speaking", "మాట తడబాటు"],
  seizure: ["seizure", "convulsion", "fits", "loss of consciousness", "మూర్ఛ"],
  edema: ["swollen ankles", "leg swelling", "edema", "puffy legs", "కాళ్ళ వాపు"],
  jaundice: ["jaundice", "yellow skin", "yellow eyes", "పచ్చకామెర్లు"],
  depressed_mood: ["persistent sadness", "depressed mood", "hopelessness", "low mood", "నిరాశ", "విచారం"],
  anhedonia: ["loss of interest", "no pleasure", "anhedonia", "ఆసక్తి లేకపోవడం"],
  joint_swelling: ["joint swelling", "swollen joints", "కీళ్ళ వాపు"],
  morning_stiffness: ["morning stiffness", "stiff in the morning", "ఉదయం కీళ్ళ బిగుతు"],
  persistent_lump: ["persistent lump", "unusual lump", "swollen lymph node", "గడ్డ"]
};

export const labels = {
  headache: "headache",
  throbbing: "throbbing pain",
  nausea: "nausea",
  photophobia: "light sensitivity",
  fever: "fever",
  cough: "cough",
  aches: "body aches",
  chills: "chills",
  fatigue: "fatigue",
  sneezing: "sneezing",
  congestion: "nasal congestion",
  throat: "sore throat",
  itching: "itchy eyes",
  shortness_of_breath: "shortness of breath",
  wheezing: "wheezing",
  chest_tightness: "chest tightness",
  chest_pain: "chest pain",
  sputum: "productive sputum",
  vomiting: "vomiting",
  heartburn: "heartburn",
  abdominal_pain: "abdominal pain",
  dizziness: "dizziness",
  excessive_thirst: "excessive thirst",
  frequent_urination: "frequent urination",
  blurred_vision: "blurred vision",
  bilateral_pressure: "band-like head pressure",
  rash: "skin rash",
  retro_orbital_pain: "pain behind the eyes",
  joint_pain: "joint pain",
  night_sweats: "night sweats",
  weight_loss: "unexplained weight loss",
  hemoptysis: "coughing up blood",
  loss_of_taste_smell: "loss of taste or smell",
  palpitations: "palpitations",
  facial_droop: "facial droop",
  arm_weakness: "arm weakness",
  slurred_speech: "slurred speech",
  seizure: "seizure",
  edema: "ankle or leg swelling",
  jaundice: "jaundice (yellow eyes/skin)",
  depressed_mood: "persistent low mood",
  anhedonia: "loss of interest or pleasure",
  joint_swelling: "joint swelling",
  morning_stiffness: "morning joint stiffness",
  persistent_lump: "persistent lump"
};

export const labelsTe = {
  headache: "తలనొప్పి",
  throbbing: "కొట్టుకునే తలనొప్పి",
  nausea: "వికారం",
  photophobia: "వెలుతురు సున్నితత్వం",
  fever: "జ్వరం",
  cough: "దగ్గు",
  aches: "ఒళ్ళు నొప్పులు",
  chills: "చలి మరియు వణుకు",
  fatigue: "అలసట / నీరసం",
  sneezing: "తుమ్ములు",
  congestion: "ముక్కు దిబ్బడ / కారడం",
  throat: "గొంతు నొప్పి",
  itching: "కళ్ళు లేదా ముక్కు దురద",
  shortness_of_breath: "శ్వాస తీసుకోవడంలో ఇబ్బంది",
  wheezing: "శ్వాసలో గురక శబ్దం",
  chest_tightness: "ఛాతీ బిగుతు",
  chest_pain: "ఛాతీ నొప్పి",
  sputum: "కఫంతో కూడిన దగ్గు",
  vomiting: "వాంతులు",
  heartburn: "ఛాతీలో మంట / ఎసిడిటీ",
  abdominal_pain: "కడుపు నొప్పి",
  dizziness: "తలతిరగడం / మైకం",
  excessive_thirst: "అధిక దాహం",
  frequent_urination: "తరచుగా మూత్రవిసర్జన",
  blurred_vision: "చూపు మసకబారడం",
  bilateral_pressure: "తల చుట్టూ బిగుతుగా నొప్పి",
  rash: "చర్మంపై దద్దుర్లు",
  retro_orbital_pain: "కళ్ళ వెనుక నొప్పి",
  joint_pain: "కీళ్ళ నొప్పులు",
  night_sweats: "రాత్రి చెమటలు",
  weight_loss: "కారణం లేకుండా బరువు తగ్గడం",
  hemoptysis: "దగ్గులో రక్తం",
  loss_of_taste_smell: "రుచి లేదా వాసన కోల్పోవడం",
  palpitations: "గుండె దడ",
  facial_droop: "ముఖం ఒక వైపుకు వాలిపోవడం",
  arm_weakness: "చేయి బలహీనత",
  slurred_speech: "మాట తడబాటు",
  seizure: "మూర్ఛ",
  edema: "కాళ్ళు లేదా చీలమండల వాపు",
  jaundice: "పచ్చకామెర్లు",
  depressed_mood: "నిరంతర విచారం / నిరాశ",
  anhedonia: "ఆసక్తి లేదా ఆనందం లేకపోవడం",
  joint_swelling: "కీళ్ళ వాపు",
  morning_stiffness: "ఉదయం కీళ్ళ బిగుతు",
  persistent_lump: "తగ్గని గడ్డ"
};

// L1: Disease Categories
export const l1Categories = [
  { id: "cat_neuro", label: "Neurological Disorders", label_te: "నాడీ సంబంధిత రుగ్మతలు", description: "Headache syndromes, cerebrovascular events, and seizure disorders." },
  { id: "cat_resp", label: "Respiratory Disorders", label_te: "శ్వాసకోశ రుగ్మతలు", description: "Upper and lower airway infectious and inflammatory conditions." },
  { id: "cat_allergy", label: "Immunologic & Allergic Disorders", label_te: "అలెర్జీ మరియు రోగనిరోధక రుగ్మతలు", description: "Hypersensitivity and atopic reactions affecting mucosal tissues." },
  { id: "cat_gi", label: "Gastrointestinal & Hepatic Disorders", label_te: "జీర్ణకోశ మరియు కాలేయ రుగ్మతలు", description: "Upper GI irritation, reflux, and hepatic disorders." },
  { id: "cat_endo", label: "Endocrine & Metabolic Disorders", label_te: "ఎండోక్రైన్ మరియు జీవక్రియ రుగ్మతలు", description: "Glycemic regulation and systemic metabolic presentations." },
  { id: "cat_cardio", label: "Cardiovascular & Vascular Disorders", label_te: "హృదయ మరియు రక్తనాళ రుగ్మతలు", description: "Coronary artery disease, blood pressure, and vascular disorders." },
  { id: "cat_infectious", label: "Vector-Borne & Systemic Infections", label_te: "అంటువ్యాధులు మరియు కీటక వ్యాధులు", description: "Mosquito-borne, mycobacterial, and systemic infectious diseases." },
  { id: "cat_renal", label: "Renal & Urinary Disorders", label_te: "మూత్రపిండ రుగ్మతలు", description: "Chronic kidney impairment and fluid-electrolyte conditions." },
  { id: "cat_oncology", label: "Oncologic Conditions", label_te: "క్యాన్సర్ సంబంధిత పరిస్థితులు", description: "Systemic malignancy warning signs requiring diagnostic screening." },
  { id: "cat_mental", label: "Mental Health Disorders", label_te: "మానసిక ఆరోగ్య రుగ్మతలు", description: "Mood disorders and depressive syndromes." },
  { id: "cat_musculo", label: "Musculoskeletal & Joint Disorders", label_te: "కీళ్ళు మరియు ఎముకల రుగ్మతలు", description: "Inflammatory and degenerative joint conditions." }
];

// L2: Disease Subcategories
export const l2Subcategories = [
  { id: "sub_headache", parentId: "cat_neuro", label: "Primary Headache Syndromes", label_te: "ప్రాథమిక తలనొప్పి రకాలు", description: "Vascular and tension-mediated headache patterns." },
  { id: "sub_cerebro_seizure", parentId: "cat_neuro", label: "Cerebrovascular & Seizure Disorders", label_te: "మెదడు రక్తనాళ & మూర్ఛ రుగ్మతలు", description: "Acute neurological deficits and seizure disorders." },
  { id: "sub_viral_resp", parentId: "cat_resp", label: "Acute Upper Respiratory Infections", label_te: "తీవ్రమైన ఎగువ శ్వాసకోశ ఇన్ఫెక్షన్లు", description: "Viral upper airway and systemic febrile syndromes." },
  { id: "sub_lower_resp", parentId: "cat_resp", label: "Lower Airway & Pulmonary Conditions", label_te: "దిగువ శ్వాసకోశ పరిస్థితులు", description: "Bronchial hyperreactivity and lower respiratory parenchymal conditions." },
  { id: "sub_atopic", parentId: "cat_allergy", label: "Atopic Upper Airway Conditions", label_te: "అలెర్జీ శ్వాసనాళ పరిస్థితులు", description: "Allergen-triggered nasal and ocular inflammation." },
  { id: "sub_acid_gi", parentId: "cat_gi", label: "Upper GI & Acid-Related Conditions", label_te: "జీర్ణాశయ మరియు యాసిడ్ రుగ్మతలు", description: "Gastric mucosal irritation and gastroesophageal reflux." },
  { id: "sub_hepatic", parentId: "cat_gi", label: "Hepatic Disorders", label_te: "కాలేయ రుగ్మతలు", description: "Liver inflammation and biliary presentations." },
  { id: "sub_glycemic", parentId: "cat_endo", label: "Glycemic Regulation Disorders", label_te: "రక్తంలో చక్కెర నియంత్రణ లోపాలు", description: "Elevated blood glucose patterns and classic osmotic symptoms." },
  { id: "sub_vascular", parentId: "cat_cardio", label: "Blood Pressure Regulation", label_te: "రక్తపోటు నియంత్రణ", description: "Systemic arterial pressure elevations." },
  { id: "sub_coronary", parentId: "cat_cardio", label: "Coronary & Myocardial Conditions", label_te: "హృదయ ధమనుల పరిస్థితులు", description: "Ischemic heart disease and rhythm manifestations." },
  { id: "sub_vector_borne", parentId: "cat_infectious", label: "Vector-Borne Febrile Illnesses", label_te: "దోమల ద్వారా వచ్చే జ్వరాలు", description: "Arboviral and parasitic tropical infections." },
  { id: "sub_mycobacterial", parentId: "cat_infectious", label: "Chronic Mycobacterial Infections", label_te: "దీర్ఘకాలిక బ్యాక్టీరియల్ ఇన్ఫెక్షన్లు", description: "Slow-progressing granulomatous respiratory/systemic infections." },
  { id: "sub_ckd", parentId: "cat_renal", label: "Chronic Kidney Impairment", label_te: "దీర్ఘకాలిక మూత్రపిండ వ్యాధి", description: "Progressive decline in glomerular filtration." },
  { id: "sub_neoplasm", parentId: "cat_oncology", label: "Systemic Oncology Warning Patterns", label_te: "క్యాన్సర్ ముందస్తు హెచ్చరిక లక్షణాలు", description: "Constitutional and focal signs warranting oncologic workup." },
  { id: "sub_depressive", parentId: "cat_mental", label: "Depressive Disorders", label_te: "డిప్రెషన్ రుగ్మతలు", description: "Persistent low mood and anhedonia." },
  { id: "sub_arthropathy", parentId: "cat_musculo", label: "Inflammatory & Degenerative Arthritis", label_te: "కీళ్ళ వాపు & ఆర్థరైటిస్", description: "Joint inflammation, swelling, and morning stiffness." }
];

function primaryRef(diseaseId) {
  const refs = VERIFIED_DISEASE_REFERENCES[diseaseId] || [];
  const top = refs[0];
  return {
    url: top?.url || "https://medlineplus.gov/",
    sourceName: top ? (ORG_FULL_NAMES[top.organization] || top.organization) : "Medical Reference",
    references: refs.map(r => ({
      ...r,
      organizationFullName: ORG_FULL_NAMES[r.organization] || r.organization
    }))
  };
}

// L3: Individual Diseases & Verified Official Reference Cards (22 clinical conditions)
export const cards = [
  {
    id: "migraine",
    title: "Migraine",
    title_te: "మైగ్రేన్ తలనొప్పి",
    category: "Neurology",
    l1Id: "cat_neuro",
    l2Id: "sub_headache",
    ...primaryRef("migraine"),
    text: "Migraine episodes can involve pulsing head pain, nausea, and sensitivity to light. The timing and associated symptoms help describe an episode.",
    text_te: "మైగ్రేన్ తలనొప్పిలో దడదడలాడే తలనొప్పి, వికారం మరియు వెలుతురు పడకపోవడం వంటి లక్షణాలు ఉండవచ్చు.",
    edges: ["headache", "throbbing", "photophobia", "nausea"],
    optionalEdges: ["vomiting", "dizziness"],
    featureWeights: { throbbing: 1.4, photophobia: 1.4, headache: 1.0, nausea: 1.2, vomiting: 0.7, dizziness: 0.5 }
  },
  {
    id: "cold",
    title: "Common cold",
    title_te: "సాధారణ జలుబు",
    category: "Respiratory",
    l1Id: "cat_resp",
    l2Id: "sub_viral_resp",
    ...primaryRef("cold"),
    text: "Cold symptoms often center on the nose and throat. Congestion, sneezing, a sore throat, and cough may occur together.",
    text_te: "సాధారణ జలుబులో ముక్కు దిబ్బడ, తుమ్ములు, గొంతు నొప్పి మరియు దగ్గు కలిసి కనిపిస్తాయి.",
    edges: ["congestion", "sneezing", "throat", "cough"],
    optionalEdges: ["fatigue"],
    featureWeights: { congestion: 1.3, sneezing: 1.2, throat: 1.2, cough: 1.0, fatigue: 0.5 }
  },
  {
    id: "flu",
    title: "Influenza",
    title_te: "ఇన్ఫ్లుఎంజా (ఫ్లూ జ్వరం)",
    category: "Respiratory",
    l1Id: "cat_resp",
    l2Id: "sub_viral_resp",
    ...primaryRef("flu"),
    text: "Flu can bring chills, muscle aches, cough, headache, and tiredness. Fever is common, although it is not present in every case.",
    text_te: "ఫ్లూ జ్వరంలో చలి, ఒళ్ళు నొప్పులు, దగ్గు, తలనొప్పి మరియు నీరసం ఉంటాయి. జ్వరం సాధారణంగా కనిపిస్తుంది.",
    edges: ["fever", "chills", "aches", "cough", "fatigue", "headache", "throat"],
    optionalEdges: ["congestion"],
    featureWeights: { fever: 1.4, chills: 1.3, aches: 1.3, cough: 1.0, fatigue: 1.0, headache: 0.8, throat: 0.8, congestion: 0.5 }
  },
  {
    id: "allergy",
    title: "Allergic rhinitis",
    title_te: "అలెర్జీ రైనైటిస్",
    category: "Allergy",
    l1Id: "cat_allergy",
    l2Id: "sub_atopic",
    ...primaryRef("allergy"),
    text: "Nasal allergies may cause sneezing, congestion, and itching of the eyes or nose after exposure to an allergen.",
    text_te: "అలెర్జీ వల్ల తుమ్ములు, ముక్కు దిబ్బడ మరియు కళ్ళు లేదా ముక్కులో దురద రావచ్చు.",
    edges: ["itching", "congestion", "sneezing"],
    optionalEdges: ["fatigue"],
    featureWeights: { itching: 1.6, sneezing: 1.3, congestion: 1.2, fatigue: 0.4 }
  },
  {
    id: "tension_headache",
    title: "Tension-type headache",
    title_te: "టెన్షన్ తలనొప్పి",
    category: "Neurology",
    l1Id: "cat_neuro",
    l2Id: "sub_headache",
    ...primaryRef("tension_headache"),
    text: "Tension headaches often present as a dull, steady, band-like pressure on both sides of the head without prominent nausea or light sensitivity.",
    text_te: "టెన్షన్ తలనొప్పి తల చుట్టూ బిగుతుగా, సాధారణ నొప్పిగా ఉంటుంది; వికారం లేదా వెలుతురు భయం తక్కువగా ఉంటాయి.",
    edges: ["headache", "bilateral_pressure", "fatigue"],
    optionalEdges: [],
    featureWeights: { bilateral_pressure: 1.5, headache: 1.0, fatigue: 0.6 }
  },
  {
    id: "pneumonia",
    title: "Pneumonia",
    title_te: "న్యుమోనియా",
    category: "Respiratory",
    l1Id: "cat_resp",
    l2Id: "sub_lower_resp",
    ...primaryRef("pneumonia"),
    text: "Lower respiratory infection can present with fever, productive cough with sputum, chest pain when breathing, and shortness of breath requiring prompt clinical evaluation.",
    text_te: "న్యుమోనియాలో జ్వరం, కఫంతో దగ్గు, ఛాతీ నొప్పి మరియు శ్వాస తీసుకోవడంలో ఇబ్బంది ఉండవచ్చు; వెంటనే వైద్య పరీక్ష అవసరం.",
    edges: ["fever", "cough", "sputum", "shortness_of_breath", "chest_pain", "chills"],
    optionalEdges: ["fatigue"],
    featureWeights: { shortness_of_breath: 1.5, sputum: 1.4, chest_pain: 1.3, fever: 1.2, cough: 1.0, chills: 1.0, fatigue: 0.6 }
  },
  {
    id: "asthma",
    title: "Asthma",
    title_te: "ఆస్తమా (ఉబ్బసం)",
    category: "Respiratory",
    l1Id: "cat_resp",
    l2Id: "sub_lower_resp",
    ...primaryRef("asthma"),
    text: "Airway hyperreactivity can involve wheezing, chest tightness, shortness of breath, and cough that often worsens at night or with triggers.",
    text_te: "ఆస్తమాలో శ్వాసలో గురక శబ్దం, ఛాతీ బిగుతు, ఊపిరి ఆడకపోవడం మరియు దగ్గు కనిపిస్తాయి.",
    edges: ["wheezing", "shortness_of_breath", "chest_tightness", "cough"],
    optionalEdges: ["sneezing", "itching"],
    featureWeights: { wheezing: 1.6, chest_tightness: 1.4, shortness_of_breath: 1.3, cough: 1.0, sneezing: 0.4, itching: 0.4 }
  },
  {
    id: "gerd",
    title: "GERD & Gastritis",
    title_te: "గ్యాస్ట్రిటిస్ మరియు యాసిడ్ రిఫ్లక్స్",
    category: "Gastrointestinal",
    l1Id: "cat_gi",
    l2Id: "sub_acid_gi",
    ...primaryRef("gerd"),
    text: "Acid reflux and gastric irritation commonly cause heartburn, upper abdominal discomfort, nausea, or sour regurgitation after meals.",
    text_te: "గ్యాస్ట్రిటిస్ లేదా ఎసిడిటీలో ఛాతీలో మంట, కడుపు నొప్పి మరియు వికారం కనిపిస్తాయి.",
    edges: ["heartburn", "abdominal_pain", "nausea", "vomiting"],
    optionalEdges: ["throat"],
    featureWeights: { heartburn: 1.6, abdominal_pain: 1.3, nausea: 1.0, vomiting: 0.9, throat: 0.4 }
  },
  {
    id: "diabetes",
    title: "Hyperglycemia & Diabetes",
    title_te: "మధుమేహం (రక్తంలో అధిక చక్కెర)",
    category: "Endocrine",
    l1Id: "cat_endo",
    l2Id: "sub_glycemic",
    ...primaryRef("diabetes"),
    text: "Elevated blood sugar levels can present with excessive thirst, frequent urination, fatigue, and blurred vision, evaluated through fasting glucose and HbA1c testing.",
    text_te: "రక్తంలో చక్కెర స్థాయిలు పెరిగినప్పుడు అధిక దాహం, తరచుగా మూత్రవిసర్జన, నీరసం మరియు చూపు మసకబారడం కనిపించవచ్చు.",
    edges: ["excessive_thirst", "frequent_urination", "fatigue", "blurred_vision"],
    optionalEdges: ["weight_loss"],
    featureWeights: { excessive_thirst: 1.6, frequent_urination: 1.6, blurred_vision: 1.2, fatigue: 0.8, weight_loss: 0.6 }
  },
  {
    id: "hypertension",
    title: "Elevated Blood Pressure",
    title_te: "అధిక రక్తపోటు",
    category: "Cardiovascular",
    l1Id: "cat_cardio",
    l2Id: "sub_vascular",
    ...primaryRef("hypertension"),
    text: "High blood pressure frequently has no clear early symptoms, though severe elevations may coincide with headache, dizziness, blurred vision, or chest discomfort requiring medical review.",
    text_te: "అధిక రక్తపోటుకు తరచుగా స్పష్టమైన లక్షణాలు ఉండవు; తీవ్రమైన సందర్భాల్లో తలనొప్పి, తలతిరగడం లేదా చూపు మసకబారడం ఉండవచ్చు.",
    edges: ["dizziness", "headache", "blurred_vision", "chest_pain"],
    optionalEdges: ["shortness_of_breath"],
    featureWeights: { dizziness: 1.3, blurred_vision: 1.1, chest_pain: 1.1, headache: 0.7, shortness_of_breath: 0.6 }
  },
  {
    id: "dengue",
    title: "Dengue",
    title_te: "డెంగ్యూ జ్వరం",
    category: "Infectious Disease",
    l1Id: "cat_infectious",
    l2Id: "sub_vector_borne",
    ...primaryRef("dengue"),
    text: "Dengue fever is a mosquito-borne viral illness marked by sudden high fever, severe headache, pain behind the eyes, joint/muscle pain, and skin rash.",
    text_te: "డెంగ్యూ దోమల ద్వారా వ్యాపించే వైరల్ జ్వరం; అధిక జ్వరం, కళ్ళ వెనుక నొప్పి, కీళ్ళ నొప్పులు మరియు చర్మంపై దద్దుర్లు ఉంటాయి.",
    edges: ["fever", "retro_orbital_pain", "joint_pain", "rash", "headache"],
    optionalEdges: ["nausea", "vomiting", "aches"],
    featureWeights: { retro_orbital_pain: 1.7, rash: 1.4, joint_pain: 1.3, fever: 1.2, headache: 0.9, nausea: 0.6, vomiting: 0.6, aches: 0.7 }
  },
  {
    id: "malaria",
    title: "Malaria",
    title_te: "మలేరియా",
    category: "Infectious Disease",
    l1Id: "cat_infectious",
    l2Id: "sub_vector_borne",
    ...primaryRef("malaria"),
    text: "Malaria is a parasitic infection transmitted by Anopheles mosquitoes causing cyclic high fever, shaking chills, sweats, headache, body aches, and vomiting.",
    text_te: "మలేరియా దోమల ద్వారా వ్యాపించే పరాన్నజీవి వ్యాధి; విపరీతమైన చలి, వణుకుతో కూడిన జ్వరం, తలనొప్పి మరియు వాంతులు ఉంటాయి.",
    edges: ["fever", "chills", "headache", "aches", "vomiting"],
    optionalEdges: ["nausea", "fatigue"],
    featureWeights: { chills: 1.5, fever: 1.4, vomiting: 1.1, aches: 1.0, headache: 0.9, fatigue: 0.6 }
  },
  {
    id: "tuberculosis",
    title: "Tuberculosis",
    title_te: "క్షయ వ్యాధి (TB)",
    category: "Infectious Disease",
    l1Id: "cat_infectious",
    l2Id: "sub_mycobacterial",
    ...primaryRef("tuberculosis"),
    text: "Tuberculosis commonly affects the lungs, causing persistent cough lasting weeks, coughing up blood or sputum, night sweats, fever, and unexplained weight loss.",
    text_te: "క్షయ వ్యాధిలో దీర్ఘకాలిక దగ్గు, కఫం లేదా దగ్గులో రక్తం, రాత్రి చెమటలు, జ్వరం మరియు బరువు తగ్గడం కనిపిస్తాయి.",
    edges: ["cough", "hemoptysis", "night_sweats", "weight_loss", "fever"],
    optionalEdges: ["sputum", "fatigue", "chest_pain"],
    featureWeights: { hemoptysis: 1.7, night_sweats: 1.5, weight_loss: 1.4, cough: 1.1, fever: 0.9, sputum: 0.8, fatigue: 0.6 }
  },
  {
    id: "covid19",
    title: "COVID-19",
    title_te: "కోవిడ్-19",
    category: "Respiratory",
    l1Id: "cat_resp",
    l2Id: "sub_viral_resp",
    ...primaryRef("covid19"),
    text: "COVID-19 is caused by SARS-CoV-2 and can present with fever, cough, fatigue, loss of taste or smell, sore throat, and shortness of breath.",
    text_te: "కోవిడ్-19 లో జ్వరం, దగ్గు, అలసట, రుచి లేదా వాసన కోల్పోవడం మరియు శ్వాస ఇబ్బంది కనిపించవచ్చు.",
    edges: ["fever", "cough", "loss_of_taste_smell", "fatigue", "shortness_of_breath"],
    optionalEdges: ["throat", "aches", "headache"],
    featureWeights: { loss_of_taste_smell: 1.8, fever: 1.2, cough: 1.1, shortness_of_breath: 1.2, fatigue: 0.9, throat: 0.6, aches: 0.6 }
  },
  {
    id: "heart_disease",
    title: "Heart disease (Coronary Artery Disease)",
    title_te: "హృదయ వ్యాధి",
    category: "Cardiovascular",
    l1Id: "cat_cardio",
    l2Id: "sub_coronary",
    ...primaryRef("heart_disease"),
    text: "Coronary heart disease can manifest with chest pain or pressure (angina), shortness of breath, palpitations, dizziness, and fatigue requiring prompt cardiac evaluation.",
    text_te: "హృదయ వ్యాధిలో ఛాతీ నొప్పి, శ్వాస తీసుకోవడంలో ఇబ్బంది, గుండె దడ మరియు తలతిరగడం కనిపించవచ్చు.",
    edges: ["chest_pain", "shortness_of_breath", "palpitations", "dizziness"],
    optionalEdges: ["fatigue", "chest_tightness"],
    featureWeights: { chest_pain: 1.6, palpitations: 1.5, shortness_of_breath: 1.3, dizziness: 1.1, chest_tightness: 1.1, fatigue: 0.5 }
  },
  {
    id: "stroke",
    title: "Stroke",
    title_te: "పక్షవాతం (స్ట్రోక్)",
    category: "Neurology",
    l1Id: "cat_neuro",
    l2Id: "sub_cerebro_seizure",
    ...primaryRef("stroke"),
    text: "Stroke is an acute medical emergency marked by sudden facial droop, arm weakness on one side, slurred speech, severe headache, or sudden dizziness (FAST warning signs).",
    text_te: "స్ట్రోక్ ఒక అత్యవసర పరిస్థితి; ముఖం వంకర, చేయి బలహీనత, మాట తడబాటు మరియు తలతిరగడం కనిపిస్తే వెంటనే అత్యవసర వైద్య సహాయం పొందాలి.",
    edges: ["facial_droop", "arm_weakness", "slurred_speech", "dizziness"],
    optionalEdges: ["headache", "blurred_vision"],
    featureWeights: { facial_droop: 1.9, arm_weakness: 1.9, slurred_speech: 1.9, dizziness: 1.0, headache: 0.6, blurred_vision: 0.7 }
  },
  {
    id: "cancer",
    title: "Cancer (Oncology Warning Signs)",
    title_te: "క్యాన్సర్ ముందస్తు లక్షణాలు",
    category: "Oncology",
    l1Id: "cat_oncology",
    l2Id: "sub_neoplasm",
    ...primaryRef("cancer"),
    text: "Persistent unexplained weight loss, a non-resolving lump, night sweats, persistent fatigue, or unusual bleeding require structured diagnostic screening and specialist review.",
    text_te: "కారణం లేకుండా బరువు తగ్గడం, తగ్గని గడ్డ, రాత్రి చెమటలు లేదా దీర్ఘకాలిక అలసట ఉంటే వైద్య పరీక్షలు అవసరం.",
    edges: ["weight_loss", "persistent_lump", "fatigue", "night_sweats"],
    optionalEdges: ["hemoptysis"],
    featureWeights: { persistent_lump: 1.7, weight_loss: 1.5, night_sweats: 1.2, fatigue: 0.8, hemoptysis: 1.0 }
  },
  {
    id: "epilepsy",
    title: "Epilepsy",
    title_te: "మూర్ఛ వ్యాధి (ఎపిలెప్సీ)",
    category: "Neurology",
    l1Id: "cat_neuro",
    l2Id: "sub_cerebro_seizure",
    ...primaryRef("epilepsy"),
    text: "Epilepsy involves recurrent unprovoked seizures, temporary confusion or loss of awareness, and post-event fatigue evaluated with EEG and neurology consultation.",
    text_te: "ఎపిలెప్సీలో పునరావృతమయ్యే మూర్ఛలు, తలతిరగడం మరియు అలసట ఉంటాయి.",
    edges: ["seizure", "dizziness", "fatigue"],
    optionalEdges: ["headache"],
    featureWeights: { seizure: 2.0, dizziness: 1.0, fatigue: 0.7, headache: 0.5 }
  },
  {
    id: "kidney_disease",
    title: "Chronic Kidney Disease",
    title_te: "దీర్ఘకాలిక మూత్రపిండ వ్యాధి",
    category: "Renal",
    l1Id: "cat_renal",
    l2Id: "sub_ckd",
    ...primaryRef("kidney_disease"),
    text: "Reduced kidney filtration can present with ankle or leg swelling (edema), changes in urination frequency, persistent fatigue, and nausea.",
    text_te: "మూత్రపిండాల పనితీరు తగ్గినప్పుడు కాళ్ళ వాపు, మూత్రవిసర్జనలో మార్పులు, నీరసం మరియు వికారం కనిపించవచ్చు.",
    edges: ["edema", "frequent_urination", "fatigue", "nausea"],
    optionalEdges: ["shortness_of_breath"],
    featureWeights: { edema: 1.7, frequent_urination: 1.3, fatigue: 0.9, nausea: 0.8, shortness_of_breath: 0.6 }
  },
  {
    id: "liver_disease",
    title: "Liver Disease",
    title_te: "కాలేయ వ్యాధి",
    category: "Gastrointestinal",
    l1Id: "cat_gi",
    l2Id: "sub_hepatic",
    ...primaryRef("liver_disease"),
    text: "Hepatic disorders can cause yellowing of the skin or eyes (jaundice), upper abdominal pain, nausea, leg/abdominal swelling, and fatigue.",
    text_te: "కాలేయ వ్యాధిలో పచ్చకామెర్లు, కడుపు నొప్పి, కాళ్ళ వాపు, వికారం మరియు అలసట కనిపిస్తాయి.",
    edges: ["jaundice", "abdominal_pain", "nausea", "edema", "fatigue"],
    optionalEdges: ["vomiting"],
    featureWeights: { jaundice: 1.9, abdominal_pain: 1.2, edema: 1.1, nausea: 0.9, fatigue: 0.7, vomiting: 0.6 }
  },
  {
    id: "depression",
    title: "Depression",
    title_te: "డిప్రెషన్ (మానసిక కుంగుబాటు)",
    category: "Mental Health",
    l1Id: "cat_mental",
    l2Id: "sub_depressive",
    ...primaryRef("depression"),
    text: "Depressive disorder involves persistent low mood, loss of interest or pleasure in usual activities, low energy, and sleep or concentration changes lasting weeks.",
    text_te: "డిప్రెషన్‌లో నిరంతర విచారం, రోజువారీ పనులపై ఆసక్తి లేకపోవడం మరియు అలసట ఉంటాయి.",
    edges: ["depressed_mood", "anhedonia", "fatigue"],
    optionalEdges: ["weight_loss", "headache"],
    featureWeights: { depressed_mood: 1.8, anhedonia: 1.8, fatigue: 0.9, weight_loss: 0.5, headache: 0.4 }
  },
  {
    id: "arthritis",
    title: "Arthritis",
    title_te: "ఆర్థరైటిస్ (కీళ్ళ వాపు)",
    category: "Musculoskeletal",
    l1Id: "cat_musculo",
    l2Id: "sub_arthropathy",
    ...primaryRef("arthritis"),
    text: "Arthritis causes joint pain, joint swelling, and morning stiffness affecting mobility, spanning osteoarthritis and inflammatory rheumatoid conditions.",
    text_te: "ఆర్థరైటిస్‌లో కీళ్ళ నొప్పులు, కీళ్ళ వాపు మరియు ఉదయం కీళ్ళ బిగుతు కనిపిస్తాయి.",
    edges: ["joint_pain", "joint_swelling", "morning_stiffness"],
    optionalEdges: ["fatigue"],
    featureWeights: { joint_swelling: 1.6, morning_stiffness: 1.6, joint_pain: 1.4, fatigue: 0.5 }
  }
];

export const graphAssociations = [
  { source: "fever", target: "chills", relation: "ASSOCIATED_WITH", weight: 0.85, notes: "Fever frequently co-occurs with chills during acute systemic responses." },
  { source: "throbbing", target: "photophobia", relation: "ASSOCIATED_WITH", weight: 0.85, notes: "Pulsatile head pain often accompanies light sensitivity in migraine episodes." },
  { source: "nausea", target: "vomiting", relation: "ASSOCIATED_WITH", weight: 0.8, notes: "Nausea can progress to vomiting across migraine and gastrointestinal conditions." },
  { source: "sneezing", target: "congestion", relation: "ASSOCIATED_WITH", weight: 0.85, notes: "Upper nasal mucosal irritation frequently causes both sneezing and congestion." },
  { source: "wheezing", target: "shortness_of_breath", relation: "ASSOCIATED_WITH", weight: 0.9, notes: "Bronchospasm manifests with audible wheezing and dyspnea." },
  { source: "excessive_thirst", target: "frequent_urination", relation: "ASSOCIATED_WITH", weight: 0.95, notes: "Osmotic diuresis links polyuria and polydipsia in hyperglycemia." },
  { source: "allergy", target: "asthma", relation: "ASSOCIATED_WITH", weight: 0.75, notes: "Atopic airway predisposition links allergic rhinitis and asthma." },
  { source: "facial_droop", target: "slurred_speech", relation: "ASSOCIATED_WITH", weight: 0.95, notes: "Acute focal neurological deficits co-occur in stroke presentations." },
  { source: "joint_pain", target: "joint_swelling", relation: "ASSOCIATED_WITH", weight: 0.9, notes: "Synovial inflammation presents with joint pain and swelling." },
  { source: "depressed_mood", target: "anhedonia", relation: "ASSOCIATED_WITH", weight: 0.95, notes: "Persistent low mood and anhedonia are core features of depressive disorder." }
];

export const graphDifferentiators = [
  { diseaseId: "migraine", featureKey: "photophobia", vsDiseaseId: "tension_headache", notes: "Light sensitivity and throbbing pain help differentiate migraine from tension-type headache.", notes_te: "వెలుతురు సున్నితత్వం మరియు కొట్టుకునే తలనొప్పి మైగ్రేన్‌ను సాధారణ టెన్షన్ తలనొప్పి నుండి వేరు చేస్తాయి." },
  { diseaseId: "flu", featureKey: "fever", vsDiseaseId: "cold", notes: "High fever, chills, and prominent body aches differentiate influenza from a typical common cold.", notes_te: "అధిక జ్వరం, చలి మరియు ఒళ్ళు నొప్పులు ఫ్లూ జ్వరాన్ని సాధారణ జలుబు నుండి వేరు చేస్తాయి." },
  { diseaseId: "allergy", featureKey: "itching", vsDiseaseId: "cold", notes: "Ocular/nasal itching without fever points toward allergic rhinitis rather than viral cold.", notes_te: "జ్వరం లేకుండా కళ్ళు లేదా ముక్కు దురద రావడం అలెర్జీ రైనైటిస్‌ను సూచిస్తుంది." },
  { diseaseId: "pneumonia", featureKey: "shortness_of_breath", vsDiseaseId: "cold", notes: "Dyspnea, sputum, or pleuritic chest pain differentiate lower respiratory involvement from an uncomplicated cold.", notes_te: "శ్వాస తీసుకోవడంలో ఇబ్బంది, కఫం లేదా ఛాతీ నొప్పి దిగువ శ్వాసకోశ ఇన్ఫెక్షన్‌ను సాధారణ జలుబు నుండి వేరు చేస్తాయి." },
  { diseaseId: "asthma", featureKey: "wheezing", vsDiseaseId: "pneumonia", notes: "Expiratory wheezing and chest tightness without fever distinguish asthma flare from pneumonia.", notes_te: "జ్వరం లేకుండా శ్వాసలో గురక శబ్దం మరియు ఛాతీ బిగుతు ఆస్తమాను న్యుమోనియా నుండి వేరు చేస్తాయి." },
  { diseaseId: "dengue", featureKey: "retro_orbital_pain", vsDiseaseId: "flu", notes: "Retro-orbital pain, rash, and severe joint pain help distinguish dengue from seasonal influenza.", notes_te: "కళ్ళ వెనుక నొప్పి, దద్దుర్లు మరియు కీళ్ళ నొప్పులు డెంగ్యూను ఫ్లూ నుండి వేరు చేస్తాయి." },
  { diseaseId: "covid19", featureKey: "loss_of_taste_smell", vsDiseaseId: "flu", notes: "Acute loss of taste or smell is a distinguishing manifestation of COVID-19 compared with influenza.", notes_te: "రుచి లేదా వాసన కోల్పోవడం కోవిడ్-19 ను ఫ్లూ నుండి వేరు చేయడంలో సహాయపడుతుంది." },
  { diseaseId: "tuberculosis", featureKey: "hemoptysis", vsDiseaseId: "pneumonia", notes: "Chronic cough with hemoptysis, night sweats, and weight loss suggest mycobacterial evaluation.", notes_te: "దీర్ఘకాలిక దగ్గులో రక్తం, రాత్రి చెమటలు మరియు బరువు తగ్గడం TB పరీక్షను సూచిస్తాయి." }
];

/**
 * Build the complete 4-level Knowledge Graph node & edge lists for DB seeding and reasoning.
 */
export function buildKnowledgeGraph() {
  const nodes = [];
  const edges = [];

  for (const cat of l1Categories) {
    nodes.push({ id: cat.id, level: "L1", node_type: "category", label: cat.label, label_te: cat.label_te, description: cat.description, reference_id: null });
  }
  for (const sub of l2Subcategories) {
    nodes.push({ id: sub.id, level: "L2", node_type: "subcategory", label: sub.label, label_te: sub.label_te, description: sub.description, reference_id: null });
    edges.push({ id: `isa_${sub.id}_${sub.parentId}`, source_node_id: sub.id, target_node_id: sub.parentId, relation_type: "IS_A", weight: 1.0, notes: "Subcategory belongs to L1 category" });
  }
  for (const card of cards) {
    nodes.push({ id: card.id, level: "L3", node_type: "disease", label: card.title, label_te: card.title_te || card.title, description: card.text, reference_id: card.id });
    edges.push({ id: `isa_${card.id}_${card.l2Id}`, source_node_id: card.id, target_node_id: card.l2Id, relation_type: "IS_A", weight: 1.0, notes: "Condition belongs to L2 subcategory" });
    for (const feat of card.edges) {
      const weight = card.featureWeights?.[feat] ?? 1.0;
      edges.push({ id: `man_${card.id}_${feat}`, source_node_id: card.id, target_node_id: `feat_${feat}`, relation_type: "HAS_MANIFESTATION", weight, notes: "Primary clinical manifestation" });
    }
    for (const opt of card.optionalEdges || []) {
      const weight = card.featureWeights?.[opt] ?? 0.5;
      edges.push({ id: `man_opt_${card.id}_${opt}`, source_node_id: card.id, target_node_id: `feat_${opt}`, relation_type: "HAS_MANIFESTATION", weight, notes: "Secondary associated manifestation" });
    }
  }
  for (const key of Object.keys(features)) {
    nodes.push({ id: `feat_${key}`, level: "L4", node_type: "symptom", label: labels[key] || key, label_te: labelsTe[key] || labels[key] || key, description: `Clinical feature: ${(features[key] || []).slice(0, 4).join(", ")}`, reference_id: null });
  }
  for (const assoc of graphAssociations) {
    const srcId = cards.some(c => c.id === assoc.source) ? assoc.source : `feat_${assoc.source}`;
    const tgtId = cards.some(c => c.id === assoc.target) ? assoc.target : `feat_${assoc.target}`;
    edges.push({ id: `assoc_${assoc.source}_${assoc.target}`, source_node_id: srcId, target_node_id: tgtId, relation_type: "ASSOCIATED_WITH", weight: assoc.weight, notes: assoc.notes });
  }
  for (const diff of graphDifferentiators) {
    edges.push({ id: `diff_${diff.diseaseId}_${diff.featureKey}`, source_node_id: diff.diseaseId, target_node_id: `feat_${diff.featureKey}`, relation_type: "DIFFERENTIATED_BY", weight: 1.2, notes: diff.notes });
  }

  return { nodes, edges };
}

// Preserved synthetic teaching samples from original CaseAtlas
export const samples = [
  { title: "Recurring headache", note: "A recurring throbbing headache with nausea and sensitivity to bright lights. No fever.", modality: "text" },
  { title: "Seasonal nasal symptoms", note: "Sneezing and itchy eyes after gardening. There is a runny nose but no cough.", modality: "text" },
  { title: "Acute respiratory history", note: "A sudden fever with chills, muscle aches, and a dry cough. No headache.", modality: "text" }
];
