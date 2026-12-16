"""Fetch and cache external datasets for Santa Cruz climatology project:
1. GeoBolivia / geoBoundaries Bolivia ADM1 GeoJSON (department boundaries)
2. NOAA CPC Oceanic Niño Index (ONI, Niño 3.4)
3. NASA POWER (MERRA-2) regional monthly grids (1981-2025) across Santa Cruz
4. NASA POWER (MERRA-2) daily point series (1981-2025, LST) for 12 Santa Cruz stations
5. NASA POWER (MERRA-2) hourly point series (2011-2025, LST) for 4 eco-region stations
6. SRTM elevation grid (Open-Meteo Elevation API) for topographic relief map & station checks
"""
from __future__ import annotations

import json
import time
from pathlib import Path
import numpy as np
import pandas as pd
import requests

ROOT = Path(__file__).resolve().parents[1]
EXT = ROOT / "data" / "external"
EXT.mkdir(parents=True, exist_ok=True)

SESSION = requests.Session()
SESSION.headers.update({"User-Agent": "SantaCruz-Climatology-UMSA/1.0"})

STATIONS = [
    {"key": "trompillo", "name": "El Trompillo", "lat": -17.8050, "lon": -63.1781},
    {"key": "viruviru", "name": "Viru Viru", "lat": -17.6448, "lon": -63.1354},
    {"key": "camiri", "name": "Camiri", "lat": -20.0067, "lon": -63.5258},
    {"key": "concepcion", "name": "Concepción", "lat": -16.1383, "lon": -62.0275},
    {"key": "puertosuarez", "name": "Puerto Suárez", "lat": -18.9789, "lon": -57.8192},
    {"key": "robore", "name": "Roboré", "lat": -18.3302, "lon": -59.7634},
    {"key": "sanignacio", "name": "San Ignacio de Velasco", "lat": -16.3817, "lon": -60.9619},
    {"key": "sanjavier", "name": "San Javier", "lat": -16.2714, "lon": -62.4708},
    {"key": "sanjose", "name": "San José de Chiquitos", "lat": -17.8325, "lon": -60.7442},
    {"key": "sanmatias", "name": "San Matías", "lat": -16.3317, "lon": -58.3992},
    {"key": "vallegrande", "name": "Vallegrande", "lat": -18.4670, "lon": -64.0990},
    {"key": "guarayos", "name": "Ascensión de Guarayos", "lat": -15.9320, "lon": -63.1560},
]


def get_json(url: str, params: dict | None = None, timeout: int = 90, retries: int = 4) -> dict:
    for attempt in range(retries):
        try:
            r = SESSION.get(url, params=params, timeout=timeout)
            r.raise_for_status()
            return r.json()
        except Exception as e:
            if attempt == retries - 1:
                raise
            wait = 2 * (attempt + 1)
            print(f"  Retry {attempt+1} after error ({e}), sleeping {wait}s...")
            time.sleep(wait)
    raise RuntimeError("Unreachable")


def fetch_boundaries() -> None:
    out = EXT / "bolivia_adm1.geojson"
    if out.exists():
        print("[skip] bolivia_adm1.geojson already cached")
        return
    print("[1/6] Fetching Bolivia ADM1 boundaries from geoBoundaries (GeoBolivia)...")
    meta = get_json("https://www.geoboundaries.org/api/current/gbOpen/BOL/ADM1/")
    gj_url = meta.get("simplifiedGeometryGeoJSON") or meta["gjDownloadURL"]
    gj = get_json(gj_url)
    out.write_text(json.dumps(gj))
    names = [f["properties"].get("shapeName") for f in gj["features"]]
    print(f"  Saved {len(names)} departments: {names}")


def fetch_oni() -> None:
    out = EXT / "oni.csv"
    if out.exists():
        print("[skip] oni.csv already cached")
        return
    print("[2/6] Fetching NOAA CPC ONI (Niño 3.4)...")
    r = SESSION.get("https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt", timeout=30)
    r.raise_for_status()
    rows = []
    seas_to_month = {
        "DJF": 1, "JFM": 2, "FMA": 3, "MAM": 4, "AMJ": 5, "MJJ": 6,
        "JJA": 7, "JAS": 8, "ASO": 9, "SON": 10, "OND": 11, "NDJ": 12,
    }
    for line in r.text.splitlines()[1:]:
        parts = line.split()
        if len(parts) == 4 and parts[0] in seas_to_month:
            rows.append({
                "season": parts[0],
                "year": int(parts[1]),
                "month": seas_to_month[parts[0]],
                "sst_total": float(parts[2]),
                "oni": float(parts[3]),
            })
    df = pd.DataFrame(rows)
    df.to_csv(out, index=False)
    print(f"  Saved {len(df)} ONI rows ({df['year'].min()}-{df['year'].max()})")


