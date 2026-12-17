"""Generate all 10 publication-grade Spanish climatology figures for the
Santa Cruz Department (Bolivia, 1980-2026) climatology study.

Output: outputs/figures/fig01_*.png .. fig10_*.png (300 DPI)
"""
from __future__ import annotations

import json
from pathlib import Path
import numpy as np
import pandas as pd
import matplotlib as mpl
import matplotlib.pyplot as plt
import matplotlib.colors as mcolors
from matplotlib.patches import Patch, Polygon as MplPolygon
from matplotlib.path import Path as MplPath
from matplotlib.lines import Line2D
from scipy.interpolate import griddata
from scipy import stats
from shapely.geometry import Point, Polygon, MultiPolygon, shape
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
EXT = ROOT / "data" / "external"
PROC = ROOT / "outputs" / "processed"
FIG_DIR = ROOT / "outputs" / "figures"
FIG_DIR.mkdir(parents=True, exist_ok=True)

# Global scientific publication styling
plt.rcParams.update({
    "font.family": "DejaVu Sans",
    "font.size": 9.5,
    "axes.titlesize": 10.5,
    "axes.titleweight": "bold",
    "axes.labelsize": 9.5,
    "axes.edgecolor": "#444444",
    "axes.linewidth": 0.8,
    "xtick.labelsize": 8.5,
    "ytick.labelsize": 8.5,
    "legend.fontsize": 8.2,
    "legend.frameon": True,
    "legend.framealpha": 0.92,
    "legend.edgecolor": "#CCCCCC",
    "grid.color": "#D9D9D9",
    "grid.linestyle": "--",
    "grid.linewidth": 0.55,
    "figure.facecolor": "white",
    "axes.facecolor": "white",
    "savefig.dpi": 300,
    "savefig.bbox": "tight",
    "savefig.pad_inches": 0.08,
})

MONTHS_ES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"]
SEASONS_ES = {
    "DEF": "DEF (Verano)",
    "MAM": "MAM (Otoño)",
    "JJA": "JJA (Invierno)",
    "SON": "SON (Primavera)",
}

# Cohesive palette
C_RED = "#C0392B"
C_ORANGE = "#E67E22"
C_BLUE = "#1F618D"
C_TEAL = "#16A085"
C_DARK = "#2C3E50"
C_GRAY = "#7F8C8D"
C_PURPLE = "#7D3C98"


def load_bolivia_polygons():
    gj = json.loads((EXT / "bolivia_adm1.geojson").read_text())
    depts = {}
    for ft in gj["features"]:
        name = ft["properties"].get("shapeName", "")
        depts[name] = shape(ft["geometry"])
    scz_poly = unary_union([g for k, g in depts.items() if "santa cruz" in k.lower()])
    bol_poly = unary_union(list(depts.values()))
    return depts, bol_poly, scz_poly


def plot_shapely_outline(ax, geom, **kwargs):
    geoms = [geom] if isinstance(geom, Polygon) else list(geom.geoms)
    for g in geoms:
        x, y = g.exterior.xy
        ax.plot(x, y, **kwargs)


def make_polygon_mask(lon_grid: np.ndarray, lat_grid: np.ndarray, geom) -> np.ndarray:
    """Boolean mask of grid points inside Shapely Polygon/MultiPolygon."""
    geoms = [geom] if isinstance(geom, Polygon) else list(geom.geoms)
    pts = np.column_stack([lon_grid.ravel(), lat_grid.ravel()])
    mask = np.zeros(len(pts), dtype=bool)
    for g in geoms:
        path = MplPath(np.asarray(g.exterior.coords))
        mask |= path.contains_points(pts)
    return mask.reshape(lon_grid.shape)


