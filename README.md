# Climatología del Departamento de Santa Cruz (1980–2026)

**Proyecto Final — Climatología (Semestre II-2026) · Carrera de Física** · 15 de diciembre de 2026

- **Presentación web interactiva (GitHub Pages):** https://odysstari.github.io/santa-cruz-climatologia/

## Resumen del proyecto
Análisis integrado del clima y la variabilidad interanual del Departamento de Santa Cruz, Bolivia (1980–2026, normal OMM 1991–2020), combinando 9 estaciones diarias del SENAMHI, reportes horarios METAR en hora local boliviana (UTC−4), resúmenes NOAA GSOD, el reanálisis NASA POWER MERRA-2 (100 celdas recortadas al departamento) y el índice ENOS ONI de la NOAA CPC.

## Estructura del repositorio
- `src/` — Pipeline reproducible en Python (`pixi`): auditoría, descarga de datos externos, control de calidad, climatología/ENOS/ETCCDI, generación de figuras en español y exportación del paquete JSON para la web.
- `outputs/processed/` — Tablas verificadas (normales 1991–2020, anomalías, tendencias Theil–Sen/Mann–Kendall, índices ETCCDI, rosas de viento, ciclo diurno, acoplamiento ENOS–viento, seguimiento 2026 y validación MERRA-2).
- `outputs/figures/` — 10 figuras climatológicas en español a 300 DPI (`fig01`–`fig10`).
- `web/` — Aplicación interactiva React + Vite + D3 (SVG/Canvas nativos) desplegada en GitHub Pages.

## Reproducción local
```bash
pixi run analyze   # QC, normales, tendencias, ENOS y validación MERRA-2
pixi run figures   # Genera las 10 figuras en outputs/figures/
pixi run web-data  # Exporta el paquete JSON para la aplicación web
pixi run web       # Inicia la presentación interactiva en http://localhost:4173
```
