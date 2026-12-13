/* =====================================================================
 * normas.js — Parámetros normativos y espectros de diseño
 * ---------------------------------------------------------------------
 * TODO valor normativo del programa está en este archivo, junto con la
 * norma / tabla / cláusula de donde proviene (lista "fuentes").
 * La tabla de "Trazabilidad normativa" de la página se genera desde aquí.
 *
 * Estado de cada fuente (4° elemento de cada fila de "fuentes"):
 *   true  -> revisado contra el texto oficial de la norma
 *   false -> PENDIENTE: el grupo debe confirmarlo
 * Si cambian un valor, cambien también su fuente.
 * ===================================================================== */

const G = 9.81; // m/s²  (gravedad usada para pasar de g a m/s²)

/* ---------- Hormigón: NCh170:2016 y Ec ---------- */
const HORMIGON = {
  // Grado G -> f'c [MPa] (resistencia especificada a compresión, probeta cilíndrica)
  grados: { G05: 5, G10: 10, G15: 15, G17: 17, G20: 20, G25: 25, G30: 30, G35: 35, G40: 40, G45: 45, G50: 50 },
  // Ec = 4700 √f'c  [MPa]
  Ec: (fc) => 4700 * Math.sqrt(fc),
  fuentes: [
    ["f'c por grado", "G05→5, G10→10, G15→15, G17→17, G20→20, … , G50→50 MPa (grado G = f'c en MPa)", "NCh170:2016, Tabla de clasificación por resistencia a compresión (confirmar n° de tabla)", false],
    ["Ec", "Ec = 4700·√f'c [MPa], hormigón de peso normal", "ACI 318-08 §8.5.1 (adoptado por D.S. N°60 (V. y U.) 2011 y NCh430)", true]
  ]
};

/* ---------- Zonas (A0) ---------- */
const ZONAS = {
  1: { A0: 0.20, Z: 0.50 },
  2: { A0: 0.30, Z: 0.75 },
  3: { A0: 0.40, Z: 1.00 }
};

// Equivalencia de suelos según el enunciado de la tarea (casos a–d)
const SUELOS_CASO = {
  a: { of96: "I",   ds117: "I",   n2026: "A" },
  b: { of96: "II",  ds117: "II",  n2026: "B" },
  c: { of96: "III", ds117: "III", n2026: "C" },
  d: { of96: "III", ds117: "III", n2026: "D" }
};

/* ---------- Funciones auxiliares ---------- */
function alphaNCh433(Tn, T0, p) {
  // Factor de amplificación α = (1 + 4,5 (Tn/T0)^p) / (1 + (Tn/T0)^3)
  const x = Tn / T0;
  return (1 + 4.5 * Math.pow(x, p)) / (1 + Math.pow(x, 3));
}
function RestrellaPeriodo(Tast, T0, R0) {
  // R* = 1 + T* / (0,10 T0 + T*/R0)
  return 1 + Tast / (0.10 * T0 + Tast / R0);
}

/* =====================================================================
 * Cada norma expone:
 *   ctx(datos)          -> parámetros para el edificio (suelo, A0, I, ...)
 *   forma(T, c)         -> forma espectral (α ó Sae/A0)
 *   SaElastico(T, c)    -> pseudo-aceleración elástica [g]
 *   Sa(T, c)            -> pseudo-aceleración de diseño [g] (reducida por R*, con I)
 *   SdeElastico(T, c)   -> desplazamiento espectral elástico [m]
 *   Sd(T, c)            -> desplazamiento espectral de diseño [m] (evaluado con R*)
 *   Qmin(c, P), Qmax(c, P) [kN]
 *   deltaU(Tag, c)      -> desplazamiento de diseño del techo [m] (si aplica)
 *   derivaLimite        -> Δ/h máximo
 *   fuentes             -> filas de la tabla de trazabilidad
 * ===================================================================== */

const NORMAS = {};

