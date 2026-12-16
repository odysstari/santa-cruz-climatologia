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
              <svg viewBox="0 0 540 245" style={{ width: '100%', height: 'auto', display: 'block' }}>
                <defs>
                  <linearGradient id="andesGradS" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#cfc9bc" />
                    <stop offset="100%" stopColor="#edeae0" />
                  </linearGradient>
                  <marker id="arrClayS" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                    <path d="M0,1 L9,5 L0,9 z" fill="#d97757" />
                  </marker>
                  <marker id="arrSkyS" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                    <path d="M0,1 L9,5 L0,9 z" fill="#2f6699" />
                  </marker>
                </defs>

                {[55, 105, 155, 200].map((y) => (
                  <line key={y} x1="16" y1={y} x2="524" y2={y} stroke="#e8e6dc" strokeWidth="0.9" />
                ))}

                {/* Terrain profile */}
                <path
                  d="M 16 200 L 16 74 Q 58 62 94 98 Q 128 130 168 170 L 270 178 Q 348 164 405 176 L 524 188 L 524 210 L 16 210 Z"
                  fill="url(#andesGradS)"
                  stroke={current.highlight === 'relief' ? '#141413' : '#9c988d'}
                  strokeWidth={current.highlight === 'relief' ? 2.1 : 1.1}
                  style={{ transition: 'stroke 0.35s ease' }}
                />

                {/* Stations on cross-section */}
                {[
                  { x: 80, y: 88, dy1: -18, dy2: -8, name: 'Vallegrande', alt: '1998 m · 16,7 °C' },
                  { x: 192, y: 172, dy1: 16, dy2: 27, name: 'Santa Cruz', alt: '413 m · 24,5 °C' },
                  { x: 350, y: 170, dy1: 16, dy2: 27, name: 'Chiquitanía', alt: '413–535 m' },
                  { x: 472, y: 184, dy1: -20, dy2: -9, name: 'Pantanal', alt: '124 m · 26,7 °C' },
                ].map((s) => (
                  <g key={s.name}>
                    <circle
                      cx={s.x}
                      cy={s.y}
                      r={current.highlight === 'relief' ? 5.5 : 4}
                      fill={current.highlight === 'relief' ? '#d97757' : '#30302e'}
                      stroke="#faf9f5"
                      strokeWidth="1.6"
                      style={{ transition: 'all 0.35s ease' }}
                    />
                    <text x={s.x} y={s.y + s.dy1} textAnchor="middle" fontSize="9.8" fontFamily="Plus Jakarta Sans" fontWeight="600" fill="#141413">
                      {s.name}
                    </text>
                    <text x={s.x} y={s.y + s.dy2} textAnchor="middle" fontSize="8.3" fontFamily="JetBrains Mono" fill="#5e5d59">
                      {s.alt}
                    </text>
                  </g>
                ))}

                {/* SALLJ NW Flow */}
                <g style={{ opacity: current.highlight === 'sallj' || current.highlight === 'enso' ? 1 : 0.22, transition: 'opacity 0.4s ease' }}>
                  <path
                    d="M 168 42 C 216 66, 208 112, 240 134"
                    fill="none"
                    stroke="#d97757"
                    strokeWidth={current.highlight === 'enso' ? 5.5 : 4}
                    strokeDasharray="8 5"
                    markerEnd="url(#arrClayS)"
                  />
                  <ellipse
                    cx="202"
                    cy="96"
                    rx={current.highlight === 'enso' ? 36 : 26}
                    ry="15"
                    fill="rgba(217,119,87,0.18)"
                    stroke="#d97757"
                    strokeWidth="1.3"
                    style={{ transition: 'all 0.4s ease' }}
                  />
                  <text x="202" y="100" textAnchor="middle" fontSize="9.8" fontFamily="Plus Jakarta Sans" fontWeight="700" fill="#c6613f">
                    SALLJ (NO)
                  </text>
                  {current.highlight === 'enso' && (
                    <text x="292" y="88" fontSize="10" fontFamily="JetBrains Mono" fontWeight="600" fill="#c6613f">
                      El Niño: +6,6 a +10,4 pp
                    </text>
                  )}
                </g>

                {/* Surazo S-SE Front */}
                <g style={{ opacity: current.highlight === 'surazo' || current.highlight === 'enso' ? 1 : 0.2, transition: 'opacity 0.4s ease' }}>
                  <path
                    d="M 476 128 C 410 128, 344 134, 258 144"
                    fill="none"
                    stroke="#2f6699"
                    strokeWidth={current.highlight === 'surazo' ? 4.2 : 2.2}
                    strokeDasharray={current.highlight === 'enso' ? '4 5' : 'none'}
                    markerEnd="url(#arrSkyS)"
                  />
                  <text x="404" y="118" textAnchor="middle" fontSize="9.8" fontFamily="Plus Jakarta Sans" fontWeight="700" fill="#2f6699">
                    Surazos (S–SE)
                  </text>
                  {current.highlight === 'enso' && (
                    <text x="404" y="150" textAnchor="middle" fontSize="9" fontFamily="JetBrains Mono" fill="#2f6699">
                      Suprimidos: −4,8 a −7,3 pp
                    </text>
                  )}
                </g>

                {/* Orographic cloud */}
                <g style={{ opacity: current.highlight === 'relief' ? 1 : 0.2, transition: 'opacity 0.4s ease' }}>
                  <path
                    d="M 146 52 Q 158 34 178 40 Q 192 32 206 44 Q 220 46 218 60 L 144 60 Z"
                    fill="#c5d9eb"
                    stroke="#6a9bcc"
                    strokeWidth="1.2"
                  />
                  <line x1="164" y1="65" x2="160" y2="82" stroke="#6a9bcc" strokeWidth="1.5" />
                  <line x1="180" y1="65" x2="176" y2="84" stroke="#6a9bcc" strokeWidth="1.5" />
                  <line x1="196" y1="65" x2="192" y2="80" stroke="#6a9bcc" strokeWidth="1.5" />
                  <text x="182" y="26" textAnchor="middle" fontSize="9.2" fontFamily="Plus Jakarta Sans" fill="#2f6699" fontWeight="600">
                    Convergencia orográfica (1417 mm)
                  </text>
                </g>

                <text x="20" y="234" fontSize="9" fontFamily="JetBrains Mono" fill="#73726c">OESTE · ANDES</text>
                <text x="520" y="234" textAnchor="end" fontSize="9" fontFamily="JetBrains Mono" fill="#73726c">ESTE · PANTANAL</text>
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
