const API_BASE = "https://emhrl.onrender.com";
const SESSION_KEY = "liferoute_portal_session";

const els = {
  toast: document.getElementById("admin-toast"),
  logoutBtn: document.getElementById("admin-logout-btn"),
  loginCard: document.getElementById("login-card"),
  loginForm: document.getElementById("admin-login-form"),
  emailInput: document.getElementById("admin-email"),
  passwordInput: document.getElementById("admin-password"),
  loginBtn: document.getElementById("admin-login-btn"),
  overallAdminCard: document.getElementById("overall-admin-card"),
  createHospitalForm: document.getElementById("create-hospital-form"),
  newHospName: document.getElementById("new-hosp-name"),
  newHospLevel: document.getElementById("new-hosp-level"),
  newHospAddress: document.getElementById("new-hosp-address"),
  newHospPhone: document.getElementById("new-hosp-phone"),
  newHospLat: document.getElementById("new-hosp-lat"),
  newHospLng: document.getElementById("new-hosp-lng"),
  newHospIcu: document.getElementById("new-hosp-icu"),
  newHospGeneral: document.getElementById("new-hosp-general"),
  newHospSpecialists: document.getElementById("new-hosp-specialists"),
  newHospAmbulances: document.getElementById("new-hosp-ambulances"),
  newHospFacilities: document.getElementById("new-hosp-facilities"),
  newHospNotes: document.getElementById("new-hosp-notes"),
  createHospitalBtn: document.getElementById("create-hospital-btn"),
  portalCard: document.getElementById("portal-card"),
  hospitalName: document.getElementById("assigned-hospital-name"),
  hospitalMeta: document.getElementById("assigned-hospital-meta"),
  hospitalIdBadge: document.getElementById("assigned-hospital-id"),
  updateForm: document.getElementById("resource-update-form"),
  icuInput: document.getElementById("res-icu"),
  generalInput: document.getElementById("res-general"),
  specialistsInput: document.getElementById("res-specialists"),
  ambulancesInput: document.getElementById("res-ambulances"),
  notesInput: document.getElementById("res-notes"),
  saveBtn: document.getElementById("res-save-btn"),
  messagesMeta: document.getElementById("messages-meta"),
  messagesList: document.getElementById("messages-list"),
  refreshMessagesBtn: document.getElementById("refresh-messages-btn"),
};

let toastTimer = null;

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&")
    .replace(/</g, "<")
    .replace(/>/g, ">")
    .replace(/"/g, """);
}

function showToast(msg, type = "info") {
  clearTimeout(toastTimer);
  els.toast.textContent = msg;
  els.toast.className = `toast toast-${type}`;
  toastTimer = setTimeout(() => els.toast.classList.add("hidden"), 4000);
}

function getSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

function setSession(data) {
  if (data && data.access_token) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(data));
  } else {
    sessionStorage.removeItem(SESSION_KEY);
  }
  syncView();
}

async function loadAssignedHospital() {
  const session = getSession();
  if (!session || !session.access_token || session.hospital_id == null) return;
  const res = await fetch(`${API_BASE}/api/hospitals/${session.hospital_id}`);
  if (!res.ok) throw new Error(`Could not load hospital #${session.hospital_id} (HTTP ${res.status})`);
  const h = await res.json();
  els.hospitalName.textContent = h.name;
  els.hospitalMeta.textContent = `${h.facility_level || "Facility"}${h.address ? ` • ${h.address}` : ""}`;
  els.hospitalIdBadge.textContent = `Hospital #${h.id}`;
  els.icuInput.value = h.icu_beds_available ?? 0;
  els.generalInput.value = h.general_beds_available ?? 0;
  els.specialistsInput.value = h.specialists_available ?? 0;
  els.ambulancesInput.value = h.ambulances_available ?? 0;
  els.notesInput.value = h.specialist_notes || "";
}

