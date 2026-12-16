import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ChevronDown, Play } from 'lucide-react';
import data from './data/climatology.json';
import HeroWindCanvas from './components/HeroWindCanvas';
import MechanismStepper from './components/MechanismStepper';
import StudyMapAndLapse from './components/StudyMapAndLapse';
import SpatialMerraMap from './components/SpatialMerraMap';
import ClimographExplorer from './components/ClimographExplorer';
import ScrollyInterannual from './components/ScrollyInterannual';
import WindAndDiurnalLab from './components/WindAndDiurnalLab';
import EnsoAndExtremesLab from './components/EnsoAndExtremesLab';
import ValidationScorecard from './components/ValidationScorecard';

const CHAPTERS = [
  { id: 'resumen', num: '00', title: 'Síntesis y contexto' },
  { id: 'mecanismo', num: '01', title: 'Mecanismo físico integrado' },
  { id: 'area', num: '02', title: 'Área de estudio y gradiente altitudinal' },
  { id: 'espacial', num: '03', title: 'Campos espaciales MERRA-2 y cambio' },
  { id: 'ciclo', num: '04', title: 'Ciclo anual y climogramas' },
  { id: 'interanual', num: '05', title: 'Anomalías, tendencias y fases ENOS' },
  { id: 'viento', num: '06', title: 'Vientos, ciclo diurno y distribuciones' },
  { id: 'enos', num: '07', title: 'El Niño, extremos ETCCDI y 2026' },
  { id: 'validacion', num: '08', title: 'Validación MERRA-2 y control de calidad' },
  { id: 'conclusiones', num: '09', title: 'Conclusiones' },
];

