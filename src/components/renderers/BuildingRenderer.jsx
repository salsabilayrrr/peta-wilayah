import React, { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import { GeoJSON, Pane, CircleMarker } from 'react-leaflet';
import {
  buildRoofDetailsGeoJson,
  pickRoofPalette,
} from '../../utils/roofGeometry';
import { computeBuildingShadows } from '../../utils/digitalMapRenderer';
import { STATUS_COLOR_MAP } from '../../constants/mapConfig';

export function getBuildingVariant(feature) {
  const p = feature.properties || {};
  const jenis = (p.jenis_bangunan || '').toLowerCase();
  const nama = (p.nama_osm || '').toLowerCase();

  if (jenis.includes('musholla') || jenis.includes('masjid') || nama.includes('mushol')) {
    return 'mushola';
  }
  if (jenis.includes('makam') || jenis.includes('pemakaman') || nama.includes('makam')) {
    return 'makam';
  }
  if (
    jenis.includes('gedung rw') ||
    jenis.includes('fasilitas') ||
    nama.includes('stasiun') ||
    nama.includes('sekolah')
  ) {
    return 'fasilitas_umum';
  }
  return 'house';
}

function isInsideBounds(p, bounds) {
  if (!bounds) return true;
  return (
    p.lat >= bounds.south &&
    p.lat <= bounds.north &&
    p.lon >= bounds.west &&
    p.lon <= bounds.east
  );
}

const svgBuildingRenderer = L.svg({ padding: 0.5 });

/**
 * Renderer Mode Denah Digital dengan Viewport Culling & Canvas Rendering:
 * - Hanya merender detail atap (bayangan, sisi terang/teduh, jurai) & tooltip
 *   untuk bangunan yang berada di dalam layar (viewport) agar tetap 60 FPS.
 */
export default function BuildingRenderer({
  buildings,
  filteredIdsSet,
  selectedBuildingId,
  labelMode,
  currentZoom,
  viewportBounds,
  onSelectBuilding,
  onDoubleClickBuilding,
  onUpdateBuildingGeometry,
  onDeleteBuilding,
  showRoofDetails = true,
  showShadow = true,
}) {
  const geoJsonRef = useRef(null);

  // Bangunan yang terlihat di viewport saat ini (untuk detail atap & tooltip cepat)
  const visibleInViewport = useMemo(() => {
    if (!viewportBounds || currentZoom < 16.5) return [];
    return buildings.filter((b) => isInsideBounds(b.properties, viewportBounds));
  }, [buildings, viewportBounds, currentZoom]);

  const shadows = useMemo(
    () => (showShadow && visibleInViewport.length > 0 ? computeBuildingShadows(visibleInViewport) : null),
    [visibleInViewport, showShadow]
  );

  const roofDetails = useMemo(
    () => (showRoofDetails && visibleInViewport.length > 0 ? buildRoofDetailsGeoJson(visibleInViewport) : null),
    [visibleInViewport, showRoofDetails]
  );

  const mosques = useMemo(
    () => buildings.filter((b) => getBuildingVariant(b) === 'mushola'),
    [buildings]
  );

  const lastClickRef = useRef({ id: null, time: 0 });
  const handleLayerClick = React.useCallback(
    (id) => {
      const now = Date.now();
      if (lastClickRef.current.id === id && now - lastClickRef.current.time < 400) {
        lastClickRef.current = { id: null, time: 0 };
        onDoubleClickBuilding(id);
      } else {
        lastClickRef.current = { id, time: now };
        onSelectBuilding(id);
      }
    },
    [onSelectBuilding, onDoubleClickBuilding]
  );

  const disableHitTest = React.useCallback((_, layer) => {
    layer.options.interactive = false;
  }, []);

  const getBaseStyle = React.useCallback(
    (feature) => {
      const p = feature.properties;
      const isVisible = filteredIdsSet.has(p.id);
      const variant = getBuildingVariant(feature);
      const status = p.status_verifikasi || 'Belum diperiksa';
      const outline = STATUS_COLOR_MAP[status] || '#3F3A34';
      const palette = pickRoofPalette(feature);

      if (variant === 'makam') {
        return {
          color: '#6B7D5C',
          weight: 1.5,
          dashArray: '4 3',
          fillColor: '#D5DEC8',
          fillOpacity: isVisible ? 0.92 : 0.15,
          opacity: isVisible ? 1 : 0.2,
        };
      }

      return {
        color: status === 'Belum diperiksa' ? '#474038' : outline,
        weight: 1.3,
        fillColor: palette.mid,
        fillOpacity: isVisible ? 0.94 : 0.14,
        opacity: isVisible ? 1 : 0.2,
      };
    },
    [filteredIdsSet]
  );

  const buildingsById = useMemo(
    () => new Map(buildings.map((b) => [b.properties.id, b])),
    [buildings]
  );

  // Update style semua bangunan saat data atau filter berubah
  useEffect(() => {
    const group = geoJsonRef.current;
    if (!group) return;
    group.eachLayer((layer) => {
      if (!layer.feature) return;
      const latest = buildingsById.get(layer.feature.properties.id);
      if (latest) {
        layer.feature = latest;
      }
      layer.setStyle(getBaseStyle(layer.feature));
    });
  }, [getBaseStyle, buildingsById]);

  // Pasang tooltip: PRIORITASKAN bangunan yang sudah punya nama pemilik / nama OSM
  useEffect(() => {
    const group = geoJsonRef.current;
    if (!group) return;

    const inViewLayers = [];
    group.eachLayer((layer) => {
      if (!layer.feature) return;
      const latest = buildingsById.get(layer.feature.properties.id);
      if (latest) {
        layer.feature = latest;
      }
      if (layer.getTooltip()) {
        layer.unbindTooltip();
      }
      if (isInsideBounds(layer.feature.properties, viewportBounds)) {
        inViewLayers.push(layer);
      }
    });

    if (labelMode === 'none') return;

    // 1. Selalu tampilkan bangunan yang sudah memiliki nama (nama_pemilik atau nama_osm) pada zoom >= 15.5
    const namedLayers = inViewLayers.filter((l) => {
      const p = l.feature.properties;
      return Boolean((p.nama_pemilik && p.nama_pemilik.trim()) || (p.nama_osm && p.nama_osm.trim()));
    });

    if (currentZoom >= 15.5) {
      for (const layer of namedLayers) {
        const p = layer.feature.properties;
        const shortNum = p.nomor_rumah || (p.id || '').replace('RW06-', '');
        const ownerOrOsm = (p.nama_pemilik && p.nama_pemilik.trim()) || p.nama_osm;
        const text =
          labelMode === 'number'
            ? shortNum
            : labelMode === 'owner'
            ? ownerOrOsm
            : `${shortNum} — ${ownerOrOsm}`;
        layer.bindTooltip(text, {
          permanent: true,
          direction: 'center',
          className: 'house-label-tooltip',
        });
      }
    }

    // 2. Bangunan tanpa nama: tampilkan nomor rumah saat zoom >= 18 (maks 70)
    if (currentZoom >= 18 && labelMode !== 'owner') {
      let numCount = 0;
      for (const layer of inViewLayers) {
        if (numCount >= 70) break;
        const p = layer.feature.properties;
        if ((p.nama_pemilik && p.nama_pemilik.trim()) || (p.nama_osm && p.nama_osm.trim())) {
          continue;
        }
        const shortNum = p.nomor_rumah || (p.id || '').replace('RW06-', '');
        if (shortNum) {
          numCount += 1;
          layer.bindTooltip(shortNum, {
            permanent: true,
            direction: 'center',
            className: 'house-label-tooltip',
          });
        }
      }
    }
  }, [labelMode, currentZoom, viewportBounds, buildingsById]);

  const showDetailedFacets =
    showRoofDetails && roofDetails && currentZoom >= 16.5 && visibleInViewport.length > 0;

  const selectedFeature = useMemo(
    () => buildings.find((b) => b.properties.id === selectedBuildingId) || null,
    [buildings, selectedBuildingId]
  );

  return (
    <>
      {showShadow && shadows && currentZoom >= 16.5 && (
        <Pane name="pane-shadows" style={{ zIndex: 340, pointerEvents: 'none' }}>
          <GeoJSON
            key={`sh-${visibleInViewport.length}-${viewportBounds?.south}`}
            data={shadows}
            onEachFeature={disableHitTest}
            style={{ color: 'transparent', fillColor: '#1E293B', fillOpacity: 0.2 }}
          />
        </Pane>
      )}

      <Pane name="pane-buildings" style={{ zIndex: 350 }}>
        <GeoJSON
          ref={geoJsonRef}
          key={`b-${buildings.length}`}
          renderer={svgBuildingRenderer}
          pmIgnore={true}
          data={{ type: 'FeatureCollection', features: buildings }}
          style={getBaseStyle}
          onEachFeature={(feature, layer) => {
            const p = feature.properties;
            layer.options.pmIgnore = true;
            layer.on('click', () => handleLayerClick(p.id));
            layer.on('dblclick', (e) => {
              L.DomEvent.stopPropagation(e);
              onDoubleClickBuilding(p.id);
            });
          }}
        />
      </Pane>

      {showDetailedFacets && (
        <>
          <Pane name="pane-roof-light" style={{ zIndex: 352, pointerEvents: 'none' }}>
            <GeoJSON
              key={`rl-${visibleInViewport.length}-${viewportBounds?.south}`}
              data={roofDetails.lightFacets}
              onEachFeature={disableHitTest}
              style={(f) => ({
                color: 'transparent',
                fillColor: f.properties.fill,
                fillOpacity: filteredIdsSet.has(f.properties.id) ? 0.55 : 0.08,
              })}
            />
          </Pane>
          <Pane name="pane-roof-dark" style={{ zIndex: 353, pointerEvents: 'none' }}>
            <GeoJSON
              key={`rd-${visibleInViewport.length}-${viewportBounds?.south}`}
              data={roofDetails.shadedFacets}
              onEachFeature={disableHitTest}
              style={(f) => ({
                color: 'transparent',
                fillColor: f.properties.fill,
                fillOpacity: filteredIdsSet.has(f.properties.id) ? 0.65 : 0.08,
              })}
            />
          </Pane>
          <Pane name="pane-ridges" style={{ zIndex: 356, pointerEvents: 'none' }}>
            <GeoJSON
              key={`rr-${visibleInViewport.length}-${viewportBounds?.south}`}
              data={roofDetails.foldLines}
              onEachFeature={disableHitTest}
              style={(f) => ({
                color: f.properties.color,
                weight: f.properties.weight,
                opacity: filteredIdsSet.has(f.properties.id) ? 0.85 : 0.15,
              })}
            />
          </Pane>
        </>
      )}

      {selectedFeature && (
        <Pane name="pane-selected" style={{ zIndex: 360 }}>
          <GeoJSON
            key={`sel-${selectedBuildingId}`}
            data={selectedFeature}
            style={{
              color: '#1D4ED8',
              weight: 3.5,
              fillColor: '#3B82F6',
              fillOpacity: 0.25,
            }}
            onEachFeature={(feature, layer) => {
              layer.on('pm:edit', () => {
                const updated = layer.toGeoJSON();
                onUpdateBuildingGeometry(feature.properties.id, updated.geometry);
              });
              layer.on('pm:remove', () => {
                onDeleteBuilding(feature.properties.id);
              });
            }}
          />
        </Pane>
      )}

      {mosques.map((m) => (
        <CircleMarker
          key={`dome-${m.properties.id}`}
          center={[m.properties.lat, m.properties.lon]}
          radius={5}
          pathOptions={{
            color: '#11423C',
            weight: 1.5,
            fillColor: '#A7F3D0',
            fillOpacity: 0.95,
          }}
        />
      ))}
    </>
  );
}
