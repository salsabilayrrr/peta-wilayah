import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  GeoJSON,
  Marker,
  Popup,
  ScaleControl,
  Tooltip,
  ZoomControl,
  Pane,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import * as turf from '@turf/turf';
import { STATUS_COLOR_MAP } from '../constants/mapConfig';
import {
  getRoadDigitalStyle,
} from '../utils/digitalMapRenderer';
import BuildingRenderer from './renderers/BuildingRenderer';
import GeomanControls from './GeomanControls';

const svgBuildingRenderer = L.svg({ padding: 0.5 });

const landmarkIcon = (type, label) => {
  if (type === 'mushola') {
    return L.divIcon({
      className: 'custom-landmark-icon',
      html: `<div style="display:flex;align-items:center;gap:5px;background:#F0FDF4;border:2px solid #0F766E;border-radius:8px;padding:3px 8px;box-shadow:0 2px 6px rgba(0,0,0,0.22);white-space:nowrap;font-size:11px;font-weight:800;color:#115E59;">
        <span style="display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:999px;background:#0F766E;color:#FEF08A;font-size:10px;">☪</span>
        ${label}
      </div>`,
      iconSize: [180, 26],
      iconAnchor: [16, 13],
    });
  }
  return L.divIcon({
    className: 'custom-landmark-icon',
    html: `<div style="display:flex;align-items:center;gap:5px;background:#FFFBEB;border:2px solid #B45309;border-radius:8px;padding:3px 8px;box-shadow:0 2px 6px rgba(0,0,0,0.22);white-space:nowrap;font-size:11px;font-weight:800;color:#78350F;">
      <span style="display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;border-radius:3px;background:#B45309;color:#fff;font-size:9px;">RW</span>
      ${label}
    </div>`,
    iconSize: [160, 26],
    iconAnchor: [16, 13],
  });
};

const pinIcon = L.divIcon({
  className: 'custom-pin-icon',
  html: `<div style="width:12px;height:12px;border-radius:999px;background:#0284c7;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.4);"></div>`,
  iconSize: [12, 12],
  iconAnchor: [6, 6],
});

function MapViewportController({
  focusTarget,
  activeBlockFeature,
  blocksData,
  onViewportChange,
}) {
  const map = useMap();

  const emitViewport = React.useCallback(() => {
    const b = map.getBounds();
    const padLat = (b.getNorth() - b.getSouth()) * 0.15;
    const padLon = (b.getEast() - b.getWest()) * 0.15;
    onViewportChange(map.getZoom(), {
      north: +(b.getNorth() + padLat).toFixed(5),
      south: +(b.getSouth() - padLat).toFixed(5),
      east: +(b.getEast() + padLon).toFixed(5),
      west: +(b.getWest() - padLon).toFixed(5),
    });
  }, [map, onViewportChange]);

  useMapEvents({
    zoomend: emitViewport,
    moveend: emitViewport,
  });

  useEffect(() => {
    emitViewport();
  }, [emitViewport]);

  useEffect(() => {
    if (focusTarget) {
      map.setView([focusTarget.lat, focusTarget.lon], focusTarget.zoom || 19, {
        animate: true,
      });
    }
  }, [map, focusTarget]);

  useEffect(() => {
    if (!activeBlockFeature || activeBlockFeature === 'ALL') return;
    const blockObj = blocksData.features.find(
      (f) => f.properties.id === activeBlockFeature
    );
    if (!blockObj) return;
    const bbox = turf.bbox(blockObj);
    map.fitBounds(
      [
        [bbox[1], bbox[0]],
        [bbox[3], bbox[2]],
      ],
      { padding: [24, 24], maxZoom: 18 }
    );
  }, [map, activeBlockFeature, blocksData]);

  return null;
}