# ==============================================================================
# FIG 01: Study Area Topographic Map + Elevation Lapse Rate
# ==============================================================================
def fig01_study_area():
    depts, bol_poly, scz_poly = load_bolivia_polygons()
    meta = pd.read_csv(PROC / "stations_metadata.csv")
    st_sum = pd.read_csv(PROC / "station_climatology_summary.csv")
    grid_m = pd.read_csv(PROC / "merra2_grid_climatology.csv")
    gsod = pd.read_parquet(PROC / "gsod_daily_qc.parquet")
    dem = np.load(EXT / "scz_srtm_grid.npz")

    fig, (ax_map, ax_lr) = plt.subplots(
        1, 2, figsize=(11.5, 5.4), gridspec_kw={"width_ratios": [1.38, 1.0], "wspace": 0.22}
    )

    # Interpolate DEM to finer grid for smooth topography
    LON0, LAT0 = np.meshgrid(dem["lon"], dem["lat"])
    lon_f = np.linspace(-65.0, -57.15, 220)
    lat_f = np.linspace(-20.8, -13.2, 220)
    LON_F, LAT_F = np.meshgrid(lon_f, lat_f)
    ELEV_F = griddata((LON0.ravel(), LAT0.ravel()), dem["elev"].ravel(), (LON_F, LAT_F), method="cubic")
    ELEV_F = np.clip(ELEV_F, 70, 4200)
    in_scz = make_polygon_mask(LON_F, LAT_F, scz_poly)

    # Custom terrain colormap (clean pastel relief)
    cmap_dem = mcolors.LinearSegmentedColormap.from_list(
        "scz_relief",
        ["#D7ECD9", "#AED9A8", "#E6E4A7", "#DFC387", "#C68E5D", "#9B6244", "#ECECEC"],
    )
    norm_dem = mcolors.BoundaryNorm([0, 200, 350, 500, 800, 1200, 1800, 2500, 3500], cmap_dem.N)

    # Faded outside Santa Cruz, vivid inside Santa Cruz
    ax_map.pcolormesh(LON_F, LAT_F, ELEV_F, cmap=cmap_dem, norm=norm_dem, alpha=0.28, shading="auto")
    elev_masked = np.ma.masked_where(~in_scz, ELEV_F)
    im = ax_map.pcolormesh(LON_F, LAT_F, elev_masked, cmap=cmap_dem, norm=norm_dem, alpha=0.92, shading="auto")

    # Neighbor department borders & bold Santa Cruz border
    for dname, dgeom in depts.items():
        if "santa cruz" not in dname.lower():
            plot_shapely_outline(ax_map, dgeom, color="#888888", lw=0.65, ls="--")
    plot_shapely_outline(ax_map, scz_poly, color="#1A252F", lw=1.6)

    # MERRA-2 grid centroids inside Santa Cruz
    gm_in = grid_m[grid_m["in_scz"]]
    ax_map.scatter(gm_in["lon"], gm_in["lat"], s=9, c="#34495E", alpha=0.32, marker="+", zorder=3, label="Celdas MERRA-2 (n=100)")

    # Plot stations
    has_qc = meta["qc_id"].notna() & (meta["qc_id"].astype(str) != "")
    ax_map.scatter(
        meta.loc[has_qc, "lon"], meta.loc[has_qc, "lat"],
        s=58, c=C_RED, edgecolors="white", lw=0.9, zorder=5, label="Estaciones SENAMHI + METAR/GSOD (n=9)"
    )
    ax_map.scatter(
        meta.loc[~has_qc, "lon"], meta.loc[~has_qc, "lat"],
        s=58, c=C_BLUE, marker="^", edgecolors="white", lw=0.9, zorder=5, label="Estaciones METAR/GSOD (n=3)"
    )

    # Careful non-overlapping manual label offsets (dx, dy in degrees)
    offsets = {
        "trompillo": (-0.20, -0.05, "right"),
        "viruviru": (0.16, 0.14, "left"),
        "camiri": (0.24, 0.04, "left"),
        "concepcion": (0.05, 0.28, "center"),
        "puertosuarez": (-0.18, 0.24, "right"),
        "robore": (-0.18, -0.26, "right"),
        "sanignacio": (0.16, 0.10, "left"),
        "sanjavier": (-0.18, -0.18, "right"),
        "sanjose": (0.16, 0.10, "left"),
        "sanmatias": (-0.16, 0.18, "right"),
        "vallegrande": (-0.06, -0.44, "center"),
        "guarayos": (-0.14, 0.24, "right"),
    }
    for r in meta.itertuples():
        dx, dy, ha = offsets[r.key]
        lbl = f"{r.short}\n({int(round(r.alt_m))} m)"
        ax_map.annotate(
            lbl, xy=(r.lon, r.lat), xytext=(r.lon + dx, r.lat + dy),
            fontsize=7.2, fontweight="bold", color="#1A252F", ha=ha, va="center",
            bbox=dict(boxstyle="round,pad=0.15", fc="white", ec="#AAAAAA", alpha=0.86, lw=0.5),
            arrowprops=dict(arrowstyle="-", color="#555555", lw=0.6), zorder=6,
        )

    # Eco-region watermarks
    for txt, x, y in [
        ("CHIQUITANÍA", -60.8, -14.7),
        ("PANTANAL", -58.3, -17.5),
        ("CHACO", -61.6, -19.5),
        ("VALLES\nANDINOS", -64.45, -17.15),
    ]:
        ax_map.text(x, y, txt, fontsize=8.0, fontweight="bold", color="#3B4B59", alpha=0.68, ha="center", style="italic")

    ax_map.set_xlim(-65.0, -57.2)
    ax_map.set_ylim(-20.6, -13.4)
    ax_map.set_xlabel("Longitud (°O)")
    ax_map.set_ylabel("Latitud (°S)")
    ax_map.set_title("(a) Relieve, red de estaciones y malla MERRA-2 en Santa Cruz")
    ax_map.grid(True, alpha=0.5)
    ax_map.legend(loc="upper left", fontsize=7.3)

    cbar = fig.colorbar(im, ax=ax_map, orientation="horizontal", fraction=0.045, pad=0.11, shrink=0.92)
    cbar.set_label("Elevación (m s.n.m.)", fontsize=8.5)

    # Bolivia inset map in top-right corner of ax_map
    ax_in = ax_map.inset_axes([0.74, 0.72, 0.24, 0.26])
    ax_in.set_facecolor("#F8F9F9")
    for dname, dgeom in depts.items():
        geoms = [dgeom] if isinstance(dgeom, Polygon) else list(dgeom.geoms)
        fc = "#E74C3C" if "santa cruz" in dname.lower() else "#D5DBDB"
        for g in geoms:
            ax_in.add_patch(MplPolygon(np.asarray(g.exterior.coords), closed=True, fc=fc, ec="#555555", lw=0.45))
    ax_in.set_xlim(-70.2, -57.0)
    ax_in.set_ylim(-23.2, -9.4)
    ax_in.set_xticks([])
    ax_in.set_yticks([])
    ax_in.set_title("Bolivia", fontsize=7.5, pad=2)

    # Right panel: Elevation vs Tmean lapse rate
    vg = gsod[(gsod["station"] == "vallegrande") & (gsod["year"] >= 1991) & (gsod["year"] <= 2020)]
    vg_tmean = vg.groupby("month")["tmean"].mean().mean()
    m_lr = meta.merge(st_sum[["station", "tmean_91_20"]], left_on="key", right_on="station", how="left")
    m_lr.loc[m_lr["key"] == "vallegrande", "tmean_91_20"] = vg_tmean
    st_pts = m_lr.dropna(subset=["tmean_91_20"])

    ax_lr.scatter(gm_in["elev"], gm_in["t2m_91_20"], s=24, c="#5DADE2", alpha=0.55, edgecolors="#2E86C1", lw=0.4, label="Celdas MERRA-2 (n=100)")
    ax_lr.scatter(st_pts["alt_m"], st_pts["tmean_91_20"], s=65, c=C_RED, edgecolors="white", lw=0.9, zorder=5, label="Estaciones observadas (n=10)")

    # Regression lines
    x_line = np.linspace(50, 2200, 100)
    lr_m = stats.linregress(gm_in["elev"] / 1000.0, gm_in["t2m_91_20"])
    lr_s = stats.linregress(st_pts["alt_m"] / 1000.0, st_pts["tmean_91_20"])
    ax_lr.plot(x_line, lr_m.intercept + lr_m.slope * (x_line / 1000.0), "--", color=C_BLUE, lw=1.6,
               label=f"MERRA-2: {lr_m.slope:.2f} °C/km ($R^2$={lr_m.rvalue**2:.2f})")
    ax_lr.plot(x_line, lr_s.intercept + lr_s.slope * (x_line / 1000.0), "-", color=C_RED, lw=1.8,
               label=f"Estaciones: {lr_s.slope:.2f} °C/km ($R^2$={lr_s.rvalue**2:.2f})")

    # Annotate key stations on lapse rate plot
    lr_annot = {
        "vallegrande": (-110, 0.75, "right"),
        "camiri": (-80, -0.85, "right"),
        "trompillo": (220, 0.50, "left"),
        "sanmatias": (210, 0.65, "left"),
        "puertosuarez": (140, -1.10, "left"),
        "sanjavier": (160, -0.75, "left"),
    }
    for r in st_pts.itertuples():
        if r.key in lr_annot:
            dx, dy, ha = lr_annot[r.key]
            ax_lr.annotate(
                r.short, xy=(r.alt_m, r.tmean_91_20), xytext=(r.alt_m + dx, r.tmean_91_20 + dy),
                fontsize=7.6, color="#1A252F", ha=ha, va="center",
                arrowprops=dict(arrowstyle="-", color="#777777", lw=0.55),
            )

    ax_lr.set_xlim(0, 2250)
    ax_lr.set_ylim(15.0, 28.8)
    ax_lr.set_xlabel("Altitud (m s.n.m.)")
    ax_lr.set_ylabel("Temperatura media anual 1991–2020 (°C)")
    ax_lr.set_title("(b) Gradiente térmico altitudinal")
    ax_lr.grid(True, alpha=0.6)
    ax_lr.legend(loc="upper right", fontsize=7.8)

    fig.savefig(FIG_DIR / "fig01_mapa_estudio.png")
    plt.close(fig)
    print("  [ok] fig01_mapa_estudio.png")


