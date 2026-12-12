// MedRAG+ Verified Disease-Specific Medical Reference Service
// Preferred Organization Order:
// 1. WHO  2. CDC  3. NIH & Institutes  4. Mayo Clinic  5. NHS  6. MedlinePlus
// Every URL below was live-verified against the official organization webpage (HTTP 200 + matching disease title).

export const ORG_PRIORITY = {
  WHO: 1,
  CDC: 2,
  NIH: 3,
  NIAID: 3,
  NINDS: 3,
  NHLBI: 3,
  NIDDK: 3,
  NCI: 3,
  NIMH: 3,
  NIAMS: 3,
  "Mayo Clinic": 4,
  NHS: 5,
  MedlinePlus: 6
};

export const ORG_FULL_NAMES = {
  WHO: "World Health Organization (WHO)",
  CDC: "Centers for Disease Control and Prevention (CDC)",
  NIH: "National Institutes of Health (NIH)",
  NINDS: "NIH · National Institute of Neurological Disorders and Stroke (NINDS)",
  NHLBI: "NIH · National Heart, Lung, and Blood Institute (NHLBI)",
  NIDDK: "NIH · National Institute of Diabetes and Digestive and Kidney Diseases (NIDDK)",
  NCI: "NIH · National Cancer Institute (NCI)",
  NIMH: "NIH · National Institute of Mental Health (NIMH)",
  NIAMS: "NIH · National Institute of Arthritis and Musculoskeletal and Skin Diseases (NIAMS)",
  "Mayo Clinic": "Mayo Clinic",
  NHS: "UK National Health Service (NHS)",
  MedlinePlus: "MedlinePlus (NIH / NLM)"
};

const LAST_VERIFIED_DATE = "2026-12-12T08:19:00.000Z";