def fetch_merra2_regional() -> None:
    out_dir = EXT / "merra2_regional"
    out_dir.mkdir(exist_ok=True)
    params_list = ["T2M", "T2M_MAX", "T2M_MIN", "PRECTOTCORR", "WS10M", "WD10M", "RH2M"]
    print("[3/6] Fetching NASA POWER MERRA-2 regional monthly grids (1981-2025)...")
    for p in params_list:
        out = out_dir / f"scz_{p}_1981_2025.json"
        if out.exists():
            print(f"  [skip] {out.name}")
        else:
            print(f"  Fetching {p} (1981-2025)...")
            data = get_json(
                "https://power.larc.nasa.gov/api/temporal/monthly/regional",
                params={
                    "parameters": p, "community": "RE",
                    "longitude-min": -65.0, "longitude-max": -57.2,
                    "latitude-min": -20.8, "latitude-max": -13.2,
                    "start": 1981, "end": 2025, "format": "JSON",
                },
                timeout=120,
            )
            out.write_text(json.dumps(data))
            time.sleep(0.5)
        out26 = out_dir / f"scz_{p}_2026.json"
        if out26.exists():
            print(f"  [skip] {out26.name}")
        else:
            print(f"  Fetching {p} (2026 provisional)...")
            data26 = get_json(
                "https://power.larc.nasa.gov/api/temporal/monthly/regional",
                params={
                    "parameters": p, "community": "RE",
                    "longitude-min": -65.0, "longitude-max": -57.2,
                    "latitude-min": -20.8, "latitude-max": -13.2,
                    "start": 2026, "end": 2026, "format": "JSON",
                },
                timeout=120,
            )
            out26.write_text(json.dumps(data26))
            time.sleep(0.4)


def fetch_merra2_daily_stations() -> None:
    out_dir = EXT / "merra2_daily"
    out_dir.mkdir(exist_ok=True)
    print("[4/6] Fetching NASA POWER MERRA-2 daily LST series (1981-2025) for 12 stations...")
    for st in STATIONS:
        out = out_dir / f"{st['key']}_1981_2025.json"
        if out.exists():
            print(f"  [skip] {out.name}")
        else:
            print(f"  Fetching {st['name']} (1981-2025)...")
            data = get_json(
                "https://power.larc.nasa.gov/api/temporal/daily/point",
                params={
                    "parameters": "T2M,T2M_MAX,T2M_MIN,PRECTOTCORR,WS10M,WD10M,RH2M",
                    "community": "RE",
                    "longitude": st["lon"], "latitude": st["lat"],
                    "start": "19810101", "end": "20251231",
                    "time-standard": "LST", "format": "JSON",
                },
                timeout=120,
            )
            out.write_text(json.dumps(data))
            time.sleep(0.4)
        out26 = out_dir / f"{st['key']}_2026.json"
        if out26.exists():
            print(f"  [skip] {out26.name}")
        else:
            print(f"  Fetching {st['name']} (2026)...")
            data26 = get_json(
                "https://power.larc.nasa.gov/api/temporal/daily/point",
                params={
                    "parameters": "T2M,T2M_MAX,T2M_MIN,PRECTOTCORR,WS10M,WD10M,RH2M",
                    "community": "RE",
                    "longitude": st["lon"], "latitude": st["lat"],
                    "start": "20260101", "end": "20261215",
                    "time-standard": "LST", "format": "JSON",
                },
                timeout=120,
            )
            out26.write_text(json.dumps(data26))
            time.sleep(0.3)