# ==============================================================================
# FIG 02: Spatial Climatology & Period Shift Maps (MERRA-2 clipped to Santa Cruz)
# ==============================================================================
def fig02_spatial_maps():
    _, _, scz_poly = load_bolivia_polygons()
    gm = pd.read_csv(PROC / "merra2_grid_climatology.csv")
    meta = pd.read_csv(PROC / "stations_metadata.csv")
    st_sum = pd.read_csv(PROC / "station_climatology_summary.csv")
    st_m = meta.merge(st_sum, left_on="key", right_on="station", how="inner")

    lon_f = np.linspace(-64.8, -57.3, 200)
    lat_f = np.linspace(-20.6, -13.4, 200)
    LON_F, LAT_F = np.meshgrid(lon_f, lat_f)
    in_scz = make_polygon_mask(LON_F, LAT_F, scz_poly)

    def interp_field(col: str):
        z = griddata((gm["lon"].values, gm["lat"].values), gm[col].values, (LON_F, LAT_F), method="cubic")
        return np.ma.masked_where(~in_scz | ~np.isfinite(z), z)

    fig, axes = plt.subplots(2, 2, figsize=(10.6, 8.8), gridspec_kw={"wspace": 0.16, "hspace": 0.24})

    # (a) Annual Mean Temperature 1991-2020
    ax = axes[0, 0]
    zt = interp_field("t2m_91_20")
    im = ax.pcolormesh(LON_F, LAT_F, zt, cmap="RdYlBu_r", vmin=17, vmax=28, shading="auto")
    ax.scatter(st_m["lon"], st_m["lat"], c=st_m["tmean_91_20"], cmap="RdYlBu_r", vmin=17, vmax=28, s=55, edgecolors="black", lw=0.8, zorder=5)
    plot_shapely_outline(ax, scz_poly, color="#1A252F", lw=1.3)
    ax.set_title("(a) Temperatura media anual (1991–2020)")
    cb = fig.colorbar(im, ax=ax, shrink=0.86, pad=0.03)
    cb.set_label("°C")

    # (b) Annual Precipitation 1991-2020
    ax = axes[0, 1]
    zp = interp_field("prcp_ann_91_20")
    im = ax.pcolormesh(LON_F, LAT_F, zp, cmap="YlGnBu", vmin=650, vmax=1800, shading="auto")
    ax.scatter(st_m["lon"], st_m["lat"], c=st_m["prcp_91_20"], cmap="YlGnBu", vmin=650, vmax=1800, s=55, edgecolors="black", lw=0.8, zorder=5)
    plot_shapely_outline(ax, scz_poly, color="#1A252F", lw=1.3)
    ax.set_title("(b) Precipitación anual acumulada (1991–2020)")
    cb = fig.colorbar(im, ax=ax, shrink=0.86, pad=0.03)
    cb.set_label("mm/año")

    # (c) Temperature Shift (2006-2025 minus 1981-2000)
    ax = axes[1, 0]
    zdt = interp_field("dt2m_shift")
    im = ax.pcolormesh(LON_F, LAT_F, zdt, cmap="YlOrRd", vmin=0.3, vmax=1.2, shading="auto")
    plot_shapely_outline(ax, scz_poly, color="#1A252F", lw=1.3)
    ax.set_title("(c) Cambio térmico: (2006–2025) − (1981–2000)")
    cb = fig.colorbar(im, ax=ax, shrink=0.86, pad=0.03)
    cb.set_label("ΔT (°C)")

    # (d) Precipitation Shift (%) + 10m Mean Wind Vectors
    ax = axes[1, 1]
    zdp = interp_field("dprcp_pct_shift")
    im = ax.pcolormesh(LON_F, LAT_F, zdp, cmap="BrBG", vmin=-30, vmax=30, shading="auto")
    gm_in = gm[gm["in_scz"]]
    q = ax.quiver(
        gm_in["lon"], gm_in["lat"], gm_in["u_91_20"], gm_in["v_91_20"],
        color="#1A252F", alpha=0.72, scale=46, width=0.0040, headwidth=3.6, zorder=5,
    )
    ax.add_patch(plt.Rectangle((-64.68, -20.48), 1.65, 0.62, fc="white", ec="#AAAAAA", alpha=0.9, zorder=6))
    ax.quiverkey(q, 0.08, 0.055, 2.0, "2 m/s", labelpos="E", coordinates="axes", fontproperties={"size": 8, "weight": "bold"}, zorder=7)
    plot_shapely_outline(ax, scz_poly, color="#1A252F", lw=1.3)
    ax.set_title("(d) Cambio pluviométrico (%) y viento medio 10 m")
    cb = fig.colorbar(im, ax=ax, shrink=0.86, pad=0.03)
    cb.set_label("ΔP (%)")

    for ax in axes.ravel():
        ax.set_xlim(-64.8, -57.3)
        ax.set_ylim(-20.6, -13.4)
        ax.set_xlabel("Longitud (°O)")
        ax.set_ylabel("Latitud (°S)")
        ax.grid(True, alpha=0.4)

    fig.savefig(FIG_DIR / "fig02_mapas_espaciales_merra2.png")
    plt.close(fig)
    print("  [ok] fig02_mapas_espaciales_merra2.png")


# ==============================================================================
# FIG 03: Annual Cycle & Climographs (5 Eco-regions + Departmental Composite)
# ==============================================================================
def fig03_climographs():
    nm = pd.read_csv(PROC / "senamhi_monthly_normals_1991_2020.csv")
    st_sum = pd.read_csv(PROC / "station_climatology_summary.csv").set_index("station")
    merra_m = pd.read_csv(PROC / "merra2_scz_monthly.csv")
    gsod = pd.read_parquet(PROC / "gsod_daily_qc.parquet")

    panels = [
        ("trompillo", "El Trompillo (Llanura, 413 m)"),
        ("camiri", "Camiri (Chaco/Subandino, 810 m)"),
        ("concepcion", "Concepción (Chiquitanía, 497 m)"),
        ("puertosuarez", "Puerto Suárez (Pantanal, 135 m)"),
        ("sanmatias", "San Matías (Pantanal Norte, 124 m)"),
        ("regional", "Promedio Santa Cruz (9 est. vs MERRA-2)"),
    ]

    fig, axes = plt.subplots(2, 3, figsize=(12.2, 7.0), gridspec_kw={"wspace": 0.30, "hspace": 0.34})
    x = np.arange(1, 13)

    for ax, (key, title) in zip(axes.ravel(), panels):
        ax2 = ax.twinx()
        if key != "regional":
            sub = nm[nm["station"] == key].sort_values("month")
            s = st_sum.loc[key]
            ax.bar(x, sub["prcp"], color="#5DADE2", alpha=0.78, width=0.68, edgecolor="#2E86C1", lw=0.6, label="Precipitación")
            ax2.fill_between(x, sub["tmin"], sub["tmax"], color=C_ORANGE, alpha=0.22, label="Rango Tmin–Tmax")
            ax2.plot(x, sub["tmax"], color=C_RED, lw=1.2, ls="--", alpha=0.85)
            ax2.plot(x, sub["tmin"], color=C_BLUE, lw=1.2, ls="--", alpha=0.85)
            ax2.plot(x, sub["tmean"], color=C_DARK, lw=2.0, marker="o", ms=3.5, label="Tmedia")
            info = f"P={s['prcp_91_20']:.0f} mm ({s['pct_wet_nov_mar']:.0f}% Nov–Mar)\nTm={s['tmean_91_20']:.1f} °C | Amp={s['thermal_amp']:.1f} °C"
            ax.text(0.03, 0.96, info, transform=ax.transAxes, va="top", ha="left", fontsize=7.4,
                    bbox=dict(boxstyle="round,pad=0.22", fc="white", ec="#CCCCCC", alpha=0.9))
        else:
            # 9-station SENAMHI mean vs MERRA-2 Santa Cruz + Vallegrande Tmean curve
            reg = nm.groupby("month")[["tmax", "tmin", "tmean", "prcp"]].mean().reset_index().sort_values("month")
            m91 = merra_m[(merra_m["year"] >= 1991) & (merra_m["year"] <= 2020)].groupby("month")[["t2m", "prcp"]].mean().reset_index()
            vg = gsod[(gsod["station"] == "vallegrande") & (gsod["year"] >= 1991) & (gsod["year"] <= 2020)].groupby("month")["tmean"].mean()

            ax.bar(x - 0.18, reg["prcp"], width=0.35, color="#2E86C1", alpha=0.82, label="P SENAMHI (9 est.)")
            ax.bar(x + 0.18, m91["prcp"], width=0.35, color="#76D7C4", alpha=0.85, edgecolor="#148F77", lw=0.5, label="P MERRA-2 (SCZ)")
            ax2.plot(x, reg["tmean"], color=C_RED, lw=2.1, marker="o", ms=3.4, label="Tm SENAMHI")
            ax2.plot(x, m91["t2m"], color=C_ORANGE, lw=1.8, ls="--", label="T2m MERRA-2")
            ax2.plot(x, vg.reindex(x).values, color=C_PURPLE, lw=1.6, ls=":", marker="s", ms=2.8, label="Tm Vallegrande")
            ax.legend(loc="upper left", fontsize=6.7, frameon=True)
            ax2.legend(loc="lower right", fontsize=6.7, frameon=True)

        ax.set_title(title, fontsize=9.5)
        ax.set_xticks(x)
        ax.set_xticklabels([m[0] for m in MONTHS_ES], fontsize=8.0)
        ax.set_ylim(0, 285)
        ax2.set_ylim(9, 40.0)
        ax.grid(True, axis="y", alpha=0.5)
        if key in {"trompillo", "puertosuarez"}:
            ax.set_ylabel("Precipitación (mm/mes)", color=C_BLUE)
        if key in {"concepcion", "regional"}:
            ax2.set_ylabel("Temperatura (°C)", color=C_RED)

    # Shared legend strip for panels 1-5 at bottom
    handles = [
        Patch(fc="#5DADE2", ec="#2E86C1", alpha=0.78, label="Precipitación mensual (mm)"),
        Line2D([0], [0], color=C_RED, lw=1.3, ls="--", label="$T_{\\max}$ mensual (°C)"),
        Line2D([0], [0], color=C_DARK, lw=2.0, marker="o", ms=4, label="$T_{\\mathrm{media}} = (T_{\\max}+T_{\\min})/2$ (°C)"),
        Line2D([0], [0], color=C_BLUE, lw=1.3, ls="--", label="$T_{\\min}$ mensual (°C)"),
        Patch(fc=C_ORANGE, alpha=0.22, label="Rango diurno medio (DTR)"),
    ]
    fig.legend(handles=handles, loc="lower center", ncol=5, bbox_to_anchor=(0.5, -0.02), fontsize=8.3)
    fig.savefig(FIG_DIR / "fig03_ciclo_anual_climogramas.png")
    plt.close(fig)
    print("  [ok] fig03_ciclo_anual_climogramas.png")


