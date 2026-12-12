import { esc, icon, heading, modeIcon, getModes, caseRows, shell, statusPill } from "./components.js";
import { workspace, stopSpeech, loadSavedDraft } from "./workspace.js";
import { renderKnowledgeGraph } from "./graphView.js";
import { getLanguageMeta, getLanguages, getTranslationStatus, loadLanguagePack, renderLanguageOptions, t } from "./i18n.js";
import {
  mountDoctorDirectory,
  mountSpecializationPicker,
  renderCategorizedSpecialtyOptions,
  renderDoctorCardHtml,
  setSpecializationCategories
} from "./specializations.js";
import {
  bindTableRowLinks,
  confirmModal,
  getCasePriorityBadge,
  paginateList,
  renderCrudActions,
  renderDataTable,
  renderEmptyState,
  renderPagination,
  renderSkeletonPage,
  renderStatCard,
  showToast
} from "./ui.js";

const state = {
  user: null,
  lang: localStorage.getItem("medrag_lang") || "en",
  inputLang: localStorage.getItem("medrag_input_lang") || "auto",
  token: localStorage.getItem("medrag_token") || "",
  unreadCount: 0
};

async function api(path, opts = {}) {
  const headers = { ...(opts.headers || {}), "X-MedRAG-Lang": state.lang };
  if (state.token) headers["Authorization"] = "Bearer " + state.token;
  const response = await fetch(path, { ...opts, headers, credentials: "same-origin" });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(body.error || "Request failed.");
    err.status = response.status;
    throw err;
  }
  return body;
}

async function applyLanguage(nextLang, { persistUser = true } = {}) {
  state.lang = nextLang || "en";
  localStorage.setItem("medrag_lang", state.lang);
  await loadLanguagePack(state.lang);
  if (persistUser && state.user) {
    try {
      const res = await api("/api/auth/language", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayLanguage: state.lang })
      });
      state.user = res.user;
    } catch {}
  }
}

function closeTopPopovers() {
  document.querySelectorAll(".popover-panel").forEach(p => (p.hidden = true));
  document.querySelector("#notifBellBtn")?.setAttribute("aria-expanded", "false");
  document.querySelector("#userMenuBtn")?.setAttribute("aria-expanded", "false");
}

function renderShell() {
  document.querySelector("#shell").innerHTML = shell(state.user, state.lang, state.unreadCount);
  const collapsed = localStorage.getItem("medrag_sidebar_collapsed") === "1";
  document.body.classList.toggle("sidebar-collapsed", Boolean(state.user && collapsed));

  const langEl = document.querySelector("#langToggle");
  if (langEl) {
    langEl.onchange = async e => {
      await applyLanguage(e.target.value);
      renderShell();
      route();
    };
  }
  const collapseBtn = document.querySelector("#collapseSidebar");
  if (collapseBtn) {
    collapseBtn.onclick = () => {
      const isCol = document.body.classList.toggle("sidebar-collapsed");
      localStorage.setItem("medrag_sidebar_collapsed", isCol ? "1" : "0");
    };
  }

  const bellBtn = document.querySelector("#notifBellBtn");
  const notifPop = document.querySelector("#notifPopover");
  if (bellBtn && notifPop) {
    bellBtn.onclick = async e => {
      e.stopPropagation();
      const willOpen = notifPop.hidden;
      closeTopPopovers();
      if (!willOpen) return;
      notifPop.hidden = false;
      bellBtn.setAttribute("aria-expanded", "true");
      notifPop.innerHTML = `<div class="popover-header"><strong>${esc(t("notificationsTitle", state.lang))}</strong></div><p class="hint" style="padding:12px 14px">${esc(t("loading", state.lang))}</p>`;
      try {
        const res = await api("/api/notifications");
        const notifs = res.notifications || [];
        const unread = notifs.filter(n => !n.is_read).length;
        state.unreadCount = unread;
        const badge = document.querySelector("#bellCountBadge");
        if (badge) {
          badge.textContent = String(unread);
          badge.hidden = unread === 0;
        }
        notifPop.innerHTML = `
          <div class="popover-header sectionhead" style="margin:0">
            <strong>${esc(t("notificationsTitle", state.lang))}</strong>
            ${unread ? `<button type="button" id="popMarkRead" class="textlink" style="background:none;border:0">${esc(t("markAllRead", state.lang))}</button>` : ""}
          </div>
          <div class="popover-list">
            ${
              notifs.length
                ? notifs
                    .slice(0, 8)
                    .map(
                      n => `<div class="popover-notif-item ${!n.is_read ? "unread" : ""}" style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start">
                        <a href="${n.case_id ? `#case/${encodeURIComponent(n.case_id)}` : `#${state.user.role}/dashboard`}" style="flex:1;min-width:0">
                          <strong>${esc(n.title)}</strong>
                          <div class="hint" style="margin:2px 0 0">${esc(n.message)}</div>
                        </a>
                        <button type="button" class="iconbtn" data-del-notif="${esc(n.id)}" title="Delete notification" aria-label="Delete notification">${icon("x", 14)}</button>
                      </div>`
                    )
                    .join("")
                : `<p class="hint" style="padding:14px;margin:0">${esc(t("noNotifications", state.lang))}</p>`
            }
          </div>
          <a href="#notifications" class="popover-item" style="border-top:1px solid var(--border);justify-content:center">${icon("bell", 14)}<span>${esc(t("viewAll", state.lang))}</span></a>`;
        notifPop.querySelectorAll("[data-del-notif]").forEach(btn => {
          btn.onclick = async ev => {
            ev.stopPropagation();
            await api(`/api/notifications/${encodeURIComponent(btn.dataset.delNotif)}`, { method: "DELETE" });
            showToast("Notification deleted.", "success");
            closeTopPopovers();
            route();
          };
        });
        notifPop.querySelector("#popMarkRead")?.addEventListener("click", async ev => {
          ev.stopPropagation();
          await api("/api/notifications/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
          state.unreadCount = 0;
          closeTopPopovers();
          renderShell();
          route();
          showToast(t("markAllRead", state.lang), "success");
        });
      } catch (err) {
        notifPop.innerHTML = `<p class="hint error" style="padding:14px">${esc(err.message)}</p>`;
      }
    };
  }

  const userBtn = document.querySelector("#userMenuBtn");
  const userPop = document.querySelector("#userPopover");
  if (userBtn && userPop) {
    userBtn.onclick = e => {
      e.stopPropagation();
      const willOpen = userPop.hidden;
      closeTopPopovers();
      if (willOpen) {
        userPop.hidden = false;
        userBtn.setAttribute("aria-expanded", "true");
      }
    };
  }

  const logoutBtn = document.querySelector("#logoutBtn");
  if (logoutBtn) {
    logoutBtn.onclick = async () => {
      closeTopPopovers();
      const confirmed = await confirmModal({
        title: t("logout", state.lang),
        message: "End your current MedRAG+ clinical session?",
        confirmLabel: t("logout", state.lang)
      });
      if (!confirmed) return;
      try {
        await api("/api/auth/logout", { method: "POST" });
      } catch {}
      state.user = null;
      state.token = "";
      state.unreadCount = 0;
      localStorage.removeItem("medrag_token");
      document.body.classList.remove("sidebar-collapsed");
      renderShell();
      location.hash = "auth";
    };
  }
  const menu = document.querySelector("#menu");
  const scrim = document.querySelector("#scrim");
  if (menu && scrim) {
    const toggle = () => {
      const on = document.body.classList.toggle("menu-open");
      menu.setAttribute("aria-expanded", String(on));
    };
    menu.onclick = toggle;
    scrim.onclick = toggle;
  }
}

function getMain() {
  return document.querySelector("#main");
}

function renderAuth(doctors = [], initialTab = "login", initialRole = "patient") {
  const main = getMain();
  let modeTab = initialTab;
  let roleTab = initialRole;

  const paint = () => {
    const lang = state.lang;
    const isPatient = roleTab === "patient";
    const isReg = modeTab === "register";
    const renderPatDocOpts = (specFilter = "") => {
      const needle = specFilter.trim().toLowerCase();
      return doctors
        .filter(d => {
          if (!needle) return true;
          const specs = [d.primarySpecialization || d.specialty || "", ...(d.additionalSpecializations || [])];
          return specs.some(s => s.toLowerCase() === needle || s.toLowerCase().includes(needle));
        })
        .map(d => {
          const prim = d.primarySpecialization || d.specialty || "General Physician";
          const exp = d.yearsExperience ? ` · ${d.yearsExperience}y` : "";
          return `<option value="${esc(d.id)}">${esc(d.full_name)} · ${esc(prim)}${esc(exp)}${d.hospital ? ` (${esc(d.hospital)})` : ""}</option>`;
        })
        .join("");
    };

    const authImageSrc = isReg ? "/assets/auth-register.png" : "/assets/auth-signin.png";
    const authVisualAlt = isReg
      ? "Modern clinical tablet displaying AI knowledge network and stethoscope"
      : "Doctor consulting calmly with a patient using a digital tablet";

    main.innerHTML = `
      <div class="auth-grid">
        <section class="auth-visual-panel">
          <div class="auth-visual-media">
            <img class="auth-visual-img" src="${authImageSrc}" alt="${esc(authVisualAlt)}">
          </div>
          <div class="auth-visual-caption">
            <div class="eyebrow">${icon("activity", 15)} ${esc(t("brand", lang))} · Clinical SaaS</div>
            <h2>${esc(t("tagline", lang))}</h2>
            <p>${esc(t("safetyBanner", lang))}</p>
            <div class="tags" style="margin-top:6px">
              <span class="badge badge-teal">${esc(t("knowledgeGraph", lang))}</span>
              <span class="badge badge-navy">${esc(t("textInput", lang))} · ${esc(t("speechInput", lang))} · ${esc(t("imageInput", lang))}</span>
            </div>
          </div>
        </section>

        <section class="panel auth-card">
          <div class="role-switch" role="tablist" aria-label="Portal role">
            <button type="button" data-role="patient" class="${isPatient ? "selected" : ""}">${icon("users", 16)}${esc(t("patientPortal", lang))}</button>
            <button type="button" data-role="doctor" class="${!isPatient ? "selected" : ""}">${icon("stethoscope", 16)}${esc(t("doctorPortal", lang))}</button>
          </div>
          <div class="modes" style="margin-top:14px">
            <button type="button" data-tab="login" class="${!isReg ? "selected" : ""}">${esc(t("signIn", lang))}</button>
            <button type="button" data-tab="register" class="${isReg ? "selected" : ""}">${esc(t("register", lang))}</button>
          </div>

          <form id="authForm">
            ${
              isReg
                ? `<label class="label" for="fullName">${esc(t("fullName", lang))}</label>
                   <input id="fullName" required minlength="2" maxlength="100">`
                : ""
            }
            <label class="label" for="authEmail">${esc(t("email", lang))}</label>
            <input id="authEmail" type="email" required placeholder="name@example.com">

            <label class="label" for="authPass">${esc(t("password", lang))}</label>
            <input id="authPass" type="password" required minlength="${isReg ? 8 : 1}">

            ${
              isReg
                ? `<div class="fieldrow" style="margin:0">
                     <div>
                       <label class="label" for="prefLang">${esc(t("displayLanguage", lang))}</label>
                       <select id="prefLang">
                         ${renderLanguageOptions(lang, {
                           includeAuto: false,
                           indianLabel: t("indianLanguages", lang),
                           internationalLabel: t("internationalLanguages", lang)
                         })}
                       </select>
                     </div>
                     <div>
                       <label class="label" for="prefInLang">${esc(t("inputLanguage", lang))}</label>
                       <select id="prefInLang">
                         ${renderLanguageOptions(state.inputLang || "auto", {
                           includeAuto: true,
                           autoLabel: t("autoDetect", lang),
                           indianLabel: t("indianLanguages", lang),
                           internationalLabel: t("internationalLanguages", lang)
                         })}
                       </select>
                     </div>
                   </div>`
                : ""
            }

            ${
              isReg && isPatient
                ? `<div class="fieldrow" style="margin:0">
                     <div><label class="label" for="patAge">Age</label><input id="patAge" type="number" min="1" max="120"></div>
                     <div><label class="label" for="patSex">Sex</label><select id="patSex"><option value="">--</option><option value="Female">Female</option><option value="Male">Male</option><option value="Other">Other</option></select></div>
                   </div>
                   <div class="fieldrow" style="margin:0">
                     <div>
                       <label class="label" for="patDocSpec">${esc(t("filterBySpecialization", lang))}</label>
                       <select id="patDocSpec">
                         ${renderCategorizedSpecialtyOptions("", { includeAll: true, allLabel: t("allSpecializations", lang) })}
                       </select>
                     </div>
                     <div>
                       <label class="label" for="patDoc">${esc(t("selectDoctor", lang))}</label>
                       <select id="patDoc"><option value="">--</option>${renderPatDocOpts()}</select>
                     </div>
                   </div>`
                : ""
            }

            ${
              isReg && !isPatient
                ? `<div id="docSpecPicker"></div>
                   <div class="fieldrow" style="margin:0">
                     <div><label class="label" for="docQual">${esc(t("qualificationLabel", lang))} *</label><input id="docQual" required placeholder="MD (Internal Medicine), MBBS"></div>
                     <div><label class="label" for="docRegNo">${esc(t("registrationNumberLabel", lang))} *</label><input id="docRegNo" required placeholder="NMC-2026-10421"></div>
                   </div>
                   <div class="fieldrow" style="margin:0">
                     <div><label class="label" for="docExp">${esc(t("yearsExperienceLabel", lang))} *</label><input id="docExp" type="number" min="0" max="75" required placeholder="5"></div>
                     <div><label class="label" for="docHosp">${esc(t("hospitalClinicLabel", lang))} *</label><input id="docHosp" required placeholder="City Care Hospital"></div>
                   </div>
                   <label class="label" for="docAvail">${esc(t("consultationAvailabilityLabel", lang))} *</label>
                   <input id="docAvail" required placeholder="Mon-Sat, 09:00-17:00">`
                : ""
            }

            <div id="authStatus" class="statusline" role="status"></div>
            <button type="submit" class="btn" style="width:100%;margin-top:6px">
              ${isReg ? esc(t("register", lang)) : esc(t("signIn", lang))} · ${esc(
      isPatient ? t("patientRoleLabel", lang) : t("doctorRoleLabel", lang)
    )}
            </button>
          </form>

          ${
            !isReg
              ? `<div class="demo-box">
                   <div class="row" style="margin-top:8px">
                     <button type="button" class="quiet smallbtn" id="fillDemoPatient">Demo ${esc(t("patientRoleLabel", lang))}</button>
                     <button type="button" class="quiet smallbtn" id="fillDemoDoctor1">Demo ${esc(t("doctorRoleLabel", lang))} (Ananya)</button>
                     <button type="button" class="quiet smallbtn" id="fillDemoDoctor2">Demo ${esc(t("doctorRoleLabel", lang))} (Rajesh)</button>
                   </div>
                 </div>`
              : ""
          }
        </section>
      </div>
    `;

    let specPicker = null;
    if (isReg && !isPatient) {
      specPicker = mountSpecializationPicker(main.querySelector("#docSpecPicker"), {
        allowAdditional: true,
        required: true,
        lang
      });
    }
    if (isReg && isPatient) {
      main.querySelector("#patDocSpec")?.addEventListener("change", e => {
        const patDoc = main.querySelector("#patDoc");
        if (patDoc) patDoc.innerHTML = `<option value="">--</option>${renderPatDocOpts(e.target.value)}`;
      });
    }

    main.querySelectorAll("[data-role]").forEach(b => (b.onclick = () => { roleTab = b.dataset.role; paint(); }));
    main.querySelectorAll("[data-tab]").forEach(b => (b.onclick = () => { modeTab = b.dataset.tab; paint(); }));

    main.querySelector("#fillDemoPatient")?.addEventListener("click", () => {
      roleTab = "patient";
      paint();
      main.querySelector("#authEmail").value = "patient.demo@medrag.local";
      main.querySelector("#authPass").value = "PatientPass123!";
    });
    main.querySelector("#fillDemoDoctor1")?.addEventListener("click", () => {
      roleTab = "doctor";
      paint();
      main.querySelector("#authEmail").value = "dr.ananya@medrag.local";
      main.querySelector("#authPass").value = "DoctorPass123!";
    });
    main.querySelector("#fillDemoDoctor2")?.addEventListener("click", () => {
      roleTab = "doctor";
      paint();
      main.querySelector("#authEmail").value = "dr.rajesh@medrag.local";
      main.querySelector("#authPass").value = "DoctorPass123!";
    });

    main.querySelector("#authForm").onsubmit = async e => {
      e.preventDefault();
      const statusEl = main.querySelector("#authStatus");
      const btn = e.currentTarget.querySelector("button[type=submit]");
      btn.disabled = true;
      statusEl.textContent = t("loading", lang);
      statusEl.classList.remove("error");
      try {
        let data;
        if (isReg) {
          let profile;
          if (isPatient) {
            profile = {
              age: main.querySelector("#patAge")?.value,
              sex: main.querySelector("#patSex")?.value,
              doctorId: main.querySelector("#patDoc")?.value
            };
          } else {
            const specSel = specPicker ? specPicker.getSelection() : { primarySpecialization: "", additionalSpecializations: [] };
            if (!specSel.primarySpecialization) {
              throw new Error("Select your primary medical specialization.");
            }
            profile = {
              primarySpecialization: specSel.primarySpecialization,
              specialty: specSel.primarySpecialization,
              additionalSpecializations: specSel.additionalSpecializations,
              qualification: main.querySelector("#docQual")?.value?.trim(),
              registrationNumber: main.querySelector("#docRegNo")?.value?.trim(),
              licenseNumber: main.querySelector("#docRegNo")?.value?.trim(),
              yearsExperience: Number(main.querySelector("#docExp")?.value),
              hospital: main.querySelector("#docHosp")?.value?.trim(),
              consultationAvailability: main.querySelector("#docAvail")?.value?.trim()
            };
          }
          data = await api("/api/auth/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              role: roleTab,
              fullName: main.querySelector("#fullName").value,
              email: main.querySelector("#authEmail").value,
              password: main.querySelector("#authPass").value,
              preferredLanguage: main.querySelector("#prefLang")?.value || state.lang,
              inputLanguage: main.querySelector("#prefInLang")?.value || state.inputLang,
              requireCompleteProfile: !isPatient,
              profile
            })
          });
        } else {
          data = await api("/api/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              role: roleTab,
              email: main.querySelector("#authEmail").value,
              password: main.querySelector("#authPass").value
            })
          });
        }
        state.user = data.user;
        state.token = data.token;
        localStorage.setItem("medrag_token", data.token);
        if (data.user.input_language) {
          state.inputLang = data.user.input_language;
          localStorage.setItem("medrag_input_lang", state.inputLang);
        }
        if (isReg && data.user.preferred_language) {
          await applyLanguage(data.user.preferred_language, { persistUser: false });
        }
        renderShell();
        location.hash = data.user.role === "doctor" ? "doctor/dashboard" : "patient/dashboard";
      } catch (err) {
        statusEl.textContent = err.message;
        statusEl.classList.add("error");
        btn.disabled = false;
      }
    };
  };

  paint();
}

