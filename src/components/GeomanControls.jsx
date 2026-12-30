import { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import '@geoman-io/leaflet-geoman-free';
import * as turf from '@turf/turf';

/**
 * Integrasi Leaflet Geoman pada peta utama untuk digitasi manual:
 * - Gambar polygon bangunan baru, area tertutup pohon, batas blok, atau batas RW
 * - Tambah titik penanda
 * - Edit/geser titik polygon bangunan atau hapus polygon
 */
export default function GeomanControls({
  drawTarget,
  onCreateFeature,
}) {
  const map = useMap();

  useEffect(() => {
    if (!map || !map.pm) return;

    map.pm.setGlobalOptions({
      snappable: false,
      allowSelfIntersection: true,
    });

    map.pm.addControls({
      position: 'topleft',
      drawCircle: false,
      drawCircleMarker: false,
      drawRectangle: true,
      drawPolygon: true,
      drawPolyline: true,
      drawMarker: true,
      drawText: false,
      editMode: true,
      dragMode: false,
      cutPolygon: false,
      removalMode: true,
      rotateMode: false,
    });

    map.pm.setLang('id');

    const handleCreate = (e) => {
      const layer = e.layer;
      const geojson = layer.toGeoJSON();
      // Hapus layer sementara Geoman karena state React akan me-render-nya secara terkelola
      map.removeLayer(layer);

      let centerLat = 0;
      let centerLon = 0;
      try {
        const c = turf.centroid(geojson);
        centerLon = +c.geometry.coordinates[0].toFixed(6);
        centerLat = +c.geometry.coordinates[1].toFixed(6);
      } catch {
        // Fallback jika bukan polygon/polyline
      }

      onCreateFeature(geojson, drawTarget, centerLat, centerLon);
    };

    map.on('pm:create', handleCreate);

    return () => {
      map.off('pm:create', handleCreate);
      if (map.pm) {
        map.pm.removeControls();
      }
    };
  }, [map, drawTarget, onCreateFeature]);

  return null;
}