# ==============================================================================
# FIG 04: Interannual Time Series, Anomalies, ENSO Shading & 2026* Provisional
# ==============================================================================
def fig04_interannual_anomalies():
    reg = pd.read_csv(PROC / "regional_senamhi_annual.csv")
    mer = pd.read_csv(PROC / "merra2_scz_annual.csv")
    oni_yr = pd.read_csv(PROC / "oni_annual_summary.csv")
    m26 = pd.read_csv(PROC / "monitoring_2026.csv")
    hl = json.loads((PROC / "headline_stats.json").read_text())

    fig, (ax1, ax2) = plt.subplots(2, 1, figsize=(11.2, 7.1), sharex=True, gridspec_kw={"hspace": 0.24})

    # Shade El Nino / La Nina years subtly in background of both panels
    for r in oni_yr.itertuples():
        if r.phase_yr == "El Niño":
            for ax in (ax1, ax2):
                ax.axvspan(r.year - 0.45, r.year + 0.45, color="#FADBD8", alpha=0.35, zorder=0)
        elif r.phase_yr == "La Niña":
            for ax in (ax1, ax2):
                ax.axvspan(r.year - 0.45, r.year + 0.45, color="#D6EAF8", alpha=0.35, zorder=0)

    # Panel A: Temperature anomalies
    yrs = reg["year"].values
    tan = reg["tmean_anom"].values
    colors_t = [C_RED if v >= 0 else C_BLUE for v in tan]
    ax1.bar(yrs, tan, color=colors_t, alpha=0.80, width=0.68, zorder=2, label="Anomalía $T_{\\mathrm{media}}$ SENAMHI (9 est., 1980–2025)")
    ax1.axhline(0, color="#333333", lw=0.8, zorder=1)

    ax1.plot(yrs, reg["tmax_anom"].rolling(5, center=True, min_periods=3).mean(), color="#922B21", lw=1.6, ls="--", zorder=3, label="$T_{\\max}$ (media móvil 5 años)")
    ax1.plot(yrs, reg["tmin_anom"].rolling(5, center=True, min_periods=3).mean(), color="#1B4F72", lw=1.6, ls=":", zorder=3, label="$T_{\\min}$ (media móvil 5 años)")
    ax1.plot(mer["year"], mer["t2m_anom"], color="#2C3E50", lw=1.35, marker=".", ms=3.5, alpha=0.85, zorder=4, label="Anomalía $T_{2\\mathrm{m}}$ MERRA-2 (1981–2025)")

    # 2026* provisional markers (MERRA-2 Jan-Nov and SLVR METAR Jan-Dec 15)
    t26_merra = float(m26.loc[m26["month"] <= 11, "merra_t_anom"].mean())
    t26_slvr = float(m26["slvr_t_anom"].mean())
    ax1.scatter([2026], [t26_merra], marker="*", s=110, color="#E74C3C", edgecolors="black", lw=0.7, zorder=6, label=f"2026* prov. MERRA-2 Ene–Nov ({t26_merra:+.2f} °C)")
    ax1.scatter([2026], [t26_slvr], marker="D", s=42, color="#F39C12", edgecolors="black", lw=0.7, zorder=6, label=f"2026* prov. Viru Viru METAR ({t26_slvr:+.2f} °C)")

    res_t = stats.theilslopes(tan, yrs)
    ax1.plot(yrs, res_t.intercept + res_t.slope * yrs, color="black", lw=2.0, zorder=5,
             label=f"Tendencia Sen: +{res_t.slope*10:.2f} °C/déc. ($p<0.0001$)")

    ax1.annotate("2023 (+1.26 °C)\nEl Niño / más cálido", xy=(2023, 1.26), xytext=(2016.2, 1.82),
                 fontsize=7.8, fontweight="bold", color=C_RED,
                 arrowprops=dict(arrowstyle="->", color=C_RED, lw=0.9))
    ax1.annotate("1992 (−0.81 °C)\nMás frío", xy=(1992, -0.81), xytext=(1983.5, -1.25),
                 fontsize=7.8, fontweight="bold", color=C_BLUE,
                 arrowprops=dict(arrowstyle="->", color=C_BLUE, lw=0.9))

    # Shading legend swatches added cleanly
    h1, l1 = ax1.get_legend_handles_labels()
    h1 += [Patch(fc="#FADBD8", alpha=0.6, label="Años El Niño"), Patch(fc="#D6EAF8", alpha=0.6, label="Años La Niña")]
    l1 += ["Años El Niño", "Años La Niña"]
    ax1.set_ylim(-1.50, 2.28)
    ax1.set_ylabel("Anomalía térmica (°C)\nresp. a 1991–2020")
    ax1.set_title("(a) Evolución interanual de temperatura, fases ENOS y avance 2026* (1980–2026)")
    ax1.grid(True, alpha=0.5)
    ax1.legend(h1, l1, loc="upper left", ncol=2, fontsize=6.8)

    # Panel B: Precipitation anomalies (%)
    pan = reg["prcp_anom_pct"].values
    colors_p = [C_TEAL if (np.isfinite(v) and v >= 0) else "#B9770E" for v in pan]
    ax2.bar(yrs, pan, color=colors_p, alpha=0.80, width=0.68, zorder=2, label="Anomalía precipitación SENAMHI (9 est., 1980–2025)")
    ax2.axhline(0, color="#333333", lw=0.8, zorder=1)
    ax2.plot(mer["year"], mer["prcp_anom_pct"], color="#2C3E50", lw=1.35, marker=".", ms=3.5, alpha=0.85, zorder=4, label="Anomalía precipitación MERRA-2 (1981–2025)")

    p26_merra = float(m26.loc[m26["month"] <= 11, "merra_p_anom_pct"].mean())
    ax2.scatter([2026], [p26_merra], marker="*", s=110, color=C_TEAL, edgecolors="black", lw=0.7, zorder=6, label=f"2026* prov. MERRA-2 Ene–Nov ({p26_merra:+.1f} %)")

    ok_p = np.isfinite(pan)
    res_p = stats.theilslopes(pan[ok_p], yrs[ok_p])
    ax2.plot(yrs, res_p.intercept + res_p.slope * yrs, color="black", lw=2.0, zorder=5,
             label=f"Tendencia Sen: {hl['regional_senamhi']['trend_prcp_dec_mm']:.1f} mm/déc. ({res_p.slope*10:.1f} %/déc., $p=0.0001$)")

    ax2.annotate("1982 (+54.7 %)\nMás lluvioso", xy=(1982, 54.7), xytext=(1986.2, 48.0),
                 fontsize=7.8, fontweight="bold", color="#0E6251",
                 arrowprops=dict(arrowstyle="->", color="#0E6251", lw=0.9))
    ax2.annotate("2024 (−38.4 %)\nEl Niño / más seco", xy=(2024, -38.4), xytext=(2013.2, -47.0),
                 fontsize=7.8, fontweight="bold", color="#935116",
                 arrowprops=dict(arrowstyle="->", color="#935116", lw=0.9))

    ax2.set_ylim(-55, 72)
    ax2.set_xlim(1979, 2027.2)
    ax2.set_xlabel("Año (*2026 provisional: MERRA-2 Ene–Nov y Viru Viru METAR hasta 15 dic)")
    ax2.set_ylabel("Anomalía pluviométrica (%)\nresp. a 1991–2020")
    ax2.set_title("(b) Evolución interanual de precipitación acumulada y fases ENOS (1980–2026)")
    ax2.grid(True, alpha=0.5)
    ax2.legend(loc="upper right", ncol=1, fontsize=7.4)

    fig.savefig(FIG_DIR / "fig04_series_anomalias_interanual.png")
    plt.close(fig)
    print("  [ok] fig04_series_anomalias_interanual.png")


