// Verificaciones automáticas del motor de cálculo (Parte 2 de la tarea).
// Ejecutar con:  node tests/verificacion.js
const C = require("../js/calculo.js");
const { NORMAS } = require("../js/normas.js");
let fallas = 0;
const ok = (cond, msg) => { console.log((cond ? "  OK   " : "  FALLA") + "  " + msg); if (!cond) fallas++; };
const base = { grado: "G25", a: 50, beta: 1, suelo: "b", zona: 3, categoria: "II", normas: ["of96", "ds117", "n2026"], factorTag: 1.5 };

console.log("\n(a) Caso analítico de 2 pisos (a, h, n iguales; m1 = m2 = m)");
{
  const d = { ...base, N: 2, h: [3, 3], n: [4, 4], m: [50, 50] };
  const r = C.analizar(d);
  const k = r.prop.k[0], m = 50, wk = Math.sqrt(k / m);
  const w1 = 0.5 * (3 - Math.sqrt(5)), w2 = 0.5 * (3 + Math.sqrt(5)); // ω²/(k/m)
  console.log(`  k = ${k.toFixed(1)} kN/m, √(k/m) = ${wk.toFixed(4)} rad/s`);
  console.log(`  ω1 = ${r.mod.w[0].toFixed(4)}  vs 0,618·√(k/m) = ${(0.618 * wk).toFixed(4)}`);
  console.log(`  ω2 = ${r.mod.w[1].toFixed(4)}  vs 1,618·√(k/m) = ${(1.618 * wk).toFixed(4)}`);
  ok(Math.abs(r.mod.w[0] / wk - Math.sqrt(w1)) < 1e-9, "ω1/√(k/m) = √((3−√5)/2) = 0,6180");
  ok(Math.abs(r.mod.w[1] / wk - Math.sqrt(w2)) < 1e-9, "ω2/√(k/m) = √((3+√5)/2) = 1,6180");
  ok(r.mod.checks.errMPhi < 1e-10, "ΦᵀMΦ = I");
  ok(r.mod.checks.errKPhi < 1e-10, "ΦᵀKΦ = Ω²");
  ok(r.mod.checks.errMasa < 1e-10, "Σ M*n = Σ mi");
}

console.log("\n(b) Límites del programa");
{
  const d = { ...base, N: 1, h: [3], n: [4], m: [80] };
  const r = C.analizar(d);
  const k = r.prop.k[0];
  ok(Math.abs(r.mod.w[0] - Math.sqrt(k / 80)) < 1e-9, "N = 1: ω = √(k/m)");
  ok(Math.abs(r.mod.Mstar[0] - 80) < 1e-9, "N = 1: M* = m (100 % de la masa)");
  const of = r.normas[0];
  ok(Math.abs(of.res.Q0 - of.modos[0].Sa * 80 * 9.81) < 1e-6, "N = 1: Q0 = Sa·m·g");
}
{
  const N = 10;
  const d = { ...base, N, h: Array(N).fill(3), n: Array(N).fill(4), m: Array(N).fill(50) };
  const r = C.analizar(d);
  ok(r.mod.T.every((t, i) => i === 0 || t < r.mod.T[i - 1]), "N = 10: períodos ordenados de mayor a menor");
  ok(r.mod.checks.errMPhi < 1e-9 && r.mod.checks.errKPhi < 1e-9, "N = 10: ortogonalidad");
  ok(Math.abs(r.mod.pctAcum[N - 1] - 100) < 1e-8, "N = 10: masa acumulada 100 %");
  ok(r.normas.every(x => x.res.V.every((v, i) => i === 0 || v <= x.res.V[i - 1] + 1e-9)), "N = 10: corte crece hacia la base");
  // Solución analítica de la viga de corte uniforme: ω_n = 2√(k/m) sin((2n−1)π/(2(2N+1)))
  const k = r.prop.k[0], m = 50;
  const err = r.mod.w.map((w, i) => Math.abs(w - 2 * Math.sqrt(k / m) * Math.sin((2 * i + 1) * Math.PI / (2 * (2 * N + 1))))).reduce((a, b) => Math.max(a, b));
  ok(err < 1e-8, "N = 10 uniforme: ω_n = 2√(k/m)·sin((2n−1)π/(2(2N+1)))");
}
{
  const d = { ...base, N: 3, h: [4.5, 3, 3], n: [6, 4, 2], m: [60, 50, 40] };
  const r = C.analizar(d);
  ok(r.prop.k[0] < 6 * 12 * r.prop.Ec * r.prop.I / 27, "Piso 1 más alto -> rigidez menor que con h = 3 m");
  ok(r.mod.checks.errMPhi < 1e-10, "Columnas y alturas distintas: ΦᵀMΦ = I");
}

console.log("\n(b1) Estructura escalonada (4-3-2-2 columnas)");
{
  const d = { ...base, N: 4, h: [3, 3, 3, 3], n: [4, 3, 2, 2], m: [60, 45, 30, 25] };
  const r = C.analizar(d);
  ok(Math.abs(r.prop.k[1] / r.prop.k[0] - 3 / 4) < 1e-12 && Math.abs(r.prop.k[2] / r.prop.k[0] - 2 / 4) < 1e-12, "k_i proporcional a n_i (k2/k1 = 3/4, k3/k1 = 2/4)");
  ok(r.mod.checks.errMPhi < 1e-10 && r.mod.checks.errMasa < 1e-10, "Escalonado: ortogonalidad y Σ M* = Σ m");
}

