"""Quality control, homogenization checks, climatology, extremes, wind, diurnal,
ENSO teleconnections, and station-vs-MERRA-2 validation for Santa Cruz (1980-2025/2026).

All outputs are written to outputs/processed/ in clean CSV/JSON formats for
reproducible figure generation and summary table generation.
"""
from __future__ import annotations

import calendar
import json
from pathlib import Path
import numpy as np
import pandas as pd
from scipy import stats
from shapely.geometry import Point, shape
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
EXT = DATA / "external"
OUT = ROOT / "outputs" / "processed"
OUT.mkdir(parents=True, exist_ok=True)

KT_TO_MS = 0.514444
NORMAL_START, NORMAL_END = 1991, 2020
STUDY_START, STUDY_END = 1980, 2025
MAX_YEAR = 2026

STATIONS = [
    {"key": "trompillo", "name": "El Trompillo", "short": "Trompillo", "qc": "111152", "iem": ["SLET"], "gsod": "85245099999_SLET", "region": "Llanura Central"},
    {"key": "viruviru", "name": "Viru Viru", "short": "Viru Viru", "qc": None, "iem": ["SLVR"], "gsod": "85244099999_SLVR", "region": "Llanura Central"},
    {"key": "camiri", "name": "Camiri", "short": "Camiri", "qc": "111114", "iem": ["SLCA"], "gsod": "85315099999_SLCA", "region": "Chaco / Subandino"},
    {"key": "concepcion", "name": "Concepción", "short": "Concepción", "qc": "111119", "iem": ["SLCP"], "gsod": "85196099999_SLCP", "region": "Chiquitanía"},
    {"key": "puertosuarez", "name": "Puerto Suárez", "short": "Pto. Suárez", "qc": "111133", "iem": ["SLPS"], "gsod": "85289099999_SLPS", "region": "Pantanal"},
    {"key": "robore", "name": "Roboré", "short": "Roboré", "qc": "111137", "iem": ["SLRB"], "gsod": "85268099999_SLRB", "region": "Chiquitanía / Pantanal"},
    {"key": "sanignacio", "name": "San Ignacio de Velasco", "short": "San Ignacio", "qc": "111140", "iem": ["SLSI", "SLSV"], "gsod": "85207099999_SLSI", "region": "Chiquitanía"},
    {"key": "sanjavier", "name": "San Javier", "short": "San Javier", "qc": "111141", "iem": ["SLJV"], "gsod": "85195099999_SLJV", "region": "Chiquitanía"},
    {"key": "sanjose", "name": "San José de Chiquitos", "short": "San José", "qc": "111143", "iem": ["SLJE"], "gsod": "85247099999_SLJE", "region": "Chiquitanía"},
    {"key": "sanmatias", "name": "San Matías", "short": "San Matías", "qc": "111144", "iem": [], "gsod": "85210099999_SLTI", "region": "Pantanal Norte"},
    {"key": "vallegrande", "name": "Vallegrande", "short": "Vallegrande", "qc": None, "iem": ["SLVG"], "gsod": "85264099999_SLVG", "region": "Valles Cruceños"},
    {"key": "guarayos", "name": "Ascensión de Guarayos", "short": "Guarayos", "qc": None, "iem": ["SLAS"], "gsod": "85175099999_SLAS", "region": "Llanura Norte"},
]

MONTH_TO_SEASON = {
    12: "DEF", 1: "DEF", 2: "DEF",
    3: "MAM", 4: "MAM", 5: "MAM",
    6: "JJA", 7: "JJA", 8: "JJA",
    9: "SON", 10: "SON", 11: "SON",
}


def mann_kendall_sen(years: np.ndarray, values: np.ndarray) -> dict:
    """Compute Mann-Kendall tau, two-sided p-value, and Theil-Sen slope (per decade)."""
    mask = np.isfinite(years) & np.isfinite(values)
    x = np.asarray(years[mask], dtype=float)
    y = np.asarray(values[mask], dtype=float)
    n = len(x)
    if n < 10:
        return {"n": int(n), "slope_dec": np.nan, "ci_low_dec": np.nan, "ci_high_dec": np.nan, "tau": np.nan, "p_value": np.nan}
    tau, p = stats.kendalltau(x, y)
    res = stats.theilslopes(y, x, alpha=0.95)
    return {
        "n": int(n),
        "slope_dec": float(res.slope * 10.0),
        "ci_low_dec": float(res.low_slope * 10.0),
        "ci_high_dec": float(res.high_slope * 10.0),
        "tau": float(tau),
        "p_value": float(p),
    }


def max_consecutive_run(bool_arr: np.ndarray) -> int:
    max_r, cur = 0, 0
    for v in bool_arr:
        if v:
            cur += 1
            if cur > max_r:
                max_r = cur
        else:
            cur = 0
    return int(max_r)


def load_station_metadata() -> pd.DataFrame:
    qc_meta = pd.read_csv(DATA / "qcdata_aux" / "stations.txt", sep="\t")
    qc_meta["ID"] = qc_meta["ID"].astype(str)
    srtm = json.loads((EXT / "station_srtm_elevation.json").read_text())

    with open(DATA / "iem_metar" / "BO__ASOS.geojson") as f:
        gj = json.load(f)
    iem_meta = {ft["properties"]["sid"]: ft for ft in gj["features"]}

    rows = []
    for st in STATIONS:
        lat = lon = alt_qc = alt_iem = np.nan
        if st["qc"]:
            r = qc_meta[qc_meta["ID"] == st["qc"]].iloc[0]
            lat, lon, alt_qc = float(r.LATITUDE), float(r.LONGITUDE), float(r.ALTITUDE)
        if st["iem"] and st["iem"][0] in iem_meta:
            ft = iem_meta[st["iem"][0]]
            if np.isnan(lat):
                lon, lat = float(ft["geometry"]["coordinates"][0]), float(ft["geometry"]["coordinates"][1])
            alt_iem = float(ft["properties"].get("elevation", np.nan))
        alt_srtm = float(srtm.get(st["key"], np.nan))
        # Preferred physically verified elevation: SRTM/airport when SENAMHI table has known typo (San Javier 234 vs 535, Pto Suarez 234 vs 135)
        alt_ref = alt_qc if not np.isnan(alt_qc) else alt_iem
        if not np.isnan(alt_srtm) and (np.isnan(alt_ref) or abs(alt_ref - alt_srtm) > 80):
            alt_verified = alt_iem if (not np.isnan(alt_iem) and abs(alt_iem - alt_srtm) <= 50) else alt_srtm
        else:
            alt_verified = alt_ref
        rows.append({
            "key": st["key"],
            "name": st["name"],
            "short": st["short"],
            "region": st["region"],
            "qc_id": st["qc"] or "",
            "iem_id": "/".join(st["iem"]),
            "gsod_id": st["gsod"].split("_")[0],
            "lat": round(lat, 4),
            "lon": round(lon, 4),
            "alt_qc": alt_qc,
            "alt_iem": alt_iem,
            "alt_srtm": round(alt_srtm, 1),
            "alt_m": round(alt_verified, 1),
        })
    df = pd.DataFrame(rows)
    df.to_csv(OUT / "stations_metadata.csv", index=False)
    return df