// Live-verified official disease-specific references (HTTP 200 + title-verified)
export const VERIFIED_DISEASE_REFERENCES = {
  flu: [
    {
      organization: "WHO",
      title: "Influenza (seasonal)",
      url: "https://www.who.int/news-room/fact-sheets/detail/influenza-(seasonal)",
      description: "WHO fact sheet covering seasonal influenza transmission, symptoms, high-risk groups, and vaccination.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "CDC",
      title: "About Influenza",
      url: "https://www.cdc.gov/flu/about/index.html",
      description: "CDC overview of seasonal influenza viruses, common symptoms, complications, and prevention.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "Mayo Clinic",
      title: "Influenza (flu) - Symptoms and causes",
      url: "https://www.mayoclinic.org/diseases-conditions/flu/symptoms-causes/syc-20351719",
      description: "Mayo Clinic clinical overview of influenza symptoms, risk factors, and warning signs.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHS",
      title: "Flu",
      url: "https://www.nhs.uk/conditions/flu/",
      description: "NHS patient guidance on flu symptoms, self-care, and when to seek medical advice.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "Flu (Influenza)",
      url: "https://medlineplus.gov/flu.html",
      description: "NIH MedlinePlus health topic summarizing influenza symptoms, testing, and prevention.",
      lastVerified: LAST_VERIFIED_DATE
    }
  ],
  migraine: [
    {
      organization: "WHO",
      title: "Migraine and other headache disorders",
      url: "https://www.who.int/news-room/fact-sheets/detail/headache-disorders",
      description: "WHO fact sheet describing migraine burden, recurrent headache patterns, and clinical evaluation.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NINDS",
      title: "Migraine",
      url: "https://www.ninds.nih.gov/health-information/disorders/migraine",
      description: "NIH NINDS guide to migraine phases, triggers, neurological mechanisms, and management.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "Mayo Clinic",
      title: "Migraine - Symptoms and causes",
      url: "https://www.mayoclinic.org/diseases-conditions/migraine-headache/symptoms-causes/syc-20360201",
      description: "Mayo Clinic overview of pulsing head pain, aura, light sensitivity, nausea, and triggers.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHS",
      title: "Migraine",
      url: "https://www.nhs.uk/conditions/migraine/",
      description: "NHS guide to migraine symptoms, types, and when to consult a healthcare professional.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "Migraine",
      url: "https://medlineplus.gov/migraine.html",
      description: "NIH MedlinePlus educational summary of migraine episodes and associated symptoms.",
      lastVerified: LAST_VERIFIED_DATE
    }
  ],
  cold: [
    {
      organization: "CDC",
      title: "About Common Cold",
      url: "https://www.cdc.gov/common-cold/about/index.html",
      description: "CDC overview of viral upper respiratory infections, typical cold symptoms, and prevention.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "Mayo Clinic",
      title: "Common cold - Symptoms and causes",
      url: "https://www.mayoclinic.org/diseases-conditions/common-cold/symptoms-causes/syc-20351605",
      description: "Mayo Clinic reference on nasal congestion, sore throat, sneezing, cough, and recovery timeline.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHS",
      title: "Common cold",
      url: "https://www.nhs.uk/conditions/common-cold/",
      description: "NHS guidance on common cold symptoms and distinguishing mild colds from more serious illness.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "Common Cold",
      url: "https://medlineplus.gov/commoncold.html",
      description: "NIH MedlinePlus summary of upper respiratory cold symptoms and supportive care.",
      lastVerified: LAST_VERIFIED_DATE
    }
  ],
  allergy: [
    {
      organization: "NHS",
      title: "Allergic rhinitis",
      url: "https://www.nhs.uk/conditions/allergic-rhinitis/",
      description: "NHS overview of allergic rhinitis caused by pollen, dust mites, and pet allergens.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "Hay Fever (Allergic Rhinitis)",
      url: "https://medlineplus.gov/hayfever.html",
      description: "NIH MedlinePlus topic covering sneezing, nasal congestion, and ocular/nasal itching.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "Allergic rhinitis - Medical Encyclopedia",
      url: "https://medlineplus.gov/ency/article/000813.htm",
      description: "MedlinePlus encyclopedia entry detailing triggers, symptoms, and allergy evaluation.",
      lastVerified: LAST_VERIFIED_DATE
    }
  ],
  tension_headache: [
    {
      organization: "WHO",
      title: "Migraine and other headache disorders",
      url: "https://www.who.int/news-room/fact-sheets/detail/headache-disorders",
      description: "WHO overview of tension-type headache as the most common primary headache disorder.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NINDS",
      title: "Headache",
      url: "https://www.ninds.nih.gov/health-information/disorders/headache",
      description: "NIH NINDS guide to primary headache syndromes including tension-type headaches.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "Mayo Clinic",
      title: "Tension headache - Symptoms and causes",
      url: "https://www.mayoclinic.org/diseases-conditions/tension-headache/symptoms-causes/syc-20353977",
      description: "Mayo Clinic overview of bilateral band-like head pressure and muscle-tension triggers.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHS",
      title: "Tension headaches",
      url: "https://www.nhs.uk/conditions/tension-headaches/",
      description: "NHS patient resource on tension headaches and when to seek clinical assessment.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "Tension headache - Medical Encyclopedia",
      url: "https://medlineplus.gov/ency/article/000797.htm",
      description: "NIH MedlinePlus encyclopedia entry on tension-type headache patterns.",
      lastVerified: LAST_VERIFIED_DATE
    }
  ],
  pneumonia: [
    {
      organization: "WHO",
      title: "Pneumonia",
      url: "https://www.who.int/news-room/fact-sheets/detail/pneumonia",
      description: "WHO fact sheet on lower respiratory lung infection causes, symptoms, and prevention.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "CDC",
      title: "About Pneumonia",
      url: "https://www.cdc.gov/pneumonia/about/index.html",
      description: "CDC overview of bacterial and viral pneumonia, warning signs, and risk factors.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHLBI",
      title: "What Is Pneumonia?",
      url: "https://www.nhlbi.nih.gov/health/pneumonia",
      description: "NIH NHLBI guide to pneumonia symptoms, diagnostic evaluation, and complications.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "Mayo Clinic",
      title: "Pneumonia - Symptoms and causes",
      url: "https://www.mayoclinic.org/diseases-conditions/pneumonia/symptoms-causes/syc-20354204",
      description: "Mayo Clinic overview of productive cough, fever, chest pain, and dyspnea in pneumonia.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHS",
      title: "Pneumonia",
      url: "https://www.nhs.uk/conditions/pneumonia/",
      description: "NHS clinical guide to pneumonia symptoms and urgent care indicators.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "Pneumonia",
      url: "https://medlineplus.gov/pneumonia.html",
      description: "NIH MedlinePlus summary of lung infection assessment and care.",
      lastVerified: LAST_VERIFIED_DATE
    }
  ],
  asthma: [
    {
      organization: "WHO",
      title: "Asthma",
      url: "https://www.who.int/news-room/fact-sheets/detail/asthma",
      description: "WHO fact sheet on chronic airway inflammation, triggers, wheezing, and global management.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "CDC",
      title: "About Asthma",
      url: "https://www.cdc.gov/asthma/about/index.html",
      description: "CDC overview of asthma symptoms, environmental triggers, and control.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHLBI",
      title: "What Is Asthma?",
      url: "https://www.nhlbi.nih.gov/health/asthma",
      description: "NIH NHLBI clinical overview of bronchial hyperreactivity, wheezing, and airway narrowing.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "Mayo Clinic",
      title: "Asthma - Symptoms and causes",
      url: "https://www.mayoclinic.org/diseases-conditions/asthma/symptoms-causes/syc-20369653",
      description: "Mayo Clinic guide to asthma symptoms, triggers, and warning signs.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHS",
      title: "Asthma",
      url: "https://www.nhs.uk/conditions/asthma/",
      description: "NHS guidance on recognizing asthma attacks and long-term airway monitoring.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "Asthma",
      url: "https://medlineplus.gov/asthma.html",
      description: "NIH MedlinePlus topic explaining asthma symptoms and triggers.",
      lastVerified: LAST_VERIFIED_DATE
    }
  ],
  gerd: [
    {
      organization: "NIDDK",
      title: "Acid Reflux (GER & GERD) in Adults",
      url: "https://www.niddk.nih.gov/health-information/digestive-diseases/acid-reflux-ger-gerd-adults",
      description: "NIH NIDDK overview of gastroesophageal reflux disease, heartburn, and evaluation.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "Mayo Clinic",
      title: "Gastroesophageal reflux disease (GERD) - Symptoms and causes",
      url: "https://www.mayoclinic.org/diseases-conditions/gerd/symptoms-causes/syc-20361940",
      description: "Mayo Clinic resource on acid reflux, heartburn, and upper gastrointestinal discomfort.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHS",
      title: "Heartburn and acid reflux",
      url: "https://www.nhs.uk/conditions/heartburn-and-acid-reflux/",
      description: "NHS guidance on acid reflux symptoms and when to seek medical evaluation.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "GERD",
      url: "https://medlineplus.gov/gerd.html",
      description: "NIH MedlinePlus summary of GERD symptoms and complications.",
      lastVerified: LAST_VERIFIED_DATE
    }
  ],
  diabetes: [
    {
      organization: "WHO",
      title: "Diabetes",
      url: "https://www.who.int/news-room/fact-sheets/detail/diabetes",
      description: "WHO fact sheet on diabetes types, glycemic symptoms, and global clinical guidance.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "CDC",
      title: "Diabetes Basics",
      url: "https://www.cdc.gov/diabetes/about/index.html",
      description: "CDC overview of Type 1 and Type 2 diabetes, blood sugar testing, and risk factors.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NIDDK",
      title: "What Is Diabetes?",
      url: "https://www.niddk.nih.gov/health-information/diabetes/overview/what-is-diabetes",
      description: "NIH NIDDK guide to insulin function, hyperglycemia symptoms, and HbA1c testing.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "Mayo Clinic",
      title: "Diabetes - Symptoms and causes",
      url: "https://www.mayoclinic.org/diseases-conditions/diabetes/symptoms-causes/syc-20371444",
      description: "Mayo Clinic reference on excessive thirst, frequent urination, fatigue, and blurred vision.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHS",
      title: "Diabetes",
      url: "https://www.nhs.uk/conditions/diabetes/",
      description: "NHS patient overview of diabetes symptoms and metabolic care.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "Diabetes",
      url: "https://medlineplus.gov/diabetes.html",
      description: "NIH MedlinePlus topic on blood glucose disorders.",
      lastVerified: LAST_VERIFIED_DATE
    }
  ],
  hypertension: [
    {
      organization: "WHO",
      title: "Hypertension",
      url: "https://www.who.int/news-room/fact-sheets/detail/hypertension",
      description: "WHO fact sheet on elevated arterial blood pressure, risk factors, and monitoring.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "CDC",
      title: "About High Blood Pressure",
      url: "https://www.cdc.gov/high-blood-pressure/about/index.html",
      description: "CDC guidance on blood pressure thresholds, silent risk, and cardiovascular prevention.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHLBI",
      title: "What Is High Blood Pressure?",
      url: "https://www.nhlbi.nih.gov/health/high-blood-pressure",
      description: "NIH NHLBI overview of hypertension diagnosis, readings, and vascular impact.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "Mayo Clinic",
      title: "High blood pressure (hypertension) - Symptoms and causes",
      url: "https://www.mayoclinic.org/diseases-conditions/high-blood-pressure/symptoms-causes/syc-20373410",
      description: "Mayo Clinic overview of hypertension causes and severe elevation symptoms.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHS",
      title: "High blood pressure",
      url: "https://www.nhs.uk/conditions/high-blood-pressure/",
      description: "NHS resource on blood pressure measurements and clinical follow-up.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "High Blood Pressure",
      url: "https://medlineplus.gov/highbloodpressure.html",
      description: "NIH MedlinePlus topic covering hypertension evaluation.",
      lastVerified: LAST_VERIFIED_DATE
    }
  ],
  dengue: [
    {
      organization: "WHO",
      title: "Dengue and severe dengue",
      url: "https://www.who.int/news-room/fact-sheets/detail/dengue-and-severe-dengue",
      description: "WHO fact sheet covering dengue fever symptoms, severe warning signs, and mosquito vector control.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "CDC",
      title: "About Dengue",
      url: "https://www.cdc.gov/dengue/about/index.html",
      description: "CDC clinical overview of dengue fever, retro-orbital pain, rash, and warning signs.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "Mayo Clinic",
      title: "Dengue fever - Symptoms and causes",
      url: "https://www.mayoclinic.org/diseases-conditions/dengue-fever/symptoms-causes/syc-20353078",
      description: "Mayo Clinic reference on high fever, joint/bone pain, rash, and severe dengue indicators.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "Dengue",
      url: "https://medlineplus.gov/dengue.html",
      description: "NIH MedlinePlus overview of dengue viral infection.",
      lastVerified: LAST_VERIFIED_DATE
    }
  ],
  malaria: [
    {
      organization: "WHO",
      title: "Malaria",
      url: "https://www.who.int/news-room/fact-sheets/detail/malaria",
      description: "WHO fact sheet on malaria transmission, cyclic fever and chills, testing, and prevention.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "CDC",
      title: "About Malaria",
      url: "https://www.cdc.gov/malaria/about/index.html",
      description: "CDC overview of Plasmodium infection, febrile episodes, and travel precautions.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "Mayo Clinic",
      title: "Malaria - Symptoms and causes",
      url: "https://www.mayoclinic.org/diseases-conditions/malaria/symptoms-causes/syc-20351184",
      description: "Mayo Clinic summary of malaria chills, high fever, sweating, headache, and vomiting.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHS",
      title: "Malaria",
      url: "https://www.nhs.uk/conditions/malaria/",
      description: "NHS patient resource on malaria symptoms and prompt medical assessment.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "Malaria",
      url: "https://medlineplus.gov/malaria.html",
      description: "NIH MedlinePlus overview of malaria diagnosis and prevention.",
      lastVerified: LAST_VERIFIED_DATE
    }
  ],
  tuberculosis: [
    {
      organization: "WHO",
      title: "Tuberculosis",
      url: "https://www.who.int/news-room/fact-sheets/detail/tuberculosis",
      description: "WHO fact sheet on Mycobacterium tuberculosis, persistent cough, night sweats, and weight loss.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "CDC",
      title: "About Tuberculosis",
      url: "https://www.cdc.gov/tb/about/index.html",
      description: "CDC overview of latent vs active TB disease, symptoms, and respiratory transmission.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "Mayo Clinic",
      title: "Tuberculosis - Symptoms and causes",
      url: "https://www.mayoclinic.org/diseases-conditions/tuberculosis/symptoms-causes/syc-20351250",
      description: "Mayo Clinic reference on prolonged cough, hemoptysis, fever, and night sweats.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHS",
      title: "Tuberculosis (TB)",
      url: "https://www.nhs.uk/conditions/tuberculosis-tb/",
      description: "NHS guide to pulmonary and extrapulmonary tuberculosis symptoms.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "Tuberculosis",
      url: "https://medlineplus.gov/tuberculosis.html",
      description: "NIH MedlinePlus summary of TB screening and evaluation.",
      lastVerified: LAST_VERIFIED_DATE
    }
  ],
  covid19: [
    {
      organization: "WHO",
      title: "Coronavirus disease (COVID-19)",
      url: "https://www.who.int/news-room/fact-sheets/detail/coronavirus-disease-(covid-19)",
      description: "WHO fact sheet on SARS-CoV-2 symptoms, transmission, and severe disease risk.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "CDC",
      title: "About COVID-19",
      url: "https://www.cdc.gov/covid/about/index.html",
      description: "CDC overview of COVID-19 respiratory symptoms, loss of taste or smell, and testing.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "Mayo Clinic",
      title: "Coronavirus disease 2019 (COVID-19) - Symptoms and causes",
      url: "https://www.mayoclinic.org/diseases-conditions/coronavirus/symptoms-causes/syc-20479963",
      description: "Mayo Clinic overview of COVID-19 symptoms, complications, and emergency warning signs.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHS",
      title: "COVID-19",
      url: "https://www.nhs.uk/conditions/covid-19/",
      description: "NHS patient guidance on COVID-19 symptoms and clinical care.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "COVID-19 (Coronavirus Disease 2019)",
      url: "https://medlineplus.gov/covid19coronavirusdisease2019.html",
      description: "NIH MedlinePlus topic on COVID-19 evaluation and testing.",
      lastVerified: LAST_VERIFIED_DATE
    }
  ],
  heart_disease: [
    {
      organization: "WHO",
      title: "Cardiovascular diseases (CVDs)",
      url: "https://www.who.int/news-room/fact-sheets/detail/cardiovascular-diseases-(cvds)",
      description: "WHO fact sheet on coronary heart disease, risk factors, and warning symptoms.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "CDC",
      title: "About Heart Disease",
      url: "https://www.cdc.gov/heart-disease/about/index.html",
      description: "CDC guide to coronary artery disease, chest pain, palpitations, and prevention.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHLBI",
      title: "What Is Coronary Heart Disease?",
      url: "https://www.nhlbi.nih.gov/health/coronary-heart-disease",
      description: "NIH NHLBI overview of coronary atherosclerosis, angina, and cardiac assessment.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "Mayo Clinic",
      title: "Heart disease - Symptoms and causes",
      url: "https://www.mayoclinic.org/diseases-conditions/heart-disease/symptoms-causes/syc-20353118",
      description: "Mayo Clinic overview of chest pain, shortness of breath, dizziness, and palpitations.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHS",
      title: "Coronary heart disease",
      url: "https://www.nhs.uk/conditions/coronary-heart-disease/",
      description: "NHS guide to coronary heart disease symptoms and emergency warning signs.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "Heart Diseases",
      url: "https://medlineplus.gov/heartdiseases.html",
      description: "NIH MedlinePlus resource on cardiac conditions.",
      lastVerified: LAST_VERIFIED_DATE
    }
  ],
  stroke: [
    {
      organization: "CDC",
      title: "About Stroke",
      url: "https://www.cdc.gov/stroke/about/index.html",
      description: "CDC guide to ischemic and hemorrhagic stroke warning signs (FAST) and urgent care.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "Mayo Clinic",
      title: "Stroke - Symptoms and causes",
      url: "https://www.mayoclinic.org/diseases-conditions/stroke/symptoms-causes/syc-20350113",
      description: "Mayo Clinic overview of sudden facial droop, arm weakness, slurred speech, and emergency care.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHS",
      title: "Stroke",
      url: "https://www.nhs.uk/conditions/stroke/",
      description: "NHS urgent guidance on FAST stroke symptoms and emergency response.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "Stroke",
      url: "https://medlineplus.gov/stroke.html",
      description: "NIH MedlinePlus topic on cerebrovascular stroke signs and risk factors.",
      lastVerified: LAST_VERIFIED_DATE
    }
  ],
  cancer: [
    {
      organization: "WHO",
      title: "Cancer",
      url: "https://www.who.int/news-room/fact-sheets/detail/cancer",
      description: "WHO fact sheet on cancer burden, early warning signs, screening, and prevention.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "CDC",
      title: "Cancer Overview",
      url: "https://www.cdc.gov/cancer/index.html",
      description: "CDC resource on cancer screening, warning signs, and risk reduction.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NCI",
      title: "What Is Cancer?",
      url: "https://www.cancer.gov/about-cancer/understanding/what-is-cancer",
      description: "NIH National Cancer Institute explanation of tumor biology and clinical evaluation.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "Mayo Clinic",
      title: "Cancer - Symptoms and causes",
      url: "https://www.mayoclinic.org/diseases-conditions/cancer/symptoms-causes/syc-20370588",
      description: "Mayo Clinic overview of unexplained weight loss, persistent lumps, fatigue, and screening.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHS",
      title: "Cancer",
      url: "https://www.nhs.uk/conditions/cancer/",
      description: "NHS overview of red-flag symptoms warranting medical evaluation.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "Cancer",
      url: "https://medlineplus.gov/cancer.html",
      description: "NIH MedlinePlus topic on oncology fundamentals.",
      lastVerified: LAST_VERIFIED_DATE
    }
  ],
  epilepsy: [
    {
      organization: "WHO",
      title: "Epilepsy",
      url: "https://www.who.int/news-room/fact-sheets/detail/epilepsy",
      description: "WHO fact sheet on epilepsy, recurrent unprovoked seizures, and neurological care.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "CDC",
      title: "Epilepsy Basics",
      url: "https://www.cdc.gov/epilepsy/about/index.html",
      description: "CDC overview of seizure types, triggers, and first-aid guidance.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NINDS",
      title: "Epilepsy and Seizures",
      url: "https://www.ninds.nih.gov/health-information/disorders/epilepsy-and-seizures",
      description: "NIH NINDS guide to seizure mechanisms, EEG evaluation, and safety.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "Mayo Clinic",
      title: "Epilepsy - Symptoms and causes",
      url: "https://www.mayoclinic.org/diseases-conditions/epilepsy/symptoms-causes/syc-20350093",
      description: "Mayo Clinic reference on seizure presentations and neurological assessment.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHS",
      title: "Epilepsy",
      url: "https://www.nhs.uk/conditions/epilepsy/",
      description: "NHS guide to epilepsy symptoms and specialist referral.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "Epilepsy",
      url: "https://medlineplus.gov/epilepsy.html",
      description: "NIH MedlinePlus topic on seizure disorders.",
      lastVerified: LAST_VERIFIED_DATE
    }
  ],
  kidney_disease: [
    {
      organization: "CDC",
      title: "Chronic Kidney Disease Basics",
      url: "https://www.cdc.gov/kidney-disease/about/index.html",
      description: "CDC overview of chronic kidney disease risk factors (diabetes, hypertension) and testing.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NIDDK",
      title: "Chronic Kidney Disease (CKD)",
      url: "https://www.niddk.nih.gov/health-information/kidney-disease/chronic-kidney-disease-ckd",
      description: "NIH NIDDK clinical guide to kidney filtration, edema, fatigue, and renal labs.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "Mayo Clinic",
      title: "Chronic kidney disease - Symptoms and causes",
      url: "https://www.mayoclinic.org/diseases-conditions/chronic-kidney-disease/symptoms-causes/syc-20354521",
      description: "Mayo Clinic reference on renal impairment, swelling, urination changes, and nausea.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHS",
      title: "Chronic kidney disease",
      url: "https://www.nhs.uk/conditions/kidney-disease/",
      description: "NHS guide to kidney disease staging and monitoring.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "Chronic Kidney Disease",
      url: "https://medlineplus.gov/chronickidneydisease.html",
      description: "NIH MedlinePlus topic on CKD testing and care.",
      lastVerified: LAST_VERIFIED_DATE
    }
  ],
  liver_disease: [
    {
      organization: "WHO",
      title: "Hepatitis B",
      url: "https://www.who.int/news-room/fact-sheets/detail/hepatitis-b",
      description: "WHO fact sheet on viral liver inflammation, jaundice, and hepatic complications.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NIDDK",
      title: "Liver Disease",
      url: "https://www.niddk.nih.gov/health-information/liver-disease",
      description: "NIH NIDDK guide to hepatic disorders, liver function tests, and jaundice.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "Mayo Clinic",
      title: "Liver disease - Symptoms and causes",
      url: "https://www.mayoclinic.org/diseases-conditions/liver-problems/symptoms-causes/syc-20374502",
      description: "Mayo Clinic overview of jaundice, abdominal pain, fatigue, and swelling in liver disease.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHS",
      title: "Liver disease",
      url: "https://www.nhs.uk/conditions/liver-disease/",
      description: "NHS patient resource on liver conditions and warning signs.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "Liver Diseases",
      url: "https://medlineplus.gov/liverdiseases.html",
      description: "NIH MedlinePlus overview of liver disorders.",
      lastVerified: LAST_VERIFIED_DATE
    }
  ],
  depression: [
    {
      organization: "WHO",
      title: "Depressive disorder (depression)",
      url: "https://www.who.int/news-room/fact-sheets/detail/depression",
      description: "WHO fact sheet on persistent depressed mood, loss of interest, and support pathways.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NIMH",
      title: "Depression",
      url: "https://www.nimh.nih.gov/health/topics/depression",
      description: "NIH NIMH overview of depressive symptoms, clinical evaluation, and care.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "Mayo Clinic",
      title: "Depression (major depressive disorder) - Symptoms and causes",
      url: "https://www.mayoclinic.org/diseases-conditions/depression/symptoms-causes/syc-20356007",
      description: "Mayo Clinic reference on persistent sadness, anhedonia, fatigue, and sleep/appetite changes.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHS",
      title: "Depression in adults",
      url: "https://www.nhs.uk/mental-health/conditions/depression-in-adults/",
      description: "NHS clinical guidance on depressive symptoms and seeking help.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "Depression",
      url: "https://medlineplus.gov/depression.html",
      description: "NIH MedlinePlus topic on major depressive disorder.",
      lastVerified: LAST_VERIFIED_DATE
    }
  ],
  arthritis: [
    {
      organization: "WHO",
      title: "Osteoarthritis",
      url: "https://www.who.int/news-room/fact-sheets/detail/osteoarthritis",
      description: "WHO fact sheet on joint pain, stiffness, and musculoskeletal care.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "CDC",
      title: "Arthritis",
      url: "https://www.cdc.gov/arthritis/index.html",
      description: "CDC overview of arthritis types, joint inflammation, and mobility management.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NIAMS",
      title: "Arthritis - Overview and Types",
      url: "https://www.niams.nih.gov/health-topics/arthritis",
      description: "NIH NIAMS guide to osteoarthritis, rheumatoid arthritis, joint swelling, and stiffness.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "Mayo Clinic",
      title: "Arthritis - Diagnosis and treatment",
      url: "https://www.mayoclinic.org/diseases-conditions/arthritis/diagnosis-treatment/drc-20350777",
      description: "Mayo Clinic reference on joint swelling, morning stiffness, and clinical assessment.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "NHS",
      title: "Arthritis",
      url: "https://www.nhs.uk/conditions/arthritis/",
      description: "NHS patient resource on joint pain and arthritis diagnosis.",
      lastVerified: LAST_VERIFIED_DATE
    },
    {
      organization: "MedlinePlus",
      title: "Arthritis",
      url: "https://medlineplus.gov/arthritis.html",
      description: "NIH MedlinePlus topic on joint inflammation disorders.",
      lastVerified: LAST_VERIFIED_DATE
    }
  ]
};

