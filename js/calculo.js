/* =====================================================================
 * calculo.js — Motor de cálculo (sin interfaz)
 * ---------------------------------------------------------------------
 * Unidades de trabajo: kN, m, t  (1 t = 1 kN·s²/m)
 *   masas m [t], rigideces k [kN/m], Ec [kPa = kN/m²], I [m⁴]
 *   desplazamientos internos en m (la interfaz los muestra en cm)
 * Notación de clases:
 *   (K − ω² M) φ = 0,  Φᵀ M Φ = I,  Γn = φnᵀ M 1,  M*n = Γn²,
 *   zn,max = Γn·Sd,n,  u = Σ φn zn  (combinación SRSS)
 * ===================================================================== */

(function (global) {
  // En el navegador, normas.js ya definió G, HORMIGON y NORMAS como globales.
  const NR = (typeof module !== "undefined") ? require("./normas.js") : null;
  const G_ = NR ? NR.G : G, HORMIGON_ = NR ? NR.HORMIGON : HORMIGON, NORMAS_ = NR ? NR.NORMAS : NORMAS;

  /* Sección de columna: cuadrada (lado a) o rectangular (b × d) [cm] */
  function seccion(d) {
    if (d.seccion === "rectangular") return { b: d.b, d: d.dp, rect: true };
    return { b: d.a, d: d.a, rect: false };
  }

  /* ------------------------- Validación de datos ------------------------- */
  function validar(d) {
    const e = [];
    const N = d.N;
    if (!Number.isInteger(N) || N < 1) e.push("El número de pisos N debe ser un entero mayor o igual a 1.");
    if (N > 50) e.push("N máximo permitido: 50 pisos.");
    const finito = x => typeof x === "number" && Number.isFinite(x);
    if (d.grado === "OTRO") {
      if (!finito(d.fc) || !(d.fc > 0)) e.push("Ingrese la resistencia f'c del hormigón personalizado (en MPa, número positivo).");
      else if (d.fc < 5 || d.fc > 120) e.push(`f'c = ${d.fc} MPa está fuera del rango razonable (5–120 MPa). Revise las unidades: f'c va en MPa.`);
    } else if (!(d.grado in HORMIGON_.grados)) e.push(`El grado de hormigón "${d.grado}" no existe en NCh170:2016. Use uno de: ${Object.keys(HORMIGON_.grados).join(", ")}, o elija "Otro" e ingrese f'c.`);
    const dims = seccion(d);
    [["b (ancho, perpendicular al sismo)", dims.b], ["d (alto de sección, en la dirección del sismo)", dims.d]].forEach(([nom, v]) => {
      if (!finito(v) || !(v > 0)) e.push(`La dimensión ${nom} de las columnas debe ser un número positivo (en cm).`);
      else if (v < 15 || v > 300) e.push(`La dimensión ${nom} = ${v} cm parece fuera de rango (15–300 cm). Revise las unidades: va en cm.`);
    });
    if (!finito(d.beta) || !(d.beta > 0) || d.beta > 1.5) e.push("El factor de inercia efectiva β debe estar entre 0 y 1,5 (por defecto 1,0).");
    const vec = (v, nombre, unidad, entero) => {
      if (!Array.isArray(v)) { e.push(`${nombre}: faltan datos.`); return; }
      const malos = v.map((x, i) => Number.isNaN(x) ? i + 1 : 0).filter(Boolean);
      if (malos.length) { e.push(`${nombre}: falta el valor o no es un número en el/los piso(s) ${malos.join(", ")}.`); return; }
      if (Number.isInteger(N) && v.length !== N) e.push(`${nombre}: tiene ${v.length} valor(es) pero N = ${N}. Debe ingresar exactamente ${N} valores, separados por espacios o punto y coma.`);
      v.forEach((x, i) => {
        if (!Number.isFinite(x)) { e.push(`${nombre}: el valor del piso ${i + 1} (${x}) no es un número finito.`); return; }
        if (!(x > 0)) e.push(`${nombre}: el valor del piso ${i + 1} (${x}) debe ser positivo${unidad ? " [" + unidad + "]" : ""}.`);
        if (entero && !Number.isInteger(x)) e.push(`${nombre}: el valor del piso ${i + 1} (${x}) debe ser un número entero.`);
      });
    };
    vec(d.h, "Alturas de entrepiso hi", "m", false);
    vec(d.n, "Número de columnas ni", "", true);
    vec(d.m, "Masas mi", "t", false);
    if (!["a", "b", "c", "d"].includes(d.suelo)) e.push("Tipo de suelo inválido (use a, b, c o d).");
    if (![1, 2, 3].includes(d.zona)) e.push("Zona sísmica inválida (use 1, 2 o 3).");
    if (!["I", "II", "III", "IV"].includes(d.categoria)) e.push("Categoría de ocupación inválida (I a IV).");
    if (!d.normas || d.normas.length === 0) e.push("Seleccione al menos una normativa.");
    if (d.nModos !== undefined && (!Number.isInteger(d.nModos) || d.nModos < 1 || d.nModos > N)) e.push(`El número de modos a considerar debe estar entre 1 y N = ${N}.`);
    if (!finito(d.factorTag) || !(d.factorTag >= 1) || d.factorTag > 3) e.push("El factor Tag/T* debe estar entre 1 y 3 (1,5 por defecto).");
    return e;
  }

  /* ------------------------- Álgebra lineal mínima ------------------------- */
  const zeros = (r, c) => Array.from({ length: r }, () => new Array(c).fill(0));
  const transpose = A => A[0].map((_, j) => A.map(r => r[j]));
  const matmul = (A, B) => A.map(r => B[0].map((_, j) => r.reduce((s, a, k) => s + a * B[k][j], 0)));

  // Valores y vectores propios de una matriz simétrica (método de Jacobi cíclico)
  function jacobi(Ain) {
    const n = Ain.length, A = Ain.map(r => r.slice()), V = zeros(n, n);
    for (let i = 0; i < n; i++) V[i][i] = 1;
    for (let sweep = 0; sweep < 100; sweep++) {
      let off = 0;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += A[i][j] * A[i][j];
      if (off < 1e-22 * (1 + A.reduce((s, r, i) => s + r[i] * r[i], 0))) break;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
        if (Math.abs(A[p][q]) < 1e-300) continue;
        const th = (A[q][q] - A[p][p]) / (2 * A[p][q]);
        const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
        const c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (let k = 0; k < n; k++) { // filas/columnas p,q
          const akp = A[k][p], akq = A[k][q];
          A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k++) {
          const apk = A[p][k], aqk = A[q][k];
          A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk;
        }
        for (let k = 0; k < n; k++) {
          const vkp = V[k][p], vkq = V[k][q];
          V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq;
        }
      }
    }
    return { valores: A.map((r, i) => r[i]), vectores: V };
  }

  /* ------------------------- Propiedades del modelo ------------------------- */
  function propiedades(d) {
    const N = d.N;
    const fc = d.grado === "OTRO" ? d.fc : HORMIGON_.grados[d.grado]; // MPa
    const EcMPa = HORMIGON_.Ec(fc);                   // MPa
    const Ec = EcMPa * 1000;                         // kN/m²
    const dims = seccion(d);
    const b = dims.b / 100, dd = dims.d / 100;       // m
    const a = dd;
    const I = d.beta * b * Math.pow(dd, 3) / 12;     // m⁴  (I = β·b·d³/12, flexión en la dirección del sismo)
    const k = d.h.map((h, i) => d.n[i] * 12 * Ec * I / Math.pow(h, 3)); // kN/m
    const M = zeros(N, N), K = zeros(N, N);
    for (let i = 0; i < N; i++) {
      M[i][i] = d.m[i];
      K[i][i] = k[i] + (i + 1 < N ? k[i + 1] : 0);
      if (i + 1 < N) { K[i][i + 1] = -k[i + 1]; K[i + 1][i] = -k[i + 1]; }
    }
    const masaTotal = d.m.reduce((s, x) => s + x, 0);   // t
    const P = masaTotal * G_;                             // kN (peso sísmico)
    const H = []; d.h.reduce((s, h, i) => (H[i] = s + h), 0); // cota de cada piso [m]
    return { fc, EcMPa, Ec, a, b, dd, rect: dims.rect, I, k, M, K, masaTotal, P, H };
  }

  /* ------------------------- Análisis modal ------------------------- */
  function modal(d, prop) {
    const N = d.N, m = d.m;
    // A = M^-1/2 K M^-1/2 (simétrica) -> mismo espectro que (K, M)
    const A = zeros(N, N);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) A[i][j] = prop.K[i][j] / Math.sqrt(m[i] * m[j]);
    const { valores, vectores } = jacobi(A);
    const orden = valores.map((v, i) => i).sort((i, j) => valores[i] - valores[j]);
    const w2 = orden.map(i => valores[i]);
    // φ = M^-1/2 ψ  -> queda normalizado ΦᵀMΦ = I
    let Phi = zeros(N, N);
    orden.forEach((col, n) => { for (let i = 0; i < N; i++) Phi[i][n] = vectores[i][col] / Math.sqrt(m[i]); });
    // Convención de signo como en clases: φ del piso 1 positivo (φ1n = 1 antes de normalizar)
    for (let n = 0; n < N; n++) if (Phi[0][n] < 0) for (let i = 0; i < N; i++) Phi[i][n] *= -1;

    const w = w2.map(x => Math.sqrt(Math.max(x, 0)));
    const f = w.map(x => x / (2 * Math.PI));
    const T = w.map(x => 2 * Math.PI / x);
    const Gamma = [], Mstar = [];
    for (let n = 0; n < N; n++) {
      let g = 0; for (let i = 0; i < N; i++) g += Phi[i][n] * m[i];
      Gamma.push(g); Mstar.push(g * g);
    }
    const masaTotal = prop.masaTotal;
    let acum = 0;
    const pct = Mstar.map(x => 100 * x / masaTotal);
    const pctAcum = pct.map(x => (acum += x));
    const nMax = Mstar.indexOf(Math.max(...Mstar));
    const Tast = T[nMax];

    // Comprobaciones internas
    const PhiT = transpose(Phi);
    const PMP = matmul(matmul(PhiT, prop.M), Phi);
    const PKP = matmul(matmul(PhiT, prop.K), Phi);
    let errMPhi = 0, errKPhi = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      errMPhi = Math.max(errMPhi, Math.abs(PMP[i][j] - (i === j ? 1 : 0)));
      errKPhi = Math.max(errKPhi, Math.abs(PKP[i][j] - (i === j ? w2[i] : 0)) / Math.max(...w2));
    }
    const sumMstar = Mstar.reduce((s, x) => s + x, 0);

    // Método de clases: φ con φ1n = 1, masa y rigidez modal (M̄n, K̄n), luego φ̄ = φ/√M̄n
    const PhiUno = zeros(N, N), Mbar = [], Kbar = [];
    for (let n = 0; n < N; n++) {
      for (let i = 0; i < N; i++) PhiUno[i][n] = Phi[i][n] / Phi[0][n];
      let mb = 0, kb = 0;
      for (let i = 0; i < N; i++) {
        mb += m[i] * PhiUno[i][n] ** 2;
        for (let j = 0; j < N; j++) kb += PhiUno[i][n] * prop.K[i][j] * PhiUno[j][n];
      }
      Mbar.push(mb); Kbar.push(kb);
    }
    // Ecuación característica det(K − λM) = Σ coef[k]·λ^k (Faddeev–LeVerrier sobre A = M^-1/2 K M^-1/2)
    const cp = new Array(N + 1).fill(0); cp[N] = 1;
    let Mk = zeros(N, N);
    const I = zeros(N, N); for (let i = 0; i < N; i++) I[i][i] = 1;
    for (let k = 1; k <= N; k++) {
      const AM = matmul(A, Mk);
      Mk = AM.map((r, i) => r.map((x, j) => x + cp[N - k + 1] * I[i][j]));
      const AMk = matmul(A, Mk);
      let tr = 0; for (let i = 0; i < N; i++) tr += AMk[i][i];
      cp[N - k] = -tr / k;
    }
    const detM = m.reduce((s, x) => s * x, 1) * (N % 2 ? -1 : 1);
    const polinomio = cp.map(c => c * detM);   // polinomio[k] = coeficiente de λ^k

    return {
      w, w2, f, T, Phi, Gamma, Mstar, pct, pctAcum, nMax, Tast, PhiUno, Mbar, Kbar, polinomio,
      checks: { PMP, PKP, errMPhi, errKPhi, sumMstar, masaTotal, errMasa: Math.abs(sumMstar - masaTotal) / masaTotal }
    };
  }

  /* ------------------------- Análisis espectral por norma ------------------------- */
  function espectral(normaId, d, prop, mod) {
    const nor = NORMAS_[normaId];
    const N = d.N, nM = d.nModos || N;
    const c = nor.ctx(d);
    c.Rast = nor.Rast(mod.Tast, c);
    const modos = [];
    for (let n = 0; n < N; n++) {
      const T = mod.T[n];
      const Sa = nor.Sa(T, c);
      // Sd: "enunciado" usa la definición de cada norma; "clases" usa Sd = Sa/ω² para todas
      const Sd = d.metSd === "clases" ? Sa * G_ / mod.w2[n] : nor.Sd(T, c);
      modos.push({
        n: n + 1, T, forma: nor.forma(T, c), SaE: nor.SaElastico(T, c), Sa,
        SdeE: nor.SdeElastico(T, c), Sd, Cd: nor.Cd ? nor.Cd(T, c.suelo) : null,
        incluido: n < nM
      });
    }
    // Respuesta modal
    const u = [], drift = [], F = [], V = [], M0 = [], Q = [];
    for (let n = 0; n < nM; n++) {
      const { Sa, Sd } = modos[n], Gm = mod.Gamma[n];
      const un = [], fn = [];
      for (let i = 0; i < N; i++) {
        un.push(mod.Phi[i][n] * Gm * Sd);                 // m
        fn.push(d.m[i] * mod.Phi[i][n] * Gm * Sa * G_);   // kN
      }
      Q.push(mod.Mstar[n] * Sa * G_);                       // Qn = M*n·Sa,n (kN)
      const dn = un.map((x, i) => x - (i > 0 ? un[i - 1] : 0));
      const Vn = fn.map((_, i) => fn.slice(i).reduce((s, x) => s + x, 0));
      const M0n = fn.reduce((s, x, i) => s + x * prop.H[i], 0);
      u.push(un); drift.push(dn); F.push(fn); V.push(Vn); M0.push(M0n);
    }
    const srss = arr => arr[0].map((_, i) => Math.sqrt(arr.reduce((s, r) => s + r[i] * r[i], 0)));
    const abss = arr => arr[0].map((_, i) => arr.reduce((s, r) => s + Math.abs(r[i]), 0));
    const uS = srss(u);
    const driftModal = srss(drift);                                   // SRSS de las derivas de cada modo
    const driftResta = uS.map((x, i) => x - (i > 0 ? uS[i - 1] : 0));   // Δi = ui − ui−1 con u SRSS (clases)
    const res = {
      u: uS, drift: d.metDeriva === "modal" ? driftModal : driftResta, driftModal, driftResta,
      F: srss(F), V: srss(V),
      M0: Math.sqrt(M0.reduce((s, x) => s + x * x, 0)),
      porModo: { u, drift, F, V, M0, Q }
    };
    res.Q0 = res.V[0];
    res.Q0abs = abss(V)[0];
    res.techo = res.u[N - 1];
    res.techoAbs = abss(u)[N - 1];
    res.driftRel = res.drift.map((x, i) => x / d.h[i]);

    // Verificaciones normativas
    const P = prop.P;
    const Qmin = nor.Qmin(c, P), Qmax = nor.Qmax(c, P);
    const fMin = res.Q0 < Qmin ? Qmin / res.Q0 : 1;           // escala desplazamientos y fuerzas
    const fMax = res.Q0 > Qmax ? Qmax / res.Q0 : 1;           // solo fuerzas (opcional)
    const driftDiseno = res.driftRel.map(x => x * fMin);
    const driftMax = Math.max(...driftDiseno);
    const pisoCritico = driftDiseno.indexOf(driftMax) + 1;
    const Tag = d.factorTag * mod.Tast;
    const verif = {
      Qmin, Qmax, QminP: Qmin / P, QmaxP: Qmax / P, Q0P: res.Q0 / P,
      fMin, fMax, escalar: fMin > 1 ? "min" : fMax < 1 ? "max" : "no",
      driftDiseno, driftMax, pisoCritico, limite: nor.derivaLimite,
      cumpleDeriva: driftMax <= nor.derivaLimite + 1e-12,
      cumpleQmin: res.Q0 >= Qmin, cumpleQmax: res.Q0 <= Qmax,
      Tag, deltaU: nor.deltaU ? nor.deltaU(Tag, c) : null,
      textoDeriva: nor.textoDeriva,
      masa90: mod.pctAcum[nM - 1] >= 90
    };
    // Avisos (no impiden el cálculo, pero el usuario debe revisarlos)
    const avisos = [];
    if (!verif.masa90) avisos.push(`Los ${nM} modos considerados suman ${mod.pctAcum[nM - 1].toFixed(1)} % de la masa (< 90 %): Q0 y los desplazamientos quedan subestimados.`);
    if (nor.TmaxCd && mod.T.slice(0, nM).concat([Tag]).some(t => t > nor.TmaxCd))
      avisos.push(`Hay períodos (Tn o Tag) mayores que ${nor.TmaxCd.toFixed(2)} s, fuera del rango de la Tabla 10 (Cd*). Se usó Cd*(${nor.TmaxCd.toFixed(2)} s) para esos períodos; el edificio es muy flexible, revise los datos.`);
    if (nor.deltaU && d.beta < 1 && d.factorTag > 1)
      avisos.push(`β = ${d.beta} < 1 (inercia ya agrietada) y Tag = ${d.factorTag}·T*: el factor 1,5 es para períodos calculados con sección bruta; con β < 1 use Tag/T* = 1.`);
    verif.avisos = avisos;
    return { id: normaId, nombre: nor.nombre, ctx: c, R: nor.R, R0: nor.R0, formaNombre: nor.formaNombre, modos, res, verif, nModos: nM };
  }

  /* ------------------------- Análisis completo ------------------------- */
  function analizar(d) {
    const errores = validar(d);
    if (errores.length) return { errores };
    const prop = propiedades(d);
    const mod = modal(d, prop);
    const avisos = [];
    if (prop.fc < 21) avisos.push(`f'c = ${prop.fc} MPa < 21 MPa: ACI 318-08 §21.1.4.2 exige f'c ≥ 21 MPa en marcos especiales sismorresistentes.`);
    const normas = d.normas.map(id => espectral(id, d, prop, mod));
    return { errores: [], avisos, datos: d, prop, mod, normas };
  }

  const API = { validar, propiedades, modal, espectral, analizar, jacobi };
  if (typeof module !== "undefined") module.exports = API;
  else global.Calculo = API;
})(typeof window !== "undefined" ? window : globalThis);