def process_senamhi_daily() -> tuple[pd.DataFrame, pd.DataFrame]:
    """Load and QC the 9 SENAMHI qcdata_aux stations (1980-2026)."""
    all_dfs = []
    qc_logs = []
    for st in STATIONS:
        if not st["qc"]:
            continue
        p = DATA / "qcdata_aux" / f"{st['qc']}.txt"
        df = pd.read_csv(p, sep="\t", header=None, names=["year", "month", "day", "prcp", "tmax", "tmin"])
        df["date"] = pd.to_datetime(dict(year=df.year, month=df.month, day=df.day))
        df = df[(df["date"] >= "1980-01-01") & (df["date"] <= "2026-07-24")].copy()
        df = df.drop_duplicates(subset=["date"]).sort_values("date").reset_index(drop=True)

        for col in ["prcp", "tmax", "tmin"]:
            df[col] = pd.to_numeric(df[col], errors="coerce")
            df.loc[df[col] <= -99.0, col] = np.nan

        # QC checks
        n_neg_p = int((df["prcp"] < 0).sum())
        n_hi_p = int((df["prcp"] > 400).sum())
        df.loc[(df["prcp"] < 0) | (df["prcp"] > 400), "prcp"] = np.nan

        n_range_tx = int(((df["tmax"] < -5) | (df["tmax"] > 48)).sum())
        n_range_tn = int(((df["tmin"] < -12) | (df["tmin"] > 36)).sum())
        df.loc[(df["tmax"] < -5) | (df["tmax"] > 48), "tmax"] = np.nan
        df.loc[(df["tmin"] < -12) | (df["tmin"] > 36), "tmin"] = np.nan

        n_inv = int((df["tmax"] < df["tmin"]).sum())
        inv_mask = df["tmax"] < df["tmin"]
        df.loc[inv_mask, ["tmax", "tmin"]] = np.nan

        # Warm-season missing-as-zero check (catches San Jose 2012-01-14, 2012-01-18 tn=0.0)
        med_tn = df.groupby("month")["tmin"].transform("median")
        zero_art = (df["month"].isin([11, 12, 1, 2, 3])) & (df["tmin"] <= 2.0) & (med_tn > 15.0)
        n_zero_art = int(zero_art.sum())
        df.loc[zero_art, "tmin"] = np.nan

        df["tmean"] = (df["tmax"] + df["tmin"]) / 2.0
        df["dtr"] = df["tmax"] - df["tmin"]
        df["station"] = st["key"]
        df["season"] = df["month"].map(MONTH_TO_SEASON)

        sub80 = df[(df["year"] >= STUDY_START) & (df["year"] <= STUDY_END)]
        sub91 = df[(df["year"] >= NORMAL_START) & (df["year"] <= NORMAL_END)]
        qc_logs.append({
            "station": st["key"],
            "name": st["name"],
            "n_days_80_25": len(sub80),
            "n_days_2026": int((df["year"] == 2026).sum()),
            "pct_prcp_80_25": round(sub80["prcp"].notna().mean() * 100, 1),
            "pct_tmax_80_25": round(sub80["tmax"].notna().mean() * 100, 1),
            "pct_tmin_80_25": round(sub80["tmin"].notna().mean() * 100, 1),
            "pct_tmean_80_25": round(sub80["tmean"].notna().mean() * 100, 1),
            "pct_prcp_91_20": round(sub91["prcp"].notna().mean() * 100, 1),
            "pct_tmean_91_20": round(sub91["tmean"].notna().mean() * 100, 1),
            "flags_range_inv": n_neg_p + n_hi_p + n_range_tx + n_range_tn + n_inv,
            "flags_zero_artifact": n_zero_art,
        })
        all_dfs.append(df)

    daily = pd.concat(all_dfs, ignore_index=True)
    qc_df = pd.DataFrame(qc_logs)
    daily.to_parquet(OUT / "senamhi_daily_qc.parquet", index=False)
    qc_df.to_csv(OUT / "qc_summary_senamhi.csv", index=False)
    return daily, qc_df


def process_gsod_vallegrande_and_all() -> pd.DataFrame:
    """Load GSOD daily data (1980-2025) converted to SI units (°C, mm, m/s)."""
    dfs = []
    for st in STATIONS:
        p = DATA / "noaa_gsod" / f"{st['gsod']}.csv"
        df = pd.read_csv(p, low_memory=False)
        df["date"] = pd.to_datetime(df["DATE"], errors="coerce")
        df = df[(df["date"] >= "1980-01-01") & (df["date"] <= "2025-12-31")].copy()
        for col, sent in [("TEMP", 9999.9), ("MAX", 9999.9), ("MIN", 9999.9), ("WDSP", 999.9), ("MXSPD", 999.9), ("PRCP", 99.99), ("DEWP", 9999.9)]:
            s = df[col].astype(str).str.replace("*", "", regex=False).str.strip()
            v = pd.to_numeric(s, errors="coerce")
            v[v >= sent - 0.05] = np.nan
            df[col] = v
        out = pd.DataFrame({
            "station": st["key"],
            "date": df["date"],
            "year": df["date"].dt.year,
            "month": df["date"].dt.month,
            "tmean_gsod": (df["TEMP"] - 32.0) * 5.0 / 9.0,
            "tmax": (df["MAX"] - 32.0) * 5.0 / 9.0,
            "tmin": (df["MIN"] - 32.0) * 5.0 / 9.0,
            "dewp": (df["DEWP"] - 32.0) * 5.0 / 9.0,
            "wspd_ms": df["WDSP"] * KT_TO_MS,
            "mxspd_ms": df["MXSPD"] * KT_TO_MS,
            "prcp": df["PRCP"] * 25.4,
        })
        out.loc[out["tmax"] < out["tmin"], ["tmax", "tmin"]] = np.nan
        out.loc[(out["wspd_ms"] < 0) | (out["wspd_ms"] > 28), "wspd_ms"] = np.nan
        out["tmean"] = (out["tmax"] + out["tmin"]) / 2.0
        dfs.append(out)
    gsod = pd.concat(dfs, ignore_index=True)
    gsod.to_parquet(OUT / "gsod_daily_qc.parquet", index=False)
    return gsod


