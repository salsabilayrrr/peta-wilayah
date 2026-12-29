import React, { useEffect, useState } from 'react';
import { Check, Home, MapPin, X } from 'lucide-react';
import {
  BLOCK_LIST,
  BUILDING_TYPES,
  DUSUN_OPTIONS,
  HOUSE_OCCUPANCY_STATUSES,
  VERIFICATION_STATUSES,
} from '../constants/mapConfig';

/**
 * Modal "Edit Informasi Rumah" yang muncul saat bangunan diklik dua kali (dblclick)
 * atau melalui tombol edit pada detail bangunan.
 */
export default function EditHouseModal({ building, onClose, onSave }) {
  const [form, setForm] = useState(null);

  useEffect(() => {
    if (!building) {
      setForm(null);
      return;
    }
    const p = building.properties || {};
    const defaultNum = p.nomor_rumah || (p.id || '').replace('RW06-', '');
    setForm({
      ...p,
      nomor_rumah: defaultNum,
      nama_pemilik: p.nama_pemilik || '',
      nama_penghuni: p.nama_penghuni || '',
      rt: p.rt || '',
      rw: p.rw || '06',
      dusun: p.dusun || '',
      blok: p.blok || 'A',
      nama_jalan: p.nama_jalan || '',
      jenis_bangunan: p.jenis_bangunan || 'Belum diketahui',
      status_rumah: p.status_rumah || 'Belum diketahui',
      status_verifikasi: p.status_verifikasi || 'Belum diperiksa',
      keterangan: p.keterangan || '',
    });
  }, [building]);

  if (!building || !form) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(form.id, form);
  };

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/45 p-4 no-print"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-slate-300 bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
              <Home className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Edit Informasi Rumah
              </h2>
              <p className="text-xs font-semibold text-slate-600">
                ID: {form.id} • Nomor Rumah: {form.nomor_rumah}
                {form.nama_osm ? ` • ${form.nama_osm}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Fields */}
        <form onSubmit={handleSubmit} className="max-h-[75vh] overflow-y-auto p-5 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                ID Rumah (Tetap)
              </label>
              <input
                type="text"
                value={form.id}
                readOnly
                className="w-full rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1.5 font-mono text-slate-600"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Nomor Rumah
              </label>
              <input
                type="text"
                value={form.nomor_rumah}
                onChange={(e) => setForm({ ...form, nomor_rumah: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Nama Pemilik Rumah
              </label>
              <input
                type="text"
                value={form.nama_pemilik}
                onChange={(e) => setForm({ ...form, nama_pemilik: e.target.value })}
                placeholder="Contoh: Bapak Ahmad"
                autoFocus
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Nama Penghuni
              </label>
              <input
                type="text"
                value={form.nama_penghuni}
                onChange={(e) => setForm({ ...form, nama_penghuni: e.target.value })}
                placeholder="Jika berbeda dengan pemilik"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">RT</label>
              <input
                type="text"
                value={form.rt}
                onChange={(e) => setForm({ ...form, rt: e.target.value })}
                placeholder="02"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">RW</label>
              <input
                type="text"
                value={form.rw}
                onChange={(e) => setForm({ ...form, rw: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Dusun</label>
              <select
                value={form.dusun}
                onChange={(e) => setForm({ ...form, dusun: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-2 py-1.5"
              >
                <option value="">Pilih dusun...</option>
                {DUSUN_OPTIONS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Blok</label>
              <select
                value={form.blok}
                onChange={(e) => setForm({ ...form, blok: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-2 py-1.5"
              >
                {BLOCK_LIST.map((b) => (
                  <option key={b.id} value={b.id}>Blok {b.id}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Nama Jalan / Gang
            </label>
            <input
              type="text"
              value={form.nama_jalan}
              onChange={(e) => setForm({ ...form, nama_jalan: e.target.value })}
              placeholder="Contoh: Jl. Kebejen / Gang Masjid"
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Jenis Bangunan
              </label>
              <select
                value={form.jenis_bangunan}
                onChange={(e) => setForm({ ...form, jenis_bangunan: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-2 py-1.5"
              >
                {BUILDING_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Status Rumah
              </label>
              <select
                value={form.status_rumah}
                onChange={(e) => setForm({ ...form, status_rumah: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-2 py-1.5"
              >
                {HOUSE_OCCUPANCY_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Status Verifikasi
              </label>
              <select
                value={form.status_verifikasi}
                onChange={(e) => setForm({ ...form, status_verifikasi: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-2 py-1.5 font-semibold"
              >
                {VERIFICATION_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>{s.value}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Koordinat Lokasi (Read-Only)
            </label>
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1.5 font-mono text-slate-600">
              <MapPin className="h-3.5 w-3.5 text-slate-500" />
              {form.lat}, {form.lon}
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Keterangan Tambahan
            </label>
            <textarea
              rows={2}
              value={form.keterangan}
              onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
              placeholder="Catatan tambahan..."
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
          </div>

          {/* Tombol Aksi */}
          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-1.5 font-semibold text-slate-600 hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 font-semibold text-white hover:bg-blue-700"
            >
              <Check className="h-4 w-4" />
              Simpan Perubahan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

