import React, { useState } from 'react';
import * as d3 from 'd3';

const fmt = (v, d = 2) => (v == null ? '—' : Number(v).toFixed(d).replace('.', ','));

export default function ValidationScorecard({ data }) {
  const [varTab, setVarTab] = useState('temp');
  const [focusStation, setFocusStation] = useState(null);

  const val = data.validation;
  const W = 500;
  const H = 350;
  const m = { top: 20, right: 20, bottom: 44, left: 52 };

  const isT = varTab === 'temp';
  const dom = isT ? [13.5, 32.5] : [0, 420];
  const xS = d3.scaleLinear().domain(dom).range([m.left, W - m.right]);
  const yS = d3.scaleLinear().domain(dom).range([H - m.bottom, m.top]);
  const pts = isT ? val.scatter_t : val.scatter_p;
  const stats = isT ? val.overall_t : val.overall_p;

  return (
    <div className="media-full">
      <div className="chart-pair">
        {/* Left: Interactive Scatter */}
        <div className="chart-card">
          <div className="chart-header">
            <h3 className="chart-title">
              Validación mensual SENAMHI vs. MERRA-2 ({isT ? 'Temperatura' : 'Precipitación'})
            </h3>
            <span className="chart-callout">r = {fmt(stats.r, 3)} · n = {stats.n.toLocaleString('es-BO')}</span>
          </div>

          <div className="pill-group" style={{ marginBottom: 12 }}>
            <button className={`ctrl-pill ${isT ? 'active' : ''}`} onClick={() => setVarTab('temp')}>
              Temperatura media (r = 0,879)
            </button>
            <button className={`ctrl-pill ${!isT ? 'active' : ''}`} onClick={() => setVarTab('prcp')}>
              Precipitación mensual (r = 0,901)
            </button>
            {focusStation && (
              <button className="ctrl-pill" onClick={() => setFocusStation(null)}>
                Limpiar filtro ×
              </button>
            )}
          </div>

          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
            {yS.ticks(5).map((t) => (
              <g key={t}>
                <line x1={m.left} y1={yS(t)} x2={W - m.right} y2={yS(t)} stroke="#dedcd1" strokeWidth="0.8" />
                <text x={m.left - 8} y={yS(t) + 4} textAnchor="end" fontSize="11" fontFamily="Plus Jakarta Sans" fill="#5e5d59">{t}</text>
              </g>
            ))}
            {xS.ticks(5).map((t) => (
              <text key={t} x={xS(t)} y={H - m.bottom + 18} textAnchor="middle" fontSize="11" fontFamily="Plus Jakarta Sans" fill="#5e5d59">{t}</text>
            ))}
            {/* 1:1 line */}
            <line x1={xS(dom[0])} y1={yS(dom[0])} x2={xS(dom[1])} y2={yS(dom[1])} stroke="#141413" strokeWidth="1.4" strokeDasharray="5 4" />

            {pts.map((p, idx) => {
              const xv = isT ? p.tmean : p.prcp;
              const yv = isT ? p.m_tmean : p.m_prcp;
              if (xv > dom[1] || yv > dom[1]) return null;
              const isMatch = !focusStation || p.station === focusStation;
              return (
                <circle
                  key={idx}
                  cx={xS(xv)}
                  cy={yS(yv)}
                  r={focusStation && isMatch ? 3.2 : 2.3}
                  fill={isT ? '#d97757' : '#2f6699'}
                  opacity={isMatch ? (focusStation ? 0.78 : 0.34) : 0.05}
                />
              );
            })}

            <line x1={m.left} y1={H - m.bottom} x2={W - m.right} y2={H - m.bottom} stroke="#c2c0b6" strokeWidth="1" />
            <text x={(m.left + W - m.right) / 2} y={H - 6} textAnchor="middle" fontSize="11.5" fontFamily="Plus Jakarta Sans" fill="#5e5d59">
              Estaciones SENAMHI ({isT ? '°C' : 'mm/mes'})
            </text>
            <text x={14} y={H / 2} transform={`rotate(-90, 14, ${H / 2})`} textAnchor="middle" fontSize="11.5" fontFamily="Plus Jakarta Sans" fill="#5e5d59">
              MERRA-2 ({isT ? '°C' : 'mm/mes'})
            </text>
          </svg>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginTop: 10, paddingTop: 10, borderTop: '1px solid #dedcd1', fontFamily: 'var(--font-sans)', fontSize: 12 }}>
            <div><span style={{ color: '#73726c' }}>Correlación:</span> <strong style={{ fontFamily: 'var(--font-mono)' }}>{fmt(stats.r, 3)}</strong></div>
            <div><span style={{ color: '#73726c' }}>Sesgo:</span> <strong style={{ fontFamily: 'var(--font-mono)' }}>{stats.bias >= 0 ? '+' : ''}{fmt(stats.bias, isT ? 2 : 1)} {isT ? '°C' : 'mm'}</strong></div>
            <div><span style={{ color: '#73726c' }}>RMSE:</span> <strong style={{ fontFamily: 'var(--font-mono)' }}>{fmt(stats.rmse, isT ? 2 : 1)} {isT ? '°C' : 'mm'}</strong></div>
          </div>
        </div>

        {/* Right: Clickable Station Validation Table */}
        <div className="chart-card">
          <div className="chart-header">
            <h3 className="chart-title">Desempeño por estación y sesgo topográfico (Δz)</h3>
            <span className="chart-callout">Clic para resaltar en dispersión</span>
          </div>

          <div className="editorial-table-wrap" style={{ margin: 0 }}>
            <table className="editorial-table" style={{ fontSize: 12.2 }}>
              <thead>
                <tr>
                  <th>Estación</th>
                  <th className="num">Δz (m)</th>
                  <th className="num">r(T)</th>
                  <th className="num">r(anom)</th>
                  <th className="num">Sesgo T</th>
                  <th className="num">r(P)</th>
                </tr>
              </thead>
              <tbody>
                {val.stations.map((s) => (
                  <tr
                    key={s.station}
                    className={focusStation === s.station ? 'selected' : ''}
                    style={{ cursor: s.obs_source === 'SENAMHI' ? 'pointer' : 'default' }}
                    onClick={() => s.obs_source === 'SENAMHI' && setFocusStation(focusStation === s.station ? null : s.station)}
                  >
                    <td style={{ fontWeight: 500, color: '#141413' }}>{s.name.replace(' de Velasco', '').replace(' de Chiquitos', '')}</td>
                    <td className="num">{s.dz_m > 0 ? `+${Math.round(s.dz_m)}` : Math.round(s.dz_m)}</td>
                    <td className="num">{fmt(s.r_tmean, 2)}</td>
                    <td className="num" style={{ color: '#c6613f', fontWeight: 600 }}>{fmt(s.r_tmean_anom, 2)}</td>
                    <td className="num">{s.bias_tmean >= 0 ? '+' : ''}{fmt(s.bias_tmean, 2)}°</td>
                    <td className="num">{s.r_prcp != null ? fmt(s.r_prcp, 2) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <p className="figure-caption">
        <strong>Figura 7.</strong> Validación punto-celda (1981–2025). Incluso tras remover el ciclo anual, las anomalías térmicas mensuales correlacionan entre <strong>r = 0,73 y 0,81</strong> en todas las estaciones. En viento mensual en Viru Viru (n = 498 meses), MERRA-2 logra r = 0,79 con sesgo de −1,16 m/s por suavización del chorro SALLJ.
      </p>
    </div>
  );
}
