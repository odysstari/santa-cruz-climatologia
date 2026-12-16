import React, { useEffect, useRef, useState } from 'react';

const STEPS = [
  {
    id: 1,
    eyebrow: '01 / RELIEVE ANDINO',
    short: 'Relieve andino',
    title: 'La barrera del codo de los Andes organiza el gradiente térmico y pluvial',
    desc: 'De los Valles Cruceños (Vallegrande, 1998 m) a la llanura del Pantanal (San Matías, 124 m), la temperatura desciende −5,14 °C/km (R² = 0,99). La curvatura andina fuerza el ascenso del aire húmedo sobre El Trompillo (1417 mm/año) y deja al Chaco (Camiri, 738 mm) bajo sombra pluviométrica.',
    metric1: '−5,14 °C/km',
    label1: 'Gradiente altitudinal observado',
    metric2: '1417 vs 738 mm',
    label2: 'Piedemonte central vs Chaco',
    highlight: 'relief',
  },
  {
    id: 2,
    eyebrow: '02 / CORRIENTE EN CHORRO',
    short: 'Chorro SALLJ (NO)',
    title: 'La Corriente en Chorro de Niveles Bajos canaliza aire cálido desde la Amazonia',
    desc: 'Paralelo al frente andino, el flujo del noroeste–norte (315,6° vector medio en Viru Viru) domina todo el año con 4,99 m/s de media y solo 2,7 % de calmas. Al mediodía (13:00 BOT), la mezcla turbulenta baja momento del chorro a superficie y alcanza 7,3–7,7 m/s en JJA–SON.',
    metric1: '315,6° (NO)',
    label1: 'Dirección vectorial en Viru Viru',
    metric2: '7,70 m/s',
    label2: 'Pico diurno (13:00 BOT, JJA)',
    highlight: 'sallj',
  },
  {
    id: 3,
    eyebrow: '03 / FRENTES POLARES',
    short: 'Surazos polares',
    title: 'Incursiones frías del sur irrumpen entre mayo y septiembre',
    desc: 'Frentes polares provenientes de la cuenca del Plata avanzan hacia el norte al este de los Andes, generando el lóbulo secundario S–SE en las rosas de viento de MAM–JJA, la cola fría asimétrica en todas las tierras bajas y heladas de hasta −4,6 °C en Camiri y −3,0 °C en Roboré.',
    metric1: '31,5–38,8 %',
    label1: 'Frecuencia S–SE en JJA (Viru Viru)',
    metric2: 'Julio',
    label2: 'Mes más frío en toda la red',
    highlight: 'surazo',
  },
  {
    id: 4,
    eyebrow: '04 / ACOPLAMIENTO ENOS',
    short: 'Modulación ENOS',
    title: 'El Niño refuerza la SALLJ y bloquea los surazos, elevando la temperatura',
    desc: 'En episodios de El Niño (ONI ≥ +0,5), el flujo cálido NO–N en Viru Viru aumenta entre +6,6 y +10,4 puntos porcentuales (p < 0,03) mientras los surazos caen entre −4,8 y −7,3 pp (p < 0,008). Este mecanismo impulsa la correlación térmica en DEF (r = +0,48), los récords de 2023–2024 y el episodio de 2026 (ONI = +2,73).',
    metric1: '+10,4 pp',
    label1: 'Más flujo SALLJ en DEF (El Niño)',
    metric2: 'r = +0,48',
    label2: 'Correlación ONI–Tmedia en DEF',
    highlight: 'enso',
  },
];

