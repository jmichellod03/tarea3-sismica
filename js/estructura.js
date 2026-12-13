/* =====================================================================
 * estructura.js — Dibujo SVG del marco plano analizado
 *   dibujar(datos, deformada)
 *     datos: { N, h[], n[], m[], b, d (cm) }
 *     deformada (opcional): { u: [N valores], texto } -> se dibuja escalada
 * ===================================================================== */
const Estructura = (function () {
  const NS = "http://www.w3.org/2000/svg";
  const fmt = (x, d = 2) => Number(x).toLocaleString("es-CL", { maximumFractionDigits: d });

  function dibujar(datos, deformada) {
    const N = datos.N;
    const ok = v => Array.isArray(v) && v.length === N && v.every(x => x > 0);
    const svg = document.createElementNS(NS, "svg");
    const el = (tag, attrs, txt) => {
      const e = document.createElementNS(NS, tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      if (txt !== undefined) e.textContent = txt;
      svg.appendChild(e); return e;
    };
    if (!(N >= 1 && N <= 50) || !ok(datos.h) || !ok(datos.n)) {
      svg.setAttribute("viewBox", "0 0 300 120");
      el("text", { x: 150, y: 60, "text-anchor": "middle", class: "est-vacio" }, "Complete N, alturas y columnas");
      return svg;
    }
    const H = datos.h.reduce((s, x) => s + x, 0);
    const W = 300, mIzq = 62, mDer = 74, mSup = 36, mInf = 30;
    const anchoMarco = W - mIzq - mDer;
    const altoUtil = Math.max(380, Math.min(620, 46 * N + 200));
    const esc = (altoUtil) / H;                        // px por metro
    const Ht = altoUtil + mSup + mInf;
    svg.setAttribute("viewBox", `0 0 ${W} ${Ht}`);
    const y = z => mSup + altoUtil - z * esc;            // cota [m] -> px
    const cotas = [0]; datos.h.forEach((h, i) => cotas.push(cotas[i] + h));

    // Deformada: desplazamiento máximo = 22 % del ancho del marco
    let du = null;
    if (deformada && Array.isArray(deformada.u) && deformada.u.length === N) {
      const umax = Math.max(...deformada.u.map(Math.abs)) || 1;
      du = [0, ...deformada.u.map(u => u / umax * anchoMarco * 0.22)];
    }

    // Suelo empotrado
    const yb = y(0);
    el("line", { x1: mIzq - 14, x2: mIzq + anchoMarco + 14, y1: yb, y2: yb, class: "est-suelo" });
    for (let x = mIzq - 12; x < mIzq + anchoMarco + 14; x += 9)
      el("line", { x1: x, y1: yb + 1, x2: x - 7, y2: yb + 9, class: "est-hatch" });

    // Grosor de columna según la dimensión d (en la dirección del sismo)
    const gc = Math.max(2.5, Math.min(7, (datos.d || 50) / 12));

    for (let i = 1; i <= N; i++) {
      const n = Math.round(datos.n[i - 1]), y0 = y(cotas[i - 1]), y1 = y(cotas[i]);
      const xs = n === 1 ? [mIzq + anchoMarco / 2] : Array.from({ length: n }, (_, k) => mIzq + k * anchoMarco / (n - 1));
      // columnas sin deformar
      xs.forEach(x => el("line", { x1: x, x2: x, y1: y0, y2: y1, class: "est-col", "stroke-width": gc }));
      // columnas deformadas (doble curvatura: tangentes verticales en ambos extremos)
      if (du) xs.forEach(x => {
        const a = x + du[i - 1], b = x + du[i], ym = (y0 + y1) / 2;
        el("path", { d: `M ${a} ${y0} C ${a} ${ym}, ${b} ${ym}, ${b} ${y1}`, class: "est-def" });
      });
      // losa / viga rígida
      el("line", { x1: mIzq - 6, x2: mIzq + anchoMarco + 6, y1: y1, y2: y1, class: "est-losa" });
      if (du) el("line", { x1: mIzq - 6 + du[i], x2: mIzq + anchoMarco + 6 + du[i], y1: y1, y2: y1, class: "est-losa-def" });
      // masa concentrada
      const xm = mIzq + anchoMarco + 6 + (du ? du[i] : 0);
      el("circle", { cx: mIzq + anchoMarco + 18, cy: y1, r: 5, class: "est-masa" });
      if (datos.m && datos.m[i - 1] > 0) el("text", { x: mIzq + anchoMarco + 27, y: y1 + 4, class: "est-txt" }, `m${sub(i)}=${fmt(datos.m[i - 1], 1)} t`);
      // número de piso y n
      el("text", { x: mIzq + 4, y: (y0 + y1) / 2 + 4, class: "est-piso" }, `P${i}`);
      el("text", { x: mIzq + anchoMarco - 4, y: (y0 + y1) / 2 + 4, "text-anchor": "end", class: "est-n" }, `n=${n}`);
      // cota de altura (izquierda)
      const xc = mIzq - 26;
      el("line", { x1: xc, x2: xc, y1: y0 - 2, y2: y1 + 2, class: "est-cota" });
      el("line", { x1: xc - 4, x2: xc + 4, y1: y1, y2: y1, class: "est-cota" });
      el("text", { x: xc - 4, y: (y0 + y1) / 2 + 3, "text-anchor": "end", class: "est-txt" }, `${fmt(datos.h[i - 1], 2)}`);
      if (du && deformada.etiquetas) el("text", { x: mIzq + 14 + Math.max(0, du[i]), y: y1 - 6, class: "est-def-txt" }, deformada.etiquetas[i - 1]);
    }
    el("line", { x1: mIzq - 30, x2: mIzq - 22, y1: yb, y2: yb, class: "est-cota" });
    el("text", { x: mIzq - 26, y: mSup - 10, "text-anchor": "middle", class: "est-txt" }, "h [m]");
    el("text", { x: W / 2, y: Ht - 8, "text-anchor": "middle", class: "est-txt" }, `H = ${fmt(H, 2)} m`);
    if (du && deformada.texto) el("text", { x: W / 2, y: 12, "text-anchor": "middle", class: "est-def-txt" }, deformada.texto);
    return svg;
  }
  const sub = i => String(i).split("").map(c => "₀₁₂₃₄₅₆₇₈₉"[+c]).join("");
  return { dibujar };
})();
