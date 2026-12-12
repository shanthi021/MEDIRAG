import { esc, icon } from "./components.js";

/**
 * Derive a deterministic clinical workflow priority indicator from real case metadata.
 * Never fabricates urgency; strictly uses observed case status and feature count/flags.
 */
export function getCasePriorityBadge(c) {
  if (c.sample) return `<span class="badge badge-neutral">Sample</span>`;
  if (c.status === "reviewed") return `<span class="badge badge-success">Completed</span>`;
  if (c.status === "follow_up_needed" || (c.pendingQuestions > 0 && c.status !== "reviewed")) {
    return `<span class="badge badge-amber">Action Needed</span>`;
  }
  if (c.status === "in_review") return `<span class="badge badge-purple">In Review</span>`;
  if ((c.features || 0) >= 4) return `<span class="badge badge-high">High Detail</span>`;
  return `<span class="badge badge-purple">New Review</span>`;
}

export function renderStatCard({ label, value, iconName = "activity", tone = "navy", hint = "" }) {
  return `<article class="stat-card tone-${esc(tone)}">
    <div class="stat-top">
      <span class="stat-label">${esc(label)}</span>
      <span class="stat-ico">${icon(iconName, 18)}</span>
    </div>
    <div class="stat-val">${esc(value)}</div>
    ${hint ? `<div class="stat-hint">${esc(hint)}</div>` : ""}
  </article>`;
}

export function renderEmptyState({ iconName = "info", title = "", message = "", actionHtml = "" }) {
  return `<div class="empty-card">
    <div class="empty-ico">${icon(iconName, 24)}</div>
    ${title ? `<h3>${esc(title)}</h3>` : ""}
    <p>${esc(message)}</p>
    ${actionHtml ? `<div style="margin-top:12px">${actionHtml}</div>` : ""}
  </div>`;
}

export function renderSkeletonPage() {
  return `<div class="skeleton-wrap" aria-busy="true" aria-label="Loading">
    <div class="skel skel-head"></div>
    <div class="grid4">
      <div class="skel skel-card"></div>
      <div class="skel skel-card"></div>
      <div class="skel skel-card"></div>
      <div class="skel skel-card"></div>
    </div>
    <div class="skel skel-panel" style="margin-top:18px"></div>
    <div class="skel skel-panel" style="margin-top:14px"></div>
  </div>`;
}

export function renderDataTable({ columns = [], rows = [], emptyStateHtml = "" }) {
  if (!rows.length) {
    return emptyStateHtml || renderEmptyState({ message: "No records found." });
  }
  return `<div class="table-card">
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            ${columns.map(col => `<th class="${esc(col.cls || "")}">${esc(col.label)}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${rows
            .map(
              r => `<tr class="${r.rowHref ? "row-clickable" : ""}" ${r.rowHref ? `data-href="${esc(r.rowHref)}"` : ""}>
                ${columns.map(col => `<td class="${esc(col.cls || "")}">${col.render(r)}</td>`).join("")}
              </tr>`
            )
            .join("")}
        </tbody>
      </table>
    </div>
  </div>`;
}

export function bindTableRowLinks(root) {
  if (!root) return;
  root.querySelectorAll("tr[data-href]").forEach(tr => {
    tr.addEventListener("click", e => {
      if (e.target.closest("a,button,select,input")) return;
      location.hash = tr.dataset.href;
    });
  });
}

let toastContainer = null;
export function showToast(message, type = "success", duration = 3600) {
  if (!toastContainer || !toastContainer.isConnected) {
    toastContainer = document.createElement("div");
    toastContainer.className = "toast-stack";
    toastContainer.setAttribute("aria-live", "polite");
    document.body.appendChild(toastContainer);
  }
  const el = document.createElement("div");
  el.className = `toast toast-${type}`;
  const ico = type === "error" ? "alert" : type === "info" ? "info" : "check";
  el.innerHTML = `<span class="toast-ico">${icon(ico, 16)}</span><span class="toast-msg">${esc(message)}</span>`;
  toastContainer.appendChild(el);
  requestAnimationFrame(() => el.classList.add("show"));
  setTimeout(() => {
    el.classList.remove("show");
    setTimeout(() => el.remove(), 220);
  }, duration);
}

export function confirmModal({ title = "Confirm action", message = "", confirmLabel = "Confirm", cancelLabel = "Cancel", tone = "navy" }) {
  return new Promise(resolve => {
    const backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop";
    backdrop.innerHTML = `
      <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
        <div class="modal-head">
          <h3 id="modalTitle">${esc(title)}</h3>
          <button type="button" class="iconbtn" data-modal-close aria-label="Close">${icon("x", 18)}</button>
        </div>
        <p class="modal-body">${esc(message)}</p>
        <div class="modal-foot">
          <button type="button" class="quiet" data-modal-cancel>${esc(cancelLabel)}</button>
          <button type="button" class="btn ${tone === "teal" ? "btn-teal" : ""}" data-modal-confirm>${esc(confirmLabel)}</button>
        </div>
      </div>
    `;
    const finish = ok => {
      document.removeEventListener("keydown", onKey);
      backdrop.remove();
      resolve(ok);
    };
    const onKey = e => {
      if (e.key === "Escape") finish(false);
    };
    document.addEventListener("keydown", onKey);
    backdrop.querySelector("[data-modal-close]").onclick = () => finish(false);
    backdrop.querySelector("[data-modal-cancel]").onclick = () => finish(false);
    backdrop.querySelector("[data-modal-confirm]").onclick = () => finish(true);
    backdrop.addEventListener("click", e => {
      if (e.target === backdrop) finish(false);
    });
    document.body.appendChild(backdrop);
    backdrop.querySelector("[data-modal-confirm]").focus();
  });
}

export function renderCrudActions({
  allowEdit = true,
  allowDelete = true,
  editAttr = "",
  deleteAttr = "",
  editLabel = "Edit",
  deleteLabel = "Delete"
}) {
  return `<div class="crud-actions">
    ${allowEdit ? `<button type="button" class="quiet smallbtn" ${editAttr}>${icon("edit", 14)}<span>${esc(editLabel)}</span></button>` : ""}
    ${allowDelete ? `<button type="button" class="btn-danger-ghost smallbtn" ${deleteAttr}>${icon("trash", 14)}<span>${esc(deleteLabel)}</span></button>` : ""}
  </div>`;
}

export function renderPagination({ page = 1, pageSize = 8, totalItems = 0, attrName = "data-page" }) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems <= pageSize) return "";
  const safePage = Math.min(totalPages, Math.max(1, page));
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);
  return `<div class="pagination-bar" role="navigation" aria-label="Pagination">
    <span>Showing ${start}–${end} of ${totalItems}</span>
    <div class="crud-actions">
      <button type="button" class="quiet smallbtn" ${attrName}="${safePage - 1}" ${safePage <= 1 ? "disabled" : ""}>${icon("chevronLeft", 14)}<span>Prev</span></button>
      <span class="badge badge-neutral">Page ${safePage} / ${totalPages}</span>
      <button type="button" class="quiet smallbtn" ${attrName}="${safePage + 1}" ${safePage >= totalPages ? "disabled" : ""}><span>Next</span>${icon("chevronRight", 14)}</button>
    </div>
  </div>`;
}

export function paginateList(items = [], page = 1, pageSize = 8) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(totalPages, Math.max(1, page));
  const offset = (safePage - 1) * pageSize;
  return {
    items: items.slice(offset, offset + pageSize),
    page: safePage,
    totalPages,
    totalItems: items.length
  };
}

