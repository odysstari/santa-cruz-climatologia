import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';

const fmt = (v, d = 2) => (v == null ? '—' : Number(v).toFixed(d).replace('.', ','));

const SCROLL_BEATS = [
  {
    id: 0,
    eyebrow: '01 / CALENTAMIENTO ASIMÉTRICO',
    title: 'La temperatura aumenta +0,19 °C/década, liderada por las máximas diurnas',
    body: 'Entre 1980 y 2025, la temperatura media regional crece significativamente (p < 0,0001; +0,30 °C/década en MERRA-2). La temperatura máxima (Tmax: +0,33 °C/década) casi triplica la tasa de la mínima nocturna (Tmin: +0,12 °C/década), ampliando el estrés térmico vespertino.',
    mode: 'temp',
    showEnso: false,
    showMerra: true,
    show2026: false,
  },
  {
    id: 1,
    eyebrow: '02 / PULSOS DE EL NIÑO',
    title: 'Los récords de calor coinciden con episodios de El Niño sobre la tendencia',
    body: 'Al activar las bandas de fase ENOS, prácticamente todos los picos cálidos (1997–98, 2002, 2015–16 y 2023–24) corresponden a El Niño, culminando en 2023 (+1,26 °C, año más cálido) frente al mínimo de 1992 (−0,81 °C, post-Pinatubo).',
    mode: 'temp',
    showEnso: true,
    showMerra: true,
    show2026: true,
  },
  {
    id: 2,
    eyebrow: '03 / DESECACIÓN REGIONAL',
    title: 'La precipitación anual cayó −86,0 mm/década hasta el mínimo histórico de 2024',
    body: 'Tanto SENAMHI (−86,0 mm/década, p = 0,0001) como MERRA-2 (−90,6 mm/década) documentan una reducción sostenida, especialmente severa en San Ignacio (−147 mm/déc.) y Concepción (−142 mm/déc.). El extremo húmedo ocurrió en 1982 (+54,7 %) y el más seco en 2024 (−38,4 %).',
    mode: 'prcp',
    showEnso: true,
    showMerra: true,
    show2026: true,
  },
];