async function loadSubmittedMessages() {
  const session = getSession();
  if (!session || !session.access_token) return;
  els.messagesMeta.textContent = "Loading submitted messages...";
  try {
    const res = await fetch(`${API_BASE}/api/messages?limit=50`, {
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    const data = await res.json().catch(() => ([]));
    if (!res.ok) {
      if (res.status === 401) { setSession(null); return; }
      throw new Error(data.detail || `HTTP ${res.status}`);
    }
    els.messagesMeta.textContent = `${data.length} message(s) • Read-only view`;
    if (!data.length) {
      els.messagesList.innerHTML = `<p class="muted">No messages submitted yet.</p>`;
      return;
    }
    els.messagesList.innerHTML = data.map((m) => {
      const stamp = m.created_at ? new Date(m.created_at).toLocaleString() : "";
      const phonePart = m.phone ? ` • ${esc(m.phone)}` : "";
      return `<div class="card" style="background:rgba(255,255,255,0.03);padding:12px;"><strong>${esc(m.subject)}</strong><div class="muted" style="font-size:0.85rem;margin:2px 0 6px;">${esc(m.name)} (${esc(m.email)}${phonePart})${stamp ? ` • ${esc(stamp)}` : ""}</div><p style="margin:0;white-space:pre-wrap;">${esc(m.message)}</p></div>`;
    }).join("");
  } catch (err) {
    els.messagesMeta.textContent = "Unable to load messages";
    els.messagesList.innerHTML = `<p class="muted">${esc(err.message)}</p>`;
  }
}

async function syncView() {
  const session = getSession();
  const isHospitalAdmin = Boolean(session && session.access_token && session.role === "hospital_admin" && session.hospital_id != null);
  const isOverallAdmin = Boolean(session && session.access_token && session.role === "overall_admin");
  const loggedIn = isHospitalAdmin || isOverallAdmin;

  els.loginCard.classList.toggle("hidden", loggedIn);
  els.overallAdminCard.classList.toggle("hidden", !isOverallAdmin);
  els.portalCard.classList.toggle("hidden", !isHospitalAdmin);
  els.logoutBtn.classList.toggle("hidden", !loggedIn);

  if (isHospitalAdmin) {
    try { await loadAssignedHospital(); } catch (err) { showToast(err.message, "error"); }
    await loadSubmittedMessages();
  } else {
    els.messagesList.innerHTML = "";
  }
}

els.loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const username = els.emailInput.value.trim().toLowerCase();
  const password = els.passwordInput.value;
  els.loginBtn.disabled = true;
  els.loginBtn.textContent = "Signing in...";
  try {
    const body = new URLSearchParams({ username, password });
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`);

    if (data.role === "overall_admin") {
      setSession({
        access_token: data.access_token,
        role: data.role,
        hospital_id: null,
        email: username,
      });
      els.passwordInput.value = "";
      showToast("Signed in as Overall Admin.", "success");
      return;
    }

    if (data.role !== "hospital_admin" || data.hospital_id == null) {
      throw new Error("Unauthorized administrator role.");
    }

    setSession({
      access_token: data.access_token,
      role: data.role,
      hospital_id: Number(data.hospital_id),
      email: username,
    });
    els.passwordInput.value = "";
    showToast(`Signed in for Hospital #${data.hospital_id}.`, "success");
  } catch (err) {
    showToast(`Sign in failed: ${err.message}`, "error");
  } finally {
    els.loginBtn.disabled = false;
    els.loginBtn.textContent = "Sign In to Portal";
  }
});

els.createHospitalForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const session = getSession();
  if (!session || !session.access_token || session.role !== "overall_admin") {
    showToast("Only Overall Admin can add new hospitals.", "error");
    return;
  }

  const facilities = els.newHospFacilities.value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const payload = {
    name: els.newHospName.value.trim(),
    facility_level: els.newHospLevel.value.trim(),
    address: els.newHospAddress.value.trim() || null,
    phone: els.newHospPhone.value.trim() || null,
    latitude: parseFloat(els.newHospLat.value),
    longitude: parseFloat(els.newHospLng.value),
    facilities,
    icu_beds_available: Math.max(0, parseInt(els.newHospIcu.value || "0", 10)),
    general_beds_available: Math.max(0, parseInt(els.newHospGeneral.value || "0", 10)),
    specialists_available: Math.max(0, parseInt(els.newHospSpecialists.value || "0", 10)),
    ambulances_available: Math.max(0, parseInt(els.newHospAmbulances.value || "0", 10)),
    specialist_notes: els.newHospNotes.value.trim() || null,
  };

  els.createHospitalBtn.disabled = true;
  els.createHospitalBtn.textContent = "Saving...";
  try {
    const res = await fetch(`${API_BASE}/api/hospitals`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401) setSession(null);
      throw new Error(data.detail || `HTTP ${res.status}`);
    }
    els.createHospitalForm.reset();
    showToast(`Saved "${data.name}" (${Number(data.latitude).toFixed(4)}, ${Number(data.longitude).toFixed(4)}) to database.`, "success");
  } catch (err) {
    showToast(`Could not add hospital: ${err.message}`, "error");
  } finally {
    els.createHospitalBtn.disabled = false;
    els.createHospitalBtn.textContent = "Save Hospital to Database";
  }
});

els.updateForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const session = getSession();
  if (!session || !session.access_token || session.hospital_id == null) {
    showToast("Please sign in first.", "error");
    return;
  }
  const payload = {
    icu_beds_available: Math.max(0, parseInt(els.icuInput.value, 10)),
    general_beds_available: Math.max(0, parseInt(els.generalInput.value, 10)),
    specialists_available: Math.max(0, parseInt(els.specialistsInput.value, 10)),
    ambulances_available: Math.max(0, parseInt(els.ambulancesInput.value, 10)),
    specialist_notes: els.notesInput.value.trim(),
  };
  els.saveBtn.disabled = true;
  els.saveBtn.textContent = "Saving...";
  try {
    const res = await fetch(`${API_BASE}/api/hospitals/${session.hospital_id}/resources`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401) setSession(null);
      throw new Error(data.detail || `HTTP ${res.status}`);
    }
    await loadAssignedHospital();
    showToast("Hospital resources updated and broadcast live.", "success");
  } catch (err) {
    showToast(`Update failed: ${err.message}`, "error");
  } finally {
    els.saveBtn.disabled = false;
    els.saveBtn.textContent = "Save & Broadcast Resources";
  }
});

els.refreshMessagesBtn.addEventListener("click", loadSubmittedMessages);

els.logoutBtn.addEventListener("click", () => {
  setSession(null);
  showToast("Signed out.", "info");
});

syncView();
