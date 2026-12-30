import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabase-config.js";
import { calculateAverageRop, calculateBitRun, roundTo } from "./calculations.js";

const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const state = { bits: [], runs: [], selectedBit: null };
const elements = {
  configNotice: document.querySelector("#config-notice"),
  loginPanel: document.querySelector("#login-panel"),
  loginForm: document.querySelector("#login-form"),
  loginButton: document.querySelector("#login-button"),
  authMessage: document.querySelector("#auth-message"),
  workspace: document.querySelector("#admin-workspace"),
  workspaceMessage: document.querySelector("#workspace-message"),
  adminEmail: document.querySelector("#admin-email"),
  signOut: document.querySelector("#sign-out-button"),
  form: document.querySelector("#bit-form"),
  recordId: document.querySelector("#record-id"),
  initialRunSection: document.querySelector("#initial-run-section"),
  initialWellId: document.querySelector("#initial-well-id"),
  initialRunDate: document.querySelector("#initial-run-date"),
  initialRunDepth: document.querySelector("#initial-run-depth"),
  initialPullOutDate: document.querySelector("#initial-pull-out-date"),
  initialPullOutDepth: document.querySelector("#initial-pull-out-depth"),
  initialBitHours: document.querySelector("#initial-bit-hours"),
  initialBitRun: document.querySelector("#initial-bit-run"),
  initialAverageRop: document.querySelector("#initial-average-rop"),
  bitId: document.querySelector("#bit-id"),
  rig: document.querySelector("#rig"),
  type: document.querySelector("#bit-type"),
  size: document.querySelector("#bit-size"),
  dullGauge: document.querySelector("#dull-gauge"),
  bitGradingMaster: document.querySelector("#bit-grading-master"),
  employeeCpf: document.querySelector("#employee-cpf"),
  remarks: document.querySelector("#remarks"),
  formTitle: document.querySelector("#form-title"),
  saveButton: document.querySelector("#save-button"),
  cancelEdit: document.querySelector("#cancel-edit-button"),
  formMessage: document.querySelector("#form-message"),
  recordCount: document.querySelector("#admin-record-count"),
  inventoryBody: document.querySelector("#admin-inventory-body"),
  reload: document.querySelector("#reload-button"),
  runManager: document.querySelector("#run-manager"),
  runManagerBit: document.querySelector("#run-manager-bit"),
  closeRunManager: document.querySelector("#close-run-manager"),
  runForm: document.querySelector("#run-form"),
  runRecordId: document.querySelector("#run-record-id"),
  bitGrading: document.querySelector("#bit-grading"),
  wellId: document.querySelector("#well-id"),
  runDate: document.querySelector("#run-date"),
  runDepth: document.querySelector("#run-depth"),
  pullOutDate: document.querySelector("#pull-out-date"),
  pullOutDepth: document.querySelector("#pull-out-depth"),
  runBitHours: document.querySelector("#run-bit-hours"),
  saveRunButton: document.querySelector("#save-run-button"),
  cancelRunEdit: document.querySelector("#cancel-run-edit"),
  runFormMessage: document.querySelector("#run-form-message"),
  runsBody: document.querySelector("#admin-runs-body")
};

function showMessage(element, message, kind = "error") {
  element.textContent = message;
  element.classList.toggle("message-success", kind === "success");
  element.hidden = !message;
}

function showLogin(message = "") {
  elements.loginPanel.hidden = false;
  elements.workspace.hidden = true;
  showMessage(elements.authMessage, message);
}

function appendCell(row, value, label) {
  const cell = document.createElement("td");
  cell.textContent = value == null || value === "" ? "—" : String(value);
  cell.dataset.label = label;
  row.append(cell);
  return cell;
}

function addActionButton(cell, label, className, handler) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  button.addEventListener("click", handler);
  cell.append(button);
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

function toDateInput(value) {
  return value ? String(value).slice(0, 10) : "";
}

