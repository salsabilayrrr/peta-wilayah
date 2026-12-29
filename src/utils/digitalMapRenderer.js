/**
 * Utilitas visualisasi Mode Denah Digital untuk Peta Rumah Warga RW 06 Kuwarisan.
 * Seluruh posisi, polygon, dan nama bangunan asli dipertahankan 100%.
 */

const ROOF_PATTERNS = [
  'url(#roof-tile-brick)',
  'url(#roof-tile-brown)',
  'url(#roof-tile-brick)',
  'url(#roof-tile-gray)',
  'url(#roof-tile-brown)',
  'url(#roof-zinc)',
];

function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

/**
 * Menentukan style bangunan pada mode Denah Digital berdasarkan jenis bangunan.
 */
export function renderBuilding(feature, { isSelected, isVisible, outlineColor, isUnclear }) {
  const p = feature.properties || {};
  const jenis = (p.jenis_bangunan || '').toLowerCase();
  const namaOsm = (p.nama_osm || '').toLowerCase();
  const typeKey =
    jenis.includes('musholla') || jenis.includes('masjid') || namaOsm.includes('mushol') || namaOsm.includes('masjid')
      ? 'mushola'
      : jenis.includes('makam') || jenis.includes('pemakaman') || namaOsm.includes('makam')
      ? 'makam'
      : jenis.includes('gedung rw') || jenis.includes('fasilitas') || namaOsm.includes('stasiun') || namaOsm.includes('sekolah')
      ? 'fasilitas_umum'
      : 'rumah';

  if (typeKey === 'mushola') {
    return renderMosque({ isSelected, isVisible, outlineColor });
  }
  if (typeKey === 'makam') {
    return renderCemetery({ isSelected, isVisible, outlineColor });
  }
  if (typeKey === 'fasilitas_umum') {
    return renderPublicBuilding({ isSelected, isVisible, outlineColor });
  }
  return renderHouse(feature, { isSelected, isVisible, outlineColor, isUnclear });
}

function renderMosque({ isSelected, isVisible, outlineColor }) {
  return {
    color: isSelected ? '#1D4ED8' : '#115E59',
    weight: isSelected ? 3 : 2,
    fillColor: '#2D8A7E',
    fillOpacity: isVisible ? 0.92 : 0.15,
    opacity: isVisible ? 1 : 0.2,
  };
}

function renderCemetery({ isSelected, isVisible }) {
  return {
    color: isSelected ? '#1D4ED8' : '#6B7D5C',
    weight: isSelected ? 2.5 : 1.5,
    dashArray: '4 3',
    fillColor: 'url(#cemetery-pattern)',
    fillOpacity: isVisible ? 0.95 : 0.15,
    opacity: isVisible ? 1 : 0.2,
  };
}

function renderPublicBuilding({ isSelected, isVisible, outlineColor }) {
  return {
    color: isSelected ? '#1D4ED8' : outlineColor || '#475569',
    weight: isSelected ? 3 : 2,
    fillColor: '#C8B9A6',
    fillOpacity: isVisible ? 0.92 : 0.15,
    opacity: isVisible ? 1 : 0.2,
  };
}

function renderHouse(feature, { isSelected, isVisible, outlineColor, isUnclear }) {
  const p = feature.properties || {};
  const jenis = (p.jenis_bangunan || '').toLowerCase();

  let fillPattern = ROOF_PATTERNS[hashString(p.id || '0') % ROOF_PATTERNS.length];
  if (jenis.includes('tambahan')) {
    fillPattern = 'url(#roof-zinc)';
  } else if (jenis.includes('usaha')) {
    fillPattern = 'url(#roof-tile-gray)';
  }

  return {
    color: isSelected ? '#1D4ED8' : outlineColor || '#3F3A34',
    weight: isSelected ? 3 : 1.4,
    fillColor: fillPattern,
    fillOpacity: isVisible ? 0.95 : 0.14,
    opacity: isVisible ? 1 : 0.2,
    dashArray: isUnclear ? '4 3' : undefined,
  };
}

/**
 * Menghitung garis bubungan atap (roof ridge line) mengikuti sumbu terpanjang
 * dari setiap polygon bangunan asli tanpa menggeser koordinat.
 */
export function computeRoofRidgeLines(buildings) {
  const features = [];
  for (const b of buildings) {
    const ring = b.geometry?.coordinates?.[0];
    if (!ring || ring.length < 4) continue;
    const pts = ring.slice(0, -1);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [x, y] of pts) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const dx = maxX - minX;
    const dy = maxY - minY;
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    const lineCoords =
      dx >= dy
        ? [
            [minX + dx * 0.22, cy],
            [maxX - dx * 0.22, cy],
          ]
        : [
            [cx, minY + dy * 0.22],
            [cx, maxY - dy * 0.22],
          ];

    features.push({
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: lineCoords },
      properties: { id: b.properties.id },
    });
  }
  return { type: 'FeatureCollection', features };
}

/**
 * Menghitung bayangan tipis bangunan pada arah tenggara untuk perspektif top-down.
 */
export function computeBuildingShadows(buildings) {
  const dx = 0.000014;
  const dy = -0.000014;
  const features = buildings.map((b) => ({
    type: 'Feature',
    geometry: {
      type: b.geometry.type,
      coordinates: b.geometry.coordinates.map((ring) =>
        ring.map(([x, y]) => [x + dx, y + dy])
      ),
    },
    properties: { id: b.properties.id },
  }));
  return { type: 'FeatureCollection', features };
}

/**
 * Style jaringan jalan & gang pada mode Denah Digital.
 */
export function getRoadDigitalStyle(feature) {
  const hw = feature.properties?.highway || '';
  if (hw === 'primary' || hw === 'trunk') {
    return { color: '#78716C', weight: 7, opacity: 0.95 };
  }
  if (hw === 'secondary' || hw === 'tertiary') {
    return { color: '#94A3B8', weight: 5, opacity: 0.95 };
  }
  if (hw === 'footway' || hw === 'path' || hw === 'track') {
    return { color: '#B09D82', weight: 2.2, dashArray: '4 3', opacity: 0.9 };
  }
  return { color: '#A8B0BA', weight: 3.4, opacity: 0.95 };
}

