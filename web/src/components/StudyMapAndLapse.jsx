import React, { useMemo, useState } from 'react';
import * as d3 from 'd3';

const fmt = (v, d = 1) => (v == null ? '—' : Number(v).toFixed(d).replace('.', ','));

export default function StudyMapAndLapse({ data }) {
  const [selectedKey, setSelectedKey] = useState('trompillo');
  const [hoveredKey, setHoveredKey] = useState(null);

  const activeKey = hoveredKey || selectedKey;
  const activeStation = data.stations.find((s) => s.key === activeKey) || data.stations[0];

  const sczFeature = useMemo(
    () => data.geo.bolivia.features.find((f) => f.properties.name.toLowerCase().includes('santa cruz')),
    [data.geo]
  );

  // Map projection
  const mapW = 540;
  const mapH = 440;
  const { pathGen, projection, insetPath } = useMemo(() => {
    const proj = d3.geoMercator().fitExtent([[26, 22], [mapW - 26, mapH - 22]], sczFeature);
    const insProj = d3.geoMercator().fitExtent([[8, 8], [108, 114]], data.geo.bolivia);
    return {
      projection: proj,
      pathGen: d3.geoPath(proj),
      insetPath: d3.geoPath(insProj),
    };
  }, [sczFeature, data.geo]);

  // Subtle terrain color scale for MERRA-2 elevation dots
  const elevColor = d3
    .scaleLinear()
    .domain([100, 350, 700, 1400, 2200])
    .range(['#dce8d8', '#e8e5c5', '#e3cfa6', '#d6a982', '#b87f60']);

  // Lapse rate scales
  const lrW = 470;
  const lrH = 340;
  const m = { top: 20, right: 20, bottom: 44, left: 48 };
  const xLR = d3.scaleLinear().domain([0, 2250]).range([m.left, lrW - m.right]);
  const yLR = d3.scaleLinear().domain([15, 28.8]).range([lrH - m.bottom, m.top]);

  const stationsWithTemp = data.stations.filter((s) => s.tmean_91_20 != null);
  const stLine = [
    { x: 50, y: data.lapse_rate_stations.intercept + data.lapse_rate_stations.slope * 0.05 },
    { x: 2200, y: data.lapse_rate_stations.intercept + data.lapse_rate_stations.slope * 2.2 },
  ];
  const mLine = [
    { x: 50, y: data.lapse_rate_merra2.intercept + data.lapse_rate_merra2.slope * 0.05 },
    { x: 2200, y: data.lapse_rate_merra2.intercept + data.lapse_rate_merra2.slope * 2.2 },
  ];

  // Careful label offsets on Santa Cruz map
  const labelOffsets = {
    trompillo: [-10, 14, 'end'],
    viruviru: [10, -6, 'start'],
    camiri: [10, 4, 'start'],
    concepcion: [0, -11, 'middle'],
    puertosuarez: [-10, -8, 'end'],
    robore: [10, 4, 'start'],
    sanignacio: [10, 4, 'start'],
    sanjavier: [-10, 12, 'end'],
    sanjose: [10, 4, 'start'],
    sanmatias: [-10, -6, 'end'],
    vallegrande: [0, 16, 'middle'],
    guarayos: [-10, -6, 'end'],
  };

  return (
    <div className="media-full">
      <div className="chart-pair">
        {/* Left: Interactive Map */}
        <div className="chart-card">
          <div className="chart-header">
            <h3 className="chart-title">Mapa interactivo: red de estaciones y malla MERRA-2</h3>
            <span className="chart-callout">12 estaciones · 100 celdas</span>
          </div>
          <div className="legend-row">
            <span className="legend-btn"><span className="legend-dot" style={{ background: '#d97757' }} />SENAMHI + METAR/GSOD (9)</span>
            <span className="legend-btn"><span className="legend-dot" style={{ background: '#6a9bcc' }} />METAR/GSOD (3)</span>
            <span className="legend-btn"><span className="legend-swatch" style={{ background: '#d6a982' }} />Relieve MERRA-2</span>
          </div>

          <svg viewBox={`0 0 ${mapW} ${mapH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
            {/* Neighbor Bolivia borders */}
            {data.geo.bolivia.features.map((ft) => {
              const isScz = ft.properties.name.toLowerCase().includes('santa cruz');
              return (
                <path
                  key={ft.properties.name}
                  d={pathGen(ft)}
                  fill={isScz ? '#f3f1e7' : '#faf9f5'}
                  stroke={isScz ? '#141413' : '#dedcd1'}
                  strokeWidth={isScz ? 1.5 : 0.8}
                  strokeDasharray={isScz ? 'none' : '3 3'}
                />
              );
            })}

            {/* Elevation shaded cells inside Santa Cruz */}
            {data.merra2_grid_scz.map((c, idx) => {
              const [cx, cy] = projection([c.lon, c.lat]);
              return (
                <circle
                  key={idx}
                  cx={cx}
                  cy={cy}
                  r={10.5}
                  fill={elevColor(c.elev)}
                  opacity={0.62}
                />
              );
            })}

            {/* Re-stroke crisp Santa Cruz border above relief cells */}
            <path d={pathGen(sczFeature)} fill="none" stroke="#141413" strokeWidth="1.5" />

            {/* Bolivia mini inset top-right */}
            <g transform={`translate(${mapW - 122}, 10)`}>
              <rect width="116" height="122" rx="4" fill="#faf9f5" stroke="#dedcd1" strokeWidth="1" />
              {data.geo.bolivia.features.map((ft) => {
                const isScz = ft.properties.name.toLowerCase().includes('santa cruz');
                return (
                  <path
                    key={ft.properties.name}
                    d={insetPath(ft)}
                    fill={isScz ? '#d97757' : '#e8e6dc'}
                    stroke="#73726c"
                    strokeWidth="0.5"
                  />
                );
              })}
              <text x="58" y="116" textAnchor="middle" fontSize="9" fontFamily="Plus Jakarta Sans" fill="#5e5d59">
                Bolivia
              </text>
            </g>

            {/* Stations */}
            {data.stations.map((st) => {
              const [cx, cy] = projection([st.lon, st.lat]);
              const isSelected = st.key === activeKey;
              const isSenamhi = Boolean(st.qc_id);
              const [dx, dy, anchor] = labelOffsets[st.key] || [8, 4, 'start'];
              return (
                <g
                  key={st.key}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHoveredKey(st.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  onClick={() => setSelectedKey(st.key)}
                >
                  {isSelected && (
                    <circle cx={cx} cy={cy} r={11} fill="rgba(217, 119, 87, 0.22)" stroke="#c6613f" strokeWidth="1.2" />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 6.5 : 5}
                    fill={isSenamhi ? '#d97757' : '#6a9bcc'}
                    stroke="#faf9f5"
                    strokeWidth="1.6"
                  />
                  <text
                    x={cx + dx}
                    y={cy + dy}
                    textAnchor={anchor}
                    fontSize={isSelected ? '11' : '9.6'}
                    fontFamily="Plus Jakarta Sans"
                    fontWeight={isSelected ? '700' : '500'}
                    fill={isSelected ? '#141413' : '#30302e'}
                  >
                    {st.short}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right: Linked Lapse Rate + Selected Station Inspector */}
        <div className="chart-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div className="chart-header">
              <h3 className="chart-title">Gradiente térmico altitudinal (1991–2020)</h3>
              <span className="chart-callout">−5,14 °C/km · R² = 0,99</span>
            </div>
            <div className="legend-row">
              <span className="legend-btn"><span className="legend-dot" style={{ background: '#d97757' }} />Estaciones (−5,14 °C/km)</span>
              <span className="legend-btn"><span className="legend-dot" style={{ background: '#6a9bcc' }} />MERRA-2 (−5,77 °C/km)</span>
            </div>

            <svg viewBox={`0 0 ${lrW} ${lrH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              {[16, 18, 20, 22, 24, 26, 28].map((t) => (
                <g key={t}>
                  <line x1={m.left} y1={yLR(t)} x2={lrW - m.right} y2={yLR(t)} stroke="#dedcd1" strokeWidth="0.8" />
                  <text x={m.left - 8} y={yLR(t) + 4} textAnchor="end" fontSize="11" fontFamily="Plus Jakarta Sans" fill="#5e5d59">
                    {t}°
                  </text>
                </g>
              ))}
              {[0, 500, 1000, 1500, 2000].map((alt) => (
                <text key={alt} x={xLR(alt)} y={lrH - m.bottom + 18} textAnchor="middle" fontSize="11" fontFamily="Plus Jakarta Sans" fill="#5e5d59">
                  {alt}
                </text>
              ))}
              <line x1={m.left} y1={lrH - m.bottom} x2={lrW - m.right} y2={lrH - m.bottom} stroke="#c2c0b6" strokeWidth="1" />
              <text x={(m.left + lrW - m.right) / 2} y={lrH - 6} textAnchor="middle" fontSize="11.5" fontFamily="Plus Jakarta Sans" fill="#5e5d59">
                Altitud verificada (m s.n.m.)
              </text>

              {/* MERRA-2 100 grid cells */}
              {data.merra2_grid_scz.map((c, idx) => (
                <circle key={idx} cx={xLR(c.elev)} cy={yLR(c.t2m_91_20)} r={3.2} fill="#6a9bcc" opacity={0.34} />
              ))}

              {/* Regression lines */}
              <line
                x1={xLR(mLine[0].x)} y1={yLR(mLine[0].y)}
                x2={xLR(mLine[1].x)} y2={yLR(mLine[1].y)}
                stroke="#6a9bcc" strokeWidth="1.6" strokeDasharray="5 4"
              />
              <line
                x1={xLR(stLine[0].x)} y1={yLR(stLine[0].y)}
                x2={xLR(stLine[1].x)} y2={yLR(stLine[1].y)}
                stroke="#d97757" strokeWidth="2.1"
              />

              {/* Station dots */}
              {stationsWithTemp.map((st) => {
                const isSel = st.key === activeKey;
                return (
                  <g
                    key={st.key}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHoveredKey(st.key)}
                    onMouseLeave={() => setHoveredKey(null)}
                    onClick={() => setSelectedKey(st.key)}
                  >
                    {isSel && (
                      <circle cx={xLR(st.alt_m)} cy={yLR(st.tmean_91_20)} r={10} fill="rgba(217,119,87,0.22)" stroke="#c6613f" strokeWidth="1.2" />
                    )}
                    <circle
                      cx={xLR(st.alt_m)}
                      cy={yLR(st.tmean_91_20)}
                      r={isSel ? 6 : 4.5}
                      fill="#d97757"
                      stroke="#faf9f5"
                      strokeWidth="1.4"
                    />
                    {(isSel || ['vallegrande', 'camiri', 'sanmatias', 'trompillo'].includes(st.key)) && (
                      <text
                        x={xLR(st.alt_m) + (st.alt_m > 1500 ? -10 : 9)}
                        y={yLR(st.tmean_91_20) + 4}
                        textAnchor={st.alt_m > 1500 ? 'end' : 'start'}
                        fontSize={isSel ? '11' : '9.5'}
                        fontFamily="Plus Jakarta Sans"
                        fontWeight={isSel ? '700' : '500'}
                        fill="#141413"
                      >
                        {st.short}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selected Station Inspector Card */}
          <div
            style={{
              background: '#f5f4ed',
              border: '1px solid #dedcd1',
              borderRadius: 8,
              padding: '14px 16px',
              marginTop: 12,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
              <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 15, color: '#141413' }}>
                {activeStation.name}
              </span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: '#5e5d59' }}>
                {activeStation.region} · {Math.round(activeStation.alt_m)} m
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
              <div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 14, fontWeight: 600, color: '#c6613f' }}>
                  {activeStation.tmean_91_20 != null ? `${fmt(activeStation.tmean_91_20, 2)} °C` : '—'}
                </div>
                <div style={{ fontFamily: 'var(--font-sans)', fontSize: 11, color: '#5e5d59' }}>Tmedia 91–20</div>
              </div>
              <div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 14, fontWeight: 600, color: '#2f6699' }}>
                  {activeStation.prcp_91_20 != null ? `${fmt(activeStation.prcp_91_20, 0)} mm` : '—'}
                </div>
                <div style={{ fontFamily: 'var(--font-sans)', fontSize: 11, color: '#5e5d59' }}>Lluvia anual</div>
              </div>
              <div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 14, fontWeight: 600, color: '#141413' }}>
                  {activeStation.wspd_mean_ms != null ? `${fmt(activeStation.wspd_mean_ms, 2)} m/s` : '—'}
                </div>
                <div style={{ fontFamily: 'var(--font-sans)', fontSize: 11, color: '#5e5d59' }}>Viento METAR</div>
              </div>
              <div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 14, fontWeight: 600, color: '#141413' }}>
                  {activeStation.r_tmean != null ? `r = ${fmt(activeStation.r_tmean, 2)}` : '—'}
                </div>
                <div style={{ fontFamily: 'var(--font-sans)', fontSize: 11, color: '#5e5d59' }}>Val. MERRA-2</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <p className="figure-caption">
        <strong>Figura 1.</strong> Haga clic o pase el cursor sobre cualquier estación en el mapa o en el diagrama de altitud para inspeccionar sus normales verificadas (1991–2020). Las altitudes de San Javier (535 m), Puerto Suárez (135 m) y San Matías (124 m) fueron corregidas mediante SRTM/OACI.
      </p>
    </div>
  );
}
