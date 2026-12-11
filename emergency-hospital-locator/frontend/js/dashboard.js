const API_BASE = "https://emhrl.onrender.com";
const WS_BASE = "wss://emhrl.onrender.com";
const DEFAULT_LAT = -1.5177;
const DEFAULT_LON = 37.2634;
const RADIUS_KM = 500;
const state = { hospitals: [], reconnectTimer: null };
const byId = (id) => document.getElementById(id);
const els = {
  wsStatus: byId("dash-ws-status"), meta: byId("dash-meta"), refreshBtn: byId("dash-refresh-btn"),
  totalHospitals: byId("stat-hospitals"), totalIcu: byId("stat-icu"), totalGeneral: byId("stat-general"),
  totalSpecialists: byId("stat-specialists"), totalAmbulances: byId("stat-ambulances"), tableBody: byId("dash-table-body"),
};
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function renderSummary(hospitals) {
  const s = hospitals.reduce((a, h) => {
    a.icu += Number(h.icu_beds_available ?? 0); a.gen += Number(h.general_beds_available ?? 0);
    a.spec += Number(h.specialists_available ?? 0); a.amb += Number(h.ambulances_available ?? 0); return a;
  }, { icu: 0, gen: 0, spec: 0, amb: 0 });
  if (els.totalHospitals) els.totalHospitals.textContent = String(hospitals.length);
  if (els.totalIcu) els.totalIcu.textContent = String(s.icu);
  if (els.totalGeneral) els.totalGeneral.textContent = String(s.gen);
  if (els.totalSpecialists) els.totalSpecialists.textContent = String(s.spec);
  if (els.totalAmbulances) els.totalAmbulances.textContent = String(s.amb);
  if (els.meta) els.meta.textContent = `Aggregating ${hospitals.length} facilities within ${RADIUS_KM} km...`;
}
function renderTable(hospitals) {
  if (!els.tableBody) return;
  if (!hospitals.length) {
    els.tableBody.innerHTML = '<tr><td colspan="7" style="padding:12px;" class="muted">No hospitals found.</td></tr>';
    return;
  }
  els.tableBody.innerHTML = hospitals.map((h) => {
    const dist = typeof h.distance_km === "number" ? `${h.distance_km.toFixed(1)} km` : "—";
    const coords = (typeof h.latitude === "number" && typeof h.longitude === "number") ? `${h.latitude.toFixed(4)}, ${h.longitude.toFixed(4)}` : "N/A";
    const notes = h.specialist_notes || "Standard emergency & inpatient care";
    return `<tr style="border-bottom:1px solid rgba(255,255,255,0.08);"><td style="padding:10px;"><strong>${esc(h.name)}</strong><div class="muted" style="font-size:0.85rem;">${esc(h.facility_level || "Facility")}${h.address ? " • " + esc(h.address) : ""}</div><div class="muted" style="font-size:0.82rem;">${esc(notes)}</div><div class="muted" style="font-size:0.78rem;"><code>${esc(coords)}</code></div></td><td style="padding:10px;">${esc(dist)}</td><td style="padding:10px;">${Number(h.icu_beds_available ?? 0)}</td><td style="padding:10px;">${Number(h.general_beds_available ?? 0)}</td><td style="padding:10px;">${Number(h.specialists_available ?? 0)}</td><td style="padding:10px;">${Number(h.ambulances_available ?? 0)}</td><td style="padding:10px;"><a href="./index.html?hospital=${encodeURIComponent(h.id)}" class="btn btn-secondary btn-sm">View</a></td></tr>`;
  }).join("");
}
async function fetchAllHospitals() {
  const nearby = `${API_BASE}/api/hospitals/nearby?lat=${DEFAULT_LAT}&lon=${DEFAULT_LON}&radius_km=${RADIUS_KM}`;
  try {
    let res = await fetch(nearby);
    if (!res.ok) res = await fetch(`${API_BASE}/api/hospitals`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    state.hospitals = Array.isArray(data) ? data : [];
    renderSummary(state.hospitals);
    renderTable(state.hospitals);
  } catch (err) {
    if (els.meta) els.meta.textContent = `Unable to load facilities (${err.message})`;
    if (els.tableBody) els.tableBody.innerHTML = `<tr><td colspan="7" style="padding:12px;" class="muted">Failed to load hospitals (${esc(err.message)}).</td></tr>`;
  }
}
function connectWebSocket() {
  clearTimeout(state.reconnectTimer);
  try {
    const ws = new WebSocket(`${WS_BASE}/ws/resources`);
    ws.onopen = () => { if (els.wsStatus) { els.wsStatus.textContent = "WebSocket: Live"; els.wsStatus.className = "badge badge-ok"; } };
    ws.onmessage = () => fetchAllHospitals();
    ws.onclose = () => {
      if (els.wsStatus) { els.wsStatus.textContent = "WebSocket: Reconnecting..."; els.wsStatus.className = "badge badge-warn"; }
      state.reconnectTimer = setTimeout(connectWebSocket, 4000);
    };
    ws.onerror = () => ws.close();
  } catch (_) {}
}
if (els.refreshBtn) els.refreshBtn.addEventListener("click", fetchAllHospitals);
fetchAllHospitals();
connectWebSocket();
