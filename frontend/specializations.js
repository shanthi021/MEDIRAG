import { esc } from "./components.js";
import { t } from "./i18n.js";

export const SPECIALIZATION_CATEGORIES = [
  {
    id: "primary_care",
    label: "PRIMARY CARE",
    items: [
      "General Physician",
      "Family Medicine Specialist",
      "Internal Medicine Specialist",
      "Preventive Medicine Specialist",
      "Geriatrician"
    ]
  },
  {
    id: "medical",
    label: "MEDICAL SPECIALTIES",
    items: [
      "Cardiologist",
      "Neurologist",
      "Pulmonologist",
      "Gastroenterologist",
      "Nephrologist",
      "Endocrinologist",
      "Rheumatologist",
      "Hematologist",
      "Oncologist",
      "Infectious Disease Specialist",
      "Dermatologist",
      "Allergist / Immunologist"
    ]
  },
  {
    id: "surgical",
    label: "SURGICAL SPECIALTIES",
    items: [
      "General Surgeon",
      "Cardiothoracic Surgeon",
      "Neurosurgeon",
      "Orthopedic Surgeon",
      "Plastic Surgeon",
      "Vascular Surgeon",
      "Urologist",
      "ENT Surgeon",
      "Surgical Oncologist"
    ]
  },
  {
    id: "other",
    label: "OTHER SPECIALTIES",
    items: [
      "Pediatrician",
      "Neonatologist",
      "Gynecologist",
      "Obstetrician",
      "Psychiatrist",
      "Psychologist",
      "Ophthalmologist",
      "ENT Specialist",
      "Dentist",
      "Anesthesiologist",
      "Radiologist",
      "Pathologist",
      "Emergency Medicine Specialist",
      "Critical Care / Intensivist",
      "Pain Management Specialist",
      "Physical Medicine and Rehabilitation Specialist",
      "Sports Medicine Specialist",
      "Palliative Care Specialist",
      "Sleep Medicine Specialist"
    ]
  }
];

let activeCategories = SPECIALIZATION_CATEGORIES;

export function setSpecializationCategories(cats) {
  if (Array.isArray(cats) && cats.length) {
    activeCategories = cats;
  }
}

export function getSpecializationCategories() {
  return activeCategories;
}

export function renderCategorizedSpecialtyOptions(
  selected = "",
  { includeAll = false, allLabel = "All specializations", query = "" } = {}
) {
  const q = String(query || "").trim().toLowerCase();
  const groups = activeCategories
    .map(cat => {
      const matches = cat.items.filter(
        name => !q || name.toLowerCase().includes(q) || cat.label.toLowerCase().includes(q)
      );
      if (!matches.length) return "";
      const opts = matches
        .map(name => `<option value="${esc(name)}" ${selected === name ? "selected" : ""}>${esc(name)}</option>`)
        .join("");
      return `<optgroup label="${esc(cat.label)}">${opts}</optgroup>`;
    })
    .filter(Boolean)
    .join("");

  return `
    ${includeAll ? `<option value="" ${!selected ? "selected" : ""}>${esc(allLabel)}</option>` : ""}
    ${groups || `<option value="" disabled>No matching specializations</option>`}
  `;
}

