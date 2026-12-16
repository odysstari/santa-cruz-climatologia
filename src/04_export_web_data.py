"""Export all verified Santa Cruz climatology datasets into a single compact
JSON bundle (web/public/data/climatology.json) for the native interactive web presentation.
"""
from __future__ import annotations

import json
from pathlib import Path
import numpy as np
import pandas as pd
from scipy import stats
from shapely.geometry import shape, mapping

ROOT = Path(__file__).resolve().parents[1]
EXT = ROOT / "data" / "external"
PROC = ROOT / "outputs" / "processed"
WEB_DATA = ROOT / "web" / "src" / "data"
WEB_DATA.mkdir(parents=True, exist_ok=True)


def clean_val(v):
    if isinstance(v, (np.floating, float)):
        return None if not np.isfinite(v) else round(float(v), 4)
    if isinstance(v, (np.integer, int)):
        return int(v)
    if isinstance(v, (np.bool_, bool)):
        return bool(v)
    if pd.isna(v):
        return None
    return v


def df_to_records(df: pd.DataFrame) -> list[dict]:
    out = []
    for row in df.to_dict(orient="records"):
        out.append({k: clean_val(v) for k, v in row.items()})
    return out


def _signed_area(ring: list[list[float]]) -> float:
    area = 0.0
    for i in range(len(ring) - 1):
        area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]
    return 0.5 * area


def _rewind_d3(g_dict: dict) -> dict:
    """Enforce clockwise exterior rings and counterclockwise holes for d3-geo spherical polygons."""
    def fix_poly(rings):
        out = []
        for idx, ring in enumerate(rings):
            a = _signed_area(ring)
            # Exterior (idx==0): want clockwise => signed_area < 0; Hole (idx>0): want CCW => > 0
            if (idx == 0 and a > 0) or (idx > 0 and a < 0):
                ring = list(reversed(ring))
            out.append([[round(pt[0], 3), round(pt[1], 3)] for pt in ring])
        return out

    if g_dict["type"] == "Polygon":
        g_dict["coordinates"] = fix_poly(g_dict["coordinates"])
    elif g_dict["type"] == "MultiPolygon":
        g_dict["coordinates"] = [fix_poly(p) for p in g_dict["coordinates"]]
    return g_dict


def build_geo() -> dict:
    gj = json.loads((EXT / "bolivia_adm1.geojson").read_text())
    features = []
    for ft in gj["features"]:
        geom = shape(ft["geometry"]).simplify(0.035, preserve_topology=True)
        g_dict = _rewind_d3(mapping(geom))
        features.append({
            "type": "Feature",
            "properties": {"name": ft["properties"].get("shapeName", "")},
            "geometry": g_dict,
        })
    dem = np.load(EXT / "scz_srtm_grid.npz")
    return {
        "bolivia": {"type": "FeatureCollection", "features": features},
        "dem": {
            "lat": [round(float(x), 3) for x in dem["lat"]],
            "lon": [round(float(x), 3) for x in dem["lon"]],
            "elev": [[int(round(float(v))) for v in row] for row in dem["elev"]],
        },
    }