export default function ScrollyInterannual({ data }) {
  const [beatIdx, setBeatIdx] = useState(0);
  const [mode, setMode] = useState('temp');
  const [showEnso, setShowEnso] = useState(true);
  const [showMerra, setShowMerra] = useState(true);
  const [showTrend, setShowTrend] = useState(true);
  const [hoverYr, setHoverYr] = useState(null);
  const beatRefs = useRef([]);

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            const idx = Number(e.target.dataset.beat);
            const b = SCROLL_BEATS[idx];
            setBeatIdx(idx);
            setMode(b.mode);
            setShowEnso(b.showEnso);
            setShowMerra(b.showMerra);
          }
        });
      },
      { rootMargin: '-38% 0px -42% 0px', threshold: 0.05 }
    );
    beatRefs.current.forEach((el) => el && obs.observe(el));
    return () => obs.disconnect();
  }, []);

  const rows = data.interannual;
  const m26 = data.monitoring_2026;
  const t26Merra = d3.mean(m26.filter((d) => d.month <= 11), (d) => d.merra_t_anom);
  const t26Slvr = d3.mean(m26, (d) => d.slvr_t_anom);
  const p26Merra = d3.mean(m26.filter((d) => d.month <= 11), (d) => d.merra_p_anom_pct);

  const W = 740;
  const H = 390;
  const m = { top: 24, right: 26, bottom: 40, left: 54 };

  const xScale = d3.scaleLinear().domain([1979.2, 2027.8]).range([m.left, W - m.right]);
  const yScale =
    mode === 'temp'
      ? d3.scaleLinear().domain([-1.75, 1.85]).range([H - m.bottom, m.top])
      : d3.scaleLinear().domain([-52, 68]).range([H - m.bottom, m.top]);

  const yTicks = mode === 'temp' ? [-1.5, -1.0, -0.5, 0, 0.5, 1.0, 1.5] : [-40, -20, 0, 20, 40, 60];
  const barW = Math.max(5, (W - m.left - m.right) / 56);

  // Linear/Sen visual trend line matching verified Theil-Sen slopes
  const trendStart = mode === 'temp' ? -0.57 : 18.8;
  const trendEnd = mode === 'temp' ? 0.28 : -15.8;

  const merraLine = d3
    .line()
    .defined((d) => (mode === 'temp' ? d.t2m_anom != null : d.merra_prcp_anom_pct != null))
    .x((d) => xScale(d.year))
    .y((d) => yScale(mode === 'temp' ? d.t2m_anom : d.merra_prcp_anom_pct))(rows);

  const hoverRow = hoverYr != null ? rows.find((r) => r.year === hoverYr) : null;

  return (
    <section id="interanual" className="scrolly-section">
      <div className="reading-col" style={{ marginBottom: 24 }}>
        <div className="section-eyebrow">04 · Variabilidad interanual y tendencias</div>
        <h2 className="editorial-h2">Cuatro décadas de calentamiento asimétrico, desecación y pulsos de El Niño (1980–2026)</h2>
      </div>

      <div className="scrolly-grid">
        <div className="scrolly-steps">
          {SCROLL_BEATS.map((b, idx) => (
            <div
              key={b.id}
              data-beat={idx}
              ref={(el) => (beatRefs.current[idx] = el)}
              className={`scrolly-beat ${idx === beatIdx ? 'active' : ''}`}
              onClick={() => {
                setBeatIdx(idx);
                setMode(b.mode);
                setShowEnso(b.showEnso);
                setShowMerra(b.showMerra);
              }}
            >
              <div className="scrolly-beat-num">{b.eyebrow}</div>
              <h3>{b.title}</h3>
              <p>{b.body}</p>
            </div>
          ))}
        </div>

        <div className="scrolly-sticky">
          <div className="chart-card">
            <div className="chart-header">
              <h3 className="chart-title">
                {mode === 'temp'
                  ? 'Anomalías anuales de temperatura (1980–2026*)'
                  : 'Anomalías anuales de precipitación acumulada (1980–2026*)'}
              </h3>
              <span className="chart-callout">
                {mode === 'temp' ? 'Sen: +0,19 °C/déc. (p<0,0001)' : 'Sen: −86,0 mm/déc. (p=0,0001)'}
              </span>
            </div>

            <div className="chart-controls">
              <div className="pill-group">
                <button className={`ctrl-pill ${mode === 'temp' ? 'active' : ''}`} onClick={() => setMode('temp')}>
                  Temperatura (°C)
                </button>
                <button className={`ctrl-pill ${mode === 'prcp' ? 'active' : ''}`} onClick={() => setMode('prcp')}>
                  Precipitación (%)
                </button>
              </div>
              <div className="legend-row" style={{ margin: 0 }}>
                <button className={`legend-btn ${!showMerra ? 'muted' : ''}`} onClick={() => setShowMerra((v) => !v)}>
                  <span className="legend-dot" style={{ background: '#30302e' }} />MERRA-2
                </button>
                <button className={`legend-btn ${!showTrend ? 'muted' : ''}`} onClick={() => setShowTrend((v) => !v)}>
                  <span className="legend-swatch" style={{ background: '#141413' }} />Tendencia
                </button>
                <button className={`legend-btn ${!showEnso ? 'muted' : ''}`} onClick={() => setShowEnso((v) => !v)}>
                  <span className="legend-swatch" style={{ background: '#ebc9b7' }} />El Niño / La Niña
                </button>
              </div>
            </div>

            <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              {/* ENSO year shading */}
              {showEnso &&
                rows.map((r) => {
                  if (r.phase_yr === 'Neutro') return null;
                  return (
                    <rect
                      key={`en-${r.year}`}
                      x={xScale(r.year - 0.48)}
                      y={m.top}
                      width={xScale(r.year + 0.48) - xScale(r.year - 0.48)}
                      height={H - m.top - m.bottom}
                      fill={r.phase_yr === 'El Niño' ? '#d97757' : '#6a9bcc'}
                      opacity={0.11}
                    />
                  );
                })}
              {showEnso && (
                <rect
                  x={xScale(2025.52)}
                  y={m.top}
                  width={xScale(2026.48) - xScale(2025.52)}
                  height={H - m.top - m.bottom}
                  fill="#d97757"
                  opacity={0.14}
                />
              )}

              {/* Gridlines */}
              {yTicks.map((t) => (
                <g key={t}>
                  <line
                    x1={m.left}
                    y1={yScale(t)}
                    x2={W - m.right}
                    y2={yScale(t)}
                    stroke={t === 0 ? '#73726c' : '#dedcd1'}
                    strokeWidth={t === 0 ? 1.1 : 0.8}
                  />
                  <text x={m.left - 8} y={yScale(t) + 4} textAnchor="end" fontSize="11" fontFamily="Plus Jakarta Sans" fill="#5e5d59">
                    {t > 0 ? `+${String(t).replace('.', ',')}` : String(t).replace('.', ',').replace('-', '−')}
                    {mode === 'temp' ? '°' : '%'}
                  </text>
                </g>
              ))}

              {/* X-axis years */}
              {[1980, 1985, 1990, 1995, 2000, 2005, 2010, 2015, 2020, 2025].map((yr) => (
                <text key={yr} x={xScale(yr)} y={H - m.bottom + 18} textAnchor="middle" fontSize="11" fontFamily="Plus Jakarta Sans" fill="#5e5d59">
                  {yr}
                </text>
              ))}

              {/* Annual SENAMHI bars */}
              {rows.map((r) => {
                const val = mode === 'temp' ? r.tmean_anom : r.prcp_anom_pct;
                if (val == null) return null;
                const y0 = yScale(0);
                const yv = yScale(val);
                const isH = hoverYr === r.year;
                const posColor = mode === 'temp' ? '#d97757' : '#629987';
                const negColor = mode === 'temp' ? '#6a9bcc' : '#c68a3e';
                return (
                  <rect
                    key={r.year}
                    x={xScale(r.year) - barW / 2}
                    y={Math.min(y0, yv)}
                    width={barW}
                    height={Math.max(1, Math.abs(yv - y0))}
                    rx="1.5"
                    fill={val >= 0 ? posColor : negColor}
                    opacity={isH ? 1 : 0.82}
                    stroke={isH ? '#141413' : 'none'}
                    strokeWidth="1"
                    style={{ transition: 'all 0.35s ease', cursor: 'pointer' }}
                    onMouseEnter={() => setHoverYr(r.year)}
                    onMouseLeave={() => setHoverYr(null)}
                  />
                );
              })}

              {/* MERRA-2 line */}
              {showMerra && (
                <path d={merraLine} fill="none" stroke="#30302e" strokeWidth="1.55" opacity="0.85" pointerEvents="none" />
              )}

              {/* Theil-Sen trend line */}
              {showTrend && (
                <line
                  x1={xScale(1980)}
                  y1={yScale(trendStart)}
                  x2={xScale(2025)}
                  y2={yScale(trendEnd)}
                  stroke="#141413"
                  strokeWidth="2.2"
                  pointerEvents="none"
                />
              )}

              {/* 2026* Provisional Markers */}
              {mode === 'temp' ? (
                <g style={{ cursor: 'pointer' }} onMouseEnter={() => setHoverYr(2026)} onMouseLeave={() => setHoverYr(null)}>
                  <circle cx={xScale(2026)} cy={yScale(t26Merra)} r="6.5" fill="#d97757" stroke="#141413" strokeWidth="1.4" />
                  <circle cx={xScale(2026)} cy={yScale(t26Slvr)} r="4.8" fill="#d99b38" stroke="#141413" strokeWidth="1.2" />
                  <text x={xScale(2026) + 2} y={yScale(t26Merra) - 12} textAnchor="middle" fontSize="10" fontFamily="JetBrains Mono" fontWeight="600" fill="#c6613f">
                    2026*
                  </text>
                </g>
              ) : (
                <g style={{ cursor: 'pointer' }} onMouseEnter={() => setHoverYr(2026)} onMouseLeave={() => setHoverYr(null)}>
                  <circle cx={xScale(2026)} cy={yScale(p26Merra)} r="6.5" fill="#629987" stroke="#141413" strokeWidth="1.4" />
                  <text x={xScale(2026) + 2} y={yScale(p26Merra) - 12} textAnchor="middle" fontSize="10" fontFamily="JetBrains Mono" fontWeight="600" fill="#2a6f63">
                    2026*
                  </text>
                </g>
              )}

              {/* Highlight annotations */}
              {mode === 'temp' ? (
                <>
                  <text x={xScale(2023) - 6} y={yScale(1.26) - 14} textAnchor="end" fontSize="10.5" fontFamily="Plus Jakarta Sans" fontWeight="700" fill="#c6613f">
                    2023 (+1,26 °C)
                  </text>
                  <text x={xScale(1992) - 8} y={yScale(-0.81) + 22} textAnchor="end" fontSize="10.5" fontFamily="Plus Jakarta Sans" fontWeight="700" fill="#2f6699">
                    1992 (−0,81 °C)
                  </text>
                </>
              ) : (
                <>
                  <text x={xScale(1982) + 8} y={yScale(54.7) + 4} textAnchor="start" fontSize="10.5" fontFamily="Plus Jakarta Sans" fontWeight="700" fill="#2a6f63">
                    1982 (+54,7 %)
                  </text>
                  <text x={xScale(2024) - 8} y={yScale(-38.4) + 14} textAnchor="end" fontSize="10.5" fontFamily="Plus Jakarta Sans" fontWeight="700" fill="#8c5425">
                    2024 (−38,4 %)
                  </text>
                </>
              )}
            </svg>

            {/* Year inspector strip */}
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #dedcd1', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, fontFamily: 'var(--font-sans)', fontSize: 12.5, color: '#5e5d59' }}>
              {hoverYr === 2026 ? (
                <>
                  <span><strong style={{ color: '#141413' }}>2026* (provisional, El Niño ONI +2,73)</strong></span>
                  <span>MERRA-2 Ene–Nov: <strong style={{ color: '#c6613f', fontFamily: 'var(--font-mono)' }}>+{fmt(t26Merra, 2)} °C</strong> · <strong style={{ color: '#2a6f63', fontFamily: 'var(--font-mono)' }}>+{fmt(p26Merra, 1)} %</strong></span>
                  <span>Viru Viru METAR: <strong style={{ color: '#141413', fontFamily: 'var(--font-mono)' }}>+{fmt(t26Slvr, 2)} °C</strong></span>
                </>
              ) : hoverRow ? (
                <>
                  <span><strong style={{ color: '#141413' }}>Año {hoverRow.year}</strong> · Fase ENOS: <strong style={{ color: hoverRow.phase_yr === 'El Niño' ? '#c6613f' : hoverRow.phase_yr === 'La Niña' ? '#2f6699' : '#5e5d59' }}>{hoverRow.phase_yr}</strong></span>
                  <span>ΔT SENAMHI: <strong style={{ fontFamily: 'var(--font-mono)', color: '#141413' }}>{hoverRow.tmean_anom >= 0 ? '+' : ''}{fmt(hoverRow.tmean_anom, 2)} °C</strong></span>
                  <span>ΔP SENAMHI: <strong style={{ fontFamily: 'var(--font-mono)', color: '#141413' }}>{hoverRow.prcp_anom_pct >= 0 ? '+' : ''}{fmt(hoverRow.prcp_anom_pct, 1)} %</strong></span>
                </>
              ) : (
                <span>Pase el cursor sobre cualquier barra anual (1980–2026*) para inspeccionar anomalías y fase ENOS.</span>
              )}
            </div>
          </div>
          <p className="figure-caption">
            <strong>Figura 4.</strong> Serie compuesta de 9 estaciones SENAMHI y MERRA-2 (anomalías respecto a 1991–2020). Bandas rosadas = El Niño; celestes = La Niña. *2026 provisional (MERRA-2 Ene–Nov y Viru Viru hasta 15 dic).
          </p>
        </div>
      </div>
    </section>
  );
}