export default function MechanismStepper({ autoPlay = false, onStopAutoPlay }) {
  const [stepIdx, setStepIdx] = useState(0);
  const beatRefs = useRef([]);

  // True scroll-driven step activation (IntersectionObserver)
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idx = Number(entry.target.dataset.step);
            setStepIdx(idx);
          }
        });
      },
      { rootMargin: '-38% 0px -42% 0px', threshold: 0.05 }
    );
    beatRefs.current.forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Optional auto-play cycle triggered from Hero
  useEffect(() => {
    if (!autoPlay) return;
    const timer = setInterval(() => {
      setStepIdx((prev) => (prev + 1) % STEPS.length);
    }, 3400);
    return () => clearInterval(timer);
  }, [autoPlay]);

  const current = STEPS[stepIdx];

  return (
    <section id="mecanismo" className="scrolly-section">
      <div className="scrolly-grid">
        {/* Left: Scrollable Editorial Narrative Beats */}
        <div className="scrolly-steps">
          {STEPS.map((st, idx) => (
            <div
              key={st.id}
              data-step={idx}
              ref={(el) => (beatRefs.current[idx] = el)}
              className={`scrolly-beat ${idx === stepIdx ? 'active' : ''}`}
              onClick={() => {
                setStepIdx(idx);
                onStopAutoPlay?.();
              }}
            >
              <div className="scrolly-beat-num">{st.eyebrow}</div>
              <h3>{st.title}</h3>
              <p>{st.desc}</p>
            </div>
          ))}
        </div>

        {/* Right: Sticky Pinned Visual Stage that morphs on scroll */}
        <div className="scrolly-sticky">
          <div className="stepper-stage" style={{ margin: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <div className="section-eyebrow" style={{ margin: 0 }}>
                Corte atmosférico interactivo · Paso 0{current.id}/04
              </div>
              {autoPlay && (
                <button className="ctrl-pill active" onClick={onStopAutoPlay}>
                  Pausar recorrido
                </button>
              )}
            </div>

            <div className="stepper-track" role="tablist">
              {STEPS.map((st, idx) => (
                <button
                  key={st.id}
                  role="tab"
                  aria-selected={idx === stepIdx}
                  className={`step-node ${idx === stepIdx ? 'active' : ''}`}
                  onClick={() => {
                    setStepIdx(idx);
                    onStopAutoPlay?.();
                  }}
                >
                  <span className="step-circle">{st.id}</span>
                  <span className="step-label">{st.short}</span>
                </button>
              ))}
            </div>

            <div style={{ background: '#faf9f5', border: '1px solid #dedcd1', borderRadius: 6, padding: 18 }}>
              <svg viewBox="0 0 540 264" style={{ width: '100%', height: 'auto', display: 'block' }}>
                <defs>
                  <linearGradient id="andesGradS" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#d6d0c4" />
                    <stop offset="100%" stopColor="#efeae0" />
                  </linearGradient>
                  <marker id="arrClayS" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                    <path d="M0,1 L9,5 L0,9 z" fill="#d97757" />
                  </marker>
                  <marker id="arrSkyS" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                    <path d="M0,1 L9,5 L0,9 z" fill="#2f6699" />
                  </marker>
                </defs>

                {/* Horizontal altitude guide lines */}
                {[55, 105, 155, 205].map((y) => (
                  <line key={y} x1="16" y1={y} x2="524" y2={y} stroke="#e8e6dc" strokeWidth="0.9" />
                ))}

                {/* 1. Terrain profile (bottom layer) */}
                <path
                  d="M 16 232 L 16 96 Q 58 84 94 118 Q 130 148 170 182 L 270 188 Q 344 174 404 186 L 524 196 L 524 232 Z"
                  fill="url(#andesGradS)"
                  stroke={current.highlight === 'relief' ? '#141413' : '#9c988d'}
                  strokeWidth={current.highlight === 'relief' ? 2 : 1.1}
                  style={{ transition: 'stroke 0.35s ease' }}
                />

                {/* 2. Atmospheric graphics (arrows & cloud behind labels) */}
                {/* Orographic cloud (Step 1) */}
                <g style={{ opacity: current.highlight === 'relief' ? 1 : 0.16, transition: 'opacity 0.35s ease' }}>
                  <path
                    d="M 122 58 Q 132 42 150 47 Q 162 39 175 50 Q 188 52 186 64 L 120 64 Z"
                    fill="#c5d9eb"
                    stroke="#6a9bcc"
                    strokeWidth="1.2"
                  />
                  <line x1="138" y1="69" x2="134" y2="85" stroke="#6a9bcc" strokeWidth="1.5" />
                  <line x1="153" y1="69" x2="149" y2="87" stroke="#6a9bcc" strokeWidth="1.5" />
                  <line x1="168" y1="69" x2="164" y2="84" stroke="#6a9bcc" strokeWidth="1.5" />
                </g>

                {/* SALLJ NW Flow arrow (Steps 2 & 4) */}
                <g style={{ opacity: current.highlight === 'sallj' || current.highlight === 'enso' ? 1 : 0.18, transition: 'opacity 0.35s ease' }}>
                  <path
                    d="M 218 40 C 234 72, 236 106, 250 144"
                    fill="none"
                    stroke="#d97757"
                    strokeWidth={current.highlight === 'enso' ? 5 : 3.8}
                    strokeDasharray="8 5"
                    markerEnd="url(#arrClayS)"
                  />
                </g>

                {/* Surazo S-SE Front arrow (Steps 3 & 4) */}
                <g style={{ opacity: current.highlight === 'surazo' || current.highlight === 'enso' ? 1 : 0.18, transition: 'opacity 0.35s ease' }}>
                  <path
                    d="M 498 118 C 430 118, 362 122, 286 130"
                    fill="none"
                    stroke="#2f6699"
                    strokeWidth={current.highlight === 'surazo' ? 4.2 : 2.3}
                    strokeDasharray={current.highlight === 'enso' ? '5 5' : 'none'}
                    markerEnd="url(#arrSkyS)"
                  />
                </g>

                {/* 3. ALL LABELS ON TOP with clean pill backgrounds / halos so arrows never obscure text */}
                {/* Cloud label */}
                <g style={{ opacity: current.highlight === 'relief' ? 1 : 0.2, transition: 'opacity 0.35s ease' }}>
                  <text x="154" y="24" textAnchor="middle" fontSize="9.5" fontFamily="Plus Jakarta Sans" fill="#2f6699" fontWeight="600">
                    Convergencia (1417 mm)
                  </text>
                </g>

                {/* SALLJ badge (sits cleanly over/beside arrow with solid ivory pill) */}
                <g style={{ opacity: current.highlight === 'sallj' || current.highlight === 'enso' ? 1 : 0.22, transition: 'opacity 0.35s ease' }}>
                  <rect x="195" y="76" width="76" height="24" rx="12" fill="#faf9f5" stroke="#d97757" strokeWidth="1.3" />
                  <text x="233" y="92" textAnchor="middle" fontSize="9.5" fontFamily="Plus Jakarta Sans" fontWeight="700" fill="#c6613f">
                    SALLJ (NO)
                  </text>
                  {current.highlight === 'enso' && (
                    <g>
                      <rect x="284" y="42" width="154" height="24" rx="6" fill="#fdf3ee" stroke="#d97757" strokeWidth="1" />
                      <text x="361" y="58" textAnchor="middle" fontSize="9.5" fontFamily="JetBrains Mono" fontWeight="600" fill="#c6613f">
                        El Niño: +6,6 a +10,4 pp
                      </text>
                    </g>
                  )}
                </g>

                {/* Surazos labels (strictly above and below the blue arrow) */}
                <g style={{ opacity: current.highlight === 'surazo' || current.highlight === 'enso' ? 1 : 0.22, transition: 'opacity 0.35s ease' }}>
                  <rect x="362" y="88" width="98" height="20" rx="10" fill="#faf9f5" stroke="#6a9bcc" strokeWidth="1" />
                  <text x="411" y="102" textAnchor="middle" fontSize="9.5" fontFamily="Plus Jakarta Sans" fontWeight="700" fill="#2f6699">
                    Surazos (S–SE)
                  </text>
                  {current.highlight === 'enso' && (
                    <g>
                      <rect x="330" y="136" width="166" height="22" rx="6" fill="#f1f6fb" stroke="#6a9bcc" strokeWidth="1" />
                      <text x="413" y="151" textAnchor="middle" fontSize="9.2" fontFamily="JetBrains Mono" fontWeight="600" fill="#2f6699">
                        Suprimidos: −4,8 a −7,3 pp
                      </text>
                    </g>
                  )}
                </g>

                {/* 4. Station markers & cleanly positioned non-overlapping labels */}
                {[
                  { x: 64, y: 98, dy1: -24, dy2: -12, name: 'Vallegrande', alt: '1998 m · 16,7 °C' },
                  { x: 194, y: 184, dy1: 18, dy2: 30, name: 'Santa Cruz', alt: '413 m · 24,5 °C' },
                  { x: 344, y: 180, dy1: 18, dy2: 30, name: 'Chiquitanía', alt: '413–535 m' },
                  { x: 472, y: 192, dy1: 17, dy2: 29, name: 'Pantanal', alt: '124 m · 26,7 °C' },
                ].map((s) => (
                  <g key={s.name}>
                    <circle
                      cx={s.x}
                      cy={s.y}
                      r={current.highlight === 'relief' ? 5.5 : 4.2}
                      fill={current.highlight === 'relief' ? '#d97757' : '#30302e'}
                      stroke="#faf9f5"
                      strokeWidth="1.6"
                      style={{ transition: 'all 0.35s ease' }}
                    />
                    <text
                      x={s.x}
                      y={s.y + s.dy1}
                      textAnchor="middle"
                      fontSize="9.8"
                      fontFamily="Plus Jakarta Sans"
                      fontWeight="600"
                      fill="#141413"
                      stroke="#faf9f5"
                      strokeWidth="2.5"
                      paintOrder="stroke"
                    >
                      {s.name}
                    </text>
                    <text
                      x={s.x}
                      y={s.y + s.dy2}
                      textAnchor="middle"
                      fontSize="8.3"
                      fontFamily="JetBrains Mono"
                      fill="#5e5d59"
                      stroke="#faf9f5"
                      strokeWidth="2"
                      paintOrder="stroke"
                    >
                      {s.alt}
                    </text>
                  </g>
                ))}

                <text x="20" y="252" fontSize="9" fontFamily="JetBrains Mono" fill="#73726c">OESTE · ANDES</text>
                <text x="520" y="252" textAnchor="end" fontSize="9" fontFamily="JetBrains Mono" fill="#73726c">ESTE · PANTANAL</text>
              </svg>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18, marginTop: 18, paddingTop: 16, borderTop: '1px solid #dedcd1' }}>
              <div>
                <div style={{ fontFamily: 'var(--font-sans)', fontSize: 24, fontWeight: 700, color: '#c6613f' }}>{current.metric1}</div>
                <div style={{ fontFamily: 'var(--font-sans)', fontSize: 12.5, color: '#5e5d59' }}>{current.label1}</div>
              </div>
              <div>
                <div style={{ fontFamily: 'var(--font-sans)', fontSize: 24, fontWeight: 700, color: '#141413' }}>{current.metric2}</div>
                <div style={{ fontFamily: 'var(--font-sans)', fontSize: 12.5, color: '#5e5d59' }}>{current.label2}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