def build_distributions() -> dict:
    sen = pd.read_parquet(PROC / "senamhi_daily_qc.parquet")
    gsod = pd.read_parquet(PROC / "gsod_daily_qc.parquet")
    slvr = pd.read_parquet(PROC / "slvr_hourly_qc.parquet")
    seas_order = ["DEF", "MAM", "JJA", "SON"]

    # Seasonal box stats for tmin, tmean, tmax
    temp_boxes = {}
    for s in seas_order:
        sub = sen[sen["season"] == s]
        temp_boxes[s] = {}
        for col in ["tmin", "tmean", "tmax"]:
            vals = sub[col].dropna().values
            temp_boxes[s][col] = {
                "p5": round(float(np.percentile(vals, 5)), 2),
                "q1": round(float(np.percentile(vals, 25)), 2),
                "med": round(float(np.percentile(vals, 50)), 2),
                "mean": round(float(np.mean(vals)), 2),
                "q3": round(float(np.percentile(vals, 75)), 2),
                "p95": round(float(np.percentile(vals, 95)), 2),
            }

    # Eco-region daily Tmean KDE curves
    eco_specs = [
        ("vallegrande", "Vallegrande", "1998 m", gsod.loc[gsod["station"] == "vallegrande", "tmean"].dropna().values),
        ("camiri", "Camiri", "810 m", sen.loc[sen["station"] == "camiri", "tmean"].dropna().values),
        ("trompillo", "El Trompillo", "413 m", sen.loc[sen["station"] == "trompillo", "tmean"].dropna().values),
        ("concepcion", "Concepción", "497 m", sen.loc[sen["station"] == "concepcion", "tmean"].dropna().values),
        ("sanmatias", "San Matías", "124 m", sen.loc[sen["station"] == "sanmatias", "tmean"].dropna().values),
    ]
    xg_t = np.linspace(4, 36, 80)
    eco_kde = []
    for key, name, alt, vals in eco_specs:
        kde = stats.gaussian_kde(vals, bw_method=0.25)
        eco_kde.append({
            "key": key, "name": name, "alt": alt,
            "mean": round(float(np.mean(vals)), 2),
            "med": round(float(np.median(vals)), 2),
            "p5": round(float(np.percentile(vals, 5)), 2),
            "p95": round(float(np.percentile(vals, 95)), 2),
            "x": [round(float(x), 2) for x in xg_t],
            "y": [round(float(y), 4) for y in kde(xg_t)],
        })

    # Wet-day rainfall log-density
    wet = sen[sen["prcp"] >= 1.0]
    bins = np.logspace(0, 2.35, 24)
    centers = np.sqrt(bins[:-1] * bins[1:])
    rain_kde = {}
    for s in seas_order:
        vals = wet.loc[wet["season"] == s, "prcp"].values
        hist, _ = np.histogram(vals, bins=bins, density=True)
        rain_kde[s] = {
            "p50": round(float(np.median(vals)), 1),
            "p90": round(float(np.percentile(vals, 90)), 1),
            "p95": round(float(np.percentile(vals, 95)), 1),
            "x": [round(float(c), 2) for c in centers],
            "y": [round(float(h * c), 4) for h, c in zip(hist, centers)],
        }

    # Wind speed KDE at Viru Viru 24h
    s85 = slvr[(slvr["year"] >= 1985) & (slvr["year"] <= 2026)]
    xg_w = np.linspace(0, 15.5, 70)
    wind_kde = {}
    for s in seas_order:
        vals = s85.loc[s85["season"] == s, "wspd_ms"].dropna().values
        kde = stats.gaussian_kde(vals[vals > 0.1], bw_method=0.25)
        wind_kde[s] = {
            "mean": round(float(np.mean(vals)), 2),
            "p95": round(float(np.percentile(vals, 95)), 1),
            "x": [round(float(x), 2) for x in xg_w],
            "y": [round(float(y), 4) for y in kde(xg_w)],
        }

    return {"temp_boxes": temp_boxes, "eco_kde": eco_kde, "rain_kde": rain_kde, "wind_kde": wind_kde}