def process_iem_metar() -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Load, convert UTC -> America/La_Paz (UTC-4), QC, and aggregate IEM METAR data."""
    qc_rows = []
    wind_rose_rows = []
    diurnal_rows = []

    target_stations = [s for s in STATIONS if s["iem"]]
    for st in target_stations:
        dfs = []
        for code in st["iem"]:
            d = pd.read_csv(DATA / "iem_metar" / f"{code}.csv", na_values=["M", "T", ""], low_memory=False)
            dfs.append(d)
        df = pd.concat(dfs, ignore_index=True)
        df["valid_utc"] = pd.to_datetime(df["valid"], utc=True, errors="coerce")
        df = df.dropna(subset=["valid_utc"]).drop_duplicates(subset=["valid_utc"]).sort_values("valid_utc")
        df["valid_bot"] = df["valid_utc"].dt.tz_convert("America/La_Paz")
        df = df[(df["valid_bot"] >= "1980-01-01") & (df["valid_bot"] <= "2026-12-15")].copy()

        for col in ["tmpc", "dwpc", "relh", "drct", "sknt", "gust"]:
            df[col] = pd.to_numeric(df[col], errors="coerce")

        df["wspd_ms"] = df["sknt"] * KT_TO_MS
        df["gust_ms"] = df["gust"] * KT_TO_MS
        n_raw = len(df)

        # Gross physical range checks
        tmin_lim = -10.0 if st["key"] == "vallegrande" else -6.0
        tmax_lim = 38.0 if st["key"] == "vallegrande" else 46.0
        bad_tmp = (df["tmpc"] < tmin_lim) | (df["tmpc"] > tmax_lim)
        n_bad_tmp = int(bad_tmp.sum())
        df.loc[bad_tmp, "tmpc"] = np.nan

        # Temporal spike check on temperature (>12 C jump from both neighbors within 3h)
        dt_prev = (df["valid_utc"] - df["valid_utc"].shift(1)).dt.total_seconds() / 3600.0
        dt_next = (df["valid_utc"].shift(-1) - df["valid_utc"]).dt.total_seconds() / 3600.0
        diff_prev = (df["tmpc"] - df["tmpc"].shift(1)).abs()
        diff_next = (df["tmpc"] - df["tmpc"].shift(-1)).abs()
        tmp_spike = (dt_prev <= 3.5) & (dt_next <= 3.5) & (diff_prev > 12.0) & (diff_next > 12.0)
        n_tmp_spike = int(tmp_spike.sum())
        df.loc[tmp_spike, "tmpc"] = np.nan

        # Relative humidity bounds
        bad_rh = (df["relh"] < 1.0) | (df["relh"] > 100.0)
        df.loc[bad_rh, "relh"] = np.nan

        # Wind speed gross bounds (0 to 28 m/s ~ 54 kt sustained)
        bad_ws = (df["wspd_ms"] < 0) | (df["wspd_ms"] > 28.0)
        n_bad_ws = int(bad_ws.sum())
        df.loc[bad_ws, "wspd_ms"] = np.nan

        # Wind speed isolated spike (>18 m/s jump vs both neighbors within 3h)
        wdiff_p = (df["wspd_ms"] - df["wspd_ms"].shift(1)).abs()
        wdiff_n = (df["wspd_ms"] - df["wspd_ms"].shift(-1)).abs()
        ws_spike = (dt_prev <= 3.5) & (dt_next <= 3.5) & (wdiff_p > 18.0) & (wdiff_n > 18.0)
        n_ws_spike = int(ws_spike.sum())
        df.loc[ws_spike, "wspd_ms"] = np.nan

        # Wind direction QC
        bad_dir = (df["drct"] < 0) | (df["drct"] > 360)
        zero_dir_pos_ws = (df["drct"] == 0) & (df["wspd_ms"] > 0.5)
        n_bad_dir = int((bad_dir | zero_dir_pos_ws).sum())
        df.loc[bad_dir | zero_dir_pos_ws, "drct"] = np.nan
        df.loc[df["drct"] == 0, "drct"] = 360.0  # calm handled separately via wspd_ms < 0.5

        df["year"] = df["valid_bot"].dt.year
        df["month"] = df["valid_bot"].dt.month
        df["hour"] = df["valid_bot"].dt.hour
        df["season"] = df["month"].map(MONTH_TO_SEASON)

        # Include full available METAR record (1980-2026 through Dec 15, 2026)
        sub = df[(df["year"] >= STUDY_START) & (df["year"] <= MAX_YEAR)].copy()
        night_pct = sub["hour"].isin([0, 1, 2, 3, 4, 5, 22, 23]).mean() * 100.0 if len(sub) else 0.0
        calm_pct = (sub["wspd_ms"] < 0.5).mean() * 100.0 if sub["wspd_ms"].notna().any() else np.nan
        # Vector mean wind
        valid_w = sub.dropna(subset=["wspd_ms"]).copy()
        # For calms, u=v=0; for non-calms require valid drct
        rad = np.deg2rad(valid_w["drct"])
        u = np.where(valid_w["wspd_ms"] < 0.5, 0.0, -valid_w["wspd_ms"] * np.sin(rad))
        v = np.where(valid_w["wspd_ms"] < 0.5, 0.0, -valid_w["wspd_ms"] * np.cos(rad))
        valid_vec = np.isfinite(u) & np.isfinite(v)
        u_m, v_m = np.mean(u[valid_vec]), np.mean(v[valid_vec])
        vec_dir = (np.rad2deg(np.arctan2(-u_m, -v_m)) + 360.0) % 360.0 if valid_vec.any() else np.nan
        vec_spd = float(np.hypot(u_m, v_m)) if valid_vec.any() else np.nan

        qc_rows.append({
            "station": st["key"],
            "name": st["name"],
            "icao": "/".join(st["iem"]),
            "n_obs_raw": n_raw,
            "n_obs_80_25": len(sub),
            "start_year": int(sub["year"].min()) if len(sub) else None,
            "end_year": int(sub["year"].max()) if len(sub) else None,
            "night_pct": round(night_pct, 1),
            "flags_tmp": n_bad_tmp + n_tmp_spike,
            "flags_wspd": n_bad_ws + n_ws_spike,
            "flags_drct": n_bad_dir,
            "wspd_mean_ms": round(float(sub["wspd_ms"].mean()), 2) if sub["wspd_ms"].notna().any() else np.nan,
            "wspd_p95_ms": round(float(sub["wspd_ms"].quantile(0.95)), 2) if sub["wspd_ms"].notna().any() else np.nan,
            "calm_pct": round(float(calm_pct), 1),
            "vec_spd_ms": round(vec_spd, 2),
            "vec_dir_deg": round(float(vec_dir), 1),
        })

        # Save hourly clean SLVR & regional wind rose records for key wind stations
        if st["key"] in {"viruviru", "trompillo", "camiri", "concepcion", "puertosuarez", "robore", "sanignacio", "sanjose"}:
            # Wind rose summary (16 sectors x speed bins, Annual & 4 Seasons)
            bins = [0.5, 2.0, 4.0, 6.0, 9.0, 30.0]
            bin_labels = ["0.5-2", "2-4", "4-6", "6-9", ">9"]
            for grp_name, gdf in [("Anual", sub)] + [(s, sub[sub["season"] == s]) for s in ["DEF", "MAM", "JJA", "SON"]]:
                w = gdf.dropna(subset=["wspd_ms"])
                n_w = len(w)
                if n_w < 500:
                    continue
                calms = int((w["wspd_ms"] < 0.5).sum())
                non_calm = w[(w["wspd_ms"] >= 0.5) & w["drct"].notna()].copy()
                # Effective total = calms + non_calm with valid direction
                n_eff = calms + len(non_calm)
                sec_idx = (((non_calm["drct"] + 11.25) % 360.0) // 22.5).astype(int)
                spd_bin = pd.cut(non_calm["wspd_ms"], bins=bins, labels=bin_labels, right=False)
                ct = pd.crosstab(sec_idx, spd_bin).reindex(index=range(16), columns=bin_labels, fill_value=0)
                for s_i in range(16):
                    row = {
                        "station": st["key"],
                        "period": grp_name,
                        "sector_idx": s_i,
                        "sector_deg": s_i * 22.5,
                        "calm_pct": round(calms / n_eff * 100.0, 3),
                        "n_eff": int(n_eff),
                    }
                    for bl in bin_labels:
                        row[bl] = round(float(ct.loc[s_i, bl]) / n_eff * 100.0, 4)
                    wind_rose_rows.append(row)

            # Monthly & Annual wind speed time series for Viru Viru (true 24h) and others
            if st["key"] == "viruviru":
                # Resample to hourly exact slots (avoid sub-hourly SPECI bias!)
                slvr_h = sub.set_index("valid_bot")[["tmpc", "relh", "wspd_ms", "drct"]].resample("1h").first().dropna(how="all")
                slvr_h["year"] = slvr_h.index.year
                slvr_h["month"] = slvr_h.index.month
                slvr_h["hour"] = slvr_h.index.hour
                slvr_h["season"] = slvr_h["month"].map(MONTH_TO_SEASON)
                slvr_h.to_parquet(OUT / "slvr_hourly_qc.parquet")

                # Diurnal cycle by season & annual (1985-2026)
                s85 = slvr_h[(slvr_h["year"] >= 1985) & (slvr_h["year"] <= MAX_YEAR)]
                for grp_name, gdf in [("Anual", s85)] + [(s, s85[s85["season"] == s]) for s in ["DEF", "MAM", "JJA", "SON"]]:
                    for hr, hgrp in gdf.groupby("hour"):
                        # Vector wind components
                        ok = hgrp["wspd_ms"].notna()
                        w_sub = hgrp[ok]
                        rad = np.deg2rad(w_sub["drct"])
                        u = np.where(w_sub["wspd_ms"] < 0.5, 0.0, -w_sub["wspd_ms"] * np.sin(rad))
                        v = np.where(w_sub["wspd_ms"] < 0.5, 0.0, -w_sub["wspd_ms"] * np.cos(rad))
                        vm = np.isfinite(u) & np.isfinite(v)
                        diurnal_rows.append({
                            "source": "SLVR_METAR",
                            "station": "viruviru",
                            "period": grp_name,
                            "hour_bot": int(hr),
                            "temp_c": round(float(hgrp["tmpc"].mean()), 3),
                            "relh_pct": round(float(hgrp["relh"].mean()), 2),
                            "wspd_ms": round(float(hgrp["wspd_ms"].mean()), 3),
                            "u_ms": round(float(np.mean(u[vm])), 3),
                            "v_ms": round(float(np.mean(v[vm])), 3),
                            "n": int(len(hgrp)),
                        })

    qc_df = pd.DataFrame(qc_rows)
    wr_df = pd.DataFrame(wind_rose_rows)
    diu_df = pd.DataFrame(diurnal_rows)
    qc_df.to_csv(OUT / "qc_summary_metar.csv", index=False)
    wr_df.to_csv(OUT / "wind_roses_metar.csv", index=False)
    diu_df.to_csv(OUT / "diurnal_slvr_metar.csv", index=False)
    return qc_df, wr_df, diu_df


def aggregate_senamhi_monthly_annual(daily: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Compute WMO-compliant monthly and annual series, climatologies, anomalies, and trends."""
    # Exact days per month
    daily["days_in_month"] = daily.apply(lambda r: calendar.monthrange(int(r.year), int(r.month))[1], axis=1)

    m_rows = []
    for (st, yr, mo), g in daily.groupby(["station", "year", "month"]):
        dim = calendar.monthrange(int(yr), int(mo))[1]
        n_tx = g["tmax"].notna().sum()
        n_tn = g["tmin"].notna().sum()
        n_tm = g["tmean"].notna().sum()
        n_p = g["prcp"].notna().sum()

        tx = g["tmax"].mean() if n_tx >= 0.80 * dim else np.nan
        tn = g["tmin"].mean() if n_tn >= 0.80 * dim else np.nan
        tm = g["tmean"].mean() if n_tm >= 0.80 * dim else np.nan
        dtr = g["dtr"].mean() if n_tm >= 0.80 * dim else np.nan
        # Precipitation: WMO strict >= 90% valid days (<=3 missing days)
        prcp = g["prcp"].sum() if n_p >= 0.90 * dim else np.nan
        wet_days = int((g["prcp"] >= 1.0).sum()) if n_p >= 0.90 * dim else np.nan
        m_rows.append({
            "station": st, "year": int(yr), "month": int(mo),
            "season": MONTH_TO_SEASON[int(mo)],
            "tmax": tx, "tmin": tn, "tmean": tm, "dtr": dtr,
            "prcp": prcp, "wet_days": wet_days,
        })
    monthly = pd.DataFrame(m_rows)
    monthly.to_csv(OUT / "senamhi_monthly.csv", index=False)

    # 1991-2020 WMO monthly normals per station
    m91 = monthly[(monthly["year"] >= NORMAL_START) & (monthly["year"] <= NORMAL_END)]
    normals_m = m91.groupby(["station", "month"])[["tmax", "tmin", "tmean", "dtr", "prcp", "wet_days"]].mean().reset_index()
    normals_m.to_csv(OUT / "senamhi_monthly_normals_1991_2020.csv", index=False)

    # Compute monthly anomalies wrt 1991-2020
    monthly = monthly.merge(
        normals_m.rename(columns={c: f"{c}_norm" for c in ["tmax", "tmin", "tmean", "dtr", "prcp", "wet_days"]}),
        on=["station", "month"], how="left",
    )
    monthly["tmean_anom"] = monthly["tmean"] - monthly["tmean_norm"]
    monthly["tmax_anom"] = monthly["tmax"] - monthly["tmax_norm"]
    monthly["tmin_anom"] = monthly["tmin"] - monthly["tmin_norm"]
    monthly["prcp_anom"] = monthly["prcp"] - monthly["prcp_norm"]
    monthly.to_csv(OUT / "senamhi_monthly_anomalies.csv", index=False)

    # Annual aggregation (complete years 1980-2025; require >= 10 valid months for temp; 12/12 for precip sum!)
    a_rows = []
    for (st, yr), g in monthly[monthly["year"] <= STUDY_END].groupby(["station", "year"]):
        tx = g["tmax"].mean() if g["tmax"].notna().sum() >= 10 else np.nan
        tn = g["tmin"].mean() if g["tmin"].notna().sum() >= 10 else np.nan
        tm = g["tmean"].mean() if g["tmean"].notna().sum() >= 10 else np.nan
        dtr = g["dtr"].mean() if g["dtr"].notna().sum() >= 10 else np.nan
        tm_anom = g["tmean_anom"].mean() if g["tmean_anom"].notna().sum() >= 10 else np.nan
        tx_anom = g["tmax_anom"].mean() if g["tmax_anom"].notna().sum() >= 10 else np.nan
        tn_anom = g["tmin_anom"].mean() if g["tmin_anom"].notna().sum() >= 10 else np.nan
        prcp = g["prcp"].sum() if g["prcp"].notna().sum() == 12 else np.nan
        wet = g["wet_days"].sum() if g["wet_days"].notna().sum() == 12 else np.nan
        # PCI (Oliver 1980) for valid 12-month year
        pci = 100.0 * (g["prcp"] ** 2).sum() / (prcp ** 2) if (np.isfinite(prcp) and prcp > 0) else np.nan
        a_rows.append({
            "station": st, "year": int(yr),
            "tmax": tx, "tmin": tn, "tmean": tm, "dtr": dtr,
            "tmean_anom": tm_anom, "tmax_anom": tx_anom, "tmin_anom": tn_anom,
            "prcp": prcp, "wet_days": wet, "pci": pci,
        })
    annual = pd.DataFrame(a_rows)

    # Add annual precip normal (sum of 1991-2020 monthly normals) & precip anomalies
    ann_p_norm = normals_m.groupby("station")["prcp"].sum().rename("prcp_norm")
    annual = annual.merge(ann_p_norm, on="station", how="left")
    annual["prcp_anom_mm"] = annual["prcp"] - annual["prcp_norm"]
    annual["prcp_anom_pct"] = (annual["prcp"] - annual["prcp_norm"]) / annual["prcp_norm"] * 100.0
    annual.to_csv(OUT / "senamhi_annual.csv", index=False)

    # Station-level climatology summary table (1991-2020 normal + 1980-2025 trends & extremes)
    sum_rows = []
    for st in [s for s in STATIONS if s["qc"]]:
        k = st["key"]
        nm = normals_m[normals_m["station"] == k].sort_values("month")
        an = annual[annual["station"] == k].sort_values("year")
        t_warm_idx = nm["tmean"].idxmax()
        t_cold_idx = nm["tmean"].idxmin()
        p_wet_idx = nm["prcp"].idxmax()
        p_dry_idx = nm["prcp"].idxmin()

        p_ann = nm["prcp"].sum()
        p_wet5 = nm[nm["month"].isin([11, 12, 1, 2, 3])]["prcp"].sum()
        p_djf = nm[nm["month"].isin([12, 1, 2])]["prcp"].sum()
        p_dry5 = nm[nm["month"].isin([5, 6, 7, 8, 9])]["prcp"].sum()
        pci_clim = 100.0 * (nm["prcp"] ** 2).sum() / (p_ann ** 2)

        tr_tm = mann_kendall_sen(an["year"].values, an["tmean_anom"].values)
        tr_tx = mann_kendall_sen(an["year"].values, an["tmax_anom"].values)
        tr_tn = mann_kendall_sen(an["year"].values, an["tmin_anom"].values)
        tr_p = mann_kendall_sen(an["year"].values, an["prcp"].values)

        # Warmest/coldest and wettest/driest years
        an_t = an.dropna(subset=["tmean"])
        an_p = an.dropna(subset=["prcp"])
        warm_yr = an_t.loc[an_t["tmean"].idxmax()]
        cold_yr = an_t.loc[an_t["tmean"].idxmin()]
        wet_yr = an_p.loc[an_p["prcp"].idxmax()]
        dry_yr = an_p.loc[an_p["prcp"].idxmin()]

        sum_rows.append({
            "station": k,
            "name": st["name"],
            "region": st["region"],
            "tmax_91_20": round(float(nm["tmax"].mean()), 2),
            "tmin_91_20": round(float(nm["tmin"].mean()), 2),
            "tmean_91_20": round(float(nm["tmean"].mean()), 2),
            "dtr_91_20": round(float(nm["dtr"].mean()), 2),
            "warmest_month": int(nm.loc[t_warm_idx, "month"]),
            "warmest_tmean": round(float(nm.loc[t_warm_idx, "tmean"]), 2),
            "coldest_month": int(nm.loc[t_cold_idx, "month"]),
            "coldest_tmean": round(float(nm.loc[t_cold_idx, "tmean"]), 2),
            "thermal_amp": round(float(nm.loc[t_warm_idx, "tmean"] - nm.loc[t_cold_idx, "tmean"]), 2),
            "prcp_91_20": round(float(p_ann), 1),
            "wet_days_91_20": round(float(nm["wet_days"].sum()), 1),
            "wettest_month": int(nm.loc[p_wet_idx, "month"]),
            "wettest_mm": round(float(nm.loc[p_wet_idx, "prcp"]), 1),
            "driest_month": int(nm.loc[p_dry_idx, "month"]),
            "driest_mm": round(float(nm.loc[p_dry_idx, "prcp"]), 1),
            "pct_wet_nov_mar": round(float(p_wet5 / p_ann * 100.0), 1),
            "pct_wet_djf": round(float(p_djf / p_ann * 100.0), 1),
            "pct_dry_may_sep": round(float(p_dry5 / p_ann * 100.0), 1),
            "pci_clim": round(float(pci_clim), 1),
            "trend_tmean_dec": round(tr_tm["slope_dec"], 3),
            "trend_tmean_p": round(tr_tm["p_value"], 4),
            "trend_tmax_dec": round(tr_tx["slope_dec"], 3),
            "trend_tmax_p": round(tr_tx["p_value"], 4),
            "trend_tmin_dec": round(tr_tn["slope_dec"], 3),
            "trend_tmin_p": round(tr_tn["p_value"], 4),
            "trend_prcp_dec": round(tr_p["slope_dec"], 1),
            "trend_prcp_p": round(tr_p["p_value"], 4),
            "warmest_yr": int(warm_yr["year"]),
            "warmest_yr_val": round(float(warm_yr["tmean"]), 2),
            "coldest_yr": int(cold_yr["year"]),
            "coldest_yr_val": round(float(cold_yr["tmean"]), 2),
            "wettest_yr": int(wet_yr["year"]),
            "wettest_yr_val": round(float(wet_yr["prcp"]), 1),
            "driest_yr": int(dry_yr["year"]),
            "driest_yr_val": round(float(dry_yr["prcp"]), 1),
        })
    summary = pd.DataFrame(sum_rows)
    summary.to_csv(OUT / "station_climatology_summary.csv", index=False)
    return monthly, annual, summary