export default function App() {
  const [activeChapter, setActiveChapter] = useState(0);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);

  // Track scroll progress & active chapter
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      setScrollPct(docH > 0 ? Math.min(100, (y / docH) * 100) : 0);
      setShowStickyBar(y > window.innerHeight * 0.72);

      let current = 0;
      for (let i = 0; i < CHAPTERS.length; i++) {
        const el = document.getElementById(CHAPTERS[i].id);
        if (el && el.getBoundingClientRect().top <= 160) {
          current = i;
        }
      }
      setActiveChapter(current);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Keyboard presenter shortcuts (ArrowRight / ArrowLeft or PageDown/PageUp jump chapters smoothly)
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'ArrowRight' && e.altKey) {
        e.preventDefault();
        jumpTo(Math.min(CHAPTERS.length - 1, activeChapter + 1));
      } else if (e.key === 'ArrowLeft' && e.altKey) {
        e.preventDefault();
        jumpTo(Math.max(0, activeChapter - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeChapter]);

  const jumpTo = (idx) => {
    const el = document.getElementById(CHAPTERS[idx].id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setDropdownOpen(false);
  };

  const startGuidedTour = () => {
    setAutoPlay(true);
    const el = document.getElementById('mecanismo');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div>
      {/* Top Pill Nav (Anthropic editorial chrome) */}
      <header className="top-nav">
        <nav className="nav-pills left" aria-label="Secciones principales">
          <a href="#area" className="nav-pill">Estaciones</a>
          <a href="#ciclo" className="nav-pill">Ciclo anual</a>
          <a href="#interanual" className="nav-pill">Tendencias</a>
          <a href="#viento" className="nav-pill">Viento y diurno</a>
        </nav>

        <a href="#top" className="wordmark">
          <span className="wordmark-dot" />
          Climatología · Santa Cruz
        </a>

        <div className="nav-pills right">
          <a href="#enos" className="nav-pill">El Niño &amp; 2026</a>
          <a href="#validacion" className="nav-pill">MERRA-2</a>
          <a href="#conclusiones" className="nav-pill accent">Conclusiones</a>
        </div>
      </header>

      {/* Sticky 54px Reading Progress Bar (Anthropic scaling-agents style) */}
      <div className={`sticky-chapter-bar ${showStickyBar ? 'visible' : ''}`}>
        <button className="chapter-indicator" onClick={() => setDropdownOpen((v) => !v)}>
          <span className="chapter-num">{CHAPTERS[activeChapter].num}</span>
          <span>{CHAPTERS[activeChapter].title}</span>
          <ChevronDown size={15} style={{ color: '#5e5d59', transform: dropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            className="nav-pill"
            style={{ padding: '4px 10px' }}
            disabled={activeChapter === 0}
            onClick={() => jumpTo(Math.max(0, activeChapter - 1))}
            title="Sección anterior (Alt + ←)"
          >
            <ArrowLeft size={13} />
          </button>
          <button
            className="nav-pill"
            style={{ padding: '4px 10px' }}
            disabled={activeChapter === CHAPTERS.length - 1}
            onClick={() => jumpTo(Math.min(CHAPTERS.length - 1, activeChapter + 1))}
            title="Siguiente sección (Alt + →)"
          >
            <ArrowRight size={13} />
          </button>
        </div>

        <div className="sticky-progress-track">
          <div className="sticky-progress-fill" style={{ width: `${scrollPct}%` }} />
        </div>

        {dropdownOpen && (
          <div className="chapter-dropdown">
            {CHAPTERS.map((ch, idx) => (
              <button key={ch.id} className={idx === activeChapter ? 'active' : ''} onClick={() => jumpTo(idx)}>
                <span className="chapter-num">{ch.num}</span>
                <span>{ch.title}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ====================================================================
          HERO STAGE (Anthropic scaling-agents inspired + real MERRA-2 wind flow)
          ==================================================================== */}
      <section id="top" className="hero-stage">
        <HeroWindCanvas geo={data.geo} merraGrid={data.merra2_grid_scz} />

        <div className="hero-inner">
          <div>
            <div className="hero-eyebrow">
              <span>15 de diciembre de 2026</span>
            </div>

            <h1 className="hero-title">
              Climatología del Departamento de Santa Cruz (1980–2026)
            </h1>

            <p className="hero-dek">
              Estaciones de superficie, reanálisis MERRA-2 y la modulación dinámica de El Niño sobre las tierras bajas y valles de Bolivia.
            </p>

            <div className="hero-actions">
              <button className="hero-action-link" onClick={startGuidedTour}>
                <Play size={14} /> Recorrido guiado
              </button>
              <a href="#resumen" className="hero-action-link">
                <ArrowDown size={14} /> Desplazar para iniciar
              </a>
            </div>

            <div className="hero-kpi-strip">
              <div className="kpi-item">
                <span className="kpi-value clay">24,67 °C</span>
                <span className="kpi-label">Tmedia normal 91–20<br />(−5,14 °C/km altitud)</span>
              </div>
              <div className="kpi-item">
                <span className="kpi-value sky">1100,2 mm</span>
                <span className="kpi-label">Precipitación anual<br />(67,9 % en Nov–Mar)</span>
              </div>
              <div className="kpi-item">
                <span className="kpi-value clay">+0,19 °C/déc.</span>
                <span className="kpi-label">Calentamiento 1980–25<br />(Tmax +0,33 °C/déc.)</span>
              </div>
              <div className="kpi-item">
                <span className="kpi-value">−86,0 mm/déc.</span>
                <span className="kpi-label">Desecación regional<br />(2024: −38,4 %)</span>
              </div>
            </div>
          </div>
          <div aria-hidden="true" />
        </div>
      </section>

      {/* ====================================================================
          00. 3-COLUMN EDITORIAL INTRO RAIL (Anthropic recruitment style)
          ==================================================================== */}
      <section id="resumen" className="editorial-intro-grid">
        {/* Left TOC Rail */}
        <aside className="rail-toc" aria-label="Índice del informe">
          {CHAPTERS.slice(1).map((ch) => (
            <a key={ch.id} href={`#${ch.id}`} className="rail-toc-item">
              <span className="num">{ch.num}</span>
              <span>{ch.title}</span>
            </a>
          ))}
        </aside>

        {/* Center Executive Synthesis */}
        <div className="prose">
          <div className="section-eyebrow">00 · Síntesis ejecutiva</div>
          <p>
            Este estudio caracteriza el clima y la variabilidad interanual del <strong>Departamento de Santa Cruz</strong> (370 621 km², 33,7 % de Bolivia) durante <strong>1980–2026</strong>, integrando estaciones de superficie (SENAMHI, IEM METAR en hora local UTC−4 y NOAA GSOD), el reanálisis NASA POWER MERRA-2 y el índice ENOS ONI respecto a la normal OMM 1991–2020.
          </p>
          <p>
            La temperatura media departamental alcanza <strong>24,67 °C</strong>, gobernada por un gradiente altitudinal de <strong>−5,14 °C/km</strong> desde los Valles Cruceños (Vallegrande, 16,70 °C) hasta el Pantanal norte (San Matías, 26,67 °C), mientras la precipitación anual promedia <strong>1100,2 mm</strong> con el <strong>67,9 %</strong> concentrado entre noviembre y marzo.
          </p>
          <blockquote className="editorial-quote">
            Entre 1980 y 2025, Santa Cruz registró un calentamiento asimétrico de +0,19 °C/década (liderado por Tmax en +0,33 °C/década y +8,5 días/década ≥ 35 °C) junto a una desecación de −86,0 mm/década. Durante El Niño, el chorro del noroeste (SALLJ) se refuerza hasta +10,4 pp en Viru Viru y suprime los surazos del sur (−7,3 pp), impulsando los récords de 2023–2024 y el intenso episodio de 2026 (ONI +2,73).
          </blockquote>
        </div>

        {/* Right Metadata Rail */}
        <aside className="rail-meta">
          <dl>
            <div className="rail-meta-row"><dt>Fecha</dt><dd>15 de diciembre de 2026</dd></div>
            <div className="rail-meta-row"><dt>Curso</dt><dd>Climatología II-2026 · Carrera de Física</dd></div>
            <div className="rail-meta-row"><dt>Período</dt><dd>1980–2026 (normal OMM 1991–2020)</dd></div>
            <div className="rail-meta-row"><dt>Fuentes</dt><dd>SENAMHI (9 est.), METAR (11), GSOD (12), MERRA-2 (100 celdas), NOAA ONI</dd></div>
            <div className="rail-meta-row"><dt>Huso / SI</dt><dd>BOT (UTC−4) · °C, mm, m/s</dd></div>
          </dl>
        </aside>
      </section>

      {/* ====================================================================
          01. STICKY SCROLLYTELLING — PHYSICAL MECHANISM
          ==================================================================== */}
      <MechanismStepper autoPlay={autoPlay} onStopAutoPlay={() => setAutoPlay(false)} />

      {/* ====================================================================
          02. STUDY AREA, STATIONS & ELEVATION LAPSE RATE
          ==================================================================== */}
      <section id="area" className="article-section">
        <div className="reading-col prose">
          <div className="section-eyebrow">02 · Área de estudio y red de estaciones</div>
          <h2 className="editorial-h2">Cinco ecorregiones separadas por un gradiente térmico de −5,14 °C/km</h2>
          <p>
            Desde los Valles Cruceños al oeste (1998 m en Vallegrande) hasta el Pantanal fronterizo (124 m en San Matías), el departamento reúne cinco unidades climáticas: <strong>Valles Andinos</strong>, <strong>Llanura Aluvial Central y Norte</strong>, <strong>Escudo Chiquitano</strong>, <strong>Pantanal</strong> y <strong>Chaco semiárido</strong>. La auditoría SRTM/OACI permitió corregir tres altitudes erróneas en el catálogo auxiliar del SENAMHI (San Javier 234→535 m, Puerto Suárez 234→135 m y San Matías 285→124 m), revelando un ajuste altitudinal casi perfecto (R² = 0,99).
          </p>
        </div>
        <StudyMapAndLapse data={data} />
      </section>

      {/* ====================================================================
          03. SPATIAL REANALYSIS MAPS (MERRA-2)
          ==================================================================== */}
      <section id="espacial" className="article-section">
        <div className="reading-col prose">
          <div className="section-eyebrow">03 · Campos espaciales MERRA-2</div>
          <h2 className="editorial-h2">Cartografía departamental y cambio climático entre períodos</h2>
          <p>
            Siguiendo el enfoque visual de comparación de normales de Met Éireann (2023), las 100 celdas de MERRA-2 dentro de Santa Cruz permiten observar tanto la climatología 1991–2020 (25,66 °C y 1127,7 mm/año, a solo 1,5 % del promedio SENAMHI) como el salto entre los últimos veinte años (2006–2025) y el cierre del siglo XX (1981–2000): <strong>+0,75 °C</strong> de calentamiento medio (hasta +1,2 °C en la Chiquitanía) y <strong>−17,4 %</strong> en precipitación.
          </p>
        </div>
        <SpatialMerraMap data={data} />
      </section>

      {/* ====================================================================
          04. ANNUAL CYCLE & CLIMOGRAPHS
          ==================================================================== */}
      <section id="ciclo" className="article-section">
        <div className="reading-col prose">
          <div className="section-eyebrow">04 · Ciclo anual de temperatura y precipitación</div>
          <h2 className="editorial-h2">Estacionalidad monzónica y el pico térmico pre-monzónico de octubre</h2>
          <p>
            El <strong>67,9 %</strong> de la lluvia anual (746,8 de 1100,2 mm) cae entre noviembre y marzo (44,3 % en DEF), con máximo en enero (173,5 mm) y mínimo en julio (19,6 mm). La estacionalidad crece desde El Trompillo (PCI = 9,7; 59 % en Nov–Mar gracias a lluvias invernales orográficas) hasta Camiri (PCI = 14,3; 78,9 % en Nov–Mar). Mientras <strong>julio</strong> es el mes más frío en toda la red, en las cinco estaciones del norte chiquitano y Pantanal el mes más cálido es <strong>octubre</strong> (suelos secos, baja nubosidad e insolación primaveral previa a las lluvias).
          </p>
        </div>
        <ClimographExplorer data={data} />
      </section>

      {/* ====================================================================
          05. STICKY SCROLLYTELLING — INTERANNUAL ANOMALIES & TRENDS (1980-2026)
          ==================================================================== */}
      <ScrollyInterannual data={data} />

      {/* ====================================================================
          06. WIND ROSES, DIURNAL CYCLE (UTC-4) & DISTRIBUTIONS
          ==================================================================== */}
      <section id="viento" className="article-section">
        <div className="reading-col prose">
          <div className="section-eyebrow">06 · Dinámica del viento, ciclo diurno y distribuciones</div>
          <h2 className="editorial-h2">El chorro del noroeste (SALLJ), los surazos y el pulso diario en UTC−4</h2>
          <p>
            El Aeropuerto Internacional <strong>Viru Viru (SLVR)</strong> es la única estación con operación continua 24 horas (367 136 reportes QC entre 1984 y el 15 de diciembre de 2026; 32,6 % nocturno), evitando el sesgo diurno de aeropuertos regionales. Su rosa bimodal exhibe el dominio anual de la <strong>SALLJ del noroeste</strong> (315,6°, 4,99 m/s, 2,7 % calmas) frente al lóbulo invernal S–SE de los <strong>surazos</strong>. En el ciclo diurno, el calentamiento solar rompe la inversión nocturna y transfiere momento del chorro hacia superficie, produciendo un pico sostenido a las <strong>13:00 BOT</strong> (7,70 m/s en JJA y 7,33 m/s en SON).
          </p>
        </div>
        <WindAndDiurnalLab data={data} />
      </section>

      {/* ====================================================================
          07. EL NIÑO / LA NIÑA (ENOS), ETCCDI EXTREMES & LIVE 2026
          ==================================================================== */}
      <section id="enos" className="article-section">
        <div className="reading-col prose">
          <div className="section-eyebrow">07 · El Niño (ENOS), índices extremos y 2026 en vivo</div>
          <h2 className="editorial-h2">Cómo El Niño reorganiza el viento, dispara el calor extremo y marca 2026</h2>
          <p>
            Integrar los 42 años de viento horario en Viru Viru con el índice ONI desvela el mecanismo físico clave de las anomalías térmicas cruceñas: durante <strong>El Niño</strong>, la SALLJ cálida del NO–N aumenta significativamente en DEF (+10,4 pp), JJA (+6,6 pp) y SON (+8,8 pp), mientras los frentes fríos del S–SE se reducen (−4,8 a −7,3 pp). Esto explica las anomalías cálidas en las cuatro estaciones (r = +0,48 en DEF, p = 0,0008), el repunte invernal de lluvia en JJA (+33,8 %, r = +0,38) y la evolución en vivo de <strong>2026</strong>, donde tras un mayo dominado por surazos (58,2 % S–SE; −1,24 °C), el salto del ONI hasta <strong>+2,73 °C</strong> disparó anomalías de +2,5 °C en julio y noviembre.
          </p>
        </div>
        <EnsoAndExtremesLab data={data} />
      </section>

      {/* ====================================================================
          08. MERRA-2 VALIDATION & QUALITY CONTROL
          ==================================================================== */}
      <section id="validacion" className="article-section">
        <div className="reading-col prose">
          <div className="section-eyebrow">08 · Validación estación–reanálisis y control de calidad</div>
          <h2 className="editorial-h2">Alta fidelidad de anomalías en MERRA-2 y control riguroso de datos</h2>
          <p>
            Antes del análisis se removieron centinelas (−99,9), <strong>2 registros espurios de 0,0 °C en enero de 2012</strong> en San José de Chiquitos (verificados como 24,0 °C en GSOD) y <strong>205 banderas de picos en METAR</strong> (13 térmicas hasta 59 °C, 155 de viento hasta 215 kt y 37 direcciones erróneas). Frente a las 9 estaciones SENAMHI (1981–2025), MERRA-2 alcanza <strong>r = 0,879</strong> en temperatura (r<sub>anom</sub> = 0,73–0,81 sin estacionalidad) y <strong>r = 0,901</strong> en precipitación, explicándose sus sesgos locales por el desnivel topográfico Δz de su malla (~55 km).
          </p>
        </div>
        <ValidationScorecard data={data} />
      </section>

      {/* ====================================================================
          09. CONCLUSIONS
          ==================================================================== */}
      <section id="conclusiones" className="article-section" style={{ paddingBottom: 40 }}>
        <div className="reading-col">
          <div className="section-eyebrow">09 · Conclusiones</div>
          <h2 className="editorial-h2">Cinco hallazgos clave respaldados por cifras</h2>
        </div>

        <div className="media-full">
          <div className="conclusion-grid">
            <article className="conclusion-card">
              <span className="c-num">01 / GRADIENTE TOPOGRÁFICO</span>
              <h4>El relieve controla temperatura y lluvia</h4>
              <p>
                Normal 1991–2020 de <strong>24,67 °C</strong> (16,70 °C en Vallegrande a 26,67 °C en San Matías; gradiente <strong>−5,14 °C/km</strong>, R² = 0,99) y <strong>1100,2 mm/año</strong> (738,5 mm en Camiri a 1417,1 mm en El Trompillo).
              </p>
            </article>
            <article className="conclusion-card">
              <span className="c-num">02 / ESTACIONALIDAD MONZÓNICA</span>
              <h4>67,9 % en verano húmedo y pico en octubre</h4>
              <p>
                Noviembre–marzo concentra <strong>746,8 mm</strong> (máximo en enero: 173,5 mm; mínimo en julio: 19,6 mm; PCI de 9,7 a 14,3). Julio es el mes más frío en toda la red, mientras octubre lidera el calor en la Chiquitanía.
              </p>
            </article>
            <article className="conclusion-card">
              <span className="c-num">03 / CAMBIO CLIMÁTICO 1980–2025</span>
              <h4>Calentamiento asimétrico y desecación</h4>
              <p>
                Tendencia de <strong>+0,19 °C/década</strong> (p &lt; 0,0001; Tmax +0,33 °C/déc.; SU35 +8,5 días/déc.) y caída pluviométrica de <strong>−86,0 mm/década</strong> (R20mm −1,33 d/déc.), con récords en <strong>2023 (+1,26 °C)</strong> y <strong>2024 (−38,4 %)</strong>.
              </p>
            </article>
            <article className="conclusion-card">
              <span className="c-num">04 / ACOPLAMIENTO ENOS–VIENTO</span>
              <h4>El Niño potencia la SALLJ y frena surazos</h4>
              <p>
                En Viru Viru (4,99 m/s, pico 7,7 m/s a las 13:00 BOT), El Niño aumenta el chorro NO–N (<strong>+6,6 a +10,4 pp</strong>) y suprime surazos (<strong>−4,8 a −7,3 pp</strong>), elevando DEF (r = +0,48) y marcando 2026 (ONI +2,73; +0,76 °C).
              </p>
            </article>
            <article className="conclusion-card">
              <span className="c-num">05 / SINERGIA MERRA-2</span>
              <h4>Reanálisis validado con límites físicos claros</h4>
              <p>
                Con <strong>r = 0,88</strong> en temperatura (r<sub>anom</sub> = 0,73–0,81) y <strong>r = 0,90</strong> en lluvia, MERRA-2 extiende la cobertura espacial y el seguimiento 2026, considerando sus sesgos topográficos (Δz) y subestimación de la SALLJ (−1,16 m/s).
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* ====================================================================
          DARK SLATE FOOTER (Anthropic bookend)
          ==================================================================== */}
      <footer className="site-footer">
        <div className="footer-inner">
          <div>
            <div className="wordmark" style={{ color: '#faf9f5', marginBottom: 14 }}>
              <span className="wordmark-dot" />
              Climatología · Santa Cruz
            </div>
            <p style={{ fontFamily: 'var(--font-serif)', fontSize: 15, lineHeight: 1.55, color: '#b0aea5', margin: 0, maxWidth: 420 }}>
              Presentación interactiva del Proyecto Final de Climatología (Semestre II-2026, Carrera de Física). Todos los gráficos y mapas son renderizados nativamente en SVG/Canvas a partir de los datos verificados del estudio.
            </p>
          </div>

          <div>
            <h4 className="footer-heading">Fuentes de datos</h4>
            <ul className="footer-list">
              <li>SENAMHI Bolivia (9 estaciones diarias, 1980–jul. 2026)</li>
              <li>IEM ASOS/METAR BO__ASOS (1980–15 dic. 2026, UTC−4)</li>
              <li>NOAA NCEI GSOD v1 (12 estaciones, 1980–2025)</li>
              <li>NASA POWER MERRA-2 (0,5° × 0,625°, 1981–2026)</li>
              <li>NOAA CPC Oceanic Niño Index (ONI, Niño 3.4)</li>
            </ul>
          </div>

          <div>
            <h4 className="footer-heading">Referencias principales</h4>
            <ul className="footer-list">
              <li>Curley et al. (2023) — Ireland's Climate Averages 1991–2020 (Met Éireann)</li>
              <li>WMO (2017) — Guidelines on Climate Normals (WMO-No. 1203)</li>
              <li>Marengo et al. (2004) — Low-Level Jet East of the Andes (J. Climate)</li>
              <li>Seiler et al. (2013) — Climate Variability and Trends in Bolivia (JAMC)</li>
              <li>Ronchail (1995) — Variabilidad de precipitaciones en Bolivia (BIFEA)</li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>15 de diciembre de 2026</span>
          <span>Atajos de presentación: Alt + → / Alt + ← para navegar entre capítulos</span>
        </div>
      </footer>
    </div>
  );
}
