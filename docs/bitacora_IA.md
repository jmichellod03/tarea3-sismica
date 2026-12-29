# Bitácora de uso de IA — Tarea 3

> Versión antigua. La bitácora actual, con la tabla de la Guía de Trabajo Autónomo, está en `bitacora_IA.tex` (PDF: `bitacora_IA.pdf`).

## 1. Herramientas y versiones
| Herramienta | Versión / modelo | Uso |
|---|---|---|
| Claude (Anthropic), Claude Code | Claude Opus 5.5 | Estructura del programa, código HTML/JS, búsqueda de parámetros normativos |
| | | |

## 2. Instrucciones principales (prompts)
1. "necesito que me ayudes a hacer el programa, necesito que sea una pagina web pero utilicemos un repositorio en github para que un amigo pueda ver el codigo y lo pueda editar tambien" (+ enunciado PDF de la Tarea 3).
2. "usa las normas que tengo en mi pc" (+ PDF de NCh433 Of.96 Mod.2009 y NCh433:2026).
3. …

## 3. Errores o invenciones de la IA detectados (mínimo 3)
Formato sugerido: qué dijo la IA → cómo lo detectamos → cómo se corrigió → fuente correcta.

| # | Error / invención de la IA | Cómo se detectó | Corrección | Fuente |
|---|---|---|---|---|
| 1 | La primera versión modeló la NCh433:2026 copiando el D.S. 61 (sin el texto oficial) y mantuvo δu = 1,3·Sde(Tag), sin el factor I. | Al leer la NCh433:2026, 5.9.5, ec. (2), aparece δu = 1,3·**I**·Sde(Tag). | Se agregó I en `deltaU` de NCh433:2026. | NCh433:2026, 5.9.5 |
| 2 | Supuso que el D.S. 117 usa el mismo espectro α(T) de la NCh433 con otros parámetros de suelo. | El texto del D.S. 117 (Ley Chile) define un espectro distinto (Ta, Tb, Tc, Td, αAA, αVV, αDD, Z, p) y Sa = Sae/(R*/I). | Se programó el espectro por tramos del art. 13 y la tabla del art. 14. | D.S. 117, arts. 12–14 |
| 3 | Citó las ecuaciones de la NCh433 Of.96 como "ec. 6-8, 6-9, 6-10". | En el PDF de la norma las ecuaciones están numeradas (8), (9) y (10). | Se corrigieron las citas en `normas.js`. | NCh433 Of.96, 6.3.5 |
| 4 | (completar por el grupo) | | | |

## 4. Verificaciones independientes realizadas por el grupo
- Caso analítico de 2 pisos (ω = 0,618√(k/m) y 1,618√(k/m)) deducido a mano y comparado con el programa.
- Casos límite: N = 1, N = 10, columnas distintas por piso, alturas distintas (`node tests/verificacion.js`).
- Revisión de la tabla de **Trazabilidad normativa** contra las normas (filas marcadas ⚠ pendientes).
