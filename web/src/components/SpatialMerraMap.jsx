import React, { useMemo, useState } from 'react';
import * as d3 from 'd3';

const MODES = [
  {
    id: 't2m_91_20',
    label: 'Temperatura 1991–2020',
    unit: '°C',
    domain: [17, 22.5, 25, 28],
    colors: ['#4b7fb3', '#e8e5c5', '#e9a97d', '#c65032'],
    callout: 'Media SCZ: 25,66 °C (17,7–27,7 °C)',
    stField: 'tmean_91_20',
  },
  {
    id: 'prcp_ann_91_20',
    label: 'Precipitación anual',
    unit: 'mm/año',
    domain: [700, 1050, 1350, 1780],
    colors: ['#efe5c3', '#bcd1ca', '#6a9bcc', '#1f4e78'],
    callout: 'Media SCZ: 1127,7 mm/año',
    stField: 'prcp_91_20',
  },
  {
    id: 'dt2m_shift',
    label: 'Cambio térmico ΔT',
    unit: '°C',
    domain: [0.3, 0.65, 0.95, 1.25],
    colors: ['#f5ecd2', '#efb987', '#d97757', '#9c2f1d'],
    callout: 'Promedio (2006–25 vs 1981–00): +0,75 °C',
    stField: null,
  },
  {
    id: 'dprcp_pct_shift',
    label: 'Cambio ΔP (%) + Viento',
    unit: '%',
    domain: [-30, -10, 0, 15, 28],
    colors: ['#8c5425', '#d9a86c', '#f5f4ed', '#84b8a8', '#2a6f63'],
    callout: 'Promedio ΔP: −17,4 % · Vectores 10 m',
    stField: null,
    showWind: true,
  },
];