function openFormModal({ title = "Edit", fields = [], confirmLabel = "Save", cancelLabel = "Cancel" }) {
  return new Promise(resolve => {
    const backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop";
    backdrop.innerHTML = `
      <form class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="fModalTitle">
        <div class="modal-head">
          <h3 id="fModalTitle">${esc(title)}</h3>
          <button type="button" class="iconbtn" data-modal-close aria-label="Close">${icon("x", 18)}</button>
        </div>
        <div style="margin-top:10px">
          ${fields
            .map(
              f => `<label class="label" for="mf_${esc(f.name)}">${esc(f.label)}${f.required ? " *" : ""}</label>
              ${
                f.type === "textarea"
                  ? `<textarea id="mf_${esc(f.name)}" name="${esc(f.name)}" ${f.required ? "required" : ""}>${esc(f.value || "")}</textarea>`
                  : `<input id="mf_${esc(f.name)}" name="${esc(f.name)}" type="${esc(f.type || "text")}" value="${esc(f.value || "")}" ${f.required ? "required" : ""} maxlength="${f.maxlength || 120}">`
              }`
            )
            .join("")}
        </div>
        <div class="modal-foot">
          <button type="button" class="quiet" data-modal-cancel>${esc(cancelLabel)}</button>
          <button type="submit" class="btn btn-teal">${esc(confirmLabel)}</button>
        </div>
      </form>
    `;
    const finish = val => {
      document.removeEventListener("keydown", onKey);
      backdrop.remove();
      resolve(val);
    };
    const onKey = e => { if (e.key === "Escape") finish(null); };
    document.addEventListener("keydown", onKey);
    backdrop.querySelector("[data-modal-close]").onclick = () => finish(null);
    backdrop.querySelector("[data-modal-cancel]").onclick = () => finish(null);
    backdrop.addEventListener("click", e => { if (e.target === backdrop) finish(null); });
    backdrop.querySelector("form").onsubmit = e => {
      e.preventDefault();
      const out = {};
      for (const f of fields) out[f.name] = backdrop.querySelector(`#mf_${f.name}`).value;
      finish(out);
    };
    document.body.appendChild(backdrop);
    backdrop.querySelector("input,textarea")?.focus();
  });
}

function renderPatientDashboard(data, activeTab = "overview") {
  const main = getMain();
  const lang = state.lang;
  const cases = data.cases || [];
  const drafts = data.drafts || [];
  const pendingFollowups = cases.filter(c => c.pendingQuestions > 0 && c.status !== "reviewed").length;
  const reviewedCount = cases.filter(c => c.status === "reviewed").length;
  const assigned = data.user.assignedDoctor;
  const unreadNotifs = (data.notifications || []).filter(n => !n.is_read);
  state.unreadCount = unreadNotifs.length;

  const currentDocProfile = (data.doctors || []).find(d => d.id === assigned?.doctor_id);

  const recentTableHtml = renderDataTable({
    columns: [
      {
        label: t("caseTitleLabel", lang),
        render: c => `<div style="display:flex;align-items:center;gap:10px">
          ${modeIcon((c.modes?.[0] || "text").toLowerCase())}
          <div><strong>${esc(c.title)}</strong><div class="hint" style="margin:0">${esc((c.modes || ["Text"]).join(" + "))} · ${c.references ?? 0} ${esc(t("refsLabel", lang))}</div></div>
        </div>`
      },
      {
        label: t("filterBySpecialization", lang),
        render: c => `<span class="badge badge-teal">${esc(c.case_specialization || c.recommended_specialization || "General Physician")}</span>`
      },
      {
        label: t("assignedDoctor", lang),
        render: c => esc(c.doctor_name || t("noDoctorAssigned", lang))
      },
      {
        label: t("caseStatusLabel", lang),
        render: c => statusPill(c.status, lang)
      },
      {
        label: t("assessmentDateLabel", lang),
        render: c => esc(new Date(c.created).toLocaleDateString(undefined, { month: "short", day: "numeric" }))
      },
      {
        label: "",
        render: c => `<a href="#case/${encodeURIComponent(c.id)}" class="quiet smallbtn">${esc(t("openLabel", lang))}</a>`
      }
    ],
    rows: cases.slice(0, 6).map(c => ({ ...c, rowHref: `case/${encodeURIComponent(c.id)}` })),
    emptyStateHtml: renderEmptyState({
      iconName: "activity",
      title: t("noCases", lang),
      message: t("textDesc", lang),
      actionHtml: `<a href="#patient/new/text" class="btn btn-teal">${icon("plus", 16)}<span>${esc(t("startAssessment", lang))}</span></a>`
    })
  });

  const draftsTableHtml = renderDataTable({
    columns: [
      {
        label: t("caseTitleLabel", lang),
        render: d => `<strong>${esc(d.title || "Untitled draft")}</strong><div class="hint" style="margin:0">${esc((d.sources || []).map(s => s.kind).join(" + ") || "Empty draft")}</div>`
      },
      {
        label: "Updated",
        render: d => esc(new Date(d.updated_at).toLocaleDateString(undefined, { month: "short", day: "numeric" }))
      },
      {
        label: "Actions",
        render: d => renderCrudActions({
          editAttr: `data-edit-draft="${esc(d.id)}"`,
          deleteAttr: `data-del-draft="${esc(d.id)}"`,
          editLabel: t("editLabel", lang),
          deleteLabel: t("deleteLabel", lang)
        })
      }
    ],
    rows: drafts,
    emptyStateHtml: renderEmptyState({ iconName: "work", message: "No saved assessment drafts." })
  });

  main.innerHTML = `
    <section class="welcome-banner">
      <div>
        <h1>${esc(t("dashboard", lang))} · ${esc(data.user.full_name)}</h1>
        <p>${esc(t("tagline", lang))}</p>
      </div>
      <div class="page-actions">
        <a href="#patient/new/text" class="btn btn-teal">${icon("plus", 16)}<span>${esc(t("startAssessment", lang))}</span></a>
        <a href="#patient/profile" class="quiet">${icon("user", 16)}<span>${esc(t("profileNav", lang))}</span></a>
      </div>
    </section>

    <div class="grid4">
      ${renderStatCard({ label: t("yourAssessments", lang), value: cases.length, iconName: "work", tone: "navy" })}
      ${renderStatCard({ label: t("pendingQuestions", lang), value: pendingFollowups, iconName: "help", tone: "amber" })}
      ${renderStatCard({ label: t("doctorReviewsCompleted", lang), value: reviewedCount, iconName: "check", tone: "teal" })}
      ${renderStatCard({
        label: t("assignedDoctor", lang),
        value: assigned ? assigned.doctor_name.replace(/^Dr\.\s*/i, "Dr. ") : "-",
        iconName: "stethoscope",
        tone: "navy",
        hint: assigned ? (currentDocProfile?.primarySpecialization || assigned.specialty) : t("noDoctorAssigned", lang)
      })}
    </div>

    <div class="sect">
      <div class="tabs-bar" role="tablist">
        <button type="button" class="tab-btn ${activeTab === "overview" ? "active" : ""}" data-pat-tab="overview">${icon("chart", 15)}<span>${esc(t("recentAssessments", lang))}</span></button>
        <button type="button" class="tab-btn ${activeTab === "drafts" ? "active" : ""}" data-pat-tab="drafts">${icon("work", 15)}<span>${esc(t("draftAssessmentsHeading", lang))} (${drafts.length})</span></button>
        <button type="button" class="tab-btn ${activeTab === "specialists" ? "active" : ""}" data-pat-tab="specialists">${icon("stethoscope", 15)}<span>${esc(t("findSpecialistHeading", lang))}</span></button>
      </div>
    </div>

    <div class="twocol">
      <div>
        ${
          activeTab === "overview"
            ? `<div class="sectionhead"><h2>${esc(t("recentAssessments", lang))}</h2><a class="textlink" href="#patient/history">${esc(t("viewAll", lang))}</a></div>
               ${recentTableHtml}`
            : activeTab === "drafts"
            ? `<div class="sectionhead"><h2>${esc(t("draftAssessmentsHeading", lang))}</h2><a class="textlink" href="#patient/new/text">${esc(t("startAssessment", lang))}</a></div>
               ${draftsTableHtml}`
            : `<section class="panel">
                 <div class="sectionhead" style="margin-bottom:4px"><h2 style="margin:0">${esc(t("findSpecialistHeading", lang))}</h2></div>
                 <div id="patientDocDirectory"></div>
               </section>`
        }
      </div>
      <aside>
        <section class="panel">
          <h3>${esc(t("assignedDoctor", lang))}</h3>
          ${
            assigned
              ? `<div class="subbox" style="margin-bottom:10px">
                   <p style="margin:0 0 6px"><strong>${esc(assigned.doctor_name)}</strong></p>
                   <div class="tags" style="margin-bottom:6px">
                     <span class="pill positive">${esc(currentDocProfile?.primarySpecialization || assigned.specialty)}</span>
                     ${(currentDocProfile?.additionalSpecializations || []).map(s => `<span class="pill">${esc(s)}</span>`).join("")}
                   </div>
                   ${currentDocProfile?.qualification ? `<p class="hint">${esc(currentDocProfile.qualification)}</p>` : ""}
                   <p class="hint">
                     ${currentDocProfile?.yearsExperience ? `${esc(currentDocProfile.yearsExperience)} ${esc(t("experienceYearsUnit", lang))} · ` : ""}
                     ${esc(assigned.hospital || currentDocProfile?.hospital || "")}
                   </p>
                   ${currentDocProfile?.consultationAvailability ? `<p class="hint">${esc(currentDocProfile.consultationAvailability)}</p>` : ""}
                 </div>`
              : `<p class="hint">${esc(t("noDoctorAssigned", lang))}</p>`
          }
          <label class="label" for="docSelect">${esc(t("selectDoctor", lang))}</label>
          <select id="docSelect">
            <option value="">--</option>
            ${(data.doctors || [])
              .map(
                d =>
                  `<option value="${esc(d.id)}" ${assigned?.doctor_id === d.id ? "selected" : ""}>${esc(d.full_name)} · ${esc(
                    d.primarySpecialization || d.specialty
                  )}</option>`
              )
              .join("")}
          </select>
          <div id="assignStatus" class="statusline" role="status"></div>
          <button id="assignBtn" type="button" class="quiet" style="width:100%">${esc(t("saveAssignment", lang))}</button>
        </section>

        <section class="panel">
          <div class="sectionhead" style="margin-bottom:8px">
            <h3 style="margin:0">${esc(t("notificationsTitle", lang))}</h3>
            ${
              unreadNotifs.length
                ? `<button id="markRead" type="button" class="textlink" style="background:none;border:0">${esc(t("markAllRead", lang))}</button>`
                : ""
            }
          </div>
          ${
            (data.notifications || []).length
              ? data.notifications
                  .slice(0, 5)
                  .map(
                    n => `<div class="source">
                      <strong>${esc(n.title)}</strong> ${!n.is_read ? `<span class="pill warn">New</span>` : ""}
                      <p class="hint">${esc(n.message)}</p>
                    </div>`
                  )
                  .join("")
              : `<p class="hint">${esc(t("noNotifications", lang))}</p>`
          }
        </section>
      </aside>
    </div>`;

  bindTableRowLinks(main);
  main.querySelectorAll("[data-pat-tab]").forEach(btn => {
    btn.onclick = () => renderPatientDashboard(data, btn.dataset.patTab);
  });

  main.querySelectorAll("[data-edit-draft]").forEach(btn => {
    btn.onclick = () => {
      const targetDraft = drafts.find(d => d.id === btn.dataset.editDraft);
      if (targetDraft) {
        loadSavedDraft(targetDraft);
        location.hash = `patient/new/text`;
      }
    };
  });
  main.querySelectorAll("[data-del-draft]").forEach(btn => {
    btn.onclick = async () => {
      const ok = await confirmModal({
        title: t("deleteLabel", lang),
        message: "Delete this saved assessment draft?",
        confirmLabel: t("deleteLabel", lang)
      });
      if (!ok) return;
      try {
        await api(`/api/drafts/${encodeURIComponent(btn.dataset.delDraft)}`, { method: "DELETE" });
        showToast("Draft deleted.", "success");
        const fresh = await api("/api/patient/dashboard");
        renderPatientDashboard(fresh, "drafts");
      } catch (err) {
        showToast(err.message, "error");
      }
    };
  });

  const assignDoctor = async (doctorId, statusNode) => {
    if (!doctorId) {
      statusNode.textContent = t("selectDoctor", lang);
      statusNode.classList.add("error");
      return;
    }
    const chosen = (data.doctors || []).find(d => d.id === doctorId);
    const ok = await confirmModal({
      title: t("selectDoctor", lang),
      message: `Assign ${chosen?.full_name || "selected doctor"} (${chosen?.primarySpecialization || chosen?.specialty || ""}) as your reviewing doctor?`,
      confirmLabel: t("saveAssignment", lang),
      tone: "teal"
    });
    if (!ok) return;
    try {
      const res = await api("/api/patient/assign-doctor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ doctorId, assignmentMode: "manual" })
      });
      statusNode.classList.remove("error");
      statusNode.textContent = `${res.assignment.doctorName} (${res.assignment.specialty})`;
      showToast(`Assigned ${res.assignment.doctorName}`, "success");
      const me = await api("/api/auth/me");
      state.user = me.user;
      const fresh = await api("/api/patient/dashboard");
      renderPatientDashboard(fresh, activeTab);
    } catch (err) {
      statusNode.textContent = err.message;
      statusNode.classList.add("error");
      showToast(err.message, "error");
    }
  };

  main.querySelector("#assignBtn").onclick = () => assignDoctor(main.querySelector("#docSelect").value, main.querySelector("#assignStatus"));

  if (activeTab === "specialists") {
    mountDoctorDirectory(main.querySelector("#patientDocDirectory"), data.doctors || [], {
      selectedDoctorId: assigned?.doctor_id || "",
      lang,
      onAssign: async (docId, statusEl) => {
        await assignDoctor(docId, statusEl);
      }
    });
  }

  main.querySelector("#markRead")?.addEventListener("click", async () => {
    await api("/api/notifications/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    state.unreadCount = 0;
    const fresh = await api("/api/patient/dashboard");
    renderShell();
    renderPatientDashboard(fresh, activeTab);
  });
}

