import React, { useState } from 'react';
import * as d3 from 'd3';

const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const fmt = (v, d = 1) => (v == null ? '—' : Number(v).toFixed(d).replace('.', ','));

const CHOICES = [
  { key: 'regional', label: 'Promedio Santa Cruz (9 est.)', sub: 'Comparado con MERRA-2' },
  { key: 'trompillo', label: 'El Trompillo', sub: 'Llanura Central · 413 m' },
  { key: 'camiri', label: 'Camiri', sub: 'Chaco / Subandino · 810 m' },
  { key: 'concepcion', label: 'Concepción', sub: 'Chiquitanía · 497 m' },
  { key: 'puertosuarez', label: 'Puerto Suárez', sub: 'Pantanal · 135 m' },
  { key: 'robore', label: 'Roboré', sub: 'Chiquitanía / Pantanal · 267 m' },
  { key: 'sanignacio', label: 'San Ignacio', sub: 'Chiquitanía · 413 m' },
  { key: 'sanjavier', label: 'San Javier', sub: 'Chiquitanía · 535 m' },
  { key: 'sanjose', label: 'San José', sub: 'Chiquitanía · 286 m' },
  { key: 'sanmatias', label: 'San Matías', sub: 'Pantanal Norte · 124 m' },
  { key: 'vallegrande', label: 'Vallegrande (GSOD)', sub: 'Valles Cruceños · 1998 m' },
];