# ==============================================================================
# FIG 05: Seasonal & Regional Distributions (Temp, Precip, Wind)
# ==============================================================================
def fig05_distributions():
    sen = pd.read_parquet(PROC / "senamhi_daily_qc.parquet")
    gsod = pd.read_parquet(PROC / "gsod_daily_qc.parquet")
    slvr = pd.read_parquet(PROC / "slvr_hourly_qc.parquet")

    fig, axes = plt.subplots(2, 2, figsize=(11.4, 7.6), gridspec_kw={"wspace": 0.25, "hspace": 0.30})
    seas_order = ["DEF", "MAM", "JJA", "SON"]
    seas_labels = ["DEF\n(Verano)", "MAM\n(Otoño)", "JJA\n(Invierno)", "SON\n(Primav.)"]

    # (a) Daily Tmax, Tmean, Tmin distributions by season (El Trompillo + regional)
    ax = axes[0, 0]
    pos_base = np.arange(4)
    for offset, col, color, lbl in [
        (-0.24, "tmin", C_BLUE, "$T_{\\min}$"),
        (0.0, "tmean", C_DARK, "$T_{\\mathrm{media}}$"),
        (0.24, "tmax", C_RED, "$T_{\\max}$"),
    ]:
        data_s = [sen.loc[sen["season"] == s, col].dropna().values for s in seas_order]
        bp = ax.boxplot(
            data_s, positions=pos_base + offset, widths=0.20, patch_artist=True,
            showfliers=False, whis=[5, 95],
            boxprops=dict(facecolor=color, alpha=0.68, edgecolor="#222222", lw=0.7),
            medianprops=dict(color="white", lw=1.4),
            whiskerprops=dict(color="#333333", lw=0.8),
            capprops=dict(color="#333333", lw=0.8),
        )
        # Proxy for legend
        ax.plot([], [], color=color, lw=6, alpha=0.7, label=lbl)
    ax.set_xticks(pos_base)
    ax.set_xticklabels(seas_labels)
    ax.set_ylabel("Temperatura diaria (°C)")
    ax.set_title("(a) Distribución estacional de $T_{\\max}$, $T_{\\mathrm{media}}$ y $T_{\\min}$ (9 est.)")
    ax.set_ylim(2, 42)
    ax.grid(True, axis="y", alpha=0.55)
    ax.legend(loc="lower right", ncol=3, fontsize=8.0)

    # (b) Regional Tmean daily distributions (5 contrasting eco-regions)
    ax = axes[0, 1]
    eco_specs = [
        ("Vallegrande\n(1998 m)", gsod.loc[gsod["station"] == "vallegrande", "tmean"].dropna().values, C_PURPLE),
        ("Camiri\n(810 m)", sen.loc[sen["station"] == "camiri", "tmean"].dropna().values, C_ORANGE),
        ("Trompillo\n(413 m)", sen.loc[sen["station"] == "trompillo", "tmean"].dropna().values, C_TEAL),
        ("Concepción\n(497 m)", sen.loc[sen["station"] == "concepcion", "tmean"].dropna().values, C_BLUE),
        ("San Matías\n(124 m)", sen.loc[sen["station"] == "sanmatias", "tmean"].dropna().values, C_RED),
    ]
    parts = ax.violinplot([e[1] for e in eco_specs], positions=np.arange(5), showmeans=True, showmedians=True, widths=0.72)
    for pc, (_, _, col) in zip(parts["bodies"], eco_specs):
        pc.set_facecolor(col)
        pc.set_alpha(0.60)
        pc.set_edgecolor("#222222")
        pc.set_linewidth(0.7)
    parts["cmeans"].set_color("black")
    parts["cmedians"].set_color("white")
    ax.set_xticks(np.arange(5))
    ax.set_xticklabels([e[0] for e in eco_specs], fontsize=8.2)
    ax.set_ylabel("$T_{\\mathrm{media}}$ diaria (°C)")
    ax.set_title("(b) Contraste térmico diario por ecorregión (1980–2025)")
    ax.set_ylim(4, 36)
    ax.grid(True, axis="y", alpha=0.55)

    # (c) Wet-day precipitation (>= 1 mm) log distribution by season
    ax = axes[1, 0]
    wet = sen[sen["prcp"] >= 1.0]
    p_cols = [C_BLUE, C_TEAL, C_GRAY, C_ORANGE]
    for s, col in zip(seas_order, p_cols):
        vals = wet.loc[wet["season"] == s, "prcp"].values
        bins = np.logspace(0, 2.35, 22)
        hist, edges = np.histogram(vals, bins=bins, density=True)
        centers = np.sqrt(edges[:-1] * edges[1:])
        p95 = np.percentile(vals, 95)
        ax.plot(centers, hist * centers, color=col, lw=1.9, label=f"{s} (P50={np.median(vals):.1f}, P95={p95:.1f} mm)")
    ax.set_xscale("log")
    ax.set_xlabel("Precipitación diaria en días húmedos ≥ 1 mm (escala log)")
    ax.set_ylabel("Densidad de probabilidad ($x \\cdot f(x)$)")
    ax.set_title("(c) Distribución de lluvia diaria húmeda por estación")
    ax.set_xticks([1, 2, 5, 10, 20, 50, 100, 200])
    ax.get_xaxis().set_major_formatter(mpl.ticker.ScalarFormatter())
    ax.grid(True, which="both", alpha=0.45)
    ax.legend(loc="upper right", fontsize=7.6)

    # (d) Hourly wind speed distribution at Viru Viru (SLVR 24h) by season
    ax = axes[1, 1]
    s85 = slvr[(slvr["year"] >= 1985) & (slvr["year"] <= 2025)]
    w_bins = np.linspace(0, 16, 33)
    w_centers = 0.5 * (w_bins[:-1] + w_bins[1:])
    for s, col in zip(seas_order, [C_BLUE, C_TEAL, C_PURPLE, C_RED]):
        vals = s85.loc[s85["season"] == s, "wspd_ms"].dropna().values
        kde = stats.gaussian_kde(vals[vals > 0.1], bw_method=0.25)
        xg = np.linspace(0, 16, 200)
        ax.plot(xg, kde(xg), color=col, lw=1.9, label=f"{s} (media={vals.mean():.2f}, P95={np.percentile(vals,95):.1f} m/s)")
        ax.fill_between(xg, 0, kde(xg), color=col, alpha=0.08)
    ax.set_xlim(0, 15.5)
    ax.set_xlabel("Velocidad del viento a 10 m (m/s)")
    ax.set_ylabel("Densidad de probabilidad")
    ax.set_title("(d) Distribución de velocidad del viento — Viru Viru 24 h")
    ax.grid(True, alpha=0.55)
    ax.legend(loc="upper right", fontsize=7.6)

    fig.savefig(FIG_DIR / "fig05_distribuciones_estacionales.png")
    plt.close(fig)
    print("  [ok] fig05_distribuciones_estacionales.png")


