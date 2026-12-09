const API_BASE = "https://emhrl.onrender.com";
const WS_BASE = "wss://emhrl.onrender.com";

const state = {
  hospitals: [],
  reconnectTimer: null,
};

const els = {
  wsStatus: document.getElementById("ws-status"),
  totalHospitals: document.getElementById("total-hospitals") || document.getElementById("result-count"),
  totalIcu: document.getElementById("total-icu"),
  totalGeneral: document.getElementById("total-general"),
  totalSpecialists: document.getElementById("total-specialists"),
  totalAmbulances: document.getElementById("total-ambulances"),
  hospitalList:
    document.getElementById("dashboard-hospital-list") ||
    document.getElementById("hospital-list") ||
    document.getElementById("hospitals-tbody"),
};

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatCoords(h) {
  if (typeof h.latitude === "number" && typeof h.longitude === "number") {
    return `${h.latitude.toFixed(4)}, ${h.longitude.toFixed(4)}`;
  }
  return "Coordinates N/A";
}

function formatFacilities(h) {
  if (Array.isArray(h.facilities) && h.facilities.length) {
    const base = `Facilities: ${h.facilities.join(", ")}`;
    return h.specialist_notes ? `${base} • ${h.specialist_notes}` : base;
  }
  return h.specialist_notes || "Standard emergency & inpatient care";
}

function renderSummary(hospitals) {
  if (els.totalHospitals) {
    els.totalHospitals.textContent = String(hospitals.length);
  }
  const sums = hospitals.reduce(
    (acc, h) => {
      acc.icu += Number(h.icu_beds_available ?? 0);
      acc.general += Number(h.general_beds_available ?? 0);
      acc.specialists += Number(h.specialists_available ?? 0);
      acc.ambulances += Number(h.ambulances_available ?? 0);
      return acc;
    },
    { icu: 0, general: 0, specialists: 0, ambulances: 0 }
  );

  if (els.totalIcu) els.totalIcu.textContent = String(sums.icu);
  if (els.totalGeneral) els.totalGeneral.textContent = String(sums.general);
  if (els.totalSpecialists) els.totalSpecialists.textContent = String(sums.specialists);
  if (els.totalAmbulances) els.totalAmbulances.textContent = String(sums.ambulances);
}

function renderDashboardHospitals(hospitals) {
  if (!els.hospitalList) return;
  const isTableBody = els.hospitalList.tagName === "TBODY";

  if (!hospitals.length) {
    els.hospitalList.innerHTML = isTableBody
      ? `<tr><td colspan="6" class="muted">No hospitals found.</td></tr>`
      : `<div class="card"><p class="muted">No hospitals found.</p></div>`;
    return;
  }

  els.hospitalList.innerHTML = hospitals
    .map((h) => {
      const coords = formatCoords(h);
      const facilitiesText = formatFacilities(h);
      const level = h.facility_level || "Facility";
      const address = h.address ? ` • ${h.address}` : "";

      if (isTableBody) {
        return `
          <tr>
            <td>
              <strong>${escapeHtml(h.name)}</strong>
              <div class="muted" style="font-size:0.85rem;">${escapeHtml(level)}${escapeHtml(address)}</div>
              <div class="muted" style="font-size:0.82rem;">${escapeHtml(facilitiesText)}</div>
            </td>
            <td><code>${escapeHtml(coords)}</code></td>
            <td>${Number(h.icu_beds_available ?? 0)}</td>
            <td>${Number(h.general_beds_available ?? 0)}</td>
            <td>${Number(h.specialists_available ?? 0)}</td>
            <td>${Number(h.ambulances_available ?? 0)}</td>
          </tr>
        `;
      }

      return `
        <article class="hospital-card">
          <div class="hospital-top">
            <h3 class="hospital-name">${escapeHtml(h.name)}</h3>
            <span class="badge badge-muted">${escapeHtml(level)}</span>
          </div>
          <div class="hospital-sub">
            ${escapeHtml(level)}${escapeHtml(address)} • <span>${escapeHtml(coords)}</span>
          </div>
          <div class="metrics">
            <div class="metric"><strong>${Number(h.icu_beds_available ?? 0)}</strong><span>ICU Beds</span></div>
            <div class="metric"><strong>${Number(h.general_beds_available ?? 0)}</strong><span>Gen Beds</span></div>
            <div class="metric"><strong>${Number(h.specialists_available ?? 0)}</strong><span>Specialists</span></div>
            <div class="metric"><strong>${Number(h.ambulances_available ?? 0)}</strong><span>Ambulances</span></div>
          </div>
          <div class="notes-line">${escapeHtml(facilitiesText)}</div>
        </article>
      `;
    })
    .join("");
}

async function fetchAllHospitals() {
  try {
    const res = await fetch(`${API_BASE}/api/hospitals`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    state.hospitals = Array.isArray(data) ? data : [];
    renderSummary(state.hospitals);
    renderDashboardHospitals(state.hospitals);
  } catch (err) {
    if (els.hospitalList) {
      const isTableBody = els.hospitalList.tagName === "TBODY";
      els.hospitalList.innerHTML = isTableBody
        ? `<tr><td colspan="6" class="muted">Failed to load hospitals (${escapeHtml(err.message)}).</td></tr>`
        : `<div class="card"><p class="muted">Failed to load hospitals (${escapeHtml(err.message)}).</p></div>`;
    }
  }
}

function connectWebSocket() {
  clearTimeout(state.reconnectTimer);
  const ws = new WebSocket(`${WS_BASE}/ws/resources`);

  ws.onopen = () => {
    if (els.wsStatus) {
      els.wsStatus.textContent = "WebSocket: Live";
      els.wsStatus.className = "badge badge-ok";
    }
  };

  ws.onmessage = () => {
    fetchAllHospitals();
  };

  ws.onclose = () => {
    if (els.wsStatus) {
      els.wsStatus.textContent = "WebSocket: Reconnecting...";
      els.wsStatus.className = "badge badge-warn";
    }
    state.reconnectTimer = setTimeout(connectWebSocket, 4000);
  };

  ws.onerror = () => {
    ws.close();
  };
}

fetchAllHospitals();
connectWebSocket();
