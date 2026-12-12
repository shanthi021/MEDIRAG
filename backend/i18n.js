import { normalizeLang } from "./languages.js";
import { getUiPack } from "./locales.js";

export { normalizeLang };

export function getDisclaimer(lang) {
  return getUiPack(lang).safetyBanner;
}

export function getPdfDisclaimer(lang) {
  return getUiPack(lang).pdfDisclaimer;
}

export function getEngineName(lang, isLlm = false) {
  const pack = getUiPack(lang);
  return isLlm ? pack.engineLlm : pack.engineFallback;
}

export const DISCLAIMERS = new Proxy(
  {},
  {
    get(_target, prop) {
      return getDisclaimer(String(prop));
    }
  }
);

export const ENGINE_NAMES = new Proxy(
  {},
  {
    get(_target, prop) {
      return getEngineName(String(prop), false);
    }
  }
);

export const STATUS_LABELS = {
  en: {
    reported: "reported",
    denied: "denied",
    uncertain: "uncertain",
    historical: "historical",
    "family history": "family history"
  },
  te: {
    reported: "నమోదైంది",
    denied: "లేదని చెప్పారు",
    uncertain: "అనిశ్చితం",
    historical: "గత చరిత్ర",
    "family history": "కుటుంబ చరిత్ర"
  },
  hi: {
    reported: "दर्ज",
    denied: "नकारा गया",
    uncertain: "अनिश्चित",
    historical: "पिछला इतिहास",
    "family history": "पारिवारिक इतिहास"
  }
};

export function getStatusLabel(status, lang) {
  const code = normalizeLang(lang);
  if (STATUS_LABELS[code]?.[status]) return STATUS_LABELS[code][status];
  const pack = getUiPack(code);
  if (status === "reported") return pack.kgPositive || "reported";
  if (status === "denied") return pack.kgDenied || "denied";
  if (status === "uncertain") return pack.uncertainFindings || "uncertain";
  return STATUS_LABELS.en[status] || status;
}

const ERROR_MAP = {
  te: {
    "Authentication required. Please sign in.": "ప్రమాణీకరణ అవసరం. దయచేసి సైన్ ఇన్ చేయండి.",
    "This action requires a patient account.": "ఈ చర్యకు రోగి ఖాతా అవసరం.",
    "This action requires a doctor account.": "ఈ చర్యకు డాక్టర్ ఖాతా అవసరం.",
    "Invalid email, password, or selected portal role.": "తప్పు ఇమెయిల్, పాస్‌వర్డ్ లేదా ఎంచుకున్న పోర్టల్ పాత్ర.",
    "An account with this email already exists.": "ఈ ఇమెయిల్‌తో ఇప్పటికే ఖాతా ఉంది.",
    "Case not found.": "కేసు కనుగొనబడలేదు.",
    "You are not authorized to access this case record.": "ఈ కేసు రికార్డును చూడటానికి మీకు అనుమతి లేదు.",
    "You are not assigned to this patient's case.": "మీరు ఈ రోగి కేసుకు కేటాయించబడలేదు."
  },
  hi: {
    "Authentication required. Please sign in.": "प्रमाणीकरण आवश्यक है। कृपया साइन इन करें।",
    "Case not found.": "मामला नहीं मिला।",
    "You are not authorized to access this case record.": "इस मामले को देखने की अनुमति नहीं है।",
    "Invalid email, password, or selected portal role.": "अमान्य ईमेल, पासवर्ड या पोर्टल भूमिका।"
  },
  es: {
    "Authentication required. Please sign in.": "Autenticación requerida. Por favor inicie sesión.",
    "Case not found.": "Caso no encontrado.",
    "You are not authorized to access this case record.": "No tiene autorización para acceder a este registro.",
    "Invalid email, password, or selected portal role.": "Correo, contraseña o rol de portal inválido."
  },
  fr: {
    "Authentication required. Please sign in.": "Authentification requise. Veuillez vous connecter.",
    "Case not found.": "Dossier introuvable.",
    "You are not authorized to access this case record.": "Vous n'êtes pas autorisé à accéder à ce dossier."
  },
  de: {
    "Authentication required. Please sign in.": "Anmeldung erforderlich.",
    "Case not found.": "Fall nicht gefunden.",
    "You are not authorized to access this case record.": "Keine Berechtigung für diesen Fall."
  },
  ar: {
    "Authentication required. Please sign in.": "المصادقة مطلوبة. يرجى تسجيل الدخول.",
    "Case not found.": "الحالة غير موجودة.",
    "You are not authorized to access this case record.": "غير مصرح لك بالوصول إلى هذا السجل."
  }
};

export function localizeError(msg, lang) {
  const code = normalizeLang(lang);
  return ERROR_MAP[code]?.[msg] || msg;
}

export function localizeNotification(n, lang) {
  const code = normalizeLang(lang);
  if (code === "en") return n;
  if (code === "te") {
    let title = n.title;
    let message = n.message;
    if (title === "New patient submission") title = "కొత్త రోగి నివేదిక సమర్పణ";
    else if (title === "New patient assigned") title = "కొత్త రోగి కేటాయించబడ్డారు";
    else if (title === "Follow-up answers submitted") title = "తదుపరి ప్రశ్నల సమాధానాలు సమర్పించబడ్డాయి";
    else if (title === "Doctor review completed") title = "డాక్టర్ సమీక్ష పూర్తయింది";
    else if (title === "Doctor updated case status") title = "డాక్టర్ కేసు స్థితిని నవీకరించారు";

    if (message.includes("was submitted for your clinical review")) {
      message = message.replace(/^A new assessment "(.*)" was submitted for your clinical review\.$/, 'మీ వైద్య సమీక్ష కోసం కొత్త అంచనా "$1" సమర్పించబడింది.');
    } else if (message.includes("selected you as their reviewing doctor")) {
      message = message.replace(/^(.*) selected you as their reviewing doctor\.$/, "$1 మిమ్మల్ని తమ సమీక్ష డాక్టర్‌గా ఎంచుకున్నారు.");
    } else if (message.includes("Patient submitted follow-up answers")) {
      message = message.replace(/^Patient submitted follow-up answers for "(.*)"\.$/, '"$1" కేసు కోసం రోగి తదుపరి సమాధానాలు సమర్పించారు.');
    } else if (message.includes("Your doctor finalized clinical feedback")) {
      message = message.replace(/^Your doctor finalized clinical feedback for "(.*)"\.$/, '"$1" కేసు కోసం మీ డాక్టర్ తుది వైద్య సూచనలను అందించారు.');
    }
    return { ...n, title, message };
  }
  return n;
}
