import { CITY_COORDS } from '../config.js';
import { el } from '../state.js';
import { clean, escapeHTML } from '../utils.js';
import { getFilteredAlumni } from './directory.js';

let mapInstance = null;
let mapMarkersLayer = null;

export async function resolveCityCoords(cityName) {
  const key = cityName.trim().toLowerCase();
  if (CITY_COORDS[key]) return CITY_COORDS[key];

  const cacheKey = `geo_${key}`;
  try {
    const cached = localStorage.getItem(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch {}

  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(cityName)}`);
    const data = await res.json();
    if (data && data[0]) {
      const coords = [parseFloat(data[0].lat), parseFloat(data[0].lon)];
      try { localStorage.setItem(cacheKey, JSON.stringify(coords)); } catch {}
      return coords;
    }
  } catch {}
  return null;
}

export async function renderAlumniMap() {
  if (!window.L) {
    el.mapUnmappedNote.textContent = 'Map library failed to load. Check your network connection.';
    return;
  }

  if (!mapInstance) {
    mapInstance = L.map('alumniMap').setView([22.5, 79.0], 4);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18
    }).addTo(mapInstance);
    mapMarkersLayer = L.layerGroup().addTo(mapInstance);
  }

  mapMarkersLayer.clearLayers();

  const visibleAlumni = getFilteredAlumni();
  const cityGroups = new Map();
  let unmappedCount = 0;

  for (const person of visibleAlumni) {
    const rawCity = clean(person.city);
    if (!rawCity) {
      unmappedCount++;
      continue;
    }
    const normKey = rawCity.toLowerCase();
    if (!cityGroups.has(normKey)) {
      cityGroups.set(normKey, { label: rawCity, members: [] });
    }
    cityGroups.get(normKey).members.push(person);
  }

  for (const [, group] of cityGroups) {
    const coords = await resolveCityCoords(group.label);
    if (!coords) continue;

    const count = group.members.length;
    const size = count >= 10 ? 38 : count >= 3 ? 32 : 26;

    const icon = L.divIcon({
      className: '',
      html: `<div class="city-cluster-pin" style="width:${size}px;height:${size}px;">${count}</div>`,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2]
    });

    const popupHTML = `
      <div style="min-width:200px; font-family:inherit;">
        <strong style="font-size:14px; color:#7f1d1d;">📍 ${escapeHTML(group.label)} (${count})</strong>
        <div class="city-popup-list">
          ${group.members.map(m => `
            <div class="city-popup-item">
              <div style="font-weight:600; color:#0f172a;">
                <a href="#" data-view-profile="${escapeHTML(m.id)}" style="color:#0f172a; text-decoration:underline;">${escapeHTML(m.name)}</a>
                <span style="font-weight:400; color:#64748b;">(${escapeHTML(m.batch || '')})</span>
              </div>
              <div style="color:#475569; font-size:11.5px;">${escapeHTML([m.role, m.company].filter(Boolean).join(' • '))}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    const marker = L.marker(coords, { icon }).bindPopup(popupHTML, { closeButton: true });
    marker.on('mouseover', function () { this.openPopup(); });
    marker.on('click', function () { this.openPopup(); });
    marker.addTo(mapMarkersLayer);
  }

  el.mapUnmappedNote.textContent = unmappedCount > 0
    ? `${unmappedCount} alumni in the current view haven't added their city yet.`
    : '';

  setTimeout(() => mapInstance.invalidateSize(), 100);
}