def main() -> None:
    hl = json.loads((PROC / "headline_stats.json").read_text())
    meta = pd.read_csv(PROC / "stations_metadata.csv")
    st_sum = pd.read_csv(PROC / "station_climatology_summary.csv")
    qc_sen = pd.read_csv(PROC / "qc_summary_senamhi.csv")
    qc_met = pd.read_csv(PROC / "qc_summary_metar.csv")
    val = pd.read_csv(PROC / "validation_station_vs_merra2.csv")
    nm = pd.read_csv(PROC / "senamhi_monthly_normals_1991_2020.csv")
    mer_m = pd.read_csv(PROC / "merra2_scz_monthly.csv")
    gsod = pd.read_parquet(PROC / "gsod_daily_qc.parquet")

    # Merge comprehensive station records
    stations_full = meta.merge(st_sum.drop(columns=["name", "region"]), left_on="key", right_on="station", how="left")
    stations_full = stations_full.merge(
        qc_sen[["station", "pct_prcp_80_25", "pct_tmean_80_25", "pct_prcp_91_20", "pct_tmean_91_20", "flags_zero_artifact"]],
        left_on="key", right_on="station", how="left", suffixes=("", "_qc"),
    )
    stations_full = stations_full.merge(
        qc_met[["station", "n_obs_80_25", "night_pct", "wspd_mean_ms", "wspd_p95_ms", "calm_pct", "vec_spd_ms", "vec_dir_deg"]],
        left_on="key", right_on="station", how="left", suffixes=("", "_m"),
    )
    stations_full = stations_full.merge(
        val[["station", "obs_source", "alt_merra_m", "dz_m", "r_tmean", "r_tmean_anom", "bias_tmean", "rmse_tmean", "r_prcp", "bias_prcp_mm_mo", "rmse_prcp_mm_mo"]],
        left_on="key", right_on="station", how="left", suffixes=("", "_v"),
    )
    # Add Vallegrande 1991-2020 GSOD thermal normal
    vg = gsod[(gsod["station"] == "vallegrande") & (gsod["year"] >= 1991) & (gsod["year"] <= 2020)]
    vg_m = vg.groupby("month")[["tmax", "tmin", "tmean"]].mean().reset_index()
    vg_m["dtr"] = vg_m["tmax"] - vg_m["tmin"]
    stations_full.loc[stations_full["key"] == "vallegrande", "tmean_91_20"] = round(float(vg_m["tmean"].mean()), 2)
    stations_full.loc[stations_full["key"] == "vallegrande", "tmax_91_20"] = round(float(vg_m["tmax"].mean()), 2)
    stations_full.loc[stations_full["key"] == "vallegrande", "tmin_91_20"] = round(float(vg_m["tmin"].mean()), 2)
    stations_full.loc[stations_full["key"] == "vallegrande", "dtr_91_20"] = round(float(vg_m["dtr"].mean()), 2)
    stations_full.loc[stations_full["key"] == "vallegrande", "thermal_amp"] = round(float(vg_m["tmean"].max() - vg_m["tmean"].min()), 2)

    # Monthly climographs by station key + regional + merra2 + vallegrande
    climographs = {}
    for st_key, g in nm.groupby("station"):
        climographs[st_key] = df_to_records(g.sort_values("month")[["month", "tmax", "tmin", "tmean", "dtr", "prcp", "wet_days"]])
    reg_clim = nm.groupby("month")[["tmax", "tmin", "tmean", "dtr", "prcp", "wet_days"]].mean().reset_index()
    climographs["regional"] = df_to_records(reg_clim.sort_values("month"))
    mer_clim = mer_m[(mer_m["year"] >= 1991) & (mer_m["year"] <= 2020)].groupby("month")[["t2m", "prcp", "wspd", "rh"]].mean().reset_index()
    climographs["merra2_scz"] = df_to_records(mer_clim.sort_values("month"))
    climographs["vallegrande"] = df_to_records(vg_m.sort_values("month")[["month", "tmax", "tmin", "tmean", "dtr"]])

    # Interannual merged table (1980-2025 + ONI phase)
    reg_a = pd.read_csv(PROC / "regional_senamhi_annual.csv")
    mer_a = pd.read_csv(PROC / "merra2_scz_annual.csv")
    oni_a = pd.read_csv(PROC / "oni_annual_summary.csv")
    inter = reg_a.merge(mer_a[["year", "t2m", "t2m_anom", "prcp", "prcp_anom_pct"]].rename(columns={"prcp": "merra_prcp", "prcp_anom_pct": "merra_prcp_anom_pct"}), on="year", how="left")
    inter = inter.merge(oni_a[["year", "oni_mean", "oni_max", "oni_min", "phase_yr"]], on="year", how="left")
    inter["tmax_roll5"] = inter["tmax_anom"].rolling(5, center=True, min_periods=3).mean()
    inter["tmin_roll5"] = inter["tmin_anom"].rolling(5, center=True, min_periods=3).mean()

    # MERRA-2 Santa Cruz grid cells (only in_scz + 1-cell border for smooth interpolation)
    gm = pd.read_csv(PROC / "merra2_grid_climatology.csv")
    gm_scz = gm[gm["in_scz"]].copy()

    # Validation scatter sample (compact binned or subsampled 450 points for smooth native SVG scatter)
    sen_m = pd.read_csv(PROC / "senamhi_monthly.csv")
    mer_st = pd.read_csv(PROC / "merra2_stations_monthly.csv")
    mg = sen_m.merge(mer_st, on=["station", "year", "month"], how="inner")
    ok_t = mg[["station", "year", "month", "tmean", "m_tmean"]].dropna()
    ok_p = mg[["station", "year", "month", "prcp", "m_prcp"]].dropna()
    r_all_t = float(np.corrcoef(ok_t["tmean"], ok_t["m_tmean"])[0, 1])
    b_all_t = float((ok_t["m_tmean"] - ok_t["tmean"]).mean())
    rmse_all_t = float(np.sqrt(((ok_t["m_tmean"] - ok_t["tmean"]) ** 2).mean()))
    r_all_p = float(np.corrcoef(ok_p["prcp"], ok_p["m_prcp"])[0, 1])
    b_all_p = float((ok_p["m_prcp"] - ok_p["prcp"]).mean())
    rmse_all_p = float(np.sqrt(((ok_p["m_prcp"] - ok_p["prcp"]) ** 2).mean()))

    # Deterministic subsample (every 4th row -> ~1100 crisp points) for instant native scatter
    val_scatter_t = df_to_records(ok_t.iloc[::4][["station", "tmean", "m_tmean"]])
    val_scatter_p = df_to_records(ok_p.iloc[::4][["station", "prcp", "m_prcp"]])

    # Wind roses grouped cleanly
    wr = pd.read_csv(PROC / "wind_roses_metar.csv")
    wind_roses = {}
    for (st, per), g in wr.groupby(["station", "period"]):
        wind_roses.setdefault(st, {})[per] = {
            "calm_pct": round(float(g["calm_pct"].iloc[0]), 1),
            "n_eff": int(g["n_eff"].iloc[0]),
            "sectors": df_to_records(g.sort_values("sector_idx")[["sector_idx", "sector_deg", "0.5-2", "2-4", "4-6", "6-9", ">9"]]),
        }

    # Diurnal grouped cleanly
    d_slvr = pd.read_csv(PROC / "diurnal_slvr_metar.csv")
    d_mer = pd.read_csv(PROC / "diurnal_merra2_ecoregions.csv")
    diurnal = {
        "slvr_metar": {per: df_to_records(g.sort_values("hour_bot")[["hour_bot", "temp_c", "relh_pct", "wspd_ms"]]) for per, g in d_slvr.groupby("period")},
        "merra2": {},
    }
    for (st, per), g in d_mer.groupby(["station", "period"]):
        diurnal["merra2"].setdefault(st, {})[per] = df_to_records(g.sort_values("hour_bot")[["hour_bot", "temp_c", "relh_pct", "wspd_ms"]])

    bundle = {
        "headline": hl,
        "lapse_rate_stations": {"slope": -5.14, "r2": 0.985, "intercept": 26.86},
        "lapse_rate_merra2": {"slope": -5.77, "r2": 0.935, "intercept": 27.67},
        "geo": build_geo(),
        "stations": df_to_records(stations_full.drop(columns=[c for c in stations_full.columns if c.startswith("station")])),
        "climographs": climographs,
        "merra2_grid_scz": df_to_records(gm_scz),
        "merra2_grid_all": df_to_records(gm[["lat", "lon", "elev", "in_scz", "t2m_91_20", "prcp_ann_91_20", "dt2m_shift", "dprcp_pct_shift", "u_91_20", "v_91_20"]]),
        "interannual": df_to_records(inter),
        "distributions": build_distributions(),
        "wind_roses": wind_roses,
        "diurnal": diurnal,
        "etccdi_annual": df_to_records(pd.read_csv(PROC / "etccdi_regional_annual.csv")),
        "etccdi_trends": df_to_records(pd.read_csv(PROC / "etccdi_regional_trends.csv")),
        "enso_seasonal": df_to_records(pd.read_csv(PROC / "enso_seasonal_senamhi.csv")),
        "enso_summary": df_to_records(pd.read_csv(PROC / "enso_teleconnection_summary.csv")),
        "enso_wind": df_to_records(pd.read_csv(PROC / "enso_wind_slvr.csv")),
        "monitoring_2026": df_to_records(pd.read_csv(PROC / "monitoring_2026.csv")),
        "validation": {
            "overall_t": {"n": len(ok_t), "r": round(r_all_t, 3), "bias": round(b_all_t, 2), "rmse": round(rmse_all_t, 2)},
            "overall_p": {"n": len(ok_p), "r": round(r_all_p, 3), "bias": round(b_all_p, 1), "rmse": round(rmse_all_p, 1)},
            "overall_w_slvr": {"n": 498, "r": 0.788, "obs": 4.99, "merra": 3.83, "bias": -1.16},
            "stations": df_to_records(val),
            "scatter_t": val_scatter_t,
            "scatter_p": val_scatter_p,
        },
    }

    out_path = WEB_DATA / "climatology.json"
    out_path.write_text(json.dumps(bundle, ensure_ascii=False, separators=(",", ":")))
    size_kb = out_path.stat().st_size / 1024
    print(f"Exported {out_path} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