function renderRecords() {
  elements.inventoryBody.replaceChildren();
  elements.recordCount.textContent = `${state.bits.length} ${state.bits.length === 1 ? "bit" : "bits"}`;

  if (!state.bits.length) {
    const row = document.createElement("tr");
    const cell = appendCell(row, "No drill bits have been added yet.");
    cell.className = "empty-state";
    cell.colSpan = 8;
    elements.inventoryBody.append(row);
    return;
  }

  for (const bit of state.bits) {
    const row = document.createElement("tr");
    appendCell(row, bit.bit_id || "ID not recorded", "BIT ID");
    appendCell(row, bit.bit_size ? `${bit.bit_size} in` : "—", "SIZE");
    appendCell(row, bit.bit_type, "TYPE");
    appendCell(row, bit.dull_gauge, "DULL GAUGE");
    appendCell(row, bit.rig, "CURRENT RIG");
    appendCell(row, bit.bit_grading || "Not recorded", "BIT GRADING");
    appendCell(row, bit.employee_cpf || "Not recorded", "EMPLOYEE CPF");
    const actions = document.createElement("td");
    actions.className = "admin-actions";
    actions.dataset.label = "ACTIONS";
    addActionButton(actions, "Edit", "table-action", () => beginEdit(bit));
    addActionButton(actions, "Manage runs", "table-action", () => openRunManager(bit));
    addActionButton(actions, "Delete", "table-action danger-action", () => deleteRecord(bit));
    row.append(actions);
    elements.inventoryBody.append(row);
  }
}

function renderRuns() {
  elements.runsBody.replaceChildren();
  const runs = state.runs
    .filter((run) => run.drill_bit_id === state.selectedBit?.id)
    .slice()
    .sort((a, b) => new Date(a.run_date) - new Date(b.run_date));

  if (!runs.length) {
    const row = document.createElement("tr");
    const cell = appendCell(row, "No run records for this bit.");
    cell.className = "empty-state";
    cell.colSpan = 11;
    elements.runsBody.append(row);
    return;
  }

  let cumulative = 0;
  for (const run of runs) {
    if (run.bit_run != null) cumulative = roundTo(cumulative + Number(run.bit_run));
    const row = document.createElement("tr");
    appendCell(row, run.bit_grading, "BIT GRADING");
    appendCell(row, formatDate(run.run_date), "RUN DATE");
    appendCell(row, formatNumber(run.run_depth), "RUN DEPTH");
    appendCell(row, formatDate(run.pull_out_date), "PULL OUT DATE");
    appendCell(row, formatNumber(run.pull_out_depth), "PULL OUT DEPTH");
    appendCell(row, run.well_id, "WELL ID");
    appendCell(row, run.bit_hours == null ? "—" : formatNumber(run.bit_hours), "BIT HOURS");
    appendCell(row, formatNumber(run.bit_run), "BIT RUN");
    appendCell(row, formatNumber(calculateAverageRop(run.bit_run, run.bit_hours)), "AVERAGE ROP");
    appendCell(row, formatNumber(roundTo(cumulative)), "CUMULATIVE BIT RUN");
    const actions = document.createElement("td");
    actions.className = "admin-actions";
    actions.dataset.label = "ACTIONS";
    addActionButton(actions, "Edit", "table-action", () => beginRunEdit(run));
    addActionButton(actions, "Delete", "table-action danger-action", () => deleteRun(run));
    row.append(actions);
    elements.runsBody.append(row);
  }
}

async function loadRecords() {
  elements.recordCount.textContent = "Loading records…";
  const [bitsResult, runsResult] = await Promise.all([
    supabase
      .from("drill_bits")
      .select("id, bit_id, rig, bit_type, bit_size, dull_gauge, bit_grading, employee_cpf, remarks")
      .order("rig")
      .order("bit_type")
      .order("bit_id"),
    supabase
      .from("drill_bit_runs")
      .select("id, drill_bit_id, bit_grading, run_date, run_depth, pull_out_date, pull_out_depth, well_id, bit_hours, bit_run")
      .order("run_date", { ascending: true })
  ]);

  if (bitsResult.error || runsResult.error) {
    const error = bitsResult.error || runsResult.error;
    showMessage(elements.workspaceMessage, `Could not load records: ${error.message}`);
    elements.recordCount.textContent = "Records unavailable";
    return;
  }

  showMessage(elements.workspaceMessage, "");
  state.bits = bitsResult.data || [];
  state.runs = runsResult.data || [];
  renderRecords();
  if (state.selectedBit) {
    state.selectedBit = state.bits.find((bit) => bit.id === state.selectedBit.id) || null;
    if (state.selectedBit) {
      elements.runManagerBit.textContent = state.selectedBit.bit_id || "ID not recorded";
      renderRuns();
    } else {
      closeRunManager();
    }
  }
}

