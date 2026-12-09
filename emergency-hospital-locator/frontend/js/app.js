const API_BASE = "https://emhrl.onrender.com";
const WS_BASE = "wss://emhrl.onrender.com";

const state = {
  hospitals: [],
  selectedId: null,
  pulsingIds: new Set(),
  markers: new Map(),
  radiusCircle: null,
  originMarker: null,
  toastTimer: null,
};

const els = {
  form: document.getElementById("filter-form"),
  submitBtn: document.querySelector("#filter-form button[type='submit']"),
  lat: document.getElementById("lat"),
  lon: document.getElementById("lon"),
  radius: document.getElementById("radius-km"),
  radiusLabel: document.getElementById("radius-label"),
  minIcu: document.getElementById("min-icu"),
  minGeneral: document.getElementById("min-general"),
  minSpecialists: document.getElementById("min-specialists"),
  minAmbulances: document.getElementById("min-ambulances"),
  locateBtn: document.getElementById("locate-btn"),
  wsStatus: document.getElementById("ws-status"),
  resultCount: document.getElementById("result-count"),
  queryMeta: document.getElementById("query-meta"),
  hospitalList: document.getElementById("hospital-list"),
};

const toastEl = document.createElement("div");
toastEl.className = "toast hidden";
toastEl.setAttribute("role", "status");
els.form.parentElement.insertBefore(toastEl, els.form);

const resultsHeader = document.querySelector(".results-header");
const fitBtn = document.createElement("button");
fitBtn.type = "button";
fitBtn.className = "btn btn-secondary btn-sm";
fitBtn.textContent = "Fit Map";
const actionsWrap = document.createElement("div");
actionsWrap.className = "results-actions";
actionsWrap.appendChild(els.queryMeta);
actionsWrap.appendChild(fitBtn);
resultsHeader.appendChild(actionsWrap);

function showToast(message, type = "info", durationMs = 3500) {
  clearTimeout(state.toastTimer);
  toastEl.textContent = message;
  toastEl.className = `toast toast-${type}`;
  state.toastTimer = setTimeout(() => {
    toastEl.classList.add("hidden");
  }, durationMs);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatRelativeTime(isoString) {
  if (!isoString) return "";
  const ts = Date.parse(isoString);
  if (Number.isNaN(ts)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 15) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

const map = L.map("map").setView([parseFloat(els.lat.value), parseFloat(els.lon.value)], 11);
L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", {
  maxZoom: 19,
  attribution: "Tiles © Esri",
}).addTo(map);
setTimeout(() => map.invalidateSize(), 200);
window.addEventListener("resize", () => map.invalidateSize());

function getFilters() {
  return {
    lat: parseFloat(els.lat.value),
    lon: parseFloat(els.lon.value),
    radius_km: parseFloat(els.radius.value),
    min_icu_beds: Math.max(0, parseInt(els.minIcu.value || "0", 10)),
    min_general_beds: Math.max(0, parseInt(els.minGeneral.value || "0", 10)),
    min_specialists: Math.max(0, parseInt(els.minSpecialists.value || "0", 10)),
    min_ambulances: Math.max(0, parseInt(els.minAmbulances.value || "0", 10)),
  };
}

function updateOriginOverlay(lat, lon, radiusKm) {
  if (state.originMarker) {
    state.originMarker.setLatLng([lat, lon]);
  } else {
    state.originMarker = L.circleMarker([lat, lon], {
      radius: 7,
      color: "#ffffff",
      weight: 2,
      fillColor: "#2563eb",
      fillOpacity: 1,
    })
      .bindPopup("Your Search Origin")
      .addTo(map);
  }

  const radiusMeters = radiusKm * 1000;
  if (state.radiusCircle) {
    state.radiusCircle.setLatLng([lat, lon]).setRadius(radiusMeters);
  } else {
    state.radiusCircle = L.circle([lat, lon], {
      radius: radiusMeters,
      color: "#ef4444",
      weight: 1.5,
      fillColor: "#ef4444",
      fillOpacity: 0.06,
    }).addTo(map);
  }
}

function fitMapToResults() {
  const points = [];
  if (state.originMarker) points.push(state.originMarker.getLatLng());
  state.markers.forEach((m) => points.push(m.getLatLng()));
  if (points.length > 1) {
    map.fitBounds(L.latLngBounds(points).pad(0.15));
  } else if (state.radiusCircle) {
    map.fitBounds(state.radiusCircle.getBounds(), { maxZoom: 13 });
  }
}