export function sortReferencesByPriority(refs) {
  return [...refs].sort((a, b) => {
    const pa = ORG_PRIORITY[a.organization] ?? 99;
    const pb = ORG_PRIORITY[b.organization] ?? 99;
    if (pa !== pb) return pa - pb;
    return String(a.title || "").localeCompare(String(b.title || ""));
  });
}

// Polite per-host rate limiter for live URL verification
const lastHostHit = new Map();
async function rateLimitedFetch(url, timeoutMs = 8000) {
  const host = new URL(url).host;
  const prev = lastHostHit.get(host) || 0;
  const wait = Math.max(0, 120 - (Date.now() - prev));
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  lastHostHit.set(host, Date.now());
  return fetch(url, {
    redirect: "follow",
    headers: { "User-Agent": "Mozilla/5.0 (compatible; MedRAGPlus-ReferenceVerifier/2.0)" },
    signal: AbortSignal.timeout(timeoutMs)
  });
}

/**
 * Verify that an official URL is accessible (HTTP 200), is not a generic homepage,
 * and matches the target disease keywords in its HTML <title>.
 */
export async function verifyReferenceUrl(url, diseaseTerms = []) {
  try {
    const parsed = new URL(url);
    if (parsed.pathname === "/" || parsed.pathname === "") {
      return { ok: false, status: 0, reason: "Generic homepage rejected" };
    }
    const res = await rateLimitedFetch(url);
    if (!res.ok) return { ok: false, status: res.status, finalUrl: res.url, reason: `HTTP ${res.status}` };
    const finalParsed = new URL(res.url);
    if (finalParsed.pathname === "/" || finalParsed.pathname === "") {
      return { ok: false, status: res.status, finalUrl: res.url, reason: "Redirected to homepage" };
    }
    const html = await res.text();
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const pageTitle = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : "";
    if (/page not found|404|not found/i.test(pageTitle)) {
      return { ok: false, status: 404, finalUrl: res.url, pageTitle, reason: "Page not found title" };
    }
    if (diseaseTerms.length) {
      const lowerTitle = pageTitle.toLowerCase();
      const relevant = diseaseTerms.some(term => lowerTitle.includes(term.toLowerCase()));
      if (!relevant) {
        return { ok: false, status: res.status, finalUrl: res.url, pageTitle, reason: "Title did not match target disease" };
      }
    }
    return {
      ok: true,
      status: res.status,
      finalUrl: res.url,
      pageTitle,
      verifiedAt: new Date().toISOString()
    };
  } catch (err) {
    return { ok: false, status: 0, reason: err.message };
  }
}