# ==============================================================================
# Helper: Clean Polar Wind Rose
# ==============================================================================
def draw_wind_rose(ax, df_sub: pd.DataFrame, title: str, rmax: float = 28.0):
    bin_cols = ["0.5-2", "2-4", "4-6", "6-9", ">9"]
    bin_colors = ["#A9CCE3", "#5499C7", "#1F618D", "#E67E22", "#C0392B"]
    df_sub = df_sub.sort_values("sector_idx")
    angles = np.deg2rad(df_sub["sector_deg"].values)
    width = np.deg2rad(22.5) * 0.88
    bottom = np.zeros(len(df_sub))
    for col, color in zip(bin_cols, bin_colors):
        vals = df_sub[col].values
        ax.bar(angles, vals, width=width, bottom=bottom, color=color, edgecolor="white", lw=0.35, alpha=0.92)
        bottom += vals

    ax.set_theta_zero_location("N")
    ax.set_theta_direction(-1)
    ax.set_xticks(np.deg2rad([0, 45, 90, 135, 180, 225, 270, 315]))
    ax.set_xticklabels(["N", "NE", "E", "SE", "S", "SO", "O", "NO"], fontsize=8.0, fontweight="bold")
    ax.set_ylim(0, rmax)
    step = 10 if rmax >= 26 else 5
    ax.set_yticks(np.arange(step, rmax + 0.1, step))
    ax.set_yticklabels([f"{int(v)}%" for v in np.arange(step, rmax + 0.1, step)], fontsize=7.0, color="#555555")
    ax.set_rlabel_position(67.5)
    ax.grid(True, color="#CCCCCC", lw=0.55)
    calm = df_sub["calm_pct"].iloc[0]
    ax.set_title(f"{title}\n(Calmas: {calm:.1f}%)", fontsize=9.2, pad=10)


# ==============================================================================
# FIG 06: Seasonal Wind Roses at Viru Viru (SLVR 24h)
# ==============================================================================
def fig06_wind_roses_seasonal():
    wr = pd.read_csv(PROC / "wind_roses_metar.csv")
    slvr = wr[wr["station"] == "viruviru"]

    fig, axes = plt.subplots(1, 4, figsize=(12.4, 3.7), subplot_kw={"projection": "polar"}, gridspec_kw={"wspace": 0.34})
    for ax, seas in zip(axes, ["DEF", "MAM", "JJA", "SON"]):
        draw_wind_rose(ax, slvr[slvr["period"] == seas], SEASONS_ES[seas], rmax=32.0)

    bin_labels = ["0.5–2 m/s", "2–4 m/s", "4–6 m/s", "6–9 m/s", "> 9 m/s"]
    bin_colors = ["#A9CCE3", "#5499C7", "#1F618D", "#E67E22", "#C0392B"]
    handles = [Patch(fc=c, ec="white", label=l) for c, l in zip(bin_colors, bin_labels)]
    fig.legend(handles=handles, loc="lower center", ncol=5, bbox_to_anchor=(0.5, -0.05), fontsize=8.5, title="Velocidad del viento (Viru Viru, 1985–2026, 24 h)", title_fontsize=8.8)
    fig.savefig(FIG_DIR / "fig06_rosas_viento_estacionales.png")
    plt.close(fig)
    print("  [ok] fig06_rosas_viento_estacionales.png")


# ==============================================================================
# FIG 07: Spatial Wind Roses Across 4 Eco-Regions (Annual)
# ==============================================================================
def fig07_wind_roses_spatial():
    wr = pd.read_csv(PROC / "wind_roses_metar.csv")
    specs = [
        ("trompillo", "El Trompillo\nLlanura (SLET)", 32.0),
        ("camiri", "Camiri\nChaco/Subandino (SLCA)", 18.0),
        ("concepcion", "Concepción\nChiquitanía (SLCP)", 22.0),
        ("puertosuarez", "Puerto Suárez\nPantanal (SLPS)", 18.0),
    ]
    fig, axes = plt.subplots(1, 4, figsize=(12.4, 3.8), subplot_kw={"projection": "polar"}, gridspec_kw={"wspace": 0.34})
    for ax, (k, ttl, rm) in zip(axes, specs):
        draw_wind_rose(ax, wr[(wr["station"] == k) & (wr["period"] == "Anual")], ttl, rmax=rm)

    bin_labels = ["0.5–2 m/s", "2–4 m/s", "4–6 m/s", "6–9 m/s", "> 9 m/s"]
    bin_colors = ["#A9CCE3", "#5499C7", "#1F618D", "#E67E22", "#C0392B"]
    handles = [Patch(fc=c, ec="white", label=l) for c, l in zip(bin_colors, bin_labels)]
    fig.legend(handles=handles, loc="lower center", ncol=5, bbox_to_anchor=(0.5, -0.05), fontsize=8.5, title="Velocidad del viento (régimen anual METAR, 1980–2026)", title_fontsize=8.8)
    fig.savefig(FIG_DIR / "fig07_rosas_viento_espacial.png")
    plt.close(fig)
    print("  [ok] fig07_rosas_viento_espacial.png")


# ==============================================================================
# FIG 08: Diurnal Cycle by Local Time (UTC-4) — SLVR 24h vs MERRA-2 & Eco-regions
# ==============================================================================
def fig08_diurnal_cycle():
    d_slvr = pd.read_csv(PROC / "diurnal_slvr_metar.csv")
    d_mer = pd.read_csv(PROC / "diurnal_merra2_ecoregions.csv")
    hrs = np.arange(24)

    fig, axes = plt.subplots(2, 2, figsize=(11.4, 7.2), gridspec_kw={"wspace": 0.25, "hspace": 0.30})

    # (a) Viru Viru: METAR vs MERRA-2 Temperature (DEF & JJA)
    ax = axes[0, 0]
    for seas, col, lbl in [("DEF", C_RED, "DEF (Verano)"), ("JJA", C_BLUE, "JJA (Invierno)")]:
        obs = d_slvr[d_slvr["period"] == seas].sort_values("hour_bot")
        mod = d_mer[(d_mer["station"] == "viruviru") & (d_mer["period"] == seas)].sort_values("hour_bot")
        ax.plot(hrs, obs["temp_c"], color=col, lw=2.2, marker="o", ms=3.2, label=f"METAR SLVR — {lbl}")
        ax.plot(hrs, mod["temp_c"], color=col, lw=1.7, ls="--", label=f"MERRA-2 — {lbl}")
    ax.set_ylim(16.0, 35.8)
    ax.set_ylabel("Temperatura (°C)")
    ax.set_title("(a) Temperatura diurna: Viru Viru (METAR vs MERRA-2)")
    ax.legend(loc="upper left", ncol=2, fontsize=7.1)

    # (b) Viru Viru: METAR vs MERRA-2 Wind Speed (DEF, JJA, SON)
    ax = axes[0, 1]
    for seas, col, lbl in [("DEF", C_BLUE, "DEF"), ("JJA", C_PURPLE, "JJA"), ("SON", C_RED, "SON")]:
        obs = d_slvr[d_slvr["period"] == seas].sort_values("hour_bot")
        mod = d_mer[(d_mer["station"] == "viruviru") & (d_mer["period"] == seas)].sort_values("hour_bot")
        ax.plot(hrs, obs["wspd_ms"], color=col, lw=2.1, marker="o", ms=3.0, label=f"METAR {lbl}")
        ax.plot(hrs, mod["wspd_ms"], color=col, lw=1.5, ls="--", alpha=0.85, label=f"MERRA-2 {lbl}")
    ax.set_ylim(2.3, 9.2)
    ax.set_ylabel("Velocidad del viento a 10 m (m/s)")
    ax.set_title("(b) Velocidad del viento diurna: Viru Viru")
    ax.legend(loc="upper left", ncol=3, fontsize=7.1)

    # (c) Eco-regions Diurnal Temperature (MERRA-2 Annual LST)
    ax = axes[1, 0]
    eco_cfg = [
        ("puertosuarez", "Puerto Suárez (Pantanal, 135 m)", C_RED),
        ("viruviru", "Viru Viru (Llanura, 373 m)", C_ORANGE),
        ("camiri", "Camiri (Chaco/Subandino, 810 m)", C_TEAL),
        ("vallegrande", "Vallegrande (Valles, 1998 m)", C_PURPLE),
    ]
    for k, lbl, col in eco_cfg:
        sub = d_mer[(d_mer["station"] == k) & (d_mer["period"] == "Anual")].sort_values("hour_bot")
        ax.plot(hrs, sub["temp_c"], color=col, lw=2.1, label=lbl)
    ax.set_ylim(11.5, 41.5)
    ax.set_ylabel("Temperatura (°C)")
    ax.set_title("(c) Temperatura diurna por ecorregión (MERRA-2)")
    ax.legend(loc="upper left", fontsize=7.4)

    # (d) Eco-regions Diurnal Relative Humidity (MERRA-2 Annual LST)
    ax = axes[1, 1]
    for k, lbl, col in eco_cfg:
        sub = d_mer[(d_mer["station"] == k) & (d_mer["period"] == "Anual")].sort_values("hour_bot")
        ax.plot(hrs, sub["relh_pct"], color=col, lw=2.1, label=lbl)
    ax.set_ylim(16, 98)
    ax.set_ylabel("Humedad relativa (%)")
    ax.set_title("(d) Humedad relativa diurna por ecorregión")
    ax.legend(loc="lower left", fontsize=7.4)

    for ax in axes.ravel():
        ax.set_xlim(0, 23)
        ax.set_xticks(range(0, 24, 3))
        ax.set_xticklabels([f"{h:02d}:00" for h in range(0, 24, 3)], fontsize=8.0)
        ax.set_xlabel("Hora local Bolivia (BOT, UTC−4)")
        ax.grid(True, alpha=0.55)

    fig.savefig(FIG_DIR / "fig08_ciclo_diurno_hora_local.png")
    plt.close(fig)
    print("  [ok] fig08_ciclo_diurno_hora_local.png")