export function mountSpecializationPicker(
  container,
  { selectedPrimary = "", selectedAdditional = [], allowAdditional = true, required = true, lang = "en", onChange = null } = {}
) {
  if (!container) return { getSelection: () => ({ primarySpecialization: "", additionalSpecializations: [] }) };

  let primary = selectedPrimary || "";
  const additional = new Set(Array.isArray(selectedAdditional) ? selectedAdditional.filter(s => s && s !== primary) : []);
  let searchQ = "";
  let showAddPanel = false;

  const notify = () => {
    if (typeof onChange === "function") {
      onChange({ primarySpecialization: primary, additionalSpecializations: [...additional] });
    }
  };

  const renderPrimaryOptions = () => {
    const q = searchQ.trim().toLowerCase();
    const optHtml = renderCategorizedSpecialtyOptions(primary, { includeAll: false, query: searchQ });
    const placeholderOpt = `<option value="" ${!primary ? "selected" : ""}>-- ${esc(t("primarySpecialization", lang))} --</option>`;
    return (q ? "" : placeholderOpt) + optHtml;
  };

  const renderAdditionalChecklist = () => {
    const q = searchQ.trim().toLowerCase();
    return activeCategories
      .map(cat => {
        const items = cat.items.filter(
          name => name !== primary && (!q || name.toLowerCase().includes(q) || cat.label.toLowerCase().includes(q))
        );
        if (!items.length) return "";
        return `<div class="spec-cat-block">
          <div class="spec-cat-title">${esc(cat.label)}</div>
          <div class="spec-check-grid">
            ${items
              .map(
                name => `<label class="spec-check-item">
                  <input type="checkbox" value="${esc(name)}" ${additional.has(name) ? "checked" : ""}>
                  <span>${esc(name)}</span>
                </label>`
              )
              .join("")}
          </div>
        </div>`;
      })
      .filter(Boolean)
      .join("");
  };

  container.innerHTML = `
    <div class="spec-picker">
      <label class="label" for="specSearchInput">${esc(t("primarySpecialization", lang))} ${required ? "*" : ""}</label>
      <input id="specSearchInput" type="search" placeholder="${esc(t("searchSpecializations", lang))}" autocomplete="off" style="margin-bottom:8px">
      <select id="docPrimarySpec" ${required ? "required" : ""}>
        ${renderPrimaryOptions()}
      </select>
      ${
        allowAdditional
          ? `<div style="margin-top:8px">
               <div class="sectionhead" style="margin-bottom:4px">
                 <span class="label" style="margin:0">${esc(t("additionalSpecializations", lang))}</span>
                 <button type="button" id="toggleAddSpecBtn" class="textlink small-toggle" style="background:none;border:0">
                   ${additional.size ? `Edit (${additional.size})` : "+ Add"}
                 </button>
               </div>
               <div id="addSpecChips" class="tags"></div>
               <div id="addSpecPanel" class="spec-panel" hidden></div>
             </div>`
          : ""
      }
    </div>
  `;

  const searchEl = container.querySelector("#specSearchInput");
  const selectEl = container.querySelector("#docPrimarySpec");
  const chipsEl = container.querySelector("#addSpecChips");
  const panelEl = container.querySelector("#addSpecPanel");
  const toggleBtn = container.querySelector("#toggleAddSpecBtn");

  const syncAdditionalUi = () => {
    if (!allowAdditional) return;
    chipsEl.innerHTML = [...additional]
      .map(
        name => `<span class="pill info spec-chip">${esc(name)} <button type="button" class="chip-x" data-rm="${esc(name)}" aria-label="Remove">&times;</button></span>`
      )
      .join("");
    chipsEl.querySelectorAll("[data-rm]").forEach(btn => {
      btn.onclick = () => {
        additional.delete(btn.dataset.rm);
        syncAdditionalUi();
        notify();
      };
    });
    if (showAddPanel) {
      panelEl.innerHTML = renderAdditionalChecklist() || `<p class="hint">No matching specializations.</p>`;
      panelEl.querySelectorAll("input[type=checkbox]").forEach(cb => {
        cb.onchange = () => {
          if (cb.checked) additional.add(cb.value);
          else additional.delete(cb.value);
          syncAdditionalUi();
          notify();
        };
      });
    }
    if (toggleBtn) {
      toggleBtn.textContent = showAddPanel ? "Done" : additional.size ? `Edit (${additional.size})` : "+ Add";
    }
  };

  searchEl.oninput = e => {
    searchQ = e.target.value;
    selectEl.innerHTML = renderPrimaryOptions();
    if (searchQ.trim() && selectEl.options.length > 0 && (!primary || !Array.from(selectEl.options).some(o => o.value === primary))) {
      const firstVal = Array.from(selectEl.options).find(o => o.value)?.value;
      if (firstVal) {
        selectEl.value = firstVal;
        primary = firstVal;
        additional.delete(primary);
        notify();
      }
    }
    syncAdditionalUi();
  };

  selectEl.onchange = e => {
    primary = e.target.value;
    if (primary) additional.delete(primary);
    syncAdditionalUi();
    notify();
  };

  if (toggleBtn) {
    toggleBtn.onclick = () => {
      showAddPanel = !showAddPanel;
      panelEl.hidden = !showAddPanel;
      syncAdditionalUi();
    };
  }

  syncAdditionalUi();

  return {
    getSelection: () => ({
      primarySpecialization: selectEl.value || primary,
      additionalSpecializations: [...additional]
    })
  };
}