def compute_etccdi_indices(daily: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Compute annual ETCCDI climate extreme indices (1980-2025 complete years) for the 9 SENAMHI stations."""
    daily = daily[daily["year"] <= STUDY_END].copy()
    # Base-period 1991-2020 calendar-month 90th percentile of Tmax and 10th percentile of Tmin
    base = daily[(daily["year"] >= NORMAL_START) & (daily["year"] <= NORMAL_END)]
    tx90_thr = base.groupby(["station", "month"])["tmax"].quantile(0.90).rename("tx90_thr")
    tn10_thr = base.groupby(["station", "month"])["tmin"].quantile(0.10).rename("tn10_thr")
    d = daily.merge(tx90_thr, on=["station", "month"], how="left").merge(tn10_thr, on=["station", "month"], how="left")

    rows = []
    for (st, yr), g in d.groupby(["station", "year"]):
        g = g.sort_values("date")
        n_tx = g["tmax"].notna().sum()
        n_tn = g["tmin"].notna().sum()
        n_p = g["prcp"].notna().sum()
        tx_ok = n_tx >= 300
        tn_ok = n_tn >= 300
        p_ok = n_p >= 330

        rows.append({
            "station": st, "year": int(yr),
            "TXx": float(g["tmax"].max()) if tx_ok else np.nan,
            "TNn": float(g["tmin"].min()) if tn_ok else np.nan,
            "TX90p": float((g["tmax"] > g["tx90_thr"]).sum() / n_tx * 100.0) if tx_ok else np.nan,
            "TN10p": float((g["tmin"] < g["tn10_thr"]).sum() / n_tn * 100.0) if tn_ok else np.nan,
            "SU35": int((g["tmax"] >= 35.0).sum()) if tx_ok else np.nan,
            "CS10": int((g["tmin"] <= 10.0).sum()) if tn_ok else np.nan,
            "RX1day": float(g["prcp"].max()) if p_ok else np.nan,
            "R20mm": int((g["prcp"] >= 20.0).sum()) if p_ok else np.nan,
            "CDD": max_consecutive_run((g["prcp"].fillna(1.0) < 1.0).values) if p_ok else np.nan,
            "CWD": max_consecutive_run((g["prcp"].fillna(0.0) >= 1.0).values) if p_ok else np.nan,
        })
    etccdi = pd.DataFrame(rows)
    etccdi.to_csv(OUT / "etccdi_annual.csv", index=False)

    # Regional mean ETCCDI and trends
    reg = etccdi.groupby("year")[["TXx", "TNn", "TX90p", "TN10p", "SU35", "CS10", "RX1day", "R20mm", "CDD", "CWD"]].mean().reset_index()
    reg.to_csv(OUT / "etccdi_regional_annual.csv", index=False)

    tr_rows = []
    for idx in ["TXx", "TNn", "TX90p", "TN10p", "SU35", "CS10", "RX1day", "R20mm", "CDD", "CWD"]:
        t = mann_kendall_sen(reg["year"].values, reg[idx].values)
        mean91 = reg[(reg["year"] >= NORMAL_START) & (reg["year"] <= NORMAL_END)][idx].mean()
        tr_rows.append({"index": idx, "mean_91_20": round(float(mean91), 2), **{k: round(v, 4) if isinstance(v, float) else v for k, v in t.items()}})
    tr_df = pd.DataFrame(tr_rows)
    tr_df.to_csv(OUT / "etccdi_regional_trends.csv", index=False)
    return etccdi, tr_df


def process_merra2_regional_and_points(senamhi_m: pd.DataFrame, senamhi_d: pd.DataFrame, gsod: pd.DataFrame, meta: pd.DataFrame) -> dict:
    """Process NASA POWER MERRA-2 regional grids & station daily/hourly series,
    clip to Santa Cruz polygon, compute spatial climatologies & validation stats."""
    gj = json.loads((EXT / "bolivia_adm1.geojson").read_text())
    scz_geoms = [shape(ft["geometry"]) for ft in gj["features"] if "santa cruz" in ft["properties"].get("shapeName", "").lower()]
    scz_poly = unary_union(scz_geoms)

    # 1. Regional monthly grid (1981-2025 + provisional Jan-Nov 2026)
    params = ["T2M", "T2M_MAX", "T2M_MIN", "PRECTOTCORR", "WS10M", "WD10M", "RH2M"]
    grid_records = {}
    for p in params:
        raw = json.loads((EXT / "merra2_regional" / f"scz_{p}_1981_2025.json").read_text())
        raw26_p = EXT / "merra2_regional" / f"scz_{p}_2026.json"
        raw26 = json.loads(raw26_p.read_text()) if raw26_p.exists() else {"features": []}
        map26 = {
            (round(ft["geometry"]["coordinates"][1], 4), round(ft["geometry"]["coordinates"][0], 4)): ft["properties"]["parameter"][p]
            for ft in raw26.get("features", [])
        }
        for ft in raw["features"]:
            lon, lat, elev = ft["geometry"]["coordinates"]
            key = (round(lat, 4), round(lon, 4))
            if key not in grid_records:
                inside = scz_poly.contains(Point(lon, lat))
                grid_records[key] = {"lat": lat, "lon": lon, "elev": elev, "in_scz": inside}
            merged_p = dict(ft["properties"]["parameter"][p])
            if key in map26:
                merged_p.update(map26[key])
            grid_records[key][p] = merged_p

    # Build monthly panel for all grid cells (1981-01 to 2026-11)
    ym_keys = [f"{y}{m:02d}" for y in range(1981, 2026) for m in range(1, 13)] + [f"2026{m:02d}" for m in range(1, 12)]
    days_map = {k: calendar.monthrange(int(k[:4]), int(k[4:]))[1] for k in ym_keys}

    cell_clim_rows = []
    scz_monthly_accum = []
    for (lat, lon), rec in grid_records.items():
        # Build arrays
        def get_arr(pname: str) -> np.ndarray:
            d = rec[pname]
            arr = np.array([d.get(k, np.nan) for k in ym_keys], dtype=float)
            arr[arr <= -900] = np.nan
            return arr

        t2m = get_arr("T2M")
        tx_abs = get_arr("T2M_MAX")  # Monthly absolute max in NASA POWER monthly API
        tn_abs = get_arr("T2M_MIN")  # Monthly absolute min in NASA POWER monthly API
        prcp_rate = get_arr("PRECTOTCORR")
        days_arr = np.array([days_map[k] for k in ym_keys], dtype=float)
        prcp_mm = prcp_rate * days_arr
        ws = get_arr("WS10M")
        wd = get_arr("WD10M")
        rh = get_arr("RH2M")

        yrs = np.array([int(k[:4]) for k in ym_keys])
        mos = np.array([int(k[4:]) for k in ym_keys])

        # 1991-2020 normal
        m91 = (yrs >= 1991) & (yrs <= 2020)
        # Early (1981-2000) vs Late (2006-2025) period shift
        m_early = (yrs >= 1981) & (yrs <= 2000)
        m_late = (yrs >= 2006) & (yrs <= 2025)

        rad = np.deg2rad(wd)
        u = -ws * np.sin(rad)
        v = -ws * np.cos(rad)

        row = {
            "lat": lat, "lon": lon, "elev": rec["elev"], "in_scz": rec["in_scz"],
            "t2m_91_20": float(np.nanmean(t2m[m91])),
            "tx_abs_91_20": float(np.nanmean(tx_abs[m91])),
            "tn_abs_91_20": float(np.nanmean(tn_abs[m91])),
            "prcp_ann_91_20": float(np.nanmean(prcp_mm[m91]) * 12.0),
            "ws_91_20": float(np.nanmean(ws[m91])),
            "u_91_20": float(np.nanmean(u[m91])),
            "v_91_20": float(np.nanmean(v[m91])),
            "rh_91_20": float(np.nanmean(rh[m91])),
            "dt2m_shift": float(np.nanmean(t2m[m_late]) - np.nanmean(t2m[m_early])),
            "dprcp_pct_shift": float((np.nanmean(prcp_mm[m_late]) - np.nanmean(prcp_mm[m_early])) / np.nanmean(prcp_mm[m_early]) * 100.0),
        }
        # Seasonal 1991-2020 values
        for s_name, s_mos in [("DEF", [12, 1, 2]), ("MAM", [3, 4, 5]), ("JJA", [6, 7, 8]), ("SON", [9, 10, 11])]:
            sm = m91 & np.isin(mos, s_mos)
            row[f"t2m_{s_name}"] = float(np.nanmean(t2m[sm]))
            row[f"prcp_{s_name}"] = float(np.nanmean(prcp_mm[sm]) * 3.0)
            row[f"ws_{s_name}"] = float(np.nanmean(ws[sm]))
            row[f"u_{s_name}"] = float(np.nanmean(u[sm]))
            row[f"v_{s_name}"] = float(np.nanmean(v[sm]))
        cell_clim_rows.append(row)

        if rec["in_scz"]:
            w_lat = np.cos(np.deg2rad(lat))
            scz_monthly_accum.append((w_lat, t2m, tx_abs, tn_abs, prcp_mm, ws, rh))

    grid_df = pd.DataFrame(cell_clim_rows)
    grid_df.to_csv(OUT / "merra2_grid_climatology.csv", index=False)

    # Area-weighted (cos lat) Santa Cruz departmental monthly & annual MERRA-2 series (1981-2025)
    weights = np.array([x[0] for x in scz_monthly_accum])
    weights = weights / weights.sum()
    def wavg(idx: int) -> np.ndarray:
        mat = np.vstack([x[idx] for x in scz_monthly_accum])
        return np.average(mat, axis=0, weights=weights)

    scz_m = pd.DataFrame({
        "year": [int(k[:4]) for k in ym_keys],
        "month": [int(k[4:]) for k in ym_keys],
        "t2m": wavg(1), "tx_abs": wavg(2), "tn_abs": wavg(3),
        "prcp": wavg(4), "wspd": wavg(5), "rh": wavg(6),
    })
    scz_m["season"] = scz_m["month"].map(MONTH_TO_SEASON)
    scz_m.to_csv(OUT / "merra2_scz_monthly.csv", index=False)

    # Annual Santa Cruz MERRA-2 series (complete years 1981-2025) & anomalies wrt 1991-2020
    scz_m_full = scz_m[scz_m["year"] <= 2025]
    scz_a = scz_m_full.groupby("year").agg(
        t2m=("t2m", "mean"), prcp=("prcp", "sum"), wspd=("wspd", "mean"), rh=("rh", "mean"),
    ).reset_index()
    n91 = scz_a[(scz_a["year"] >= 1991) & (scz_a["year"] <= 2020)]
    scz_a["t2m_anom"] = scz_a["t2m"] - n91["t2m"].mean()
    scz_a["prcp_anom_mm"] = scz_a["prcp"] - n91["prcp"].mean()
    scz_a["prcp_anom_pct"] = scz_a["prcp_anom_mm"] / n91["prcp"].mean() * 100.0
    scz_a.to_csv(OUT / "merra2_scz_annual.csv", index=False)

    # Also compute monthly MERRA-2 anomalies wrt 1991-2020 (including Jan-Nov 2026!)
    scz_m91 = scz_m[(scz_m["year"] >= 1991) & (scz_m["year"] <= 2020)].groupby("month")[["t2m", "prcp", "wspd", "rh"]].mean().reset_index()
    scz_m_an = scz_m.merge(scz_m91, on="month", suffixes=("", "_norm"))
    scz_m_an["t2m_anom"] = scz_m_an["t2m"] - scz_m_an["t2m_norm"]
    scz_m_an["prcp_anom_pct"] = (scz_m_an["prcp"] - scz_m_an["prcp_norm"]) / scz_m_an["prcp_norm"] * 100.0
    scz_m_an.to_csv(OUT / "merra2_scz_monthly.csv", index=False)

    # 2. Point-to-station daily & monthly validation (1981-2025)
    val_rows = []
    merra_pts_monthly = []
    for st in STATIONS:
        raw = json.loads((EXT / "merra2_daily" / f"{st['key']}_1981_2025.json").read_text())
        m_elev = float(raw["geometry"]["coordinates"][2])
        pdict = raw["properties"]["parameter"]
        dates = sorted(pdict["T2M"].keys())
        mdf = pd.DataFrame({
            "date": pd.to_datetime(dates, format="%Y%m%d"),
            "m_t2m": [pdict["T2M"][d] for d in dates],
            "m_tmax": [pdict["T2M_MAX"][d] for d in dates],
            "m_tmin": [pdict["T2M_MIN"][d] for d in dates],
            "m_prcp": [pdict["PRECTOTCORR"][d] for d in dates],
            "m_wspd": [pdict["WS10M"][d] for d in dates],
            "m_wdir": [pdict["WD10M"][d] for d in dates],
            "m_rh": [pdict["RH2M"][d] for d in dates],
        })
        for c in ["m_t2m", "m_tmax", "m_tmin", "m_prcp", "m_wspd", "m_wdir", "m_rh"]:
            mdf.loc[mdf[c] <= -900, c] = np.nan
        mdf["m_tmean"] = (mdf["m_tmax"] + mdf["m_tmin"]) / 2.0
        mdf["year"] = mdf["date"].dt.year
        mdf["month"] = mdf["date"].dt.month

        # Monthly MERRA-2 point
        mm = mdf.groupby(["year", "month"]).agg(
            m_tmean=("m_tmean", "mean"), m_tmax=("m_tmax", "mean"), m_tmin=("m_tmin", "mean"),
            m_prcp=("m_prcp", "sum"), m_wspd=("m_wspd", "mean"), m_rh=("m_rh", "mean"),
        ).reset_index()
        mm["station"] = st["key"]
        merra_pts_monthly.append(mm)

        st_alt = float(meta[meta["key"] == st["key"]]["alt_m"].iloc[0])

        # Validate against SENAMHI (9 stations) or GSOD (Vallegrande, Viru Viru, Guarayos)
        if st["qc"]:
            obs_m = senamhi_m[senamhi_m["station"] == st["key"]]
            mg = obs_m.merge(mm, on=["year", "month"], how="inner")
            src_label = "SENAMHI"
        else:
            g_sub = gsod[gsod["station"] == st["key"]]
            obs_m = g_sub.groupby(["year", "month"]).agg(
                tmean=("tmean", lambda s: s.mean() if s.notna().sum() >= 18 else np.nan),
                tmax=("tmax", lambda s: s.mean() if s.notna().sum() >= 18 else np.nan),
                tmin=("tmin", lambda s: s.mean() if s.notna().sum() >= 18 else np.nan),
                prcp=("prcp", lambda s: np.nan),  # Do not validate GSOD UTC rain
            ).reset_index()
            mg = obs_m.merge(mm, on=["year", "month"], how="inner")
            src_label = "GSOD"

        def metrics(o: pd.Series, m: pd.Series) -> tuple[float, float, float]:
            ok = o.notna() & m.notna()
            if ok.sum() < 24:
                return np.nan, np.nan, np.nan
            r = float(np.corrcoef(o[ok], m[ok])[0, 1])
            bias = float((m[ok] - o[ok]).mean())
            rmse = float(np.sqrt(((m[ok] - o[ok]) ** 2).mean()))
            return r, bias, rmse

        r_tm, b_tm, rmse_tm = metrics(mg["tmean"], mg["m_tmean"])
        r_tx, b_tx, rmse_tx = metrics(mg["tmax"], mg["m_tmax"])
        r_tn, b_tn, rmse_tn = metrics(mg["tmin"], mg["m_tmin"])
        r_p, b_p, rmse_p = metrics(mg["prcp"], mg["m_prcp"])

        # Also validate monthly anomaly correlation (removes seasonal cycle!)
        obs_norm = mg[(mg["year"] >= 1991) & (mg["year"] <= 2020)].groupby("month")[["tmean", "prcp"]].mean().reset_index()
        m_norm = mg[(mg["year"] >= 1991) & (mg["year"] <= 2020)].groupby("month")[["m_tmean", "m_prcp"]].mean().reset_index()
        mg2 = mg.merge(obs_norm, on="month", suffixes=("", "_n")).merge(m_norm, on="month", suffixes=("", "_n"))
        r_tm_anom, _, _ = metrics(mg2["tmean"] - mg2["tmean_n"], mg2["m_tmean"] - mg2["m_tmean_n"])
        r_p_anom, _, _ = metrics(mg2["prcp"] - mg2["prcp_n"], mg2["m_prcp"] - mg2["m_prcp_n"])

        val_rows.append({
            "station": st["key"], "name": st["name"], "region": st["region"], "obs_source": src_label,
            "alt_obs_m": round(st_alt, 1), "alt_merra_m": round(m_elev, 1), "dz_m": round(m_elev - st_alt, 1),
            "r_tmean": round(r_tm, 3), "r_tmean_anom": round(r_tm_anom, 3),
            "bias_tmean": round(b_tm, 2), "rmse_tmean": round(rmse_tm, 2),
            "bias_tmax": round(b_tx, 2), "bias_tmin": round(b_tn, 2),
            "r_prcp": round(r_p, 3) if np.isfinite(r_p) else np.nan,
            "r_prcp_anom": round(r_p_anom, 3) if np.isfinite(r_p_anom) else np.nan,
            "bias_prcp_mm_mo": round(b_p, 1) if np.isfinite(b_p) else np.nan,
            "rmse_prcp_mm_mo": round(rmse_p, 1) if np.isfinite(rmse_p) else np.nan,
        })

    val_df = pd.DataFrame(val_rows)
    val_df.to_csv(OUT / "validation_station_vs_merra2.csv", index=False)
    pd.concat(merra_pts_monthly, ignore_index=True).to_csv(OUT / "merra2_stations_monthly.csv", index=False)

    # 3. Hourly MERRA-2 diurnal cycle (2011-2025) for 4 eco-regions
    diu_rows = []
    for k in ["viruviru", "vallegrande", "camiri", "puertosuarez"]:
        h = pd.read_csv(EXT / "merra2_hourly" / f"{k}_hourly_2011_2025.csv")
        t_str = h["time_lst"].astype(str)
        h["month"] = t_str.str.slice(4, 6).astype(int)
        h["hour_bot"] = t_str.str.slice(8, 10).astype(int)
        h["season"] = h["month"].map(MONTH_TO_SEASON)
        for c in ["T2M", "RH2M", "WS10M", "WD10M", "PRECTOTCORR"]:
            h.loc[h[c] <= -900, c] = np.nan
        for grp_name, gdf in [("Anual", h)] + [(s, h[h["season"] == s]) for s in ["DEF", "MAM", "JJA", "SON"]]:
            for hr, hgrp in gdf.groupby("hour_bot"):
                rad = np.deg2rad(hgrp["WD10M"])
                u = -hgrp["WS10M"] * np.sin(rad)
                v = -hgrp["WS10M"] * np.cos(rad)
                diu_rows.append({
                    "source": "MERRA2", "station": k, "period": grp_name, "hour_bot": int(hr),
                    "temp_c": round(float(hgrp["T2M"].mean()), 3),
                    "relh_pct": round(float(hgrp["RH2M"].mean()), 2),
                    "wspd_ms": round(float(hgrp["WS10M"].mean()), 3),
                    "u_ms": round(float(u.mean()), 3),
                    "v_ms": round(float(v.mean()), 3),
                    "prcp_mm_hr": round(float(hgrp["PRECTOTCORR"].mean()), 4),
                })
    pd.DataFrame(diu_rows).to_csv(OUT / "diurnal_merra2_ecoregions.csv", index=False)

    # Compute departmental MERRA-2 summary stats & elevation lapse rate
    scz_in = grid_df[grid_df["in_scz"]]
    tr_tm_m = mann_kendall_sen(scz_a["year"].values, scz_a["t2m_anom"].values)
    tr_p_m = mann_kendall_sen(scz_a["year"].values, scz_a["prcp"].values)
    lr_grid = stats.linregress(scz_in["elev"] / 1000.0, scz_in["t2m_91_20"])
    return {
        "n_cells_in_scz": int(len(scz_in)),
        "scz_t2m_91_20": round(float(n91["t2m"].mean()), 2),
        "scz_t2m_min_cell": round(float(scz_in["t2m_91_20"].min()), 2),
        "scz_t2m_max_cell": round(float(scz_in["t2m_91_20"].max()), 2),
        "scz_prcp_91_20": round(float(n91["prcp"].mean()), 1),
        "scz_prcp_min_cell": round(float(scz_in["prcp_ann_91_20"].min()), 1),
        "scz_prcp_max_cell": round(float(scz_in["prcp_ann_91_20"].max()), 1),
        "scz_wspd_91_20": round(float(n91["wspd"].mean()), 2),
        "scz_merra_trend_t2m_dec": round(tr_tm_m["slope_dec"], 3),
        "scz_merra_trend_t2m_p": round(tr_tm_m["p_value"], 4),
        "scz_merra_trend_prcp_dec": round(tr_p_m["slope_dec"], 1),
        "scz_merra_trend_prcp_p": round(tr_p_m["p_value"], 4),
        "scz_dt2m_shift_mean": round(float(scz_in["dt2m_shift"].mean()), 2),
        "scz_dprcp_pct_shift_mean": round(float(scz_in["dprcp_pct_shift"].mean()), 1),
        "lapse_rate_merra_c_per_km": round(float(lr_grid.slope), 2),
        "lapse_rate_merra_r2": round(float(lr_grid.rvalue ** 2), 3),
    }


def compute_regional_series_and_enso(senamhi_m: pd.DataFrame, senamhi_a: pd.DataFrame) -> dict:
    """Build 9-station Santa Cruz regional composite (1980-2025) & ENSO ONI teleconnection analysis."""
    # Regional annual composite using anomaly averaging (avoids bias from missing stations in early 1980s!)
    reg_a = senamhi_a.groupby("year").agg(
        n_st_t=("tmean_anom", lambda s: int(s.notna().sum())),
        tmean_anom=("tmean_anom", "mean"),
        tmax_anom=("tmax_anom", "mean"),
        tmin_anom=("tmin_anom", "mean"),
        tmean_abs=("tmean", "mean"),
        n_st_p=("prcp", lambda s: int(s.notna().sum())),
        prcp_anom_pct=("prcp_anom_pct", "mean"),
        prcp_anom_mm=("prcp_anom_mm", "mean"),
        prcp_abs=("prcp", "mean"),
    ).reset_index()

    # Reconstruct consistent absolute regional series = 1991-2020 baseline + anomaly
    base_91_20_t = senamhi_a[(senamhi_a["year"] >= 1991) & (senamhi_a["year"] <= 2020)]["tmean"].mean()
    base_91_20_p = senamhi_a[(senamhi_a["year"] >= 1991) & (senamhi_a["year"] <= 2020)].groupby("station")["prcp"].mean().mean()
    reg_a["tmean_recon"] = base_91_20_t + reg_a["tmean_anom"]
    reg_a["prcp_recon"] = base_91_20_p * (1.0 + reg_a["prcp_anom_pct"] / 100.0)
    reg_a.to_csv(OUT / "regional_senamhi_annual.csv", index=False)

    # Regional monthly composite
    reg_m = senamhi_m.groupby(["year", "month"]).agg(
        tmean_anom=("tmean_anom", "mean"),
        tmax_anom=("tmax_anom", "mean"),
        tmin_anom=("tmin_anom", "mean"),
        prcp_anom=("prcp_anom", "mean"),
        prcp=("prcp", "mean"),
        tmean=("tmean", "mean"),
    ).reset_index()
    # Regional monthly precipitation % anomaly
    rm_norm = reg_m[(reg_m["year"] >= 1991) & (reg_m["year"] <= 2020)].groupby("month")["prcp"].mean().rename("prcp_m_norm")
    reg_m = reg_m.merge(rm_norm, on="month", how="left")
    reg_m["prcp_anom_pct"] = (reg_m["prcp"] - reg_m["prcp_m_norm"]) / reg_m["prcp_m_norm"] * 100.0
    reg_m.to_csv(OUT / "regional_senamhi_monthly.csv", index=False)

    # ENSO (NOAA CPC ONI) seasonal & monthly teleconnection (1980-2026)
    oni = pd.read_csv(EXT / "oni.csv")
    oni = oni[(oni["year"] >= 1980) & (oni["year"] <= 2026)].copy()
    m_oni = reg_m.merge(oni[["year", "month", "oni"]], on=["year", "month"], how="inner")

    # Seasonal DJF (Dec of y-1, Jan y, Feb y), MAM, JJA, SON (includes DEF & MAM 2026!)
    m_oni["season"] = m_oni["month"].map(MONTH_TO_SEASON)
    m_oni["seas_year"] = np.where(m_oni["month"] == 12, m_oni["year"] + 1, m_oni["year"])
    seas = m_oni.groupby(["seas_year", "season"]).agg(
        n_m=("tmean_anom", lambda s: int(s.notna().sum())),
        tmean_anom=("tmean_anom", "mean"),
        tmax_anom=("tmax_anom", "mean"),
        tmin_anom=("tmin_anom", "mean"),
        prcp_anom_mm=("prcp_anom", "sum"),
        prcp_anom_pct=("prcp_anom_pct", "mean"),
        oni=("oni", "mean"),
    ).reset_index()
    seas = seas[(seas["seas_year"] >= 1980) & (seas["seas_year"] <= 2026) & (seas["n_m"] == 3)]
    seas["phase"] = np.where(seas["oni"] >= 0.5, "El Niño", np.where(seas["oni"] <= -0.5, "La Niña", "Neutro"))
    seas.to_csv(OUT / "enso_seasonal_senamhi.csv", index=False)

    # Annual ENSO phase tag (using peak austral summer/autumn DJF-JFM + OND-NDJ, or mean ONI)
    oni_yr = oni.groupby("year").agg(
        oni_mean=("oni", "mean"),
        oni_max=("oni", "max"),
        oni_min=("oni", "min"),
        oni_def=("oni", lambda s: s.iloc[0] if len(s) else np.nan),
    ).reset_index()
    # Classify year by dominant ENSO phase (|mean| or DEF/SON peak >= 0.5)
    oni_yr["phase_yr"] = np.where(
        (oni_yr["oni_mean"] >= 0.45) | (oni_yr["oni_max"] >= 1.0), "El Niño",
        np.where((oni_yr["oni_mean"] <= -0.45) | (oni_yr["oni_min"] <= -1.0), "La Niña", "Neutro"),
    )
    oni_yr.to_csv(OUT / "oni_annual_summary.csv", index=False)

    # ENSO modulation of Viru Viru (SLVR 24h) wind speed, NW-N SALLJ & S-SE surazo frequency (1985-2026)
    slvr = pd.read_parquet(OUT / "slvr_hourly_qc.parquet")
    slvr["is_nw"] = (slvr["wspd_ms"] >= 0.5) & ((slvr["drct"] >= 292.5) | (slvr["drct"] <= 22.5))
    slvr["is_s"] = (slvr["wspd_ms"] >= 0.5) & (slvr["drct"] >= 135.0) & (slvr["drct"] <= 202.5)
    slvr_m = slvr[(slvr["year"] >= 1985) & (slvr["year"] <= 2026)].groupby(["year", "month"]).agg(
        tmpc=("tmpc", "mean"), wspd=("wspd_ms", "mean"),
        pct_nw=("is_nw", lambda s: s.mean() * 100.0),
        pct_s=("is_s", lambda s: s.mean() * 100.0),
    ).reset_index()
    slvr_m["season"] = slvr_m["month"].map(MONTH_TO_SEASON)
    slvr_oni = slvr_m.merge(oni[["year", "month", "oni"]], on=["year", "month"], how="inner")
    slvr_oni["phase"] = np.where(slvr_oni["oni"] >= 0.5, "El Niño", np.where(slvr_oni["oni"] <= -0.5, "La Niña", "Neutro"))
    ew_rows = []
    for s in ["DEF", "MAM", "JJA", "SON"]:
        sub = slvr_oni[slvr_oni["season"] == s]
        en = sub[sub["phase"] == "El Niño"]
        ne = sub[sub["phase"] == "Neutro"]
        ln = sub[sub["phase"] == "La Niña"]
        _, p_nw = stats.ttest_ind(en["pct_nw"], ln["pct_nw"], equal_var=False)
        _, p_s = stats.ttest_ind(en["pct_s"], ln["pct_s"], equal_var=False)
        _, p_ws = stats.ttest_ind(en["wspd"], ln["wspd"], equal_var=False)
        ew_rows.append({
            "season": s,
            "n_en": len(en), "n_ne": len(ne), "n_ln": len(ln),
            "ws_en": round(float(en["wspd"].mean()), 2), "ws_ln": round(float(ln["wspd"].mean()), 2), "p_ws": round(float(p_ws), 4),
            "nw_en": round(float(en["pct_nw"].mean()), 1), "nw_ne": round(float(ne["pct_nw"].mean()), 1), "nw_ln": round(float(ln["pct_nw"].mean()), 1), "p_nw": round(float(p_nw), 4),
            "s_en": round(float(en["pct_s"].mean()), 1), "s_ne": round(float(ne["pct_s"].mean()), 1), "s_ln": round(float(ln["pct_s"].mean()), 1), "p_s": round(float(p_s), 4),
        })
    pd.DataFrame(ew_rows).to_csv(OUT / "enso_wind_slvr.csv", index=False)

    # 2026 Monthly Monitoring Table (SENAMHI Jan-Jun + MERRA-2 Jan-Nov + SLVR Jan-Dec + ONI)
    slvr_n91 = slvr_m[(slvr_m["year"] >= 1991) & (slvr_m["year"] <= 2020)].groupby("month")[["tmpc", "wspd"]].mean().reset_index()
    slvr_26 = slvr_m[slvr_m["year"] == 2026].merge(slvr_n91, on="month", suffixes=("_26", "_norm"))
    slvr_26["slvr_t_anom"] = slvr_26["tmpc_26"] - slvr_26["tmpc_norm"]
    slvr_26["slvr_ws_anom"] = slvr_26["wspd_26"] - slvr_26["wspd_norm"]

    mer_m = pd.read_csv(OUT / "merra2_scz_monthly.csv")
    mer_26 = mer_m[mer_m["year"] == 2026][["month", "t2m_anom", "prcp_anom_pct", "wspd"]].rename(
        columns={"t2m_anom": "merra_t_anom", "prcp_anom_pct": "merra_p_anom_pct", "wspd": "merra_wspd"}
    )
    sen_26 = reg_m[reg_m["year"] == 2026][["month", "tmean_anom", "prcp_anom_pct"]].rename(
        columns={"tmean_anom": "sen_t_anom", "prcp_anom_pct": "sen_p_anom_pct"}
    )
    oni_26 = oni[oni["year"] == 2026][["month", "oni"]]

    mon26 = pd.DataFrame({"month": range(1, 13)})
    mon26 = mon26.merge(oni_26, on="month", how="left")
    mon26 = mon26.merge(sen_26, on="month", how="left")
    mon26 = mon26.merge(mer_26, on="month", how="left")
    mon26 = mon26.merge(slvr_26[["month", "slvr_t_anom", "slvr_ws_anom", "pct_nw", "pct_s"]], on="month", how="left")
    mon26.to_csv(OUT / "monitoring_2026.csv", index=False)

    enso_stats = []
    for s in ["DEF", "MAM", "JJA", "SON"]:
        sub = seas[seas["season"] == s]
        r_t, p_t = stats.pearsonr(sub["oni"], sub["tmean_anom"])
        r_p, p_p = stats.pearsonr(sub["oni"], sub["prcp_anom_pct"])
        en = sub[sub["phase"] == "El Niño"]
        ln = sub[sub["phase"] == "La Niña"]
        ne = sub[sub["phase"] == "Neutro"]
        enso_stats.append({
            "season": s,
            "r_oni_tmean": round(float(r_t), 3), "p_oni_tmean": round(float(p_t), 4),
            "r_oni_prcp": round(float(r_p), 3), "p_oni_prcp": round(float(p_p), 4),
            "n_elnino": len(en), "n_neutro": len(ne), "n_lanina": len(ln),
            "t_elnino": round(float(en["tmean_anom"].mean()), 2),
            "t_neutro": round(float(ne["tmean_anom"].mean()), 2),
            "t_lanina": round(float(ln["tmean_anom"].mean()), 2),
            "p_elnino_pct": round(float(en["prcp_anom_pct"].mean()), 1),
            "p_neutro_pct": round(float(ne["prcp_anom_pct"].mean()), 1),
            "p_lanina_pct": round(float(ln["prcp_anom_pct"].mean()), 1),
        })
    pd.DataFrame(enso_stats).to_csv(OUT / "enso_teleconnection_summary.csv", index=False)

    # Overall regional trends (1980-2025)
    tr_t = mann_kendall_sen(reg_a["year"].values, reg_a["tmean_anom"].values)
    tr_tx = mann_kendall_sen(reg_a["year"].values, reg_a["tmax_anom"].values)
    tr_tn = mann_kendall_sen(reg_a["year"].values, reg_a["tmin_anom"].values)
    tr_p = mann_kendall_sen(reg_a["year"].values, reg_a["prcp_recon"].values)

    warmest = reg_a.loc[reg_a["tmean_anom"].idxmax()]
    coldest = reg_a.loc[reg_a["tmean_anom"].idxmin()]
    wettest = reg_a.loc[reg_a["prcp_anom_pct"].idxmax()]
    driest = reg_a.loc[reg_a["prcp_anom_pct"].idxmin()]

    return {
        "senamhi_9st_tmean_91_20": round(float(base_91_20_t), 2),
        "senamhi_9st_prcp_91_20": round(float(base_91_20_p), 1),
        "trend_tmean_dec": round(tr_t["slope_dec"], 3),
        "trend_tmean_p": round(tr_t["p_value"], 5),
        "trend_tmax_dec": round(tr_tx["slope_dec"], 3),
        "trend_tmax_p": round(tr_tx["p_value"], 5),
        "trend_tmin_dec": round(tr_tn["slope_dec"], 3),
        "trend_tmin_p": round(tr_tn["p_value"], 5),
        "trend_prcp_dec_mm": round(tr_p["slope_dec"], 1),
        "trend_prcp_p": round(tr_p["p_value"], 4),
        "reg_warmest_yr": int(warmest["year"]),
        "reg_warmest_anom": round(float(warmest["tmean_anom"]), 2),
        "reg_coldest_yr": int(coldest["year"]),
        "reg_coldest_anom": round(float(coldest["tmean_anom"]), 2),
        "reg_wettest_yr": int(wettest["year"]),
        "reg_wettest_pct": round(float(wettest["prcp_anom_pct"]), 1),
        "reg_driest_yr": int(driest["year"]),
        "reg_driest_pct": round(float(driest["prcp_anom_pct"]), 1),
    }


def main() -> None:
    print("1. Loading verified station metadata...")
    meta = load_station_metadata()
    print("2. Processing & QC'ing SENAMHI daily data (9 stations, 1980-2025)...")
    sen_d, qc_sen = process_senamhi_daily()
    print("3. Processing NOAA GSOD daily data (12 stations, SI units)...")
    gsod = process_gsod_vallegrande_and_all()
    print("4. Processing IEM METAR hourly/sub-daily data (UTC -> UTC-4, QC, wind roses, diurnal)...")
    qc_metar, wr, diu_slvr = process_iem_metar()
    print("5. Aggregating monthly/annual climatologies, normals, anomalies & trends...")
    sen_m, sen_a, st_summary = aggregate_senamhi_monthly_annual(sen_d)
    print("6. Computing ETCCDI extreme climate indices...")
    etccdi, etccdi_tr = compute_etccdi_indices(sen_d)
    print("7. Processing NASA POWER MERRA-2 regional grids, point validation & hourly eco-regions...")
    merra_stats = process_merra2_regional_and_points(sen_m, sen_d, gsod, meta)
    print("8. Computing regional composite & ENSO (ONI) teleconnections...")
    reg_stats = compute_regional_series_and_enso(sen_m, sen_a)

    # Save master headline stats JSON
    headline = {"regional_senamhi": reg_stats, "merra2_scz": merra_stats}
    (OUT / "headline_stats.json").write_text(json.dumps(headline, indent=2, ensure_ascii=False))
    print("\n=== HEADLINE RESULTS ===")
    print(json.dumps(headline, indent=2, ensure_ascii=False))
    print("\n=== STATION CLIMATOLOGY SUMMARY (1991-2020) ===")
    print(st_summary[["name", "tmean_91_20", "tmax_91_20", "tmin_91_20", "thermal_amp", "prcp_91_20", "pct_wet_nov_mar", "pci_clim", "trend_tmean_dec", "trend_tmean_p"]].to_string(index=False))
    print("\n=== VALIDATION STATION VS MERRA-2 ===")
    print(pd.read_csv(OUT / "validation_station_vs_merra2.csv")[["name", "obs_source", "alt_obs_m", "alt_merra_m", "r_tmean", "r_tmean_anom", "bias_tmean", "rmse_tmean", "r_prcp", "bias_prcp_mm_mo"]].to_string(index=False))
    print("\n=== ENSO TELECONNECTION ===")
    print(pd.read_csv(OUT / "enso_teleconnection_summary.csv").to_string(index=False))
    print("\n=== ETCCDI REGIONAL TRENDS ===")
    print(etccdi_tr.to_string(index=False))


if __name__ == "__main__":
    main()