function gaugeToInput(value) {
  if (/^ok$/i.test(value || "")) return "0";
  const match = /^f(\d+)\/16$/i.exec(value || "");
  return match ? match[1] : "";
}

function gaugeFromInput(value) {
  if (value === "") return "Not recorded";
  const gauge = Number(value);
  return gauge === 0 ? "ok" : `f${gauge}/16`;
}

function resetEditor() {
  elements.form.reset();
  elements.recordId.value = "";
  elements.initialRunSection.hidden = false;
  elements.formTitle.textContent = "Add a bit";
  elements.saveButton.textContent = "Save bit";
  elements.cancelEdit.hidden = true;
  updateInitialRunPreview();
  showMessage(elements.formMessage, "");
}

function beginEdit(bit) {
  elements.form.reset();
  updateInitialRunPreview();
  elements.recordId.value = bit.id;
  elements.initialRunSection.hidden = true;
  elements.bitId.value = bit.bit_id || "";
  elements.rig.value = bit.rig;
  elements.type.value = bit.bit_type;
  elements.size.value = bit.bit_size;
  elements.dullGauge.value = gaugeToInput(bit.dull_gauge);
  elements.bitGradingMaster.value = bit.bit_grading || "";
  elements.employeeCpf.value = bit.employee_cpf || "";
  elements.remarks.value = bit.remarks || "";
  elements.formTitle.textContent = "Edit bit";
  elements.saveButton.textContent = "Save changes";
  elements.cancelEdit.hidden = false;
  showMessage(elements.formMessage, "");
  elements.form.scrollIntoView({ behavior: "smooth", block: "start" });
}

function hasInitialRunDetails() {
  return [
    elements.initialWellId.value,
    elements.initialRunDate.value,
    elements.initialRunDepth.value,
    elements.initialPullOutDate.value,
    elements.initialPullOutDepth.value,
    elements.initialBitHours.value
  ].some((value) => value.trim() !== "");
}

function updateInitialRunPreview() {
  const hasRunDetails = hasInitialRunDetails();
  elements.initialRunDate.setCustomValidity(
    hasRunDetails && !elements.initialRunDate.value ? "Enter a run date." : ""
  );
  elements.initialRunDepth.setCustomValidity(
    hasRunDetails && elements.initialRunDepth.value === "" ? "Enter the run depth." : ""
  );
  elements.initialPullOutDate.setCustomValidity(
    elements.initialRunDate.value &&
      elements.initialPullOutDate.value < elements.initialRunDate.value
      ? "Pull out date must be on or after the run date."
      : ""
  );
  elements.initialPullOutDepth.setCustomValidity(
    elements.initialRunDepth.value !== "" &&
      elements.initialPullOutDepth.value !== "" &&
      Number(elements.initialPullOutDepth.value) < Number(elements.initialRunDepth.value)
      ? "Pull out depth must be at least the run depth."
      : ""
  );

  const bitRun = calculateBitRun(
    elements.initialRunDepth.value,
    elements.initialPullOutDepth.value
  );
  const invalidBitRun = bitRun != null && bitRun < 0;
  elements.initialBitRun.textContent = invalidBitRun
    ? "Check depths"
    : bitRun == null ? "—" : formatNumber(bitRun);
  const averageRop = invalidBitRun ? null : calculateAverageRop(bitRun, elements.initialBitHours.value);
  elements.initialAverageRop.textContent = averageRop == null ? "—" : formatNumber(averageRop);
}

function getFormRecord() {
  return {
    bit_id: elements.bitId.value.trim() || null,
    rig: elements.rig.value,
    bit_type: elements.type.value,
    bit_size: elements.size.value,
    dull_gauge: gaugeFromInput(elements.dullGauge.value),
    bit_grading: elements.bitGradingMaster.value.trim() || null,
    employee_cpf: elements.employeeCpf.value.trim() || null,
    remarks: elements.remarks.value.trim() || null
  };
}

function getInitialRunRecord() {
  return {
    bit_grading: elements.bitGradingMaster.value.trim() || null,
    well_id: elements.initialWellId.value.trim() || null,
    run_date: elements.initialRunDate.value,
    run_depth: Number(elements.initialRunDepth.value),
    pull_out_date: elements.initialPullOutDate.value || null,
    pull_out_depth: elements.initialPullOutDepth.value === ""
      ? null
      : Number(elements.initialPullOutDepth.value),
    bit_hours: elements.initialBitHours.value === ""
      ? null
      : Number(elements.initialBitHours.value)
  };
}

