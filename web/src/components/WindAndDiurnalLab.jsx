import React, { useState } from 'react';
import * as d3 from 'd3';

const fmt = (v, d = 1) => (v == null ? '—' : Number(v).toFixed(d).replace('.', ','));

const WIND_BINS = [
  { key: '0.5-2', label: '0,5–2 m/s', color: '#c5d9eb' },
  { key: '2-4', label: '2–4 m/s', color: '#6a9bcc' },
  { key: '4-6', label: '4–6 m/s', color: '#2f6699' },
  { key: '6-9', label: '6–9 m/s', color: '#d97757' },
  { key: '>9', label: '> 9 m/s', color: '#9c2f1d' },
];

const ROSE_MODES = [
  { id: 'viruviru:DEF', group: 'Viru Viru 24 h', label: 'DEF (Verano)', st: 'viruviru', per: 'DEF', rmax: 32 },
  { id: 'viruviru:MAM', group: 'Viru Viru 24 h', label: 'MAM (Otoño)', st: 'viruviru', per: 'MAM', rmax: 32 },
  { id: 'viruviru:JJA', group: 'Viru Viru 24 h', label: 'JJA (Invierno)', st: 'viruviru', per: 'JJA', rmax: 32 },
  { id: 'viruviru:SON', group: 'Viru Viru 24 h', label: 'SON (Primav.)', st: 'viruviru', per: 'SON', rmax: 32 },
  { id: 'trompillo:Anual', group: 'Ecorregiones', label: 'El Trompillo', st: 'trompillo', per: 'Anual', rmax: 32 },
  { id: 'camiri:Anual', group: 'Ecorregiones', label: 'Camiri (Chaco)', st: 'camiri', per: 'Anual', rmax: 18 },
  { id: 'concepcion:Anual', group: 'Ecorregiones', label: 'Concepción', st: 'concepcion', per: 'Anual', rmax: 22 },
  { id: 'puertosuarez:Anual', group: 'Ecorregiones', label: 'Pto. Suárez', st: 'puertosuarez', per: 'Anual', rmax: 18 },
];

const SECTORS_16 = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];

