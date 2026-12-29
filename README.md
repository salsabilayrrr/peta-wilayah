# Peta Rumah Warga RW 06 Kuwarisan

Aplikasi GIS interaktif untuk inventarisasi dan pendataan rumah warga **RW 06, Dusun Kedungtawon & Dusun Kebejen, Desa Kuwarisan, Kecamatan Kutowinangun, Kabupaten Kebumen, Jawa Tengah**.

## Fitur Utama
- **3 Mode Peta:** Satelit + Outline (Esri World Imagery), Denah Digital (atap genteng/seng, sawah, saluran air, jalan/gang), dan Satelit Asli.
- **Data Nyata OpenStreetMap (Overpass API):** 1.348 polygon bangunan awal (`RW06-0001` dst.), jaringan jalan, saluran air, dan penggunaan lahan.
- **Pemeriksaan Per Blok (`Blok A` – `Blok I`):** Navigasi blok dengan auto-zoom dan statistik progres verifikasi.
- **Digitasi Manual (Leaflet Geoman):** Gambar polygon rumah baru, edit bentuk/titik polygon, tandai area tertutup pohon, batas blok, dan batas RW 06.
- **Pendataan & Ekspor:** Edit nama pemilik, status verifikasi, filter RT/Dusun/Status, simpan sementara di `LocalStorage`, ekspor **CSV / JSON / GeoJSON**, impor ulang, dan cetak A3 landscape.

## Cara Menjalankan Secara Lokal
```bash
npm install
npm run dev
```
Lalu buka `http://localhost:5173`.