export default function SpatialMerraMap({ data }) {
  const [modeId, setModeId] = useState('t2m_91_20');
  const [hoverCell, setHoverCell] = useState(null);

  const mode = MODES.find((m) => m.id === modeId);
  const sczFeature = useMemo(
    () => data.geo.bolivia.features.find((f) => f.properties.name.toLowerCase().includes('santa cruz')),
    [data.geo]
  );

  const W = 760;
  const H = 450;
  const { projection, pathGen } = useMemo(() => {
    const proj = d3.geoMercator().fitExtent([[40, 20], [W - 220, H - 20]], sczFeature);
    return { projection: proj, pathGen: d3.geoPath(proj) };
  }, [sczFeature]);

  const colorScale = useMemo(
    () => d3.scaleLinear().domain(mode.domain).range(mode.colors).clamp(true),
    [mode]
  );

  // Cell rectangle half-sizes in screen px (~0.625 deg lon x 0.5 deg lat)
  const [p0, p1] = [projection([-61.0, -17.0]), projection([-60.375, -17.5])];
  const cellW = Math.abs(p1[0] - p0[0]) + 1.2;
  const cellH = Math.abs(p1[1] - p0[1]) + 1.2;

  return (
    <div className="media-wide">
      <div className="chart-card">
        <div className="chart-header">
          <h3 className="chart-title">Distribución espacial MERRA-2 y contraste entre períodos</h3>
          <span className="chart-callout">{mode.callout}</span>
        </div>

        <div className="chart-controls">
          <div className="pill-group" role="tablist">
            {MODES.map((m) => (
              <button
                key={m.id}
                role="tab"
                aria-selected={m.id === modeId}
                className={`ctrl-pill ${m.id === modeId ? 'active' : ''}`}
                onClick={() => setModeId(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
          <defs>
            <clipPath id="sczClip">
              <path d={pathGen(sczFeature)} />
            </clipPath>
            <linearGradient id={`cb-${mode.id}`} x1="0" y1="1" x2="0" y2="0">
              {mode.colors.map((c, i) => (
                <stop key={i} offset={`${(i / (mode.colors.length - 1)) * 100}%`} stopColor={c} />
              ))}
            </linearGradient>
            <marker id="windHead" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto">
              <path d="M0,1 L7,4 L0,7 z" fill="#141413" />
            </marker>
          </defs>

          {/* Clipped MERRA-2 cells */}
          <g clipPath="url(#sczClip)">
            {data.merra2_grid_all.map((cell, idx) => {
              const [cx, cy] = projection([cell.lon, cell.lat]);
              const val = cell[mode.id];
              return (
                <rect
                  key={idx}
                  x={cx - cellW / 2}
                  y={cy - cellH / 2}
                  width={cellW}
                  height={cellH}
                  fill={colorScale(val)}
                  stroke={hoverCell === cell ? '#141413' : 'none'}
                  strokeWidth="1.2"
                  style={{ transition: 'fill 0.35s ease', cursor: 'crosshair' }}
                  onMouseEnter={() => setHoverCell(cell)}
                  onMouseLeave={() => setHoverCell(null)}
                />
              );
            })}

            {/* Optional 10m wind vectors */}
            {mode.showWind &&
              data.merra2_grid_scz.map((cell, idx) => {
                const [cx, cy] = projection([cell.lon, cell.lat]);
                const scale = 8.5;
                const x2 = cx + cell.u_91_20 * scale;
                const y2 = cy - cell.v_91_20 * scale;
                return (
                  <line
                    key={idx}
                    x1={cx}
                    y1={cy}
                    x2={x2}
                    y2={y2}
                    stroke="#141413"
                    strokeOpacity="0.68"
                    strokeWidth="1.25"
                    markerEnd="url(#windHead)"
                    pointerEvents="none"
                  />
                );
              })}
          </g>

          {/* Bold Santa Cruz outline */}
          <path d={pathGen(sczFeature)} fill="none" stroke="#141413" strokeWidth="1.7" pointerEvents="none" />

          {/* Station overlay dots in matching color scale */}
          {mode.stField &&
            data.stations
              .filter((s) => s[mode.stField] != null)
              .map((st) => {
                const [cx, cy] = projection([st.lon, st.lat]);
                return (
                  <g key={st.key} pointerEvents="none">
                    <circle
                      cx={cx}
                      cy={cy}
                      r={5.8}
                      fill={colorScale(st[mode.stField])}
                      stroke="#141413"
                      strokeWidth="1.4"
                    />
                  </g>
                );
              })}

          {/* Colorbar & Live Cell Inspector on Right Side */}
          <g transform={`translate(${W - 190}, 42)`}>
            <text x="0" y="-10" fontSize="11.5" fontFamily="Plus Jakarta Sans" fontWeight="600" fill="#141413">
              Escala ({mode.unit})
            </text>
            <rect x="0" y="0" width="16" height="190" rx="2" fill={`url(#cb-${mode.id})`} stroke="#c2c0b6" strokeWidth="0.8" />
            {mode.domain.map((val, i) => {
              const frac = i / (mode.domain.length - 1);
              const y = 190 * (1 - frac);
              return (
                <text key={val} x="24" y={y + 4} fontSize="11" fontFamily="JetBrains Mono" fill="#5e5d59">
                  {val > 0 && mode.id.startsWith('d') ? '+' : ''}{String(val).replace('.', ',')}
                </text>
              );
            })}

            {/* Hover Inspector */}
            <g transform="translate(0, 224)">
              <rect x="0" y="0" width="174" height="132" rx="6" fill="#f5f4ed" stroke="#dedcd1" strokeWidth="1" />
              <text x="12" y="22" fontSize="11" fontFamily="JetBrains Mono" fill="#73726c">
                {hoverCell ? 'CELDA MERRA-2' : 'PASE EL CURSOR'}
              </text>
              {hoverCell ? (
                <>
                  <text x="12" y="42" fontSize="11.5" fontFamily="JetBrains Mono" fill="#141413">
                    {hoverCell.lat.toFixed(2)}°S, {Math.abs(hoverCell.lon).toFixed(2)}°O
                  </text>
                  <text x="12" y="60" fontSize="11" fontFamily="Plus Jakarta Sans" fill="#5e5d59">
                    Altitud celda: {Math.round(hoverCell.elev)} m
                  </text>
                  <text x="12" y="88" fontSize="20" fontFamily="Plus Jakarta Sans" fontWeight="700" fill="#c6613f">
                    {hoverCell[mode.id] > 0 && mode.id.startsWith('d') ? '+' : ''}
                    {hoverCell[mode.id].toFixed(mode.id === 'prcp_ann_91_20' ? 0 : 2).replace('.', ',')} {mode.unit}
                  </text>
                  <text x="12" y="114" fontSize="10.5" fontFamily="Plus Jakarta Sans" fill="#5e5d59">
                    ΔT: +{hoverCell.dt2m_shift.toFixed(2).replace('.', ',')} °C · ΔP: {hoverCell.dprcp_pct_shift.toFixed(1).replace('.', ',')} %
                  </text>
                </>
              ) : (
                <>
                  <text x="12" y="48" fontSize="12" fontFamily="Plus Jakarta Sans" fill="#5e5d59">
                    Inspeccione cualquiera
                  </text>
                  <text x="12" y="66" fontSize="12" fontFamily="Plus Jakarta Sans" fill="#5e5d59">
                    de las 100 celdas dentro
                  </text>
                  <text x="12" y="84" fontSize="12" fontFamily="Plus Jakarta Sans" fill="#5e5d59">
                    de Santa Cruz.
                  </text>
                  {mode.stField && (
                    <text x="12" y="112" fontSize="10.5" fontFamily="Plus Jakarta Sans" fill="#73726c">
                      Círculos = estaciones SENAMHI
                    </text>
                  )}
                </>
              )}
            </g>
          </g>
        </svg>
      </div>
      <p className="figure-caption">
        <strong>Figura 2.</strong> Campos grillados de NASA POWER MERRA-2 (0,5° × 0,625°) recortados al límite oficial de Santa Cruz. El contraste (2006–2025) − (1981–2000) muestra un calentamiento generalizado (+0,75 °C de media, hasta +1,2 °C en la Chiquitanía) y una reducción pluviométrica media de −17,4 %.
      </p>
    </div>
  );
}
