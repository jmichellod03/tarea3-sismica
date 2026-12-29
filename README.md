# Análisis modal espectral — Tarea 3 Ingeniería Sísmica

Programa web (HTML + JavaScript, sin instalación) que hace el análisis modal espectral de un edificio plano de marcos de hormigón armado de N pisos según **NCh433 Of.96 Mod.2009**, **D.S. N°117** y **NCh433:2026**.

**Usar en línea:** https://jmichellod03.github.io/tarea3-sismica/
**Usar sin internet:** descargue el repositorio (botón verde *Code → Download ZIP*), descomprímalo y abra `index.html` con doble clic (Chrome, Edge o Firefox).

---

## Manual de uso

El manual oficial de una página está en [`docs/manual_uso.pdf`](docs/manual_uso.pdf) (fuente LaTeX: `docs/manual_uso.tex`). Resumen:

1. **Ingrese los datos** en la sección *1. Datos de entrada*:
   | Dato | Unidad | Cómo escribirlo |
   |---|---|---|
   | N (número de pisos) | – | entero ≥ 1 |
   | Grado G del hormigón | – | G17, G20, G25, … G60 (NCh170:2016, Tabla 1), u **Otro** para ingresar f'c [MPa] |
   | Sección de columna | cm | **Cuadrada** (lado a) o **Rectangular** b × d, con d en la dirección del sismo: I = β·b·d³/12 |
   | β (inercia efectiva) | – | 1 por defecto (sección bruta) |
   | Alturas h<sub>i</sub> | m | tabla por piso (o pegar vector `3,5 3 3 3`) |
   | Columnas n<sub>i</sub> | – | tabla por piso (enteros) |
   | Masas m<sub>i</sub> | t | tabla por piso |
   | Suelo (caso a–d), zona (1–3), categoría (I–IV), normas | – | listas desplegables |
   - Los datos por piso se escriben en la **tabla editable** (piso superior arriba). Al cambiar N la tabla se ajusta sola. *Rellenar todos los pisos* copia un valor a todas las filas.
   - *Pegar vectores*: permite pegar h, n y m desde Excel o texto (separados por espacios, tabulaciones o `;`, coma decimal; `3*10` = diez veces 3). Si el largo no coincide con N, avisa y no carga.
   - *Modos a considerar*: vacío = todos (N). *Factor T<sub>ag</sub>/T\**: 1,5 por defecto (período agrietado ≈ 1,5 × período con sección bruta, D.S. 117 art. 9).
2. Presione **Calcular**. Si hay errores (vector de largo distinto a N, valores negativos, grado inexistente, …) aparece un mensaje rojo explicando qué corregir.
3. **Resultados**: se navega con la **barra lateral** (una sección a la vez). *Resumen* muestra los valores clave y si cumple cada norma; en c), d) y e) hay pestañas por norma.
   - **a) Modelo:** f'c, Ec, I, k<sub>i</sub>, matrices M y K, masa total y P.
   - **b) Modal:** ω, f, T, Φ normalizada, Γ, M\* y % acumulado, T\*; aviso si no se llega al 90 % de masa; comprobaciones internas ΦᵀMΦ = I, ΦᵀKΦ = Ω², ΣM\* = Σm (y comparación con 0,618/1,618 en el caso de 2 pisos iguales).
   - **c) Espectral:** A0, suelo, I, R, R0, T\*, R\* y por modo α, Sa, Sde, Sd.
   - **d) Respuesta SRSS:** u, Δ, Δ/h, F, V por piso; Q0, Q0/P, M0; ABSSUM de referencia.
   - **e) Verificaciones:** Qmin/Qmax con cláusula y factor de escala; deriva vs límite; δu; mensaje **CUMPLE / NO CUMPLE**.
   - **f) Gráficos:** espectros con T<sub>n</sub>, formas modales, perfiles de u, Δ/h y V.
   - **Trazabilidad normativa:** cada parámetro con su norma, tabla o cláusula.
   - **Cálculo paso a paso:** al inicio de cada sección a) a e) hay una caja desplegable con las fórmulas y los valores reemplazados (eligiendo piso, modo y norma).
   - **Memoria de cálculo:** elija modo, piso y norma para ver el cálculo con los valores reemplazados.
4. **Estructura analizada** (panel derecho): dibujo del marco que se actualiza al escribir los datos (pisos, alturas, columnas por piso, masas). Después de calcular, el selector superpone la forma de cada modo o el desplazamiento SRSS de cada norma (escala exagerada).
5. **Exportar:** cada tabla tiene un botón **CSV**; *Exportar todas las tablas* genera un único archivo. Los CSV usan `;` y coma decimal, y abren directo en Excel (configuración Chile). *Imprimir / PDF* genera un PDF de la página.
6. Botones **Cargar ejemplo**: 2 pisos (caso analítico), 1 piso, 10 pisos y pisos irregulares.

---

## Estructura del código

| Archivo | Contenido |
|---|---|
| `index.html` | Página y formulario |
| `js/normas.js` | **Todos los parámetros normativos** con su fuente (aquí se corrigen valores) |
| `js/calculo.js` | Motor de cálculo: K, M, valores propios (Jacobi), modal, espectral, SRSS, verificaciones |
| `js/graficos.js` | Gráficos SVG (sin librerías externas) |
| `js/ui.js` | Lectura del formulario, validación, tablas, CSV, memoria de cálculo |
| `css/style.css` | Estilos |
| `tests/verificacion.js` | Verificaciones automáticas (Parte 2): `node tests/verificacion.js` |
| `docs/bitacora_IA.md` | Plantilla de la bitácora de uso de IA |

Convenciones (notación de clases): unidades kN, m, t; ΦᵀMΦ = I; Γ<sub>n</sub> = φ<sub>n</sub>ᵀM1; M\*<sub>n</sub> = Γ<sub>n</sub>²; z<sub>n</sub> = Γ<sub>n</sub>·S<sub>d,n</sub>; F<sub>n</sub> = Mφ<sub>n</sub>Γ<sub>n</sub>S<sub>a,n</sub>·g. Sd: Of.96 → (T/2π)²·Sa·g; D.S. 117 y NCh433:2026 → Sde·I/R\*.

---

## Cómo trabajar en equipo con GitHub

### Invitar a un compañero como colaborador
1. Entre a https://github.com/jmichellod03/tarea3-sismica/settings/access
2. **Add people** → escriba el usuario de GitHub o correo de su compañero → **Add to repository** (rol *Write*).
3. Su compañero acepta la invitación desde el correo o en https://github.com/notifications. Desde ahí puede editar.

### Editar el código
- **Desde el navegador (lo más simple):** abra el archivo en GitHub → ícono del lápiz ✏️ → edite → *Commit changes*. O presione la tecla `.` en el repositorio para abrir un editor VS Code en el navegador.
- **En su computador:** `git clone https://github.com/jmichellod03/tarea3-sismica.git`, edite, y luego `git add . && git commit -m "mensaje" && git push`. Antes de empezar a trabajar haga `git pull` para traer los cambios del otro.
- Para probar los cambios, abra `index.html` en el navegador y recargue (F5).

### Publicación (GitHub Pages)
La página se publica sola desde la rama `main` en https://jmichellod03.github.io/tarea3-sismica/ (1–2 minutos después de cada commit). Si no está activa: *Settings → Pages → Source: Deploy from a branch → main / (root) → Save*.