def fetch_merra2_hourly_ecoregions() -> None:
    out_dir = EXT / "merra2_hourly"
    out_dir.mkdir(exist_ok=True)
    eco_keys = ["viruviru", "vallegrande", "camiri", "puertosuarez"]
    eco_st = [s for s in STATIONS if s["key"] in eco_keys]
    print("[5/6] Fetching NASA POWER MERRA-2 hourly LST series (2011-2025) for 4 eco-regions...")
    for st in eco_st:
        out = out_dir / f"{st['key']}_hourly_2011_2025.csv"
        if out.exists():
            print(f"  [skip] {out.name}")
            continue
        print(f"  Fetching hourly {st['name']} (2011-2025 in 5-yr chunks)...")
        dfs = []
        for y0, y1 in [(2011, 2015), (2016, 2020), (2021, 2025)]:
            data = get_json(
                "https://power.larc.nasa.gov/api/temporal/hourly/point",
                params={
                    "parameters": "T2M,RH2M,WS10M,WD10M,PRECTOTCORR",
                    "community": "RE",
                    "longitude": st["lon"],
                    "latitude": st["lat"],
                    "start": f"{y0}0101",
                    "end": f"{y1}1231",
                    "time-standard": "LST",
                    "format": "JSON",
                },
                timeout=120,
            )
            pdict = data["properties"]["parameter"]
            times = sorted(pdict["T2M"].keys())
            df = pd.DataFrame({
                "time_lst": times,
                "T2M": [pdict["T2M"][t] for t in times],
                "RH2M": [pdict["RH2M"][t] for t in times],
                "WS10M": [pdict["WS10M"][t] for t in times],
                "WD10M": [pdict["WD10M"][t] for t in times],
                "PRECTOTCORR": [pdict["PRECTOTCORR"][t] for t in times],
            })
            dfs.append(df)
            time.sleep(0.5)
        full = pd.concat(dfs, ignore_index=True)
        full.to_csv(out, index=False)
        print(f"    -> saved {len(full)} hourly rows")


def fetch_elevation() -> None:
    out_st = EXT / "station_srtm_elevation.json"
    out_grid = EXT / "scz_srtm_grid.npz"
    print("[6/6] Fetching SRTM elevations (stations + relief grid)...")
    if not out_st.exists():
        lats = ",".join(f"{s['lat']:.4f}" for s in STATIONS)
        lons = ",".join(f"{s['lon']:.4f}" for s in STATIONS)
        data = get_json("https://api.open-meteo.com/v1/elevation", params={"latitude": lats, "longitude": lons})
        res = {s["key"]: e for s, e in zip(STATIONS, data["elevation"])}
        out_st.write_text(json.dumps(res, indent=2))
        print("  Station SRTM elevations:", res)
    else:
        print("  [skip] station_srtm_elevation.json")

    if not out_grid.exists():
        # 0.25 deg grid over Santa Cruz bounding box (~31 x 32 = 992 points -> 10 batches of 100)
        lat_vec = np.round(np.arange(-20.8, -13.15, 0.25), 3)
        lon_vec = np.round(np.arange(-65.0, -57.15, 0.25), 3)
        LON, LAT = np.meshgrid(lon_vec, lat_vec)
        flat_lat = LAT.ravel()
        flat_lon = LON.ravel()
        elevs = np.empty_like(flat_lat)
        batch = 100
        for i in range(0, len(flat_lat), batch):
            sl = slice(i, i + batch)
            pts = "|".join(f"{la:.3f},{lo:.3f}" for la, lo in zip(flat_lat[sl], flat_lon[sl]))
            d = get_json("https://api.opentopodata.org/v1/etopo1", params={"locations": pts}, timeout=60)
            elevs[sl] = [r["elevation"] for r in d["results"]]
            time.sleep(1.1)
        ELEV = elevs.reshape(LAT.shape)
        np.savez_compressed(out_grid, lat=lat_vec, lon=lon_vec, elev=ELEV)
        print(f"  Saved ETOPO1 relief grid {ELEV.shape}, min={ELEV.min():.0f}m, max={ELEV.max():.0f}m")
    else:
        print("  [skip] scz_srtm_grid.npz")


if __name__ == "__main__":
    fetch_boundaries()
    fetch_oni()
    fetch_merra2_regional()
    fetch_merra2_daily_stations()
    fetch_merra2_hourly_ecoregions()
    fetch_elevation()
    print("\nAll external datasets fetched and cached successfully!")
