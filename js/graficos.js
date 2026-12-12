/* =====================================================================
 * graficos.js — Gráficos SVG simples, sin librerías externas
 * ===================================================================== */
const Graficos = (function () {
  const COLORES = ["#1f6fb2", "#d1495b", "#2a9d8f", "#e09f3e", "#6c4ab6", "#3d405b", "#8ab17d", "#bc6c25", "#457b9d", "#e76f51"];
  const NS = "http://www.w3.org/2000/svg";

  function niceTicks(min, max, n = 5) {
    if (min === max) { max = min + 1; }
    const span = max - min, step0 = span / n;
    const mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const step = [1, 2, 2.5, 5, 10].map(f => f * mag).find(s => s >= step0) || step0;
    const t = [];
    for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) t.push(+v.toFixed(10));
    return t;
  }
  const fmt = v => (Math.abs(v) >= 1000 ? v.toFixed(0) : +v.toPrecision(4)).toString().replace(".", ",");

  /**
   * opts = { titulo, xlabel, ylabel, series: [{nombre, pts: [[x,y],...], color, dash, marcadores, paso}],
   *          xmin, xmax, ymin, ymax, ancho, alto, vlineas: [{x, texto, color}] }
   */
  function lineas(opts) {
    const conNombre = opts.series.filter(s => s.nombre);
    const filasLeyenda = Math.ceil(conNombre.length / 2);
    const W = opts.ancho || 520, H = (opts.alto || 330) + filasLeyenda * 15;
    const m = { l: 62, r: 16, t: 34, b: 46 + filasLeyenda * 15 };
    const all = opts.series.flatMap(s => s.paso ? s.pts.flatMap(p => [[p[0], p[1]], [p[0], p[2]]]) : s.pts);
    let xmin = opts.xmin ?? Math.min(...all.map(p => p[0]));
    let xmax = opts.xmax ?? Math.max(...all.map(p => p[0]));
    let ymin = opts.ymin ?? Math.min(0, ...all.map(p => p[1]));
    let ymax = opts.ymax ?? Math.max(...all.map(p => p[1])) * 1.04;
    if (xmin === xmax) { xmin -= 1; xmax += 1; }
    if (ymin === ymax) { ymin -= 1; ymax += 1; }
    const xt = niceTicks(xmin, xmax), yt = niceTicks(ymin, ymax);
    xmin = Math.min(xmin, xt[0]); xmax = Math.max(xmax, xt[xt.length - 1]);
    ymin = Math.min(ymin, yt[0]); ymax = Math.max(ymax, yt[yt.length - 1]);
    const X = x => m.l + (x - xmin) / (xmax - xmin) * (W - m.l - m.r);
    const Y = y => H - m.b - (y - ymin) / (ymax - ymin) * (H - m.t - m.b);

    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("class", "grafico");
    const el = (tag, attrs, txt) => {
      const e = document.createElementNS(NS, tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      if (txt !== undefined) e.textContent = txt;
      svg.appendChild(e); return e;
    };
    el("text", { x: W / 2, y: 18, "text-anchor": "middle", class: "g-titulo" }, opts.titulo || "");
    xt.forEach(v => { el("line", { x1: X(v), x2: X(v), y1: m.t, y2: H - m.b, class: "g-grid" }); el("text", { x: X(v), y: H - m.b + 16, "text-anchor": "middle", class: "g-tick" }, fmt(v)); });
    yt.forEach(v => { el("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: "g-grid" }); el("text", { x: m.l - 6, y: Y(v) + 4, "text-anchor": "end", class: "g-tick" }, fmt(v)); });
    el("line", { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, class: "g-eje" });
    el("line", { x1: m.l, x2: m.l, y1: m.t, y2: H - m.b, class: "g-eje" });
    if (xmin < 0 && xmax > 0) el("line", { x1: X(0), x2: X(0), y1: m.t, y2: H - m.b, class: "g-eje" });
    el("text", { x: (W + m.l) / 2, y: H - m.b + 34, "text-anchor": "middle", class: "g-label" }, opts.xlabel || "");
    el("text", { x: 14, y: (H - m.b + m.t) / 2, "text-anchor": "middle", transform: `rotate(-90 14 ${(H - m.b + m.t) / 2})`, class: "g-label" }, opts.ylabel || "");

    (opts.vlineas || []).forEach(v => {
      if (v.x < xmin || v.x > xmax) return;
      el("line", { x1: X(v.x), x2: X(v.x), y1: m.t, y2: H - m.b, stroke: v.color || "#999", "stroke-dasharray": "3 3", "stroke-width": 1 });
      if (v.texto) el("text", { x: X(v.x) + 3, y: m.t + 10, class: "g-tick", fill: v.color || "#666" }, v.texto);
    });

    opts.series.forEach((s, i) => {
      const color = s.color || COLORES[i % COLORES.length];
      let pts = s.pts;
      if (s.paso) { // escalera vertical (perfil de corte): valor constante dentro de cada entrepiso
        pts = [];
        s.pts.forEach(p => { pts.push([p[0], p[1]], [p[0], p[2]]); });
      }
      el("polyline", { points: pts.map(p => `${X(p[0])},${Y(p[1])}`).join(" "), fill: "none", stroke: color, "stroke-width": 2, "stroke-dasharray": s.dash || "" });
      if (s.marcadores) s.pts.forEach(p => {
        const c = el("circle", { cx: X(p[0]), cy: Y(p[1]), r: 3.5, fill: color });
        if (p[2] !== undefined && typeof p[2] === "string") c.appendChild(Object.assign(document.createElementNS(NS, "title"), { textContent: p[2] }));
      });
    });
    // leyenda (debajo del gráfico, dos columnas)
    let k = 0;
    opts.series.forEach((s, i) => {
      if (!s.nombre) return;
      const color = s.color || COLORES[i % COLORES.length];
      const x0 = m.l + (k % 2) * (W - m.l - m.r) / 2, y0 = H - m.b + 50 + Math.floor(k / 2) * 15;
      el("line", { x1: x0, x2: x0 + 22, y1: y0, y2: y0, stroke: color, "stroke-width": 2.5, "stroke-dasharray": s.dash || "" });
      el("text", { x: x0 + 28, y: y0 + 4, class: "g-leyenda" }, s.nombre);
      k++;
    });
    return svg;
  }
  return { lineas, COLORES };
})();