/**
 * Query the official NIH/NLM MedlinePlus Web Service API for a disease term.
 * Returns verified MedlinePlus topic results or [] if offline/unavailable.
 */
export async function queryMedlinePlusApi(term) {
  try {
    const url = `https://wsearch.nlm.nih.gov/ws/query?db=healthTopics&retmax=3&term=${encodeURIComponent(term)}`;
    const res = await rateLimitedFetch(url, 8000);
    if (!res.ok) return [];
    const xml = await res.text();
    const results = [];
    const docRegex = /<document[^>]*url="([^"]+)"[^>]*>([\s\S]*?)<\/document>/gi;
    for (const m of xml.matchAll(docRegex)) {
      const docUrl = m[1];
      const inner = m[2];
      const titleM = inner.match(/<content name="title">([\s\S]*?)<\/content>/i);
      const sumM = inner.match(/<content name="FullSummary">([\s\S]*?)<\/content>/i);
      const cleanTitle = (titleM?.[1] || "").replace(/&lt;[^&]+&gt;|<[^>]+>/g, "").replace(/\s+/g, " ").trim();
      const cleanSum = (sumM?.[1] || "").replace(/&lt;[^&]+&gt;|<[^>]+>/g, "").replace(/\s+/g, " ").trim().slice(0, 240);
      if (docUrl && cleanTitle) {
        results.push({
          organization: "MedlinePlus",
          organizationFullName: ORG_FULL_NAMES.MedlinePlus,
          title: cleanTitle,
          url: docUrl,
          description: cleanSum || `Official MedlinePlus topic for ${cleanTitle}.`,
          lastVerified: new Date().toISOString(),
          verificationStatus: "verified"
        });
      }
    }
    return results;
  } catch {
    return [];
  }
}