/* ------------------------- NCh433 Of.96 Mod.2009 ------------------------ */
NORMAS.of96 = {
  id: "of96",
  nombre: "NCh433 Of.96 Mod.2009",
  suelos: {
    I:   { S: 0.90, T0: 0.15, Tp: 0.20, n: 1.00, p: 2.0 },
    II:  { S: 1.00, T0: 0.30, Tp: 0.35, n: 1.33, p: 1.5 },
    III: { S: 1.20, T0: 0.75, Tp: 0.85, n: 1.80, p: 1.0 }
  },
  importancia: { I: 0.6, II: 1.0, III: 1.2, IV: 1.2 },
  R: 7, R0: 11,
  CmaxFactor: 0.35,           // Cmax = 0,35 S A0/g para R = 7
  derivaLimite: 0.002,
  tipoSuelo(caso) { return SUELOS_CASO[caso].of96; },
  ctx(d) {
    const suelo = this.tipoSuelo(d.suelo);
    return { ...this.suelos[suelo], suelo, A0: ZONAS[d.zona].A0, I: this.importancia[d.categoria] };
  },
  formaNombre: "α",
  forma(T, c) { return alphaNCh433(T, c.T0, c.p); },
  SaElastico(T, c) { return c.A0 * alphaNCh433(T, c.T0, c.p); },
  Sa(T, c) { return c.I * c.A0 * alphaNCh433(T, c.T0, c.p) / c.Rast; },          // ec. (8)
  SdeElastico(T, c) { return Math.pow(T / (2 * Math.PI), 2) * this.SaElastico(T, c) * G; },
  Sd(T, c) { return Math.pow(T / (2 * Math.PI), 2) * this.Sa(T, c) * G; },         // Sd = (T/2π)²·Sa
  Rast(Tast, c) { return RestrellaPeriodo(Tast, c.T0, this.R0); },
  Qmin(c, P) { return c.I * c.A0 * P / 6; },
  Qmax(c, P) { return c.I * this.CmaxFactor * c.S * c.A0 * P; },
  deltaU: null,
  textoDeriva: "5.9.2: Δ medido en el centro de masas con los desplazamientos del análisis modal espectral (espectro reducido por R*), amplificados por el factor de 6.3.7.1 si Q0 < Qmin.",
  fuentes: [
    ["A0", "Zona 1: 0,20g; zona 2: 0,30g; zona 3: 0,40g", "NCh433 Of.96 Mod.2009, 6.2.3.2 y Tabla 6.2", true],
    ["I", "Categoría I: 0,6; II: 1,0; III: 1,2; IV: 1,2", "NCh433 Of.96 Mod.2009, 4.3 y Tabla 6.1", true],
    ["S, T0, T', n, p", "I: 0,90/0,15/0,20/1,00/2,0; II: 1,00/0,30/0,35/1,33/1,5; III: 1,20/0,75/0,85/1,80/1,0", "NCh433 Of.96 Mod.2009, Tabla 6.3", true],
    ["α(Tn)", "(1 + 4,5(Tn/T0)^p) / (1 + (Tn/T0)^3)", "NCh433 Of.96, 6.3.5.2, ec. (9)", true],
    ["Sa", "I·A0·α / R*", "NCh433 Of.96, 6.3.5.1, ec. (8)", true],
    ["R, R0", "Pórticos de hormigón armado: R = 7, R0 = 11", "NCh433 Of.96, 5.7.1 y Tabla 5.1", true],
    ["R*", "1 + T* / (0,10·T0 + T*/R0)", "NCh433 Of.96, 6.3.5.3, ec. (10)", true],
    ["Sd", "(Tn/2π)²·Sa·g", "Relación pseudo-espectral (notación de clases)", true],
    ["Qmin", "I·A0·P / (6g)", "NCh433 Of.96, 6.3.7.1", true],
    ["Qmax", "I·Cmax·P, Cmax = 0,35·S·A0/g (R = 7)", "NCh433 Of.96, 6.3.7.2 y Tabla 6.4", true],
    ["Deriva máx.", "0,002·h en el centro de masas", "NCh433 Of.96, 5.9.2", true]
  ]
};

