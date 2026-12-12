import { esc, icon, heading, getModes } from "./components.js";
import { getLanguageMeta, renderLanguageOptions, t } from "./i18n.js";
import { renderCategorizedSpecialtyOptions } from "./specializations.js";
import { showToast } from "./ui.js";

let draft;
export function resetDraft() {
  draft = {
    draftId: "",
    title: "",
    Text: "",
    Speech: "",
    Image: "",
    extractionMethod: "",
    inputLang: localStorage.getItem("medrag_input_lang") || "auto",
    doctorId: "",
    docSpecFilter: "",
    preview: "",
    file: "",
    reportFindings: null
  };
}
export function loadSavedDraft(saved) {
  resetDraft();
  if (!saved) return;
  draft.draftId = saved.id || "";
  draft.title = saved.title || "";
  draft.doctorId = saved.doctor_id || "";
  draft.inputLang = saved.input_language || draft.inputLang;
  for (const s of saved.sources || []) {
    if (["Text", "Speech", "Image"].includes(s.kind)) {
      draft[s.kind] = s.text || "";
      if (s.kind === "Image" && s.extractionMethod) draft.extractionMethod = s.extractionMethod;
    }
  }
}
resetDraft();

let recognition;
export function stopSpeech() {
  if (recognition) {
    recognition.onend = null;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.abort();
    recognition = null;
  }
}