function renderPatientHistory(cases, samples, drafts = [], filterMode = "all") {
  const main = getMain();
  const lang = state.lang;
  const titleMap = {
    all: t("assessmentHistory", lang),
    followups: t("followUps", lang),
    feedback: t("doctorFeedback", lang)
  };
  let curPage = 1;

  const filtered =
    filterMode === "followups"
      ? cases.filter(c => c.pendingQuestions > 0)
      : filterMode === "feedback"
      ? cases.filter(c => c.status === "reviewed" || c.reviewSubmitted || c.status === "in_review")
      : cases;

  main.innerHTML =
    heading(
      titleMap[filterMode] || titleMap.all,
      t("tagline", lang),
      `<a href="#patient/new/text" class="btn btn-teal">${icon("plus", 16)}${esc(t("startAssessment", lang))}</a>`
    ) +
    `<div class="fieldrow" style="margin:0 0 12px">
      <div class="search-input-wrap">${icon("search", 15)}<input id="query" type="search" placeholder="Search assessments…"></div>
      <select id="statusFilter">
        <option value="all">-- All --</option>
        <option value="submitted">${esc(t("statusSubmitted", lang))}</option>
        <option value="follow_up_needed">${esc(t("statusFollowUp", lang))}</option>
        <option value="reviewed">${esc(t("statusReviewed", lang))}</option>
      </select>
    </div>
    <div id="matches"></div>
    ${
      filterMode === "all" && drafts.length
        ? `<section class="sect"><div class="sectionhead"><h2>${esc(t("draftAssessmentsHeading", lang))}</h2></div>
            <div class="caselist">${drafts
              .map(
                d => `<div class="caserow">
                  ${modeIcon("text")}
                  <span class="caseid"><strong>${esc(d.title || "Untitled draft")}</strong><small>${esc((d.sources || []).map(s => s.kind).join(" + ") || "Empty draft")}</small></span>
                  ${renderCrudActions({ editAttr: `data-hist-edit-draft="${esc(d.id)}"`, deleteAttr: `data-hist-del-draft="${esc(d.id)}"`, editLabel: t("editLabel", lang), deleteLabel: t("deleteLabel", lang) })}
                </div>`
              )
              .join("")}</div>
          </section>`
        : ""
    }
    ${
      filterMode === "all" && samples?.length
        ? `<section class="sect"><div class="sectionhead"><h2>${esc(t("teachingSamples", lang))}</h2></div>${caseRows(samples, { role: "patient", lang })}</section>`
        : ""
    }`;

  const update = () => {
    const q = main.querySelector("#query").value.toLowerCase();
    const st = main.querySelector("#statusFilter").value;
    const list = filtered.filter(c => c.title.toLowerCase().includes(q) && (st === "all" || c.status === st));
    const paged = paginateList(list, curPage, 8);
    curPage = paged.page;

    const tableHtml = renderDataTable({
      columns: [
        {
          label: t("caseTitleLabel", lang),
          render: c => `<div style="display:flex;align-items:center;gap:9px">${modeIcon((c.modes?.[0] || "text").toLowerCase())}<div><strong>${esc(c.title)}</strong>${c.deletion_requested ? ` <span class="badge badge-amber">Deletion requested</span>` : ""}<div class="hint" style="margin:0">${esc((c.modes || ["Text"]).join(" + "))} · ${c.references ?? 0} ${esc(t("refsLabel", lang))}</div></div></div>`
        },
        { label: t("filterBySpecialization", lang), render: c => `<span class="badge badge-teal">${esc(c.case_specialization || c.recommended_specialization || "General Physician")}</span>` },
        { label: t("caseStatusLabel", lang), render: c => statusPill(c.status, lang) },
        { label: t("assessmentDateLabel", lang), render: c => esc(new Date(c.created).toLocaleDateString(undefined, { month: "short", day: "numeric" })) },
        {
          label: "Actions",
          render: c => `<div class="crud-actions">
            <a href="#case/${encodeURIComponent(c.id)}" class="quiet smallbtn">${esc(t("openLabel", lang))}</a>
            ${renderCrudActions({
              editAttr: `data-edit-case="${esc(c.id)}"`,
              deleteAttr: `data-del-case="${esc(c.id)}"`,
              editLabel: t("editLabel", lang),
              deleteLabel: t("deleteLabel", lang)
            })}
          </div>`
        }
      ],
      rows: paged.items.map(c => ({ ...c, rowHref: `case/${encodeURIComponent(c.id)}` })),
      emptyStateHtml: renderEmptyState({ iconName: "work", message: t("noCases", lang) })
    });

    const box = main.querySelector("#matches");
    box.innerHTML = tableHtml + renderPagination({ page: paged.page, pageSize: 8, totalItems: paged.totalItems, attrName: "data-hist-page" });
    bindTableRowLinks(box);
    box.querySelectorAll("[data-hist-page]").forEach(btn => {
      btn.onclick = () => {
        curPage = Number(btn.dataset.histPage);
        update();
      };
    });
    box.querySelectorAll("[data-edit-case]").forEach(btn => {
      btn.onclick = async () => {
        const target = cases.find(x => x.id === btn.dataset.editCase);
        if (!target) return;
        const formVals = await openFormModal({
          title: "Edit assessment metadata",
          fields: [
            { name: "title", label: t("caseTitleLabel", lang), value: target.title, required: true, maxlength: 120 },
            { name: "notes", label: "Personal notes (non-clinical)", type: "textarea", value: target.notes || "" }
          ],
          confirmLabel: "Save changes"
        });
        if (!formVals) return;
        try {
          await api(`/api/cases/${encodeURIComponent(target.id)}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(formVals)
          });
          showToast("Assessment details updated.", "success");
          route();
        } catch (err) {
          showToast(err.message, "error");
        }
      };
    });
    box.querySelectorAll("[data-del-case]").forEach(btn => {
      btn.onclick = async () => {
        const target = cases.find(x => x.id === btn.dataset.delCase);
        if (!target) return;
        const isReviewed = target.status === "reviewed" || target.reviewSubmitted;
        const ok = await confirmModal({
          title: isReviewed ? "Request Clinical Record Removal" : "Delete Assessment",
          message: isReviewed
            ? "Completed clinical assessments are retained under medical retention policy. Submit a deletion request for clinician review?"
            : "Move this submitted assessment to the audit archive? Original records remain auditable.",
          confirmLabel: isReviewed ? "Submit Request" : t("deleteLabel", lang)
        });
        if (!ok) return;
        try {
          const out = await api(`/api/cases/${encodeURIComponent(target.id)}`, {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reason: "User requested removal from assessment history" })
          });
          showToast(out.message || "Updated.", "success");
          route();
        } catch (err) {
          showToast(err.message, "error");
        }
      };
    });
  };
  main.querySelector("#query").oninput = () => { curPage = 1; update(); };
  main.querySelector("#statusFilter").onchange = () => { curPage = 1; update(); };
  main.querySelectorAll("[data-hist-edit-draft]").forEach(btn => {
    btn.onclick = () => {
      const targetDraft = drafts.find(d => d.id === btn.dataset.histEditDraft);
      if (targetDraft) {
        loadSavedDraft(targetDraft);
        location.hash = "patient/new/text";
      }
    };
  });
  main.querySelectorAll("[data-hist-del-draft]").forEach(btn => {
    btn.onclick = async () => {
      const ok = await confirmModal({ title: t("deleteLabel", lang), message: "Delete this draft assessment?", confirmLabel: t("deleteLabel", lang) });
      if (!ok) return;
      await api(`/api/drafts/${encodeURIComponent(btn.dataset.histDelDraft)}`, { method: "DELETE" });
      showToast("Draft deleted.", "success");
      route();
    };
  });
  update();
}

function buildDoctorCaseColumns(lang) {
  return [
    {
      label: t("patientNameLabel", lang),
      render: c => `<strong>${esc(c.patient_name || t("teachingSampleLabel", lang))}</strong>`
    },
    {
      label: t("caseTitleLabel", lang),
      render: c => `<div style="display:flex;align-items:center;gap:9px">
        ${modeIcon((c.modes?.[0] || "text").toLowerCase())}
        <div><strong>${esc(c.title)}</strong><div class="hint" style="margin:0">${esc((c.modes || ["Text"]).join(" + "))} · ${c.references ?? 0} ${esc(t("refsLabel", lang))}</div></div>
      </div>`
    },
    {
      label: t("filterBySpecialization", lang),
      render: c => `<span class="badge badge-teal">${esc(c.case_specialization || c.recommended_specialization || "General Physician")}</span>`
    },
    {
      label: "Priority",
      render: c => getCasePriorityBadge(c)
    },
    {
      label: t("caseStatusLabel", lang),
      render: c => statusPill(c.status, lang)
    },
    {
      label: t("assessmentDateLabel", lang),
      render: c => esc(new Date(c.created).toLocaleDateString(undefined, { month: "short", day: "numeric" }))
    },
    {
      label: "",
      render: c => `<a href="#case/${encodeURIComponent(c.id)}" class="quiet smallbtn">${esc(t("openLabel", lang))}</a>`
    }
  ];
}

function renderDoctorDashboard(data) {
  const main = getMain();
  const lang = state.lang;
  const unreadNotifs = (data.notifications || []).filter(n => !n.is_read);
  state.unreadCount = unreadNotifs.length;
  const prof = data.user.profile || {};
  const allCases = data.allCases || [];
  const followUpNeededCount = allCases.filter(c => c.status === "follow_up_needed").length;
  const caseSpecs = [
    ...new Set([
      ...(data.availableCaseSpecs || []),
      ...allCases.flatMap(c => [c.case_specialization, c.recommended_specialization]).filter(Boolean)
    ])
  ];

  main.innerHTML = `
    <section class="welcome-banner">
      <div>
        <h1>${esc(t("doctorPortal", lang))} · ${esc(data.user.full_name)}</h1>
        <p>${esc(prof.primarySpecialization || prof.specialty || t("doctorRoleLabel", lang))}${
    prof.hospital ? ` · ${esc(prof.hospital)}` : ""
  }${prof.consultationAvailability ? ` · ${esc(prof.consultationAvailability)}` : ""}</p>
      </div>
      <div class="page-actions">
        <a href="#doctor/submissions" class="btn">${icon("activity", 16)}<span>${esc(t("newSubmissions", lang))} (${data.newSubmissions.length})</span></a>
        <a href="#doctor/patients" class="quiet">${icon("users", 16)}<span>${esc(t("assignedPatients", lang))}</span></a>
        <a href="#doctor/profile" class="quiet">${icon("user", 16)}<span>${esc(t("profileNav", lang))}</span></a>
      </div>
    </section>

    <div class="grid4">
      ${renderStatCard({ label: t("assignedPatients", lang), value: data.assignedPatients.length, iconName: "users", tone: "navy" })}
      ${renderStatCard({ label: t("submissionsAwaiting", lang), value: data.newSubmissions.length, iconName: "activity", tone: "amber" })}
      ${renderStatCard({ label: t("statusFollowUp", lang), value: followUpNeededCount, iconName: "clock", tone: "navy" })}
      ${renderStatCard({ label: t("reviewedCases", lang), value: data.reviewedCases.length, iconName: "check", tone: "teal" })}
    </div>

    <div class="twocol sect">
      <div>
        <div class="sectionhead"><h2>${esc(t("newSubmissions", lang))}</h2><a class="textlink" href="#doctor/submissions">${esc(t("viewAll", lang))}</a></div>
        <div class="fieldrow" style="margin:0 0 12px;grid-template-columns:1fr 190px 180px">
          <div class="search-input-wrap">
            ${icon("search", 15)}
            <input id="docDashSearch" type="search" placeholder="${esc(t("searchDoctorsPlaceholder", lang).split("doctors")[0] || "Search")}…">
          </div>
          <select id="docDashSpecFilter" aria-label="${esc(t("filterBySpecialization", lang))}">
            <option value="all">${esc(t("allSpecializations", lang))}</option>
            ${caseSpecs.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join("")}
          </select>
          <select id="docDashStatusFilter" aria-label="${esc(t("filterByStatus", lang))}">
            <option value="all">${esc(t("filterByStatus", lang))}: All</option>
            <option value="submitted">${esc(t("statusSubmitted", lang))}</option>
            <option value="in_review">${esc(t("statusInReview", lang))}</option>
            <option value="follow_up_needed">${esc(t("statusFollowUp", lang))}</option>
            <option value="reviewed">${esc(t("statusReviewed", lang))}</option>
          </select>
        </div>
        <div id="docDashCasesList"></div>
      </div>
      <aside>
        <section class="panel">
          <h3>${esc(t("doctorProfileHeading", lang))}</h3>
          <div class="tags" style="margin-bottom:8px">
            <span class="pill positive">${esc(prof.primarySpecialization || prof.specialty || "General Physician")}</span>
            ${(prof.additionalSpecializations || []).map(s => `<span class="pill info">${esc(s)}</span>`).join("")}
          </div>
          ${prof.qualification ? `<p class="hint"><strong>${esc(t("qualificationLabel", lang))}:</strong> ${esc(prof.qualification)}</p>` : ""}
          ${prof.registrationNumber ? `<p class="hint"><strong>${esc(t("registrationNumberLabel", lang))}:</strong> ${esc(prof.registrationNumber)}</p>` : ""}
          ${prof.yearsExperience ? `<p class="hint"><strong>${esc(t("yearsExperienceLabel", lang))}:</strong> ${esc(prof.yearsExperience)} ${esc(t("experienceYearsUnit", lang))}</p>` : ""}
          ${prof.hospital ? `<p class="hint"><strong>${esc(t("hospitalClinicLabel", lang))}:</strong> ${esc(prof.hospital)}</p>` : ""}
          ${prof.consultationAvailability ? `<p class="hint"><strong>${esc(t("consultationAvailabilityLabel", lang))}:</strong> ${esc(prof.consultationAvailability)}</p>` : ""}
        </section>
        <section class="panel">
          <div class="sectionhead" style="margin-bottom:8px">
            <h3 style="margin:0">${esc(t("clinicalAlerts", lang))}</h3>
            ${
              unreadNotifs.length
                ? `<button id="docMarkRead" type="button" class="textlink" style="background:none;border:0">${esc(t("markAllRead", lang))}</button>`
                : ""
            }
          </div>
          ${
            (data.notifications || []).length
              ? data.notifications
                  .slice(0, 5)
                  .map(
                    n => `<div class="source">
                      <strong>${esc(n.title)}</strong> ${!n.is_read ? `<span class="pill warn">New</span>` : ""}
                      <p class="hint">${esc(n.message)}</p>
                    </div>`
                  )
                  .join("")
              : `<p class="hint">${esc(t("noNotifications", lang))}</p>`
          }
        </section>
        <section class="panel">
          <h3>${esc(t("assignedPatients", lang))}</h3>
          ${
            data.assignedPatients.length
              ? data.assignedPatients
                  .slice(0, 5)
                  .map(
                    p => `<div class="source">
                      <strong>${esc(p.full_name)}</strong>
                      <p class="hint">${p.age ? `${p.age} · ` : ""}${esc(p.sex || t("patientRoleLabel", lang))} · ${p.case_count} cases</p>
                    </div>`
                  )
                  .join("")
              : `<p class="hint">${esc(t("noCases", lang))}</p>`
          }
          <a class="textlink" href="#doctor/patients">${esc(t("manageAssignedPatients", lang))}</a>
        </section>
      </aside>
    </div>`;

  const applyDocCaseFilter = () => {
    const q = (main.querySelector("#docDashSearch").value || "").trim().toLowerCase();
    const spec = main.querySelector("#docDashSpecFilter").value;
    const st = main.querySelector("#docDashStatusFilter").value;
    const baseList = st === "reviewed" ? data.reviewedCases : st === "all" ? allCases : allCases.filter(c => c.status === st);
    const matches = baseList.filter(c => {
      const okSpec =
        spec === "all" ||
        c.case_specialization === spec ||
        c.recommended_specialization === spec ||
        c.doctor_specialty === spec;
      if (!okSpec) return false;
      if (!q) return true;
      return [c.title, c.patient_name || "", c.case_specialization || "", c.recommended_specialization || ""]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
    const listBox = main.querySelector("#docDashCasesList");
    listBox.innerHTML = renderDataTable({
      columns: buildDoctorCaseColumns(lang),
      rows: matches.slice(0, 12).map(c => ({ ...c, rowHref: `case/${encodeURIComponent(c.id)}` })),
      emptyStateHtml: renderEmptyState({ iconName: "work", message: t("noCases", lang) })
    });
    bindTableRowLinks(listBox);
  };
  main.querySelector("#docDashSearch").oninput = applyDocCaseFilter;
  main.querySelector("#docDashSpecFilter").onchange = applyDocCaseFilter;
  main.querySelector("#docDashStatusFilter").onchange = applyDocCaseFilter;
  applyDocCaseFilter();

  main.querySelector("#docMarkRead")?.addEventListener("click", async () => {
    await api("/api/notifications/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    state.unreadCount = 0;
    const fresh = await api("/api/doctor/dashboard");
    renderShell();
    renderDoctorDashboard(fresh);
    showToast(t("markAllRead", lang), "success");
  });
}

function renderDoctorFilteredCases(cases, availableSpecs, title, lang) {
  const main = getMain();
  let curPage = 1;
  const specs = [...new Set([...(availableSpecs || []), ...cases.flatMap(c => [c.case_specialization, c.recommended_specialization]).filter(Boolean)])];
  main.innerHTML =
    heading(title, t("tagline", lang)) +
    `<div class="fieldrow" style="margin:0 0 12px;grid-template-columns:1fr 200px 190px">
      <div class="search-input-wrap">
        ${icon("search", 15)}
        <input id="docPageSearch" type="search" placeholder="Search cases or patients…">
      </div>
      <select id="docPageSpecFilter" aria-label="${esc(t("filterBySpecialization", lang))}">
        <option value="all">${esc(t("allSpecializations", lang))}</option>
        ${specs.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join("")}
      </select>
      <select id="docPageStatusFilter" aria-label="${esc(t("filterByStatus", lang))}">
        <option value="all">${esc(t("filterByStatus", lang))}: All</option>
        <option value="submitted">${esc(t("statusSubmitted", lang))}</option>
        <option value="in_review">${esc(t("statusInReview", lang))}</option>
        <option value="follow_up_needed">${esc(t("statusFollowUp", lang))}</option>
        <option value="reviewed">${esc(t("statusReviewed", lang))}</option>
      </select>
    </div>
    <div id="docPageCasesList"></div>`;

  const paint = () => {
    const q = (main.querySelector("#docPageSearch").value || "").trim().toLowerCase();
    const spec = main.querySelector("#docPageSpecFilter").value;
    const st = main.querySelector("#docPageStatusFilter").value;
    const list = cases.filter(c => {
      const okSpec = spec === "all" || c.case_specialization === spec || c.recommended_specialization === spec;
      const okStatus = st === "all" || c.status === st;
      if (!okSpec || !okStatus) return false;
      if (!q) return true;
      return [c.title, c.patient_name || "", c.case_specialization || ""].join(" ").toLowerCase().includes(q);
    });
    const paged = paginateList(list, curPage, 8);
    curPage = paged.page;
    const listBox = main.querySelector("#docPageCasesList");
    listBox.innerHTML =
      renderDataTable({
        columns: buildDoctorCaseColumns(lang),
        rows: paged.items.map(c => ({ ...c, rowHref: `case/${encodeURIComponent(c.id)}` })),
        emptyStateHtml: renderEmptyState({ iconName: "work", message: t("noCases", lang) })
      }) + renderPagination({ page: paged.page, pageSize: 8, totalItems: paged.totalItems, attrName: "data-doc-page" });
    bindTableRowLinks(listBox);
    listBox.querySelectorAll("[data-doc-page]").forEach(btn => {
      btn.onclick = () => { curPage = Number(btn.dataset.docPage); paint(); };
    });
  };
  main.querySelector("#docPageSearch").oninput = () => { curPage = 1; paint(); };
  main.querySelector("#docPageSpecFilter").onchange = () => { curPage = 1; paint(); };
  main.querySelector("#docPageStatusFilter").onchange = () => { curPage = 1; paint(); };
  paint();
}

function renderDoctorPatients(data) {
  const main = getMain();
  const lang = state.lang;
  const patients = data.patients || [];
  let curPage = 1;
  main.innerHTML =
    heading(t("assignedPatients", lang), t("tagline", lang)) +
    `<div class="fieldrow" style="margin:0 0 14px;grid-template-columns:1fr">
      <div class="search-input-wrap">
        ${icon("search", 15)}
        <input id="docPatSearch" type="search" placeholder="Search assigned patients by name or history…">
      </div>
    </div>
    <div id="docPatientsTable"></div>`;

  const paint = () => {
    const q = (main.querySelector("#docPatSearch").value || "").trim().toLowerCase();
    const list = patients.filter(p => !q || [p.full_name, p.medical_history || "", p.email || ""].join(" ").toLowerCase().includes(q));
    const paged = paginateList(list, curPage, 8);
    curPage = paged.page;
    const box = main.querySelector("#docPatientsTable");
    box.innerHTML =
      renderDataTable({
        columns: [
          { label: t("patientNameLabel", lang), render: p => `<strong>${esc(p.full_name)}</strong><div class="hint" style="margin:0">${esc(p.email || "")}</div>` },
          { label: "Age / Sex", render: p => `${p.age ? esc(p.age) : "-"} · ${esc(p.sex || "-")}` },
          { label: "Medical History", render: p => `<span class="hint">${esc(p.medical_history || "-")}</span>` },
          { label: t("yourAssessments", lang), render: p => `<span class="badge badge-navy">${esc(p.case_count)}</span>` },
          {
            label: "Review Queue",
            render: p =>
              p.pending_count
                ? `<span class="badge badge-amber">${esc(p.pending_count)} pending</span>`
                : `<span class="badge badge-teal">Up to date</span>`
          }
        ],
        rows: paged.items,
        emptyStateHtml: renderEmptyState({ iconName: "users", message: t("noCases", lang) })
      }) + renderPagination({ page: paged.page, pageSize: 8, totalItems: paged.totalItems, attrName: "data-pat-list-page" });
    box.querySelectorAll("[data-pat-list-page]").forEach(btn => {
      btn.onclick = () => { curPage = Number(btn.dataset.patListPage); paint(); };
    });
  };
  main.querySelector("#docPatSearch").oninput = () => { curPage = 1; paint(); };
  paint();
}

function renderCaseDetail(c, doctors = []) {
  const main = getMain();
  const r = c.result || {};
  const lang = state.lang;
  const isDoctor = state.user?.role === "doctor";
  const isPatientOwner = state.user?.role === "patient" && c.patient_id === state.user.patientId && !c.sample;
  const recSpec = r.recommendedSpecialty || null;

  const positive = r.positiveFindings || (r.observations || []).filter(o => o.status === "reported");
  const negative = r.negativeFindings || (r.observations || []).filter(o => o.status === "denied");
  const uncertain = r.uncertainFindings || (r.observations || []).filter(o => o.status === "uncertain");
  const conflictList = r.conflictDetails || (r.conflicts || []).map(k => ({ key: k, label: r.labels?.[k] || k }));
  const missingList = r.missingInfo || [];
  const reportValues = r.reportExplanation?.values || [];
  const sourcesDetailed = c.caseSources?.length
    ? c.caseSources
    : (c.sources || []).map(s => ({
        kind: s.kind,
        display_text: s.text,
        original_text: s.text,
        extraction_method: s.extractionMethod || s.kind,
        machine_translated: false,
        translation_notice: ""
      }));

  const hasDiffOriginal = sourcesDetailed.some(s => s.original_text && s.original_text !== s.display_text);
  const link = e => `<a rel="noopener noreferrer" target="_blank" href="${esc(e.url)}">${esc(e.title)} ${icon("external", 13)}</a>`;
  const renderRefsForCondition = e => {
    const refs = Array.isArray(e.references) && e.references.length
      ? e.references
      : e.url
      ? [{ organization: e.sourceName || "Medical Reference", organizationFullName: e.sourceName, title: e.title, url: e.url, description: e.text, lastVerified: "" }]
      : [];
    if (!refs.length) return `<p class="hint">${esc(t("noVerifiedRefNotice", lang))}</p>`;
    return `<div class="ref-group">
      <h4>${esc(e.title)} – ${esc(t("medicalReferencesHeading", lang))}</h4>
      <p class="hint" style="margin:2px 0 8px">${esc(t("educationalInfoLabel", lang))}</p>
      <ol class="ref-list">
        ${refs
          .map(
            ref => `<li class="ref-card">
              <div class="tags" style="justify-content:space-between">
                <span class="org-badge org-${esc(String(ref.organization || "").toLowerCase().replace(/[^a-z0-9]+/g, "-"))}">${esc(
              ref.organizationFullName || ref.organization
            )}</span>
                <span class="pill ok">${esc(t("verifiedBadge", lang))}</span>
              </div>
              <div style="margin-top:6px">
                <a class="ref-link" rel="noopener noreferrer" target="_blank" href="${esc(ref.url)}"><strong>${esc(ref.title)}</strong> ${icon("external", 13)}</a>
              </div>
              <div class="ref-url break">${esc(ref.url)}</div>
              ${ref.description ? `<p class="hint" style="margin:4px 0 2px">${esc(ref.description)}</p>` : ""}
              ${
                ref.lastVerified
                  ? `<small class="meta">${esc(t("lastVerifiedLabel", lang))}: ${esc(
                      new Date(ref.lastVerified).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
                    )}</small>`
                  : ""
              }
            </li>`
          )
          .join("")}
      </ol>
    </div>`;
  };

  const caseActions = `<div class="row">
    ${
      isPatientOwner
        ? `<button id="editCaseMetaBtn" type="button" class="quiet smallbtn">${icon("edit", 14)}<span>${esc(t("editLabel", lang))}</span></button>
           <button id="deleteCaseBtn" type="button" class="btn-danger-ghost smallbtn">${icon("trash", 14)}<span>${esc(t("deleteLabel", lang))}</span></button>`
        : ""
    }
    <button id="exportPdf" type="button" class="btn btn-teal">${icon("pdf", 16)}<span>${esc(t("exportPdf", lang))}</span></button>
  </div>`;

  main.innerHTML =
    heading(
      c.title,
      c.sample
        ? t("teachingSampleLabel", lang)
        : `${c.patient_name ? `${t("patientPrefix", lang)} ${c.patient_name}` : ""} · ${
            c.doctor_name ? `${t("doctorPrefix", lang)} ${c.doctor_name}` : t("noDoctorAssigned", lang)
          }`,
      caseActions
    ) +
    (c.deletion_requested
      ? `<div class="retention-banner">${icon("info", 17)}<div><strong>Retention Notice:</strong> Deletion requested (${esc(c.deletion_reason || "Patient requested")}). Finalized clinical records are retained per policy.</div></div>`
      : "") +
    `<div class="clinical-disclaimer-box" role="note">
      ${icon("alert", 18)}
      <div><strong>${esc(t("educationalInfoLabel", lang))}:</strong> ${esc(r.disclaimer || t("safetyBanner", lang))}</div>
    </div>

    <div class="quick-nav-strip" aria-label="Result sections">
      <button type="button" class="quick-nav-pill" data-scroll-target="sec-summary">${esc(t("aiSummaryHeading", lang))}</button>
      <button type="button" class="quick-nav-pill" data-scroll-target="sec-kg">${esc(t("knowledgeGraph", lang))}</button>
      <button type="button" class="quick-nav-pill" data-scroll-target="sec-evidence">${esc(t("possibleConditions", lang))} &amp; ${esc(t("medicalReferencesHeading", lang))}</button>
      <button type="button" class="quick-nav-pill" data-scroll-target="sec-findings">${esc(t("symptomFindingsHeading", lang))}</button>
      <button type="button" class="quick-nav-pill" data-scroll-target="sec-inputs">${esc(t("originalInputs", lang))}</button>
      <button type="button" class="quick-nav-pill" data-scroll-target="sec-followups">${esc(t("followUps", lang))}</button>
      <button type="button" class="quick-nav-pill" data-scroll-target="sec-review">${esc(t("doctorReviewSection", lang))}</button>
    </div>

    <div class="panel" id="sec-summary">
      <div class="tags">
        ${statusPill(c.status, lang)}
        <span class="pill info">${icon("graph", 14)}${esc(r.usedFallback === false ? `${t("engineLlm", lang)} (${r.modelUsed})` : t("engineFallback", lang))}</span>
        <span class="pill">${(r.evidence || []).length} ${esc(t("medicalReferencesCount", lang))}</span>
        <span class="pill">${c.analysisCount || 1} ${esc(t("analysisVersionsCount", lang))}</span>
      </div>
      ${c.notes ? `<p class="hint" style="margin-top:10px"><strong>Notes:</strong> ${esc(c.notes)}</p>` : ""}

      <h2 style="margin-top:16px">${esc(t("aiSummaryHeading", lang))}</h2>
      <p style="margin-top:6px">${esc(r.summary || "")}</p>
      ${
        r.modelSummary
          ? `<div class="subbox" style="margin-top:14px">
               <strong>${esc(t("llmSynthesisHeading", lang))} (${esc(r.modelUsed || "")})</strong>
               <p style="margin-top:6px">${esc(r.modelSummary)}</p>
             </div>`
          : ""
      }
      ${r.modelNotice ? `<p class="hint" style="margin-top:10px">${esc(r.modelNotice)}</p>` : ""}
    </div>

    ${
      recSpec && !c.sample
        ? `<div class="spec-banner">
             <div class="tags" style="justify-content:space-between">
               <strong>${esc(t("suggestedSpecialtyHeading", lang))}: ${esc(recSpec.primarySpecialization)}</strong>
               <div class="tags">
                 ${(recSpec.suggestedSpecializations || []).map(s => `<span class="pill info">${esc(s.name)}</span>`).join("")}
               </div>
             </div>
             <p class="hint" style="margin:6px 0">${esc(recSpec.rationale || "")}</p>
             <p class="hint" style="margin:2px 0"><strong>${esc(t("suggestedSpecialtyDisclaimer", lang))}</strong></p>
             ${
               isPatientOwner
                 ? `<div style="margin-top:10px">
                      <div class="sectionhead" style="margin-bottom:6px">
                        <span class="label" style="margin:0">${esc(t("matchingSpecialistsLabel", lang))} (${esc(recSpec.primarySpecialization)})</span>
                        <button type="button" id="toggleAllDocsBtn" class="textlink small-toggle" style="background:none;border:0">${esc(
                          t("manualDoctorAssignment", lang)
                        )}</button>
                      </div>
                      <div id="caseSpecialistMatchBox"></div>
                      <div id="caseManualDocBox" hidden></div>
                    </div>`
                 : ""
             }
           </div>`
        : ""
    }

    <div class="twocol">
      <div>
        <section class="panel" id="sec-kg">
          <h3>${esc(t("knowledgeGraph", lang))}</h3>
          <p class="hint">${esc(t("knowledgeGraphHint", lang))}</p>
          <div id="kgContainer"></div>
        </section>

        <section class="panel" id="sec-evidence">
          <h3>${esc(t("possibleConditions", lang))} &amp; ${esc(t("retrievedEvidence", lang))}</h3>
          ${
            (r.evidence || []).length
              ? r.evidence
                  .map(
                    e => `<div class="source">
                      <div class="tags" style="justify-content:space-between">
                        <strong>${link(e)}</strong>
                        <span class="pill info">${esc(t("relevanceScore", lang))} ${esc(e.score)}</span>
                      </div>
                      <p class="hint">${esc(e.l1Category || e.category)} → ${esc(e.l2Subcategory || e.category)}</p>
                      <p>${esc(e.text)}</p>
                      <p class="hint"><strong>${esc(t("whyRetrieved", lang))}</strong> ${esc(
                      e.rationale || (e.matched || []).map(k => r.labels?.[k] || k).join(", ")
                    )}</p>
                      ${
                        (e.differentiatingNotes || []).length
                          ? `<p class="hint"><strong>${esc(t("differentiation", lang))}</strong> ${esc(e.differentiatingNotes.join(" "))}</p>`
                          : ""
                      }
                      <div class="tags">${(e.matched || []).map(k => `<span class="pill positive">${esc(r.labels?.[k] || k)}</span>`).join("")}</div>
                      ${renderRefsForCondition(e)}
                    </div>`
                  )
                  .join("")
              : `<p class="empty">${esc(t("noMatchedConditions", lang))}</p>`
          }
        </section>

        ${
          reportValues.length
            ? `<section class="panel">
                 <h3>${esc(t("reportExplanation", lang))}</h3>
                 <p class="hint">${esc(t("reportExplanationHint", lang))}</p>
                 ${reportValues
                   .map(
                     v => `<div class="source">
                       <div class="tags">
                         <strong>${esc(v.term)}: ${esc(v.observed)}</strong>
                         <span class="pill ${v.needsReview ? "warn" : "ok"}">${esc(v.reviewNote)}</span>
                       </div>
                       <p>${esc(v.plainExplanation)}</p>
                       <small class="meta">${esc(v.referenceRange)}</small>
                     </div>`
                   )
                   .join("")}
               </section>`
            : ""
        }

        <section class="panel" id="sec-followups">
          <h3>${esc(t("followUps", lang))}</h3>
          ${
            (c.followUpQuestions || []).length
              ? `<form id="followUpForm">
                   ${c.followUpQuestions
                     .map(
                       (q, idx) => `<div class="source">
                         <div class="tags">
                           <strong>${idx + 1}. ${esc(q.question_text)}</strong>
                           <span class="pill ${q.status === "answered" ? "ok" : "warn"}">${esc(q.status)}</span>
                         </div>
                         ${q.reason ? `<p class="hint">${esc(q.reason)}</p>` : ""}
                         ${
                           (q.answers || []).length
                             ? q.answers
                                 .map(
                                   a => `<blockquote class="quote" style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start">
                                     <div><strong>${esc(t("patientAnswerLabel", lang))}</strong> ${esc(
                                     a.display_text || a.answer_text
                                   )}${a.machine_translated ? ` <span class="pill info">${esc(t("machineTranslatedBadge", lang))}</span>` : ""}</div>
                                     ${
                                       isPatientOwner && c.status !== "reviewed" && !c.doctorReview?.final_report_submitted
                                         ? `<button type="button" class="quiet smallbtn" data-edit-fu-ans="${esc(a.id)}" data-ans-text="${esc(a.answer_text)}">${icon("edit", 13)}<span>${esc(t("editLabel", lang))}</span></button>`
                                         : ""
                                     }
                                   </blockquote>`
                                 )
                                 .join("")
                             : ""
                         }
                         ${
                           isPatientOwner && q.status !== "answered"
                             ? `<textarea class="fu-input" data-qid="${esc(q.id)}" placeholder="${esc(t("answerPlaceholder", lang))}"></textarea>`
                             : ""
                         }
                       </div>`
                     )
                     .join("")}
                   ${
                     isPatientOwner && c.followUpQuestions.some(q => q.status !== "answered")
                       ? `<div id="fuStatus" class="statusline" role="status"></div>
                          <button type="submit" class="btn" style="margin-top:8px">${esc(t("submitAnswers", lang))}</button>`
                       : ""
                   }
                 </form>`
              : `<p class="hint">${esc(t("noFollowUpQuestions", lang))}</p>`
          }
        </section>

        ${renderDoctorReviewPanel(c, isDoctor, lang)}
        ${
          isDoctor && !c.sample
            ? `<section class="panel">
                 <h3>Manage case assignment</h3>
                 <p class="hint" style="margin-top:0">Update assignment status, reassign to a colleague, or remove your assignment without deleting the patient's clinical record.</p>
                 <div class="fieldrow" style="margin:10px 0;grid-template-columns:1fr auto">
                   <select id="docCaseStatusCtrl">
                     <option value="submitted" ${c.status === "submitted" ? "selected" : ""}>${esc(t("statusSubmitted", lang))}</option>
                     <option value="in_review" ${c.status === "in_review" ? "selected" : ""}>${esc(t("statusInReview", lang))}</option>
                     <option value="follow_up_needed" ${c.status === "follow_up_needed" ? "selected" : ""}>${esc(t("statusFollowUp", lang))}</option>
                   </select>
                   <button type="button" id="docUpdateStatusBtn" class="quiet">${esc(t("editLabel", lang))}</button>
                 </div>
                 <div class="fieldrow" style="margin:10px 0;grid-template-columns:1fr auto">
                   <select id="docReassignSelect">
                     <option value="">-- Reassign to specialist --</option>
                     ${(doctors || [])
                       .filter(d => d.id !== state.user?.doctorId)
                       .map(d => `<option value="${esc(d.id)}">${esc(d.full_name)} · ${esc(d.primarySpecialization || d.specialty)}</option>`)
                       .join("")}
                   </select>
                   <button type="button" id="docReassignBtn" class="quiet">Reassign</button>
                 </div>
                 <button type="button" id="docRemoveAssignBtn" class="btn-danger-ghost smallbtn">${icon("trash", 14)}<span>Remove assignment (preserve record)</span></button>
               </section>`
            : ""
        }
        ${
          (c.auditTrail || []).length
            ? `<section class="panel">
                 <h3>${esc(t("auditTrailHeading", lang))}</h3>
                 ${c.auditTrail
                   .slice(0, 10)
                   .map(
                     a => `<div class="audit-item">
                       <div><strong>${esc(a.action)}</strong> · <span class="muted">${esc(a.actor_name || a.actor_role || "system")}</span></div>
                       <span class="hint" style="margin:0">${esc(new Date(a.created_at).toLocaleString())}</span>
                     </div>`
                   )
                   .join("")}
               </section>`
            : ""
        }
      </div>

      <aside>
        <section class="panel" id="sec-findings">
          <h3>${esc(t("symptomFindingsHeading", lang))}</h3>
          <div class="finding-group">
            <h4>${esc(t("positiveFindings", lang))}</h4>
            <div class="tags">${
              positive.length ? positive.map(f => `<span class="pill positive">${esc(f.label || f.key)}</span>`).join("") : `<span class="hint">${esc(t("noneLabel", lang))}</span>`
            }</div>
          </div>
          <div class="finding-group">
            <h4>${esc(t("negativeFindings", lang))}</h4>
            <div class="tags">${
              negative.length ? negative.map(f => `<span class="pill denied">${esc(f.label || f.key)}</span>`).join("") : `<span class="hint">${esc(t("noneLabel", lang))}</span>`
            }</div>
          </div>
          <div class="finding-group">
            <h4>${esc(t("uncertainFindings", lang))}</h4>
            <div class="tags">${
              uncertain.length ? uncertain.map(f => `<span class="pill uncertain">${esc(f.label || f.key)}</span>`).join("") : `<span class="hint">${esc(t("noneLabel", lang))}</span>`
            }</div>
          </div>
          <div class="finding-group">
            <h4>${esc(t("conflictingObservations", lang))}</h4>
            ${
              conflictList.length
                ? conflictList
                    .map(
                      cf => `<div class="source"><span class="pill conflict">${esc(cf.label)}</span><p class="hint">${
                        cf.positiveSources ? `${esc(cf.positiveSources.join(", "))} vs ${esc(cf.deniedSources.join(", "))}` : ""
                      }</p></div>`
                    )
                    .join("")
                : `<span class="hint">${esc(t("noConflicts", lang))}</span>`
            }
          </div>
          <div class="finding-group">
            <h4>${esc(t("missingInfo", lang))}</h4>
            ${
              missingList.length
                ? missingList.map(m => `<p class="hint">• <strong>${esc(m.label)}</strong>: ${esc(m.reason)}</p>`).join("")
                : `<span class="hint">${esc(t("noMissingInfo", lang))}</span>`
            }
          </div>
        </section>

        <section class="panel" id="sec-inputs">
          <div class="sectionhead" style="margin-bottom:6px">
            <h3 style="margin:0">${esc(t("originalInputs", lang))}</h3>
            ${
              hasDiffOriginal
                ? `<button id="toggleOriginalInputs" type="button" class="textlink" style="background:none;border:0">${esc(t("showOriginalToggle", lang))}</button>`
                : ""
            }
          </div>
          <p class="hint">${esc(t("originalInputsHint", lang))}</p>
          ${sourcesDetailed
            .map(
              s => `<div class="source">
                <div class="tags">
                  <strong>${esc(s.kind)}</strong>
                  <span class="pill info">${esc(s.extraction_method || s.kind)}</span>
                  ${s.machine_translated ? `<span class="pill warn">${esc(t("machineTranslatedBadge", lang))}</span>` : ""}
                </div>
                ${s.translation_notice ? `<p class="hint">${esc(s.translation_notice)}</p>` : ""}
                <p class="break" style="margin-top:6px">${esc(s.display_text || "")}</p>
                ${
                  s.original_text && s.original_text !== s.display_text
                    ? `<blockquote class="quote original-raw" hidden><strong>${esc(getLanguageMeta(s.language).nativeName)}:</strong> ${esc(s.original_text)}</blockquote>`
                    : ""
                }
              </div>`
            )
            .join("")}
        </section>

        <section class="panel">
          <h3>${esc(t("observationTrace", lang))}</h3>
          ${
            (r.observations || []).length
              ? r.observations
                  .map(
                    o => `<div class="source">
                      <div class="tags"><strong>${esc(o.label)}</strong><span class="pill ${esc(o.status)}">${esc(o.statusLabel || o.status)}</span></div>
                      <blockquote class="quote">${esc(o.quote)}</blockquote>
                      <small class="meta">${esc(o.source)}</small>
                    </div>`
                  )
                  .join("")
              : `<p class="hint">${esc(t("noObservations", lang))}</p>`
          }
        </section>
      </aside>
    </div>`;

  renderKnowledgeGraph(main.querySelector("#kgContainer"), r.graph, lang);

  main.querySelectorAll("[data-scroll-target]").forEach(btn => {
    btn.onclick = () => {
      document.getElementById(btn.dataset.scrollTarget)?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
  });

  if (isPatientOwner) {
    main.querySelector("#editCaseMetaBtn")?.addEventListener("click", async () => {
      const vals = await openFormModal({
        title: "Edit assessment metadata",
        fields: [
          { name: "title", label: t("caseTitleLabel", lang), value: c.title, required: true, maxlength: 120 },
          { name: "notes", label: "Personal notes (non-clinical)", type: "textarea", value: c.notes || "" }
        ],
        confirmLabel: "Save changes"
      });
      if (!vals) return;
      try {
        const updated = await api(`/api/cases/${encodeURIComponent(c.id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(vals)
        });
        showToast("Assessment updated.", "success");
        renderCaseDetail(updated, doctors);
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    main.querySelector("#deleteCaseBtn")?.addEventListener("click", async () => {
      const isReviewed = c.status === "reviewed" || c.doctorReview?.final_report_submitted;
      const ok = await confirmModal({
        title: isReviewed ? "Request Clinical Record Removal" : "Delete Assessment",
        message: isReviewed
          ? "Completed clinical assessments are retained per medical retention policy. Submit a deletion request to your reviewing clinician?"
          : "Move this submitted assessment to the audit archive?",
        confirmLabel: isReviewed ? "Submit Request" : t("deleteLabel", lang)
      });
      if (!ok) return;
      try {
        const res = await api(`/api/cases/${encodeURIComponent(c.id)}`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: "Patient requested removal on case details" })
        });
        showToast(res.message || "Processed.", "success");
        if (res.softDeleted) location.hash = "patient/history";
        else if (res.caseRecord) renderCaseDetail(res.caseRecord, doctors);
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    main.querySelectorAll("[data-edit-fu-ans]").forEach(btn => {
      btn.onclick = async () => {
        const vals = await openFormModal({
          title: "Edit follow-up answer",
          fields: [{ name: "answerText", label: t("patientAnswerLabel", lang), type: "textarea", value: btn.dataset.ansText || "", required: true }],
          confirmLabel: "Update & Re-analyze"
        });
        if (!vals) return;
        try {
          const updated = await api(`/api/cases/${encodeURIComponent(c.id)}/follow-up/${encodeURIComponent(btn.dataset.editFuAns)}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ answerText: vals.answerText, language: lang })
          });
          showToast("Follow-up answer updated.", "success");
          renderCaseDetail(updated, doctors);
        } catch (err) {
          showToast(err.message, "error");
        }
      };
    });
  }

  if (isDoctor && !c.sample) {
    main.querySelector("#docUpdateStatusBtn")?.addEventListener("click", async () => {
      const nextStatus = main.querySelector("#docCaseStatusCtrl")?.value;
      try {
        const res = await api(`/api/doctor/cases/${encodeURIComponent(c.id)}/assignment`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "update_status", status: nextStatus })
        });
        showToast("Case status updated.", "success");
        if (res.caseRecord) renderCaseDetail(res.caseRecord, doctors);
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    main.querySelector("#docReassignBtn")?.addEventListener("click", async () => {
      const newDoctorId = main.querySelector("#docReassignSelect")?.value;
      if (!newDoctorId) {
        showToast("Select a specialist to reassign.", "error");
        return;
      }
      const targetDoc = (doctors || []).find(d => d.id === newDoctorId);
      const ok = await confirmModal({
        title: "Reassign Case",
        message: `Reassign this case to ${targetDoc?.full_name || "selected doctor"} (${targetDoc?.primarySpecialization || ""})? The patient's medical record remains intact.`,
        confirmLabel: "Confirm Reassign",
        tone: "teal"
      });
      if (!ok) return;
      try {
        await api(`/api/doctor/cases/${encodeURIComponent(c.id)}/assignment`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "reassign", newDoctorId, reason: "Specialist referral" })
        });
        showToast(`Case reassigned to ${targetDoc?.full_name || "specialist"}.`, "success");
        location.hash = "doctor/dashboard";
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    main.querySelector("#docRemoveAssignBtn")?.addEventListener("click", async () => {
      const ok = await confirmModal({
        title: "Remove Case Assignment",
        message: "Remove yourself from this case? The patient's medical record and history will be preserved cleanly.",
        confirmLabel: "Remove Assignment"
      });
      if (!ok) return;
      try {
        await api(`/api/doctor/cases/${encodeURIComponent(c.id)}/assignment`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: "Clinician removed assignment" })
        });
        showToast("Assignment removed (medical record preserved).", "success");
        location.hash = "doctor/dashboard";
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  }

  if (isPatientOwner && recSpec && !c.sample) {
    const suggestedNeedle = recSpec.primarySpecialization.toLowerCase();
    const allSuggested = (recSpec.suggestedSpecializations || []).map(s => s.name.toLowerCase());
    const matchingDocs = (doctors || []).filter(d => {
      const specs = [d.primarySpecialization || d.specialty || "", ...(d.additionalSpecializations || [])].map(s =>
        s.toLowerCase()
      );
      return specs.some(s => s === suggestedNeedle || allSuggested.includes(s));
    });

    const assignToCase = async (doctorId, assignmentMode, statusNode) => {
      try {
        const res = await api("/api/patient/assign-doctor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            doctorId,
            caseId: c.id,
            assignmentMode,
            specialization: recSpec.primarySpecialization
          })
        });
        if (statusNode) {
          statusNode.classList.remove("error");
          statusNode.textContent = `${res.assignment.doctorName} (${res.assignment.specialty})`;
        }
        showToast(`Assigned ${res.assignment.doctorName} (${res.assignment.specialty})`, "success");
        const [freshCase, me] = await Promise.all([api(`/api/cases/${encodeURIComponent(c.id)}`), api("/api/auth/me")]);
        state.user = me.user;
        renderCaseDetail(freshCase, doctors);
      } catch (err) {
        showToast(err.message, "error");
        if (statusNode) {
          statusNode.classList.add("error");
          statusNode.textContent = err.message;
        }
      }
    };

    const matchBox = main.querySelector("#caseSpecialistMatchBox");
    if (matchBox) {
      if (matchingDocs.length) {
        matchBox.innerHTML =
          `<div class="doc-grid">${matchingDocs
            .slice(0, 3)
            .map(d =>
              renderDoctorCardHtml(d, {
                assignedDoctorId: c.assigned_doctor_id || "",
                suggestedSpecialty: recSpec.primarySpecialization,
                lang,
                actionLabel:
                  c.assigned_doctor_id === d.id ? t("assignedDoctor", lang) : t("confirmSuggestedAssignment", lang)
              })
            )
            .join("")}</div><div id="caseMatchAssignStatus" class="statusline" role="status"></div>`;
        const stEl = matchBox.querySelector("#caseMatchAssignStatus");
        matchBox.querySelectorAll("[data-assign-doc]").forEach(btn => {
          btn.onclick = () => assignToCase(btn.dataset.assignDoc, "suggested", stEl);
        });
      } else {
        matchBox.innerHTML = `<p class="hint">${esc(t("noMatchingDoctors", lang))}</p>`;
      }
    }

    const toggleManualBtn = main.querySelector("#toggleAllDocsBtn");
    const manualBox = main.querySelector("#caseManualDocBox");
    if (toggleManualBtn && manualBox) {
      let mounted = false;
      toggleManualBtn.onclick = () => {
        manualBox.hidden = !manualBox.hidden;
        if (!mounted && !manualBox.hidden) {
          mounted = true;
          mountDoctorDirectory(manualBox, doctors, {
            selectedDoctorId: c.assigned_doctor_id || "",
            suggestedSpecialty: recSpec.primarySpecialization,
            lang,
            actionLabel: t("assignToCase", lang),
            onAssign: (docId, statusEl) => assignToCase(docId, "manual", statusEl)
          });
        }
      };
    }
  }

  const toggleBtn = main.querySelector("#toggleOriginalInputs");
  if (toggleBtn) {
    let shown = false;
    toggleBtn.onclick = () => {
      shown = !shown;
      main.querySelectorAll(".original-raw").forEach(el => (el.hidden = !shown));
      toggleBtn.textContent = shown ? t("hideOriginalToggle", lang) : t("showOriginalToggle", lang);
    };
  }

  main.querySelector("#exportPdf").onclick = async () => {
    const btn = main.querySelector("#exportPdf");
    const labelSpan = btn.querySelector("span");
    btn.disabled = true;
    if (labelSpan) labelSpan.textContent = t("exportingPdf", lang);
    try {
      const headers = { "Content-Type": "application/json", "X-MedRAG-Lang": lang };
      if (state.token) headers["Authorization"] = "Bearer " + state.token;
      const res = await fetch(`/api/cases/${encodeURIComponent(c.id)}/pdf?lang=${encodeURIComponent(lang)}`, {
        method: "POST",
        headers,
        credentials: "same-origin",
        body: JSON.stringify({ language: lang, assessmentId: c.id })
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || "Failed to generate PDF.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `medrag-clinical-report-${c.id.slice(0, 8)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast("PDF report downloaded.", "success");
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      btn.disabled = false;
      if (labelSpan) labelSpan.textContent = t("exportPdf", lang);
    }
  };

  const fuForm = main.querySelector("#followUpForm");
  if (fuForm && isPatientOwner) {
    fuForm.onsubmit = async e => {
      e.preventDefault();
      const answers = [];
      fuForm.querySelectorAll(".fu-input").forEach(ta => {
        if (ta.value.trim()) answers.push({ questionId: ta.dataset.qid, answerText: ta.value.trim() });
      });
      const out = main.querySelector("#fuStatus");
      if (!answers.length) {
        out.textContent = t("answerPlaceholder", lang);
        out.classList.add("error");
        return;
      }
      const btn = fuForm.querySelector("button[type=submit]");
      btn.disabled = true;
      out.classList.remove("error");
      out.textContent = t("loading", lang);
      try {
        const updated = await api(`/api/cases/${encodeURIComponent(c.id)}/follow-up`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answers, language: lang })
        });
        renderCaseDetail(updated, doctors);
      } catch (err) {
        out.textContent = err.message;
        out.classList.add("error");
        btn.disabled = false;
      }
    };
  }

  const docForm = main.querySelector("#doctorReviewForm");
  if (docForm && isDoctor) {
    const submitReview = async submitFinalReport => {
      if (submitFinalReport) {
        const ok = await confirmModal({
          title: t("submitFinalReport", lang),
          message: "Finalize this clinical report and send the review to the patient?",
          confirmLabel: t("submitFinalReport", lang),
          tone: "teal"
        });
        if (!ok) return;
      }
      const out = main.querySelector("#docReviewStatus");
      out.classList.remove("error");
      out.textContent = t("loading", lang);
      try {
        const updated = await api(`/api/doctor/cases/${encodeURIComponent(c.id)}/review`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            aiStatus: main.querySelector("#aiStatusSelect").value,
            clinicalObservations: main.querySelector("#docObservations").value,
            editedSummary: main.querySelector("#docEditedSummary").value,
            recommendations: main.querySelector("#docRecommendations").value,
            recommendationsTe: "",
            followUpNotes: main.querySelector("#docFollowUpNotes").value,
            submitFinalReport,
            requestFollowUp: !submitFinalReport && Boolean(main.querySelector("#docFollowUpNotes").value.trim()),
            language: lang
          })
        });
        showToast(submitFinalReport ? "Final clinical report submitted." : "Draft review saved.", "success");
        renderCaseDetail(updated, doctors);
      } catch (err) {
        out.textContent = err.message;
        out.classList.add("error");
        showToast(err.message, "error");
      }
    };
    docForm.onsubmit = e => {
      e.preventDefault();
      submitReview(true);
    };
    main.querySelector("#saveDraftReview")?.addEventListener("click", () => submitReview(false));
  }
}