export function renderDoctorCardHtml(d, { assignedDoctorId = "", suggestedSpecialty = "", lang = "en", actionLabel = "" } = {}) {
  const prim = d.primarySpecialization || d.specialty || "General Physician";
  const extras = Array.isArray(d.additionalSpecializations) ? d.additionalSpecializations : [];
  const isAssigned = assignedDoctorId === d.id;
  const isSuggested =
    suggestedSpecialty &&
    [prim, ...extras].some(s => s.toLowerCase() === suggestedSpecialty.toLowerCase());
  const btnText = actionLabel || (isAssigned ? t("assignedDoctor", lang) : t("requestDoctorAssignment", lang));

  return `<article class="doc-card ${isAssigned ? "doc-card-active" : ""}">
    <div class="tags" style="justify-content:space-between;align-items:flex-start">
      <div>
        <strong class="doc-name">${esc(d.full_name)}</strong>
        ${d.qualification ? `<div class="hint" style="margin:2px 0 0">${esc(d.qualification)}</div>` : ""}
      </div>
      <div class="tags">
        ${isSuggested ? `<span class="pill ok">${esc(suggestedSpecialty)}</span>` : ""}
        <span class="pill ${d.available ? "info" : "warn"}">${d.available ? "Available" : "Busy"}</span>
      </div>
    </div>
    <div class="tags" style="margin-top:8px">
      <span class="pill positive">${esc(prim)}</span>
      ${extras.map(ex => `<span class="pill">${esc(ex)}</span>`).join("")}
    </div>
    <div class="doc-meta-grid">
      ${d.yearsExperience ? `<span><strong>Exp:</strong> ${esc(d.yearsExperience)} ${esc(t("experienceYearsUnit", lang))}</span>` : ""}
      ${d.hospital ? `<span><strong>Clinic:</strong> ${esc(d.hospital)}</span>` : ""}
      ${d.consultationAvailability ? `<span><strong>Hours:</strong> ${esc(d.consultationAvailability)}</span>` : ""}
      ${d.registrationNumber ? `<span><strong>Reg:</strong> ${esc(d.registrationNumber)}</span>` : ""}
    </div>
    <div style="margin-top:10px">
      <button type="button" class="${isAssigned ? "quiet" : "btn"} smallbtn" data-assign-doc="${esc(d.id)}" ${isAssigned ? "disabled" : ""}>
        ${esc(btnText)}
      </button>
    </div>
  </article>`;
}

export function mountDoctorDirectory(
  container,
  doctors = [],
  { selectedDoctorId = "", initialSpecialty = "", suggestedSpecialty = "", lang = "en", actionLabel = "", onAssign } = {}
) {
  if (!container) return;
  let searchQ = "";
  let specFilter = initialSpecialty || "";

  container.innerHTML = `
    <div class="doc-directory">
      <div class="fieldrow" style="margin:8px 0">
        <input id="docDirSearch" type="search" placeholder="${esc(t("searchDoctorsPlaceholder", lang))}">
        <select id="docDirSpec" aria-label="${esc(t("filterBySpecialization", lang))}">
          ${renderCategorizedSpecialtyOptions(specFilter, {
            includeAll: true,
            allLabel: t("allSpecializations", lang)
          })}
        </select>
      </div>
      <div id="docDirList" class="doc-grid"></div>
      <div id="docDirStatus" class="statusline" role="status"></div>
    </div>
  `;

  const searchEl = container.querySelector("#docDirSearch");
  const specEl = container.querySelector("#docDirSpec");
  const listEl = container.querySelector("#docDirList");
  const statusEl = container.querySelector("#docDirStatus");

  const paint = () => {
    const q = searchQ.trim().toLowerCase();
    const specNeedle = specFilter.trim().toLowerCase();
    const filtered = (doctors || []).filter(d => {
      const specs = [d.primarySpecialization || d.specialty || "", ...(d.additionalSpecializations || [])];
      if (specNeedle && !specs.some(s => s.toLowerCase() === specNeedle || s.toLowerCase().includes(specNeedle))) {
        return false;
      }
      if (!q) return true;
      return [d.full_name, ...specs, d.qualification || "", d.hospital || "", d.consultationAvailability || ""]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });

    listEl.innerHTML = filtered.length
      ? filtered
          .map(d =>
            renderDoctorCardHtml(d, {
              assignedDoctorId: selectedDoctorId,
              suggestedSpecialty,
              lang,
              actionLabel
            })
          )
          .join("")
      : `<p class="empty">${esc(t("noMatchingDoctors", lang))}</p>`;

    listEl.querySelectorAll("[data-assign-doc]").forEach(btn => {
      btn.onclick = async () => {
        if (typeof onAssign === "function") {
          await onAssign(btn.dataset.assignDoc, statusEl, btn);
        }
      };
    });
  };

  searchEl.oninput = e => {
    searchQ = e.target.value;
    paint();
  };
  specEl.onchange = e => {
    specFilter = e.target.value;
    paint();
  };
  paint();
}