/* ------------------------------ D.S. N°117 ------------------------------ */
// D.S. 117 (V. y U.) 2010, publicado el 14-feb-2011 (derogado por D.S. 61 el 13-dic-2011).
// Rige NCh433 Of.96 Mod.2009 en todo lo que el decreto no modifica (art. 1).
// Espectro elástico Sae (figura del art. 13): Ta = 0; rama lineal de A0 a αA·A
// entre Ta y Tb; meseta αA·A hasta Tc; 2π/T^p·αV·V hasta Td; 4π²/T²·αD·D después.
NORMAS.ds117 = {
  id: "ds117",
  nombre: "D.S. N°117 (2010)",
  suelos: {
    I:   { S: 0.90, T0: 0.15, Tp: 0.20, n: 0.85, Ta: 0, Tb: 0.13, Tc: 0.22, Td: 2.53, aAA: 1087, aVV: 51.5,  aDD: 25.0, p: 0.8 },
    II:  { S: 1.00, T0: 0.30, Tp: 0.35, n: 0.70, Ta: 0, Tb: 0.20, Tc: 0.32, Td: 2.02, aAA: 1099, aVV: 88.0,  aDD: 37.5, p: 0.6 },
    III: { S: 1.20, T0: 0.75, Tp: 0.85, n: 0.80, Ta: 0, Tb: 0.37, Tc: 0.68, Td: 1.75, aAA: 1142, aVV: 144.0, aDD: 50.0, p: 0.6 }
  },
  importancia: { I: 0.6, II: 1.0, III: 1.2, IV: 1.2 },
  R: 7, R0: 11,
  CmaxFactor: 0.35,
  derivaLimite: 0.002,
  tipoSuelo(caso) { return SUELOS_CASO[caso].ds117; },
  ctx(d) {
    const suelo = this.tipoSuelo(d.suelo), z = ZONAS[d.zona];
    return { ...this.suelos[suelo], suelo, A0: z.A0, Z: z.Z, I: this.importancia[d.categoria] };
  },
  SaeCm(T, c) { // [cm/s²], g = 981 cm/s² (art. 13)
    const A0cm = c.A0 * 981, AA = c.aAA * c.Z, VV = c.aVV * c.Z, DD = c.aDD * c.Z;
    if (T <= c.Ta) return A0cm;
    if (T <= c.Tb) return A0cm + (AA - A0cm) * (T - c.Ta) / (c.Tb - c.Ta);
    if (T <= c.Tc) return AA;
    if (T <= c.Td) return 2 * Math.PI / Math.pow(T, c.p) * VV;
    return 4 * Math.PI * Math.PI / (T * T) * DD;
  },
  formaNombre: "Sae/A0",
  forma(T, c) { return this.SaeCm(T, c) / (c.A0 * 981); },
  SaElastico(T, c) { return this.SaeCm(T, c) / 981; },
  Sa(T, c) { return this.SaElastico(T, c) / (c.Rast / c.I); },                       // art. 12, ec. (9)
  SdeElastico(T, c) { return (T * T / (4 * Math.PI * Math.PI)) * this.SaeCm(T, c) / 100; }, // art. 9 [m]
  Sd(T, c) { return this.SdeElastico(T, c) / (c.Rast / c.I); },                     // Sde evaluado con R*
  Rast(Tast, c) { return RestrellaPeriodo(Tast, c.T0, this.R0); },
  Qmin(c, P) { return c.I * c.A0 * P / 6; },
  Qmax(c, P) { return c.I * this.CmaxFactor * c.S * c.A0 * P; },
  deltaU(Tag, c) { return 1.3 * this.SdeElastico(Tag, c); },                         // art. 9
  textoDeriva: "NCh433 5.9.2 (supletoria, art. 1): Δ en el centro de masas con los desplazamientos del análisis (Sde evaluado con R*). Además, art. 9: desplazamiento de diseño del techo δu = 1,3·Sde(Tag), elástico.",
  fuentes: [
    ["A0, Z", "Zona 1: 0,20g, Z = 0,50; zona 2: 0,30g, Z = 0,75; zona 3: 0,40g, Z = 1,00", "D.S. 117, art. 14 (tabla A0 y Z)", true],
    ["S, T0, T', n", "I: 0,90/0,15/0,20/0,85; II: 1,00/0,30/0,35/0,70; III: 1,20/0,75/0,85/0,80", "D.S. 117, art. 14 (tabla de parámetros que dependen del suelo)", true],
    ["Ta, Tb, Tc, Td, αAA, αVV, αDD, p", "I: 0/0,13/0,22/2,53/1087Z/51,5Z/25,0Z/0,8; II: 0/0,20/0,32/2,02/1099Z/88,0Z/37,5Z/0,6; III: 0/0,37/0,68/1,75/1142Z/144,0Z/50,0Z/0,6", "D.S. 117, art. 14 (tabla del espectro de pseudoaceleraciones elásticas)", true],
    ["Sae(T)", "A0→αAA (Ta–Tb), αAA (Tb–Tc), (2π/T^p)·αVV (Tc–Td), (4π²/T²)·αDD (T > Td); g = 981 cm/s²", "D.S. 117, art. 13 (figura)", true],
    ["Sa", "Sae / (R*/I)", "D.S. 117, art. 12, ec. (9)", true],
    ["I", "Según NCh433 6.2.3 / Tabla 6.1", "D.S. 117, art. 12", true],
    ["R, R0", "Pórticos de H.A.: R = 7, R0 = 11", "NCh433 Of.96 Tabla 5.1 (supletoria, art. 1)", true],
    ["R*", "1 + T*/(0,10·T0 + T*/R0), con T0 del D.S. 117", "NCh433 Of.96 6.3.5.3 (supletoria, art. 1)", true],
    ["Sde", "Sde = T²/(4π²)·Sae", "D.S. 117, art. 9", true],
    ["δu techo", "1,3·Sde(Tag); Tag ≈ 1,5·T* si se usan secciones brutas", "D.S. 117, art. 9", true],
    ["Qmin", "I·A0·P / (6g)", "NCh433 Of.96 6.3.7.1 (supletoria, art. 1)", true],
    ["Qmax", "I·0,35·S·A0·P/g", "NCh433 Of.96 6.3.7.2 y Tabla 6.4 (supletoria), S del D.S. 117", true],
    ["Deriva máx.", "0,002·h", "NCh433 Of.96 5.9.2 (supletoria, art. 1)", true]
  ]
};

