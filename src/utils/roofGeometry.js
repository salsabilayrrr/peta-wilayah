/**
 * Menghitung geometri atap realistis (sisi terang, sisi teduh, jurai/lipatan atap,
 * dan garis bubungan) langsung dari polygon GeoJSON asli setiap bangunan.
 * Tidak menggeser atau mengubah koordinat bangunan sedikit pun.
 */

const PALETTES = {
  brick: { light: '#C86D51', mid: '#B55D43', dark: '#8F432E', ridge: '#5C281A' },
  brown: { light: '#A6704E', mid: '#8C583A', dark: '#6B4027', ridge: '#452715' },
  gray: { light: '#959DA8', mid: '#7D8590', dark: '#5E6570', ridge: '#3B4048' },
  zinc: { light: '#BCC4CE', mid: '#A3ACB8', dark: '#828B96', ridge: '#525A63' },
  mosque: { light: '#3BA193', mid: '#2D8A7E', dark: '#1E665D', ridge: '#11423C' },
  public: { light: '#D6C9B8', mid: '#C2B29D', dark: '#9E8D78', ridge: '#5C4F40' },
};

function hashId(str) {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function pickRoofPalette(feature) {
  const p = feature.properties || {};
  const jenis = (p.jenis_bangunan || '').toLowerCase();
  const nama = (p.nama_osm || '').toLowerCase();

  if (jenis.includes('musholla') || jenis.includes('masjid') || nama.includes('mushol')) {
    return PALETTES.mosque;
  }
  if (jenis.includes('gedung rw') || jenis.includes('fasilitas') || nama.includes('stasiun') || nama.includes('sekolah')) {
    return PALETTES.public;
  }
  if (jenis.includes('tambahan')) {
    return PALETTES.zinc;
  }
  if (jenis.includes('usaha')) {
    return PALETTES.gray;
  }
  const keys = ['brick', 'brown', 'brick', 'gray', 'brown'];
  return PALETTES[keys[hashId(p.id || '0') % keys.length]];
}

function distSq(a, b) {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  return dx * dx + dy * dy;
}

function lerp(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/**
 * Menghasilkan sub-polygon sisi atap (terang/teduh/kiri/kanan) dan garis lipatan/bubungan
 * untuk seluruh bangunan berdasarkan polygon GeoJSON masing-masing.
 */
export function buildRoofDetailsGeoJson(buildings) {
  const shadedFacets = [];
  const lightFacets = [];
  const foldLines = [];

  for (const b of buildings) {
    const ring = b.geometry?.coordinates?.[0];
    if (!ring || ring.length < 4) continue;
    const pts = ring.slice(0, -1);
    const palette = pickRoofPalette(b);
    const p = b.properties || {};
    const isPelana = hashId(p.id || '0') % 3 === 1;

    if (pts.length === 4) {
      // Orientasikan berdasarkan sisi terpanjang
      const d01 = distSq(pts[0], pts[1]);
      const d12 = distSq(pts[1], pts[2]);
      let a0, a1, a2, a3;
      if (d01 >= d12) {
        [a0, a1, a2, a3] = pts;
      } else {
        [a0, a1, a2, a3] = [pts[1], pts[2], pts[3], pts[0]];
      }

      const inset = isPelana ? 0.02 : 0.24;
      const midStart = lerp(a0, a3, 0.5);
      const midEnd = lerp(a1, a2, 0.5);
      const r1 = lerp(midStart, midEnd, inset);
      const r2 = lerp(midStart, midEnd, 1 - inset);

      // Sisi atap 1 (lebih terang) & Sisi atap 2 (lebih teduh)
      const poly1 = [a0, a1, r2, r1, a0];
      const poly2 = [r1, r2, a2, a3, r1];

      // Pastikan sisi utara/barat lebih terang, sisi selatan/timur lebih teduh
      const cy1 = (a0[1] + a1[1]) / 2;
      const cy2 = (a2[1] + a3[1]) / 2;
      const [brightPoly, darkPoly] = cy1 >= cy2 ? [poly1, poly2] : [poly2, poly1];

      lightFacets.push({
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [brightPoly] },
        properties: { id: p.id, fill: palette.light },
      });
      shadedFacets.push({
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [darkPoly] },
        properties: { id: p.id, fill: palette.dark },
      });

      // Garis bubungan + garis jurai/lipatan sudut atap
      foldLines.push({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: [r1, r2] },
        properties: { id: p.id, color: palette.ridge, weight: 1.8 },
      });
      if (!isPelana) {
        for (const [corner, ridgePt] of [
          [a0, r1],
          [a3, r1],
          [a1, r2],
          [a2, r2],
        ]) {
          foldLines.push({
            type: 'Feature',
            geometry: { type: 'LineString', coordinates: [corner, ridgePt] },
            properties: { id: p.id, color: palette.ridge, weight: 1.0 },
          });
        }
      }
    } else {
      // Bangunan berbentuk L atau multi-sudut: hitung sumbu bounding box + lipatan
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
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
      const line =
        dx >= dy
          ? [[minX + dx * 0.18, cy], [maxX - dx * 0.18, cy]]
          : [[cx, minY + dy * 0.18], [cx, maxY - dy * 0.18]];
      foldLines.push({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: line },
        properties: { id: p.id, color: palette.ridge, weight: 1.6 },
      });
    }
  }

  return {
    lightFacets: { type: 'FeatureCollection', features: lightFacets },
    shadedFacets: { type: 'FeatureCollection', features: shadedFacets },
    foldLines: { type: 'FeatureCollection', features: foldLines },
  };
}