export default function GisMap({
  buildings,
  annotations,
  roads,
  waterways,
  landuse,
  amenities,
  blocks,
  landmarks,
  mapMode,
  labelMode,
  showBlocks,
  activeBlock,
  selectedBuildingId,
  onSelectBuilding,
  onDoubleClickBuilding,
  onUpdateBuildingGeometry,
  onDeleteBuilding,
  onCreateFeature,
  onDeleteAnnotation,
  drawTarget,
  focusTarget,
  filteredIdsSet,
}) {
  const [currentZoom, setCurrentZoom] = useState(17);
  const [viewportBounds, setViewportBounds] = useState(null);
  const satGeoJsonRef = useRef(null);
  const lastSatClickRef = useRef({ id: null, time: 0 });
  const center = [-7.71415, 109.7325];

  const handleSatLayerClick = React.useCallback(
    (id) => {
      const now = Date.now();
      if (lastSatClickRef.current.id === id && now - lastSatClickRef.current.time < 400) {
        lastSatClickRef.current = { id: null, time: 0 };
        onDoubleClickBuilding(id);
      } else {
        lastSatClickRef.current = { id, time: now };
        onSelectBuilding(id);
      }
    },
    [onSelectBuilding, onDoubleClickBuilding]
  );

  const selectedSatFeature = useMemo(
    () => (mapMode !== 'denah' ? buildings.find((b) => b.properties.id === selectedBuildingId) || null : null),
    [mapMode, buildings, selectedBuildingId]
  );

  const buildingsById = useMemo(
    () => new Map(buildings.map((b) => [b.properties.id, b])),
    [buildings]
  );

  // Sinkronkan style & label pada mode Satelit + Outline (prioritaskan yang sudah bernama)
  useEffect(() => {
    if (mapMode === 'denah') return;
    const group = satGeoJsonRef.current;
    if (!group) return;

    const inViewLayers = [];
    group.eachLayer((layer) => {
      if (!layer.feature) return;
      const latest = buildingsById.get(layer.feature.properties.id);
      if (latest) layer.feature = latest;
      const p = layer.feature.properties;
      layer.setStyle(buildingStyle(layer.feature));

      if (layer.getTooltip()) layer.unbindTooltip();
      if (mapMode === 'satellite') return;

      const inView =
        !viewportBounds ||
        (p.lat >= viewportBounds.south &&
          p.lat <= viewportBounds.north &&
          p.lon >= viewportBounds.west &&
          p.lon <= viewportBounds.east);
      if (inView) inViewLayers.push(layer);
    });

    if (mapMode === 'satellite' || labelMode === 'none') return;

    if (currentZoom >= 15.5) {
      for (const layer of inViewLayers) {
        const p = layer.feature.properties;
        const ownerOrOsm = (p.nama_pemilik && p.nama_pemilik.trim()) || p.nama_osm;
        if (!ownerOrOsm) continue;
        const shortNum = p.nomor_rumah || (p.id || '').replace('RW06-', '');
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
  }, [mapMode, buildingsById, labelMode, currentZoom, viewportBounds, selectedBuildingId, filteredIdsSet]);

  const handleViewportChange = React.useCallback((z, bounds) => {
    setCurrentZoom(z);
    setViewportBounds(bounds);
  }, []);

  const buildingStyle = (feature) => {
    const id = feature.properties.id;
    const isSelected = id === selectedBuildingId;
    const isVisible = filteredIdsSet.has(id);
    const status = feature.properties.status_verifikasi || 'Belum diperiksa';
    const outlineColor = STATUS_COLOR_MAP[status] || '#64748B';
    const isUnclear = status === 'Tidak terlihat jelas';

    if (mapMode === 'satellite') {
      return {
        color: isSelected ? '#2563EB' : 'transparent',
        weight: isSelected ? 3 : 0,
        fillOpacity: 0,
        opacity: isVisible ? 1 : 0.1,
      };
    }

    return {
      color: isSelected ? '#38BDF8' : outlineColor,
      weight: isSelected ? 3.5 : 2.2,
      fillColor: outlineColor,
      fillOpacity: isVisible ? (isSelected ? 0.35 : 0.14) : 0.03,
      opacity: isVisible ? 1 : 0.18,
      dashArray: isUnclear ? '4 3' : undefined,
    };
  };

  const landuseStyle = (feature) => {
    const lu = feature.properties?.landuse || feature.properties?.natural || '';
    if (lu === 'cemetery') {
      return {
        color: '#6B7D5C',
        weight: 1.5,
        dashArray: '4 3',
        fillColor: 'url(#cemetery-pattern)',
        fillOpacity: 0.9,
      };
    }
    if (lu === 'farmland' || lu === 'meadow') {
      return {
        color: '#7E9660',
        weight: 1.2,
        fillColor: 'url(#paddy-pattern)',
        fillOpacity: 0.85,
      };
    }
    return {
      color: '#7CA462',
      weight: 1,
      fillColor: '#D6E8C8',
      fillOpacity: 0.5,
    };
  };

  const shouldShowBuildingLabel = (p) => {
    if (labelMode === 'none' || mapMode === 'satellite') return false;
    if (currentZoom < 18) return false;
    if (labelMode === 'owner') return Boolean(p.nama_pemilik && currentZoom >= 18);
    return true;
  };

  const getBuildingLabelText = (p) => {
    const shortNum = p.nomor_rumah || (p.id || '').replace('RW06-', '');
    if (labelMode === 'number') return shortNum;
    if (labelMode === 'owner') return p.nama_pemilik || shortNum;
    if (labelMode === 'both') {
      return p.nama_pemilik ? `${shortNum} — ${p.nama_pemilik}` : shortNum;
    }
    return '';
  };

  const buildingsKey = useMemo(
    () => `${mapMode}-${buildings.length}`,
    [mapMode, buildings.length]
  );

  return (
    <div
      className={`relative w-full h-[62vh] min-h-[420px] lg:h-[650px] rounded-xl overflow-hidden border border-slate-300 shadow-xs print-full ${
        mapMode === 'denah' ? 'bg-[#ECECE2]' : 'bg-slate-200'
      }`}
    >
      {/* SVG Pattern Definitions untuk Atap Genteng, Seng, Sawah, & Makam */}
      <svg
        aria-hidden="true"
        style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}
      >
        <defs>
          {/* Genteng Merah Bata */}
          <pattern id="roof-tile-brick" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(25)">
            <rect width="8" height="8" fill="#B55D43" />
            <line x1="0" y1="4" x2="8" y2="4" stroke="#964933" strokeWidth="1" />
            <line x1="4" y1="0" x2="4" y2="8" stroke="#C87258" strokeWidth="0.7" />
          </pattern>

          {/* Genteng Cokelat Tua */}
          <pattern id="roof-tile-brown" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-20)">
            <rect width="8" height="8" fill="#8C583A" />
            <line x1="0" y1="4" x2="8" y2="4" stroke="#6E4229" strokeWidth="1" />
            <line x1="4" y1="0" x2="4" y2="8" stroke="#A36D4D" strokeWidth="0.7" />
          </pattern>

          {/* Genteng Abu-abu */}
          <pattern id="roof-tile-gray" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(15)">
            <rect width="8" height="8" fill="#7D8590" />
            <line x1="0" y1="4" x2="8" y2="4" stroke="#5E6670" strokeWidth="1" />
            <line x1="4" y1="0" x2="4" y2="8" stroke="#969EA8" strokeWidth="0.7" />
          </pattern>

          {/* Atap Seng Bergelombang */}
          <pattern id="roof-zinc" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="#AAB3BD" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="#858F9B" strokeWidth="1.5" />
          </pattern>

          {/* Petak-Petak Persawahan Natural */}
          <pattern id="paddy-pattern" width="28" height="28" patternUnits="userSpaceOnUse">
            <rect width="28" height="28" fill="#C8DBA9" />
            <rect x="1" y="1" width="12" height="12" fill="#BFD49E" stroke="#8DA370" strokeWidth="0.8" />
            <rect x="15" y="1" width="12" height="12" fill="#CFE0B2" stroke="#8DA370" strokeWidth="0.8" />
            <rect x="1" y="15" width="12" height="12" fill="#CFE0B2" stroke="#8DA370" strokeWidth="0.8" />
            <rect x="15" y="15" width="12" height="12" fill="#B6CC94" stroke="#8DA370" strokeWidth="0.8" />
          </pattern>

          {/* Area Makam / Pemakaman */}
          <pattern id="cemetery-pattern" width="20" height="16" patternUnits="userSpaceOnUse">
            <rect width="20" height="16" fill="#D5DEC8" />
            <rect x="4" y="3" width="4" height="7" rx="1" fill="#94A3B8" stroke="#475569" strokeWidth="0.6" />
            <rect x="12" y="6" width="4" height="7" rx="1" fill="#94A3B8" stroke="#475569" strokeWidth="0.6" />
          </pattern>
        </defs>
      </svg>

      <MapContainer
        center={center}
        zoom={17}
        maxZoom={21}
        minZoom={14}
        preferCanvas={true}
        doubleClickZoom={false}
        zoomControl={false}
        className="w-full h-full"
        style={{ background: mapMode === 'denah' ? '#ECECE2' : '#E2E8F0' }}
      >
        <ZoomControl position="bottomright" />
        <ScaleControl position="bottomleft" imperial={false} />

        {/* Base Tile Layer (Satelit pada hybrid/satellite; latar pekarangan bersih pada denah digital) */}
        {mapMode !== 'denah' && (
          <TileLayer
            attribution="Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics"
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            maxZoom={21}
            maxNativeZoom={18}
          />
        )}

        <MapViewportController
          focusTarget={focusTarget}
          activeBlockFeature={activeBlock}
          blocksData={blocks}
          onViewportChange={handleViewportChange}
        />

        <GeomanControls
          drawTarget={drawTarget}
          onCreateFeature={onCreateFeature}
        />

        {/* Mode Denah Digital: Urutan Pane Bertingkat */}
        {mapMode === 'denah' && (
          <>
            <Pane name="pane-landuse" style={{ zIndex: 310 }}>
              <GeoJSON
                data={landuse}
                style={landuseStyle}
                onEachFeature={(feature, layer) => {
                  if (feature.properties?.name && currentZoom >= 16) {
                    layer.bindTooltip(feature.properties.name, {
                      permanent: true,
                      direction: 'center',
                      className: 'house-label-tooltip',
                    });
                  }
                }}
              />
            </Pane>

            <Pane name="pane-waterways" style={{ zIndex: 320 }}>
              <GeoJSON
                data={waterways}
                style={{ color: '#60A5FA', weight: 4.5, opacity: 0.9 }}
              />
            </Pane>

            <Pane name="pane-roads" style={{ zIndex: 330 }}>
              <GeoJSON
                data={roads}
                style={getRoadDigitalStyle}
                onEachFeature={(feature, layer) => {
                  if (feature.properties?.name && currentZoom >= 16) {
                    layer.bindTooltip(feature.properties.name, {
                      sticky: true,
                    });
                  }
                }}
              />
            </Pane>
          </>
        )}

        {/* Lapisan Blok Eksplorasi A-I (di bawah bangunan, tidak menghalangi klik) */}
        {showBlocks && (
          <Pane name="pane-blocks" style={{ zIndex: 305, pointerEvents: 'none' }}>
            <GeoJSON
              key={`blocks-${activeBlock}`}
              data={blocks}
              interactive={false}
              style={(feature) => {
                const isActive = activeBlock === feature.properties.id;
                return {
                  color: isActive ? '#2563EB' : '#D97706',
                  weight: isActive ? 2.5 : 1.2,
                  dashArray: '6 4',
                  fillColor: isActive ? '#3B82F6' : 'transparent',
                  fillOpacity: isActive ? 0.08 : 0,
                };
              }}
            />
          </Pane>
        )}

        {/* Lapisan Polygon & Ilustrasi Bangunan */}
        {mapMode === 'denah' ? (
          <BuildingRenderer
            buildings={buildings}
            filteredIdsSet={filteredIdsSet}
            selectedBuildingId={selectedBuildingId}
            labelMode={labelMode}
            currentZoom={currentZoom}
            viewportBounds={viewportBounds}
            onSelectBuilding={onSelectBuilding}
            onDoubleClickBuilding={onDoubleClickBuilding}
            onUpdateBuildingGeometry={onUpdateBuildingGeometry}
            onDeleteBuilding={onDeleteBuilding}
            showRoofDetails={true}
            showShadow={true}
          />
        ) : (
          <>
            <Pane name="pane-buildings" style={{ zIndex: 350 }}>
              <GeoJSON
                ref={satGeoJsonRef}
                key={buildingsKey}
                renderer={svgBuildingRenderer}
                pmIgnore={true}
                data={{ type: 'FeatureCollection', features: buildings }}
                style={buildingStyle}
                onEachFeature={(feature, layer) => {
                  const p = feature.properties;
                  layer.options.pmIgnore = true;
                  layer.on('click', () => handleSatLayerClick(p.id));
                  layer.on('dblclick', (e) => {
                    L.DomEvent.stopPropagation(e);
                    onDoubleClickBuilding(p.id);
                  });
                }}
              />
            </Pane>

            {selectedSatFeature && (
              <Pane name="pane-selected-sat" style={{ zIndex: 360 }}>
                <GeoJSON
                  key={`sel-sat-${selectedBuildingId}`}
                  data={selectedSatFeature}
                  style={{
                    color: '#38BDF8',
                    weight: 3.5,
                    fillColor: '#38BDF8',
                    fillOpacity: 0.28,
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
          </>
        )}

        {/* Lapisan Anotasi Manual (Area Tertutup Pohon, Batas RW, Batas Blok, Pin) */}
        {annotations.map((ann, idx) => {
          const kind = ann.properties?.annotation_type;
          if (ann.geometry.type === 'Point') {
            const [lon, lat] = ann.geometry.coordinates;
            return (
              <Marker key={`ann-${idx}`} position={[lat, lon]} icon={pinIcon}>
                <Popup>
                  <div className="text-xs space-y-1">
                    <p className="font-bold">{ann.properties?.label || 'Titik Penanda'}</p>
                    <button
                      type="button"
                      onClick={() => onDeleteAnnotation(ann.properties.id)}
                      className="text-red-600 underline font-semibold"
                    >
                      Hapus Penanda
                    </button>
                  </div>
                </Popup>
              </Marker>
            );
          }

          const annColor =
            kind === 'rw_boundary'
              ? '#DC2626'
              : kind === 'tree_cover'
              ? '#D97706'
              : '#0284C7';
          return (
            <GeoJSON
              key={`ann-${ann.properties?.id || idx}`}
              data={ann}
              style={{
                color: annColor,
                weight: kind === 'rw_boundary' ? 3 : 2,
                dashArray: kind === 'tree_cover' ? '5 4' : '8 4',
                fillColor: kind === 'tree_cover' ? '#FDE68A' : 'transparent',
                fillOpacity: kind === 'tree_cover' ? 0.25 : 0,
              }}
              onEachFeature={(f, l) => {
                const annId = f.properties?.id;
                const container = document.createElement('div');
                container.className = 'text-xs space-y-1.5';
                const title = document.createElement('p');
                title.className = 'font-bold text-slate-900';
                title.textContent = f.properties?.label || kind;
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'rounded bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-700';
                btn.textContent = 'Hapus Garis / Area Ini';
                btn.onclick = () => {
                  if (annId) onDeleteAnnotation(annId);
                };
                container.appendChild(title);
                container.appendChild(btn);
                l.bindPopup(container);
                l.on('pm:remove', () => {
                  if (annId) onDeleteAnnotation(annId);
                });
              }}
            />
          );
        })}

        {/* Fasilitas Umum OSM */}
        {amenities.features.map((am, idx) => {
          const [lon, lat] = am.geometry.coordinates;
          return (
            <Marker key={`am-${idx}`} position={[lat, lon]} icon={pinIcon}>
              {currentZoom >= 16 && am.properties.name && (
                <Tooltip permanent direction="top" className="house-label-tooltip">
                  {am.properties.name}
                </Tooltip>
              )}
            </Marker>
          );
        })}

        {/* Patokan Geografis Resmi (Gedung RW 06 & Musholla Al Hidayah RW 06) */}
        {landmarks.features.map((lm) => {
          const [lon, lat] = lm.geometry.coordinates;
          const isGedung = lm.properties.id.includes('GEDUNG');
          return (
            <Marker
              key={lm.properties.id}
              position={[lat, lon]}
              icon={landmarkIcon(
                isGedung ? 'gedung' : 'mushola',
                isGedung ? 'Gedung RW 06 (7PPM+9F5)' : 'Musholla Al Hidayah RW 06'
              )}
            >
              <Popup>
                <div className="text-xs space-y-1">
                  <p className="font-bold text-slate-900">{lm.properties.name}</p>
                  <p>Plus Code: <code>{lm.properties.plus_code}</code></p>
                  <p>Kawasan: {lm.properties.dusun}</p>
                  <p className="text-slate-500">
                    Koordinat: {lat}, {lon}
                  </p>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      {/* Indikator Arah Utara */}
      <div className="pointer-events-none absolute right-3 top-3 z-[400] flex flex-col items-center rounded-full border border-slate-300 bg-white/95 px-2.5 py-1.5 shadow-sm">
        <span className="text-[10px] font-extrabold text-slate-900">U</span>
        <span className="text-xs font-black leading-none text-slate-800">▲</span>
      </div>
    </div>
  );
}