# ==============================================================================
# FIG 09: Integrated ENOS Analysis: Extremes, Wind-SALLJ Modulation & 2026 Evolution
# ==============================================================================
def fig09_indices_and_enso():
    et = pd.read_csv(PROC / "etccdi_regional_annual.csv")
    et_tr = pd.read_csv(PROC / "etccdi_regional_trends.csv").set_index("index")
    enso = pd.read_csv(PROC / "enso_seasonal_senamhi.csv")
    ew = pd.read_csv(PROC / "enso_wind_slvr.csv").set_index("season")
    m26 = pd.read_csv(PROC / "monitoring_2026.csv")

    fig, axes = plt.subplots(2, 2, figsize=(11.6, 7.6), gridspec_kw={"wspace": 0.28, "hspace": 0.34})
    yrs = et["year"].values

    # (a) Thermal & Pluvial Extremes (SU35 and R20mm)
    ax = axes[0, 0]
    ax2 = ax.twinx()
    ax.bar(yrs, et["SU35"], color="#F5B041", alpha=0.68, width=0.72, label=f"SU35 (+{et_tr.loc['SU35','slope_dec']:.1f} d/déc., p<0.001)")
    res_su = stats.theilslopes(et["SU35"], yrs)
    ax.plot(yrs, res_su.intercept + res_su.slope * yrs, color="#B9770E", lw=1.8)
    ax2.plot(yrs, et["R20mm"], color=C_BLUE, lw=1.8, marker=".", ms=3.5, label=f"R20mm ({et_tr.loc['R20mm','slope_dec']:.2f} d/déc., p<0.001)")
    ax.set_ylabel("SU35: días con $T_{\\max} \\geq 35\\,^\\circ$C", color="#935116")
    ax2.set_ylabel("R20mm: días con lluvia ≥ 20 mm", color=C_BLUE)
    ax.set_xlabel("Año (1980–2025)")
    ax.set_title("(a) Extremos ETCCDI: SU35 y R20mm (1980–2025)")
    ax.set_ylim(0, 108)
    ax2.set_ylim(6, 33)
    ax.grid(True, alpha=0.45)
    h1, l1 = ax.get_legend_handles_labels()
    h2, l2 = ax2.get_legend_handles_labels()
    ax.legend(h1 + h2, l1 + l2, loc="upper left", fontsize=7.4)

    # (b) ENOS Modulation of Viru Viru Wind Regimes (NW-N SALLJ vs S-SE Surazos)
    ax = axes[0, 1]
    seas_order = ["DEF", "MAM", "JJA", "SON"]
    x = np.arange(4)
    w = 0.20
    ax.bar(x - 1.5*w, [ew.loc[s, "nw_en"] for s in seas_order], width=w, color=C_RED, alpha=0.88, label="SALLJ NO–N (El Niño)")
    ax.bar(x - 0.5*w, [ew.loc[s, "nw_ln"] for s in seas_order], width=w, color="#F1948A", alpha=0.88, hatch="//", edgecolor=C_RED, lw=0.5, label="SALLJ NO–N (La Niña)")
    ax.bar(x + 0.5*w, [ew.loc[s, "s_en"] for s in seas_order], width=w, color=C_BLUE, alpha=0.88, label="Surazos S–SE (El Niño)")
    ax.bar(x + 1.5*w, [ew.loc[s, "s_ln"] for s in seas_order], width=w, color="#85C1E9", alpha=0.88, hatch="//", edgecolor=C_BLUE, lw=0.5, label="Surazos S–SE (La Niña)")
    for i, s in enumerate(seas_order):
        if ew.loc[s, "p_nw"] < 0.01:
            ax.text(i - w, max(ew.loc[s, "nw_en"], ew.loc[s, "nw_ln"]) + 1.6, "**", ha="center", fontsize=9, fontweight="bold", color=C_RED)
        elif ew.loc[s, "p_nw"] < 0.05:
            ax.text(i - w, max(ew.loc[s, "nw_en"], ew.loc[s, "nw_ln"]) + 1.6, "*", ha="center", fontsize=9, fontweight="bold", color=C_RED)
        if ew.loc[s, "p_s"] < 0.01:
            ax.text(i + w, max(ew.loc[s, "s_en"], ew.loc[s, "s_ln"]) + 1.6, "**", ha="center", fontsize=9, fontweight="bold", color=C_BLUE)
    ax.set_xticks(x)
    ax.set_xticklabels(["DEF\n(Verano)", "MAM\n(Otoño)", "JJA\n(Invierno)", "SON\n(Primav.)"])
    ax.set_ylim(0, 86)
    ax.set_ylabel("Frecuencia horaria en Viru Viru (%)")
    ax.set_title("(b) Viento en Viru Viru según fase ENOS (1985–2026)")
    ax.grid(True, axis="y", alpha=0.5)
    ax.legend(loc="upper right", ncol=2, fontsize=6.9)

    # (c) ENSO ONI vs DEF Temperature Anomaly Scatter (1980-2026)
    ax = axes[1, 0]
    def_df = enso[enso["season"] == "DEF"]
    phase_c = {"El Niño": C_RED, "Neutro": C_GRAY, "La Niña": C_BLUE}
    for ph in ["El Niño", "Neutro", "La Niña"]:
        s = def_df[def_df["phase"] == ph]
        ax.scatter(s["oni"], s["tmean_anom"], c=phase_c[ph], s=42, alpha=0.85, edgecolors="white", lw=0.6, label=f"{ph} (n={len(s)})")
    lr = stats.linregress(def_df["oni"], def_df["tmean_anom"])
    xg = np.linspace(def_df["oni"].min() - 0.1, def_df["oni"].max() + 0.1, 60)
    ax.plot(xg, lr.intercept + lr.slope * xg, color="black", lw=1.8, label=f"r = +{lr.rvalue:.2f} (p = {lr.pvalue:.4f})")
    ax.axvline(0.5, color=C_RED, ls=":", lw=0.8, alpha=0.6)
    ax.axvline(-0.5, color=C_BLUE, ls=":", lw=0.8, alpha=0.6)
    ax.axhline(0, color="#666666", lw=0.7)
    for yr_hl, dx, dy in [(1998, 0.06, 0.03), (2016, 0.06, 0.03), (2024, 0.06, 0.03), (2026, -0.32, 0.08)]:
        r_hl = def_df[def_df["seas_year"] == yr_hl]
        if len(r_hl):
            col_a = C_RED if yr_hl != 2026 else C_DARK
            ax.annotate(str(yr_hl), (r_hl["oni"].iloc[0] + dx, r_hl["tmean_anom"].iloc[0] + dy), fontsize=7.5, fontweight="bold", color=col_a)
    ax.set_xlim(-2.0, 2.95)
    ax.set_xlabel("Índice Oceánico de El Niño — ONI (DEF, °C)")
    ax.set_ylabel("Anomalía $T_{\\mathrm{media}}$ DEF en Santa Cruz (°C)")
    ax.set_title("(c) Teleconexión ENOS–temperatura en verano (DEF, 1980–2026)")
    ax.grid(True, alpha=0.55)
    ax.legend(loc="upper left", fontsize=7.4)

    # (d) Live 2026 Monthly Evolution: ONI Surge + Santa Cruz Thermal Response
    ax = axes[1, 1]
    ax2 = ax.twinx()
    mos = m26["month"].values
    ax.bar(mos - 0.20, m26["sen_t_anom"], width=0.36, color=C_TEAL, alpha=0.85, label="SENAMHI 9 est. (Ene–Jun)")
    ax.bar(mos + 0.20, m26["merra_t_anom"], width=0.36, color="#E67E22", alpha=0.82, label="MERRA-2 SCZ (Ene–Nov)")
    ax.plot(mos, m26["slvr_t_anom"], color=C_DARK, lw=1.8, marker="o", ms=3.5, label="Viru Viru METAR (Ene–15 dic)")
    ax.axhline(0, color="#444444", lw=0.8)
    ax2.plot(mos, m26["oni"], color=C_RED, lw=2.2, ls="--", marker="s", ms=4.0, label="ONI 2026 (hasta SON: +2.73)")
    ax2.axhline(0.5, color=C_RED, ls=":", lw=0.8, alpha=0.6)
    ax.set_xticks(mos)
    ax.set_xticklabels([m[0] for m in MONTHS_ES], fontsize=8.0)
    ax.set_ylim(-2.1, 3.4)
    ax2.set_ylim(-1.2, 3.4)
    ax.set_xlabel("Mes de 2026")
    ax.set_ylabel("Anomalía de temperatura 2026 (°C)")
    ax2.set_ylabel("Índice ONI (°C)", color=C_RED)
    ax.set_title("(d) Seguimiento mensual 2026 y desarrollo de El Niño")
    ax.grid(True, alpha=0.45)
    h1, l1 = ax.get_legend_handles_labels()
    h2, l2 = ax2.get_legend_handles_labels()
    ax.legend(h1 + h2, l1 + l2, loc="upper left", fontsize=6.9)

    fig.savefig(FIG_DIR / "fig09_indices_climaticos_enos.png")
    plt.close(fig)
    print("  [ok] fig09_indices_climaticos_enos.png")