function renderDoctorReviewPanel(c, isDoctor, lang) {
  const rev = c.doctorReview;

  const readOnlyCard = rev
    ? `<div class="subbox" style="margin-bottom:14px">
         <div class="tags">
           <strong>${esc(rev.doctor_name || t("assignedDoctor", lang))}</strong>
           <span class="pill ${rev.ai_status === "rejected" ? "conflict" : rev.ai_status === "edited" ? "warn" : "ok"}">${esc(rev.ai_status)}</span>
           <span class="pill ${rev.final_report_submitted ? "ok" : "info"}">${esc(
        rev.final_report_submitted ? t("statusReviewed", lang) : t("statusInReview", lang)
      )}</span>
           ${rev.machine_translated ? `<span class="pill warn">${esc(t("machineTranslatedBadge", lang))}</span>` : ""}
         </div>
         ${rev.clinical_observations ? `<p style="margin-top:8px">${esc(rev.clinical_observations)}</p>` : ""}
         ${rev.edited_summary ? `<p style="margin-top:6px">${esc(rev.edited_summary)}</p>` : ""}
         ${rev.recommendations ? `<p style="margin-top:6px"><strong>${esc(t("doctorFeedback", lang))}:</strong> ${esc(rev.recommendations)}</p>` : ""}
         ${rev.follow_up_notes ? `<p class="hint" style="margin-top:4px">${esc(rev.follow_up_notes)}</p>` : ""}
       </div>`
    : `<p class="hint">${esc(t("noDoctorReviewYet", lang))}</p>`;

  if (!isDoctor || c.sample) {
    return `<section class="panel" id="sec-review"><h3>${esc(t("doctorReviewSection", lang))}</h3>${readOnlyCard}</section>`;
  }

  return `<section class="panel" id="sec-review">
    <h3>${esc(t("doctorReviewSection", lang))}</h3>
    ${rev ? readOnlyCard : ""}
    <form id="doctorReviewForm">
      <label class="label" for="aiStatusSelect">${esc(t("caseStatusLabel", lang))}</label>
      <select id="aiStatusSelect">
        <option value="approved" ${rev?.ai_status === "approved" ? "selected" : ""}>Approve</option>
        <option value="edited" ${rev?.ai_status === "edited" ? "selected" : ""}>Edit</option>
        <option value="rejected" ${rev?.ai_status === "rejected" ? "selected" : ""}>Reject</option>
      </select>

      <label class="label" for="docObservations">${esc(t("observationTrace", lang))}</label>
      <textarea id="docObservations">${esc(rev?.clinical_observations || "")}</textarea>

      <label class="label" for="docEditedSummary">${esc(t("aiSummaryHeading", lang))}</label>
      <textarea id="docEditedSummary">${esc(rev?.edited_summary || "")}</textarea>

      <label class="label" for="docRecommendations">${esc(t("doctorFeedback", lang))}</label>
      <textarea id="docRecommendations" required>${esc(rev?.recommendations || "")}</textarea>

      <label class="label" for="docFollowUpNotes">${esc(t("followUps", lang))}</label>
      <input id="docFollowUpNotes" value="${esc(rev?.follow_up_notes || "")}">

      <div id="docReviewStatus" class="statusline" role="status"></div>
      <div class="row" style="margin-top:8px">
        <button type="button" id="saveDraftReview" class="quiet">${esc(t("saveDraftReview", lang))}</button>
        <button type="submit" class="btn">${esc(t("submitFinalReport", lang))}</button>
      </div>
    </form>
  </section>`;
}