function renderMapMarkers(hospitals) {
  state.markers.forEach((marker) => map.removeLayer(marker));
  state.markers.clear();

  hospitals.forEach((h) => {
    if (typeof h.latitude !== "number" || typeof h.longitude !== "number") return;
    const hasIcu = (h.icu_beds_available ?? 0) > 0;
    const marker = L.circleMarker([h.latitude, h.longitude], {
      radius: 9,
      color: "#ffffff",
      weight: 2,
      fillColor: hasIcu ? "#22c55e" : "#f59e0b",
      fillOpacity: 0.95,
    })
      .bindPopup(
        `<strong>${escapeHtml(h.name)}</strong> (${escapeHtml(h.facility_level || "Facility")})<br/>` +
          `Coords: ${Number(h.latitude).toFixed(4)}, ${Number(h.longitude).toFixed(4)}<br/>` +
          `Distance: <strong>${Number(h.distance_km).toFixed(2)} km</strong><br/>` +
          `ICU: ${h.icu_beds_available} | General: ${h.general_beds_available} | Ambulances: ${h.ambulances_available}<br/>` +
          `${h.specialist_notes ? `Facilities/Notes: ${escapeHtml(h.specialist_notes)}<br/>` : ""}` +
          `Phone: ${escapeHtml(h.phone || "N/A")}`
      )
      .on("click", () => focusHospital(h.id, false))
      .addTo(map);

    state.markers.set(h.id, marker);
  });
}

function metricClass(val) {
  return Number(val) > 0 ? "metric avail-ok" : "metric avail-zero";
}

function renderHospitalList(hospitals) {
  els.resultCount.textContent = String(hospitals.length);
  els.hospitalList.innerHTML = "";

  if (!hospitals.length) {
    els.hospitalList.innerHTML = `<div class="card"><p class="muted">No hospitals matched your filters in this radius. Try expanding the radius or lowering minimum bed counts.</p></div>`;
    return;
  }

  hospitals.forEach((h) => {
    const card = document.createElement("article");
    const isPulsing = state.pulsingIds.has(h.id);
    card.className = `hospital-card ${state.selectedId === h.id ? "active" : ""} ${isPulsing ? "pulse" : ""}`;
    card.dataset.id = h.id;

    const updatedLabel = formatRelativeTime(h.last_updated_at);
    const coordsText = `${Number(h.latitude).toFixed(4)}, ${Number(h.longitude).toFixed(4)}`;
    const directionsUrl = `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${encodeURIComponent(
      `${els.lat.value},${els.lon.value};${h.latitude},${h.longitude}`
    )}`;
    const phoneHref = h.phone ? `tel:${h.phone.replace(/[^+\d]/g, "")}` : null;

    card.innerHTML = `
      <div class="hospital-top">
        <h3 class="hospital-name">${escapeHtml(h.name)}</h3>
        <span class="distance-pill">${Number(h.distance_km).toFixed(1)} km</span>
      </div>
      <div class="hospital-sub">${escapeHtml(h.facility_level || "")}${h.address ? ` • ${escapeHtml(h.address)}` : ""} • <span>${escapeHtml(coordsText)}</span></div>
      <div class="metrics">
        <div class="${metricClass(h.icu_beds_available)}"><strong>${h.icu_beds_available}</strong><span>ICU Beds</span></div>
        <div class="${metricClass(h.general_beds_available)}"><strong>${h.general_beds_available}</strong><span>Gen Beds</span></div>
        <div class="${metricClass(h.specialists_available)}"><strong>${h.specialists_available}</strong><span>Specialists</span></div>
        <div class="${metricClass(h.ambulances_available)}"><strong>${h.ambulances_available}</strong><span>Ambulances</span></div>
      </div>
      ${h.specialist_notes ? `<div class="notes-line">${escapeHtml(h.specialist_notes)}</div>` : ""}
      <div class="card-footer">
        <span>${updatedLabel ? `Updated ${updatedLabel}` : escapeHtml(h.phone || "")}</span>
        <div class="card-actions">
          ${phoneHref ? `<a class="btn btn-secondary btn-sm" href="${phoneHref}" onclick="event.stopPropagation()">Call</a>` : ""}
          <a class="btn btn-secondary btn-sm" href="${directionsUrl}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Route</a>
        </div>
      </div>
    `;

    card.addEventListener("click", () => focusHospital(h.id, true));
    els.hospitalList.appendChild(card);
  });
}