export default function WindAndDiurnalLab({ data }) {
  const [roseId, setRoseId] = useState('viruviru:JJA');
  const [hoverSec, setHoverSec] = useState(null);
  const [diurnalMode, setDiurnalMode] = useState('slvr_wind');
  const [hoverHour, setHoverHour] = useState(13);
  const [distTab, setDistTab] = useState('boxes');

  // --- WIND ROSE ---
  const rSpec = ROSE_MODES.find((r) => r.id === roseId) || ROSE_MODES[0];
  const rData = data.wind_roses[rSpec.st]?.[rSpec.per];
  const cx = 185;
  const cy = 185;
  const R = 138;
  const rScale = d3.scaleLinear().domain([0, rSpec.rmax]).range([12, R]);
  const arcGen = d3.arc();
  const hoverSectorObj = hoverSec != null && rData ? rData.sectors.find((s) => s.sector_idx === hoverSec) : null;

  // --- DIURNAL CYCLE ---
  const dW = 540;
  const dH = 320;
  const dm = { top: 20, right: 20, bottom: 40, left: 48 };
  const xHr = d3.scaleLinear().domain([0, 23]).range([dm.left, dW - dm.right]);

  let diurnalSeries = [];
  let yDiurnalDom = [16, 33];
  let yDiurnalUnit = '°C';
  let diurnalTitle = '';

  if (diurnalMode === 'slvr_wind') {
    diurnalTitle = 'Velocidad del viento por hora local: Viru Viru (METAR 24 h vs MERRA-2)';
    yDiurnalDom = [2.4, 8.4];
    yDiurnalUnit = 'm/s';
    diurnalSeries = [
      { label: 'METAR JJA (Invierno)', color: '#c46686', dash: '', pts: data.diurnal.slvr_metar.JJA, field: 'wspd_ms' },
      { label: 'METAR SON (Primav.)', color: '#d97757', dash: '', pts: data.diurnal.slvr_metar.SON, field: 'wspd_ms' },
      { label: 'METAR DEF (Verano)', color: '#2f6699', dash: '', pts: data.diurnal.slvr_metar.DEF, field: 'wspd_ms' },
      { label: 'MERRA-2 JJA', color: '#c46686', dash: '5 4', pts: data.diurnal.merra2.viruviru.JJA, field: 'wspd_ms' },
      { label: 'MERRA-2 DEF', color: '#2f6699', dash: '5 4', pts: data.diurnal.merra2.viruviru.DEF, field: 'wspd_ms' },
    ];
  } else if (diurnalMode === 'slvr_temp') {
    diurnalTitle = 'Temperatura horaria en Viru Viru: METAR 24 h vs MERRA-2';
    yDiurnalDom = [16, 33];
    yDiurnalUnit = '°C';
    diurnalSeries = [
      { label: 'METAR DEF (Verano)', color: '#d97757', dash: '', pts: data.diurnal.slvr_metar.DEF, field: 'temp_c' },
      { label: 'MERRA-2 DEF', color: '#d97757', dash: '5 4', pts: data.diurnal.merra2.viruviru.DEF, field: 'temp_c' },
      { label: 'METAR JJA (Invierno)', color: '#2f6699', dash: '', pts: data.diurnal.slvr_metar.JJA, field: 'temp_c' },
      { label: 'MERRA-2 JJA', color: '#2f6699', dash: '5 4', pts: data.diurnal.merra2.viruviru.JJA, field: 'temp_c' },
    ];
  } else if (diurnalMode === 'eco_temp') {
    diurnalTitle = 'Contraste diurno de temperatura por ecorregión (MERRA-2 LST)';
    yDiurnalDom = [12, 36];
    yDiurnalUnit = '°C';
    diurnalSeries = [
      { label: 'Puerto Suárez (135 m)', color: '#d97757', dash: '', pts: data.diurnal.merra2.puertosuarez.Anual, field: 'temp_c' },
      { label: 'Viru Viru (373 m)', color: '#d99b38', dash: '', pts: data.diurnal.merra2.viruviru.Anual, field: 'temp_c' },
      { label: 'Camiri (810 m)', color: '#629987', dash: '', pts: data.diurnal.merra2.camiri.Anual, field: 'temp_c' },
      { label: 'Vallegrande (1998 m)', color: '#827dbd', dash: '', pts: data.diurnal.merra2.vallegrande.Anual, field: 'temp_c' },
    ];
  } else {
    diurnalTitle = 'Contraste diurno de humedad relativa por ecorregión (MERRA-2 LST)';
    yDiurnalDom = [30, 96];
    yDiurnalUnit = '%';
    diurnalSeries = [
      { label: 'Vallegrande (1998 m)', color: '#827dbd', dash: '', pts: data.diurnal.merra2.vallegrande.Anual, field: 'relh_pct' },
      { label: 'Viru Viru (373 m)', color: '#d99b38', dash: '', pts: data.diurnal.merra2.viruviru.Anual, field: 'relh_pct' },
      { label: 'Camiri (810 m)', color: '#629987', dash: '', pts: data.diurnal.merra2.camiri.Anual, field: 'relh_pct' },
      { label: 'Puerto Suárez (135 m)', color: '#d97757', dash: '', pts: data.diurnal.merra2.puertosuarez.Anual, field: 'relh_pct' },
    ];
  }

  const yDiu = d3.scaleLinear().domain(yDiurnalDom).range([dH - dm.bottom, dm.top]);

  return (
    <div className="media-full">
      {/* Top Pair: Interactive Wind Rose + Interactive 24h Diurnal Cycle */}
      <div className="chart-pair" style={{ marginBottom: 20 }}>
        {/* Left: Polar Wind Rose */}
        <div className="chart-card">
          <div className="chart-header">
            <h3 className="chart-title">Rosa de vientos interactiva (1980–2026)</h3>
            <span className="chart-callout">Calmas: {rData ? fmt(rData.calm_pct, 1) : '—'} %</span>
          </div>

          <div className="pill-group" style={{ marginBottom: 10 }}>
            {ROSE_MODES.map((rm) => (
              <button
                key={rm.id}
                className={`ctrl-pill ${rm.id === roseId ? 'active' : ''}`}
                onClick={() => setRoseId(rm.id)}
              >
                {rm.label}
              </button>
            ))}
          </div>

          <div className="legend-row">
            {WIND_BINS.map((b) => (
              <span key={b.key} className="legend-btn" style={{ cursor: 'default' }}>
                <span className="legend-swatch" style={{ background: b.color }} />
                {b.label}
              </span>
            ))}
          </div>

          <svg viewBox="0 0 370 370" style={{ width: '100%', maxWidth: 375, height: 'auto', display: 'block', margin: '0 auto' }}>
            <g transform={`translate(${cx}, ${cy})`}>
              {/* Concentric rings (labels placed cleanly along ENE 67.5° away from N/NO/S lobes) */}
              {[0.25, 0.5, 0.75, 1.0].map((frac) => {
                const rv = rSpec.rmax * frac;
                const rr = rScale(rv);
                const ang = (-22.5 * Math.PI) / 180;
                return (
                  <g key={frac}>
                    <circle r={rr} fill="none" stroke="#dedcd1" strokeWidth="0.9" strokeDasharray={frac < 1 ? '3 3' : 'none'} />
                    <text
                      x={Math.cos(ang) * rr}
                      y={Math.sin(ang) * rr - 2}
                      textAnchor="middle"
                      fontSize="9.2"
                      fontFamily="JetBrains Mono"
                      fill="#73726c"
                    >
                      {Math.round(rv)}%
                    </text>
                  </g>
                );
              })}

              {/* 8 cardinal spokes */}
              {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
                const rad = ((deg - 90) * Math.PI) / 180;
                const x2 = Math.cos(rad) * R;
                const y2 = Math.sin(rad) * R;
                const lx = Math.cos(rad) * (R + 17);
                const ly = Math.sin(rad) * (R + 17);
                const card = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'][deg / 45];
                return (
                  <g key={deg}>
                    <line x1={0} y1={0} x2={x2} y2={y2} stroke="#e8e6dc" strokeWidth="0.9" />
                    <text x={lx} y={ly + 4} textAnchor="middle" fontSize="11" fontFamily="Plus Jakarta Sans" fontWeight="700" fill="#30302e">
                      {card}
                    </text>
                  </g>
                );
              })}

              {/* Stacked polar petals */}
              {rData &&
                rData.sectors.map((sec) => {
                  let acc = 0;
                  const halfW = (10.0 * Math.PI) / 180;
                  const centerAng = (sec.sector_deg * Math.PI) / 180;
                  const isH = hoverSec === sec.sector_idx;
                  return (
                    <g
                      key={sec.sector_idx}
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() => setHoverSec(sec.sector_idx)}
                      onMouseLeave={() => setHoverSec(null)}
                    >
                      {WIND_BINS.map((bin) => {
                        const val = sec[bin.key] || 0;
                        if (val <= 0.01) return null;
                        const innerR = rScale(acc);
                        acc += val;
                        const outerR = rScale(Math.min(acc, rSpec.rmax));
                        const d = arcGen({
                          innerRadius: innerR,
                          outerRadius: outerR,
                          startAngle: centerAng - halfW,
                          endAngle: centerAng + halfW,
                        });
                        return (
                          <path
                            key={bin.key}
                            d={d}
                            fill={bin.color}
                            stroke={isH ? '#141413' : '#faf9f5'}
                            strokeWidth={isH ? 0.9 : 0.45}
                            style={{ transition: 'all 0.32s ease' }}
                          />
                        );
                      })}
                    </g>
                  );
                })}

              {/* Calm center badge */}
              <circle r="12" fill="#faf9f5" stroke="#c2c0b6" strokeWidth="0.9" />
            </g>
          </svg>

          <div style={{ marginTop: 8, paddingTop: 10, borderTop: '1px solid #dedcd1', fontFamily: 'var(--font-sans)', fontSize: 12.5, color: '#5e5d59', display: 'flex', justifyContent: 'space-between' }}>
            {hoverSectorObj ? (
              <>
                <span>Sector <strong style={{ color: '#141413' }}>{SECTORS_16[hoverSectorObj.sector_idx]} ({hoverSectorObj.sector_deg}°)</strong></span>
                <span style={{ fontFamily: 'var(--font-mono)', color: '#c6613f', fontWeight: 600 }}>
                  Total: {fmt(WIND_BINS.reduce((a, b) => a + (hoverSectorObj[b.key] || 0), 0), 1)} %
                </span>
              </>
            ) : (
              <span>{rSpec.group} — {rSpec.label} ({rData?.n_eff.toLocaleString('es-BO')} obs. QC)</span>
            )}
          </div>
        </div>

        {/* Right: 24-Hour Diurnal Cycle (UTC-4) */}
        <div className="chart-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div className="chart-header">
              <h3 className="chart-title">{diurnalTitle}</h3>
              <span className="chart-callout">Hora local BOT (UTC−4)</span>
            </div>

            <div className="pill-group" style={{ marginBottom: 12 }}>
              <button className={`ctrl-pill ${diurnalMode === 'slvr_wind' ? 'active' : ''}`} onClick={() => setDiurnalMode('slvr_wind')}>
                Viru Viru: Viento
              </button>
              <button className={`ctrl-pill ${diurnalMode === 'slvr_temp' ? 'active' : ''}`} onClick={() => setDiurnalMode('slvr_temp')}>
                Viru Viru: Temp.
              </button>
              <button className={`ctrl-pill ${diurnalMode === 'eco_temp' ? 'active' : ''}`} onClick={() => setDiurnalMode('eco_temp')}>
                4 Ecorreg.: Temp.
              </button>
              <button className={`ctrl-pill ${diurnalMode === 'eco_rh' ? 'active' : ''}`} onClick={() => setDiurnalMode('eco_rh')}>
                4 Ecorreg.: Humedad
              </button>
            </div>

            <div className="legend-row">
              {diurnalSeries.map((s) => (
                <span key={s.label} className="legend-btn" style={{ cursor: 'default' }}>
                  <span className="legend-dot" style={{ background: s.color, opacity: s.dash ? 0.6 : 1 }} />
                  {s.label}
                </span>
              ))}
            </div>

            <svg viewBox={`0 0 ${dW} ${dH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              {yDiu.ticks(5).map((t) => (
                <g key={t}>
                  <line x1={dm.left} y1={yDiu(t)} x2={dW - dm.right} y2={yDiu(t)} stroke="#dedcd1" strokeWidth="0.8" />
                  <text x={dm.left - 8} y={yDiu(t) + 4} textAnchor="end" fontSize="11" fontFamily="Plus Jakarta Sans" fill="#5e5d59">
                    {t}{yDiurnalUnit === '%' ? '%' : ''}
                  </text>
                </g>
              ))}

              {[0, 3, 6, 9, 12, 15, 18, 21].map((h) => (
                <text key={h} x={xHr(h)} y={dH - dm.bottom + 18} textAnchor="middle" fontSize="11" fontFamily="JetBrains Mono" fill="#5e5d59">
                  {String(h).padStart(2, '0')}h
                </text>
              ))}
              <line x1={dm.left} y1={dH - dm.bottom} x2={dW - dm.right} y2={dH - dm.bottom} stroke="#c2c0b6" strokeWidth="1" />

              {/* Curves */}
              {diurnalSeries.map((s) => {
                const path = d3
                  .line()
                  .x((d) => xHr(d.hour_bot))
                  .y((d) => yDiu(d[s.field]))
                  .curve(d3.curveMonotoneX)(s.pts);
                return (
                  <path
                    key={s.label}
                    d={path}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={s.dash ? 1.6 : 2.3}
                    strokeDasharray={s.dash || 'none'}
                  />
                );
              })}

              {/* Interactive vertical scrubber line */}
              {hoverHour != null && (
                <g>
                  <line x1={xHr(hoverHour)} y1={dm.top} x2={xHr(hoverHour)} y2={dH - dm.bottom} stroke="#c6613f" strokeWidth="1.2" strokeDasharray="3 3" />
                  {diurnalSeries.map((s) => {
                    const pt = s.pts.find((p) => p.hour_bot === hoverHour);
                    if (!pt) return null;
                    return (
                      <circle key={s.label} cx={xHr(hoverHour)} cy={yDiu(pt[s.field])} r="4" fill={s.color} stroke="#faf9f5" strokeWidth="1.4" />
                    );
                  })}
                </g>
              )}

              {/* Invisible hover columns for each hour */}
              {d3.range(24).map((hr) => (
                <rect
                  key={hr}
                  x={xHr(hr) - (dW - dm.left - dm.right) / 48}
                  y={dm.top}
                  width={(dW - dm.left - dm.right) / 24}
                  height={dH - dm.top - dm.bottom}
                  fill="transparent"
                  style={{ cursor: 'ew-resize' }}
                  onMouseEnter={() => setHoverHour(hr)}
                />
              ))}
            </svg>
          </div>

          {/* Synchronized Hour Scrubber Readout */}
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid #dedcd1', display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', fontFamily: 'var(--font-sans)', fontSize: 12.5 }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: '#141413' }}>
              {String(hoverHour).padStart(2, '0')}:00 BOT
            </span>
            {diurnalSeries.slice(0, 4).map((s) => {
              const pt = s.pts.find((p) => p.hour_bot === hoverHour);
              return (
                <span key={s.label} style={{ color: '#5e5d59' }}>
                  <span className="legend-dot" style={{ background: s.color, marginRight: 5 }} />
                  {s.label.split(' (')[0]}:{' '}
                  <strong style={{ fontFamily: 'var(--font-mono)', color: '#141413' }}>
                    {pt ? `${fmt(pt[s.field], 1)} ${yDiurnalUnit}` : '—'}
                  </strong>
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Full-Width Interactive Distributions Card */}
      <DistributionPanel dist={data.distributions} tab={distTab} setTab={setDistTab} />

      <p className="figure-caption">
        <strong>Figura 5.</strong> Arriba: rosas de viento METAR QC (1980–2026) y ciclo diurno en hora local boliviana (BOT, UTC−4), revelando el pico de 7,70 m/s a las 13:00 BOT en Viru Viru por mezcla descendente de la SALLJ. Abajo: distribuciones estadísticas diarias y horarias por estación y ecorregión.
      </p>
    </div>
  );
}

function DistributionPanel({ dist, tab, setTab }) {
  const W = 940;
  const H = 290;
  const m = { top: 20, right: 24, bottom: 38, left: 52 };

  const seasons = ['DEF', 'MAM', 'JJA', 'SON'];
  const seasCol = { DEF: '#2f6699', MAM: '#629987', JJA: '#827dbd', SON: '#d97757' };

  return (
    <div className="chart-card">
      <div className="chart-header">
        <h3 className="chart-title">Distribuciones estadísticas diarias y horarias (1980–2026)</h3>
        <span className="chart-callout">Colas frías de surazos · Asimetría pluviométrica · Regímenes eólicos</span>
      </div>
      <div className="pill-group" style={{ marginBottom: 14 }}>
        <button className={`ctrl-pill ${tab === 'boxes' ? 'active' : ''}`} onClick={() => setTab('boxes')}>
          Cajas estacionales (Tmax / Tmed / Tmin)
        </button>
        <button className={`ctrl-pill ${tab === 'eco' ? 'active' : ''}`} onClick={() => setTab('eco')}>
          Densidad Tmedia por ecorregión
        </button>
        <button className={`ctrl-pill ${tab === 'rain' ? 'active' : ''}`} onClick={() => setTab('rain')}>
          Lluvia diaria húmeda (≥ 1 mm, log)
        </button>
        <button className={`ctrl-pill ${tab === 'wind' ? 'active' : ''}`} onClick={() => setTab('wind')}>
          Velocidad del viento (Viru Viru 24 h)
        </button>
      </div>

      {tab === 'boxes' && (() => {
        const xBand = d3.scaleBand().domain(seasons).range([m.left, W - m.right]).padding(0.22);
        const yS = d3.scaleLinear().domain([4, 42]).range([H - m.bottom, m.top]);
        const cols = [
          { key: 'tmin', dx: -0.26, color: '#6a9bcc', label: 'Tmin' },
          { key: 'tmean', dx: 0, color: '#5e5d59', label: 'Tmedia' },
          { key: 'tmax', dx: 0.26, color: '#d97757', label: 'Tmax' },
        ];
        return (
          <>
            <div className="legend-row">
              {cols.map((c) => (
                <span key={c.key} className="legend-btn" style={{ cursor: 'default' }}>
                  <span className="legend-swatch" style={{ background: c.color }} />{c.label} (cajas Q1–Q3, bigotes P5–P95)
                </span>
              ))}
            </div>
            <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              {[10, 15, 20, 25, 30, 35, 40].map((t) => (
                <g key={t}>
                  <line x1={m.left} y1={yS(t)} x2={W - m.right} y2={yS(t)} stroke="#dedcd1" strokeWidth="0.8" />
                  <text x={m.left - 8} y={yS(t) + 4} textAnchor="end" fontSize="11" fontFamily="Plus Jakarta Sans" fill="#5e5d59">{t}°</text>
                </g>
              ))}
              {seasons.map((s) => {
                const bw = xBand.bandwidth();
                const cx = xBand(s) + bw / 2;
                return (
                  <g key={s}>
                    {cols.map((c) => {
                      const b = dist.temp_boxes[s][c.key];
                      const x = cx + c.dx * bw;
                      const w = bw * 0.22;
                      return (
                        <g key={c.key}>
                          <line x1={x} y1={yS(b.p5)} x2={x} y2={yS(b.p95)} stroke="#30302e" strokeWidth="1.2" />
                          <line x1={x - w / 3} y1={yS(b.p5)} x2={x + w / 3} y2={yS(b.p5)} stroke="#30302e" strokeWidth="1.2" />
                          <line x1={x - w / 3} y1={yS(b.p95)} x2={x + w / 3} y2={yS(b.p95)} stroke="#30302e" strokeWidth="1.2" />
                          <rect x={x - w / 2} y={yS(b.q3)} width={w} height={yS(b.q1) - yS(b.q3)} rx="2" fill={c.color} opacity="0.82" stroke="#141413" strokeWidth="0.8" />
                          <line x1={x - w / 2} y1={yS(b.med)} x2={x + w / 2} y2={yS(b.med)} stroke="#faf9f5" strokeWidth="2" />
                        </g>
                      );
                    })}
                    <text x={cx} y={H - m.bottom + 20} textAnchor="middle" fontSize="12" fontFamily="Plus Jakarta Sans" fontWeight="600" fill="#141413">
                      {s}
                    </text>
                  </g>
                );
              })}
            </svg>
          </>
        );
      })()}

      {tab === 'eco' && (() => {
        const xS = d3.scaleLinear().domain([5, 35]).range([m.left, W - m.right]);
        const yS = d3.scaleLinear().domain([0, 0.20]).range([H - m.bottom, m.top]);
        const ecoColors = ['#827dbd', '#d99b38', '#629987', '#6a9bcc', '#d97757'];
        return (
          <>
            <div className="legend-row">
              {dist.eco_kde.map((e, i) => (
                <span key={e.key} className="legend-btn" style={{ cursor: 'default' }}>
                  <span className="legend-dot" style={{ background: ecoColors[i] }} />
                  {e.name} ({e.alt}) · media {fmt(e.mean, 1)} °C
                </span>
              ))}
            </div>
            <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              {[0.05, 0.1, 0.15].map((v) => (
                <line key={v} x1={m.left} y1={yS(v)} x2={W - m.right} y2={yS(v)} stroke="#dedcd1" strokeWidth="0.8" />
              ))}
              {[5, 10, 15, 20, 25, 30, 35].map((t) => (
                <text key={t} x={xS(t)} y={H - m.bottom + 18} textAnchor="middle" fontSize="11" fontFamily="Plus Jakarta Sans" fill="#5e5d59">{t} °C</text>
              ))}
              {dist.eco_kde.map((e, i) => {
                const pts = e.x.map((xv, idx) => [xv, e.y[idx]]);
                const area = d3.area().x((d) => xS(d[0])).y0(yS(0)).y1((d) => yS(d[1])).curve(d3.curveMonotoneX)(pts);
                const line = d3.line().x((d) => xS(d[0])).y((d) => yS(d[1])).curve(d3.curveMonotoneX)(pts);
                return (
                  <g key={e.key}>
                    <path d={area} fill={ecoColors[i]} opacity="0.14" />
                    <path d={line} fill="none" stroke={ecoColors[i]} strokeWidth="2.2" />
                  </g>
                );
              })}
              <line x1={m.left} y1={H - m.bottom} x2={W - m.right} y2={H - m.bottom} stroke="#c2c0b6" strokeWidth="1" />
            </svg>
          </>
        );
      })()}

      {tab === 'rain' && (() => {
        const xS = d3.scaleLog().domain([1, 220]).range([m.left, W - m.right]);
        const yS = d3.scaleLinear().domain([0, 0.44]).range([H - m.bottom, m.top]);
        return (
          <>
            <div className="legend-row">
              {seasons.map((s) => (
                <span key={s} className="legend-btn" style={{ cursor: 'default' }}>
                  <span className="legend-dot" style={{ background: seasCol[s] }} />
                  {s} (P50 = {fmt(dist.rain_kde[s].p50, 1)} mm · P95 = {fmt(dist.rain_kde[s].p95, 1)} mm)
                </span>
              ))}
            </div>
            <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              {[0.1, 0.2, 0.3, 0.4].map((v) => (
                <line key={v} x1={m.left} y1={yS(v)} x2={W - m.right} y2={yS(v)} stroke="#dedcd1" strokeWidth="0.8" />
              ))}
              {[1, 2, 5, 10, 20, 50, 100, 200].map((v) => (
                <text key={v} x={xS(v)} y={H - m.bottom + 18} textAnchor="middle" fontSize="11" fontFamily="JetBrains Mono" fill="#5e5d59">{v} mm</text>
              ))}
              {seasons.map((s) => {
                const pts = dist.rain_kde[s].x.map((xv, idx) => [xv, dist.rain_kde[s].y[idx]]);
                const line = d3.line().x((d) => xS(d[0])).y((d) => yS(d[1])).curve(d3.curveMonotoneX)(pts);
                return <path key={s} d={line} fill="none" stroke={seasCol[s]} strokeWidth="2.2" />;
              })}
              <line x1={m.left} y1={H - m.bottom} x2={W - m.right} y2={H - m.bottom} stroke="#c2c0b6" strokeWidth="1" />
            </svg>
          </>
        );
      })()}

      {tab === 'wind' && (() => {
        const xS = d3.scaleLinear().domain([0, 15.5]).range([m.left, W - m.right]);
        const yS = d3.scaleLinear().domain([0, 0.18]).range([H - m.bottom, m.top]);
        return (
          <>
            <div className="legend-row">
              {seasons.map((s) => (
                <span key={s} className="legend-btn" style={{ cursor: 'default' }}>
                  <span className="legend-dot" style={{ background: seasCol[s] }} />
                  {s} (media {fmt(dist.wind_kde[s].mean, 2)} m/s · P95 = {fmt(dist.wind_kde[s].p95, 1)} m/s)
                </span>
              ))}
            </div>
            <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              {[0.05, 0.1, 0.15].map((v) => (
                <line key={v} x1={m.left} y1={yS(v)} x2={W - m.right} y2={yS(v)} stroke="#dedcd1" strokeWidth="0.8" />
              ))}
              {[0, 2, 4, 6, 8, 10, 12, 14].map((v) => (
                <text key={v} x={xS(v)} y={H - m.bottom + 18} textAnchor="middle" fontSize="11" fontFamily="JetBrains Mono" fill="#5e5d59">{v} m/s</text>
              ))}
              {seasons.map((s) => {
                const pts = dist.wind_kde[s].x.map((xv, idx) => [xv, dist.wind_kde[s].y[idx]]);
                const area = d3.area().x((d) => xS(d[0])).y0(yS(0)).y1((d) => yS(d[1])).curve(d3.curveMonotoneX)(pts);
                const line = d3.line().x((d) => xS(d[0])).y((d) => yS(d[1])).curve(d3.curveMonotoneX)(pts);
                return (
                  <g key={s}>
                    <path d={area} fill={seasCol[s]} opacity="0.10" />
                    <path d={line} fill="none" stroke={seasCol[s]} strokeWidth="2.2" />
                  </g>
                );
              })}
              <line x1={m.left} y1={H - m.bottom} x2={W - m.right} y2={H - m.bottom} stroke="#c2c0b6" strokeWidth="1" />
            </svg>
          </>
        );
      })()}
    </div>
  );
}
