export function downloadTextFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportBuildingsJson(buildings, annotations) {
  const payload = {
    exported_at: new Date().toISOString(),
    app: 'Peta Rumah Warga RW 06 Kuwarisan',
    buildings,
    annotations,
  };
  downloadTextFile(
    'rw06-kuwarisan-data.json',
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8'
  );
}

export function exportBuildingsGeoJson(buildings, annotations) {
  const fc = {
    type: 'FeatureCollection',
    features: [...buildings, ...annotations],
  };
  downloadTextFile(
    'rw06-kuwarisan.geojson',
    JSON.stringify(fc, null, 2),
    'application/geo+json;charset=utf-8'
  );
}

export function exportBuildingsCsv(buildings) {
  const headers = [
    'id',
    'nama_pemilik',
    'nama_penghuni',
    'rt',
    'rw',
    'dusun',
    'blok',
    'jenis_bangunan',
    'status_verifikasi',
    'sumber_data',
    'lat',
    'lon',
    'keterangan',
  ];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [
    headers.join(','),
    ...buildings.map((f) =>
      headers.map((h) => esc(f.properties?.[h])).join(',')
    ),
  ];
  downloadTextFile(
    'rw06-kuwarisan-pendataan.csv',
    '\uFEFF' + rows.join('\n'),
    'text/csv;charset=utf-8'
  );
}