function fillRunFormFromRecord(run) {
  elements.bitGrading.value = run.bit_grading || "";
  elements.wellId.value = run.well_id || "";
  elements.runDate.value = toDateInput(run.run_date);
  elements.runDepth.value = run.run_depth;
  elements.pullOutDate.value = toDateInput(run.pull_out_date);
  elements.pullOutDepth.value = run.pull_out_depth ?? "";
  elements.runBitHours.value = run.bit_hours ?? "";
}

async function saveRecord(event) {
  event.preventDefault();
  updateInitialRunPreview();
  if (!elements.form.reportValidity()) return;
  elements.saveButton.disabled = true;
  showMessage(elements.formMessage, "");

  try {
    const recordId = elements.recordId.value;
    if (recordId) {
      const { error } = await supabase
        .from("drill_bits")
        .update(getFormRecord())
        .eq("id", recordId);
      if (error) throw error;

      resetEditor();
      showMessage(elements.formMessage, "Bit updated.", "success");
      await loadRecords();
      return;
    }

    const hasRunDetails = hasInitialRunDetails();
    const initialRun = hasRunDetails ? getInitialRunRecord() : null;
    const { error } = await supabase.rpc("create_drill_bit_with_initial_run", {
      p_bit: getFormRecord(),
      p_initial_run: initialRun
    });
    if (error) throw error;

    resetEditor();
    showMessage(elements.formMessage, initialRun ? "Bit and initial run added." : "Bit added.", "success");
    await loadRecords();
  } catch (error) {
    showMessage(elements.formMessage, `Could not save bit: ${error.message}`);
  } finally {
    elements.saveButton.disabled = false;
  }
}

function resetRunEditor() {
  elements.runForm.reset();
  elements.runRecordId.value = "";
  elements.saveRunButton.textContent = "Save run";
  elements.cancelRunEdit.hidden = true;
  showMessage(elements.runFormMessage, "");
}

function openRunManager(bit) {
  state.selectedBit = bit;
  elements.runManagerBit.textContent = bit.bit_id || "ID not recorded";
  elements.runManager.hidden = false;
  resetRunEditor();
  renderRuns();
  elements.runManager.scrollIntoView({ behavior: "smooth", block: "start" });
}

function closeRunManager() {
  state.selectedBit = null;
  elements.runManager.hidden = true;
  resetRunEditor();
}

