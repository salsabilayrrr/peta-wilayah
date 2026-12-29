export const VERIFICATION_STATUSES = [
  { value: 'Belum diperiksa', color: '#64748B', bg: 'bg-slate-100 text-slate-700 border-slate-300' },
  { value: 'Teridentifikasi sebagai rumah', color: '#2563EB', bg: 'bg-blue-100 text-blue-800 border-blue-300' },
  { value: 'Bukan rumah tinggal', color: '#9333EA', bg: 'bg-purple-100 text-purple-800 border-purple-300' },
  { value: 'Termasuk RW 06', color: '#16A34A', bg: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  { value: 'Di luar RW 06', color: '#DC2626', bg: 'bg-red-100 text-red-800 border-red-300' },
  { value: 'Perlu verifikasi lapangan', color: '#D97706', bg: 'bg-amber-100 text-amber-800 border-amber-300' },
  { value: 'Tidak terlihat jelas', color: '#0F172A', bg: 'bg-zinc-200 text-zinc-900 border-zinc-400' },
];

export const STATUS_COLOR_MAP = Object.fromEntries(
  VERIFICATION_STATUSES.map((s) => [s.value, s.color])
);

export const BUILDING_TYPES = [
  'Belum diketahui',
  'Rumah tinggal',
  'Rumah tinggal (OSM)',
  'Kontrakan / Kos',
  'Bangunan tambahan',
  'Warung / Tempat usaha',
  'Tempat usaha',
  'Musholla / Masjid',
  'Gedung RW / Balai',
  'Fasilitas umum',
];

export const DUSUN_OPTIONS = [
  'Kedungtawon',
  'Kebejen',
  'Kuwarisan Lainnya',
];

export const HOUSE_OCCUPANCY_STATUSES = [
  'Belum diketahui',
  'Dihuni',
  'Kosong',
  'Kontrakan',
];

export const BLOCK_LIST = [
  { id: 'A', name: 'Blok A: Sekitar Gedung RW 06' },
  { id: 'B', name: 'Blok B: Utara Gedung RW 06' },
  { id: 'C', name: 'Blok C: Selatan Gedung RW 06' },
  { id: 'D', name: 'Blok D: Menuju Sisi Barat' },
  { id: 'E', name: 'Blok E: Sekitar Musholla Al Hidayah' },
  { id: 'F', name: 'Blok F: Bagian Barat' },
  { id: 'G', name: 'Blok G: Bagian Utara Timur' },
  { id: 'H', name: 'Blok H: Bagian Selatan' },
  { id: 'I', name: 'Blok I: Kawasan Tambahan' },
];

export const ANNOTATION_TYPES = [
  { value: 'building', label: 'Bangunan / Rumah Baru' },
  { value: 'tree_cover', label: 'Area Tertutup Pohon' },
  { value: 'block_boundary', label: 'Batas Blok' },
  { value: 'rw_boundary', label: 'Batas RW 06' },
  { value: 'marker_pin', label: 'Titik Penanda' },
];

