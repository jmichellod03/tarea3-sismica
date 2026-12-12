/* =====================================================================
 * ui.js — Formulario, tablas, gráficos, exportación CSV y memoria de cálculo
 * ===================================================================== */
(function () {
  const $ = s => document.querySelector(s);
  const TABLAS = [];          // registro de tablas para exportar a CSV
  let ULTIMO = null;          // último resultado

  /* ---------------- formato numérico (coma decimal) ---------------- */
  const f = (x, d = 3) => (x === null || x === undefined || Number.isNaN(x)) ? "–" :
    Number(x).toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d });
  const fe = (x, d = 4) => { // notación científica legible
    if (x === 0) return "0";
    const a = Math.abs(x);
    return (a >= 1e5 || a < 1e-3) ? x.toExponential(d).replace(".", ",") : f(x, d);
  };
  const csvNum = x => (typeof x === "number") ? String(+x.toPrecision(10)).replace(".", ",") : String(x ?? "");

  /* ---------------- lectura de vectores ---------------- */
  function leerNumero(s) {
    s = String(s).trim().replace(",", ".");
    if (s === "") return NaN;
    return Number(s);
  }
  function leerVector(txt) {
    const out = [];
    String(txt).trim().split(/[\s;]+/).filter(Boolean).forEach(tok => {
      const mm = tok.match(/^(.+)\*(\d+)$/);
      if (mm) { const v = leerNumero(mm[1]); for (let i = 0; i < +mm[2]; i++) out.push(v); }
      else out.push(leerNumero(tok));
    });
    return out;
  }

  function leerFormulario() {
    const N = Number($("#N").value);
    const nm = $("#nModos").value.trim();
    return {
      N, grado: $("#grado").value.trim().toUpperCase(),
      a: leerNumero($("#a").value), beta: leerNumero($("#beta").value || "1"),
      h: leerVector($("#h").value), n: leerVector($("#n").value), m: leerVector($("#m").value),
      suelo: $("#suelo").value, zona: Number($("#zona").value), categoria: $("#categoria").value,
      normas: [...document.querySelectorAll("input[name=norma]:checked")].map(x => x.value),
      nModos: nm === "" ? N : Number(nm),
      factorTag: leerNumero($("#factorTag").value || "1.5")
    };
  }

  /* ---------------- utilidades de DOM ---------------- */
  function h(tag, attrs = {}, ...hijos) {
    const e = document.createElement(tag);
    for (const k in attrs) {
      if (k === "html") e.innerHTML = attrs[k];
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    }
    hijos.flat().forEach(c => c !== null && c !== undefined && e.append(c instanceof Node ? c : document.createTextNode(c)));
    return e;
  }
  /** Tabla con registro para CSV. filas = arrays con números (se formatean con fmts) */
  function tabla(titulo, encabezados, filas, fmts, opciones = {}) {
    TABLAS.push({ titulo, encabezados, filas });
    const id = TABLAS.length - 1;
    const t = h("table", { class: "tabla" + (opciones.clase ? " " + opciones.clase : "") });
    t.append(h("thead", {}, h("tr", {}, encabezados.map(x => h("th", { html: x })))));
    const tb = h("tbody");
    filas.forEach((r, i) => {
      const tr = h("tr", opciones.claseFila ? { class: opciones.claseFila(r, i) || "" } : {});
      r.forEach((v, j) => tr.append(h("td", typeof v === "number" ? {} : { class: "txt" }, typeof v === "number" ? (fmts && fmts[j] ? fmts[j](v) : f(v)) : String(v))));
      tb.append(tr);
    });
    t.append(tb);
    const btn = h("button", { type: "button", class: "csv", onclick: () => descargarCSV([TABLAS[id]], nombreArchivo(titulo)) }, "CSV");
    return h("div", { class: "bloque-tabla" }, h("div", { class: "titulo-tabla" }, h("h4", { html: titulo }), btn), h("div", { class: "scroll" }, t));
  }
  const limpiarHTML = s => String(s).replace(/<sub>(.*?)<\/sub>/g, "$1").replace(/<sup>(.*?)<\/sup>/g, "^$1").replace(/<[^>]+>/g, "");
  const nombreArchivo = s => limpiarHTML(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w]+/g, "_").replace(/^_|_$/g, "").slice(0, 60) + ".csv";
  function descargarCSV(tablas, nombre) {
    const lineas = [];
    tablas.forEach(t => {
      lineas.push(limpiarHTML(t.titulo));
      lineas.push(t.encabezados.map(limpiarHTML).join(";"));
      t.filas.forEach(r => lineas.push(r.map(csvNum).join(";")));
      lineas.push("");
    });
    const blob = new Blob(["﻿" + lineas.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = h("a", { href: URL.createObjectURL(blob), download: nombre });
    document.body.append(a); a.click(); a.remove();
  }

  /* ---------------- render principal ---------------- */
  function render(r) {
    TABLAS.length = 0;
    const cont = $("#resultados"); cont.innerHTML = "";
    const d = r.datos, p = r.prop, mo = r.mod, N = d.N;
    const pisos = [...Array(N).keys()].map(i => i + 1);

    /* a) Propiedades */
    const sa = h("section", { id: "sec-prop", class: "card" }, h("h2", {}, "a) Propiedades del modelo"));
    sa.append(tabla("Propiedades generales", ["Propiedad", "Valor", "Unidad"], [
      ["Grado del hormigón", d.grado, "–"],
      ["f'c", p.fc, "MPa"],
      ["E<sub>c</sub> = 4700√f'c", p.EcMPa, "MPa"],
      ["Lado de columna a", d.a, "cm"],
      ["β (inercia efectiva)", d.beta, "–"],
      ["I = β a⁴/12", p.I, "m⁴"],
      ["Masa total Σm<sub>i</sub>", p.masaTotal, "t"],
      ["Peso sísmico P = Σm<sub>i</sub>·g", p.P, "kN"],
      ["Altura total H", p.H[N - 1], "m"]
    ], [null, x => fe(x, 4), null]));
    sa.append(tabla("Rigidez lateral por piso  k<sub>i</sub> = n<sub>i</sub>·12E<sub>c</sub>I/h<sub>i</sub>³",
      ["Piso", "h<sub>i</sub> [m]", "Cota H<sub>i</sub> [m]", "n<sub>i</sub> [–]", "m<sub>i</sub> [t]", "k<sub>i</sub> [kN/m]"],
      pisos.map(i => [i, d.h[i - 1], p.H[i - 1], d.n[i - 1], d.m[i - 1], p.k[i - 1]]),
      [x => f(x, 0), x => f(x, 2), x => f(x, 2), x => f(x, 0), x => f(x, 2), x => f(x, 1)]));
    const matriz = (titulo, A, u) => tabla(titulo, ["", ...pisos.map(j => "GDL " + j)], A.map((row, i) => ["GDL " + (i + 1), ...row]), [null, ...pisos.map(() => x => f(x, u))], { clase: "matriz" });
    sa.append(matriz("Matriz de masa M [t]", p.M, 2));
    sa.append(matriz("Matriz de rigidez K [kN/m]", p.K, 1));
    cont.append(sa);

    /* b) Análisis modal */
    const sb = h("section", { id: "sec-modal", class: "card" }, h("h2", {}, "b) Análisis modal"));
    const nM = d.nModos;
    if (mo.pctAcum[nM - 1] < 90) sb.append(h("div", { class: "alerta" }, `⚠ Los ${nM} modo(s) considerados suman solo ${f(mo.pctAcum[nM - 1], 1)} % de la masa total (< 90 %). Considere más modos.`));
    else sb.append(h("div", { class: "ok" }, `✔ Los ${nM} modo(s) considerados suman ${f(mo.pctAcum[nM - 1], 1)} % de la masa total (≥ 90 %).`));
    sb.append(tabla("Frecuencias, períodos y participación modal",
      ["Modo", "ω<sub>n</sub> [rad/s]", "f<sub>n</sub> [Hz]", "T<sub>n</sub> [s]", "Γ<sub>n</sub> [t^0.5]", "M*<sub>n</sub> = Γ<sub>n</sub>² [t]", "M*<sub>n</sub>/Σm [%]", "Acumulado [%]", "¿Considerado?"],
      pisos.map(n => [n, mo.w[n - 1], mo.f[n - 1], mo.T[n - 1], mo.Gamma[n - 1], mo.Mstar[n - 1], mo.pct[n - 1], mo.pctAcum[n - 1], n <= nM ? "sí" : "no"]),
      [x => f(x, 0), x => f(x, 3), x => f(x, 3), x => f(x, 4), x => f(x, 4), x => f(x, 3), x => f(x, 2), x => f(x, 2)],
      { claseFila: (row, i) => i === mo.nMax ? "destacada" : "" }));
    sb.append(h("p", { html: `<b>T* = ${f(mo.Tast, 4)} s</b> (modo ${mo.nMax + 1}, el de mayor masa traslacional equivalente).` }));
    sb.append(tabla("Matriz modal normalizada Φ (Φᵀ M Φ = I) [1/√t]", ["Piso", ...pisos.map(n => "φ<sub>" + n + "</sub>")],
      pisos.map(i => [i, ...mo.Phi[i - 1]]), [x => f(x, 0), ...pisos.map(() => x => f(x, 5))], { clase: "matriz" }));
    // Comprobaciones internas
    const ck = mo.checks;
    sb.append(h("h3", {}, "Comprobaciones internas"));
    sb.append(tabla("Comprobaciones internas del análisis modal", ["Comprobación", "Resultado", "Error máximo", "Estado"], [
      ["Φᵀ M Φ = I", "ver matriz", ck.errMPhi, ck.errMPhi < 1e-8 ? "✔ cumple" : "✘ revisar"],
      ["Φᵀ K Φ = Ω² (diagonal con ω²)", "ver matriz", ck.errKPhi, ck.errKPhi < 1e-8 ? "✔ cumple" : "✘ revisar"],
      ["Σ M*n = Σ mi", `${f(ck.sumMstar, 4)} t vs ${f(ck.masaTotal, 4)} t`, ck.errMasa, ck.errMasa < 1e-8 ? "✔ cumple" : "✘ revisar"]
    ], [null, null, x => x.toExponential(2).replace(".", ","), null]));
    sb.append(matriz("Φᵀ M Φ [–]", ck.PMP, 6));
    sb.append(matriz("Φᵀ K Φ [rad²/s²]  (diagonal = ω<sub>n</sub>²)", ck.PKP, 3));
    if (N === 2 && d.h[0] === d.h[1] && d.n[0] === d.n[1] && d.m[0] === d.m[1]) {
      const wk = Math.sqrt(p.k[0] / d.m[0]);
      sb.append(tabla("Caso analítico de 2 pisos: ω₁ = 0,618√(k/m), ω₂ = 1,618√(k/m)", ["", "Programa [rad/s]", "Fórmula [rad/s]", "Coef. exacto", "Dif. [%]"], [
        ["ω₁", mo.w[0], 0.618 * wk, mo.w[0] / wk, 100 * (mo.w[0] - 0.618 * wk) / (0.618 * wk)],
        ["ω₂", mo.w[1], 1.618 * wk, mo.w[1] / wk, 100 * (mo.w[1] - 1.618 * wk) / (1.618 * wk)]
      ], [null, x => f(x, 4), x => f(x, 4), x => f(x, 6), x => f(x, 4)]));
      sb.append(h("p", { class: "nota" }, "Los coeficientes exactos son √((3∓√5)/2) = 0,618034 y 1,618034; la diferencia viene solo del redondeo a 3 decimales."));
    }
    cont.append(sb);

    /* c) Parámetros espectrales */
    const sc = h("section", { id: "sec-esp", class: "card" }, h("h2", {}, "c) Parámetros espectrales por norma"));
    sc.append(tabla("Parámetros normativos del edificio", ["Parámetro", ...r.normas.map(x => x.nombre)], [
      ["Zona / A0 [g]", ...r.normas.map(x => `Zona ${d.zona} / ${f(x.ctx.A0, 2)}`)],
      ["Suelo", ...r.normas.map(x => x.ctx.suelo)],
      ["S", ...r.normas.map(x => x.ctx.S)],
      ["T0 [s]", ...r.normas.map(x => x.ctx.T0)],
      ["T' [s]", ...r.normas.map(x => x.ctx.Tp)],
      ["n", ...r.normas.map(x => x.ctx.n)],
      ["p", ...r.normas.map(x => x.ctx.p)],
      ["Categoría / I", ...r.normas.map(x => `${d.categoria} / ${f(x.ctx.I, 1)}`)],
      ["R", ...r.normas.map(x => x.R)],
      ["R0", ...r.normas.map(x => x.R0)],
      ["T* [s]", ...r.normas.map(() => mo.Tast)],
      ["R*", ...r.normas.map(x => x.ctx.Rast)]
    ], [null, ...r.normas.map(() => x => f(x, 3))]));
    r.normas.forEach(nr => {
      const cols = ["Modo", "T<sub>n</sub> [s]", "Forma " + nr.formaNombre + " [–]", "Sa elástico [g]", "Sa diseño [g]", "Sde elástico [cm]", "Sd diseño [cm]"];
      if (nr.id === "n2026") cols.splice(6, 0, "Cd* [–]");
      sc.append(tabla(`${nr.nombre}: espectro por modo (R* = ${f(nr.ctx.Rast, 3)})`, cols,
        nr.modos.map(m => {
          const row = [m.n, m.T, m.forma, m.SaE, m.Sa, m.SdeE * 100, m.Sd * 100];
          if (nr.id === "n2026") row.splice(6, 0, m.Cd);
          return row;
        }), [x => f(x, 0), x => f(x, 4), x => f(x, 4), x => f(x, 4), x => f(x, 4), x => f(x, 4), x => f(x, 4), x => f(x, 4)]));
    });
    sc.append(h("p", { class: "nota", html: "Sd de diseño: NCh433 Of.96 usa S<sub>d</sub> = (T<sub>n</sub>/2π)²·S<sub>a</sub>·g; D.S. 117 y NCh433:2026 usan S<sub>de</sub> evaluado con R*, es decir S<sub>d</sub> = S<sub>de</sub>·I/R*. Las fuerzas se calculan siempre con S<sub>a</sub> de diseño." }));
    cont.append(sc);

    /* d) Respuesta combinada SRSS */
    const sd = h("section", { id: "sec-resp", class: "card" }, h("h2", {}, "d) Respuesta combinada (SRSS)"));
    r.normas.forEach(nr => {
      const rs = nr.res;
      sd.append(h("h3", {}, nr.nombre));
      sd.append(tabla(`${nr.nombre}: respuesta por piso (SRSS, ${nr.nModos} modos, sin escalar)`,
        ["Piso", "Desplazamiento u<sub>i</sub> [cm]", "Deriva Δ<sub>i</sub> [cm]", "Δ<sub>i</sub>/h<sub>i</sub> [–]", "Fuerza lateral F<sub>i</sub> [kN]", "Corte V<sub>i</sub> [kN]"],
        pisos.map(i => [i, rs.u[i - 1] * 100, rs.drift[i - 1] * 100, rs.driftRel[i - 1], rs.F[i - 1], rs.V[i - 1]]),
        [x => f(x, 0), x => f(x, 4), x => f(x, 4), x => f(x, 6), x => f(x, 2), x => f(x, 2)]));
      sd.append(tabla(`${nr.nombre}: resultados globales`, ["Resultado", "SRSS", "ABSSUM (referencia)", "Unidad"], [
        ["Corte basal Q0", rs.Q0, rs.Q0abs, "kN"],
        ["Q0/P", rs.Q0 / p.P, rs.Q0abs / p.P, "–"],
        ["Momento volcante basal M0", rs.M0, "–", "kN·m"],
        ["Desplazamiento del techo", rs.techo * 100, rs.techoAbs * 100, "cm"]
      ], [null, x => f(x, 4), x => f(x, 4), null]));
    });
    sd.append(h("p", { class: "nota" }, "La deriva de cada piso se combina por SRSS de las derivas modales (no como diferencia de desplazamientos SRSS). F_i y V_i se combinan independientemente, por eso V_i ≠ ΣF."));
    cont.append(sd);

    /* e) Verificaciones */
    const se = h("section", { id: "sec-verif", class: "card" }, h("h2", {}, "e) Verificaciones normativas"));
    r.normas.forEach(nr => {
      const v = nr.verif, rs = nr.res;
      const caja = h("div", { class: "verif" }, h("h3", {}, nr.nombre));
      const clQmin = { of96: "NCh433 Of.96 6.3.7.1", ds117: "NCh433 Of.96 6.3.7.1 (supletoria)", n2026: "NCh433:2026 6.3.6.1" }[nr.id];
      const clQmax = { of96: "NCh433 Of.96 6.3.7.2 / Tabla 6.4", ds117: "NCh433 Of.96 6.3.7.2 / Tabla 6.4 (supletoria)", n2026: "NCh433:2026 6.3.6.2 / Tabla 9" }[nr.id];
      const clDer = { of96: "NCh433 Of.96 5.9.2", ds117: "NCh433 Of.96 5.9.2 (supletoria)", n2026: "NCh433:2026 5.9.2 / Tabla 5" }[nr.id];
      caja.append(tabla(`${nr.nombre}: corte basal`, ["Verificación", "Cláusula", "Valor [kN]", "Q/P [–]", "Resultado"], [
        ["Q0 (SRSS)", "—", rs.Q0, v.Q0P, ""],
        ["Qmin", clQmin, v.Qmin, v.QminP, v.cumpleQmin ? "✔ Q0 ≥ Qmin, no se escala" : `✘ Q0 < Qmin → escalar desplazamientos y fuerzas por ${f(v.fMin, 4)}`],
        ["Qmax = I·Cmax·P", clQmax, v.Qmax, v.QmaxP, v.cumpleQmax ? "✔ Q0 ≤ Qmax" : `Q0 > Qmax → se pueden reducir fuerzas por ${f(v.fMax, 4)} (no desplazamientos)`]
      ], [null, null, x => f(x, 2), x => f(x, 4), null]));
      caja.append(tabla(`${nr.nombre}: deformación de entrepiso (límite ${f(v.limite, 4)}·h, ${clDer})`,
        ["Piso", "Δ<sub>i</sub>/h<sub>i</sub> análisis [–]", "Factor de escala [–]", "Δ<sub>i</sub>/h<sub>i</sub> diseño [–]", "Límite [–]", "Estado"],
        pisos.map(i => [i, rs.driftRel[i - 1], v.fMin, v.driftDiseno[i - 1], v.limite, v.driftDiseno[i - 1] <= v.limite + 1e-12 ? "cumple" : "NO CUMPLE"]),
        [x => f(x, 0), x => f(x, 6), x => f(x, 4), x => f(x, 6), x => f(x, 4), null],
        { claseFila: r2 => r2[5] === "cumple" ? "" : "falla" }));
      caja.append(h("p", { class: "nota" }, "Desplazamiento usado: " + v.textoDeriva));
      if (v.deltaU !== null) caja.append(h("p", { html: `Desplazamiento de diseño del techo: T<sub>ag</sub> = ${f(d.factorTag, 2)}·T* = ${f(v.Tag, 4)} s → <b>δu = ${f(v.deltaU * 100, 3)} cm</b> (δu/H = ${f(v.deltaU / p.H[N - 1], 5)}).` }));
      const cumpleTodo = v.cumpleDeriva;
      caja.append(h("div", { class: cumpleTodo ? "veredicto ok" : "veredicto mal" },
        cumpleTodo ? `CUMPLE: deriva máxima ${f(v.driftMax, 5)} (piso ${v.pisoCritico}) ≤ ${f(v.limite, 4)}` : `NO CUMPLE: deriva máxima ${f(v.driftMax, 5)} (piso ${v.pisoCritico}) > ${f(v.limite, 4)}`,
        v.fMin > 1 ? ` · Respuesta escalada por Qmin (×${f(v.fMin, 3)})` : ""));
      se.append(caja);
    });
    cont.append(se);

    /* f) Gráficos */
    const sf = h("section", { id: "sec-graf", class: "card" }, h("h2", {}, "f) Gráficos"));
    const grid = h("div", { class: "graficos" });
    const Tmax = Math.max(3, mo.T[0] * 1.2);
    const Ts = Array.from({ length: 301 }, (_, i) => 0.001 + i * Tmax / 300);
    const C = Graficos.COLORES;
    const DASH = { of96: "", ds117: "", n2026: "7 4" };
    grid.append(Graficos.lineas({
      titulo: "Espectros de diseño Sa(T) con los Tn marcados", xlabel: "T [s]", ylabel: "Sa [g]",
      series: r.normas.flatMap((nr, k) => {
        const nor = NORMAS[nr.id];
        return [
          { nombre: nr.nombre, color: C[k], dash: DASH[nr.id], pts: Ts.map(T => [T, nor.Sa(T, nr.ctx)]) },
          { color: C[k], marcadores: true, dash: "1 0", pts: nr.modos.slice(0, nr.nModos).map(m => [m.T, m.Sa, `Modo ${m.n}: T=${f(m.T, 3)} s, Sa=${f(m.Sa, 4)} g`]) }
        ];
      }).map(s => s.marcadores ? { ...s, pts: s.pts, dash: "0 10000" } : s),
      vlineas: [{ x: mo.Tast, texto: "T*", color: "#555" }]
    }));
    grid.append(Graficos.lineas({
      titulo: "Espectros elásticos Sae(T)", xlabel: "T [s]", ylabel: "Sae [g]",
      series: r.normas.map((nr, k) => ({ nombre: nr.nombre, color: C[k], dash: DASH[nr.id], pts: Ts.map(T => [T, NORMAS[nr.id].SaElastico(T, nr.ctx)]) }))
    }));
    const Hs = [0, ...p.H];
    grid.append(Graficos.lineas({
      titulo: "Formas modales φn", xlabel: "φ [1/√t]", ylabel: "Altura [m]",
      series: pisos.slice(0, Math.min(N, 6)).map(n => ({ nombre: `Modo ${n} (T=${f(mo.T[n - 1], 3)} s)`, marcadores: true, pts: [[0, 0], ...pisos.map(i => [mo.Phi[i - 1][n - 1], p.H[i - 1]])] }))
    }));
    grid.append(Graficos.lineas({
      titulo: "Perfil de desplazamientos (SRSS)", xlabel: "u [cm]", ylabel: "Altura [m]",
      xmin: 0, series: r.normas.map((nr, k) => ({ nombre: nr.nombre, color: C[k], dash: DASH[nr.id], marcadores: true, pts: [[0, 0], ...pisos.map(i => [nr.res.u[i - 1] * 100 * nr.verif.fMin, p.H[i - 1]])] }))
    }));
    grid.append(Graficos.lineas({
      xmin: 0, titulo: "Deformación de entrepiso Δ/h (diseño)", xlabel: "Δ/h [–]", ylabel: "Altura [m]",
      series: [
        ...r.normas.map((nr, k) => ({ nombre: nr.nombre, color: C[k], dash: DASH[nr.id], paso: true, pts: pisos.map(i => [nr.verif.driftDiseno[i - 1], Hs[i - 1], Hs[i]]) })),
        { nombre: "Límite", color: "#000", dash: "5 4", pts: [[r.normas[0].verif.limite, 0], [r.normas[0].verif.limite, p.H[N - 1]]] }
      ]
    }));
    grid.append(Graficos.lineas({
      xmin: 0, titulo: "Perfil de corte (SRSS)", xlabel: "V [kN]", ylabel: "Altura [m]",
      series: r.normas.map((nr, k) => ({ nombre: nr.nombre, color: C[k], dash: DASH[nr.id], paso: true, pts: pisos.map(i => [nr.res.V[i - 1], Hs[i - 1], Hs[i]]) }))
    }));
    sf.append(grid);
    sf.append(h("p", { class: "nota" }, "Desplazamientos y derivas graficados incluyen el factor de escala por corte mínimo, si corresponde. El corte se grafica sin escalar."));
    cont.append(sf);

    /* Trazabilidad */
    const st = h("section", { id: "sec-traz", class: "card" }, h("h2", {}, "Trazabilidad normativa"));
    st.append(h("p", { class: "nota" }, "Cada parámetro normativo usado por el programa, con su norma, tabla o cláusula de origen. ✔ = revisado contra el texto oficial; ⚠ = pendiente de confirmar por el grupo."));
    const filasT = [
      ...HORMIGON.fuentes.map(x => ["Hormigón", ...x]),
      ...LISTA_NORMAS.flatMap(id => NORMAS[id].fuentes.map(x => [NORMAS[id].nombre, ...x]))
    ].map(r2 => [r2[0], r2[1], r2[2], r2[3], r2[4] ? "✔" : "⚠"]);
    st.append(tabla("Trazabilidad de parámetros normativos", ["Norma", "Parámetro", "Valor / expresión", "Fuente", "Estado"], filasT, null,
      { claseFila: r2 => r2[4] === "⚠" ? "pendiente" : "" }));
    cont.append(st);

    /* Memoria de cálculo */
    const sm = h("section", { id: "sec-mem", class: "card" }, h("h2", {}, "Memoria de cálculo paso a paso"));
    const selModo = h("select", { id: "memModo" }, pisos.map(n => h("option", { value: n }, "Modo " + n)));
    const selPiso = h("select", { id: "memPiso" }, pisos.map(i => h("option", { value: i }, "Piso " + i)));
    const selNorma = h("select", { id: "memNorma" }, r.normas.map((nr, k) => h("option", { value: k }, nr.nombre)));
    const salida = h("div", { id: "memSalida", class: "memoria" });
    const actualizar = () => salida.innerHTML = memoria(r, +selModo.value, +selPiso.value, +selNorma.value);
    [selModo, selPiso, selNorma].forEach(s => s.addEventListener("change", actualizar));
    sm.append(h("div", { class: "grid" }, h("label", {}, "Modo ", selModo), h("label", {}, "Piso ", selPiso), h("label", {}, "Norma ", selNorma)), salida);
    cont.append(sm);
    actualizar();

    $("#indice").hidden = false;
    $("#exportarTodo").disabled = false;
  }

  /* ---------------- memoria de cálculo ---------------- */
  function memoria(r, n, i, k) {
    const d = r.datos, p = r.prop, mo = r.mod, nr = r.normas[k], c = nr.ctx, nor = NORMAS[nr.id];
    const N = d.N, j = n - 1, ii = i - 1;
    const m = nr.modos[j];
    const phi = mo.Phi.map(row => row[j]);
    const sumGamma = d.m.map((mm, q) => `${f(mm, 2)}·${f(phi[q], 5)}`).join(" + ");
    const li = [];
    const L = (t) => li.push(`<p>${t}</p>`);
    li.push(`<h4>1. Propiedades del piso ${i}</h4>`);
    L(`f'c (${d.grado}) = ${f(p.fc, 0)} MPa → E<sub>c</sub> = 4700·√${f(p.fc, 0)} = ${f(p.EcMPa, 1)} MPa = ${f(p.Ec, 0)} kN/m²`);
    L(`I = β·a⁴/12 = ${f(d.beta, 2)}·(${f(d.a / 100, 3)} m)⁴/12 = ${fe(p.I, 5)} m⁴`);
    L(`k<sub>${i}</sub> = n<sub>${i}</sub>·12·E<sub>c</sub>·I/h<sub>${i}</sub>³ = ${d.n[ii]}·12·${f(p.Ec, 0)}·${fe(p.I, 5)}/${f(d.h[ii], 2)}³ = <b>${f(p.k[ii], 1)} kN/m</b>`);
    li.push(`<h4>2. Modo ${n}</h4>`);
    L(`Del problema de valores propios (K − ω²M)φ = 0: ω<sub>${n}</sub>² = ${f(mo.w2[j], 3)} rad²/s² → ω<sub>${n}</sub> = <b>${f(mo.w[j], 4)} rad/s</b>`);
    L(`f<sub>${n}</sub> = ω/2π = ${f(mo.f[j], 4)} Hz ; T<sub>${n}</sub> = 2π/ω = <b>${f(mo.T[j], 4)} s</b>`);
    L(`φ<sub>${n}</sub> (normalizado con φᵀMφ = 1) = [${phi.map(x => f(x, 5)).join("; ")}]ᵀ`);
    L(`Γ<sub>${n}</sub> = φ<sub>${n}</sub>ᵀ·M·1 = ${sumGamma} = <b>${f(mo.Gamma[j], 5)}</b>`);
    L(`M*<sub>${n}</sub> = Γ<sub>${n}</sub>² = ${f(mo.Mstar[j], 4)} t (${f(mo.pct[j], 2)} % de Σm = ${f(p.masaTotal, 2)} t)`);
    li.push(`<h4>3. Espectro (${nr.nombre}), modo ${n}</h4>`);
    L(`T* = ${f(mo.Tast, 4)} s → R* = 1 + T*/(0,10·T0 + T*/R0) = 1 + ${f(mo.Tast, 4)}/(0,10·${f(c.T0, 2)} + ${f(mo.Tast, 4)}/${nr.R0}) = <b>${f(c.Rast, 4)}</b>`);
    if (nr.id === "ds117") {
      L(`Suelo ${c.suelo}: Tb = ${c.Tb}, Tc = ${c.Tc}, Td = ${c.Td} s, p = ${c.p}; Z = ${c.Z}`);
      L(`S<sub>ae</sub>(${f(m.T, 4)}) = ${f(nor.SaeCm(m.T, c), 2)} cm/s² = ${f(m.SaE, 4)} g`);
      L(`S<sub>a</sub> = S<sub>ae</sub>/(R*/I) = ${f(m.SaE, 4)}/(${f(c.Rast, 4)}/${f(c.I, 1)}) = <b>${f(m.Sa, 5)} g</b>`);
      L(`S<sub>de</sub> = T²/(4π²)·S<sub>ae</sub> = ${f(m.T, 4)}²/(4π²)·${f(nor.SaeCm(m.T, c), 2)} = ${f(m.SdeE * 100, 4)} cm → S<sub>d</sub> = S<sub>de</sub>·I/R* = <b>${f(m.Sd * 100, 4)} cm</b>`);
    } else {
      L(`α = (1 + 4,5·(T<sub>n</sub>/T0)^p)/(1 + (T<sub>n</sub>/T0)³) = (1 + 4,5·(${f(m.T, 4)}/${f(c.T0, 2)})^${c.p})/(1 + (${f(m.T, 4)}/${f(c.T0, 2)})³) = <b>${f(m.forma, 5)}</b>`);
      if (nr.id === "of96") {
        L(`S<sub>a</sub> = I·A0·α/R* = ${f(c.I, 1)}·${f(c.A0, 2)}·${f(m.forma, 5)}/${f(c.Rast, 4)} = <b>${f(m.Sa, 5)} g</b>`);
        L(`S<sub>d</sub> = (T/2π)²·S<sub>a</sub>·g = (${f(m.T, 4)}/2π)²·${f(m.Sa, 5)}·9,81 = <b>${f(m.Sd * 100, 4)} cm</b>`);
      } else {
        L(`S<sub>a</sub> = I·S·A0·α/R* = ${f(c.I, 1)}·${f(c.S, 2)}·${f(c.A0, 2)}·${f(m.forma, 5)}/${f(c.Rast, 4)} = <b>${f(m.Sa, 5)} g</b>`);
        L(`C<sub>d</sub>*(${f(m.T, 4)}; suelo ${c.suelo}) = ${f(m.Cd, 4)}`);
        L(`S<sub>de</sub> = T²/(4π²)·α·A0·C<sub>d</sub>* = ${f(m.T, 4)}²/(4π²)·${f(m.forma, 5)}·${f(c.A0 * 981, 1)}·${f(m.Cd, 4)} = ${f(m.SdeE * 100, 4)} cm → S<sub>d</sub> = S<sub>de</sub>·I/R* = <b>${f(m.Sd * 100, 4)} cm</b>`);
      }
    }
    li.push(`<h4>4. Respuesta del piso ${i} en el modo ${n}</h4>`);
    if (j < nr.nModos) {
      const pm = nr.res.porModo;
      L(`z<sub>${n}</sub> = Γ<sub>${n}</sub>·S<sub>d</sub> = ${f(mo.Gamma[j], 5)}·${f(m.Sd, 6)} m = ${f(mo.Gamma[j] * m.Sd * 100, 4)} cm`);
      L(`u<sub>${i},${n}</sub> = φ<sub>${i},${n}</sub>·z<sub>${n}</sub> = ${f(phi[ii], 5)}·${f(mo.Gamma[j] * m.Sd * 100, 4)} = <b>${f(pm.u[j][ii] * 100, 4)} cm</b>`);
      L(`Δ<sub>${i},${n}</sub> = u<sub>${i},${n}</sub> − u<sub>${i - 1},${n}</sub> = ${f(pm.u[j][ii] * 100, 4)} − ${f(ii > 0 ? pm.u[j][ii - 1] * 100 : 0, 4)} = ${f(pm.drift[j][ii] * 100, 4)} cm`);
      L(`F<sub>${i},${n}</sub> = m<sub>${i}</sub>·φ<sub>${i},${n}</sub>·Γ<sub>${n}</sub>·S<sub>a</sub>·g = ${f(d.m[ii], 2)}·${f(phi[ii], 5)}·${f(mo.Gamma[j], 5)}·${f(m.Sa, 5)}·9,81 = <b>${f(pm.F[j][ii], 3)} kN</b>`);
      L(`V<sub>${i},${n}</sub> = Σ<sub>j≥${i}</sub> F<sub>j,${n}</sub> = ${f(pm.V[j][ii], 3)} kN`);
      li.push(`<h4>5. Combinación SRSS en el piso ${i} (${nr.nModos} modos)</h4>`);
      L(`u<sub>${i}</sub> = √(Σ u<sub>${i},n</sub>²) = √(${pm.u.map(x => f(x[ii] * 100, 4) + "²").join(" + ")}) = <b>${f(nr.res.u[ii] * 100, 4)} cm</b>`);
      L(`Δ<sub>${i}</sub> = √(Σ Δ<sub>${i},n</sub>²) = ${f(nr.res.drift[ii] * 100, 4)} cm → Δ/h = ${f(nr.res.drift[ii] * 100, 4)}/${f(d.h[ii] * 100, 1)} = ${f(nr.res.driftRel[ii], 6)}`);
      L(`V<sub>${i}</sub> = √(${pm.V.map(x => f(x[ii], 2) + "²").join(" + ")}) = <b>${f(nr.res.V[ii], 3)} kN</b>`);
      L(`Escala por corte mínimo: ${nr.verif.fMin > 1 ? `Q0 = ${f(nr.res.Q0, 2)} < Qmin = ${f(nr.verif.Qmin, 2)} → ×${f(nr.verif.fMin, 4)} → Δ/h diseño = ${f(nr.verif.driftDiseno[ii], 6)}` : "no corresponde (Q0 ≥ Qmin)"}; límite ${f(nr.verif.limite, 4)} → <b>${nr.verif.driftDiseno[ii] <= nr.verif.limite + 1e-12 ? "cumple" : "NO cumple"}</b>`);
    } else {
      L(`El modo ${n} no está entre los ${nr.nModos} modos considerados.`);
    }
    return li.join("").replace(/·/g, " · ");
  }

  /* ---------------- ejemplos ---------------- */
  const EJEMPLOS = {
    dos: { N: 2, grado: "G25", a: "50", beta: "1", h: "3 3", n: "4 4", m: "50 50" },
    uno: { N: 1, grado: "G25", a: "50", beta: "1", h: "3", n: "4", m: "80" },
    diez: { N: 10, grado: "G30", a: "60", beta: "1", h: "4 3*9", n: "6*10", m: "70*9 55" },
    irregular: { N: 4, grado: "G25", a: "45", beta: "1", h: "4,5 3 3 2,8", n: "6 5 4 3", m: "65 55 50 40" }
  };
  document.querySelectorAll("[data-ej]").forEach(b => b.addEventListener("click", () => {
    const e = EJEMPLOS[b.dataset.ej];
    for (const k in e) $("#" + k).value = e[k];
    $("#nModos").value = "";
    calcular();
  }));

  /* ---------------- ciclo principal ---------------- */
  function calcular() {
    const d = leerFormulario();
    const r = Calculo.analizar(d);
    const box = $("#errores");
    if (r.errores.length) {
      box.hidden = false;
      box.innerHTML = "<b>Revise los datos:</b><ul>" + r.errores.map(e => `<li>${e}</li>`).join("") + "</ul>";
      $("#resultados").innerHTML = ""; $("#indice").hidden = true; $("#exportarTodo").disabled = true;
      return;
    }
    box.hidden = true;
    ULTIMO = r;
    render(r);
  }
  $("#form").addEventListener("submit", e => { e.preventDefault(); calcular(); });
  $("#exportarTodo").addEventListener("click", () => descargarCSV(TABLAS, "tarea3_resultados.csv"));
  // lista de grados
  $("#grados").append(...Object.keys(HORMIGON.grados).map(g => h("option", { value: g })));
  calcular();
})();