/* ------------------------------ NCh433:2026 ----------------------------- */
NORMAS.n2026 = {
  id: "n2026",
  nombre: "NCh433:2026",
  suelos: {
    A: { S: 0.90, T0: 0.15, Tp: 0.20, n: 1.00, p: 2.0 },
    B: { S: 1.00, T0: 0.30, Tp: 0.35, n: 1.33, p: 1.5 },
    C: { S: 1.05, T0: 0.40, Tp: 0.45, n: 1.40, p: 1.6 },
    D: { S: 1.20, T0: 0.75, Tp: 0.85, n: 1.80, p: 1.0 }
  },
  importancia: { I: 0.6, II: 1.0, III: 1.2, IV: 1.2 },
  R: 7, R0: 11,
  CmaxFactor: 0.35,           // Tabla 9, R = 6 o más
  derivaLimite: 0.002,        // Tabla 5, marcos especiales de H.A. vaciado en sitio: Dcm = 0,0020 h
  tipoSuelo(caso) { return SUELOS_CASO[caso].n2026; },
  ctx(d) {
    const suelo = this.tipoSuelo(d.suelo);
    return { ...this.suelos[suelo], suelo, A0: ZONAS[d.zona].A0, I: this.importancia[d.categoria] };
  },
  TmaxCd: 5.0,                // Tabla 10 define Cd* solo hasta Tn = 5,00 s
  Cd(T, suelo) { // Tabla 10 (para Tn > 5,00 s se mantiene Cd*(5,00 s): la tabla no lo define y las parábolas divergen)
    const t = Math.min(T, this.TmaxCd);
    switch (suelo) {
      case "A": return t <= 0.23 ? 1.0 : t <= 2.52 ? -0.055 * t * t + 0.36 * t + 0.92 : 0.08 * t * t - 0.9 * t + 3.24;
      case "B": return t <= 0.47 ? 1.0 : t <= 2.02 ? 0.95 * t + 0.55 : 0.065 * t * t - 0.75 * t + 3.72;
      case "C": return t <= 0.65 ? 1.0 : t <= 2.02 ? 0.57 * t + 0.63 : 0.055 * t * t - 0.63 * t + 2.83;
      case "D": return t <= 0.90 ? 1.0 : t <= 1.75 ? 1.1 * t : 1.93;
    }
    return NaN;
  },
  formaNombre: "α",
  forma(T, c) { return alphaNCh433(T, c.T0, c.p); },
  SaElastico(T, c) { return c.S * c.A0 * alphaNCh433(T, c.T0, c.p); },
  Sa(T, c) { return c.I * c.S * c.A0 * alphaNCh433(T, c.T0, c.p) / c.Rast; },        // ec. (8)
  SdeElastico(T, c) {                                                                // ec. (11), cm -> m
    return (T * T / (4 * Math.PI * Math.PI)) * alphaNCh433(T, c.T0, c.p) * c.A0 * 981 * this.Cd(T, c.suelo) / 100;
  },
  Sd(T, c) { return this.SdeElastico(T, c) / (c.Rast / c.I); },                     // Sde evaluado con R*
  Rast(Tast, c) { return RestrellaPeriodo(Tast, c.T0, this.R0); },
  Qmin(c, P) { return c.I * c.S * c.A0 * P / 6; },
  Qmax(c, P) { return c.I * this.CmaxFactor * c.S * c.A0 * P; },
  deltaU(Tag, c) { return 1.3 * c.I * this.SdeElastico(Tag, c); },                   // ec. (2)
  textoDeriva: "5.9.2 y Tabla 5: Δ en el centro de masas con los desplazamientos del análisis con espectro reducido (C5.9.2), límite Dcm = 0,0020·h para marcos especiales de H.A. vaciado en sitio. Además, 5.9.5: δu = 1,3·I·Sde(Tag), elástico.",
  fuentes: [
    ["A0", "Zona 1: 0,20g; zona 2: 0,30g; zona 3: 0,40g", "NCh433:2026, 6.2.3 y Tabla 7", true],
    ["I", "Categoría I: 0,6; II: 1,0; III: 1,2; IV: 1,2", "NCh433:2026, Tabla 3 y Tabla 6", true],
    ["S, T0, T', n, p", "A: 0,90/0,15/0,20/1,00/2,0; B: 1,00/0,30/0,35/1,33/1,5; C: 1,05/0,40/0,45/1,40/1,6; D: 1,20/0,75/0,85/1,80/1,0", "NCh433:2026, Tabla 8", true],
    ["α(Tn)", "(1 + 4,5(Tn/T0)^p) / (1 + (Tn/T0)^3)", "NCh433:2026, 6.3.4.2, ec. (9)", true],
    ["Sa", "I·S·A0·α / R*", "NCh433:2026, 6.3.4.1, ec. (8)", true],
    ["R, R0", "Marcos especiales de H.A. vaciado en sitio: R = 7, R0 = 11", "NCh433:2026, 5.7 y Tabla 5", true],
    ["R*", "1 + T*/(0,10·T0 + T*/R0)", "NCh433:2026, 6.3.4.3, ec. (10)", true],
    ["Sde", "Tn²/(4π²)·α·A0·Cd* (A0 en cm/s², Sde en cm)", "NCh433:2026, 6.3.4.4, ec. (11)", true],
    ["Cd*", "Funciones de Tn por suelo A–D, definidas para Tn ≤ 5,00 s (sobre 5 s el programa usa Cd*(5 s) y avisa)", "NCh433:2026, Tabla 10", true],
    ["δu techo", "1,3·I·Sde(Tag)", "NCh433:2026, 5.9.5, ec. (2)", true],
    ["Qmin", "I·S·A0·P / (6g)", "NCh433:2026, 6.3.6.1", true],
    ["Qmax", "I·Cmax·P, Cmax = 0,35·S·A0/g (R ≥ 6)", "NCh433:2026, 6.3.6.2 y Tabla 9", true],
    ["Deriva máx.", "Dcm = 0,0020·h (marcos de H.A.)", "NCh433:2026, 5.9.2 y Tabla 5", true]
  ]
};