function renderProfilePage() {
  const main = getMain();
  const lang = state.lang;
  const user = state.user;
  const isDoctor = user.role === "doctor";
  const prof = user.profile || {};
  let pendingAvatar = user.avatar_url || "";
  const initials = (user.full_name || "U").split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();

  main.innerHTML =
    heading(t("profileNav", lang), user.email) +
    `<div class="twocol">
      <form id="profileEditForm" class="panel">
        <h2>${esc(t("profileNav", lang))}</h2>
        <div class="row" style="margin-bottom:14px">
          <div class="avatar avatar-lg" id="profAvatarPreview">
            ${pendingAvatar ? `<img src="${esc(pendingAvatar)}" alt="">` : esc(initials)}
          </div>
          <div>
            <label class="quiet smallbtn" style="cursor:pointer">
              ${icon("camera", 14)}<span>Upload photo</span>
              <input id="profAvatarInput" type="file" accept="image/png,image/jpeg,image/webp" hidden>
            </label>
            ${pendingAvatar ? `<button type="button" id="removeAvatarBtn" class="quiet smallbtn" style="margin-left:6px">Remove photo</button>` : ""}
            <p class="hint" style="margin:4px 0 0">PNG, JPEG, or WebP (max 450 KB).</p>
          </div>
        </div>

        <label class="label" for="profFullName">${esc(t("fullName", lang))} *</label>
        <input id="profFullName" required minlength="2" maxlength="100" value="${esc(user.full_name)}">

        ${
          isDoctor
            ? `<div id="profDocSpecPicker"></div>
               <div class="fieldrow" style="margin:0">
                 <div><label class="label" for="profQual">${esc(t("qualificationLabel", lang))} *</label><input id="profQual" required value="${esc(prof.qualification || "")}"></div>
                 <div><label class="label" for="profRegNo">${esc(t("registrationNumberLabel", lang))} *</label><input id="profRegNo" required value="${esc(prof.registrationNumber || "")}"></div>
               </div>
               <div class="fieldrow" style="margin:0">
                 <div><label class="label" for="profExp">${esc(t("yearsExperienceLabel", lang))} *</label><input id="profExp" type="number" min="0" max="75" required value="${esc(prof.yearsExperience ?? 0)}"></div>
                 <div><label class="label" for="profHosp">${esc(t("hospitalClinicLabel", lang))} *</label><input id="profHosp" required value="${esc(prof.hospital || "")}"></div>
               </div>
               <label class="label" for="profAvail">${esc(t("consultationAvailabilityLabel", lang))} *</label>
               <input id="profAvail" required value="${esc(prof.consultationAvailability || "")}">
               <label class="label" for="profBio">${esc(t("doctorBioLabel", lang))}</label>
               <textarea id="profBio">${esc(prof.bio || "")}</textarea>
               <label class="spec-check-item" style="margin-top:8px">
                 <input id="profAvailable" type="checkbox" ${prof.available !== false ? "checked" : ""}>
                 <span>Accepting new patient assignments</span>
               </label>`
            : `<div class="fieldrow" style="margin:0">
                 <div><label class="label" for="profAge">Age</label><input id="profAge" type="number" min="1" max="120" value="${esc(prof.age ?? "")}"></div>
                 <div><label class="label" for="profSex">Sex</label><select id="profSex"><option value="">--</option><option value="Female" ${prof.sex === "Female" ? "selected" : ""}>Female</option><option value="Male" ${prof.sex === "Male" ? "selected" : ""}>Male</option><option value="Other" ${prof.sex === "Other" ? "selected" : ""}>Other</option></select></div>
               </div>
               <label class="label" for="profPhone">Phone</label>
               <input id="profPhone" maxlength="40" value="${esc(prof.phone || "")}">
               <label class="label" for="profHistory">Medical History</label>
               <textarea id="profHistory">${esc(prof.medical_history || "")}</textarea>
               <label class="label" for="profAllergies">Allergies</label>
               <input id="profAllergies" value="${esc(prof.allergies || "")}">`
        }
        <div id="profStatus" class="statusline" role="status"></div>
        <button type="submit" class="btn btn-teal">${icon("check", 15)}<span>Save profile</span></button>
      </form>

      <aside>
        <form id="changePasswordForm" class="panel">
          <h3>${icon("lock", 15)} ${esc(t("changePasswordHeading", lang))}</h3>
          <label class="label" for="curPass">Current password</label>
          <input id="curPass" type="password" required>
          <label class="label" for="newPass">New password (min 8 chars)</label>
          <input id="newPass" type="password" required minlength="8" maxlength="128">
          <div id="pwStatus" class="statusline" role="status"></div>
          <button type="submit" class="quiet">${esc(t("changePasswordHeading", lang))}</button>
        </form>

        ${
          !isDoctor
            ? `<section class="panel" style="border-color:var(--danger-bd)">
                 <h3 style="color:var(--danger-fg)">${esc(t("deleteAccountHeading", lang))}</h3>
                 <p class="hint">Deleting your account revokes access immediately. Existing finalized clinical assessments are retained anonymously per medical retention policy.</p>
                 <label class="label" for="delAccPass">Confirm password to delete account</label>
                 <input id="delAccPass" type="password" placeholder="Enter your password">
                 <div id="delAccStatus" class="statusline error" role="status"></div>
                 <button type="button" id="deleteAccountBtn" class="btn-danger-ghost smallbtn">${icon("trash", 14)}<span>${esc(t("deleteAccountHeading", lang))}</span></button>
               </section>`
            : ""
        }
      </aside>
    </div>`;

  let picker = null;
  if (isDoctor) {
    picker = mountSpecializationPicker(main.querySelector("#profDocSpecPicker"), {
      selectedPrimary: prof.primarySpecialization || prof.specialty || "",
      selectedAdditional: prof.additionalSpecializations || [],
      allowAdditional: true,
      required: true,
      lang
    });
  }

  main.querySelector("#profAvatarInput")?.addEventListener("change", e => {
    const file = e.target.files[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 450 * 1024) {
      showToast("Select a PNG, JPEG, or WebP photo under 450 KB.", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      pendingAvatar = String(reader.result || "");
      main.querySelector("#profAvatarPreview").innerHTML = `<img src="${esc(pendingAvatar)}" alt="">`;
    };
    reader.readAsDataURL(file);
  });
  main.querySelector("#removeAvatarBtn")?.addEventListener("click", () => {
    pendingAvatar = "";
    main.querySelector("#profAvatarPreview").textContent = initials;
  });

  main.querySelector("#profileEditForm").onsubmit = async e => {
    e.preventDefault();
    const st = main.querySelector("#profStatus");
    st.classList.remove("error");
    st.textContent = t("loading", lang);
    try {
      const body = { fullName: main.querySelector("#profFullName").value.trim(), avatarUrl: pendingAvatar };
      if (isDoctor) {
        const sel = picker.getSelection();
        body.primarySpecialization = sel.primarySpecialization;
        body.additionalSpecializations = sel.additionalSpecializations;
        body.qualification = main.querySelector("#profQual").value.trim();
        body.registrationNumber = main.querySelector("#profRegNo").value.trim();
        body.yearsExperience = Number(main.querySelector("#profExp").value);
        body.hospital = main.querySelector("#profHosp").value.trim();
        body.consultationAvailability = main.querySelector("#profAvail").value.trim();
        body.bio = main.querySelector("#profBio").value.trim();
        body.available = main.querySelector("#profAvailable").checked;
      } else {
        body.age = main.querySelector("#profAge").value;
        body.sex = main.querySelector("#profSex").value;
        body.phone = main.querySelector("#profPhone").value.trim();
        body.medicalHistory = main.querySelector("#profHistory").value.trim();
        body.allergies = main.querySelector("#profAllergies").value.trim();
      }
      const res = await api("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      state.user = res.user;
      renderShell();
      renderProfilePage();
      showToast("Profile updated.", "success");
    } catch (err) {
      st.classList.add("error");
      st.textContent = err.message;
      showToast(err.message, "error");
    }
  };

  main.querySelector("#changePasswordForm").onsubmit = async e => {
    e.preventDefault();
    const st = main.querySelector("#pwStatus");
    st.classList.remove("error");
    try {
      await api("/api/profile/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: main.querySelector("#curPass").value,
          newPassword: main.querySelector("#newPass").value
        })
      });
      main.querySelector("#curPass").value = "";
      main.querySelector("#newPass").value = "";
      st.textContent = "Password changed.";
      showToast("Password changed successfully.", "success");
    } catch (err) {
      st.classList.add("error");
      st.textContent = err.message;
      showToast(err.message, "error");
    }
  };

  main.querySelector("#deleteAccountBtn")?.addEventListener("click", async () => {
    const pass = main.querySelector("#delAccPass").value;
    if (!pass) {
      main.querySelector("#delAccStatus").textContent = "Enter your current password first.";
      return;
    }
    const ok = await confirmModal({
      title: t("deleteAccountHeading", lang),
      message: "Confirm permanent deactivation of your account? Active clinical history is retained per policy.",
      confirmLabel: t("deleteAccountHeading", lang)
    });
    if (!ok) return;
    try {
      const res = await api("/api/profile", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: pass, reason: "Patient self-service deletion" })
      });
      state.user = null;
      state.token = "";
      localStorage.removeItem("medrag_token");
      renderShell();
      location.hash = "auth";
      showToast(res.message || "Account deactivated.", "info", 5000);
    } catch (err) {
      main.querySelector("#delAccStatus").textContent = err.message;
      showToast(err.message, "error");
    }
  });
}

