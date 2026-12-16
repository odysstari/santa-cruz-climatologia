import React, { useState } from 'react';
import * as d3 from 'd3';

const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const fmt = (v, d = 2) => (v == null ? '—' : Number(v).toFixed(d).replace('.', ','));

const ETCCDI_META = {
  SU35: { name: 'Días calurosos (Tmax ≥ 35 °C)', unit: 'días', color: '#d97757' },
  TX90p: { name: 'Días cálidos > P90', unit: '%', color: '#c6613f' },
  TXx: { name: 'Máxima absoluta anual (TXx)', unit: '°C', color: '#9c2f1d' },
  R20mm: { name: 'Días con lluvia intensa (≥ 20 mm)', unit: 'días', color: '#2f6699' },
  RX1day: { name: 'Lluvia máxima en 24 h (RX1day)', unit: 'mm', color: '#6a9bcc' },
  TN10p: { name: 'Noches frías < P10', unit: '%', color: '#827dbd' },
  CS10: { name: 'Días de surazo (Tmin ≤ 10 °C)', unit: 'días', color: '#629987' },
  CDD: { name: 'Máx. racha seca consecutiva', unit: 'días', color: '#d99b38' },
};

export default function EnsoAndExtremesLab({ data }) {
  const [phaseFilter, setPhaseFilter] = useState('all');
  const [hoverDefYr, setHoverDefYr] = useState(null);
  const [hoverM26, setHoverM26] = useState(11);
  const [etKey, setEtKey] = useState('SU35');

  // --- (1) ENOS Wind Coupling ---
  const ewW = 540;
  const ewH = 300;
  const ewm = { top: 24, right: 18, bottom: 42, left: 46 };
  const seasons = ['DEF', 'MAM', 'JJA', 'SON'];
  const xSeas = d3.scaleBand().domain(seasons).range([ewm.left, ewW - ewm.right]).padding(0.22);
  const yPct = d3.scaleLinear().domain([0, 82]).range([ewH - ewm.bottom, ewm.top]);

  // --- (2) DEF ONI vs Temp Scatter ---
  const scW = 540;
  const scH = 300;
  const scm = { top: 20, right: 24, bottom: 42, left: 50 };
  const defRows = data.enso_seasonal.filter((r) => r.season === 'DEF');
  const xOni = d3.scaleLinear().domain([-2.0, 2.8]).range([scm.left, scW - scm.right]);
  const yDef = d3.scaleLinear().domain([-0.95, 1.9]).range([scH - scm.bottom, scm.top]);
  const phaseColor = { 'El Niño': '#d97757', Neutro: '#73726c', 'La Niña': '#6a9bcc' };

  // --- (3) 2026 Monthly Tracker ---
  const m26 = data.monitoring_2026;
  const mW = 540;
  const mH = 300;
  const mm = { top: 20, right: 44, bottom: 38, left: 44 };
  const xM26 = d3.scaleBand().domain(d3.range(1, 13)).range([mm.left, mW - mm.right]).padding(0.24);
  const yAn26 = d3.scaleLinear().domain([-2.0, 3.1]).range([mH - mm.bottom, mm.top]);
  const yOni26 = d3.scaleLinear().domain([-1.2, 3.2]).range([mH - mm.bottom, mm.top]);
  const m26Focus = m26.find((d) => d.month === hoverM26) || m26[10];

  const slvrLine26 = d3.line().defined((d) => d.slvr_t_anom != null).x((d) => xM26(d.month) + xM26.bandwidth() / 2).y((d) => yAn26(d.slvr_t_anom))(m26);
  const oniLine26 = d3.line().defined((d) => d.oni != null).x((d) => xM26(d.month) + xM26.bandwidth() / 2).y((d) => yOni26(d.oni))(m26);

  // --- (4) ETCCDI Explorer ---
  const etW = 540;
  const etH = 300;
  const etm = { top: 20, right: 20, bottom: 38, left: 48 };
  const etRows = data.etccdi_annual;
  const etTrend = data.etccdi_trends.find((t) => t.index === etKey);
  const etInfo = ETCCDI_META[etKey];
  const etVals = etRows.map((r) => r[etKey]).filter((v) => v != null);
  const xEt = d3.scaleLinear().domain([1979.3, 2025.7]).range([etm.left, etW - etm.right]);
  const yEt = d3.scaleLinear().domain([Math.min(0, d3.min(etVals) * 0.9), d3.max(etVals) * 1.12]).range([etH - etm.bottom, etm.top]);

  // Simple trend endpoints centered on 1991-2020 mean
  const slopeYr = (etTrend?.slope_dec || 0) / 10;
  const midVal = d3.median(etVals);
  const yEtStart = midVal + slopeYr * (1980 - 2002.5);
  const yEtEnd = midVal + slopeYr * (2025 - 2002.5);

  return (
    <div className="media-full">
      {/* Row 1: ENOS Wind Coupling + DEF ONI Scatter */}
      <div className="chart-pair" style={{ marginBottom: 18 }}>
        {/* (a) ENOS Wind Modulation */}
        <div className="chart-card">
          <div className="chart-header">
            <h3 className="chart-title">Mecanismo dinámico: ENOS modula SALLJ vs. surazos</h3>
            <span className="chart-callout">Viru Viru 24 h · 1985–2026</span>
          </div>
          <div className="legend-row">
            <span className="legend-btn"><span className="legend-swatch" style={{ background: '#d97757' }} />SALLJ NO–N (El Niño)</span>
            <span className="legend-btn"><span className="legend-swatch" style={{ background: '#ebc9b7' }} />SALLJ NO–N (La Niña)</span>
            <span className="legend-btn"><span className="legend-swatch" style={{ background: '#2f6699' }} />Surazos S–SE (El Niño)</span>
            <span className="legend-btn"><span className="legend-swatch" style={{ background: '#c5d9eb' }} />Surazos S–SE (La Niña)</span>
          </div>

          <svg viewBox={`0 0 ${ewW} ${ewH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
            {[0, 20, 40, 60, 80].map((v) => (
              <g key={v}>
                <line x1={ewm.left} y1={yPct(v)} x2={ewW - ewm.right} y2={yPct(v)} stroke="#dedcd1" strokeWidth="0.8" />
                <text x={ewm.left - 8} y={yPct(v) + 4} textAnchor="end" fontSize="11" fontFamily="Plus Jakarta Sans" fill="#5e5d59">{v}%</text>
              </g>
            ))}
            {data.enso_wind.map((row) => {
              const bx = xSeas(row.season);
              const bw = xSeas.bandwidth();
              const w = bw / 4.4;
              return (
                <g key={row.season}>
                  <rect x={bx} y={yPct(row.nw_en)} width={w} height={yPct(0) - yPct(row.nw_en)} rx="2" fill="#d97757" />
                  <rect x={bx + w + 2} y={yPct(row.nw_ln)} width={w} height={yPct(0) - yPct(row.nw_ln)} rx="2" fill="#ebc9b7" stroke="#d97757" strokeWidth="0.7" />
                  <rect x={bx + 2 * w + 8} y={yPct(row.s_en)} width={w} height={yPct(0) - yPct(row.s_en)} rx="2" fill="#2f6699" />
                  <rect x={bx + 3 * w + 10} y={yPct(row.s_ln)} width={w} height={yPct(0) - yPct(row.s_ln)} rx="2" fill="#c5d9eb" stroke="#2f6699" strokeWidth="0.7" />
                  {row.p_nw < 0.05 && (
                    <text x={bx + w} y={yPct(Math.max(row.nw_en, row.nw_ln)) - 5} textAnchor="middle" fontSize="11" fontWeight="700" fill="#c6613f">
                      {row.p_nw < 0.01 ? '**' : '*'}
                    </text>
                  )}
                  {row.p_s < 0.01 && (
                    <text x={bx + 3 * w + 9} y={yPct(Math.max(row.s_en, row.s_ln)) - 5} textAnchor="middle" fontSize="11" fontWeight="700" fill="#2f6699">
                      **
                    </text>
                  )}
                  <text x={bx + bw / 2} y={ewH - ewm.bottom + 18} textAnchor="middle" fontSize="11.5" fontFamily="Plus Jakarta Sans" fontWeight="600" fill="#141413">
                    {row.season}
                  </text>
                </g>
              );
            })}
            <line x1={ewm.left} y1={ewH - ewm.bottom} x2={ewW - ewm.right} y2={ewH - ewm.bottom} stroke="#c2c0b6" strokeWidth="1" />
          </svg>
          <div style={{ fontSize: 12, fontFamily: 'var(--font-sans)', color: '#5e5d59', marginTop: 6 }}>
            En El Niño, la SALLJ del NO–N sube <strong>+10,4 pp</strong> en DEF y <strong>+8,8 pp</strong> en SON, mientras los surazos caen hasta <strong>−7,3 pp</strong> en JJA (prueba Welch: * p&lt;0,05, ** p&lt;0,01).
          </div>
        </div>

        {/* (b) DEF ONI vs Temp Scatter */}
        <div className="chart-card">
          <div className="chart-header">
            <h3 className="chart-title">Teleconexión ENOS–temperatura en verano (DEF)</h3>
            <span className="chart-callout">r = +0,48 · p = 0,0008 (1980–2026)</span>
          </div>

          <div className="pill-group" style={{ marginBottom: 10 }}>
            {['all', 'El Niño', 'Neutro', 'La Niña'].map((ph) => (
              <button key={ph} className={`ctrl-pill ${phaseFilter === ph ? 'active' : ''}`} onClick={() => setPhaseFilter(ph)}>
                {ph === 'all' ? 'Todas las fases (46)' : ph}
              </button>
            ))}
          </div>

          <svg viewBox={`0 0 ${scW} ${scH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
            {[-0.5, 0, 0.5, 1.0, 1.5].map((t) => (
              <g key={t}>
                <line x1={scm.left} y1={yDef(t)} x2={scW - scm.right} y2={yDef(t)} stroke={t === 0 ? '#73726c' : '#dedcd1'} strokeWidth={t === 0 ? 1 : 0.8} />
                <text x={scm.left - 8} y={yDef(t) + 4} textAnchor="end" fontSize="11" fontFamily="Plus Jakarta Sans" fill="#5e5d59">
                  {t > 0 ? `+${String(t).replace('.', ',')}` : String(t).replace('.', ',').replace('-', '−')}°
                </text>
              </g>
            ))}
            {[-1.5, -0.5, 0.5, 1.5, 2.5].map((v) => (
              <text key={v} x={xOni(v)} y={scH - scm.bottom + 18} textAnchor="middle" fontSize="11" fontFamily="JetBrains Mono" fill="#5e5d59">
                {v > 0 ? `+${String(v).replace('.', ',')}` : String(v).replace('.', ',').replace('-', '−')}
              </text>
            ))}
            <line x1={xOni(0.5)} y1={scm.top} x2={xOni(0.5)} y2={scH - scm.bottom} stroke="#d97757" strokeDasharray="3 3" opacity="0.6" />
            <line x1={xOni(-0.5)} y1={scm.top} x2={xOni(-0.5)} y2={scH - scm.bottom} stroke="#6a9bcc" strokeDasharray="3 3" opacity="0.6" />

            {/* Regression line (r=+0.48) */}
            <line x1={xOni(-1.8)} y1={yDef(-0.40)} x2={xOni(2.55)} y2={yDef(0.51)} stroke="#141413" strokeWidth="1.8" />

            {defRows.map((r) => {
              const dimmed = phaseFilter !== 'all' && r.phase !== phaseFilter;
              const isH = hoverDefYr === r.seas_year;
              return (
                <g key={r.seas_year} style={{ cursor: 'pointer' }} onMouseEnter={() => setHoverDefYr(r.seas_year)} onMouseLeave={() => setHoverDefYr(null)}>
                  <circle
                    cx={xOni(r.oni)}
                    cy={yDef(r.tmean_anom)}
                    r={isH ? 7 : 5}
                    fill={phaseColor[r.phase]}
                    opacity={dimmed ? 0.14 : 0.88}
                    stroke={isH ? '#141413' : '#faf9f5'}
                    strokeWidth={isH ? 1.6 : 1.1}
                  />
                  {[1998, 2016, 2024, 2026].includes(r.seas_year) && !dimmed && (
                    <text
                      x={xOni(r.oni) + (r.seas_year === 2026 ? 9 : 7)}
                      y={yDef(r.tmean_anom) + (r.seas_year === 2026 ? -4 : 4)}
                      textAnchor="start"
                      fontSize="10"
                      fontFamily="JetBrains Mono"
                      fontWeight="700"
                      fill={r.seas_year === 2026 ? '#141413' : '#c6613f'}
                      stroke="#faf9f5"
                      strokeWidth="3"
                      paintOrder="stroke"
                    >
                      {r.seas_year}
                    </text>
                  )}
                </g>
              );
            })}
            <text x={(scm.left + scW - scm.right) / 2} y={scH - 6} textAnchor="middle" fontSize="11" fontFamily="Plus Jakarta Sans" fill="#5e5d59">
              Índice Oceánico de El Niño — ONI (DEF, °C)
            </text>
          </svg>

          <div style={{ fontSize: 12, fontFamily: 'var(--font-sans)', color: '#5e5d59', marginTop: 6 }}>
            {hoverDefYr ? (() => {
              const hr = defRows.find((d) => d.seas_year === hoverDefYr);
              return hr ? (
                <span>
                  Verano <strong style={{ color: '#141413' }}>DEF {hr.seas_year}</strong> ({hr.phase}): ONI ={' '}
                  <strong style={{ fontFamily: 'var(--font-mono)' }}>{hr.oni >= 0 ? '+' : ''}{fmt(hr.oni, 2)}</strong> · ΔT Santa Cruz ={' '}
                  <strong style={{ fontFamily: 'var(--font-mono)', color: '#c6613f' }}>{hr.tmean_anom >= 0 ? '+' : ''}{fmt(hr.tmean_anom, 2)} °C</strong>
                </span>
              ) : null;
            })() : (
              <span>Compuesto DEF: El Niño <strong>+0,23 °C</strong> vs La Niña <strong>−0,18 °C</strong>. En JJA la lluvia sube <strong>+33,8 %</strong> en El Niño (r = +0,38, p = 0,01).</span>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: Live 2026 Monthly El Niño Tracker + Interactive ETCCDI Extremes */}
      <div className="chart-pair">
        {/* (c) Live 2026 Monthly Tracker */}
        <div className="chart-card">
          <div className="chart-header">
            <h3 className="chart-title">Seguimiento mensual 2026 y desarrollo de El Niño</h3>
            <span className="chart-callout">ONI SON 2026: +2,73 °C</span>
          </div>
          <div className="legend-row">
            <span className="legend-btn"><span className="legend-swatch" style={{ background: '#629987' }} />SENAMHI (Ene–Jun)</span>
            <span className="legend-btn"><span className="legend-swatch" style={{ background: '#ebc9b7' }} />MERRA-2 (Ene–Nov)</span>
            <span className="legend-btn"><span className="legend-dot" style={{ background: '#141413' }} />Viru Viru (hasta 15 dic)</span>
            <span className="legend-btn"><span className="legend-dot" style={{ background: '#c6613f' }} />ONI 2026</span>
          </div>

          <svg viewBox={`0 0 ${mW} ${mH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
            {[-2, -1, 0, 1, 2, 3].map((v) => (
              <g key={v}>
                <line x1={mm.left} y1={yAn26(v)} x2={mW - mm.right} y2={yAn26(v)} stroke={v === 0 ? '#73726c' : '#dedcd1'} strokeWidth={v === 0 ? 1 : 0.8} />
                <text x={mm.left - 8} y={yAn26(v) + 4} textAnchor="end" fontSize="11" fontFamily="Plus Jakarta Sans" fill="#5e5d59">{v > 0 ? `+${v}` : v}°</text>
              </g>
            ))}
            {[-1, 0, 1, 2, 3].map((v) => (
              <text key={v} x={mW - mm.right + 8} y={yOni26(v) + 4} textAnchor="start" fontSize="10.5" fontFamily="JetBrains Mono" fill="#c6613f">
                {v > 0 ? `+${v}` : v}
              </text>
            ))}

            {m26.map((d) => {
              const bx = xM26(d.month);
              const bw = xM26.bandwidth();
              const isH = hoverM26 === d.month;
              return (
                <g key={d.month} style={{ cursor: 'pointer' }} onMouseEnter={() => setHoverM26(d.month)}>
                  {isH && <rect x={bx - 3} y={mm.top} width={bw + 6} height={mH - mm.top - mm.bottom} fill="#f0eee6" opacity="0.7" />}
                  {d.sen_t_anom != null && (
                    <rect
                      x={bx}
                      y={Math.min(yAn26(0), yAn26(d.sen_t_anom))}
                      width={bw * 0.48}
                      height={Math.abs(yAn26(d.sen_t_anom) - yAn26(0))}
                      rx="1.5"
                      fill="#629987"
                    />
                  )}
                  {d.merra_t_anom != null && (
                    <rect
                      x={bx + bw * 0.52}
                      y={Math.min(yAn26(0), yAn26(d.merra_t_anom))}
                      width={bw * 0.48}
                      height={Math.abs(yAn26(d.merra_t_anom) - yAn26(0))}
                      rx="1.5"
                      fill="#d97757"
                      opacity="0.58"
                    />
                  )}
                  <text x={bx + bw / 2} y={mH - mm.bottom + 18} textAnchor="middle" fontSize="10.5" fontFamily="Plus Jakarta Sans" fontWeight={isH ? '700' : '400'} fill={isH ? '#141413' : '#5e5d59'}>
                    {MONTHS[d.month - 1][0]}
                  </text>
                </g>
              );
            })}

            <path d={slvrLine26} fill="none" stroke="#141413" strokeWidth="1.8" pointerEvents="none" />
            <path d={oniLine26} fill="none" stroke="#c6613f" strokeWidth="2.3" strokeDasharray="5 3" pointerEvents="none" />
            {m26.filter((d) => d.oni != null).map((d) => (
              <circle key={d.month} cx={xM26(d.month) + xM26.bandwidth() / 2} cy={yOni26(d.oni)} r="3.5" fill="#c6613f" stroke="#faf9f5" strokeWidth="1.2" pointerEvents="none" />
            ))}
          </svg>

          <div style={{ marginTop: 8, paddingTop: 10, borderTop: '1px solid #dedcd1', fontFamily: 'var(--font-sans)', fontSize: 12, color: '#5e5d59', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
            <span><strong style={{ color: '#141413' }}>{MONTHS[m26Focus.month - 1]} 2026</strong> · ONI: <strong style={{ color: '#c6613f', fontFamily: 'var(--font-mono)' }}>{m26Focus.oni != null ? `${m26Focus.oni >= 0 ? '+' : ''}${fmt(m26Focus.oni, 2)}` : 'en curso'}</strong></span>
            <span>MERRA-2: <strong style={{ fontFamily: 'var(--font-mono)', color: '#141413' }}>{m26Focus.merra_t_anom != null ? `${m26Focus.merra_t_anom >= 0 ? '+' : ''}${fmt(m26Focus.merra_t_anom, 2)} °C` : '—'}</strong></span>
            <span>Viru Viru: <strong style={{ fontFamily: 'var(--font-mono)', color: '#141413' }}>{m26Focus.slvr_t_anom >= 0 ? '+' : ''}{fmt(m26Focus.slvr_t_anom, 2)} °C</strong> · NO {fmt(m26Focus.pct_nw, 0)} % / S {fmt(m26Focus.pct_s, 0)} %</span>
          </div>
        </div>

        {/* (d) Interactive ETCCDI Extremes Explorer */}
        <div className="chart-card">
          <div className="chart-header">
            <h3 className="chart-title">Extremos ETCCDI: {etInfo.name}</h3>
            <span className="chart-callout">
              Sen: {etTrend.slope_dec >= 0 ? '+' : ''}{fmt(etTrend.slope_dec, 2)} {etInfo.unit}/déc. ({etTrend.p_value < 0.0001 ? 'p < 0,0001' : `p = ${fmt(etTrend.p_value, 3)}`})
            </span>
          </div>

          <div className="pill-group" style={{ marginBottom: 12 }}>
            {Object.keys(ETCCDI_META).map((k) => (
              <button key={k} className={`ctrl-pill ${etKey === k ? 'active' : ''}`} onClick={() => setEtKey(k)}>
                {k}
              </button>
            ))}
          </div>

          <svg viewBox={`0 0 ${etW} ${etH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
            {yEt.ticks(5).map((v) => (
              <g key={v}>
                <line x1={etm.left} y1={yEt(v)} x2={etW - etm.right} y2={yEt(v)} stroke="#dedcd1" strokeWidth="0.8" />
                <text x={etm.left - 8} y={yEt(v) + 4} textAnchor="end" fontSize="11" fontFamily="Plus Jakarta Sans" fill="#5e5d59">{v}</text>
              </g>
            ))}
            {[1980, 1990, 2000, 2010, 2020].map((yr) => (
              <text key={yr} x={xEt(yr)} y={etH - etm.bottom + 18} textAnchor="middle" fontSize="11" fontFamily="Plus Jakarta Sans" fill="#5e5d59">{yr}</text>
            ))}
            {etRows.map((r) => {
              const val = r[etKey];
              if (val == null) return null;
              return (
                <rect
                  key={r.year}
                  x={xEt(r.year) - 3.6}
                  y={yEt(val)}
                  width={7.2}
                  height={Math.max(1, yEt(yEt.domain()[0]) - yEt(val))}
                  rx="1.5"
                  fill={etInfo.color}
                  opacity="0.72"
                  style={{ transition: 'all 0.3s ease' }}
                />
              );
            })}
            <line x1={xEt(1980)} y1={yEt(yEtStart)} x2={xEt(2025)} y2={yEt(yEtEnd)} stroke="#141413" strokeWidth="2.1" />
            <line x1={etm.left} y1={etH - etm.bottom} x2={etW - etm.right} y2={etH - etm.bottom} stroke="#c2c0b6" strokeWidth="1" />
          </svg>

          <div style={{ fontSize: 12, fontFamily: 'var(--font-sans)', color: '#5e5d59', marginTop: 6 }}>
            Media normal 1991–2020: <strong style={{ fontFamily: 'var(--font-mono)', color: '#141413' }}>{fmt(etTrend.mean_91_20, 1)} {etInfo.unit}</strong> · Tendencia 1980–2025:{' '}
            <strong style={{ fontFamily: 'var(--font-mono)', color: etTrend.p_value < 0.05 ? '#c6613f' : '#5e5d59' }}>
              {etTrend.slope_dec >= 0 ? '+' : ''}{fmt(etTrend.slope_dec, 2)} {etInfo.unit}/déc.
            </strong>
          </div>
        </div>
      </div>

      <p className="figure-caption">
        <strong>Figura 6.</strong> Integración ENOS, extremos y seguimiento 2026: pase el cursor por los meses de 2026 o seleccione cualquier índice ETCCDI para explorar la respuesta de Santa Cruz frente a El Niño y el calentamiento reciente.
      </p>
    </div>
  );
}
