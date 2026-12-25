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
  const csvNum = x => (x && typeof x === "object") ? csvNum(x.v) : (typeof x === "number") ? String(+x.toPrecision(10)).replace(".", ",") : String(x ?? "");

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
      N, grado: $("#grado").value, fc: leerNumero($("#fc").value),
      seccion: $("#seccion").value, a: leerNumero($("#a").value), b: leerNumero($("#b").value), dp: leerNumero($("#dp").value),
      beta: leerNumero($("#beta").value || "1"),
      h: leerColumna("h"), n: leerColumna("n"), m: leerColumna("m"),
      suelo: $("#suelo").value, zona: Number($("#zona").value), categoria: $("#categoria").value,
      normas: [...document.querySelectorAll("input[name=norma]:checked")].map(x => x.value),
      nModos: nm === "" ? N : Number(nm),
      factorTag: leerNumero($("#factorTag").value || "1.5"),
      metDeriva: $("#metDeriva").value, metSd: $("#metSd").value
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
      r.forEach((v, j) => {
        if (v && typeof v === "object") tr.append(h("td", {}, f(v.v, v.d)));            // {v, d}: decimales por celda
        else if (typeof v === "number") tr.append(h("td", {}, fmts && fmts[j] ? fmts[j](v) : f(v)));
        else tr.append(h("td", { class: "txt", html: String(v) }));
      });
      tb.append(tr);
    });
    t.append(tb);
    const btn = h("button", { type: "button", class: "csv", onclick: () => descargarCSV([TABLAS[id]], nombreArchivo(titulo)) }, "CSV");
    return h("div", { class: "bloque-tabla" }, h("div", { class: "titulo-tabla" }, h("h4", { html: titulo }), btn), h("div", { class: "scroll" }, t));
  }
  /** Matriz en notación matemática:  SÍMBOLO = 10^k × [ ... ]  [unidad] */
  function matrizMat(titulo, simbolo, A, unidad, dec, pisos) {
    const n = A.length;
    TABLAS.push({ titulo: `${titulo}: ${simbolo} [${unidad}]`, encabezados: ["", ...A[0].map((_, j) => "col " + (j + 1))], filas: A.map((r, i) => ["fila " + (i + 1), ...r]) });
    const id = TABLAS.length - 1;
    const maxAbs = Math.max(...A.flat().map(Math.abs));
    let k = 0;
    if (maxAbs >= 1e4 || (maxAbs > 0 && maxAbs < 1e-2)) k = Math.floor(Math.log10(maxAbs));
    const esc = Math.pow(10, k);
    const sup = String(k).split("").map(c => "⁰¹²³⁴⁵⁶⁷⁸⁹⁻"["0123456789-".indexOf(c)]).join("");
    const d = k !== 0 ? 4 : dec;
    const t = h("table", { class: "mat-tabla" });
    t.append(h("tr", {}, h("td", { class: "mat-idx" }, ""), A[0].map((_, j) => h("td", { class: "mat-idx" }, String(j + 1)))));
    A.forEach((r, i) => t.append(h("tr", {}, h("td", { class: "mat-idx" }, String(i + 1)),
      r.map((x, j) => h("td", { class: (x === 0 ? "cero" : "") + (i === j && simbolo !== "Φ" ? " diag" : "") }, x === 0 ? "0" : f(x / esc, d))))));
    const btn = h("button", { type: "button", class: "csv", onclick: () => descargarCSV([TABLAS[id]], nombreArchivo(simbolo + "_" + titulo)) }, "CSV");
    return h("div", { class: "mat" },
      h("div", { class: "titulo-tabla" }, h("h4", { html: titulo }), btn),
      h("div", { class: "mat-expr" },
        h("span", { class: "mat-sim" }, simbolo, " ="),
        k !== 0 ? h("span", { class: "mat-fac" }, "10" + sup + " ×") : null,
        h("div", { class: "scroll" }, h("div", { class: "mat-cuerpo" }, t)),
        h("span", { class: "mat-uni" }, "[" + unidad + "]")));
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
    const sa = h("section", { id: "sec-prop", class: "card panel" }, h("h2", {}, "a) Propiedades del modelo"));
    sa.append(tabla("Propiedades generales", ["Propiedad", "Valor", "Unidad"], [
      ["Hormigón", d.grado === "OTRO" ? "f'c personalizado (no es grado NCh170)" : d.grado + " (NCh170:2016)", "–"],
      ["f'c", { v: p.fc, d: 1 }, "MPa"],
      ["E<sub>c</sub> = 4700·√f'c", { v: p.EcMPa, d: 1 }, "MPa"],
      ...(p.rect ? [["Sección de columna b × d", `${f(p.b * 100, 1)} × ${f(p.dd * 100, 1)}`, "cm"]] : [["Lado de columna a", { v: p.dd * 100, d: 1 }, "cm"]]),
      ["β (inercia efectiva)", { v: d.beta, d: 2 }, "–"],
      [p.rect ? "I = β·b·d³/12" : "I = β·a⁴/12", { v: p.I, d: 6 }, "m⁴"],
      ["Masa total Σm<sub>i</sub>", { v: p.masaTotal, d: 2 }, "t"],
      ["Peso sísmico P = Σm<sub>i</sub>·g", { v: p.P, d: 1 }, "kN"],
      ["Altura total H", { v: p.H[N - 1], d: 2 }, "m"]
    ]));
    sa.append(tabla("Rigidez lateral por piso  k<sub>i</sub> = n<sub>i</sub>·12E<sub>c</sub>I/h<sub>i</sub>³",
      ["Piso", "h<sub>i</sub> [m]", "Cota H<sub>i</sub> [m]", "n<sub>i</sub> [–]", "m<sub>i</sub> [t]", "k<sub>i</sub> [kN/m]"],
      pisos.map(i => [i, d.h[i - 1], p.H[i - 1], d.n[i - 1], d.m[i - 1], p.k[i - 1]]),
      [x => f(x, 0), x => f(x, 2), x => f(x, 2), x => f(x, 0), x => f(x, 2), x => f(x, 1)]));
    const matriz = (titulo, A, u, simbolo, unidad) => matrizMat(titulo, simbolo, A, unidad, u, pisos);
    sa.append(h("div", { class: "fila-mat" }, matriz("Matriz de masa", p.M, 2, "M", "t"), matriz("Matriz de rigidez", p.K, 1, "K", "kN/m")));
    cont.append(sa);

    /* b) Análisis modal */
    const sb = h("section", { id: "sec-modal", class: "card panel" }, h("h2", {}, "b) Análisis modal"));
    const nM = d.nModos;
    if (mo.pctAcum[nM - 1] < 90) sb.append(h("div", { class: "alerta" }, `⚠ Los ${nM} modo(s) considerados suman solo ${f(mo.pctAcum[nM - 1], 1)} % de la masa total (< 90 %). Considere más modos.`));
    else sb.append(h("div", { class: "ok" }, `✔ Los ${nM} modo(s) considerados suman ${f(mo.pctAcum[nM - 1], 1)} % de la masa total (≥ 90 %).`));
    sb.append(tabla("Frecuencias, períodos y participación modal",
      ["Modo", "ω<sub>n</sub> [rad/s]", "f<sub>n</sub> [Hz]", "T<sub>n</sub> [s]", "Γ<sub>n</sub> [t^0.5]", "M*<sub>n</sub> = Γ<sub>n</sub>² [t]", "M*<sub>n</sub>/Σm [%]", "Acumulado [%]", "¿Considerado?"],
      pisos.map(n => [n, mo.w[n - 1], mo.f[n - 1], mo.T[n - 1], mo.Gamma[n - 1], mo.Mstar[n - 1], mo.pct[n - 1], mo.pctAcum[n - 1], n <= nM ? "sí" : "no"]),
      [x => f(x, 0), x => f(x, 3), x => f(x, 3), x => f(x, 4), x => f(x, 4), x => f(x, 3), x => f(x, 2), x => f(x, 2)],
      { claseFila: (row, i) => i === mo.nMax ? "destacada" : "" }));
    sb.append(h("p", { html: `<b>T* = ${f(mo.Tast, 4)} s</b> (modo ${mo.nMax + 1}, el de mayor masa traslacional equivalente).` }));
    sb.append(h("p", { html: `Ecuación característica: det(K − λM) = ${textoPolinomio(mo.polinomio)}, con λ = ω² [rad²/s²], K en kN/m y M en t.` }));
    sb.append(tabla("Método de clases: φ con φ<sub>1n</sub> = 1, masa y rigidez modal",
      ["Modo", "M̄<sub>n</sub> = φᵀMφ [t]", "K̄<sub>n</sub> = φᵀKφ [kN/m]", "K̄<sub>n</sub>/M̄<sub>n</sub> = ω<sub>n</sub>² [rad²/s²]"],
      pisos.map(n => [n, mo.Mbar[n - 1], mo.Kbar[n - 1], mo.Kbar[n - 1] / mo.Mbar[n - 1]]),
      [x => f(x, 0), x => f(x, 4), x => f(x, 1), x => f(x, 3)]));
    sb.append(h("div", { class: "fila-mat" },
      matriz("Formas modales con φ<sub>1n</sub> = 1; columna n = modo n, fila i = piso i", mo.PhiUno, 5, "φ", "–"),
      matriz("Matriz modal normalizada φ̄ = φ/√M̄ (Φᵀ M Φ = I)", mo.Phi, 5, "Φ̄", "1/√t")));
    // Comprobaciones internas
    const ck = mo.checks;
    sb.append(h("h3", {}, "Comprobaciones internas"));
    sb.append(tabla("Comprobaciones internas del análisis modal", ["Comprobación", "Resultado", "Error máximo", "Estado"], [
      ["Φᵀ M Φ = I", "ver matriz", ck.errMPhi, ck.errMPhi < 1e-8 ? "✔ cumple" : "✘ revisar"],
      ["Φᵀ K Φ = Ω² (diagonal con ω²)", "ver matriz", ck.errKPhi, ck.errKPhi < 1e-8 ? "✔ cumple" : "✘ revisar"],
      ["Σ M*n = Σ mi", `${f(ck.sumMstar, 4)} t vs ${f(ck.masaTotal, 4)} t`, ck.errMasa, ck.errMasa < 1e-8 ? "✔ cumple" : "✘ revisar"]
    ], [null, null, x => x.toExponential(2).replace(".", ","), null]));
    sb.append(h("div", { class: "fila-mat" }, matriz("Comprobación ortonormalidad", ck.PMP.map(r => r.map(x => Math.abs(x) < 1e-12 ? 0 : x)), 4, "ΦᵀMΦ", "–"), matriz("Comprobación (diagonal = ω<sub>n</sub>²)", ck.PKP.map(r => r.map(x => Math.abs(x) < 1e-9 * Math.max(...mo.w2) ? 0 : x)), 2, "ΦᵀKΦ", "rad²/s²")));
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
    const sc = h("section", { id: "sec-esp", class: "card panel" }, h("h2", {}, "c) Parámetros espectrales por norma"));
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
      const caja = h("div", { "data-norma": nr.id });
      const cols = ["Modo", "T<sub>n</sub> [s]", "Forma " + nr.formaNombre + " [–]", "Sa elástico [g]", "Sa diseño [g]", "Sde elástico [cm]", "Sd diseño [cm]"];
      if (nr.id === "n2026") cols.splice(6, 0, "Cd* [–]");
      caja.append(tabla(`${nr.nombre}: espectro por modo (R* = ${f(nr.ctx.Rast, 3)})`, cols,
        nr.modos.map(m => {
          const row = [m.n, m.T, m.forma, m.SaE, m.Sa, m.SdeE * 100, m.Sd * 100];
          if (nr.id === "n2026") row.splice(6, 0, m.Cd);
          return row;
        }), [x => f(x, 0), x => f(x, 4), x => f(x, 4), x => f(x, 4), x => f(x, 4), x => f(x, 4), x => f(x, 4), x => f(x, 4)]));
      sc.append(caja);
    });
    if (d.metSd === "clases") sc.append(h("p", { class: "nota", html: "Sd de diseño: se usa S<sub>d</sub> = S<sub>a</sub>·g/ω<sub>n</sub>² en las tres normas (opción «como en clases»). En Of.96 y D.S. 117 da lo mismo que su definición; en NCh433:2026 cambia porque la norma define S<sub>de</sub> con C<sub>d</sub>* en vez de S." }));
    else sc.append(h("p", { class: "nota", html: "Sd de diseño: NCh433 Of.96 usa S<sub>d</sub> = (T<sub>n</sub>/2π)²·S<sub>a</sub>·g; D.S. 117 y NCh433:2026 usan S<sub>de</sub> evaluado con R*, es decir S<sub>d</sub> = S<sub>de</sub>·I/R*. Las fuerzas se calculan siempre con S<sub>a</sub> de diseño." }));
    cont.append(sc);

    /* d) Respuesta combinada SRSS */
    const sd = h("section", { id: "sec-resp", class: "card panel" }, h("h2", {}, "d) Respuesta combinada (SRSS)"));
    r.normas.forEach(nr => {
      const rs = nr.res;
      const caja = h("div", { "data-norma": nr.id }, h("h3", {}, nr.nombre));
      sd.append(caja);
      caja.append(tabla(`${nr.nombre}: respuesta por piso (SRSS, ${nr.nModos} modos, sin escalar)`,
        ["Piso", "Desplazamiento u<sub>i</sub> [cm]", "Deriva Δ<sub>i</sub> [cm]", "Δ<sub>i</sub>/h<sub>i</sub> [–]", (d.metDeriva === "modal" ? "Δ<sub>i</sub>/h<sub>i</sub> con u<sub>i</sub> − u<sub>i−1</sub>" : "Δ<sub>i</sub>/h<sub>i</sub> con SRSS modal") + " (referencia)", "Fuerza lateral F<sub>i</sub> [kN]", "Corte V<sub>i</sub> [kN]"],
        pisos.map(i => [i, rs.u[i - 1] * 100, rs.drift[i - 1] * 100, rs.driftRel[i - 1], (d.metDeriva === "modal" ? rs.driftResta : rs.driftModal)[i - 1] / d.h[i - 1], rs.F[i - 1], rs.V[i - 1]]),
        [x => f(x, 0), x => f(x, 4), x => f(x, 4), x => f(x, 6), x => f(x, 6), x => f(x, 2), x => f(x, 2)]));
      caja.append(tabla(`${nr.nombre}: corte basal por modo (como en clases)`,
        ["Modo", "M*<sub>n</sub> [t]", "S<sub>a,n</sub> [g]", "Q<sub>n</sub> = M*<sub>n</sub>·S<sub>a,n</sub>·g [kN]", "Momento volcante M0<sub>n</sub> [kN·m]"],
        rs.porModo.Q.map((q, j) => [j + 1, mo.Mstar[j], nr.modos[j].Sa, q, rs.porModo.M0[j]]),
        [x => f(x, 0), x => f(x, 3), x => f(x, 5), x => f(x, 2), x => f(x, 1)]));
      caja.append(tabla(`${nr.nombre}: resultados globales`, ["Resultado", "SRSS", "ABSSUM (referencia)", "Unidad"], [
        ["Corte basal Q0", rs.Q0, rs.Q0abs, "kN"],
        ["Q0/P", rs.Q0 / p.P, rs.Q0abs / p.P, "–"],
        ["Momento volcante basal M0", rs.M0, "–", "kN·m"],
        ["Desplazamiento del techo", rs.techo * 100, rs.techoAbs * 100, "cm"]
      ], [null, x => f(x, 4), x => f(x, 4), null]));
    });
    sd.append(h("p", { class: "nota" }, (d.metDeriva === "modal"
      ? "La deriva de cada piso se combina por SRSS de las derivas de cada modo."
      : "La deriva de cada piso es Δi = ui − ui−1 con los desplazamientos SRSS, como en clases (la otra forma se muestra como referencia).")
      + " F_i y V_i se combinan independientemente, por eso V_i ≠ ΣF. Q0 = √(ΣQn²) con Qn = M*n·Sa,n."));
    cont.append(sd);

    /* e) Verificaciones */
    const se = h("section", { id: "sec-verif", class: "card panel" }, h("h2", {}, "e) Verificaciones normativas"));
    r.normas.forEach(nr => {
      const v = nr.verif, rs = nr.res;
      const caja = h("div", { class: "verif", "data-norma": nr.id }, h("h3", {}, nr.nombre));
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
      if ((v.avisos || []).length) caja.append(h("div", { class: "alerta" }, h("ul", {}, v.avisos.map(a => h("li", { html: String(a) })))));
      if (v.deltaU !== null) caja.append(h("p", { html: `Desplazamiento de diseño del techo: T<sub>ag</sub> = ${f(d.factorTag, 2)}·T* = ${f(v.Tag, 4)} s → <b>δu = ${f(v.deltaU * 100, 3)} cm</b> (δu/H = ${f(v.deltaU / p.H[N - 1], 5)}).` }));
      const cumpleTodo = v.cumpleDeriva;
      caja.append(h("div", { class: cumpleTodo ? "veredicto ok" : "veredicto mal" },
        cumpleTodo ? `CUMPLE: deriva máxima ${f(v.driftMax, 5)} (piso ${v.pisoCritico}) ≤ ${f(v.limite, 4)}` : `NO CUMPLE: deriva máxima ${f(v.driftMax, 5)} (piso ${v.pisoCritico}) > ${f(v.limite, 4)}`,
        v.fMin > 1 ? ` · Respuesta escalada por Qmin (×${f(v.fMin, 3)})` : ""));
      se.append(caja);
    });
    cont.append(se);

    /* f) Gráficos */
    const sf = h("section", { id: "sec-graf", class: "card panel" }, h("h2", {}, "f) Gráficos"));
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
    const st = h("section", { id: "sec-traz", class: "card panel" }, h("h2", {}, "Trazabilidad normativa"));
    st.append(h("p", { class: "nota" }, "Cada parámetro normativo usado por el programa, con su norma, tabla o cláusula de origen. ✔ = revisado contra el texto oficial; ⚠ = pendiente de confirmar por el grupo."));
    const filasT = [
      ...HORMIGON.fuentes.map(x => ["Hormigón", ...x]),
      ...LISTA_NORMAS.flatMap(id => NORMAS[id].fuentes.map(x => [NORMAS[id].nombre, ...x]))
    ].map(r2 => [r2[0], r2[1], r2[2], r2[3], r2[4] ? "✔" : "⚠"]);
    st.append(tabla("Trazabilidad de parámetros normativos", ["Norma", "Parámetro", "Valor / expresión", "Fuente", "Estado"], filasT, null,
      { claseFila: r2 => r2[4] === "⚠" ? "pendiente" : "" }));
    cont.append(st);

    /* Memoria de cálculo */
    const sm = h("section", { id: "sec-mem", class: "card panel" }, h("h2", {}, "Memoria de cálculo paso a paso"));
    const selModo = h("select", { id: "memModo" }, pisos.map(n => h("option", { value: n }, "Modo " + n)));
    const selPiso = h("select", { id: "memPiso" }, pisos.map(i => h("option", { value: i }, "Piso " + i)));
    const selNorma = h("select", { id: "memNorma" }, r.normas.map((nr, k) => h("option", { value: k }, nr.nombre)));
    const salida = h("div", { id: "memSalida", class: "memoria" });
    const actualizar = () => salida.innerHTML = memoria(r, +selModo.value, +selPiso.value, +selNorma.value);
    [selModo, selPiso, selNorma].forEach(s => s.addEventListener("change", actualizar));
    sm.append(h("div", { class: "grid" }, h("label", {}, "Modo ", selModo), h("label", {}, "Piso ", selPiso), h("label", {}, "Norma ", selNorma)), salida);
    cont.append(sm);
    actualizar();

    // cajas de cálculo paso a paso (debajo del título de cada sección)
    const insertar = (sel, caja) => $(sel).querySelector("h2").after(caja);
    insertar("#sec-prop", cajaPasos(r, ["piso"], i => memA(r, i)));
    insertar("#sec-modal", cajaPasos(r, ["modo"], n => memB(r, n)));
    insertar("#sec-esp", cajaPasos(r, ["modo", "norma"], (n, k) => memC(r, n, k)));
    insertar("#sec-resp", cajaPasos(r, ["piso", "modo", "norma"], (i, n, k) => memD(r, i, n, k)));
    insertar("#sec-verif", cajaPasos(r, ["norma"], k => memE(r, k)));
    // pestañas por norma en las secciones c), d) y e)
    ["#sec-esp", "#sec-resp", "#sec-verif"].forEach(sel => pestanasNorma($(sel), r));
    cont.prepend(resumen(r));
    document.querySelectorAll("#menu a.req").forEach(a => a.classList.add("listo"));
    const todos = r.normas.every(nr => nr.verif.cumpleDeriva);
    const b = $("#badgeVerif"); b.textContent = todos ? "✔" : "✘"; b.className = "badge " + (todos ? "bien" : "mal");
    $("#exportarTodo").disabled = false;
    mostrarPanel(PANEL_ACTUAL);
  }

  /* ---------------- memoria de cálculo ---------------- */
  /* ---------------- cálculos paso a paso (por sección) ---------------- */
  const P = t => `<p>${t}</p>`;
  const fin = html => html.replace(/·/g, " · ");
  const sq = (x, d) => (x < 0 ? `(${f(x, d)})` : f(x, d)) + "²";

  // det(K − λM) como texto: c_N·λ^N + … + c_0
  function textoPolinomio(c) {
    const pot = k => k === 0 ? "" : k === 1 ? "·λ" : `·λ<sup>${k}</sup>`;
    let s = "";
    for (let k = c.length - 1; k >= 0; k--) {
      const v = c[k], txt = fe(Math.abs(v), 4) + pot(k);
      s += k === c.length - 1 ? (v < 0 ? "−" : "") + txt : (v < 0 ? " − " : " + ") + txt;
    }
    return s + " = 0";
  }

  /* Constructor de pasos: cada fila = concepto · fórmula · reemplazo · resultado · referencia */
  function Pasos() {
    const out = []; let nPaso = 0;
    return {
      sec(t) { out.push(`<div class="paso-sec">${t}</div>`); },
      p(concepto, formula, reemplazo, resultado, ref) {
        nPaso++;
        out.push(`<div class="pfila">
          <div class="paso-n">${nPaso}</div>
          <div class="paso-c"><span>${concepto}</span>${ref ? `<span class="ref" title="Fuente">📖 ${ref}</span>` : ""}</div>
          <div class="paso-f">${formula ? `<div>${formula}</div>` : ""}${reemplazo ? `<div class="sust">= ${reemplazo}</div>` : ""}</div>
          <div class="paso-r">${resultado}</div>
        </div>`);
      },
      nota(t) { out.push(`<div class="paso-nota">${t}</div>`); },
      html() { return fin(`<div class="pasos-lista">${out.join("")}</div>`); }
    };
  }
  const R = (v, u) => `<b>${v}</b>${u ? " " + u : ""}`;

  // a) Propiedades del modelo, piso i
  function memA(r, i) {
    const d = r.datos, p = r.prop, ii = i - 1, N = d.N, k = p.k, X = Pasos();
    X.sec("Material");
    X.p("Resistencia f'c", d.grado === "OTRO" ? "f'c ingresado por el usuario" : `grado ${d.grado}`, "", R(f(p.fc, 1), "MPa"), d.grado === "OTRO" ? "Dato (no es grado NCh170)" : HORMIGON.ref.grado);
    X.p("Módulo de elasticidad E<sub>c</sub>", "E<sub>c</sub> = 4700·√f'c", `4700·√${f(p.fc, 1)} = ${f(p.EcMPa, 1)} MPa`, R(f(p.Ec, 0), "kN/m²"), HORMIGON.ref.Ec);
    X.sec("Sección de columna");
    if (p.rect) X.p("Inercia I (d en la dirección del sismo)", "I = β·b·d³/12", `${f(d.beta, 2)}·${f(p.b, 3)}·${f(p.dd, 3)}³/12`, R(fe(p.I, 5), "m⁴"), "Enunciado 1.1 (β por defecto 1,0)");
    else X.p("Inercia I", "I = β·a⁴/12", `${f(d.beta, 2)}·${f(p.dd, 3)}⁴/12`, R(fe(p.I, 5), "m⁴"), "Enunciado 1.1 (β por defecto 1,0)");
    X.sec(`Rigidez del piso ${i}`);
    X.p(`Rigidez lateral k<sub>${i}</sub>`, `k<sub>${i}</sub> = n<sub>${i}</sub>·12·E<sub>c</sub>·I/h<sub>${i}</sub>³`, `${d.n[ii]}·12·${f(p.Ec, 0)}·${fe(p.I, 5)}/${f(d.h[ii], 2)}³`, R(f(k[ii], 1), "kN/m"), "Enunciado 1.1 (columnas biempotradas)");
    X.sec(`Matrices K y M — fila ${i}`);
    const sup = i < N;
    X.p(`K<sub>${i},${i}</sub>`, `k<sub>${i}</sub>${sup ? ` + k<sub>${i + 1}</sub>` : ""}`, `${f(k[ii], 1)}${sup ? ` + ${f(k[ii + 1], 1)}` : ""}`, R(f(p.K[ii][ii], 1), "kN/m"), "Modelo de corte");
    if (i > 1) X.p(`K<sub>${i},${i - 1}</sub>`, `−k<sub>${i}</sub>`, "", R(f(p.K[ii][ii - 1], 1), "kN/m"), "Modelo de corte");
    if (sup) X.p(`K<sub>${i},${i + 1}</sub>`, `−k<sub>${i + 1}</sub>`, "", R(f(p.K[ii][ii + 1], 1), "kN/m"), "Modelo de corte");
    X.p(`M<sub>${i},${i}</sub>`, `m<sub>${i}</sub>`, "", R(f(d.m[ii], 2), "t"), "Enunciado 1.1 (diafragma rígido)");
    X.sec("Peso sísmico");
    X.p("Peso sísmico P", "P = Σm<sub>i</sub>·g", `(${d.m.map(x => f(x, 1)).join(" + ")})·9,81`, R(f(p.P, 1), "kN"), "Enunciado 1.1");
    return X.html();
  }

  // b) Análisis modal, modo n
  function memB(r, n) {
    const d = r.datos, p = r.prop, mo = r.mod, j = n - 1, X = Pasos();
    const phi = mo.Phi.map(row => row[j]);
    X.sec("Ecuación característica");
    X.p("det(K − λM) = 0, con λ = ω²", textoPolinomio(mo.polinomio), "", `${d.N} raíces λ`, "Notación de clases");
    X.sec(`Frecuencia y período del modo ${n}`);
    X.p(`λ<sub>${n}</sub> = ω<sub>${n}</sub>²`, `raíz ${n} de det(K − λM) = 0`, "", R(f(mo.w2[j], 3), "rad²/s²"), "Notación de clases");
    X.p(`ω<sub>${n}</sub>`, `ω<sub>${n}</sub> = √ω<sub>${n}</sub>²`, `√${f(mo.w2[j], 3)}`, R(f(mo.w[j], 4), "rad/s"), "");
    X.p(`f<sub>${n}</sub>`, `f = ω/2π`, `${f(mo.w[j], 4)}/2π`, R(f(mo.f[j], 4), "Hz"), "");
    X.p(`T<sub>${n}</sub>`, `T = 2π/ω`, `2π/${f(mo.w[j], 4)}`, R(f(mo.T[j], 4), "s"), "");
    X.sec("Forma modal (método de clases)");
    const phU = mo.PhiUno.map(row => row[j]);
    const nrm = d.m.reduce((a, mm, q) => a + mm * phi[q] * phi[q], 0);
    X.p(`φ<sub>${n}</sub> con φ<sub>1${n}</sub> = 1`, `(K − λ<sub>${n}</sub>M)·φ<sub>${n}</sub> = 0`, "se fija φ<sub>1</sub> = 1 y se resuelven las filas restantes", `[${phU.map(x => f(x, 5)).join("; ")}]ᵀ`, "Notación de clases");
    X.p(`Masa modal M̄<sub>${n}</sub>`, `M̄ = φᵀMφ = Σm<sub>i</sub>φ<sub>i</sub>²`, d.m.map((mm, q) => `${f(mm, 1)}·${sq(phU[q], 4)}`).join(" + "), R(f(mo.Mbar[j], 4), "t"), "Notación de clases");
    X.p(`Rigidez modal K̄<sub>${n}</sub>`, "K̄ = φᵀKφ", "", R(f(mo.Kbar[j], 1), "kN/m") + ` (K̄/M̄ = ${f(mo.Kbar[j] / mo.Mbar[j], 3)} = ω²)`, "Notación de clases");
    X.p(`φ̄<sub>${n}</sub> normalizado`, "φ̄ = φ/√M̄", `φ/√${f(mo.Mbar[j], 4)}`, `[${phi.map(x => f(x, 5)).join("; ")}]ᵀ`, "Notación de clases");
    X.p("Comprobación", `φ̄ᵀMφ̄ = Σm<sub>i</sub>φ̄<sub>i</sub>²`, d.m.map((mm, q) => `${f(mm, 1)}·${sq(phi[q], 4)}`).join(" + "), R(f(nrm, 6)), "ΦᵀMΦ = I");
    X.sec("Participación modal");
    X.p(`Γ<sub>${n}</sub>`, `Γ = φᵀ·M·1 = Σm<sub>i</sub>φ<sub>i</sub>`, d.m.map((mm, q) => `${f(mm, 2)}·${f(phi[q], 5)}`).join(" + "), R(f(mo.Gamma[j], 5)), "Notación de clases");
    X.p(`M*<sub>${n}</sub>`, "M* = Γ²", sq(mo.Gamma[j], 5), R(f(mo.Mstar[j], 4), "t"), "Notación de clases");
    X.p("Porcentaje de masa", "M*/Σm", `${f(mo.Mstar[j], 4)}/${f(p.masaTotal, 2)}`, R(f(mo.pct[j], 2), "%") + ` (acum. ${f(mo.pctAcum[j], 2)} %)`, "≥ 90 % acumulado");
    X.sec("Período T*");
    X.p("T*", "modo con mayor M*", `modo ${mo.nMax + 1}, M* = ${f(mo.Mstar[mo.nMax], 3)} t`, R(f(mo.Tast, 4), "s"), "Definición de T* (6.3.5.3 / 6.3.4.3)");
    return X.html();
  }

  // c) Espectro, modo n, norma k
  function memC(r, n, k) {
    const mo = r.mod, nr = r.normas[k], c = nr.ctx, nor = NORMAS[nr.id], RF = nor.ref, j = n - 1, m = nr.modos[j], d = r.datos, X = Pasos();
    X.sec(`Parámetros normativos — ${nr.nombre}`);
    X.p("Aceleración efectiva A0", `Zona ${d.zona}`, "", R(f(c.A0, 2), "g"), RF.A0);
    if (nr.id === "ds117") X.p("Factor de zona Z", `Zona ${d.zona}`, "", R(f(c.Z, 2)), RF.A0);
    X.p("Coeficiente de importancia I", `Categoría ${d.categoria}`, "", R(f(c.I, 1)), RF.I);
    X.p(`Parámetros del suelo ${c.suelo}`, `Caso ${d.suelo}`, "", `S = ${f(c.S, 2)} · T0 = ${f(c.T0, 2)} s · T' = ${f(c.Tp, 2)} s · n = ${f(c.n, 2)} · p = ${c.p}`, RF.suelo);
    if (nr.id === "ds117") X.p("Parámetros del espectro", "", "", `Tb = ${c.Tb} · Tc = ${c.Tc} · Td = ${c.Td} s · αAA = ${c.aAA}Z · αVV = ${c.aVV}Z · αDD = ${c.aDD}Z`, RF.suelo);
    X.p("R y R0", "Marcos de hormigón armado", "", `R = ${nr.R} · <b>R0 = ${nr.R0}</b>`, RF.R0);
    X.p("Factor de reducción R*", "R* = 1 + T*/(0,10·T0 + T*/R0)", `1 + ${f(mo.Tast, 4)}/(0,10·${f(c.T0, 2)} + ${f(mo.Tast, 4)}/${nr.R0})`, R(f(c.Rast, 4)), RF.Rast);
    X.sec(`Modo ${n}: T<sub>${n}</sub> = ${f(m.T, 4)} s`);
    if (nr.id === "ds117") {
      const Tn = m.T;
      const [tramo, form, sust] = Tn <= c.Tb ? ["rama lineal", "A0 + (αAA − A0)·T/Tb", `${f(c.A0 * 981, 1)} + (${f(c.aAA * c.Z, 1)} − ${f(c.A0 * 981, 1)})·${f(Tn, 4)}/${c.Tb}`]
        : Tn <= c.Tc ? ["meseta", "αAA", `${c.aAA}·${f(c.Z, 2)}`]
        : Tn <= c.Td ? ["rama de velocidad", "(2π/T<sup>p</sup>)·αVV", `(2π/${f(Tn, 4)}<sup>${c.p}</sup>)·${f(c.aVV * c.Z, 2)}`]
        : ["rama de desplazamiento", "(4π²/T²)·αDD", `(4π²/${f(Tn, 4)}²)·${f(c.aDD * c.Z, 2)}`];
      X.p(`Espectro elástico S<sub>ae</sub> (${tramo})`, `S<sub>ae</sub> = ${form}`, `${sust} = ${f(nor.SaeCm(Tn, c), 2)} cm/s²`, R(f(m.SaE, 4), "g"), RF.Sae);
      X.p("Espectro de diseño S<sub>a</sub>", "S<sub>a</sub> = S<sub>ae</sub>/(R*/I)", `${f(m.SaE, 4)}/(${f(c.Rast, 4)}/${f(c.I, 1)})`, R(f(m.Sa, 5), "g"), RF.Sa);
      X.p("Desplazamiento elástico S<sub>de</sub>", "S<sub>de</sub> = T²/(4π²)·S<sub>ae</sub>", `${f(Tn, 4)}²/(4π²)·${f(nor.SaeCm(Tn, c), 2)}`, R(f(m.SdeE * 100, 4), "cm"), RF.Sde);
      X.p("Desplazamiento de diseño S<sub>d</sub>", "S<sub>d</sub> = S<sub>de</sub>·I/R*", `${f(m.SdeE * 100, 4)}·${f(c.I, 1)}/${f(c.Rast, 4)}`, R(f(m.Sd * 100, 4), "cm"), RF.Sd);
    } else {
      X.p("Factor de amplificación α", "α = [1 + 4,5·(T<sub>n</sub>/T0)<sup>p</sup>] / [1 + (T<sub>n</sub>/T0)³]", `[1 + 4,5·(${f(m.T, 4)}/${f(c.T0, 2)})<sup>${c.p}</sup>] / [1 + (${f(m.T, 4)}/${f(c.T0, 2)})³]`, R(f(m.forma, 5)), RF.alpha);
      if (nr.id === "of96") {
        X.p("Espectro de diseño S<sub>a</sub>", "S<sub>a</sub> = I·A0·α/R*", `${f(c.I, 1)}·${f(c.A0, 2)}·${f(m.forma, 5)}/${f(c.Rast, 4)}`, R(f(m.Sa, 5), "g"), RF.Sa);
        X.p("Desplazamiento de diseño S<sub>d</sub>", "S<sub>d</sub> = (T/2π)²·S<sub>a</sub>·g", `(${f(m.T, 4)}/2π)²·${f(m.Sa, 5)}·981`, R(f(m.Sd * 100, 4), "cm"), RF.Sd);
      } else {
        X.p("Espectro de diseño S<sub>a</sub>", "S<sub>a</sub> = I·S·A0·α/R*", `${f(c.I, 1)}·${f(c.S, 2)}·${f(c.A0, 2)}·${f(m.forma, 5)}/${f(c.Rast, 4)}`, R(f(m.Sa, 5), "g"), RF.Sa);
        X.p("Factor C<sub>d</sub>*", `suelo ${c.suelo}, T<sub>n</sub> = ${f(m.T, 4)} s`, "", R(f(m.Cd, 4)), RF.Cd);
        X.p("Desplazamiento elástico S<sub>de</sub>", "S<sub>de</sub> = T²/(4π²)·α·A0·C<sub>d</sub>*", `${f(m.T, 4)}²/(4π²)·${f(m.forma, 5)}·${f(c.A0 * 981, 1)}·${f(m.Cd, 4)}`, R(f(m.SdeE * 100, 4), "cm"), RF.Sde);
        X.p("Desplazamiento de diseño S<sub>d</sub>", "S<sub>d</sub> = S<sub>de</sub>·I/R*", `${f(m.SdeE * 100, 4)}·${f(c.I, 1)}/${f(c.Rast, 4)}`, R(f(m.Sd * 100, 4), "cm"), RF.Sd);
      }
    }
    return X.html();
  }

  // d) Respuesta, piso i, modo n, norma k
  function memD(r, i, n, k) {
    const d = r.datos, mo = r.mod, nr = r.normas[k], j = n - 1, ii = i - 1, m = nr.modos[j], N = d.N, X = Pasos();
    const phi = mo.Phi.map(row => row[j]), pm = nr.res.porModo;
    if (j >= nr.nModos) return P(`El modo ${n} no está entre los ${nr.nModos} modos considerados.`);
    const z = mo.Gamma[j] * m.Sd * 100;
    X.sec(`Respuesta del modo ${n} en el piso ${i} — ${nr.nombre}`);
    X.p(`Coordenada modal z<sub>${n}</sub>`, "z = Γ·S<sub>d</sub>", `${f(mo.Gamma[j], 5)}·${f(m.Sd * 100, 4)}`, R(f(z, 4), "cm"), "Notación de clases");
    X.p(`Desplazamiento u<sub>${i},${n}</sub>`, "u = φ·z", `${f(phi[ii], 5)}·${f(z, 4)}`, R(f(pm.u[j][ii] * 100, 4), "cm"), "u = Σφ<sub>n</sub>z<sub>n</sub>");
    X.p(`Deriva Δ<sub>${i},${n}</sub>`, `u<sub>${i}</sub> − u<sub>${i - 1}</sub>`, `${f(pm.u[j][ii] * 100, 4)} − ${f(ii > 0 ? pm.u[j][ii - 1] * 100 : 0, 4)}`, R(f(pm.drift[j][ii] * 100, 4), "cm"), "");
    X.p(`Fuerza lateral F<sub>${i},${n}</sub>`, "F = m·φ·Γ·S<sub>a</sub>·g", `${f(d.m[ii], 2)}·${f(phi[ii], 5)}·${f(mo.Gamma[j], 5)}·${f(m.Sa, 5)}·9,81`, R(f(pm.F[j][ii], 3), "kN"), "");
    X.p(`Corte V<sub>${i},${n}</sub>`, `Σ<sub>j=${i}…${N}</sub> F<sub>j,${n}</sub>`, pm.F[j].slice(ii).map(x => f(x, 2)).join(" + "), R(f(pm.V[j][ii], 3), "kN"), "");
    X.sec(`Combinación SRSS en el piso ${i} (${nr.nModos} modos)`);
    X.p(`u<sub>${i}</sub>`, "√(Σ u<sub>n</sub>²)", `√(${pm.u.map(x => sq(x[ii] * 100, 4)).join(" + ")})`, R(f(nr.res.u[ii] * 100, 4), "cm"), "SRSS (enunciado 1.3 d)");
    if (d.metDeriva === "modal")
      X.p(`Δ<sub>${i}</sub>`, "√(Σ Δ<sub>n</sub>²)", `√(${pm.drift.map(x => sq(x[ii] * 100, 4)).join(" + ")})`, R(f(nr.res.drift[ii] * 100, 4), "cm"), "SRSS de las derivas modales");
    else
      X.p(`Δ<sub>${i}</sub>`, `u<sub>${i}</sub> − u<sub>${i - 1}</sub> (u SRSS)`, `${f(nr.res.u[ii] * 100, 4)} − ${f(ii > 0 ? nr.res.u[ii - 1] * 100 : 0, 4)}`, R(f(nr.res.drift[ii] * 100, 4), "cm"), "Como en clases");
    X.p(`Δ<sub>${i}</sub>/h<sub>${i}</sub>`, "Δ/h", `${f(nr.res.drift[ii] * 100, 4)}/${f(d.h[ii] * 100, 1)}`, R(f(nr.res.driftRel[ii], 6)), "");
    X.p(`V<sub>${i}</sub>`, "√(Σ V<sub>n</sub>²)", `√(${pm.V.map(x => sq(x[ii], 2)).join(" + ")})`, R(f(nr.res.V[ii], 3), "kN"), "SRSS");
    X.sec("Resultados globales");
    X.p(`Corte basal del modo ${n}`, "Q<sub>n</sub> = M*<sub>n</sub>·S<sub>a,n</sub>·g", `${f(mo.Mstar[j], 3)}·${f(m.Sa, 5)}·9,81`, R(f(pm.Q[j], 2), "kN") + " (= ΣF<sub>n</sub>)", "Notación de clases");
    X.p("Corte basal Q0", "√(Σ Q<sub>n</sub>²)", `√(${pm.V.map(x => sq(x[0], 2)).join(" + ")})`, R(f(nr.res.Q0, 2), "kN"), "SRSS");
    X.p("Q0 (ABSSUM, referencia)", "Σ|V<sub>1,n</sub>|", pm.V.map(x => f(Math.abs(x[0]), 2)).join(" + "), R(f(nr.res.Q0abs, 2), "kN"), "Enunciado 1.3 d");
    X.p(`Momento volcante modo ${n}`, "M0 = Σ F<sub>i</sub>·H<sub>i</sub>", pm.F[j].map((x, q) => `${f(x, 2)}·${f(r.prop.H[q], 2)}`).join(" + "), R(f(pm.M0[j], 1), "kN·m"), "");
    X.p("Momento volcante M0", "√(Σ M0<sub>n</sub>²)", `√(${pm.M0.map(x => sq(x, 1)).join(" + ")})`, R(f(nr.res.M0, 1), "kN·m"), "SRSS");
    return X.html();
  }

  // e) Verificaciones, norma k
  function memE(r, k) {
    const p = r.prop, nr = r.normas[k], c = nr.ctx, v = nr.verif, rs = nr.res, d = r.datos, N = d.N, RF = NORMAS[nr.id].ref, X = Pasos();
    const conS = nr.id === "n2026", Cmax = 0.35 * c.S * c.A0;
    X.sec(`Corte basal — ${nr.nombre}`);
    X.p("Corte basal mínimo Q<sub>min</sub>", `Q<sub>min</sub> = I·${conS ? "S·" : ""}A0·P/(6g)`, `${f(c.I, 1)}·${conS ? f(c.S, 2) + "·" : ""}${f(c.A0, 2)}·${f(p.P, 1)}/6`, R(f(v.Qmin, 2), "kN"), RF.Qmin);
    X.p("Coeficiente sísmico máximo C<sub>max</sub>", "C<sub>max</sub> = 0,35·S·A0/g", `0,35·${f(c.S, 2)}·${f(c.A0, 2)}`, R(f(Cmax, 4)), RF.Cmax);
    X.p("Corte basal máximo Q<sub>max</sub>", "Q<sub>max</sub> = I·C<sub>max</sub>·P", `${f(c.I, 1)}·${f(Cmax, 4)}·${f(p.P, 1)}`, R(f(v.Qmax, 2), "kN"), RF.Qmax);
    const res = v.fMin > 1 ? `Q0 = ${f(rs.Q0, 2)} < Q<sub>min</sub> → escalar ×<b>${f(v.fMin, 4)}</b>` : v.fMax < 1 ? `Q0 > Q<sub>max</sub> → fuerzas ×${f(v.fMax, 4)} (opcional)` : "<b>no se escala</b>";
    X.p("Comparación", "Q<sub>min</sub> ≤ Q0 ≤ Q<sub>max</sub>", `${f(v.Qmin, 2)} ≤ ${f(rs.Q0, 2)} ≤ ${f(v.Qmax, 2)}`, res, `${RF.Qmin} / ${RF.Qmax}`);
    X.sec("Deformación de entrepiso");
    const ip = v.pisoCritico - 1;
    X.p(`Deriva de diseño, piso crítico ${v.pisoCritico}`, "(Δ/h)·factor", `${f(rs.driftRel[ip], 6)}·${f(v.fMin, 4)}`, R(f(v.driftDiseno[ip], 6)), RF.deriva);
    X.p("Verificación", `Δ/h ≤ ${f(v.limite, 4)}`, `${f(v.driftDiseno[ip], 6)} ${v.cumpleDeriva ? "≤" : ">"} ${f(v.limite, 4)}`, `<b class="${v.cumpleDeriva ? "si" : "no"}">${v.cumpleDeriva ? "CUMPLE" : "NO CUMPLE"}</b>`, RF.deriva);
    if (v.deltaU !== null) {
      X.sec("Desplazamiento de diseño del techo");
      const Sde = NORMAS[nr.id].SdeElastico(v.Tag, c);
      X.p("Período agrietado T<sub>ag</sub>", "T<sub>ag</sub> = factor·T*", `${f(d.factorTag, 2)}·${f(r.mod.Tast, 4)}`, R(f(v.Tag, 4), "s"), nr.id === "ds117" ? "D.S. 117, art. 9 (≈1,5·T bruto)" : "NCh433:2026, 5.9.5 (Tag según NCh430)");
      X.p("S<sub>de</sub>(T<sub>ag</sub>)", nr.id === "ds117" ? "T²/(4π²)·S<sub>ae</sub>" : "T²/(4π²)·α·A0·C<sub>d</sub>*", "", R(f(Sde * 100, 3), "cm"), RF.Sde);
      X.p("δu", `δu = 1,3·${conS ? "I·" : ""}S<sub>de</sub>(T<sub>ag</sub>)`, `1,3·${conS ? f(c.I, 1) + "·" : ""}${f(Sde * 100, 3)}`, R(f(v.deltaU * 100, 3), "cm") + ` (δu/H = ${f(v.deltaU / p.H[N - 1], 5)})`, RF.deltaU);
    }
    return X.html();
  }

  // Caja desplegable "Cálculo paso a paso" con selectores
  function cajaPasos(r, sel, fn, titulo = "Cálculo paso a paso") {
    const N = r.datos.N, ids = [...Array(N).keys()].map(x => x + 1);
    const ctrls = [];
    if (sel.includes("piso")) ctrls.push(["Piso", h("select", {}, ids.map(i => h("option", { value: i }, "Piso " + i)))]);
    if (sel.includes("modo")) ctrls.push(["Modo", h("select", {}, ids.map(n => h("option", { value: n }, "Modo " + n)))]);
    if (sel.includes("norma")) ctrls.push(["Norma", h("select", { "data-rol": "norma" }, r.normas.map((nr, k) => h("option", { value: k }, nr.nombre)))]);
    const salida = h("div", { class: "memoria" });
    const upd = () => salida.innerHTML = fn(...ctrls.map(([, s2]) => +s2.value));
    ctrls.forEach(([, s2]) => s2.addEventListener("change", upd));
    upd();
    return h("details", { class: "pasos", open: "" },
      h("summary", {}, "🧮 " + titulo),
      ctrls.length ? h("div", { class: "pasos-ctrl" }, ctrls.map(([t, s2]) => h("label", {}, t + " ", s2))) : null,
      salida);
  }

  function memoria(r, n, i, k) {
    return memA(r, i) + memB(r, n) + memC(r, n, k) + memD(r, i, n, k) + memE(r, k);
  }

  /* ---------------- navegación lateral ---------------- */
  let PANEL_ACTUAL = "entrada";
  function mostrarPanel(id) {
    if (!document.getElementById(id)) id = "entrada";
    PANEL_ACTUAL = id;
    document.querySelectorAll(".panel").forEach(p => p.classList.toggle("activo", p.id === id));
    document.querySelectorAll("#menu a").forEach(a => a.classList.toggle("activo", a.dataset.panel === id));
    window.scrollTo({ top: 0 });
    if (location.hash !== "#" + id) history.replaceState(null, "", "#" + id);
  }
  document.querySelectorAll("#menu a").forEach(a => a.addEventListener("click", e => {
    e.preventDefault();
    if (a.classList.contains("req") && !a.classList.contains("listo")) return;
    mostrarPanel(a.dataset.panel);
  }));

  /* Pestañas "Todas / norma" dentro de una sección */
  function pestanasNorma(sec, r) {
    if (r.normas.length < 2) return;
    const cajas = [...sec.querySelectorAll("[data-norma]")];
    const barra = h("div", { class: "pestanas" });
    const activar = id => {
      barra.querySelectorAll("button").forEach(b => b.classList.toggle("activo", b.dataset.id === id));
      cajas.forEach(c => c.hidden = !(id === "todas" || c.dataset.norma === id));
      const k = r.normas.findIndex(nr => nr.id === id), sn = sec.querySelector('.pasos select[data-rol="norma"]');
      if (k >= 0 && sn && +sn.value !== k) { sn.value = k; sn.dispatchEvent(new Event("change")); }
    };
    [["todas", "Todas"], ...r.normas.map(nr => [nr.id, nr.nombre])].forEach(([id, txt]) =>
      barra.append(h("button", { type: "button", "data-id": id, onclick: () => activar(id) }, txt)));
    sec.querySelector("h2").after(barra);
    activar(r.normas[0].id);
  }

  /* Panel de resumen */
  function resumen(r) {
    const d = r.datos, p = r.prop, mo = r.mod, N = d.N;
    const sec = h("section", { id: "resumen", class: "card panel" }, h("h2", {}, "Resumen"));
    const avisos = [...(r.avisos || []), ...r.normas.flatMap(nr => (nr.verif.avisos || []).map(a => `${nr.nombre}: ${a}`))];
    if (avisos.length) sec.append(h("div", { class: "alerta" }, h("b", {}, "Avisos"), h("ul", {}, avisos.map(a => h("li", { html: String(a) })))));
    sec.append(h("div", { class: "kpis" },
      kpi("Pisos", N, ""), kpi("Altura total", f(p.H[N - 1], 2), "m"), kpi("Peso sísmico P", f(p.P, 0), "kN"),
      kpi("T₁", f(mo.T[0], 3), "s"), kpi("T*", f(mo.Tast, 3), "s"),
      kpi("Masa en " + d.nModos + " modos", f(mo.pctAcum[d.nModos - 1], 1), "%", mo.pctAcum[d.nModos - 1] < 90 ? "mal" : "")));
    const grid = h("div", { class: "tarjetas" });
    r.normas.forEach(nr => {
      const v = nr.verif, rs = nr.res;
      grid.append(h("div", { class: "tarjeta " + (v.cumpleDeriva ? "bien" : "mal") },
        h("div", { class: "tarjeta-tit" }, nr.nombre, h("span", { class: "sello" }, v.cumpleDeriva ? "CUMPLE" : "NO CUMPLE")),
        h("dl", {},
          h("dt", {}, "R*"), h("dd", {}, f(nr.ctx.Rast, 3)),
          h("dt", {}, "Corte basal Q0"), h("dd", {}, `${f(rs.Q0, 1)} kN (Q0/P = ${f(rs.Q0 / p.P, 3)})`),
          h("dt", {}, "Qmin / Qmax"), h("dd", {}, `${f(v.Qmin, 1)} / ${f(v.Qmax, 1)} kN`),
          h("dt", {}, "Escala por Qmin"), h("dd", {}, v.fMin > 1 ? "×" + f(v.fMin, 3) : "no"),
          h("dt", {}, "Momento volcante M0"), h("dd", {}, `${f(rs.M0, 0)} kN·m`),
          h("dt", {}, "Desplazamiento techo"), h("dd", {}, `${f(rs.techo * 100 * v.fMin, 3)} cm`),
          h("dt", {}, "Deriva máxima"), h("dd", {}, `${f(v.driftMax, 5)} (piso ${v.pisoCritico}) · límite ${f(v.limite, 4)}`),
          ...(v.deltaU !== null ? [h("dt", {}, "δu techo"), h("dd", {}, `${f(v.deltaU * 100, 2)} cm`)] : [])
        )));
    });
    sec.append(grid);
    sec.append(h("p", { class: "nota" }, "Use la barra lateral para ver el detalle de cada paso del análisis."));
    return sec;
  }
  function kpi(t, v, u, cl = "") {
    return h("div", { class: "kpi " + cl }, h("span", { class: "kpi-t" }, t), h("span", { class: "kpi-v" }, String(v), h("small", {}, " " + u)));
  }

  /* ---------------- tabla editable de pisos ---------------- */
  function filasTabla() { return [...document.querySelectorAll("#tablaPisos tbody tr")]; }
  function leerColumna(k) { // devuelve vector ordenado piso 1..N
    return filasTabla().map(tr => leerNumero(tr.querySelector(`input[data-k="${k}"]`).value)).reverse();
  }
  function escribirTabla(N, vals) { // vals = {h:[], n:[], m:[]} piso 1..N
    const tb = $("#tablaPisos tbody"); tb.innerHTML = "";
    if (!(N >= 1 && N <= 50)) return;
    for (let i = N; i >= 1; i--) {
      const celda = (k) => {
        const v = vals[k][i - 1];
        return h("td", {}, h("input", { type: "text", inputmode: "decimal", "data-k": k, value: (v === undefined || Number.isNaN(v)) ? "" : String(v).replace(".", ",") }));
      };
      tb.append(h("tr", {}, h("td", {}, String(i)), celda("h"), celda("n"), celda("m"), h("td", { class: "cota" }, "")));
    }
    actualizarCotas();
  }
  function actualizarCotas() {
    const hs = leerColumna("h"); let H = 0;
    const cotas = hs.map(x => (H += (x > 0 ? x : NaN)));
    filasTabla().reverse().forEach((tr, i) => {
      tr.querySelector(".cota").textContent = Number.isNaN(cotas[i]) ? "–" : f(cotas[i], 2);
      tr.querySelectorAll("input").forEach(inp => {
        const v = leerNumero(inp.value);
        inp.classList.toggle("invalido", !(v > 0) || (inp.dataset.k === "n" && !Number.isInteger(v)));
      });
    });
  }
  function redimensionar() { // al cambiar N, conserva valores y repite el último
    const N = Number($("#N").value);
    const actual = { h: leerColumna("h"), n: leerColumna("n"), m: leerColumna("m") };
    const ext = v => Array.from({ length: N }, (_, i) => i < v.length ? v[i] : v[v.length - 1]);
    escribirTabla(N, { h: ext(actual.h), n: ext(actual.n), m: ext(actual.m) });
  }
  $("#N").addEventListener("input", () => { redimensionar(); });
  $("#tablaPisos").addEventListener("input", actualizarCotas);
  $("#tablaPisos").addEventListener("keydown", e => { // Enter -> celda de abajo
    if (e.key !== "Enter" || e.target.tagName !== "INPUT") return;
    e.preventDefault();
    const td = e.target.closest("td"), tr = td.parentElement, col = [...tr.children].indexOf(td);
    const sig = tr.nextElementSibling;
    if (sig) sig.children[col].querySelector("input").focus();
  });
  $("#aplicarTodos").addEventListener("click", () => {
    [["todoH", "h"], ["todoN", "n"], ["todoM", "m"]].forEach(([id, k]) => {
      const v = $("#" + id).value.trim();
      if (v !== "") document.querySelectorAll(`#tablaPisos input[data-k="${k}"]`).forEach(inp => inp.value = v);
    });
    actualizarCotas(); actualizarEstructura();
  });
  $("#cargarVectores").addEventListener("click", () => {
    const N = Number($("#N").value), msg = $("#msgPegar");
    const v = { h: leerVector($("#h").value), n: leerVector($("#n").value), m: leerVector($("#m").value) };
    const errores = [];
    for (const k of ["h", "n", "m"]) {
      if ($("#" + k).value.trim() === "") { v[k] = leerColumna(k); continue; }
      if (v[k].length !== N) errores.push(`el vector ${k} tiene ${v[k].length} valores pero N = ${N}`);
      if (v[k].some(x => Number.isNaN(x))) errores.push(`el vector ${k} tiene valores que no son números`);
      if (v[k].some(x => x <= 0)) errores.push(`el vector ${k} tiene valores negativos o cero`);
    }
    if (errores.length) { msg.className = "msg-pegar mal"; msg.textContent = "✘ No se cargó: " + errores.join("; ") + "."; return; }
    escribirTabla(N, v); actualizarEstructura();
    msg.className = "msg-pegar bien"; msg.textContent = "✔ Cargado en la tabla.";
  });

  /* ---------------- dibujo de la estructura (panel derecho) ---------------- */
  function opcionesVista(r) {
    const sel = $("#estVista"), previo = sel.value;
    sel.innerHTML = "";
    sel.append(h("option", { value: "nada" }, "Sin deformar"));
    if (r) {
      r.mod.T.forEach((T, n) => sel.append(h("option", { value: "modo:" + n }, `Modo ${n + 1} (T = ${f(T, 3)} s)`)));
      r.normas.forEach((nr, k) => sel.append(h("option", { value: "srss:" + k }, `Desplazamiento SRSS · ${nr.nombre}`)));
    }
    sel.value = [...sel.options].some(o => o.value === previo) ? previo : "nada";
  }
  function actualizarEstructura() {
    const d = leerFormulario();
    const dims = d.seccion === "rectangular" ? { b: d.b, d: d.dp } : { b: d.a, d: d.a };
    let def = null;
    const v = $("#estVista").value, r = ULTIMO;
    const mismaGeom = r && r.datos.N === d.N && r.datos.h.every((x, i) => x === d.h[i]);
    if (r && mismaGeom && v.startsWith("modo:")) {
      const n = +v.split(":")[1];
      const u = r.mod.Phi.map(row => row[n]);
      def = { u, texto: `Modo ${n + 1}: T = ${f(r.mod.T[n], 3)} s · φ normalizado`, etiquetas: u.map(x => f(x, 3)) };
    } else if (r && mismaGeom && v.startsWith("srss:")) {
      const nr = r.normas[+v.split(":")[1]];
      const u = nr.res.u.map(x => x * 100 * nr.verif.fMin);
      def = { u, texto: `u SRSS ${nr.nombre} [cm] · escala exagerada`, etiquetas: u.map(x => f(x, 2)) };
    }
    const cont = $("#estDibujo"); cont.innerHTML = "";
    cont.append(Estructura.dibujar({ N: d.N, h: d.h, n: d.n, m: d.m, b: dims.b, d: dims.d }, def));
    const fc = d.grado === "OTRO" ? d.fc : HORMIGON.grados[d.grado];
    const Hm = d.h.every(x => x > 0) ? d.h.reduce((a, b) => a + b, 0) : NaN;
    const masa = d.m.every(x => x > 0) ? d.m.reduce((a, b) => a + b, 0) : NaN;
    $("#estInfo").innerHTML = `
      <div><span>Pisos</span><b>${d.N || "–"}</b></div>
      <div><span>Altura total</span><b>${Number.isNaN(Hm) ? "–" : f(Hm, 2) + " m"}</b></div>
      <div><span>Masa total</span><b>${Number.isNaN(masa) ? "–" : f(masa, 1) + " t"}</b></div>
      <div><span>Columnas</span><b>${dims.b > 0 && dims.d > 0 ? (d.seccion === "rectangular" ? `${f(dims.b, 0)}×${f(dims.d, 0)} cm` : `${f(dims.d, 0)}×${f(dims.d, 0)} cm`) : "–"}</b></div>
      <div><span>Hormigón</span><b>${fc > 0 ? (d.grado === "OTRO" ? "" : d.grado + " · ") + "f'c " + f(fc, 0) + " MPa" : "–"}</b></div>
      ${r && mismaGeom ? `<div><span>T₁ / T*</span><b>${f(r.mod.T[0], 3)} / ${f(r.mod.Tast, 3)} s</b></div>` : ""}`;
  }
  $("#estVista").addEventListener("change", actualizarEstructura);
  $("#form").addEventListener("input", actualizarEstructura);
  $("#form").addEventListener("change", actualizarEstructura);

  /* ---------------- ejemplos ---------------- */
  const EJEMPLOS = {
    dos: { N: 2, grado: "G25", a: "50", beta: "1", h: "3 3", n: "4 4", m: "50 50" },
    uno: { N: 1, grado: "G25", a: "50", beta: "1", h: "3", n: "4", m: "80" },
    diez: { N: 10, grado: "G30", a: "60", beta: "1", h: "4 3*9", n: "6*10", m: "70*9 55" },
    irregular: { N: 4, grado: "G25", a: "45", beta: "1", h: "4,5 3 3 2,8", n: "6 5 4 3", m: "65 55 50 40" },
    escalonado: { N: 4, grado: "G25", a: "50", beta: "1", h: "3,5 3 3 3", n: "4 3 2 2", m: "60 45 30 25" }
  };
  document.querySelectorAll("[data-ej]").forEach(b => b.addEventListener("click", () => {
    const e = EJEMPLOS[b.dataset.ej];
    ["N", "grado", "a", "beta"].forEach(k => $("#" + k).value = e[k]);
    $("#seccion").value = "cuadrada"; actualizarSeccion();
    escribirTabla(e.N, { h: leerVector(e.h), n: leerVector(e.n), m: leerVector(e.m) });
    $("#nModos").value = "";
    if (calcular()) mostrarPanel("resumen");
  }));

  /* ---------------- ciclo principal ---------------- */
  function calcular() {
    const d = leerFormulario();
    const r = Calculo.analizar(d);
    const box = $("#errores");
    if (r.errores.length) {
      box.hidden = false;
      box.innerHTML = "<b>Revise los datos:</b><ul>" + r.errores.map(e => `<li>${e}</li>`).join("") + "</ul>";
      $("#resultados").innerHTML = ""; $("#exportarTodo").disabled = true;
      document.querySelectorAll("#menu a.req").forEach(a => a.classList.remove("listo"));
      $("#badgeVerif").textContent = ""; mostrarPanel("entrada");
      ULTIMO = null; opcionesVista(null); actualizarEstructura();
      return false;
    }
    box.hidden = true;
    ULTIMO = r;
    render(r);
    opcionesVista(r);
    actualizarEstructura();
    return true;
  }
  $("#form").addEventListener("submit", e => { e.preventDefault(); if (calcular()) mostrarPanel("resumen"); });
  $("#exportarTodo").addEventListener("click", () => descargarCSV(TABLAS, "tarea3_resultados.csv"));
  // lista de grados
  $("#grado").append(...Object.entries(HORMIGON.grados).map(([g, fc]) => h("option", { value: g }, `${g} (f'c = ${fc} MPa)`)),
    h("option", { value: "OTRO" }, "Otro: ingresar f'c…"));
  $("#grado").value = "G25";
  function actualizarSeccion() {
    const rect = $("#seccion").value === "rectangular";
    $("#lblA").hidden = rect; $("#lblB").hidden = !rect; $("#lblD").hidden = !rect;
    $("#lblFc").hidden = $("#grado").value !== "OTRO";
  }
  $("#seccion").addEventListener("change", actualizarSeccion);
  $("#grado").addEventListener("change", () => { actualizarSeccion(); if ($("#grado").value === "OTRO") $("#fc").focus(); });
  actualizarSeccion();
  escribirTabla(5, { h: [3.5, 3, 3, 3, 3], n: [4, 4, 4, 4, 4], m: [60, 60, 60, 60, 45] });
  calcular();
  mostrarPanel((location.hash || "#entrada").slice(1));
})();