export function workspace(main, requested, lib, api, { user, doctors = [], lang = "en" } = {}) {
  const activeModes = getModes(lang);
  const mode = activeModes.some(([id]) => id === requested) ? requested : "text";
  const key = { text: "Text", speech: "Speech", image: "Image" }[mode];
  const textId = "observation";

  if (!draft.doctorId && user?.assignedDoctor?.doctor_id) {
    draft.doctorId = user.assignedDoctor.doctor_id;
  }
  if (!draft.inputLang && user?.input_language) {
    draft.inputLang = user.input_language;
  }

  const effectiveSpeechCode = () => {
    const code = draft.inputLang === "auto" ? lang : draft.inputLang;
    return getLanguageMeta(code).speechCode || "en-US";
  };

  const speechControls =
    mode === "speech"
      ? `<div class="mic-panel">
          <div style="flex:1;min-width:200px">
            <div class="mic-status">
              <span class="mic-dot" id="micPulseDot"></span>
              <span id="micStatusLabel">Ready · ${esc(effectiveSpeechCode())}</span>
            </div>
            <p class="hint" style="margin:4px 0 0">${esc(t("speechDesc", lang))}</p>
          </div>
          <div class="row">
            <button id="dictate" type="button" class="btn smallbtn">${icon("speech", 15)}<span>${esc(t("startDictation", lang))}</span></button>
            <button id="retrySpeech" type="button" class="quiet smallbtn">${icon("rotateCcw", 14)}<span>Clear &amp; retry</span></button>
          </div>
        </div>`
      : "";

  const imageControls =
    mode === "image"
      ? `<label class="label" for="upload">${esc(t("imageInput", lang))}</label>
         <div class="dropzone" id="reportDropzone">
           <div class="dropzone-ico">${icon("upload", 20)}</div>
           <div><strong>Drag &amp; drop medical report or click to browse</strong></div>
           <p class="hint" style="margin:4px 0 8px">${esc(t("imageDesc", lang))} (PNG, JPEG, WebP &lt; 5 MB)</p>
           <input type="file" id="upload" accept="image/png,image/jpeg,image/webp">
         </div>
         <div id="ocrProgressBox" class="progress-card" hidden>
           <span class="spinner" aria-hidden="true"></span>
           <span>Extracting text from medical image…</span>
         </div>
         <img class="preview" id="preview" alt="Medical report preview" ${draft.preview ? `src="${esc(draft.preview)}"` : "hidden"}>
         <div class="row" style="margin-top:10px">
           <button type="button" class="btn smallbtn" id="readimage">${icon("text", 15)}<span>${esc(t("extractOcr", lang))}</span></button>
           ${
             lib.vision
               ? `<button type="button" class="quiet smallbtn" id="vision">${icon("sparkles", 15)}<span>AI Vision (${esc(lib.aiStatus?.visionModelName || "Vision")})</span></button>`
               : ""
           }
         </div>
         <div id="liveReportPreview"></div>`
      : "";

  const renderDocOpts = (specFilter = "") => {
    const needle = specFilter.trim().toLowerCase();
    const list = doctors.filter(d => {
      if (!needle) return true;
      const specs = [d.primarySpecialization || d.specialty || "", ...(d.additionalSpecializations || [])];
      return specs.some(s => s.toLowerCase() === needle || s.toLowerCase().includes(needle));
    });
    return list
      .map(d => {
        const prim = d.primarySpecialization || d.specialty || "General Physician";
        const exp = d.yearsExperience ? ` · ${d.yearsExperience}y` : "";
        return `<option value="${esc(d.id)}" ${draft.doctorId === d.id ? "selected" : ""}>${esc(d.full_name)} · ${esc(prim)}${esc(exp)}${
          d.hospital ? ` (${esc(d.hospital)})` : ""
        }</option>`;
      })
      .join("");
  };

  const sampleButtons = (lib.samples || [])
    .map((s, i) => `<button type="button" class="samplebtn" data-sample="${i}">${esc(s.title)}</button>`)
    .join("");

  const readyModalities = ["Text", "Speech", "Image"].filter(k => draft[k].trim());
  const step1Done = Boolean(draft.title.trim());
  const step2Done = readyModalities.length > 0;

  main.innerHTML =
    heading(t("newAssessment", lang), t("tagline", lang)) +
    `<div class="step-bar" aria-label="Assessment progress">
      <div class="step-item ${step1Done ? "done" : "active"}">
        <span class="step-num">${step1Done ? "✓" : "1"}</span>
        <span>${esc(t("caseTitleLabel", lang))} &amp; ${esc(t("selectDoctor", lang))}</span>
      </div>
      <div class="step-item ${step2Done ? "done" : step1Done ? "active" : ""}">
        <span class="step-num">${step2Done ? "✓" : "2"}</span>
        <span>${esc(t("textInput", lang))} · ${esc(t("speechInput", lang))} · ${esc(t("imageInput", lang))}</span>
      </div>
      <div class="step-item ${step1Done && step2Done ? "active" : ""}">
        <span class="step-num">3</span>
        <span>${esc(t("submitAnalysis", lang))}</span>
      </div>
    </div>
    <div class="twocol">
      <form class="panel" id="intake">
        <div class="sectionhead" style="margin-bottom:6px">
          <h2 style="margin:0">${esc(t("newAssessment", lang))}</h2>
          <div class="tags" id="modalityPills"></div>
        </div>

        <label class="label" for="title">${esc(t("caseTitleLabel", lang))} *</label>
        <input id="title" maxlength="120" required value="${esc(draft.title)}" placeholder="e.g., Persistent throbbing headache & fever">

        <div class="fieldrow" style="margin:0">
          <div>
            <label class="label" for="assignDocSpecFilter">${esc(t("filterBySpecialization", lang))}</label>
            <select id="assignDocSpecFilter">
              ${renderCategorizedSpecialtyOptions(draft.docSpecFilter || "", {
                includeAll: true,
                allLabel: t("allSpecializations", lang)
              })}
            </select>
          </div>
          <div>
            <label class="label" for="assignDoc">${esc(t("selectDoctor", lang))}</label>
            <select id="assignDoc">
              <option value="">--</option>
              ${renderDocOpts(draft.docSpecFilter || "")}
            </select>
          </div>
        </div>
        <div id="assignDocDetails" class="hint" style="margin:-4px 0 8px"></div>

        <label class="label" for="inputLangSelect">${esc(t("inputLanguage", lang))}</label>
        <select id="inputLangSelect">
          ${renderLanguageOptions(draft.inputLang || "auto", {
            includeAuto: true,
            autoLabel: t("autoDetect", lang),
            indianLabel: t("indianLanguages", lang),
            internationalLabel: t("internationalLanguages", lang)
          })}
        </select>

        <div class="modes">
          ${activeModes
            .map(
              ([id, title]) =>
                `<button type="button" data-mode="${id}" aria-pressed="${id === mode}" class="${id === mode ? "selected" : ""}">${icon(id, 16)}${esc(title)}</button>`
            )
            .join("")}
        </div>

        ${speechControls}
        ${imageControls}

        <label class="label" for="${textId}">${esc(
          mode === "text" ? t("textInput", lang) : mode === "speech" ? t("speechInput", lang) : t("imageInput", lang)
        )}</label>
        <textarea id="${textId}" maxlength="5000" placeholder="${esc(t("textDesc", lang))}"></textarea>

        <div class="hint" id="attached"></div>
        <div id="aiProgressBox" class="progress-card" hidden>
          <span class="spinner" aria-hidden="true"></span>
          <span id="aiProgressText">Running 4-level Knowledge Graph &amp; RAG clinical analysis…</span>
        </div>
        <div id="workstatus" class="statusline" role="status"></div>
        <div class="row" style="margin-top:6px">
          <button id="saveDraftBtn" class="quiet" type="button">${icon("work", 16)}<span>${esc(t("saveDraftBtn", lang))}</span></button>
          <button id="run" class="btn btn-teal" type="submit">${icon("sparkles", 17)}${esc(t("submitAnalysis", lang))}</button>
        </div>
      </form>

      <aside>
        <div class="panel">
          <h3>${esc(t("teachingSamples", lang))}</h3>
          <p class="hint" style="margin-top:0">Click a synthetic clinical vignette to populate Step 1 &amp; Step 2:</p>
          ${sampleButtons}
        </div>
        <div class="panel">
          <h3>${esc(t("originalInputs", lang))}</h3>
          <p class="hint">${esc(t("originalInputsHint", lang))}</p>
          <div class="tags" style="margin-top:8px">
            <span class="badge ${lib.textModel ? "badge-teal" : "badge-navy"}">${
              lib.textModel
                ? `${esc(t("engineLlm", lang))} (${esc(lib.aiStatus?.textModelName)})`
                : esc(t("engineFallback", lang))
            }</span>
          </div>
        </div>
      </aside>
    </div>`;

  const el = id => main.querySelector("#" + id);
  el(textId).value = draft[key];
  const status = (msg, err = false) => {
    el("workstatus").textContent = msg;
    el("workstatus").classList.toggle("error", err);
  };
  const attached = () => {
    const ready = ["Text", "Speech", "Image"].filter(k => draft[k].trim());
    el("attached").textContent = ready.length ? `Attached inputs: ${ready.join(" + ")}` : t("textDesc", lang);
    const pillBox = el("modalityPills");
    if (pillBox) {
      pillBox.innerHTML = ["Text", "Speech", "Image"]
        .map(k => `<span class="badge ${draft[k].trim() ? "badge-teal" : "badge-neutral"}">${esc(k)}${draft[k].trim() ? " ✓" : ""}</span>`)
        .join("");
    }
  };
  attached();

  const updateDocDetails = () => {
    const doc = doctors.find(d => d.id === el("assignDoc").value);
    const box = el("assignDocDetails");
    if (!box) return;
    if (!doc) {
      box.textContent = "";
      return;
    }
    const parts = [doc.primarySpecialization || doc.specialty];
    if (doc.qualification) parts.push(doc.qualification);
    if (doc.yearsExperience) parts.push(`${doc.yearsExperience} ${t("experienceYearsUnit", lang)}`);
    if (doc.consultationAvailability) parts.push(doc.consultationAvailability);
    box.textContent = parts.filter(Boolean).join(" · ");
  };
  updateDocDetails();

  el("title").oninput = e => (draft.title = e.target.value);
  el("assignDocSpecFilter").onchange = e => {
    draft.docSpecFilter = e.target.value;
    el("assignDoc").innerHTML = `<option value="">--</option>${renderDocOpts(draft.docSpecFilter)}`;
    draft.doctorId = el("assignDoc").value;
    updateDocDetails();
  };
  el("assignDoc").onchange = e => {
    draft.doctorId = e.target.value;
    updateDocDetails();
  };
  el("inputLangSelect").onchange = e => {
    draft.inputLang = e.target.value;
    localStorage.setItem("medrag_input_lang", draft.inputLang);
    if (mode === "speech") workspace(main, "speech", lib, api, { user, doctors, lang });
  };
  el(textId).oninput = e => {
    draft[key] = e.target.value;
    attached();
  };

  main.querySelectorAll("[data-mode]").forEach(b => (b.onclick = () => (location.hash = "patient/new/" + b.dataset.mode)));

  main.querySelectorAll("[data-sample]").forEach(b => {
    b.onclick = () => {
      const s = lib.samples[Number(b.dataset.sample)];
      const keepDoc = draft.doctorId;
      const keepInLang = draft.inputLang;
      resetDraft();
      draft.doctorId = keepDoc;
      draft.inputLang = keepInLang;
      draft.title = s.title;
      draft.Text = s.note;
      if (mode === "text") workspace(main, "text", lib, api, { user, doctors, lang });
      else location.hash = "patient/new/text";
    };
  });

  if (mode === "speech") {
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    const setMicState = (live, text) => {
      el("micPulseDot")?.classList.toggle("live", live);
      if (el("micStatusLabel")) el("micStatusLabel").textContent = text;
    };
    el("retrySpeech")?.addEventListener("click", () => {
      stopSpeech();
      draft.Speech = "";
      el(textId).value = "";
      attached();
      setMicState(false, `Ready · ${effectiveSpeechCode()}`);
      if (el("dictate")) el("dictate").innerHTML = `${icon("speech", 15)}<span>${esc(t("startDictation", lang))}</span>`;
      status("");
    });

    if (!Speech) {
      el("dictate").disabled = true;
      setMicState(false, "Browser SpeechRecognition unavailable — type or paste transcript below");
      status(t("speechDesc", lang));
    } else {
      el("dictate").onclick = () => {
        if (recognition) {
          recognition.stop();
          return;
        }
        recognition = new Speech();
        recognition.lang = effectiveSpeechCode();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.onresult = e => {
          let finalAppend = "";
          for (let i = e.resultIndex; i < e.results.length; i++) {
            if (e.results[i].isFinal) {
              finalAppend += " " + e.results[i][0].transcript;
            }
          }
          if (finalAppend.trim()) {
            draft.Speech = (draft.Speech + " " + finalAppend).trim().slice(0, 5000);
            el(textId).value = draft.Speech;
            attached();
          }
        };
        recognition.onerror = e => {
          setMicState(false, `Error: ${e.error}`);
          status(`${e.error}`, true);
        };
        recognition.onend = () => {
          recognition = null;
          setMicState(false, `Paused · ${effectiveSpeechCode()}`);
          if (el("dictate")) el("dictate").innerHTML = `${icon("speech", 15)}<span>${esc(t("startDictation", lang))}</span>`;
        };
        try {
          recognition.start();
          setMicState(true, `Recording (${recognition.lang})…`);
          el("dictate").innerHTML = `${icon("speech", 15)}<span>${esc(t("stopDictation", lang))}</span>`;
          status(`${recognition.lang}…`);
        } catch {
          stopSpeech();
          setMicState(false, "Microphone unavailable");
          status("Microphone unavailable.", true);
        }
      };
    }
  }

  if (mode === "image") {
    const renderReportFindings = findings => {
      const box = el("liveReportPreview");
      if (!box) return;
      if (!findings?.values?.length) {
        box.innerHTML = "";
        return;
      }
      box.innerHTML = `<div class="subbox" style="margin-top:12px">
        <h3>${esc(t("reportExplanation", lang))}</h3>
        ${findings.values
          .map(
            v => `<div class="source">
              <div class="tags"><strong>${esc(v.term)}: ${esc(v.observed)}</strong><span class="pill ${v.needsReview ? "warn" : "ok"}">${esc(v.reviewNote)}</span></div>
              <p class="hint">${esc(v.plainExplanation)} (${esc(v.referenceRange)})</p>
            </div>`
          )
          .join("")}
      </div>`;
    };
    if (draft.reportFindings) renderReportFindings(draft.reportFindings);

    const handleSelectedFile = f => {
      if (!f) return;
      if (!["image/jpeg", "image/png", "image/webp"].includes(f.type) || f.size > 5 * 1024 * 1024) {
        status("PNG/JPEG/WebP < 5 MB", true);
        el("upload").value = "";
        return;
      }
      if (draft.preview) URL.revokeObjectURL(draft.preview);
      draft.file = f;
      draft.Image = "";
      draft.reportFindings = null;
      el(textId).value = "";
      renderReportFindings(null);
      draft.preview = URL.createObjectURL(f);
      el("preview").src = draft.preview;
      el("preview").hidden = false;
      attached();
      status(`Loaded: ${f.name || "report image"}`);
    };

    const dropzone = el("reportDropzone");
    if (dropzone) {
      dropzone.addEventListener("dragover", e => {
        e.preventDefault();
        dropzone.classList.add("drag-over");
      });
      dropzone.addEventListener("dragleave", () => dropzone.classList.remove("drag-over"));
      dropzone.addEventListener("drop", e => {
        e.preventDefault();
        dropzone.classList.remove("drag-over");
        const dropped = e.dataTransfer?.files?.[0];
        if (dropped) handleSelectedFile(dropped);
      });
    }

    const sampleReport = document.createElement("button");
    sampleReport.type = "button";
    sampleReport.className = "textlink samplelink";
    sampleReport.textContent = t("loadSampleReport", lang);
    dropzone.after(sampleReport);
    sampleReport.onclick = async () => {
      const form = el("intake");
      try {
        const response = await fetch("/assets/teaching-report.png");
        if (!response.ok) throw Error("Unavailable");
        const file = await response.blob();
        if (!form.isConnected) return;
        if (draft.preview) URL.revokeObjectURL(draft.preview);
        draft.file = file;
        draft.Image = "";
        draft.reportFindings = null;
        el(textId).value = "";
        renderReportFindings(null);
        draft.preview = URL.createObjectURL(file);
        el("preview").src = draft.preview;
        el("preview").hidden = false;
        el("upload").value = "";
        attached();
        status("OK");
      } catch (e) {
        if (form.isConnected) status(e.message, true);
      }
    };

    el("upload").onchange = () => handleSelectedFile(el("upload").files[0]);

    async function readImage(method) {
      if (!draft.file) {
        status("Select an image first.", true);
        return;
      }
      const form = el("intake");
      const target = draft;
      const controls = Array.from(form.querySelectorAll("input,button,textarea,select"));
      controls.forEach(b => (b.disabled = true));
      if (el("ocrProgressBox")) el("ocrProgressBox").hidden = false;
      status(t("loading", lang));
      try {
        const result = await api("/api/image?mode=" + method, { method: "POST", body: draft.file });
        if (!form.isConnected || target !== draft) return;
        draft.Image = result.text || "";
        draft.extractionMethod = result.method || "";
        draft.reportFindings = result.reportFindings || null;
        el(textId).value = draft.Image;
        renderReportFindings(draft.reportFindings);
        attached();
        status(result.disclaimer || result.method || "OK");
        showToast("Image text extracted for review.", "success");
      } catch (e) {
        if (form.isConnected) status(e.message, true);
      } finally {
        if (el("ocrProgressBox")) el("ocrProgressBox").hidden = true;
        controls.forEach(b => (b.disabled = false));
      }
    }

    el("readimage").onclick = () => readImage("ocr");
    if (el("vision")) el("vision").onclick = () => readImage("vision");
  }

  el("saveDraftBtn")?.addEventListener("click", async () => {
    const sources = ["Text", "Speech", "Image"]
      .filter(k => draft[k].trim())
      .map(kind => ({
        kind,
        text: draft[kind].trim(),
        extractionMethod: kind === "Image" && draft.extractionMethod ? draft.extractionMethod : undefined
      }));
    if (!draft.title.trim() && !sources.length) {
      status(t("textDesc", lang), true);
      return;
    }
    el("saveDraftBtn").disabled = true;
    try {
      const endpoint = draft.draftId ? `/api/drafts/${encodeURIComponent(draft.draftId)}` : "/api/drafts";
      const res = await api(endpoint, {
        method: draft.draftId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: draft.title.trim() || "Untitled draft",
          sources,
          doctorId: draft.doctorId || "",
          inputLanguage: draft.inputLang || "auto"
        })
      });
      draft.draftId = res.draft.id;
      status(`${t("saveDraftBtn", lang)} OK`);
      showToast("Draft assessment saved.", "success");
    } catch (err) {
      status(err.message, true);
      showToast(err.message, "error");
    } finally {
      el("saveDraftBtn").disabled = false;
    }
  });

  el("intake").onsubmit = async e => {
    e.preventDefault();
    stopSpeech();
    const sources = ["Text", "Speech", "Image"]
      .filter(k => draft[k].trim())
      .map(kind => ({
        kind,
        text: draft[kind].trim(),
        language: draft.inputLang || "auto",
        extractionMethod: kind === "Image" && draft.extractionMethod ? draft.extractionMethod : undefined
      }));
    if (!sources.length) {
      status(t("textDesc", lang), true);
      return;
    }
    const form = e.currentTarget;
    el("run").disabled = true;
    if (el("aiProgressBox")) el("aiProgressBox").hidden = false;
    status(t("loading", lang));
    try {
      const saved = await api("/api/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: draft.title,
          sources,
          doctorId: draft.doctorId || undefined,
          draftId: draft.draftId || undefined,
          inputLanguage: draft.inputLang || "auto",
          language: lang
        })
      });
      if (form.isConnected) {
        if (draft.preview) URL.revokeObjectURL(draft.preview);
        resetDraft();
        showToast("Assessment analyzed and saved.", "success");
        location.hash = "case/" + saved.id;
      }
    } catch (err) {
      if (form.isConnected) {
        if (el("aiProgressBox")) el("aiProgressBox").hidden = true;
        status(err.message, true);
        showToast(err.message, "error");
        el("run").disabled = false;
      }
    }
  };
}
