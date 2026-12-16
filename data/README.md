# Data Inventory (`data/`)

Project focus: **Santa Cruz Department, Bolivia** (Climatology final project).

## 1. `qcdata_aux/` — SENAMHI Bolivia (professor-provided, QC'd)
- **Files:** `stations.txt` (46 Bolivian stations: `ID, STAT_NAME, LATITUDE, LONGITUDE, ALTITUDE, COUNTRY`) + 46 daily TSV files (`<ID>.txt`, 1950-01-01 to 2026-07-24).
- **Schema (no header, tab-separated):** `year`, `month`, `day`, `precip_mm`, `tmax_c`, `tmin_c`
- **Missing sentinel:** `-99.9`
- **Notes:** Primary source for daily precipitation, `Tmax`, `Tmin` (9 Santa Cruz stations).

## 2. `iem_metar/` — Airport METAR/SYNOP (IEM `BO__ASOS`, raw)
- **Files:** `BO__ASOS.geojson` + 12 Santa Cruz station CSVs (`<ICAO>.csv`, up to `2026-12-15`).
- **Schema:** `station, valid (UTC), lon, lat, elevation (m), tmpc (°C), dwpc (°C), relh (%), drct (°), sknt (kt), gust (kt), mslp (hPa), p01m (mm)`
- **Missing/trace:** `M` / `T`
- **Notes:** Adds hourly/sub-daily resolution, **wind direction (`drct`)**, `relh`, and 2025–2026 coverage. **Unfiltered raw operational reports** — apply gross-range QC before averaging (isolated spikes exist, e.g., `sknt > 60–215`, `tmpc = 59` or `-12`).

## 3. `noaa_gsod/` — NOAA NCEI GSOD (daily summaries, QA'd)
- **Files:** `isd-history.csv` + 12 Santa Cruz station CSVs (`<USAFWBAN>_<ICAO>.csv`, ending `2025-08-21..24`).
- **Schema:** `STATION, DATE (UTC), TEMP (°F), MAX (°F), MIN (°F), DEWP (°F), SLP (hPa), STP (hPa), VISIB (mi), WDSP (kt), MXSPD (kt), GUST (kt), PRCP (in), SNDP (in), FRSHTT`
- **Missing sentinels:** `9999.9` (`TEMP/MAX/MIN/DEWP/SLP`), `999.9` (`STP/VISIB/WDSP/MXSPD/GUST/SNDP`), `99.99` (`PRCP`).
- **Notes:** No wind direction. UTC-day rainfall totals differ from SENAMHI's local synoptic day (`r ~ 0.33–0.46`), while `Tmax`/`Tmin` match closely (`r = 0.92–0.98`). Use `qcdata_aux` for precipitation.

## Santa Cruz Station Mapping

| Location | `qcdata_aux` | `iem_metar` | `noaa_gsod` | Notes |
| --- | --- | --- | --- | --- |
| El Trompillo | `111152` | `SLET` | `85245099999` | Best `qcdata_aux` completeness (~99%, 1950–2026) |
| Viru Viru Intl | — | `SLVR` | `85244099999` | Densest METAR record (1984–2026) |
| Camiri | `111114` | `SLCA` | `85315099999` | 1950–2026 (GSOD from 1973) |
| Concepción | `111119` | `SLCP` | `85196099999` | `isd-history.csv` mislabels `BO` / Chile coords, data is SCZ (~25.1 °C mean) |
| Puerto Suárez | `111133` | `SLPS` | `85289099999` | 1950–2026 (GSOD from 1958) |
| Roboré | `111137` | `SLRB` | `85268099999` | 1950–2026 (GSOD from 1958) |
| San Ignacio de Velasco | `111140` | `SLSI` / `SLSV` | `85207099999` | `SLSI` ended 2023-03; `SLSV` starts 2024-05 |
| San Javier | `111141` | `SLJV` | `85195099999` | IEM sparse (2022+); GSOD 1976–2025 |
| San José de Chiquitos | `111143` | `SLJE` | `85247099999` | 1950–2026 (GSOD from 1958) |
| San Matías | `111144` | — | `85210099999` | Not in IEM; GSOD 1987–2025 |
| Vallegrande | — | `SLVG` | `85264099999` | Andean valley (~1998 m, ~18.3 °C mean) |
| Ascensión de Guarayos | — | `SLAS` | `85175099999` | IEM 2025+; GSOD 1976–2025 |
