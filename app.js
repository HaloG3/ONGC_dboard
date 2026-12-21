import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabase-config.js";

const REFRESH_INTERVAL_MS = 60 * 1000;
const PREVIEW_LIMIT = 6;
const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const state = { records: [], loading: false, showAll: false, expandedBitIds: new Set() };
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

function formatNumber(value) {
  if (value == null || value === "") return "—";
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(Number(value));
}

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString();
}

function conditionMarkup(value) {
  const gauge = String(value || "Not recorded");
  const isOk = /^ok$/i.test(gauge.trim());
  return `<span class="condition-badge ${isOk ? "condition-ok" : "condition-alert"}">${escapeHtml(gauge)}</span>`;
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
  updateSelect(elements.rig, state.records.map((record) => record.rig), "All rigs");
  updateSelect(elements.type, state.records.map((record) => record.type), "All bit types");
  updateSelect(elements.size, state.records.map((record) => record.size), "All sizes");
  elements.condition.disabled = state.records.length === 0;
}

function runMarkup(run, index) {
  const grading = run.bitGrading || "Not recorded";
  return `
    <article class="run-entry">
      <h4>Run ${index + 1}</h4>
      <dl>
        <div><dt>BIT GRADING</dt><dd>${escapeHtml(grading)}</dd></div>
        <div><dt>RUN DATE</dt><dd>${escapeHtml(formatDate(run.runDate))}</dd></div>
        <div><dt>RUN DEPTH</dt><dd>${escapeHtml(formatNumber(run.runDepth))}</dd></div>
        <div><dt>PULL OUT DATE</dt><dd>${escapeHtml(formatDate(run.pullOutDate))}</dd></div>
        <div><dt>PULL OUT DEPTH</dt><dd>${escapeHtml(formatNumber(run.pullOutDepth))}</dd></div>
        <div><dt>WELL ID</dt><dd>${escapeHtml(run.wellId || "—")}</dd></div>
        <div><dt>BIT HOURS</dt><dd>${escapeHtml(formatNumber(run.bitHours))}</dd></div>
        <div><dt>BIT RUN</dt><dd>${escapeHtml(formatNumber(run.bitRun))}</dd></div>
        <div><dt>CUMULATIVE BIT RUN</dt><dd>${escapeHtml(formatNumber(run.cumulativeBitRun))}</dd></div>
      </dl>
    </article>`;
}

function mobileRecordMarkup(record) {
  return `
    <details class="mobile-bit-details" data-bit-id="${escapeHtml(record.id)}" ${state.expandedBitIds.has(record.id) ? "open" : ""}>
      <summary><span class="bit-id">${escapeHtml(record.bitId || "ID not recorded")}</span></summary>
      <div class="mobile-bit-info">
        <dl>
          <div><dt>SIZE</dt><dd>${escapeHtml(record.size || "—")}${record.size ? " in" : ""}</dd></div>
          <div><dt>TYPE</dt><dd>${escapeHtml(record.type || "—")}</dd></div>
          <div><dt>DULL GAUGE</dt><dd>${conditionMarkup(record.dullGauge)}</dd></div>
          <div><dt>BIT GRADING</dt><dd>${escapeHtml(record.bitGrading || "Not recorded")}</dd></div>
          <div><dt>CURRENT RIG</dt><dd>${escapeHtml(record.rig || "Not recorded")}</dd></div>
          <div><dt>TAKEN BY</dt><dd>${escapeHtml([record.takenBy, record.takenByDesignation].filter(Boolean).join(" — ") || "Not recorded")}</dd></div>
          <div><dt>CUMULATIVE BIT RUN</dt><dd>${escapeHtml(formatNumber(record.cumulativeBitRun))}</dd></div>
        </dl>
        <div class="run-history">${record.runs.length
          ? record.runs.map(runMarkup).join("")
          : '<p class="no-runs">No run history recorded.</p>'}</div>
        <p class="record-remarks"><strong>REMARKS</strong> ${escapeHtml(record.remarks || "—")}</p>
      </div>
    </details>`;
}

