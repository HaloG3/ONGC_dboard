import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabase-config.js";

const REFRESH_INTERVAL_MS = 60 * 1000;
const PREVIEW_LIMIT = 6;
const RIG_NAMES = ["E-1400-17", "E-1400-7", "E-1400-5", "NG-1500-4", "NG-1500-8"];
const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const state = { records: [], loading: false, showAll: false };
const elements = {
  body: document.querySelector("#inventory-body"),
  search: document.querySelector("#search-input"),
  rig: document.querySelector("#rig-filter"),
  type: document.querySelector("#type-filter"),
  size: document.querySelector("#size-filter"),
  condition: document.querySelector("#condition-filter"),
  notice: document.querySelector("#data-notice"),
  updated: document.querySelector("#updated-at"),
  resultCount: document.querySelector("#result-count"),
  connection: document.querySelector("#connection-label"),
  connectionDot: document.querySelector("#connection-dot"),
  refresh: document.querySelector("#refresh-button"),
  showAll: document.querySelector("#show-all-button")
};

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function conditionMarkup(value) {
  const isOk = /^ok$/i.test(value.trim());
  return `<span class="condition-badge ${isOk ? "condition-ok" : "condition-alert"}">${escapeHtml(value || "Not recorded")}</span>`;
}

function setConnectionStatus(label, connected) {
  elements.connection.textContent = label;
  elements.connectionDot.classList.toggle("offline", !connected);
}

function showNotice(message) {
  elements.notice.textContent = message;
  elements.notice.hidden = false;
}

