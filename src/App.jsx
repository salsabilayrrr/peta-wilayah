import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as turf from '@turf/turf';
import {
  Search,
  Download,
  Upload,
  Printer,
  Layers,
  Tag,
  Map as MapIcon,
  PenTool,
  RotateCcw,
} from 'lucide-react';
import initialBuildings from './data/buildings.json';
import initialRoads from './data/roads.json';
import initialWaterways from './data/waterways.json';
import initialLanduse from './data/landuse.json';
import initialAmenities from './data/amenities.json';
import initialBlocks from './data/blocks.json';
import initialLandmarks from './data/landmarks.json';
import {
  ANNOTATION_TYPES,
  DUSUN_OPTIONS,
  VERIFICATION_STATUSES,
} from './constants/mapConfig';
import {
  exportBuildingsCsv,
  exportBuildingsGeoJson,
  exportBuildingsJson,
} from './utils/exportHelpers';
import GisMap from './components/GisMap';
import BuildingDrawer from './components/BuildingDrawer';
import EditHouseModal from './components/EditHouseModal';

const STORAGE_KEY = 'peta_rw06_kuwarisan_gis_v1';

export default function App() {
  const fileInputRef = useRef(null);

  const [buildings, setBuildings] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.buildings) && parsed.buildings.length > 0) {
          return parsed.buildings;
        }
      }
    } catch {
      // Abaikan error LocalStorage
    }
    return initialBuildings.features;
  });

  const [annotations, setAnnotations] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.annotations)) {
          return parsed.annotations;
        }
      }
    } catch {
      // Abaikan
    }
    return [];
  });

  const [mapMode, setMapMode] = useState('denah'); // 'hybrid' | 'satellite' | 'denah'
  const [labelMode, setLabelMode] = useState('both'); // 'number' | 'owner' | 'both' | 'none'
  const [showBlocks, setShowBlocks] = useState(true);

  const [activeBlock, setActiveBlock] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [rtFilter, setRtFilter] = useState('ALL');
  const [dusunFilter, setDusunFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [drawTarget, setDrawTarget] = useState('building');
  const [selectedBuildingId, setSelectedBuildingId] = useState(null);
  const [editingBuildingId, setEditingBuildingId] = useState(null);
  const [toastMessage, setToastMessage] = useState('');
  const [focusTarget, setFocusTarget] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ buildings, annotations })
      );
    } catch {
      // Abaikan jika kuota penuh
    }
  }, [buildings, annotations]);

  const rtOptions = useMemo(() => {
    const s = new Set();
    buildings.forEach((b) => {
      if (b.properties.rt) s.add(b.properties.rt);
    });
    return Array.from(s).sort();
  }, [buildings]);

  const filteredBuildings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return buildings.filter((f) => {
      const p = f.properties;
      if (activeBlock !== 'ALL' && p.blok !== activeBlock) return false;
      if (rtFilter !== 'ALL' && p.rt !== rtFilter) return false;
      if (dusunFilter !== 'ALL' && p.dusun !== dusunFilter) return false;
      if (statusFilter !== 'ALL' && p.status_verifikasi !== statusFilter)
        return false;
      if (!q) return true;
      return (
        p.id.toLowerCase().includes(q) ||
        (p.nama_pemilik && p.nama_pemilik.toLowerCase().includes(q)) ||
        (p.nama_penghuni && p.nama_penghuni.toLowerCase().includes(q)) ||
        (p.blok && p.blok.toLowerCase().includes(q)) ||
        (p.keterangan && p.keterangan.toLowerCase().includes(q))
      );
    });
  }, [buildings, activeBlock, rtFilter, dusunFilter, statusFilter, searchQuery]);

  const filteredIdsSet = useMemo(
    () => new Set(filteredBuildings.map((f) => f.properties.id)),
    [filteredBuildings]
  );

  const selectedBuilding = useMemo(
    () => buildings.find((b) => b.properties.id === selectedBuildingId) || null,
    [buildings, selectedBuildingId]
  );

  const editingBuilding = useMemo(
    () => buildings.find((b) => b.properties.id === editingBuildingId) || null,
    [buildings, editingBuildingId]
  );

  const stats = useMemo(() => {
    const total = buildings.length;
    const verified = buildings.filter(
      (b) =>
        b.properties.status_verifikasi === 'Termasuk RW 06' ||
        b.properties.status_verifikasi === 'Teridentifikasi sebagai rumah'
    ).length;
    const noOwner = buildings.filter(
      (b) => !b.properties.nama_pemilik || !b.properties.nama_pemilik.trim()
    ).length;
    const outsideRw = buildings.filter(
      (b) => b.properties.status_verifikasi === 'Di luar RW 06'
    ).length;
    return { total, verified, noOwner, outsideRw };
  }, [buildings]);

  const handleSelectBuilding = useCallback(
    (id, shouldZoom = false) => {
      setSelectedBuildingId(id);
      if (shouldZoom && id) {
        const b = buildings.find((f) => f.properties.id === id);
        if (b) {
          setFocusTarget({
            lat: b.properties.lat,
            lon: b.properties.lon,
            zoom: 19,
          });
        }
      }
    },
    [buildings]
  );

  const handleUpdateBuilding = useCallback((id, updatedProps) => {
    setBuildings((prev) =>
      prev.map((f) =>
        f.properties.id === id
          ? { ...f, properties: { ...f.properties, ...updatedProps } }
          : f
      )
    );
    setEditingBuildingId(null);
    setToastMessage('Data rumah berhasil disimpan');
    setTimeout(() => setToastMessage(''), 3000);
  }, []);

  const handleDoubleClickBuilding = useCallback((id) => {
    setSelectedBuildingId(id);
    setEditingBuildingId(id);
  }, []);

  const handleUpdateBuildingGeometry = useCallback((id, newGeometry) => {
    let lat = 0;
    let lon = 0;
    try {
      const c = turf.centroid({ type: 'Feature', geometry: newGeometry });
      lon = +c.geometry.coordinates[0].toFixed(6);
      lat = +c.geometry.coordinates[1].toFixed(6);
    } catch {
      // Abaikan
    }
    setBuildings((prev) =>
      prev.map((f) =>
        f.properties.id === id
          ? {
              ...f,
              geometry: newGeometry,
              properties: { ...f.properties, lat: lat || f.properties.lat, lon: lon || f.properties.lon },
            }
          : f
      )
    );
  }, []);

  const handleDeleteBuilding = useCallback(
    (id) => {
      setBuildings((prev) => prev.filter((f) => f.properties.id !== id));
      if (selectedBuildingId === id) setSelectedBuildingId(null);
    },
    [selectedBuildingId]
  );

  const handleCreateFeature = useCallback(
    (geojson, target, lat, lon) => {
      if (target === 'building' && geojson.geometry.type === 'Polygon') {
        const maxNum = buildings.reduce((acc, f) => {
          const m = /^RW06-(\d+)$/.exec(f.properties.id || '');
          return m ? Math.max(acc, parseInt(m[1], 10)) : acc;
        }, 0);
        const newId = `RW06-${String(maxNum + 1).padStart(4, '0')}`;
        const newFeature = {
          type: 'Feature',
          geometry: geojson.geometry,
          properties: {
            id: newId,
            osm_id: '',
            nama_pemilik: '',
            nama_penghuni: '',
            rt: '',
            rw: '06',
            dusun: '',
            blok: activeBlock !== 'ALL' ? activeBlock : 'A',
            jenis_bangunan: 'Belum diketahui',
            status_verifikasi: 'Belum diperiksa',
            sumber_data: 'Digitasi Manual Satelit',
            keterangan: '',
            lat,
            lon,
          },
        };
        setBuildings((prev) => [newFeature, ...prev]);
        setSelectedBuildingId(newId);
        return;
      }

      const annId = `ANN-${Date.now()}`;
      const labelMap = {
        tree_cover: 'Area Tertutup Pohon (Perlu Verifikasi)',
        block_boundary: 'Batas Blok Manual',
        rw_boundary: 'Batas RW 06 (Hasil Verifikasi)',
        marker_pin: 'Titik Penanda Lapangan',
        building: 'Objek Manual',
      };
      setAnnotations((prev) => [
        ...prev,
        {
          ...geojson,
          properties: {
            id: annId,
            annotation_type: target,
            label: labelMap[target] || target,
          },
        },
      ]);
    },
    [buildings, activeBlock]
  );

  const handleDeleteAnnotation = useCallback((annId) => {
    setAnnotations((prev) => prev.filter((a) => a.properties?.id !== annId));
  }, []);

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed.type === 'FeatureCollection' && Array.isArray(parsed.features)) {
          const b = parsed.features.filter((f) => f.properties?.id?.startsWith('RW06-'));
          const a = parsed.features.filter((f) => f.properties?.annotation_type);
          if (b.length) setBuildings(b);
          if (a.length) setAnnotations(a);
        } else if (Array.isArray(parsed.buildings)) {
          setBuildings(parsed.buildings);
          setAnnotations(parsed.annotations || []);
        }
      } catch {
        alert('Format file JSON/GeoJSON tidak valid.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetLocal = () => {
    if (!window.confirm('Kembalikan data ke hasil awal OpenStreetMap? Perubahan lokal akan dihapus.')) {
      return;
    }
    localStorage.removeItem(STORAGE_KEY);
    setBuildings(initialBuildings.features);
    setAnnotations([]);
    setSelectedBuildingId(null);
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <div className="mx-auto max-w-[1720px] px-3 py-3">
        {/* Header & Statistik */}
        <header className="rounded-xl border border-slate-300 bg-white px-4 py-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-lg font-extrabold tracking-wide text-slate-900 sm:text-xl">
                PETA RUMAH WARGA RW 06 KUWARISAN
              </h1>
              <p className="text-xs font-medium text-slate-600">
                Dusun Kedungtawon &amp; Dusun Kebejen • Desa Kuwarisan, Kec. Kutowinangun, Kab. Kebumen • Patokan: Gedung RW 06 (7PPM+9F5) &amp; Musholla Al Hidayah (7PPJ+8GC)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="rounded-lg bg-slate-100 px-2.5 py-1.5 font-semibold">
                Total Bangunan: <span className="font-extrabold">{stats.total}</span>
              </div>
              <div className="rounded-lg bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-800">
                Terverifikasi / RW 06: <span className="font-extrabold">{stats.verified}</span>
              </div>
              <div className="rounded-lg bg-amber-50 px-2.5 py-1.5 font-semibold text-amber-800">
                Tanpa Pemilik: <span className="font-extrabold">{stats.noOwner}</span>
              </div>
              <div className="rounded-lg bg-red-50 px-2.5 py-1.5 font-semibold text-red-800">
                Di Luar RW 06: <span className="font-extrabold">{stats.outsideRw}</span>
              </div>
            </div>
          </div>
        </header>

        {/* Toolbar Pencarian, Filter, Mode Peta, Digitasi, & Ekspor */}
        <div className="mt-2.5 space-y-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 shadow-xs no-print">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {/* Mode Peta */}
              <div className="flex items-center rounded-lg border border-slate-300 bg-slate-100 p-0.5 text-xs font-semibold">
                <span className="inline-flex items-center gap-1 px-2 text-slate-500">
                  <Layers className="h-3.5 w-3.5" />
                </span>
                {[
                  { id: 'hybrid', label: 'Satelit + Outline' },
                  { id: 'denah', label: 'Denah Digital' },
                  { id: 'satellite', label: 'Satelit Asli' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMapMode(m.id)}
                    className={`rounded-md px-2.5 py-1 ${
                      mapMode === m.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {/* Target Digitasi Geoman */}
              <div className="flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-xs">
                <PenTool className="h-3.5 w-3.5 text-blue-700" />
                <span className="font-semibold text-blue-800">Digitasi:</span>
                <select
                  value={drawTarget}
                  onChange={(e) => setDrawTarget(e.target.value)}
                  className="bg-transparent font-semibold text-blue-900 focus:outline-none"
                >
                  {ANNOTATION_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Pilihan Tampilan Label Rumah */}
              <div className="flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 text-xs">
                <Tag className="h-3.5 w-3.5 text-slate-500" />
                <select
                  value={labelMode}
                  onChange={(e) => setLabelMode(e.target.value)}
                  className="bg-transparent font-semibold text-slate-700 focus:outline-none"
                  aria-label="Mode Label Rumah"
                >
                  <option value="both">Nomor &amp; Nama Pemilik</option>
                  <option value="number">Nomor Rumah Saja</option>
                  <option value="owner">Nama Pemilik Saja</option>
                  <option value="none">Sembunyikan Label</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => setShowBlocks((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold ${
                  showBlocks ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-slate-300 text-slate-500'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                Blok
              </button>
            </div>

            {/* Ekspor, Impor, Cetak */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => exportBuildingsCsv(buildings)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={() => exportBuildingsJson(buildings, annotations)}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                <Download className="h-3.5 w-3.5" />
                JSON
              </button>
              <button
                type="button"
                onClick={() => exportBuildingsGeoJson(buildings, annotations)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Download className="h-3.5 w-3.5" />
                GeoJSON
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.geojson"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Upload className="h-3.5 w-3.5" />
                Impor
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-800"
              >
                <Printer className="h-3.5 w-3.5" />
                Cetak A3
              </button>

              <button
                type="button"
                onClick={handleResetLocal}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-500 hover:bg-slate-100"
                title="Reset ke data awal OpenStreetMap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Baris Pencarian & Filter */}
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2 text-xs">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama pemilik, ID (RW06-0001), blok..."
                className="w-64 rounded-lg border border-slate-300 bg-slate-50 py-1.5 pl-8 pr-3 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={rtFilter}
              onChange={(e) => setRtFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 font-medium"
            >
              <option value="ALL">Semua RT</option>
              {rtOptions.map((rt) => (
                <option key={rt} value={rt}>
                  RT {rt}
                </option>
              ))}
            </select>

            <select
              value={dusunFilter}
              onChange={(e) => setDusunFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 font-medium"
            >
              <option value="ALL">Semua Dusun</option>
              {DUSUN_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 font-medium"
            >
              <option value="ALL">Semua Status Verifikasi</option>
              {VERIFICATION_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.value}
                </option>
              ))}
            </select>

            {(searchQuery || rtFilter !== 'ALL' || dusunFilter !== 'ALL' || statusFilter !== 'ALL' || activeBlock !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setRtFilter('ALL');
                  setDusunFilter('ALL');
                  setStatusFilter('ALL');
                  setActiveBlock('ALL');
                }}
                className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 font-semibold text-amber-800 hover:bg-amber-100"
              >
                Reset Filter ({filteredBuildings.length})
              </button>
            )}
          </div>
        </div>

        {/* Peta GIS + Panel Samping */}
        <div className="mt-2.5 grid grid-cols-1 gap-3 lg:grid-cols-12">
          <main className="lg:col-span-9 print:col-span-12">
            <GisMap
              buildings={buildings}
              annotations={annotations}
              roads={initialRoads}
              waterways={initialWaterways}
              landuse={initialLanduse}
              amenities={initialAmenities}
              blocks={initialBlocks}
              landmarks={initialLandmarks}
              mapMode={mapMode}
              labelMode={labelMode}
              showBlocks={showBlocks}
              activeBlock={activeBlock}
              selectedBuildingId={selectedBuildingId}
              onSelectBuilding={handleSelectBuilding}
              onDoubleClickBuilding={handleDoubleClickBuilding}
              onUpdateBuildingGeometry={handleUpdateBuildingGeometry}
              onDeleteBuilding={handleDeleteBuilding}
              onCreateFeature={handleCreateFeature}
              onDeleteAnnotation={handleDeleteAnnotation}
              drawTarget={drawTarget}
              focusTarget={focusTarget}
              filteredIdsSet={filteredIdsSet}
            />
          </main>

          <div className="lg:col-span-3">
            <BuildingDrawer
              buildings={buildings}
              filteredBuildings={filteredBuildings}
              selectedBuilding={selectedBuilding}
              onSelectBuilding={handleSelectBuilding}
              onUpdateBuilding={handleUpdateBuilding}
              onDeleteBuilding={handleDeleteBuilding}
              activeBlock={activeBlock}
              onChangeBlock={setActiveBlock}
            />
          </div>
        </div>

        {/* Legenda & Catatan Sumber */}
        <footer className="mt-2.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 shadow-xs text-[11px]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="font-bold uppercase text-slate-700">Legenda Status:</span>
            {VERIFICATION_STATUSES.map((s) => (
              <span key={s.value} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-3.5 rounded-xs border"
                  style={{ borderColor: s.color, backgroundColor: s.color + '33' }}
                />
                {s.value}
              </span>
            ))}
          </div>
          <p className="mt-1.5 text-slate-500">
            <strong>Sumber Data:</strong> OpenStreetMap (Overpass API: {initialBuildings.features.length} bangunan awal dalam radius +500m) &amp; Citra Satelit Esri World Imagery. Batas blok &amp; area eksplorasi bersifat sementara hingga diverifikasi di lapangan.
          </p>
        </footer>
      </div>
      {/* Modal Edit Informasi Rumah (Double Click) */}
      <EditHouseModal
        building={editingBuilding}
        onClose={() => setEditingBuildingId(null)}
        onSave={handleUpdateBuilding}
      />

      {/* Notifikasi Berhasil Simpan */}
      {toastMessage && (
        <div className="fixed bottom-5 left-1/2 z-[1100] -translate-x-1/2 rounded-full bg-emerald-700 px-5 py-2 text-xs font-bold text-white shadow-lg no-print">
          ✓ {toastMessage}
        </div>
      )}
    </div>
  );
}