/* Referencias cortas (tabla / cláusula / ecuación) usadas en el cálculo paso a paso */
NORMAS.of96.ref = {
  A0: "NCh433 Of.96, Tabla 6.2 (6.2.3.2)", I: "NCh433 Of.96, Tabla 6.1 (4.3)", suelo: "NCh433 Of.96, Tabla 6.3",
  R0: "NCh433 Of.96, Tabla 5.1 (5.7.1)", Rast: "NCh433 Of.96, 6.3.5.3, ec. (10)", alpha: "NCh433 Of.96, 6.3.5.2, ec. (9)",
  Sa: "NCh433 Of.96, 6.3.5.1, ec. (8)", Sd: "Pseudo-espectro: Sd = (T/2π)²·Sa·g", Qmin: "NCh433 Of.96, 6.3.7.1",
  Cmax: "NCh433 Of.96, Tabla 6.4 (R = 7)", Qmax: "NCh433 Of.96, 6.3.7.2", deriva: "NCh433 Of.96, 5.9.2", deltaU: null
};
NORMAS.ds117.ref = {
  A0: "D.S. 117, art. 14 (tabla A0 y Z)", I: "D.S. 117, art. 12 → NCh433 Tabla 6.1", suelo: "D.S. 117, art. 14 (tablas de suelo y espectro)",
  Sae: "D.S. 117, art. 13 (figura del espectro)", R0: "NCh433 Of.96, Tabla 5.1 (supletoria, art. 1)", Rast: "NCh433 Of.96, 6.3.5.3, ec. (10) (supletoria)",
  Sa: "D.S. 117, art. 12, ec. (9)", Sde: "D.S. 117, art. 9", Sd: "Enunciado: Sde evaluado con R*", Qmin: "NCh433 Of.96, 6.3.7.1 (supletoria)",
  Cmax: "NCh433 Of.96, Tabla 6.4 (supletoria)", Qmax: "NCh433 Of.96, 6.3.7.2 (supletoria)", deriva: "NCh433 Of.96, 5.9.2 (supletoria)", deltaU: "D.S. 117, art. 9"
};
NORMAS.n2026.ref = {
  A0: "NCh433:2026, Tabla 7 (6.2.3)", I: "NCh433:2026, Tabla 6 (categoría: Tabla 3)", suelo: "NCh433:2026, Tabla 8",
  R0: "NCh433:2026, Tabla 5 (5.7)", Rast: "NCh433:2026, 6.3.4.3, ec. (10)", alpha: "NCh433:2026, 6.3.4.2, ec. (9)",
  Sa: "NCh433:2026, 6.3.4.1, ec. (8)", Cd: "NCh433:2026, Tabla 10", Sde: "NCh433:2026, 6.3.4.4, ec. (11)", Sd: "Enunciado: Sde evaluado con R*",
  Qmin: "NCh433:2026, 6.3.6.1", Cmax: "NCh433:2026, Tabla 9 (R ≥ 6)", Qmax: "NCh433:2026, 6.3.6.2",
  deriva: "NCh433:2026, 5.9.2 y Tabla 5", deltaU: "NCh433:2026, 5.9.5, ec. (2)"
};
HORMIGON.ref = { grado: "NCh170:2016 (grado G = f'c)", Ec: "ACI 318-08 §8.5.1 (D.S. 60)" };

const LISTA_NORMAS = ["of96", "ds117", "n2026"];

if (typeof module !== "undefined") module.exports = { G, HORMIGON, ZONAS, SUELOS_CASO, NORMAS, LISTA_NORMAS, alphaNCh433, RestrellaPeriodo };