function renderNotificationsPage(notifications = []) {
  const main = getMain();
  const lang = state.lang;
  let curPage = 1;
  state.unreadCount = notifications.filter(n => !n.is_read).length;

  main.innerHTML =
    heading(
      t("notificationsTitle", lang),
      `${notifications.length} total · ${state.unreadCount} unread`,
      `<div class="row">
        <button id="notifMarkAllPage" type="button" class="quiet smallbtn">${icon("check", 14)}<span>${esc(t("markAllRead", lang))}</span></button>
        <button id="notifClearAllPage" type="button" class="btn-danger-ghost smallbtn">${icon("trash", 14)}<span>${esc(t("clearAllNotifications", lang))}</span></button>
      </div>`
    ) +
    `<div id="notifPageList"></div>`;

  const paint = () => {
    const paged = paginateList(notifications, curPage, 8);
    curPage = paged.page;
    const box = main.querySelector("#notifPageList");
    box.innerHTML =
      renderDataTable({
        columns: [
          {
            label: "Notification",
            render: n => `<div>
              <strong>${esc(n.title)}</strong> ${!n.is_read ? `<span class="badge badge-amber">Unread</span>` : `<span class="badge badge-neutral">Read</span>`}
              <div class="hint" style="margin:2px 0 0">${esc(n.message)}</div>
            </div>`
          },
          { label: "Time", render: n => esc(new Date(n.created_at).toLocaleString()) },
          {
            label: "Actions",
            render: n => `<div class="crud-actions">
              ${n.case_id ? `<a href="#case/${encodeURIComponent(n.case_id)}" class="quiet smallbtn">${esc(t("openLabel", lang))}</a>` : ""}
              <button type="button" class="btn-danger-ghost smallbtn" data-page-del-notif="${esc(n.id)}">${icon("trash", 14)}<span>${esc(t("deleteLabel", lang))}</span></button>
            </div>`
          }
        ],
        rows: paged.items,
        emptyStateHtml: renderEmptyState({ iconName: "bell", message: t("noNotifications", lang) })
      }) + renderPagination({ page: paged.page, pageSize: 8, totalItems: paged.totalItems, attrName: "data-notif-page" });

    box.querySelectorAll("[data-notif-page]").forEach(btn => {
      btn.onclick = () => { curPage = Number(btn.dataset.notifPage); paint(); };
    });
    box.querySelectorAll("[data-page-del-notif]").forEach(btn => {
      btn.onclick = async () => {
        await api(`/api/notifications/${encodeURIComponent(btn.dataset.pageDelNotif)}`, { method: "DELETE" });
        notifications = notifications.filter(x => x.id !== btn.dataset.pageDelNotif);
        showToast("Notification deleted.", "success");
        paint();
      };
    });
  };
  paint();

  main.querySelector("#notifMarkAllPage")?.addEventListener("click", async () => {
    await api("/api/notifications/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    state.unreadCount = 0;
    renderShell();
    route();
    showToast(t("markAllRead", lang), "success");
  });

  main.querySelector("#notifClearAllPage")?.addEventListener("click", async () => {
    const ok = await confirmModal({
      title: t("clearAllNotifications", lang),
      message: "Clear all notifications from your inbox?",
      confirmLabel: t("clearAllNotifications", lang)
    });
    if (!ok) return;
    await api("/api/notifications", { method: "DELETE" });
    state.unreadCount = 0;
    renderShell();
    renderNotificationsPage([]);
    showToast("All notifications cleared.", "success");
  });
}

function renderSettings() {
  const main = getMain();
  const lang = state.lang;
  const trStatus = getTranslationStatus();
  const langs = getLanguages();

  main.innerHTML =
    heading(t("settingsNav", lang), t("tagline", lang)) +
    `<div class="twocol">
      <form id="langSettingsForm" class="panel">
        <h2>${esc(t("settingsNav", lang))}</h2>
        <label class="label" for="setDisplayLang">${esc(t("displayLanguage", lang))}</label>
        <select id="setDisplayLang">
          ${renderLanguageOptions(state.lang, {
            includeAuto: false,
            indianLabel: t("indianLanguages", lang),
            internationalLabel: t("internationalLanguages", lang)
          })}
        </select>

        <label class="label" for="setInputLang">${esc(t("inputLanguage", lang))}</label>
        <select id="setInputLang">
          ${renderLanguageOptions(state.inputLang || "auto", {
            includeAuto: true,
            autoLabel: t("autoDetect", lang),
            indianLabel: t("indianLanguages", lang),
            internationalLabel: t("internationalLanguages", lang)
          })}
        </select>

        <div id="settingsStatus" class="statusline" role="status"></div>
        <button type="submit" class="btn" style="margin-top:8px">${esc(t("saveFeedbackBtn", lang))}</button>
      </form>

      <section class="panel">
        <h3>${esc(t("knowledgeLibrary", lang))} (${langs.length})</h3>
        <p class="hint"><strong>Translation Engine:</strong> ${esc(trStatus?.activeBackend || "Deterministic clinical glossary fallback")}</p>
        <p class="hint"><strong>${esc(t("indianLanguages", lang))}:</strong> ${esc(
      langs.filter(l => l.region === "indian").map(l => l.nativeName).join(", ")
    )}</p>
        <p class="hint"><strong>${esc(t("internationalLanguages", lang))}:</strong> ${esc(
      langs.filter(l => l.region === "international").map(l => l.nativeName).join(", ")
    )}</p>
      </section>
    </div>`;

  main.querySelector("#langSettingsForm").onsubmit = async e => {
    e.preventDefault();
    const newDisplay = main.querySelector("#setDisplayLang").value;
    const newInput = main.querySelector("#setInputLang").value;
    state.inputLang = newInput;
    localStorage.setItem("medrag_input_lang", newInput);

    await applyLanguage(newDisplay, { persistUser: false });
    if (state.user) {
      const res = await api("/api/auth/language", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayLanguage: newDisplay, inputLanguage: newInput })
      });
      state.user = res.user;
    }
    renderShell();
    renderSettings();
    const status = getMain().querySelector("#settingsStatus");
    if (status) status.textContent = "OK";
  };
}

