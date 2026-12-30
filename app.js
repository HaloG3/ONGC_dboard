import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabase-config.js";
import { calculateAverageRop, roundTo } from "./calculations.js";

const REFRESH_INTERVAL_MS = 60 * 1000;
const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const state = { records: [], loading: false, recentIndex: 0, expandedBitIds: new Set() };
const isAllBitsPage = document.body.dataset.page === "all-bits";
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
  results: document.querySelector("#search-results-panel"),
  recentCard: document.querySelector("#recent-bit-card"),
  recentPosition: document.querySelector("#recent-position"),
  previous: document.querySelector("#recent-previous"),
  next: document.querySelector("#recent-next")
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
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit", month: "short", year: "numeric", timeZone: "UTC"
  }).format(new Date(`${String(value).slice(0, 10)}T00:00:00Z`));
}

function conditionMarkup(value) {
  const gauge = String(value || "Not recorded");
  const amount = dullGaugeValue(gauge);
  const className = amount === null
    ? "condition-unknown"
    : amount === 0
      ? "condition-ok"
      : amount <= 6
        ? "condition-warning"
        : "condition-alert";
  return `<span class="condition-badge ${className}">${escapeHtml(gauge)}</span>`;
}

function dullGaugeValue(value) {
  if (/^ok$/i.test(String(value || "").trim())) return 0;
  const match = /^f?(\d+)(?:\/16)?$/i.exec(String(value || "").trim());
  return match ? Number(match[1]) : null;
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
        <div><dt>AVERAGE ROP</dt><dd>${escapeHtml(formatNumber(calculateAverageRop(run.bitRun, run.bitHours)))}</dd></div>
        <div><dt>CUMULATIVE BIT RUN</dt><dd>${escapeHtml(formatNumber(run.cumulativeBitRun))}</dd></div>
      </dl>
    </article>`;
}

function updateCharts() {
  const ok = state.records.filter((record) => dullGaugeValue(record.dullGauge) === 0).length;
  const warning = state.records.filter((record) => {
    const value = dullGaugeValue(record.dullGauge);
    return value !== null && value > 0 && value <= 6;
  }).length;
  const fault = state.records.filter((record) => dullGaugeValue(record.dullGauge) > 6).length;
  const unknown = state.records.length - ok - warning - fault;
  const chart = document.querySelector("#condition-chart");
  if (chart) {
    const total = state.records.length || 1;
    const okAngle = ok / total * 360;
    const warningAngle = (ok + warning) / total * 360;
    const faultAngle = (ok + warning + fault) / total * 360;
    chart.style.setProperty("--ok-angle", `${okAngle}deg`);
    chart.style.setProperty("--warning-angle", `${warningAngle}deg`);
    chart.style.setProperty("--fault-angle", `${faultAngle}deg`);
    chart.setAttribute("aria-label", `${ok} OK, ${warning} warning, ${fault} fault, ${unknown} not recorded`);
    document.querySelector("#condition-legend").innerHTML = [
      ["OK", ok, "legend-ok"],
      ["Dull (1–6/16)", warning, "legend-warning"],
      ["Fault (>6/16)", fault, "legend-fault"],
      ["Not recorded", unknown, "legend-unknown"]
    ].map(([label, count, className]) => `<li><span class="${className}"></span><span>${label}</span><strong>${count}</strong></li>`).join("");
  }

  const rigCounts = new Map();
  for (const record of state.records) {
    if (record.rig) rigCounts.set(record.rig, (rigCounts.get(record.rig) || 0) + 1);
  }
  const rigChart = document.querySelector("#rig-chart");
  if (rigChart) {
    const maximum = Math.max(1, ...rigCounts.values());
    rigChart.innerHTML = rigCounts.size
      ? [...rigCounts].sort(([a], [b]) => a.localeCompare(b)).map(([rig, count]) => `
        <div class="rig-chart-row">
          <span>${escapeHtml(rig)}</span>
          <div class="rig-chart-track"><span style="width:${count / maximum * 100}%"></span></div>
          <strong>${count}</strong>
        </div>`).join("")
      : '<p class="no-runs">No rig data recorded.</p>';
  }
}

function renderRecentBit() {
  if (!elements.recentCard) return;
  const newestFirst = state.records.slice().sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  if (!newestFirst.length) {
    elements.recentCard.innerHTML = '<p class="empty-state">No drill bits have been added yet.</p>';
    elements.recentPosition.textContent = "The latest bit will appear here";
    elements.previous.disabled = true;
    elements.next.disabled = true;
    return;
  }

  state.recentIndex = (state.recentIndex + newestFirst.length) % newestFirst.length;
  const record = newestFirst[state.recentIndex];
  elements.recentPosition.textContent = `${state.recentIndex + 1} of ${newestFirst.length} · newest first`;
  elements.previous.disabled = newestFirst.length < 2;
  elements.next.disabled = newestFirst.length < 2;
  elements.recentCard.innerHTML = `
    <div class="recent-bit-id"><span>BIT ID</span><strong>${escapeHtml(record.bitId || "ID not recorded")}</strong></div>
    <div class="recent-bit-facts">
      <div><span>RIG</span><strong>${escapeHtml(record.rig || "—")}</strong></div>
      <div><span>TYPE / SIZE</span><strong>${escapeHtml(record.type || "—")} · ${escapeHtml(record.size || "—")} in</strong></div>
      <div><span>DULL GAUGE</span>${conditionMarkup(record.dullGauge)}</div>
      <div><span>BIT GRADING</span><strong>${escapeHtml(record.bitGrading || "Not recorded")}</strong></div>
    </div>`;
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
          <div><dt>EMPLOYEE CPF</dt><dd>${escapeHtml(record.employeeCpf || "Not recorded")}</dd></div>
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
      record.bitGrading,
      record.employeeCpf,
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
        ? dullGaugeValue(record.dullGauge) !== null && dullGaugeValue(record.dullGauge) <= 6
        : dullGaugeValue(record.dullGauge) > 6));
  });
  elements.resultCount.textContent = `${filtered.length} ${filtered.length === 1 ? "bit" : "bits"} shown`;
  const activeSearch = Boolean(query || rig || type || size || condition);
  elements.results.hidden = !isAllBitsPage && !activeSearch;

  if (!filtered.length) {
    const message = state.records.length
      ? "No bits match these filters."
      : "No inventory records yet. Check back after an administrator adds equipment.";
    elements.body.innerHTML = `<tr><td class="empty-state" colspan="9">${message}</td></tr>`;
    return;
  }

  elements.body.innerHTML = filtered.map((record) => `
    <tr>
      <td class="mobile-card">${mobileRecordMarkup(record)}</td>
      <td class="desktop-cell bit-id">${escapeHtml(record.bitId || "ID not recorded")}</td>
      <td class="desktop-cell">${escapeHtml(record.size || "—")}${record.size ? " in" : ""}</td>
      <td class="desktop-cell">${escapeHtml(record.type || "—")}</td>
      <td class="desktop-cell">${conditionMarkup(record.dullGauge)}</td>
      <td class="desktop-cell">${escapeHtml(record.bitGrading || "Not recorded")}</td>
      <td class="desktop-cell">${escapeHtml(record.rig || "Not recorded")}</td>
      <td class="desktop-cell">${escapeHtml(record.employeeCpf || "Not recorded")}</td>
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
      cumulativeBitRun = roundTo(cumulativeBitRun + Number(run.bitRun));
      hasBitRun = true;
      run.cumulativeBitRun = cumulativeBitRun;
    }

    const latestGrading = row.bit_grading || bitRuns.slice().reverse().find((run) => run.bitGrading)?.bitGrading || "";
    return {
      id: row.id,
      bitId: row.bit_id || "",
      rig: row.rig || "",
      type: row.bit_type || "",
      size: row.bit_size || "",
      dullGauge: row.dull_gauge || "Not recorded",
      bitGrading: latestGrading,
      employeeCpf: row.employee_cpf || "",
      remarks: row.remarks || "",
      createdAt: row.created_at,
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
  document.querySelector("#alert-count").textContent = state.records.filter((record) => dullGaugeValue(record.dullGauge) > 6).length;
  document.querySelector("#rig-count").textContent = new Set(state.records.map((record) => record.rig).filter(Boolean)).size;
  updateCharts();
  renderRecentBit();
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
        .select("id, bit_id, rig, bit_type, bit_size, dull_gauge, bit_grading, employee_cpf, remarks, created_at")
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
elements.previous?.addEventListener("click", () => {
  state.recentIndex -= 1;
  renderRecentBit();
});
elements.next?.addEventListener("click", () => {
  state.recentIndex += 1;
  renderRecentBit();
});

const backToTop = document.querySelector("#back-to-top");
window.addEventListener("scroll", () => {
  backToTop.classList.toggle("visible", window.scrollY > 300);
}, { passive: true });
backToTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

loadInventory();
window.setInterval(loadInventory, REFRESH_INTERVAL_MS);