# ==============================================================================
# FIG 10: Station vs MERRA-2 Reanalysis Validation
# ==============================================================================
def fig10_validation():
    sen_m = pd.read_csv(PROC / "senamhi_monthly.csv")
    mer_m = pd.read_csv(PROC / "merra2_stations_monthly.csv")
    val = pd.read_csv(PROC / "validation_station_vs_merra2.csv")
    mg = sen_m.merge(mer_m, on=["station", "year", "month"], how="inner")

    fig, axes = plt.subplots(1, 3, figsize=(12.2, 4.1), gridspec_kw={"wspace": 0.28})

    # (a) Monthly Tmean Scatter (9 SENAMHI stations)
    ax = axes[0]
    ok_t = mg[["tmean", "m_tmean"]].dropna()
    ax.hexbin(ok_t["tmean"], ok_t["m_tmean"], gridsize=34, cmap="YlOrRd", mincnt=1, bins="log")
    ax.plot([13, 33], [13, 33], "k--", lw=1.3, label="Línea 1:1")
    r_all = np.corrcoef(ok_t["tmean"], ok_t["m_tmean"])[0, 1]
    b_all = (ok_t["m_tmean"] - ok_t["tmean"]).mean()
    rmse_all = np.sqrt(((ok_t["m_tmean"] - ok_t["tmean"]) ** 2).mean())
    ax.text(0.05, 0.94, f"n = {len(ok_t):,} meses\nr = {r_all:.3f}\nSesgo = {b_all:+.2f} °C\nRMSE = {rmse_all:.2f} °C",
            transform=ax.transAxes, va="top", fontsize=8.0,
            bbox=dict(boxstyle="round,pad=0.25", fc="white", ec="#CCCCCC", alpha=0.92))
    ax.set_xlim(13.5, 32.5)
    ax.set_ylim(13.5, 32.5)
    ax.set_xlabel("Estaciones SENAMHI — $T_{\\mathrm{media}}$ (°C)")
    ax.set_ylabel("MERRA-2 — $T_{\\mathrm{media}}$ (°C)")
    ax.set_title("(a) Validación mensual: temperatura")
    ax.grid(True, alpha=0.45)

    # (b) Monthly Precipitation Scatter (9 SENAMHI stations)
    ax = axes[1]
    ok_p = mg[["prcp", "m_prcp"]].dropna()
    ax.hexbin(ok_p["prcp"], ok_p["m_prcp"], gridsize=34, cmap="YlGnBu", mincnt=1, bins="log")
    ax.plot([0, 480], [0, 480], "k--", lw=1.3)
    rp_all = np.corrcoef(ok_p["prcp"], ok_p["m_prcp"])[0, 1]
    bp_all = (ok_p["m_prcp"] - ok_p["prcp"]).mean()
    rmsep_all = np.sqrt(((ok_p["m_prcp"] - ok_p["prcp"]) ** 2).mean())
    ax.text(0.05, 0.94, f"n = {len(ok_p):,} meses\nr = {rp_all:.3f}\nSesgo = {bp_all:+.1f} mm/mes\nRMSE = {rmsep_all:.1f} mm/mes",
            transform=ax.transAxes, va="top", fontsize=8.0,
            bbox=dict(boxstyle="round,pad=0.25", fc="white", ec="#CCCCCC", alpha=0.92))
    ax.set_xlim(0, 450)
    ax.set_ylim(0, 450)
    ax.set_xlabel("Estaciones SENAMHI — Precipitación (mm/mes)")
    ax.set_ylabel("MERRA-2 — Precipitación (mm/mes)")
    ax.set_title("(b) Validación mensual: precipitación")
    ax.grid(True, alpha=0.45)

    # (c) Station-by-station correlation scorecard
    ax = axes[2]
    v_sen = val[val["obs_source"] == "SENAMHI"].sort_values("r_tmean")
    y = np.arange(len(v_sen))
    h = 0.28
    ax.barh(y + h, v_sen["r_tmean"], height=h, color=C_RED, alpha=0.85, label="$r$ ($T_{\\mathrm{media}}$ mensual)")
    ax.barh(y, v_sen["r_tmean_anom"], height=h, color=C_ORANGE, alpha=0.85, label="$r$ (Anomalías $T$)")
    ax.barh(y - h, v_sen["r_prcp"], height=h, color=C_BLUE, alpha=0.85, label="$r$ (Precipitación)")
    ax.set_yticks(y)
    short_names = [n.replace(" de Velasco", "").replace(" de Chiquitos", "").replace("Puerto Suárez", "Pto. Suárez") for n in v_sen["name"]]
    ax.set_yticklabels(short_names, fontsize=7.8)
    ax.set_xlim(0.55, 1.0)
    ax.set_xlabel("Coeficiente de correlación de Pearson ($r$)")
    ax.set_title("(c) Desempeño de MERRA-2 por estación")
    ax.grid(True, axis="x", alpha=0.55)
    ax.legend(loc="upper center", bbox_to_anchor=(0.45, -0.18), ncol=3, fontsize=7.2)

    fig.savefig(FIG_DIR / "fig10_validacion_reanalisis.png")
    plt.close(fig)
    print("  [ok] fig10_validacion_reanalisis.png")


def main():
    print("Generating 10 Spanish climatology figures...")
    fig01_study_area()
    fig02_spatial_maps()
    fig03_climographs()
    fig04_interannual_anomalies()
    fig05_distributions()
    fig06_wind_roses_seasonal()
    fig07_wind_roses_spatial()
    fig08_diurnal_cycle()
    fig09_indices_and_enso()
    fig10_validation()
    print("All 10 figures generated successfully in outputs/figures/!")


if __name__ == "__main__":
    main()