function focusHospital(id, panMap = true) {
  state.selectedId = id;
  document.querySelectorAll(".hospital-card").forEach((el) => {
    el.classList.toggle("active", Number(el.dataset.id) === Number(id));
  });

  const marker = state.markers.get(id);
  if (marker) {
    if (panMap) {
      map.setView(marker.getLatLng(), Math.max(map.getZoom(), 12));
    }
    marker.openPopup();
  }
}

async function fetchNearbyHospitals({ silent = false, fitAfter = false } = {}) {
  const f = getFilters();
  if (Number.isNaN(f.lat) || Number.isNaN(f.lon)) {
    showToast("Enter valid latitude and longitude coordinates.", "error");
    return;
  }

  const params = new URLSearchParams({
    lat: f.lat,
    lon: f.lon,
    radius_km: f.radius_km,
    min_icu_beds: f.min_icu_beds,
    min_general_beds: f.min_general_beds,
    min_specialists: f.min_specialists,
    min_ambulances: f.min_ambulances,
  });

  if (!silent && els.submitBtn) {
    els.submitBtn.disabled = true;
    els.submitBtn.textContent = "Searching...";
  }

  try {
    const start = performance.now();
    const res = await fetch(`${API_BASE}/api/hospitals/nearby?${params.toString()}`);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    const elapsed = Math.round(performance.now() - start);

    state.hospitals = data;
    els.queryMeta.textContent = `${elapsed} ms`;

    updateOriginOverlay(f.lat, f.lon, f.radius_km);
    renderMapMarkers(data);
    renderHospitalList(data);
    if (fitAfter) fitMapToResults();
  } catch (err) {
    showToast(`Could not load hospitals (${err.message}).`, "error");
  } finally {
    if (els.submitBtn) {
      els.submitBtn.disabled = false;
      els.submitBtn.textContent = "Find Nearby Hospitals";
    }
  }
}

function connectWebSocket() {
  const ws = new WebSocket(`${WS_BASE}/ws/resources`);

  ws.onopen = () => {
    els.wsStatus.textContent = "WebSocket: Live";
    els.wsStatus.className = "badge badge-ok";
  };

  ws.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data);
      const changedId = msg?.hospital_id ?? msg?.id ?? msg?.data?.id;
      if (changedId != null) {
        const numId = Number(changedId);
        state.pulsingIds.add(numId);
        setTimeout(() => state.pulsingIds.delete(numId), 1800);
      }
    } catch (_) {
      // Non-JSON broadcast ping is fine; still refresh list
    }
    fetchNearbyHospitals({ silent: true });
  };

  ws.onclose = () => {
    els.wsStatus.textContent = "WebSocket: Reconnecting...";
    els.wsStatus.className = "badge badge-warn";
    setTimeout(connectWebSocket, 4000);
  };

  ws.onerror = () => {
    ws.close();
  };
}

els.radius.addEventListener("input", () => {
  els.radiusLabel.textContent = `${els.radius.value} km`;
  const lat = parseFloat(els.lat.value);
  const lon = parseFloat(els.lon.value);
  if (!Number.isNaN(lat) && !Number.isNaN(lon)) {
    updateOriginOverlay(lat, lon, parseFloat(els.radius.value));
  }
});

els.form.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = getFilters();
  if (!Number.isNaN(f.lat) && !Number.isNaN(f.lon)) {
    map.setView([f.lat, f.lon], 11);
  }
  fetchNearbyHospitals({ fitAfter: true });
});

fitBtn.addEventListener("click", fitMapToResults);

els.locateBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    showToast("Geolocation is not supported by this browser.", "warn");
    return;
  }
  els.locateBtn.disabled = true;
  els.locateBtn.textContent = "Locating...";
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      els.lat.value = pos.coords.latitude.toFixed(6);
      els.lon.value = pos.coords.longitude.toFixed(6);
      map.setView([pos.coords.latitude, pos.coords.longitude], 12);
      els.locateBtn.disabled = false;
      els.locateBtn.textContent = "Use My GPS";
      fetchNearbyHospitals({ fitAfter: true });
      showToast("Updated search coordinates from GPS.", "success");
    },
    (err) => {
      els.locateBtn.disabled = false;
      els.locateBtn.textContent = "Use My GPS";
      showToast(`GPS unavailable (${err.message}). Enter coordinates manually.`, "warn");
    },
    { enableHighAccuracy: true, timeout: 8000 }
  );
});

fetchNearbyHospitals({ fitAfter: true });
connectWebSocket();

window.addEventListener("load", () => {
  setTimeout(() => {
    map.invalidateSize(true);
    fitMapToResults();
  }, 250);
});

window.addEventListener("resize", () => {
  map.invalidateSize(false);
});