function updateSelect(select, values, label) {
  const selected = select.value;
  const options = [...new Set(values.filter(Boolean))]
    .sort((a, b) => a.localeCompare(b))
    .map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`)
    .join("");
  select.innerHTML = `<option value="">${label}</option>${options}`;
  select.disabled = values.length === 0;
  if ([...select.options].some((option) => option.value === selected)) select.value = selected;
}

function updateSelectors() {
  updateSelect(elements.rig, RIG_NAMES, "All rigs");
  updateSelect(elements.type, state.records.map((record) => record.type), "All bit types");
  updateSelect(elements.size, state.records.map((record) => record.size), "All sizes");
  elements.condition.disabled = state.records.length === 0;
}

function render() {
  const query = elements.search.value.trim().toLowerCase();
  const rig = elements.rig.value;
  const type = elements.type.value;
  const size = elements.size.value;
  const condition = elements.condition.value;
  const filtered = state.records.filter((record) => {
    const searchable = [
      record.srNo,
      record.bitId,
      record.rig,
      record.type,
      record.size,
      record.dullGauge,
      record.hours,
      record.takenBy,
      record.takenByDesignation,
      record.remarks
    ].join(" ").toLowerCase();
    return (!query || searchable.includes(query))
      && (!rig || record.rig === rig)
      && (!type || record.type === type)
      && (!size || record.size === size)
      && (!condition || (condition === "ok"
        ? /^ok$/i.test(record.dullGauge)
        : !/^ok$/i.test(record.dullGauge)));
  });
  elements.resultCount.textContent = `${filtered.length} ${filtered.length === 1 ? "record" : "records"} shown`;
  if (filtered.length <= PREVIEW_LIMIT) state.showAll = false;
  const visible = state.showAll ? filtered : filtered.slice(0, PREVIEW_LIMIT);
  elements.showAll.hidden = filtered.length <= PREVIEW_LIMIT;
  elements.showAll.textContent = state.showAll ? "Show fewer bits" : `See all bits (${filtered.length})`;
  elements.showAll.setAttribute("aria-expanded", String(state.showAll));

  if (!filtered.length) {
    const message = state.records.length
      ? "No bits match these filters."
      : "No inventory records yet. Check back after an administrator adds equipment.";
    elements.body.innerHTML = `<tr><td class="empty-state" colspan="9">${message}</td></tr>`;
    return;
  }

  elements.body.innerHTML = visible.map((record) => `
    <tr>
      <td class="bit-id" data-label="BIT ID">${escapeHtml(record.bitId || "ID not recorded")}</td>
      <td data-label="SR NO">${escapeHtml(record.srNo || "—")}</td>
      <td data-label="SIZE">${escapeHtml(record.size || "—")}${record.size ? " in" : ""}</td>
      <td data-label="TYPE">${escapeHtml(record.type || "—")}</td>
      <td data-label="DULL GAUGE">${conditionMarkup(record.dullGauge)}</td>
      <td data-label="CURRENT RIG">${escapeHtml(record.rig || "Not recorded")}</td>
      <td data-label="TAKEN BY">${escapeHtml([record.takenBy, record.takenByDesignation].filter(Boolean).join(" — ") || "Not recorded")}</td>
      <td data-label="BIT HOURS">${escapeHtml(record.hours || "—")}</td>
      <td data-label="REMARKS">${escapeHtml(record.remarks || "—")}</td>
    </tr>`).join("");
}

function setRecords(rows) {
  state.records = rows.map((row) => ({
    srNo: row.sr_no == null ? "" : String(row.sr_no),
    bitId: row.bit_id || "",
    rig: row.rig,
    type: row.bit_type,
    size: row.bit_size,
    dullGauge: row.dull_gauge || "Not recorded",
    hours: row.bit_hours == null ? "" : String(row.bit_hours),
    takenBy: row.taken_by || "",
    takenByDesignation: row.taken_by_designation || "",
    remarks: row.remarks || ""
  }));
  elements.updated.textContent = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  });
  updateSelectors();
  document.querySelector("#total-count").textContent = state.records.length;
  document.querySelector("#on-rig-count").textContent = state.records.filter((record) => record.rig).length;
  document.querySelector("#alert-count").textContent = state.records.filter((record) => !/^ok$/i.test(record.dullGauge)).length;
  document.querySelector("#rig-count").textContent = new Set(state.records.map((record) => record.rig).filter(Boolean)).size;
  render();
}

async function loadInventory() {
  if (state.loading) return;
  state.loading = true;
  elements.refresh.disabled = true;

  try {
    if (!supabase) {
      setConnectionStatus("Database not configured", false);
      setRecords([]);
      elements.updated.textContent = "—";
      showNotice("Connect this site to Supabase by adding the project URL and publishable key to supabase-config.js.");
      return;
    }

    setConnectionStatus("Loading inventory", false);
    const { data, error } = await supabase
      .from("drill_bits")
      .select("sr_no, bit_id, rig, bit_type, bit_size, dull_gauge, bit_hours, taken_by, taken_by_designation, remarks")
      .order("rig")
      .order("sr_no", { ascending: true, nullsFirst: false })
      .order("bit_type")
      .order("bit_id");

    if (error) throw error;
    setRecords(data || []);
    setConnectionStatus("Inventory live", true);
    elements.notice.hidden = true;
  } catch (error) {
    setConnectionStatus("Database unavailable", false);
    if (!state.records.length) setRecords([]);
    showNotice(`Could not load inventory: ${error.message}`);
  } finally {
    state.loading = false;
    elements.refresh.disabled = false;
  }
}

elements.search.addEventListener("input", render);
for (const select of [elements.rig, elements.type, elements.size, elements.condition]) {
  select.addEventListener("change", render);
}

document.querySelector("#clear-filters").addEventListener("click", () => {
  elements.search.value = "";
  elements.rig.value = "";
  elements.type.value = "";
  elements.size.value = "";
  elements.condition.value = "";
  render();
});

elements.refresh.addEventListener("click", loadInventory);
elements.showAll.addEventListener("click", () => {
  state.showAll = !state.showAll;
  render();
});

const backToTop = document.querySelector("#back-to-top");
window.addEventListener("scroll", () => {
  backToTop.classList.toggle("visible", window.scrollY > 300);
}, { passive: true });
backToTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

loadInventory();
window.setInterval(loadInventory, REFRESH_INTERVAL_MS);