export default function ClimographExplorer({ data }) {
  const [selected, setSelected] = useState('regional');
  const [hoverMonth, setHoverMonth] = useState(null);

  const series = data.climographs[selected] || [];
  const merraReg = data.climographs.merra2_scz || [];
  const stObj = data.stations.find((s) => s.key === selected);

  const W = 820;
  const H = 370;
  const m = { top: 24, right: 56, bottom: 42, left: 54 };

  const xBand = d3.scaleBand().domain(d3.range(1, 13)).range([m.left, W - m.right]).padding(0.28);
  const yP = d3.scaleLinear().domain([0, 260]).range([H - m.bottom, m.top]);
  const yT = d3.scaleLinear().domain([8, 38]).range([H - m.bottom, m.top]);

  const xCenter = (mo) => xBand(mo) + xBand.bandwidth() / 2;

  const ribbonPath = d3
    .area()
    .x((d) => xCenter(d.month))
    .y0((d) => yT(d.tmin))
    .y1((d) => yT(d.tmax))
    .curve(d3.curveMonotoneX)(series);

  const lineTmean = d3
    .line()
    .x((d) => xCenter(d.month))
    .y((d) => yT(d.tmean))
    .curve(d3.curveMonotoneX)(series);

  const lineTmax = d3
    .line()
    .x((d) => xCenter(d.month))
    .y((d) => yT(d.tmax))
    .curve(d3.curveMonotoneX)(series);

  const lineTmin = d3
    .line()
    .x((d) => xCenter(d.month))
    .y((d) => yT(d.tmin))
    .curve(d3.curveMonotoneX)(series);

  const lineMerraT =
    selected === 'regional'
      ? d3
          .line()
          .x((d) => xCenter(d.month))
          .y((d) => yT(d.t2m))
          .curve(d3.curveMonotoneX)(merraReg)
      : null;

  // Live summary metrics
  const tmeanAnn = series.reduce((acc, d) => acc + d.tmean, 0) / 12;
  const warmest = series.reduce((a, b) => (b.tmean > a.tmean ? b : a), series[0]);
  const coldest = series.reduce((a, b) => (b.tmean < a.tmean ? b : a), series[0]);
  const amp = warmest.tmean - coldest.tmean;
  const hasP = series[0]?.prcp != null;
  const pTot = hasP ? series.reduce((a, d) => a + d.prcp, 0) : null;
  const pWet = hasP ? series.filter((d) => [11, 12, 1, 2, 3].includes(d.month)).reduce((a, d) => a + d.prcp, 0) : null;
  const pctWet = pTot ? (pWet / pTot) * 100 : null;
  const pci = pTot ? (100 * series.reduce((a, d) => a + d.prcp * d.prcp, 0)) / (pTot * pTot) : null;

  const hoverRow = hoverMonth != null ? series.find((d) => d.month === hoverMonth) : null;

  return (
    <div className="media-wide">
      <div className="chart-card">
        <div className="chart-header">
          <h3 className="chart-title">
            Ciclo anual (1991–2020): {CHOICES.find((c) => c.key === selected)?.label}
          </h3>
          <span className="chart-callout">
            {CHOICES.find((c) => c.key === selected)?.sub}
          </span>
        </div>

        <div className="pill-group" style={{ marginBottom: 16 }}>
          {CHOICES.map((c) => (
            <button
              key={c.key}
              className={`ctrl-pill ${c.key === selected ? 'active' : ''}`}
              onClick={() => setSelected(c.key)}
            >
              {c.key === 'regional' ? 'Regional SCZ' : c.label.replace(' (GSOD)', '')}
            </button>
          ))}
        </div>

        <div className="legend-row">
          {hasP && <span className="legend-btn"><span className="legend-swatch" style={{ background: '#6a9bcc' }} />Precipitación mensual (mm)</span>}
          <span className="legend-btn"><span className="legend-dot" style={{ background: '#d97757' }} />Tmedia = (Tmax+Tmin)/2</span>
          <span className="legend-btn"><span className="legend-swatch" style={{ background: '#ebc9b7' }} />Rango Tmin–Tmax (DTR)</span>
          {selected === 'regional' && (
            <span className="legend-btn"><span className="legend-dot" style={{ background: '#73726c' }} />MERRA-2 (100 celdas)</span>
          )}
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
          {/* Horizontal gridlines */}
          {[0, 50, 100, 150, 200, 250].map((v) => (
            <g key={v}>
              <line x1={m.left} y1={yP(v)} x2={W - m.right} y2={yP(v)} stroke="#dedcd1" strokeWidth="0.8" />
              {hasP && (
                <text x={m.left - 10} y={yP(v) + 4} textAnchor="end" fontSize="11" fontFamily="Plus Jakarta Sans" fill="#2f6699">
                  {v}
                </text>
              )}
            </g>
          ))}

          {/* Right temperature axis */}
          {[10, 15, 20, 25, 30, 35].map((t) => (
            <text key={t} x={W - m.right + 10} y={yT(t) + 4} textAnchor="start" fontSize="11" fontFamily="Plus Jakarta Sans" fill="#c6613f">
              {t}°
            </text>
          ))}

          {/* Precipitation bars */}
          {hasP &&
            series.map((d) => {
              const isH = hoverMonth === d.month;
              const mRow = selected === 'regional' ? merraReg.find((r) => r.month === d.month) : null;
              return (
                <g key={d.month}>
                  <rect
                    x={xBand(d.month)}
                    y={yP(d.prcp)}
                    width={mRow ? xBand.bandwidth() * 0.52 : xBand.bandwidth()}
                    height={yP(0) - yP(d.prcp)}
                    rx="2"
                    fill={isH ? '#2f6699' : '#6a9bcc'}
                    opacity={isH ? 0.95 : 0.72}
                    style={{ transition: 'all 0.35s cubic-bezier(0.165, 0.84, 0.44, 1)' }}
                  />
                  {mRow && (
                    <rect
                      x={xBand(d.month) + xBand.bandwidth() * 0.54}
                      y={yP(mRow.prcp)}
                      width={xBand.bandwidth() * 0.46}
                      height={yP(0) - yP(mRow.prcp)}
                      rx="2"
                      fill="#bcd1ca"
                      opacity={0.88}
                      style={{ transition: 'all 0.35s ease' }}
                    />
                  )}
                </g>
              );
            })}

          {/* Temperature ribbon & lines */}
          <path d={ribbonPath} fill="#ebc9b7" opacity="0.42" style={{ transition: 'all 0.35s ease' }} />
          <path d={lineTmax} fill="none" stroke="#d97757" strokeWidth="1.2" strokeDasharray="4 3" opacity="0.75" />
          <path d={lineTmin} fill="none" stroke="#73726c" strokeWidth="1.2" strokeDasharray="4 3" opacity="0.75" />
          {lineMerraT && <path d={lineMerraT} fill="none" stroke="#5e5d59" strokeWidth="1.8" strokeDasharray="5 4" />}
          <path d={lineTmean} fill="none" stroke="#c6613f" strokeWidth="2.6" />

          {/* Interactive month hover columns + dots */}
          {series.map((d) => {
            const cx = xCenter(d.month);
            const isH = hoverMonth === d.month;
            return (
              <g key={d.month}>
                {isH && <line x1={cx} y1={m.top} x2={cx} y2={H - m.bottom} stroke="#c2c0b6" strokeWidth="1" strokeDasharray="3 3" />}
                <circle cx={cx} cy={yT(d.tmean)} r={isH ? 5.5 : 3.6} fill="#c6613f" stroke="#faf9f5" strokeWidth="1.4" />
                <text x={cx} y={H - m.bottom + 18} textAnchor="middle" fontSize="11.5" fontFamily="Plus Jakarta Sans" fontWeight={isH ? '700' : '400'} fill={isH ? '#141413' : '#5e5d59'}>
                  {MONTHS[d.month - 1]}
                </text>
                <rect
                  x={xBand(d.month) - 6}
                  y={m.top}
                  width={xBand.bandwidth() + 12}
                  height={H - m.top - m.bottom}
                  fill="transparent"
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHoverMonth(d.month)}
                  onMouseLeave={() => setHoverMonth(null)}
                />
              </g>
            );
          })}

          <line x1={m.left} y1={H - m.bottom} x2={W - m.right} y2={H - m.bottom} stroke="#c2c0b6" strokeWidth="1" />
          {hasP && (
            <text x={14} y={H / 2} transform={`rotate(-90, 14, ${H / 2})`} textAnchor="middle" fontSize="11.5" fontFamily="Plus Jakarta Sans" fill="#2f6699">
              Precipitación (mm/mes)
            </text>
          )}
          <text x={W - 12} y={H / 2} transform={`rotate(90, ${W - 12}, ${H / 2})`} textAnchor="middle" fontSize="11.5" fontFamily="Plus Jakarta Sans" fill="#c6613f">
            Temperatura (°C)
          </text>
        </svg>

        {/* Live Month / Station Readout Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
            gap: 12,
            marginTop: 14,
            paddingTop: 14,
            borderTop: '1px solid #dedcd1',
            fontFamily: 'var(--font-sans)',
          }}
        >
          {hoverRow ? (
            <>
              <div>
                <div style={{ fontSize: 11, color: '#73726c', fontFamily: 'var(--font-mono)' }}>MES INSPECCIONADO</div>
                <div style={{ fontSize: 16, fontWeight: 700 }}>{MONTHS[hoverRow.month - 1]}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: '#73726c' }}>Tmedia / Tmax / Tmin</div>
                <div style={{ fontSize: 14, fontFamily: 'var(--font-mono)', fontWeight: 600, color: '#c6613f' }}>
                  {fmt(hoverRow.tmean, 1)}° / {fmt(hoverRow.tmax, 1)}° / {fmt(hoverRow.tmin, 1)}°
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: '#73726c' }}>Precipitación mensual</div>
                <div style={{ fontSize: 15, fontFamily: 'var(--font-mono)', fontWeight: 600, color: '#2f6699' }}>
                  {hoverRow.prcp != null ? `${fmt(hoverRow.prcp, 1)} mm` : '—'}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: '#73726c' }}>Rango diurno (DTR)</div>
                <div style={{ fontSize: 15, fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                  {fmt(hoverRow.dtr, 1)} °C
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <div style={{ fontSize: 11, color: '#73726c' }}>Tmedia anual</div>
                <div style={{ fontSize: 16, fontFamily: 'var(--font-mono)', fontWeight: 600, color: '#c6613f' }}>{fmt(tmeanAnn, 2)} °C</div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: '#73726c' }}>Amplitud anual (Cál./Frío)</div>
                <div style={{ fontSize: 15, fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                  {fmt(amp, 2)} °C ({MONTHS[warmest.month - 1]}/{MONTHS[coldest.month - 1]})
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: '#73726c' }}>Precipitación anual</div>
                <div style={{ fontSize: 16, fontFamily: 'var(--font-mono)', fontWeight: 600, color: '#2f6699' }}>
                  {pTot != null ? `${fmt(pTot, 1)} mm` : 'Solo térmico (GSOD)'}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: '#73726c' }}>Temp. húmeda Nov–Mar · PCI</div>
                <div style={{ fontSize: 15, fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                  {pctWet != null ? `${fmt(pctWet, 1)} % · PCI ${fmt(pci, 1)}` : `DTR ${fmt(stObj?.dtr_91_20, 1)} °C`}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <p className="figure-caption">
        <strong>Figura 3.</strong> Seleccione cualquier estación para explorar su climograma normal (1991–2020). Nótese el pico térmico pre-monzónico de <strong>octubre</strong> en las cinco estaciones chiquitanas y del Pantanal norte frente al máximo de diciembre–enero en el centro y sur.
      </p>
    </div>
  );
}
