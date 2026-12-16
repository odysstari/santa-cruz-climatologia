"""Comprehensive audit of Santa Cruz station datasets (1980-2026)."""
from __future__ import annotations

import json
from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"

SCZ_STATIONS = [
    {"key": "trompillo", "name": "El Trompillo", "qc": "111152", "iem": ["SLET"], "gsod": "85245099999_SLET", "region": "Llanura / Metropolitano"},
    {"key": "viruviru", "name": "Viru Viru", "qc": None, "iem": ["SLVR"], "gsod": "85244099999_SLVR", "region": "Llanura / Metropolitano"},
    {"key": "camiri", "name": "Camiri", "qc": "111114", "iem": ["SLCA"], "gsod": "85315099999_SLCA", "region": "Chaco / Subandino Sur"},
    {"key": "concepcion", "name": "Concepción", "qc": "111119", "iem": ["SLCP"], "gsod": "85196099999_SLCP", "region": "Chiquitanía"},
    {"key": "puertosuarez", "name": "Puerto Suárez", "qc": "111133", "iem": ["SLPS"], "gsod": "85289099999_SLPS", "region": "Pantanal"},
    {"key": "robore", "name": "Roboré", "qc": "111137", "iem": ["SLRB"], "gsod": "85268099999_SLRB", "region": "Chiquitanía / Pantanal"},
    {"key": "sanignacio", "name": "San Ignacio de Velasco", "qc": "111140", "iem": ["SLSI", "SLSV"], "gsod": "85207099999_SLSI", "region": "Chiquitanía"},
    {"key": "sanjavier", "name": "San Javier", "qc": "111141", "iem": ["SLJV"], "gsod": "85195099999_SLJV", "region": "Chiquitanía"},
    {"key": "sanjose", "name": "San José de Chiquitos", "qc": "111143", "iem": ["SLJE"], "gsod": "85247099999_SLJE", "region": "Chiquitanía"},
    {"key": "sanmatias", "name": "San Matías", "qc": "111144", "iem": [], "gsod": "85210099999_SLTI", "region": "Pantanal Norte"},
    {"key": "vallegrande", "name": "Vallegrande", "qc": None, "iem": ["SLVG"], "gsod": "85264099999_SLVG", "region": "Valles Cruceños"},
    {"key": "guarayos", "name": "Ascensión de Guarayos", "qc": None, "iem": ["SLAS"], "gsod": "85175099999_SLAS", "region": "Llanura Amazónica Norte"},
]


def audit_qcdata() -> None:
    print("=" * 80)
    print("1. AUDIT: qcdata_aux (SENAMHI Bolivia, 1980-2026)")
    print("=" * 80)
    meta = pd.read_csv(DATA / "qcdata_aux" / "stations.txt", sep="\t")
    meta["ID"] = meta["ID"].astype(str)
    for st in SCZ_STATIONS:
        if not st["qc"]:
            continue
        p = DATA / "qcdata_aux" / f"{st['qc']}.txt"
        df = pd.read_csv(p, sep="\t", header=None, names=["y", "m", "d", "prcp", "tmax", "tmin"])
        df["date"] = pd.to_datetime(dict(year=df.y, month=df.m, day=df.d), errors="coerce")
        df = df[df["date"] >= "1980-01-01"].copy()
        for col in ["prcp", "tmax", "tmin"]:
            df[col] = pd.to_numeric(df[col], errors="coerce")
            df.loc[df[col] <= -99.0, col] = np.nan

        n_days = (df["date"].max() - pd.Timestamp("1980-01-01")).days + 1
        dups = df["date"].duplicated().sum()
        neg_prcp = (df["prcp"] < 0).sum()
        inv_temp = (df["tmax"] < df["tmin"]).sum()
        eq_temp = (df["tmax"] == df["tmin"]).sum()
        dtr = df["tmax"] - df["tmin"]
        # 1991-2020 completeness
        sub91 = df[(df["date"] >= "1991-01-01") & (df["date"] <= "2020-12-31")]
        c91_p = sub91["prcp"].notna().sum() / 10958 * 100
        c91_tx = sub91["tmax"].notna().sum() / 10958 * 100
        c91_tn = sub91["tmin"].notna().sum() / 10958 * 100
        # 1980-2025 completeness
        sub80 = df[(df["date"] >= "1980-01-01") & (df["date"] <= "2025-12-31")]
        n80 = (pd.Timestamp("2025-12-31") - pd.Timestamp("1980-01-01")).days + 1
        c80_p = sub80["prcp"].notna().sum() / n80 * 100
        c80_tx = sub80["tmax"].notna().sum() / n80 * 100
        c80_tn = sub80["tmin"].notna().sum() / n80 * 100

        m_row = meta[meta["ID"] == st["qc"]].iloc[0]
        print(
            f"{st['name']:24s} ({st['qc']}) | lat={m_row.LATITUDE:7.3f}, lon={m_row.LONGITUDE:7.3f}, alt={m_row.ALTITUDE:6.1f}m | "
            f"{df['date'].min().date()}..{df['date'].max().date()} | dups={dups} negP={neg_prcp} Tx<Tn={inv_temp} Tx=Tn={eq_temp}"
        )
        print(
            f"   80-25%: P={c80_p:5.1f} Tx={c80_tx:5.1f} Tn={c80_tn:5.1f} | "
            f"91-20%: P={c91_p:5.1f} Tx={c91_tx:5.1f} Tn={c91_tn:5.1f} | "
            f"Tx[{df['tmax'].min():.1f},{df['tmax'].max():.1f}] Tn[{df['tmin'].min():.1f},{df['tmin'].max():.1f}] "
            f"Pmax={df['prcp'].max():.1f} DTRmax={dtr.max():.1f}"
        )