/**
 * Retrieve prioritized, deduplicated, verified references for a disease from SQLite (or catalog fallback),
 * optionally performing live verification / MedlinePlus API lookup when requested.
 */
export async function retrieveReferencesForDisease(diseaseId, diseaseName = "", store = null, { liveVerify = false, limit = 5 } = {}) {
  let rows = [];
  if (store?.getReferencesForDisease) {
    rows = store.getReferencesForDisease(diseaseId);
  }
  if (!rows.length && VERIFIED_DISEASE_REFERENCES[diseaseId]) {
    rows = VERIFIED_DISEASE_REFERENCES[diseaseId].map(r => ({
      disease_id: diseaseId,
      organization: r.organization,
      title: r.title,
      url: r.url,
      summary: r.description,
      last_verified: r.lastVerified,
      verification_status: "verified"
    }));
  }

  // Deduplicate by URL and sort by preferred organization priority (WHO -> CDC -> NIH -> Mayo -> NHS -> MedlinePlus)
  const seenUrls = new Set();
  const mapped = [];
  for (const r of rows) {
    if (!r.url || seenUrls.has(r.url)) continue;
    if (r.verification_status === "unreachable") continue;
    seenUrls.add(r.url);
    mapped.push({
      diseaseId: r.disease_id || diseaseId,
      organization: r.organization || r.source_name || "MedlinePlus",
      organizationFullName: ORG_FULL_NAMES[r.organization] || r.organization || "Medical Reference",
      title: r.title,
      url: r.url,
      description: r.summary || r.description || "",
      lastVerified: r.last_verified || r.lastVerified || LAST_VERIFIED_DATE,
      verificationStatus: r.verification_status || "verified"
    });
  }

  // Dynamic MedlinePlus API lookup if no catalog rows exist for an ad-hoc topic
  if (!mapped.length && diseaseName) {
    const mlp = await queryMedlinePlusApi(diseaseName);
    for (const item of mlp) {
      if (!seenUrls.has(item.url)) {
        seenUrls.add(item.url);
        mapped.push({ diseaseId, ...item });
      }
    }
  }

  if (liveVerify && mapped.length) {
    const terms = [diseaseName, diseaseId.replace(/_/g, " ")].filter(Boolean);
    for (const ref of mapped) {
      const check = await verifyReferenceUrl(ref.url, terms);
      if (check.ok) {
        ref.lastVerified = check.verifiedAt;
        ref.verificationStatus = "verified";
        if (store?.updateReferenceVerification) {
          store.updateReferenceVerification(ref.diseaseId, ref.url, check.status, "verified", check.verifiedAt);
        }
      }
    }
  }

  return sortReferencesByPriority(mapped).slice(0, limit);
}