console.log("\n(b2) Columnas rectangulares y f'c personalizado");
{
  const d = { ...base, N: 2, h: [3, 3], n: [4, 4], m: [50, 50], seccion: "rectangular", b: 40, dp: 60 };
  const r = C.analizar(d);
  ok(Math.abs(r.prop.I - 0.4 * Math.pow(0.6, 3) / 12) < 1e-12, "I = b·d³/12 con d en la dirección del sismo");
  const r2 = C.analizar({ ...d, b: 60, dp: 40 });
  ok(r2.prop.k[0] < r.prop.k[0], "Girar la columna (d menor) reduce la rigidez");
  const r3 = C.analizar({ ...base, N: 1, h: [3], n: [4], m: [80], grado: "OTRO", fc: 28 });
  ok(Math.abs(r3.prop.EcMPa - 4700 * Math.sqrt(28)) < 1e-9, "f'c personalizado = 28 MPa -> Ec = 4700√28");
  ok(C.validar({ ...base, N: 1, h: [3], n: [4], m: [80], grado: "OTRO", fc: NaN }).some(x => x.includes("f'c")), "Pide f'c si se elige 'Otro'");
}

console.log("\n(c) Validación de datos");
{
  const e = C.validar({ ...base, N: 3, grado: "G27", h: [3, 3], n: [4, -1, 4], m: [50, 50, 50] });
  ok(e.some(x => x.includes("G27")), "Detecta grado de hormigón inexistente");
  ok(e.some(x => x.includes("tiene 2 valor")), "Detecta vector de largo distinto a N");
  ok(e.some(x => x.includes("positivo")), "Detecta valores negativos");
}

console.log("\n(d) Espectros: continuidad D.S. 117 y valores puntuales");
{
  const nor = NORMAS.ds117; const c = nor.ctx({ suelo: "b", zona: 3, categoria: "II" });
  const at = (T) => nor.SaeCm(T, c);
  ok(Math.abs(at(0.32 - 1e-9) - at(0.32 + 1e-9)) / at(0.32) < 0.01, "Sae continuo en Tc (suelo II)");
  ok(Math.abs(at(2.02 - 1e-9) - at(2.02 + 1e-9)) / at(2.02) < 0.01, "Sae continuo en Td (suelo II)");
  const n6 = NORMAS.of96, c6 = n6.ctx({ suelo: "b", zona: 3, categoria: "II" });
  ok(Math.abs(n6.forma(0.30, c6) - 2.75) < 1e-12, "NCh433: α(T0) = 5,5/2 = 2,75");
}

console.log("\n(e) Casos borde detectados en la revisión");
{
  const e = C.validar({ ...base, N: 2, h: [Infinity, 3], n: [4, 4], m: [50, 50] });
  ok(e.some(x => x.includes("finito")), "Rechaza alturas infinitas (antes daba NaN en todos los resultados)");
  ok(C.validar({ ...base, N: 2, h: [3, 3], n: [4, 4], m: [50, 50], factorTag: NaN }).length > 0, "Rechaza Tag/T* no numérico");
  const n26 = NORMAS.n2026;
  ok(["A", "B", "C", "D"].every(s => n26.Cd(8, s) === n26.Cd(5, s)), "Cd*(Tn > 5 s) = Cd*(5 s): no se extrapolan las parábolas de la Tabla 10");
  const N = 10, flex = C.analizar({ ...base, N, a: 30, h: Array(N).fill(3.5), n: Array(N).fill(1), m: Array(N).fill(100) });
  const nr = flex.normas.find(x => x.id === "n2026");
  ok(flex.mod.T[0] > 5 && nr.verif.avisos.some(x => x.includes("Tabla 10")), "Edificio con T1 > 5 s: aviso de Cd* fuera de rango");
  const r = C.analizar({ ...base, N: 2, beta: 0.5, h: [3, 3], n: [4, 4], m: [50, 50] });
  ok(r.normas.find(x => x.id === "ds117").verif.avisos.some(x => x.includes("β")), "Aviso si β < 1 y Tag = 1,5·T* (doble agrietamiento)");
  ok(C.analizar({ ...base, grado: "G17", N: 1, h: [3], n: [4], m: [50] }).avisos.length === 1, "Aviso si f'c < 21 MPa (ACI 318-08 §21.1.4.2)");
  ok(C.analizar({ ...base, N: 5, nModos: 1, h: Array(5).fill(3), n: Array(5).fill(4), m: Array(5).fill(50) }).normas[0].verif.avisos.some(x => x.includes("90")), "Aviso si los modos considerados no llegan al 90 % de la masa");
}

console.log(fallas ? `\n${fallas} verificación(es) fallaron` : "\nTodas las verificaciones pasaron");
process.exit(fallas ? 1 : 0);