def audit_iem() -> None:
    print("\n" + "=" * 80)
    print("2. AUDIT: iem_metar (IEM ASOS/METAR, UTC -> UTC-4)")
    print("=" * 80)
    with open(DATA / "iem_metar" / "BO__ASOS.geojson") as f:
        gj = json.load(f)
    geo_map = {feat["properties"]["sid"]: feat for feat in gj["features"]}
    for st in SCZ_STATIONS:
        if not st["iem"]:
            continue
        dfs = []
        for code in st["iem"]:
            p = DATA / "iem_metar" / f"{code}.csv"
            d = pd.read_csv(p, na_values=["M", "T", ""], low_memory=False)
            dfs.append(d)
        df = pd.concat(dfs, ignore_index=True)
        df["valid_utc"] = pd.to_datetime(df["valid"], utc=True, errors="coerce")
        df["valid_bot"] = df["valid_utc"].dt.tz_convert("America/La_Paz")
        df = df[df["valid_bot"] >= "1980-01-01"].copy()
        for col in ["tmpc", "dwpc", "relh", "drct", "sknt", "gust", "mslp", "p01m"]:
            df[col] = pd.to_numeric(df[col], errors="coerce")
        # Hourly distribution
        hours = df["valid_bot"].dt.hour.value_counts(normalize=True).sort_index()
        night_frac = hours.reindex([0, 1, 2, 3, 4, 5, 22, 23], fill_value=0).sum() * 100
        # Wind QC check
        sknt_gt50 = (df["sknt"] > 50).sum()
        sknt_gt70 = (df["sknt"] > 70).sum()
        tmp_bad = ((df["tmpc"] < -10) | (df["tmpc"] > 48)).sum()
        drct_bad = ((df["drct"] < 0) | (df["drct"] > 360)).sum()
        drct0_pos = ((df["drct"] == 0) & (df["sknt"] > 0)).sum()
        # Number of distinct years with >= 1000 obs
        yr_counts = df["valid_bot"].dt.year.value_counts()
        good_yrs = (yr_counts >= 1000).sum()
        yr_24h = df.groupby(df["valid_bot"].dt.year)["valid_bot"].apply(lambda s: s.dt.hour.nunique())
        yrs_full24 = (yr_24h >= 20).sum()
        lat = df["lat"].dropna().iloc[0] if df["lat"].notna().any() else np.nan
        lon = df["lon"].dropna().iloc[0] if df["lon"].notna().any() else np.nan
        elev = df["elevation"].dropna().iloc[0] if df["elevation"].notna().any() else np.nan
        print(
            f"{st['name']:24s} ({'/'.join(st['iem']):9s}) | lat={lat:7.3f} lon={lon:7.3f} elev={elev:6.1f}m | "
            f"n={len(df):7d} | {df['valid_bot'].min().date()}..{df['valid_bot'].max().date()} | "
            f"yrs>=1k:{good_yrs:2d} yrs20h+:{yrs_full24:2d} night%:{night_frac:4.1f}"
        )
        print(
            f"   tmp[{df['tmpc'].min():.1f},{df['tmpc'].max():.1f}] badTmp={tmp_bad} | "
            f"sknt_max={df['sknt'].max():.1f} >50kt={sknt_gt50} >70kt={sknt_gt70} | "
            f"drctBad={drct_bad} drct0&v>0={drct0_pos}"
        )


def audit_gsod() -> None:
    print("\n" + "=" * 80)
    print("3. AUDIT: noaa_gsod (NOAA NCEI GSOD, 1980-2025)")
    print("=" * 80)
    for st in SCZ_STATIONS:
        p = DATA / "noaa_gsod" / f"{st['gsod']}.csv"
        df = pd.read_csv(p, low_memory=False)
        df["date"] = pd.to_datetime(df["DATE"], errors="coerce")
        df = df[df["date"] >= "1980-01-01"].copy()
        for col, sent in [("TEMP", 9999.9), ("MAX", 9999.9), ("MIN", 9999.9), ("WDSP", 999.9), ("PRCP", 99.99)]:
            s = df[col].astype(str).str.replace("*", "", regex=False).str.strip()
            v = pd.to_numeric(s, errors="coerce")
            v[v >= sent - 0.05] = np.nan
            df[col] = v
        # Convert units
        df["tmean_c"] = (df["TEMP"] - 32) * 5 / 9
        df["tmax_c"] = (df["MAX"] - 32) * 5 / 9
        df["tmin_c"] = (df["MIN"] - 32) * 5 / 9
        df["wdsp_ms"] = df["WDSP"] * 0.514444
        n_80_25 = (pd.Timestamp("2025-08-24") - pd.Timestamp("1980-01-01")).days + 1
        print(
            f"{st['name']:24s} ({st['gsod']:16s}) | {df['date'].min().date()}..{df['date'].max().date()} | "
            f"n={len(df):5d} ({len(df)/n_80_25*100:5.1f}%) | "
            f"Tx%={df['tmax_c'].notna().sum()/n_80_25*100:5.1f} Tn%={df['tmin_c'].notna().sum()/n_80_25*100:5.1f} "
            f"W%={df['wdsp_ms'].notna().sum()/n_80_25*100:5.1f} | "
            f"Tmean={df['tmean_c'].mean():5.2f}C Wmean={df['wdsp_ms'].mean():4.2f}m/s"
        )


if __name__ == "__main__":
    audit_qcdata()
    audit_iem()
    audit_gsod()
