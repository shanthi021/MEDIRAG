import { renderLanguageOptions, t } from "./i18n.js";

export const esc = value =>
  String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Lucide-style 24x24 clinical SVG path dictionary
const paths = {
  home: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
  plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  work: '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect width="8" height="4" x="8" y="2" rx="1"/>',
  chart: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  text: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/>',
  speech: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  menu: '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
  graph: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  pdf: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><path d="M12 18v-6"/><path d="m9 15 3 3 3-3"/>',
  external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/>',
  check: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  stethoscope: '<path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3"/><path d="M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4"/><circle cx="20" cy="10" r="2"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
  rotateCcw: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  arrowUpDown: '<path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  chevronLeft: '<path d="m15 18-6-6 6-6"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  building: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',
  award: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
  sparkles: '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>',
  userCheck: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  edit: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>'
};

export function icon(name, size = 18) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name] || paths.activity}</svg>`;
}

export function logo() {
  return `<span class="brandmark"><svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect x="13" y="4" width="6" height="24" rx="2" fill="#FFFFFF"/><rect x="4" y="13" width="24" height="6" rx="2" fill="#DDD6FE"/></svg></span>`;
}

export function getModes(lang = "en") {
  return [
    ["text", t("textInput", lang), t("textDesc", lang)],
    ["speech", t("speechInput", lang), t("speechDesc", lang)],
    ["image", t("imageInput", lang), t("imageDesc", lang)]
  ];
}

export const modes = getModes("en");

export function heading(title, description, action = "") {
  return `<header class="pagehead">
    <div>
      <h1>${esc(title)}</h1>
      ${description ? `<p>${esc(description)}</p>` : ""}
    </div>
    ${action ? `<div class="page-actions">${action}</div>` : ""}
  </header>`;
}

export function modeIcon(mode) {
  const clean = ["text", "speech", "image"].includes(mode) ? mode : "text";
  return `<span class="modeico ${clean}">${icon(clean, 19)}</span>`;
}

export function statusPill(status, lang = "en") {
  const map = {
    submitted: { label: t("statusSubmitted", lang), cls: "info" },
    in_review: { label: t("statusInReview", lang), cls: "navy" },
    follow_up_needed: { label: t("statusFollowUp", lang), cls: "warn" },
    reviewed: { label: t("statusReviewed", lang), cls: "ok" }
  };
  const info = map[status] || { label: status || t("statusSubmitted", lang), cls: "info" };
  return `<span class="pill ${info.cls}">${esc(info.label)}</span>`;
}

export function caseRows(rows, { role = "patient", lang = "en" } = {}) {
  if (!rows.length) {
    return `<div class="empty-card"><div class="empty-ico">${icon("work", 22)}</div><p>${esc(t("noCases", lang))}</p></div>`;
  }
  return `<div class="caselist">${rows
    .map(c => {
      const party =
        role === "doctor"
          ? c.patient_name
            ? `${t("patientPrefix", lang)} ${c.patient_name}`
            : t("teachingSampleLabel", lang)
          : c.doctor_name
          ? `${t("doctorPrefix", lang)} ${c.doctor_name}`
          : c.sample
          ? t("teachingSampleLabel", lang)
          : t("noDoctorAssigned", lang);
      const specBadge =
        c.case_specialization || c.recommended_specialization
          ? `<span class="badge badge-teal">${esc(c.case_specialization || c.recommended_specialization)}</span>`
          : "";
      return `<a href="#case/${encodeURIComponent(c.id)}" class="caserow">
        ${modeIcon((c.modes?.[0] || "text").toLowerCase())}
        <span class="caseid">
          <strong>${esc(c.title)}</strong>
          <small>${esc((c.modes || ["Text"]).join(" + "))} · ${esc(party)}${
        c.pendingQuestions ? ` · ${c.pendingQuestions} ${esc(t("followupCountLabel", lang))}` : ""
      }</small>
        </span>
        ${specBadge}
        ${statusPill(c.status, lang)}
        <span class="rowmeta">${c.references ?? 0} ${esc(t("refsLabel", lang))}</span>
        <span class="rowdate">${esc(new Date(c.created).toLocaleDateString(undefined, { month: "short", day: "numeric" }))}</span>
        <span class="openlabel">${esc(t("openLabel", lang))} ${icon("chevronRight", 14)}</span>
      </a>`;
    })
    .join("")}</div>`;
}

export function shell(user = null, lang = "en", unreadCount = 0) {
  const langSelect = `
    <select id="langToggle" class="langselect" aria-label="${esc(t("displayLanguage", lang))}">
      ${renderLanguageOptions(lang, {
        includeAuto: false,
        indianLabel: t("indianLanguages", lang),
        internationalLabel: t("internationalLanguages", lang)
      })}
    </select>
  `;

  if (!user) {
    return `
      <div class="auth-shell">
        <header class="auth-top">
          <a href="#auth" class="brand">${logo()}<span>MedRAG<em class="plus">+</em></span></a>
          <div class="auth-actions">
            ${langSelect}
            <a href="#about" class="quiet smallbtn">${icon("info", 15)}<span>${esc(t("about", lang))}</span></a>
          </div>
        </header>
        <main id="main" tabindex="-1"></main>
        <footer class="auth-foot">MedRAG+ · ${esc(t("safetyBanner", lang))}</footer>
      </div>
    `;
  }

  const isDoctor = user.role === "doctor";
  const links = isDoctor
    ? [
        ["doctor/dashboard", t("dashboard", lang), "home"],
        ["doctor/patients", t("assignedPatients", lang), "users"],
        ["doctor/submissions", t("newSubmissions", lang), "activity"],
        ["doctor/reviewed", t("reviewedCases", lang), "check"],
        ["doctor/profile", t("profileNav", lang), "user"],
        ["notifications", t("notificationsTitle", lang), "bell"],
        ["library", t("knowledgeLibrary", lang), "book"],
        ["settings", t("settingsNav", lang), "globe"],
        ["about", t("about", lang), "info"],
        ["support", t("support", lang), "help"]
      ]
    : [
        ["patient/dashboard", t("dashboard", lang), "home"],
        ["patient/new", t("newAssessment", lang), "plus"],
        ["patient/followups", t("followUps", lang), "activity"],
        ["patient/history", t("assessmentHistory", lang), "chart"],
        ["patient/feedback", t("doctorFeedback", lang), "stethoscope"],
        ["patient/profile", t("profileNav", lang), "user"],
        ["notifications", t("notificationsTitle", lang), "bell"],
        ["library", t("knowledgeLibrary", lang), "book"],
        ["settings", t("settingsNav", lang), "globe"],
        ["about", t("about", lang), "info"],
        ["support", t("support", lang), "help"]
      ];

  const initials = (user.full_name || "U")
    .split(/\s+/)
    .map(w => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const avatarHtml = user.avatar_url
    ? `<img src="${esc(user.avatar_url)}" alt="">`
    : esc(initials);

  const roleSubtitle = isDoctor
    ? user.profile?.primarySpecialization || user.profile?.specialty || t("doctorRoleLabel", lang)
    : t("patientRoleLabel", lang);

  return `
    <aside id="sidebar" aria-label="Primary navigation">
      <div class="sidehead">
        <a href="#${isDoctor ? "doctor/dashboard" : "patient/dashboard"}" class="brand">${logo()}<span class="brand-text">MedRAG<em class="plus">+</em></span></a>
        <button id="collapseSidebar" class="iconbtn collapse-btn" type="button" title="Collapse sidebar" aria-label="Collapse sidebar">
          ${icon("chevronLeft", 17)}
        </button>
      </div>
      <div class="navgroup">${esc(isDoctor ? t("portalNavDoctor", lang) : t("portalNavPatient", lang))}</div>
      <nav>
        ${links
          .map(
            ([route, label, ico], idx) =>
              `${idx === (isDoctor ? 6 : 7) ? `<div class="navgroup secondary">${esc(t("resourcesNav", lang))}</div>` : ""}<a data-nav="${route}" href="#${route}" title="${esc(label)}"><span class="nav-ico">${icon(ico, 18)}</span><span class="nav-label">${esc(label)}</span></a>`
          )
          .join("")}
      </nav>
      <div class="sidefoot">
        <span class="footicon">${icon(isDoctor ? "stethoscope" : "shield", 18)}</span>
        <div class="sidefoot-meta">
          <strong>${esc(user.full_name)}</strong>
          <small>${esc(roleSubtitle)}</small>
        </div>
      </div>
    </aside>
    <button id="scrim" aria-label="Close navigation"></button>
    <div class="frame">
      <header class="top">
        <div class="topleft">
          <button id="menu" class="iconbtn" type="button" aria-label="Toggle navigation" aria-expanded="false">${icon("menu", 19)}</button>
          <div class="crumb">MedRAG+ <span>/</span> <b id="crumb">${esc(t("dashboard", lang))}</b></div>
        </div>
        <div class="topright">
          ${langSelect}
          <div class="popover-anchor">
            <button id="notifBellBtn" type="button" class="iconbtn top-action-btn" aria-label="${esc(t("notificationsTitle", lang))}" aria-expanded="false">
              ${icon("bell", 18)}
              ${unreadCount > 0 ? `<span class="bell-badge" id="bellCountBadge">${unreadCount}</span>` : ""}
            </button>
            <div id="notifPopover" class="popover-panel" hidden></div>
          </div>
          <div class="popover-anchor">
            <button id="userMenuBtn" type="button" class="user-trigger" aria-expanded="false">
              <span class="avatar">${avatarHtml}</span>
              <span class="user-trigger-text">
                <strong>${esc(user.full_name)}</strong>
                <small>${esc(roleSubtitle)}</small>
              </span>
              ${icon("chevronDown", 15)}
            </button>
            <div id="userPopover" class="popover-panel user-popover" hidden>
              <div class="popover-header">
                <strong>${esc(user.full_name)}</strong>
                <div class="hint" style="margin:2px 0 0">${esc(user.email)}</div>
                <span class="badge badge-navy" style="margin-top:6px">${esc(roleSubtitle)}</span>
              </div>
              <a href="#${isDoctor ? "doctor/profile" : "patient/profile"}" class="popover-item">${icon("user", 15)}<span>${esc(t("profileNav", lang))}</span></a>
              <a href="#notifications" class="popover-item">${icon("bell", 15)}<span>${esc(t("notificationsTitle", lang))}</span></a>
              <a href="#settings" class="popover-item">${icon("globe", 15)}<span>${esc(t("settingsNav", lang))}</span></a>
              <button id="logoutBtn" type="button" class="popover-item popover-danger">${icon("logout", 15)}<span>${esc(t("logout", lang))}</span></button>
            </div>
          </div>
        </div>
      </header>
      <div class="safety-strip">${icon("shield", 15)} <span>${esc(t("safetyBanner", lang))}</span></div>
      <main id="main" tabindex="-1"></main>
      <footer>
        <strong>MedRAG+ · Clinical Decision Support Platform</strong>
        <span>${esc(t("footerNote", lang))}</span>
      </footer>
    </div>
  `;
}
