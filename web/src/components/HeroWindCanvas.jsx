import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';

/**
 * Animated atmospheric streamline & topographic silhouette canvas for the Hero,
 * driven directly by the real GeoBolivia Santa Cruz polygon and MERRA-2 10m wind vectors.
 */
export default function HeroWindCanvas({ geo, merraGrid }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId = 0;

    const sczFeature = geo.bolivia.features.find((f) =>
      f.properties.name.toLowerCase().includes('santa cruz')
    );

    // Bilinear/IDW wind velocity lookup from real MERRA-2 grid
    const pts = merraGrid.map((c) => ({ lon: c.lon, lat: c.lat, u: c.u_91_20, v: c.v_91_20 }));
    const sampleWind = (lon, lat) => {
      let su = 0, sv = 0, sw = 0;
      for (let i = 0; i < pts.length; i++) {
        const dx = lon - pts[i].lon;
        const dy = lat - pts[i].lat;
        const d2 = dx * dx + dy * dy + 0.08;
        const w = 1 / (d2 * d2);
        su += pts[i].u * w;
        sv += pts[i].v * w;
        sw += w;
      }
      return [su / sw, sv / sw];
    };

    const particles = [];
    const N = 135;

    let width = 0;
    let height = 0;
    let projection = null;

    const resetParticle = (p) => {
      p.lon = -64.7 + Math.random() * 7.5;
      p.lat = -13.4 - Math.random() * 7.0;
      p.age = Math.floor(Math.random() * 80);
      p.maxAge = 90 + Math.floor(Math.random() * 90);
      p.warm = Math.random() < 0.72; // ~72% SALLJ terracotta, ~28% sky flow
      p.trail = [];
    };

    for (let i = 0; i < N; i++) {
      const p = {};
      resetParticle(p);
      particles.push(p);
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Fit Santa Cruz cleanly on the right side of the hero on desktop
      const padLeft = width > 960 ? width * 0.48 : width * 0.08;
      const padRight = width * 0.05;
      const padY = height * 0.1;
      projection = d3.geoMercator().fitExtent(
        [
          [padLeft, padY],
          [width - padRight, height - padY],
        ],
        sczFeature
      );
    };

    resize();
    window.addEventListener('resize', resize);

    const drawStaticBackdrop = () => {
      ctx.clearRect(0, 0, width, height);
      if (!projection || !sczFeature) return;
      const pathGen = d3.geoPath(projection, ctx);

      // Subtle neighboring Bolivia silhouette
      ctx.save();
      ctx.beginPath();
      pathGen(geo.bolivia);
      ctx.strokeStyle = 'rgba(194, 192, 182, 0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Santa Cruz soft ivory-oat fill + delicate elevation contour rings
      ctx.beginPath();
      pathGen(sczFeature);
      const grad = ctx.createLinearGradient(width * 0.5, 0, width, height);
      grad.addColorStop(0, 'rgba(227, 218, 204, 0.36)');
      grad.addColorStop(1, 'rgba(240, 238, 230, 0.18)');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(115, 114, 108, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Subtle MERRA-2 grid dots
      ctx.fillStyle = 'rgba(94, 93, 89, 0.18)';
      for (let i = 0; i < pts.length; i++) {
        const xy = projection([pts[i].lon, pts[i].lat]);
        if (!xy) continue;
        ctx.beginPath();
        ctx.arc(xy[0], xy[1], 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const tick = () => {
      drawStaticBackdrop();

      if (projection) {
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          const [u, v] = sampleWind(p.lon, p.lat);
          // Meteorological (u east, v north) -> advance slowly in degrees
          p.lon += u * 0.014;
          p.lat += v * 0.014;
          p.age += 1;

          const xy = projection([p.lon, p.lat]);
          if (xy) {
            p.trail.push(xy);
            if (p.trail.length > 18) p.trail.shift();
          }

          if (p.trail.length > 1) {
            const lifeFade = Math.sin((p.age / p.maxAge) * Math.PI);
            ctx.beginPath();
            ctx.moveTo(p.trail[0][0], p.trail[0][1]);
            for (let k = 1; k < p.trail.length; k++) {
              ctx.lineTo(p.trail[k][0], p.trail[k][1]);
            }
            ctx.strokeStyle = p.warm
              ? `rgba(217, 119, 87, ${(0.34 * lifeFade).toFixed(3)})`
              : `rgba(106, 155, 204, ${(0.30 * lifeFade).toFixed(3)})`;
            ctx.lineWidth = 1.55;
            ctx.lineCap = 'round';
            ctx.stroke();
          }

          if (
            p.age >= p.maxAge ||
            p.lon < -65.2 ||
            p.lon > -57.0 ||
            p.lat > -13.0 ||
            p.lat < -21.0
          ) {
            resetParticle(p);
          }
        }
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [geo, merraGrid]);

  return <canvas ref={canvasRef} className="hero-canvas-bg" aria-hidden="true" />;
}