function render() {
  const query = elements.search.value.trim().toLowerCase();
  const rig = elements.rig.value;
  const type = elements.type.value;
  const size = elements.size.value;
  const condition = elements.condition.value;
  const filtered = state.records.filter((record) => {
    const searchable = [
      record.bitId,
      record.rig,
      record.type,
      record.size,
      record.dullGauge,
      record.takenBy,
      record.takenByDesignation,
      record.remarks,
      ...record.runs.flatMap((run) => [
        run.bitGrading, run.runDate, run.runDepth, run.pullOutDate,
        run.pullOutDepth, run.wellId, run.bitHours, run.bitRun
      ])
    ].join(" ").toLowerCase();
    return (!query || searchable.includes(query))
      && (!rig || record.rig === rig)
      && (!type || record.type === type)
      && (!size || record.size === size)
      && (!condition || (condition === "ok"
        ? /^ok$/i.test(record.dullGauge)
        : !/^ok$/i.test(record.dullGauge)));
  });
  elements.resultCount.textContent = `${filtered.length} ${filtered.length === 1 ? "bit" : "bits"} shown`;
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
      <td class="mobile-card">${mobileRecordMarkup(record)}</td>
      <td class="desktop-cell bit-id">${escapeHtml(record.bitId || "ID not recorded")}</td>
      <td class="desktop-cell">${escapeHtml(record.size || "—")}${record.size ? " in" : ""}</td>
      <td class="desktop-cell">${escapeHtml(record.type || "—")}</td>
      <td class="desktop-cell">${conditionMarkup(record.dullGauge)}</td>
      <td class="desktop-cell">${escapeHtml(record.bitGrading || "Not recorded")}</td>
      <td class="desktop-cell">${escapeHtml(record.rig || "Not recorded")}</td>
      <td class="desktop-cell">${escapeHtml([record.takenBy, record.takenByDesignation].filter(Boolean).join(" — ") || "Not recorded")}</td>
      <td class="desktop-cell">${escapeHtml(formatNumber(record.cumulativeBitRun))}</td>
      <td class="desktop-cell"><div class="run-history">${record.runs.length
        ? record.runs.map(runMarkup).join("")
        : '<p class="no-runs">No run history recorded.</p>'}</div>
        <p class="record-remarks"><strong>REMARKS</strong> ${escapeHtml(record.remarks || "—")}</p>
      </td>
    </tr>`).join("");
}

function setRecords(bits, runs) {
  const runsByBit = new Map();
  for (const row of runs) {
    const run = {
      id: row.id,
      bitGrading: row.bit_grading || "",
      runDate: row.run_date,
      runDepth: row.run_depth,
      pullOutDate: row.pull_out_date,
      pullOutDepth: row.pull_out_depth,
      wellId: row.well_id || "",
      bitHours: row.bit_hours,
      bitRun: row.bit_run
    };
    const associated = runsByBit.get(row.drill_bit_id) || [];
    associated.push(run);
    runsByBit.set(row.drill_bit_id, associated);
  }

  state.records = bits.map((row) => {
    const bitRuns = (runsByBit.get(row.id) || [])
      .sort((a, b) => new Date(a.runDate) - new Date(b.runDate));
    let cumulativeBitRun = 0;
    let hasBitRun = false;
    for (const run of bitRuns) {
      if (run.bitRun == null) {
        run.cumulativeBitRun = hasBitRun ? cumulativeBitRun : null;
        continue;
      }
      cumulativeBitRun += Number(run.bitRun);
      hasBitRun = true;
      run.cumulativeBitRun = cumulativeBitRun;
    }

    const latestGrading = bitRuns.slice().reverse().find((run) => run.bitGrading)?.bitGrading || "";
    return {
      id: row.id,
      bitId: row.bit_id || "",
      rig: row.rig || "",
      type: row.bit_type || "",
      size: row.bit_size || "",
      dullGauge: row.dull_gauge || "Not recorded",
      bitGrading: latestGrading,
      takenBy: row.taken_by || "",
      takenByDesignation: row.taken_by_designation || "",
      remarks: row.remarks || "",
      runs: bitRuns,
      cumulativeBitRun: hasBitRun ? cumulativeBitRun : null
    };
  });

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
      setRecords([], []);
      elements.updated.textContent = "—";
      showNotice("Connect this site to Supabase by adding the project URL and publishable key to supabase-config.js.");
      return;
    }

    setConnectionStatus("Loading inventory", false);
    const [bitsResult, runsResult] = await Promise.all([
      supabase
        .from("drill_bits")
        .select("id, bit_id, rig, bit_type, bit_size, dull_gauge, taken_by, taken_by_designation, remarks")
        .order("rig")
        .order("bit_type")
        .order("bit_id"),
      supabase
        .from("drill_bit_runs")
        .select("id, drill_bit_id, bit_grading, run_date, run_depth, pull_out_date, pull_out_depth, well_id, bit_hours, bit_run")
    ]);

    if (bitsResult.error) throw bitsResult.error;
    if (runsResult.error) throw runsResult.error;
    setRecords(bitsResult.data || [], runsResult.data || []);
    setConnectionStatus("Inventory live", true);
    elements.notice.hidden = true;
  } catch (error) {
    setConnectionStatus("Database unavailable", false);
    if (!state.records.length) setRecords([], []);
    showNotice(`Could not load inventory: ${error.message}`);
  } finally {
    state.loading = false;
    elements.refresh.disabled = false;
  }
}

elements.search.addEventListener("input", render);
elements.body.addEventListener("toggle", (event) => {
  const details = event.target;
  if (!(details instanceof HTMLDetailsElement) || !details.matches(".mobile-bit-details")) return;
  if (details.open) state.expandedBitIds.add(details.dataset.bitId);
  else state.expandedBitIds.delete(details.dataset.bitId);
}, true);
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
