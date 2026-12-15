import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabase-config.js";

const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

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
  bitId: document.querySelector("#bit-id"),
  rig: document.querySelector("#rig"),
  type: document.querySelector("#bit-type"),
  size: document.querySelector("#bit-size"),
  dullGauge: document.querySelector("#dull-gauge"),
  hours: document.querySelector("#bit-hours"),
  takenBy: document.querySelector("#taken-by"),
  takenByDesignation: document.querySelector("#taken-by-designation"),
  remarks: document.querySelector("#remarks"),
  formTitle: document.querySelector("#form-title"),
  saveButton: document.querySelector("#save-button"),
  cancelEdit: document.querySelector("#cancel-edit-button"),
  formMessage: document.querySelector("#form-message"),
  recordCount: document.querySelector("#admin-record-count"),
  inventoryBody: document.querySelector("#admin-inventory-body"),
  reload: document.querySelector("#reload-button")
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

function renderRecords(records) {
  elements.inventoryBody.replaceChildren();
  elements.recordCount.textContent = `${records.length} ${records.length === 1 ? "record" : "records"}`;

  if (!records.length) {
    const row = document.createElement("tr");
    const cell = appendCell(row, "No drill bits have been added yet.");
    cell.className = "empty-state";
    cell.colSpan = 11;
    elements.inventoryBody.append(row);
    return;
  }

  for (const record of records) {
    const row = document.createElement("tr");
    appendCell(row, record.bit_id || "ID not recorded", "BIT ID");
    appendCell(row, record.sr_no, "SR NO");
    appendCell(row, record.bit_size ? `${record.bit_size} in` : "—", "SIZE");
    appendCell(row, record.bit_type, "TYPE");
    appendCell(row, record.dull_gauge, "DULL GAUGE");
    appendCell(row, record.rig, "RIG");
    appendCell(row, record.taken_by, "TAKEN BY");
    appendCell(row, record.taken_by_designation, "DESIGNATION");
    appendCell(row, record.bit_hours, "BIT HOURS");
    appendCell(row, record.remarks, "REMARKS");
    const actions = document.createElement("td");
    actions.className = "admin-actions";
    actions.dataset.label = "ACTIONS";
    addActionButton(actions, "Edit", "table-action", () => beginEdit(record));
    addActionButton(actions, "Delete", "table-action danger-action", () => deleteRecord(record));
    row.append(actions);
    elements.inventoryBody.append(row);
  }
}

async function loadRecords() {
  elements.recordCount.textContent = "Loading records…";
  const { data, error } = await supabase
    .from("drill_bits")
    .select("id, sr_no, bit_id, rig, bit_type, bit_size, dull_gauge, bit_hours, taken_by, taken_by_designation, remarks")
    .order("rig")
    .order("sr_no", { ascending: true, nullsFirst: false })
    .order("bit_type")
    .order("bit_id");

  if (error) {
    showMessage(elements.workspaceMessage, `Could not load records: ${error.message}`);
    elements.recordCount.textContent = "Records unavailable";
    return;
  }

  showMessage(elements.workspaceMessage, "");
  renderRecords(data || []);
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
  elements.formTitle.textContent = "Add a bit";
  elements.saveButton.textContent = "Save bit";
  elements.cancelEdit.hidden = true;
  showMessage(elements.formMessage, "");
}

function beginEdit(record) {
  elements.recordId.value = record.id;
  elements.bitId.value = record.bit_id || "";
  elements.rig.value = record.rig;
  elements.type.value = record.bit_type;
  elements.size.value = record.bit_size;
  elements.dullGauge.value = gaugeToInput(record.dull_gauge);
  elements.hours.value = record.bit_hours ?? "";
  elements.takenBy.value = record.taken_by || "";
  elements.takenByDesignation.value = record.taken_by_designation || "";
  elements.remarks.value = record.remarks || "";
  elements.formTitle.textContent = "Edit bit";
  elements.saveButton.textContent = "Save changes";
  elements.cancelEdit.hidden = false;
  showMessage(elements.formMessage, "");
  elements.form.scrollIntoView({ behavior: "smooth", block: "start" });
}

function getFormRecord() {
  const hours = elements.hours.value.trim();
  return {
    bit_id: elements.bitId.value.trim() || null,
    rig: elements.rig.value,
    bit_type: elements.type.value,
    bit_size: elements.size.value,
    dull_gauge: gaugeFromInput(elements.dullGauge.value),
    bit_hours: hours === "" ? null : Number(hours),
    taken_by: elements.takenBy.value.trim() || null,
    taken_by_designation: elements.takenByDesignation.value.trim() || null,
    remarks: elements.remarks.value.trim() || null
  };
}

async function saveRecord(event) {
  event.preventDefault();
  if (!elements.form.reportValidity()) return;
  elements.saveButton.disabled = true;
  showMessage(elements.formMessage, "");

  try {
    const recordId = elements.recordId.value;
    const operation = recordId
      ? supabase.from("drill_bits").update(getFormRecord()).eq("id", recordId)
      : supabase.from("drill_bits").insert(getFormRecord());
    const { error } = await operation;
    if (error) throw error;

    resetEditor();
    showMessage(elements.formMessage, recordId ? "Record updated." : "Bit added.", "success");
    await loadRecords();
  } catch (error) {
    showMessage(elements.formMessage, `Could not save record: ${error.message}`);
  } finally {
    elements.saveButton.disabled = false;
  }
}

async function deleteRecord(record) {
  const label = record.bit_id || `${record.bit_size} in ${record.bit_type}`;
  if (!window.confirm(`Delete ${label}? This cannot be undone.`)) return;

  try {
    const { error } = await supabase.from("drill_bits").delete().eq("id", record.id);
    if (error) throw error;
    showMessage(elements.workspaceMessage, "Record deleted.", "success");
    await loadRecords();
  } catch (error) {
    showMessage(elements.workspaceMessage, `Could not delete record: ${error.message}`);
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
elements.cancelEdit.addEventListener("click", resetEditor);
elements.reload.addEventListener("click", loadRecords);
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