function renderLibrary(lib) {
  const main = getMain();
  const lang = state.lang;
  const ai = lib.aiStatus || {};

  main.innerHTML =
    heading(t("knowledgeLibrary", lang), t("knowledgeGraphHint", lang)) +
    `<div class="grid3 stats">
      <div class="card"><span class="number">${(lib.l1Categories || []).length}</span><p>${esc(t("kgLevelL1", lang))}</p></div>
      <div class="card"><span class="number">${(lib.cards || []).length}</span><p>${esc(t("kgLevelL3", lang))}</p></div>
      <div class="card"><span class="number">${Object.keys(lib.labels || {}).length}</span><p>${esc(t("kgLevelL4", lang))}</p></div>
    </div>
    <section class="panel sect">
      <div class="tags">
        <span class="pill ${ai.textModelConfigured ? "ok" : "warn"}">${esc(
      ai.textModelConfigured ? `${t("engineLlm", lang)} (${ai.textModelName})` : t("engineFallback", lang)
    )}</span>
        <span class="pill info">${esc(lib.translationStatus?.activeBackend || "")}</span>
      </div>
    </section>
    <section class="panel">
      <input type="search" id="searchlib" placeholder="…">
      <div id="libraryRows"></div>
    </section>`;

  const show = () => {
    const q = main.querySelector("#searchlib").value.toLowerCase();
    const matches = (lib.cards || []).filter(c =>
      [c.title, c.category, c.text, ...(c.edges || []).map(k => lib.labels[k] || "")]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
    main.querySelector("#libraryRows").innerHTML =
      matches
        .map(
          c => `<article class="source">
            <div class="tags" style="justify-content:space-between">
              <span class="eyebrow">${esc(c.category)}</span>
              <button type="button" class="quiet smallbtn" data-verify-disease="${esc(c.id)}">Verify live URLs</button>
            </div>
            <h3 style="margin-top:6px">${esc(c.title)}</h3>
            <p>${esc(c.text)}</p>
            <div class="tags">${(c.edges || []).map(k => `<span class="pill">${esc(lib.labels[k] || k)}</span>`).join("")}</div>
            <div class="ref-group" id="librefs-${esc(c.id)}">
              <h4>${esc(c.title)} – ${esc(t("medicalReferencesHeading", lang))}</h4>
              <ol class="ref-list">
                ${(c.references || [])
                  .map(
                    ref => `<li class="ref-card">
                      <div class="tags" style="justify-content:space-between">
                        <span class="org-badge">${esc(ref.organizationFullName || ref.organization)}</span>
                        <span class="pill ok">${esc(t("verifiedBadge", lang))}</span>
                      </div>
                      <div style="margin-top:5px"><a class="ref-link" target="_blank" rel="noopener noreferrer" href="${esc(ref.url)}"><strong>${esc(ref.title)}</strong> ${icon("external", 13)}</a></div>
                      <div class="ref-url break">${esc(ref.url)}</div>
                      ${ref.description ? `<p class="hint" style="margin:3px 0">${esc(ref.description)}</p>` : ""}
                      ${ref.lastVerified ? `<small class="meta">${esc(t("lastVerifiedLabel", lang))}: ${esc(new Date(ref.lastVerified).toLocaleDateString())}</small>` : ""}
                    </li>`
                  )
                  .join("")}
              </ol>
            </div>
          </article>`
        )
        .join("") || `<p class="empty">${esc(t("noCases", lang))}</p>`;

    main.querySelectorAll("[data-verify-disease]").forEach(btn => {
      btn.onclick = async () => {
        const diseaseId = btn.dataset.verifyDisease;
        btn.disabled = true;
        btn.textContent = "Verifying…";
        try {
          const res = await api(`/api/references?disease=${encodeURIComponent(diseaseId)}&verify=1`);
          btn.textContent = `Verified (${res.verifiedCount})`;
          const box = main.querySelector(`#librefs-${diseaseId} .ref-list`);
          if (box && Array.isArray(res.references)) {
            box.innerHTML = res.references
              .map(
                ref => `<li class="ref-card">
                  <div class="tags" style="justify-content:space-between">
                    <span class="org-badge">${esc(ref.organizationFullName || ref.organization)}</span>
                    <span class="pill ok">${esc(t("verifiedBadge", lang))}</span>
                  </div>
                  <div style="margin-top:5px"><a class="ref-link" target="_blank" rel="noopener noreferrer" href="${esc(ref.url)}"><strong>${esc(ref.title)}</strong> ${icon("external", 13)}</a></div>
                  <div class="ref-url break">${esc(ref.url)}</div>
                  ${ref.description ? `<p class="hint" style="margin:3px 0">${esc(ref.description)}</p>` : ""}
                  ${ref.lastVerified ? `<small class="meta">${esc(t("lastVerifiedLabel", lang))}: ${esc(new Date(ref.lastVerified).toLocaleString())}</small>` : ""}
                </li>`
              )
              .join("");
          }
        } catch (err) {
          btn.textContent = "Verification failed";
        } finally {
          btn.disabled = false;
        }
      };
    });
  };
  main.querySelector("#searchlib").oninput = show;
  show();
}

function renderAbout() {
  const main = getMain();
  const lang = state.lang;
  const activeModes = getModes(lang);

  main.innerHTML =
    heading(t("about", lang), t("tagline", lang)) +
    `<section class="panel">
      <h2>${esc(t("brand", lang))}</h2>
      <p>${esc(t("safetyBanner", lang))}</p>
      <p><a class="textlink" href="https://doi.org/10.1145/3696410.3714782" target="_blank" rel="noopener noreferrer">MedRAG Paper</a></p>
    </section>
    <div class="grid3">${activeModes
      .map(([id, name, desc]) => `<div class="card">${modeIcon(id)}<h3 style="margin-top:12px">${esc(name)}</h3><p>${esc(desc)}</p></div>`)
      .join("")}</div>`;
}

function renderSupport() {
  const main = getMain();
  const lang = state.lang;
  main.innerHTML =
    heading(t("support", lang), t("tagline", lang)) +
    `<div class="twocol">
      <form id="ticket" class="panel supportform">
        <h2>${esc(t("support", lang))}</h2>
        <label class="label" for="email">${esc(t("email", lang))}</label>
        <input id="email" type="email" maxlength="254" required value="${esc(state.user?.email || "")}">
        <label class="label" for="message">Message</label>
        <textarea id="message" minlength="8" maxlength="2000" required></textarea>
        <p class="statusline" role="status"></p>
        <button class="btn" type="submit">${icon("mail", 16)}${esc(t("saveFeedbackBtn", lang))}</button>
      </form>
      <section class="panel">
        <h3>${esc(t("safetyBanner", lang))}</h3>
      </section>
    </div>`;

  main.querySelector("#ticket").onsubmit = async e => {
    e.preventDefault();
    const f = e.currentTarget;
    const b = f.querySelector("button");
    const out = f.querySelector("[role=status]");
    b.disabled = true;
    try {
      const v = await api("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: f.email.value, message: f.message.value })
      });
      f.reset();
      out.classList.remove("error");
      out.textContent = v.id.slice(0, 8);
    } catch (err) {
      out.classList.add("error");
      out.textContent = err.message;
    } finally {
      b.disabled = false;
    }
  };
}

