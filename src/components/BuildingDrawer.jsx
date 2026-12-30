import React, { useEffect, useMemo, useState } from 'react';
import * as turf from '@turf/turf';
import {
  ChevronLeft,
  ChevronRight,
  Check,
  MapPin,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import {
  BLOCK_LIST,
  BUILDING_TYPES,
  DUSUN_OPTIONS,
  STATUS_COLOR_MAP,
  VERIFICATION_STATUSES,
} from '../constants/mapConfig';

export default function BuildingDrawer({
  buildings,
  filteredBuildings,
  selectedBuilding,
  onSelectBuilding,
  onUpdateBuilding,
  onDeleteBuilding,
  activeBlock,
  onChangeBlock,
}) {
  const [form, setForm] = useState(null);
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    if (selectedBuilding) {
      setForm({ ...selectedBuilding.properties });
      setIsEditing(false);
    } else {
      setForm(null);
      setIsEditing(false);
    }
  }, [selectedBuilding]);

  const blockStats = useMemo(() => {
    const inBlock =
      activeBlock === 'ALL'
        ? buildings
        : buildings.filter((b) => b.properties.blok === activeBlock);
    const checked = inBlock.filter(
      (b) => b.properties.status_verifikasi !== 'Belum diperiksa'
    ).length;
    return {
      total: inBlock.length,
      checked,
      unchecked: inBlock.length - checked,
    };
  }, [buildings, activeBlock]);

  const selectedAreaSqm = useMemo(() => {
    if (!selectedBuilding) return null;
    try {
      return Math.round(turf.area(selectedBuilding));
    } catch {
      return null;
    }
  }, [selectedBuilding]);

  const handlePrevBlock = () => {
    if (activeBlock === 'ALL') {
      onChangeBlock(BLOCK_LIST[0].id);
      return;
    }
    const idx = BLOCK_LIST.findIndex((b) => b.id === activeBlock);
    const prevIdx = (idx - 1 + BLOCK_LIST.length) % BLOCK_LIST.length;
    onChangeBlock(BLOCK_LIST[prevIdx].id);
  };

  const handleNextBlock = () => {
    if (activeBlock === 'ALL') {
      onChangeBlock(BLOCK_LIST[0].id);
      return;
    }
    const idx = BLOCK_LIST.findIndex((b) => b.id === activeBlock);
    const nextIdx = (idx + 1) % BLOCK_LIST.length;
    onChangeBlock(BLOCK_LIST[nextIdx].id);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!form) return;
    onUpdateBuilding(form.id, form);
    setIsEditing(false);
  };

  return (
    <aside className="flex flex-col gap-3 no-print">
      {/* Navigasi Pemeriksaan per Blok */}
      <div className="rounded-xl border border-slate-300 bg-white p-3 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
            Pemeriksaan Blok
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrevBlock}
              className="rounded-md border border-slate-300 p-1 hover:bg-slate-100"
              title="Blok Sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleNextBlock}
              className="rounded-md border border-slate-300 p-1 hover:bg-slate-100"
              title="Blok Berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <select
          value={activeBlock}
          onChange={(e) => onChangeBlock(e.target.value)}
          className="mt-2 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800"
        >
          <option value="ALL">Semua Blok (Eksplorasi +500m)</option>
          {BLOCK_LIST.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[11px]">
          <div className="rounded-md bg-slate-100 py-1">
            <p className="font-bold text-slate-900">{blockStats.total}</p>
            <p className="text-slate-500">Total</p>
          </div>
          <div className="rounded-md bg-emerald-50 py-1">
            <p className="font-bold text-emerald-800">{blockStats.checked}</p>
            <p className="text-emerald-700">Diperiksa</p>
          </div>
          <div className="rounded-md bg-amber-50 py-1">
            <p className="font-bold text-amber-800">{blockStats.unchecked}</p>
            <p className="text-amber-700">Belum</p>
          </div>
        </div>
      </div>

      {/* Detail / Form Edit Bangunan Terpilih */}
      {form ? (
        isEditing ? (
          <form
            onSubmit={handleSave}
            className="rounded-xl border border-blue-300 bg-white p-3.5 shadow-sm space-y-2.5 text-xs"
          >
            <div className="flex items-start justify-between border-b border-slate-200 pb-2">
              <div>
                <p className="font-bold text-blue-700">{form.id} (Sedang Diedit)</p>
                <p className="text-[11px] text-slate-500">
                  {form.sumber_data} • Luas ±{selectedAreaSqm ?? '-'} m²
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectBuilding(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-700 mb-0.5">
                  Nama Pemilik
                </label>
                <input
                  type="text"
                  value={form.nama_pemilik || ''}
                  onChange={(e) => setForm({ ...form, nama_pemilik: e.target.value })}
                  placeholder="Isi nama pemilik..."
                  className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-0.5">
                  Nama Penghuni
                </label>
                <input
                  type="text"
                  value={form.nama_penghuni || ''}
                  onChange={(e) => setForm({ ...form, nama_penghuni: e.target.value })}
                  placeholder="Jika berbeda..."
                  className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-semibold text-slate-700 mb-0.5">RT</label>
                <input
                  type="text"
                  value={form.rt || ''}
                  onChange={(e) => setForm({ ...form, rt: e.target.value })}
                  placeholder="02"
                  className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-0.5">RW</label>
                <input
                  type="text"
                  value={form.rw || '06'}
                  onChange={(e) => setForm({ ...form, rw: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-0.5">Blok</label>
                <select
                  value={form.blok || 'A'}
                  onChange={(e) => setForm({ ...form, blok: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-1.5 py-1 text-xs"
                >
                  {BLOCK_LIST.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.id}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-700 mb-0.5">Dusun</label>
                <select
                  value={form.dusun || ''}
                  onChange={(e) => setForm({ ...form, dusun: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-1.5 py-1 text-xs"
                >
                  <option value="">Belum diisi</option>
                  {DUSUN_OPTIONS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-0.5">
                  Jenis Bangunan
                </label>
                <select
                  value={form.jenis_bangunan || 'Belum diketahui'}
                  onChange={(e) => setForm({ ...form, jenis_bangunan: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-1.5 py-1 text-xs"
                >
                  {BUILDING_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-0.5">
                Status Verifikasi Wilayah &amp; Bangunan
              </label>
              <select
                value={form.status_verifikasi || 'Belum diperiksa'}
                onChange={(e) => setForm({ ...form, status_verifikasi: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs font-semibold"
              >
                {VERIFICATION_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.value}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-0.5">
                Keterangan Tambahan
              </label>
              <input
                type="text"
                value={form.keterangan || ''}
                onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
              />
            </div>

            <p className="flex items-center gap-1 text-[10.5px] text-slate-500">
              <MapPin className="h-3 w-3" />
              Koordinat: {form.lat}, {form.lon}
            </p>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setForm({ ...selectedBuilding.properties });
                  setIsEditing(false);
                }}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-600 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-700"
              >
                <Check className="h-3.5 w-3.5" />
                Simpan Perubahan
              </button>
            </div>
          </form>
        ) : (
          <div className="rounded-xl border border-slate-300 bg-white p-3.5 shadow-sm space-y-2.5 text-xs">
            <div className="flex items-start justify-between border-b border-slate-200 pb-2">
              <div>
                <p className="font-bold text-slate-900">{form.id}</p>
                <p className="text-[11px] text-slate-500">
                  {form.sumber_data} • Luas ±{selectedAreaSqm ?? '-'} m²
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectBuilding(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="space-y-1.5">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Nama Pemilik</dt>
                <dd className="text-right font-bold text-slate-900">
                  {form.nama_pemilik || <span className="italic font-normal text-slate-400">Belum diisi</span>}
                </dd>
              </div>
              {form.nama_penghuni && (
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Penghuni</dt>
                  <dd className="text-right font-medium text-slate-800">{form.nama_penghuni}</dd>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">RT / RW / Blok</dt>
                <dd className="text-right font-medium text-slate-800">
                  RT {form.rt || '-'} / RW {form.rw || '06'} • Blok {form.blok}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Dusun</dt>
                <dd className="text-right font-medium text-slate-800">{form.dusun || '-'}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Jenis</dt>
                <dd className="text-right font-medium text-slate-800">{form.jenis_bangunan}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Status</dt>
                <dd className="text-right font-bold text-slate-800">{form.status_verifikasi}</dd>
              </div>
              {form.keterangan && (
                <div className="rounded-md bg-slate-50 p-2 text-[11px] text-slate-600">
                  {form.keterangan}
                </div>
              )}
            </dl>

            <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
              <button
                type="button"
                onClick={() => onDeleteBuilding(form.id)}
                className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 font-semibold text-red-700 hover:bg-red-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Hapus
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1 rounded-md border border-blue-300 bg-blue-50 px-3 py-1.5 font-semibold text-blue-700 hover:bg-blue-100"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit Data
              </button>
            </div>
          </div>
        )
      ) : (
        /* Daftar Bangunan pada Filter/Blok Aktif */
        <div className="flex flex-col rounded-xl border border-slate-300 bg-white p-3 shadow-xs h-[430px]">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-700">
              Daftar Bangunan ({filteredBuildings.length})
            </h2>
            <span className="text-[11px] text-slate-500">Klik untuk zoom</span>
          </div>
          <div className="mt-2 flex-1 space-y-1.5 overflow-y-auto pr-1">
            {filteredBuildings.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center p-4 text-center text-xs text-slate-500">
                <p className="font-semibold text-slate-700">Tidak ada bangunan yang cocok</p>
                <p className="mt-1">Ubah kata kunci pencarian atau reset filter di atas.</p>
              </div>
            ) : (
              filteredBuildings.slice(0, 150).map((f) => {
              const p = f.properties;
              const dotColor = STATUS_COLOR_MAP[p.status_verifikasi] || '#64748B';
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectBuilding(p.id, true)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-left hover:border-blue-400 hover:bg-blue-50/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      {p.id}{' '}
                      <span className="font-normal text-slate-500">
                        • Blok {p.blok}
                      </span>
                    </span>
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: dotColor }}
                      title={p.status_verifikasi}
                    />
                  </div>
                  <p className="truncate text-xs font-semibold text-slate-800">
                    {p.nama_pemilik || (
                      <span className="italic font-normal text-slate-400">
                        Pemilik belum diisi
                      </span>
                    )}
                  </p>
                  <p className="truncate text-[10.5px] text-slate-500">
                    {p.jenis_bangunan} • {p.status_verifikasi}
                  </p>
                </button>
              );
            })
            )}
            {filteredBuildings.length > 150 && (
              <p className="py-2 text-center text-[11px] text-slate-500">
                Menampilkan 150 teratas. Gunakan filter Blok atau pencarian untuk mempersempit.
              </p>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}