function beginRunEdit(run) {
  elements.runRecordId.value = run.id;
  elements.bitGrading.value = run.bit_grading || "";
  elements.wellId.value = run.well_id || "";
  elements.runDate.value = toDateInput(run.run_date);
  elements.runDepth.value = run.run_depth ?? "";
  elements.pullOutDate.value = toDateInput(run.pull_out_date);
  elements.pullOutDepth.value = run.pull_out_depth ?? "";
  elements.runBitHours.value = run.bit_hours ?? "";
  elements.saveRunButton.textContent = "Save run changes";
  elements.cancelRunEdit.hidden = false;
  showMessage(elements.runFormMessage, "");
  elements.runForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

function getRunRecord() {
  const pullOutDate = elements.pullOutDate.value;
  const pullOutDepth = elements.pullOutDepth.value;
  return {
    drill_bit_id: state.selectedBit.id,
    bit_grading: elements.bitGrading.value.trim() || null,
    well_id: elements.wellId.value.trim() || null,
    run_date: elements.runDate.value,
    run_depth: Number(elements.runDepth.value),
    pull_out_date: pullOutDate || null,
    pull_out_depth: pullOutDepth === "" ? null : Number(pullOutDepth),
    bit_hours: elements.runBitHours.value === "" ? null : Number(elements.runBitHours.value)
  };
}

async function saveRun(event) {
  event.preventDefault();
  if (!state.selectedBit) return;
  elements.pullOutDate.setCustomValidity(
    elements.runDate.value && elements.pullOutDate.value < elements.runDate.value
      ? "Pull out date must be on or after the run date."
      : ""
  );
  elements.pullOutDepth.setCustomValidity(
    elements.runDepth.value !== "" &&
      elements.pullOutDepth.value !== "" &&
      Number(elements.pullOutDepth.value) < Number(elements.runDepth.value)
      ? "Pull out depth must be at least the run depth."
      : ""
  );
  if (!elements.runForm.reportValidity()) return;
  elements.saveRunButton.disabled = true;
  showMessage(elements.runFormMessage, "");

  try {
    const runId = elements.runRecordId.value;
    const run = getRunRecord();
    const operation = runId
      ? supabase.from("drill_bit_runs").update(run).eq("id", runId).eq("drill_bit_id", state.selectedBit.id)
      : supabase.from("drill_bit_runs").insert(run);
    const { error } = await operation;
    if (error) throw error;

    resetRunEditor();
    showMessage(elements.runFormMessage, runId ? "Run updated." : "Run added.", "success");
    await loadRecords();
  } catch (error) {
    showMessage(elements.runFormMessage, `Could not save run: ${error.message}`);
  } finally {
    elements.saveRunButton.disabled = false;
  }
}

async function deleteRun(run) {
  if (!window.confirm("Delete this run record? This cannot be undone.")) return;
  try {
    const { error } = await supabase.from("drill_bit_runs").delete().eq("id", run.id);
    if (error) throw error;
    showMessage(elements.workspaceMessage, "Run deleted.", "success");
    await loadRecords();
  } catch (error) {
    showMessage(elements.workspaceMessage, `Could not delete run: ${error.message}`);
  }
}

async function deleteRecord(bit) {
  const label = bit.bit_id || `${bit.bit_size} in ${bit.bit_type}`;
  if (!window.confirm(`Delete ${label} and all its run history? This cannot be undone.`)) return;

  try {
    const { error } = await supabase.from("drill_bits").delete().eq("id", bit.id);
    if (error) throw error;
    showMessage(elements.workspaceMessage, "Bit and its run history deleted.", "success");
    await loadRecords();
  } catch (error) {
    showMessage(elements.workspaceMessage, `Could not delete bit: ${error.message}`);
  }
}

async function enterAdminWorkspace(user) {
  const { data, error } = await supabase.rpc("is_dashboard_admin");
  if (error) throw error;
  if (data !== true) {
    await supabase.auth.signOut();
    showLogin("This account is not authorized to manage inventory.");
    return;
  }

  elements.loginPanel.hidden = true;
  elements.workspace.hidden = false;
  elements.adminEmail.textContent = user.email || "";
  await loadRecords();
}

elements.loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabase) {
    showMessage(elements.authMessage, "Connect the site to Supabase before signing in.");
    return;
  }
  elements.loginButton.disabled = true;
  showMessage(elements.authMessage, "");

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: document.querySelector("#email").value.trim(),
      password: document.querySelector("#password").value
    });
    if (error) throw error;
    await enterAdminWorkspace(data.user);
  } catch (error) {
    if (supabase) await supabase.auth.signOut();
    showLogin(`Sign-in failed: ${error.message}`);
  } finally {
    elements.loginButton.disabled = false;
  }
});

elements.form.addEventListener("submit", saveRecord);
for (const input of [
  elements.initialWellId,
  elements.initialRunDate,
  elements.initialRunDepth,
  elements.initialPullOutDate,
  elements.initialPullOutDepth,
  elements.initialBitHours
]) {
  input.addEventListener("input", updateInitialRunPreview);
  input.addEventListener("change", updateInitialRunPreview);
}
elements.cancelEdit.addEventListener("click", resetEditor);
elements.reload.addEventListener("click", loadRecords);
elements.runForm.addEventListener("submit", saveRun);
elements.cancelRunEdit.addEventListener("click", resetRunEditor);
elements.closeRunManager.addEventListener("click", closeRunManager);
elements.signOut.addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();
  if (error) {
    showMessage(elements.workspaceMessage, `Could not sign out: ${error.message}`);
    return;
  }
  elements.loginForm.reset();
  showLogin();
});

async function initialize() {
  if (!supabase) {
    elements.loginPanel.hidden = true;
    elements.configNotice.hidden = false;
    return;
  }

  const { data, error } = await supabase.auth.getSession();
  if (error) {
    showLogin(`Could not restore sign-in: ${error.message}`);
    return;
  }
  if (!data.session) return;

  try {
    await enterAdminWorkspace(data.session.user);
  } catch (error) {
    await supabase.auth.signOut();
    showLogin(`Could not verify admin access: ${error.message}`);
  }
}

initialize();