let seq = 0;
async function route() {
  const seqNow = ++seq;
  stopSpeech();
  document.body.classList.remove("menu-open");
  document.querySelector("#menu")?.setAttribute("aria-expanded", "false");

  const hash = location.hash.slice(1) || (state.user ? (state.user.role === "doctor" ? "doctor/dashboard" : "patient/dashboard") : "auth");
  const parts = hash.split("/");
  const [section, sub, third] = parts;

  const crumb = document.querySelector("#crumb");
  if (crumb) crumb.textContent = hash;
  document.querySelectorAll("[data-nav]").forEach(a => {
    const on = hash.startsWith(a.dataset.nav);
    a.classList.toggle("active", on);
    if (on) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });

  const main = getMain();
  window.scrollTo(0, 0);
  main.innerHTML = renderSkeletonPage();

  try {
    if (section === "about") {
      renderAbout();
      return;
    }
    if (section === "support") {
      renderSupport();
      return;
    }
    if (section === "library") {
      const lib = await api("/api/library");
      if (seqNow !== seq) return;
      renderLibrary(lib);
      return;
    }

    if (!state.user) {
      const docRes = await api("/api/doctors");
      if (seqNow !== seq) return;
      if (docRes.categories) setSpecializationCategories(docRes.categories);
      renderAuth(docRes.doctors || [], sub === "register" ? "register" : "login", third === "doctor" ? "doctor" : "patient");
      return;
    }

    if (section === "settings") {
      renderSettings();
      return;
    }

    if (section === "notifications") {
      const res = await api("/api/notifications");
      if (seqNow !== seq) return;
      renderNotificationsPage(res.notifications || []);
      return;
    }

    if (section === "auth") {
      location.hash = state.user.role === "doctor" ? "doctor/dashboard" : "patient/dashboard";
      return;
    }

    if (section === "case") {
      const [record, docRes] = await Promise.all([
        api("/api/cases/" + encodeURIComponent(sub || "")),
        api("/api/doctors")
      ]);
      if (seqNow !== seq) return;
      if (docRes.categories) setSpecializationCategories(docRes.categories);
      renderCaseDetail(record, docRes.doctors || []);
      return;
    }

    if (section === "patient") {
      if (state.user.role !== "patient") {
        location.hash = "doctor/dashboard";
        return;
      }
      if (sub === "profile") {
        renderProfilePage();
        return;
      }
      if (sub === "new") {
        const [lib, docRes] = await Promise.all([api("/api/library"), api("/api/doctors")]);
        if (seqNow !== seq) return;
        if (docRes.categories) setSpecializationCategories(docRes.categories);
        workspace(main, third || "text", lib, api, { user: state.user, doctors: docRes.doctors || [], lang: state.lang });
        return;
      }
      if (sub === "history" || sub === "followups" || sub === "feedback") {
        const [cases, samples, draftsRes] = await Promise.all([api("/api/cases"), api("/api/samples"), api("/api/drafts")]);
        if (seqNow !== seq) return;
        renderPatientHistory(cases, samples, draftsRes.drafts || [], sub === "history" ? "all" : sub);
        return;
      }
      const dash = await api("/api/patient/dashboard");
      if (seqNow !== seq) return;
      renderPatientDashboard(dash);
      return;
    }

    if (section === "doctor") {
      if (state.user.role !== "doctor") {
        location.hash = "patient/dashboard";
        return;
      }
      if (sub === "profile") {
        renderProfilePage();
        return;
      }
      if (sub === "patients") {
        const pData = await api("/api/doctor/patients");
        if (seqNow !== seq) return;
        renderDoctorPatients(pData);
        return;
      }
      const dash = await api("/api/doctor/dashboard");
      if (seqNow !== seq) return;
      if (dash.specializationCategories) setSpecializationCategories(dash.specializationCategories);
      if (sub === "submissions") {
        renderDoctorFilteredCases(dash.newSubmissions, dash.availableCaseSpecs, t("newSubmissions", state.lang), state.lang);
        return;
      }
      if (sub === "reviewed") {
        renderDoctorFilteredCases(dash.reviewedCases, dash.availableCaseSpecs, t("reviewedCases", state.lang), state.lang);
        return;
      }
      renderDoctorDashboard(dash);
      return;
    }

    main.innerHTML = heading("404", "");
  } catch (e) {
    if (e.status === 401) {
      state.user = null;
      state.token = "";
      localStorage.removeItem("medrag_token");
      renderShell();
      location.hash = "auth";
      return;
    }
    if (seqNow === seq) {
      main.innerHTML = heading("Error", e.message, `<button id="retry" class="quiet" type="button">Retry</button>`);
      main.querySelector("#retry")?.addEventListener("click", route);
    }
  }
}

async function init() {
  const savedLocal = localStorage.getItem("medrag_lang");
  await loadLanguagePack(savedLocal || state.lang);
  try {
    const me = await api("/api/auth/me");
    state.user = me.user;
    if (me.user?.input_language && !localStorage.getItem("medrag_input_lang")) {
      state.inputLang = me.user.input_language;
    }
    if (!savedLocal && me.user?.preferred_language) {
      await applyLanguage(me.user.preferred_language, { persistUser: false });
    }
  } catch {
    state.user = null;
  }
  renderShell();
  window.addEventListener("hashchange", route);
  window.addEventListener("click", e => {
    if (!e.target.closest(".popover-anchor")) closeTopPopovers();
  });
  window.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      closeTopPopovers();
      if (document.body.classList.contains("menu-open")) {
        document.body.classList.remove("menu-open");
        document.querySelector("#menu")?.setAttribute("aria-expanded", "false");
      }
    }
  });
  route();
}

init();
