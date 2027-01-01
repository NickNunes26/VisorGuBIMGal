# 22 — Errores de BC3 y 5D: áreas 1 (leer) y 2 (escribir) — Claude

**Fecha:** 2026-12-30. **Rama:** `feat/bc3-5d`. **Norma:** FIEBDC-3/2024 (el PDF que cita `docs/21` §2).

Cada error se ha reproducido al menos dos veces. «En la aplicación» quiere decir en Chrome, con WebGL 2; «por script», llamando desde Node a las mismas funciones que usa la aplicación. No se ha leído el informe de Gemini sobre estas áreas, así que puede haber coincidencias.

**En `main`:** todos son solo de esta rama, porque `src/domain/cost/` y la exportación a BC3 no existen en `main`.

En los ejemplos, `CAB` es esta cabecera, y la partida `A` cuelga del capítulo `1#`:

```text
~V|x|FIEBDC-3/2020|t||ANSI||2|
~K||0\0\0\0\0|3\2\\3\3\\2\2\2\2\2\2\2\2\EUR\|
~C|R##||T|0|
~D|R##|1#\1\1\|
~C|1#||Uno|0|
~D|1#|A\1\10\|
```

## Resumen

| Id | Severidad | Error | ¿Avisa? |
|---|---|---|---|
| L1 | Crítica | Una certificación con un capítulo compartido vuelve de su BC3 con el doble de dinero | No |
| L2 | Alta | Un porcentaje cuyo código no lleva `%` no se suma al precio | No |
| L3 | Alta | Al importar una certificación, la segunda partida con el mismo código borra la primera | No |
| L4 | Alta | QTO escribe 0,000 en elementos pequeños y los cuenta como incluidos | No |
| L5 | Alta | Guardar cambia la medición de una partida con factor y sin líneas | No |
| L6 | Alta | Guardar borra la descomposición de un concepto sin `~C` propio (también con sinónimos) | Al leer, sí; al guardar, no |
| L7 | Media | Un capítulo que no cuelga de la raíz desaparece, y al guardar se pierde su contenido | No |
| L8 | Media | El mismo modelo abierto dos veces duplica la exportación | No |
| L9 | Media | Un BC3 en 850 con mayúsculas acentuadas se lee mal, y el visor dice que «se han leído bien» | Engaña |
| L10 | Media | Los caracteres que se cambian por `?` al exportar no se avisan | No |
| L11 | Media | La diferencia con el total del archivo se calla hasta el 0,001 % o 1 céntimo por concepto | No |
| L12 | Media | Si el precio de `~C` no coincide con el de `~D`, no se dice | No |
| L13 | Media | Una fórmula que no se entiende deja la partida a 0, aunque el archivo dé el total | Sí |
| L14 | Media | Un segundo `~K` con campos vacíos pone a 0 GG, BI e IVA | No |
| L15 | Baja | La fecha de certificación en formato corto se cambia por la de hoy o la del archivo | No |
| L16 | Baja | Varios menores (ver abajo) | — |

---

## L1 — Una certificación con un capítulo compartido vuelve con el doble de dinero (crítica)

**Condición:** el mismo capítulo cuelga de dos sitios (la norma lo permite: la posición de `~M` los distingue) y una de sus partidas está certificada en uno y a 0 en el otro.

**Pasos**
1. Abrir un BC3 con los bloques `A#` y `B#`, los dos con el capítulo `S#`, y en él `P`: 10 m³ a 20 €. Cada bloque tiene su `~M`: `~M|S#\P|1\1\1\|10|…` y `~M|S#\P|2\1\1\|10|…`.
2. «Certificaciones» → «Nueva» → certificar 10 en la partida del bloque A y nada en la del B. A origen: 200,00 €.
3. «Exportar BC3» e importar ese mismo archivo.

**Esperado:** 200,00 € (10 × 20). **Real:** 400,00 €, el 100 % del presupuesto, y solo el aviso de que cambia de número.

| Certificado | Vuelve | Debía ser |
|---|---|---|
| A = 10, B = 0 | A = 10, B = 10: 400 € | 200 € |
| A = 4, B = 0 | A = 4, B = 4: 160 € | 80 € |
| A = 0, B = 10 | A = 10, B = 10: 400 € | 200 € |
| A = 4, B = 7 | Bien: 220 € | 220 € |

El archivo queda mal para cualquier programa: al abrirlo como presupuesto, su total escrito es 200 y sus partidas suman 400.

**Evidencia:** en la aplicación, `ui\budget2\cert-typed.png` y `ui\budget2\cert-back.png`.

**Causa:** `bc3Write.ts:422` no escribe `~M` si la partida no tiene líneas ni etiqueta, que es como `certification.ts:420` deja las que están a 0. El `~D` del capítulo se escribe una sola vez, con las cantidades del primer sitio. Al leer, `bc3Read.ts:146` da a quien no tiene medición la de su gemela.
**Arreglo:** escribir siempre `~M`, también con total 0. La norma lo pide: «deberá figurar siempre este registro, exista o no desglose de mediciones».

## L2 — Un porcentaje cuyo código no lleva `%` no se suma al precio (alta)

**Archivo:** `CAB` y
```text
~C|A|m|Zanja|30.90|
~D|A||O1\1\1\CI01;\M1\1\1\CI01;\CI01\1\0.03\\|
~C|O1|h|Peon|10|  ~C|M1|m|Tubo|20|  ~C|CI01|%|Medios aux||
```

**Esperado:** (10 + 20) × 1,03 = 30,90 €; por 10, **309,00 €**. Norma, `~D`: el CODIGO_PORCENTAJE «tiene codificación libre, ya que el código no se utiliza para determinar sobre qué líneas aplicar el porcentaje».
**Real:** precio 30,00 €, PEM **300,00 €**, sin avisos. El mismo archivo con el código `%CI` da 309,00 €.

**Evidencia:** en la aplicación, `ui\budget2\porcentaje.png`.
**Causa:** `amounts.ts:63`, `isPercentCode` solo mira si el código tiene `%` o `&`.
**Arreglo:** tratar también como porcentaje todo código que otra línea de la misma descomposición nombre en su cuarto subcampo.

## L3 — Importar una certificación: la segunda partida con el mismo código borra la primera (alta)

**Pasos**
1. Presupuesto con `A` solo en el capítulo 1 (100 m).
2. Importar una certificación con `A` en el capítulo 1 (60) y otra vez en un capítulo 2 que el presupuesto no tiene (15).

**Esperado:** 75, o 60 con el aviso de que hay una partida sin sitio. **Real:** **15**, y `unmatchedItems` vacío.

**Evidencia:** por script, `matchCertification` devuelve `{"1/A":15}`.
**Causa:** `certification.ts:369` asigna en vez de sumar, y la búsqueda por código no mira si esa partida ya la ocupa otra por su ruta.
**Arreglo:** resolver primero las rutas exactas; después, sumar por código o contar la partida como no encontrada.

## L4 — QTO escribe 0,000 en elementos pequeños y los cuenta como incluidos (alta)

**Pasos:** en una copia de `building-5d.ifc`, convertir las 6 parrillas en piezas de 0,1 × 0,2 × 0,02 m (0,0004 m³). QTO → «Calcular» → «BC3» → «Volumen».

**Esperado:** 0,002 m³, o los 6 «fuera» con su motivo. El código lo promete: «never silently written as 0» (`qtoBudget.ts`). **Real:** «36 elementos incluidos», ninguno fuera, y la partida con **0,000 m³**. En el archivo, las seis líneas llevan `1.00\0.000`.

El error no es solo el cero. Diez elementos iguales, por script:

| Volumen de cada uno (m³) | Suma real | Exportado | Error |
|---|---|---|---|
| 0,0004 | 0,004 | 0,000 | −100 % |
| 0,0006 | 0,006 | 0,010 | +67 % |
| 0,0014 | 0,014 | 0,010 | −29 % |
| 0,0026 | 0,026 | 0,030 | +15 % |
| 0,05 | 0,500 | 0,500 | 0 % |

Con 10.000 pernos de 0,0004 m³ se pierden 4 m³. En el puente real, 360 de los 492 elementos miden menos de 0,05 m³; ninguno llega a 0.

**Evidencia:** en la aplicación, `ui\qto4\pernos.png` y `ui\qto4\pernos.bc3`.
**Causa:** `qtoBudget.ts:493` redondea cada elemento a 3 decimales, y la comprobación de «no positivo» (línea 194) se hace antes de redondear.
**Arreglo:** usar más decimales en `~K` y en las líneas cuando los elementos sean pequeños, y dejar fuera, con motivo, lo que aun así quede en 0.

## L5 — Guardar cambia la medición de una partida con factor y sin líneas (alta)

**Archivo:** `CAB` con `~D|1#|A\100\0.034\|` y `~C|A|m|Z|10|`. Pasa sin `~M` y también con `~M|1#\A|1\1\|0.034||`.

**Esperado:** 3,40 × 10 = **34,00 €** antes y después de guardar. **Real:** al leerlo, 34,00 €. Escrito y vuelto a leer, 3,00 y **30,00 €**, sin aviso. Certificada al 100 %, la partida vuelve con 3,0 de 3,4.

En la aplicación afecta a la exportación de certificaciones, que es lo que hoy vuelve a escribir un presupuesto abierto.

**Evidencia:** por script.
**Causa:** `bc3Write.ts:367` divide la medición entre el factor y redondea el resultado a los decimales de medición: 0,034 pasa a 0,03 y luego se multiplica por 100.
**Arreglo:** conservar el rendimiento leído, o escribir el cociente con los decimales que hagan falta para recuperar la medición.

## L6 — Guardar borra la descomposición de un concepto sin `~C` propio (alta)

**Archivo 1:** `CAB` y `~D|A|O1\1\3\|~C|O1|h|Peon|7|`, sin `~C|A|`.
**Archivo 2,** correcto según la norma («la disposición de registros es completamente libre»): el capítulo contiene `ALT`, y la descomposición de `ALT` llega antes que `~C|A\ALT|m|Zanja|21|`.

**Esperado:** 3 × 7 × 10 = **210,00 €** antes y después. **Real:** 210,00 € al leer y **0,00 €** al volver a leer lo escrito. El escritor no avisa.

Con el archivo 2, además, la partida sale sin título ni unidad y con el aviso «Conceptos que se usan pero no se describen», aunque sí está descrita.

**Evidencia:** por script. Lo destapó la prueba con archivos dañados: `planta.bc3` alterado al azar cambiaba de total al reescribirse en 47 de 138 casos, casi siempre por esto.
**Causa:** `bc3Write.ts:292` sale antes de escribir `~D` y `~T` si el concepto es `missing`. En los sinónimos, `bc3Read.ts:378` descarta el sinónimo si ya se había usado como código.
**Arreglo:** escribir `~D` y `~T` aunque falte `~C`; al leer un `~C` con sinónimos, unir los conceptos que ya existan con esos códigos.

## L7 — Un capítulo que no cuelga de la raíz desaparece (media)

**Archivo:** `CAB`, `~C|A|m|Z|2|` y, sin mencionarlo en `~D|R##|`: `~C|2#||Dos|500|~D|2#|B\1\100\|~C|B|m|Y|5|`.

**Esperado:** un aviso de que 500 € no están en el presupuesto. **Real:** PEM 20,00 € y ningún aviso. Si `B` tiene `~M`, sí avisa (`orphanMeasurement`). Al reescribir, `~D|2#|…` no se guarda en ninguno de los dos casos y el contenido del capítulo se pierde, contra «guardar sin perder nada» (`docs/21` §4).

**Evidencia:** en la aplicación, `ui\budget2\suelto.png`; la pérdida al guardar, por script.
**Causa:** `bc3Read.ts:629`: con una sola raíz no se mira qué queda fuera. El escritor solo escribe el `~D` de los capítulos del árbol.
**Arreglo:** avisar de los capítulos sin padre, y conservar su `~D`.

## L8 — El mismo modelo abierto dos veces duplica la exportación (media)

**Pasos:** abrir dos copias de `building-5d.ifc` → QTO → «BC3».

**Esperado:** un aviso de que hay GUID repetidos. **Real:** 72 elementos en vez de 36, 6,048 m³ de pilares en vez de 3,024, y cada GUID dos veces en la misma partida, sin avisos.

**Evidencia:** en la aplicación, `ui\qto3\dobles.png` y `ui\qto3\dobles.bc3`.
**Causa:** `qtoBudget.ts:323` quita repetidos por modelo y número de elemento, no por GUID.
**Arreglo:** contar los GUID repetidos entre modelos, avisar en la vista previa y ofrecer dejarlos una vez.

## L9 — Un BC3 en 850 con mayúsculas acentuadas se lee mal, y el visor dice que está bien (media)

**Archivo:** declara `850`, con `HORMIGÓN EN CIMENTACIÓN` y `DEMOLICIÓN Y EXCAVACIÓN`.

**Real:** `HORMIGàN EN CIMENTACIàN`, con el aviso «Las letras no están en el juego que dice el archivo; **se han leído bien**». Lo declarado era correcto. Pasa también con un archivo 850 escrito por el propio visor. Con siete títulos variados (con `É` y `Ñ`) acierta.

Al revés, un ANSI con viñetas y comillas tipográficas y pocas tildes (`• Suministro • Colocación`) se lee como 850: `ò Suministro ò Colocaci¾n`. Se corrige a mano en «Letras».

**Evidencia:** en la aplicación, `ui\budget2\dos850.png`; las viñetas, por script.
**Causa:** `charset.ts:59-73`. `Ó` en 850 es el byte 0xE0, que cuenta como letra ANSI; `Ó`, `Í`, `Á` y `Ú` de 850 no están en `DOS_LETTERS`. En ANSI, 0x95 (•), 0x85 (…) y 0xA0 cuentan como letras de DOS.
**Arreglo:** comparar por contexto (una `à` entre mayúsculas no es verosímil), exigir más pruebas para contradecir lo declarado, y no afirmar que «se han leído bien».

## L10 — Los caracteres cambiados por `?` al exportar no se avisan (media)

**Pasos:** el IFC de L4, con nombres como `Perno ⌀16 Z1` → exportar en ANSI.

**Esperado:** un aviso, que `writeBc3` ya devuelve (`charset`, `sanitizedText`, `longCode`). **Real:** el archivo dice `Perno ?16 Z1` y la aplicación, nada. La exportación de certificaciones tampoco los enseña.

**Evidencia:** en la aplicación, `ui\qto4\pernos.bc3`.
**Causa:** `Bc3ExportDialog.tsx:137` y `CertificationPanel.tsx:92` no usan `warnings`.
**Arreglo:** enseñarlos antes de guardar y proponer UTF-8.

## L11 — La diferencia con el total del archivo se calla (media)

**Archivo:** total escrito 10.000.090; una partida de 10.000.000.
**Esperado:** «El archivo dice…, pero sus partidas suman…». **Real:** PEM 10.000.000,00 € y nada más: faltan 90 € sin decirlo. En el `guadix` real se callan 925 pesetas.

`docs/21` §6 pide enseñar `pem` y `stated` solo si no coinciden, pero el margen que decide si coinciden es mayor que un redondeo.

**Evidencia:** en la aplicación, `ui\budget2\margen.png`.
**Causa:** `amounts.ts:263`: admite el mayor entre 0,01 por concepto y 0,001 % del total.
**Arreglo:** mantener el margen para elegir la lectura, pero enseñar siempre la diferencia si no es 0, aunque sea en tono neutro.

## L12 — Precio de `~C` distinto del de `~D`, sin decirlo (media)

**Archivo:** `CAB`, `~C|A|m|Zanja|50|~D|A|O1\1\1\|~C|O1|h|Peon|10|`, sin total en la raíz.
**Real:** PEM 100,00 € con precio 10, que es lo que manda la norma. Pero nada dice que el archivo ponía 50 (500,00 €). `docs/21` §8 pide «mostrar la diferencia con `~C`, no ocultarla», y la norma también lo sugiere.

**Evidencia:** por script. La ficha (`BudgetItemDetail.tsx:232`) solo avisa en el caso contrario, cuando se usa el precio escrito.
**Arreglo:** un aviso con el número de partidas cuyo precio difiere, y los dos precios en la ficha.

## L13 — Una fórmula que no se entiende deja la partida a 0 (media)

**Archivo:** `CAB`, `~C|A|m|Zanja|2|~M|1#\A|1\1\|45|3\ATAN2(b,c)\\1\1\\|`.
**Esperado:** 45, el total del archivo; `ATAN2(x,y)` está en el anexo 2 de la norma. **Real:** medición 0,00 e importe 0,00 €, con tres avisos. También fallan `2,5*b`, `2(a+b)` y `a*b=`, que no son de la norma.

**Evidencia:** en la aplicación, `ui\budget2\formula.png`.
**Causa:** falta `ATAN2` en `measurement.ts:26`, y `sumOf` (`bc3Read.ts:756`) trata una línea sin valor como 0.
**Arreglo:** añadir `ATAN2`; si una fórmula no se puede calcular y hay total escrito, usar ese total y avisar.

## L14 — Un segundo `~K` con campos vacíos pone a 0 GG, BI e IVA (media)

**Archivo:** `~K||5\13\6\0\21||` y después `~K|2\2\2\3\2\2\2\2\EUR\|||`.
**Esperado:** siguen el 13, el 6 y el 21 %. Norma: «los campos vacíos se considerarán SIN INFORMACIÓN, no con información nula». **Real:** todos a 0, sin aviso: PEC y total salen iguales al PEM.

**Evidencia:** por script. No se ha visto en ningún archivo real.
**Causa:** `bc3Read.ts:284` sustituye siempre los porcentajes.
**Arreglo:** cambiar solo los que vengan escritos.

## L15 — La fecha de certificación en formato corto se cambia por otra (baja)

**Archivo:** certificación con fecha `0427` (abril de 2027, MMAA según la norma).
**Real:** 2026-12-30, la fecha de la cabecera o, si no hay, la de hoy, sin aviso. Lo mismo con `401`, `27` y las de 5 o 7 dígitos. El siglo también difiere: la norma pone el corte en 80 y el código en 70, así que `010175` da 1975 y no 2075.

**Evidencia:** por script. **Causa:** `certification.ts:132-134` y `379`.
**Arreglo:** leer los formatos cortos, completar con 0 los impares y avisar si no se entiende.

## L16 — Menores (baja)

| Qué | Detalle | Dónde |
|---|---|---|
| `NUL` no se interpreta | La norma lo usa para vaciar un texto; aquí el resumen pasa a ser «NUL» | `bc3Read.ts`, `readConcept` y `readText` |
| Presupuesto de partidas alzadas tomado por banco de precios | Sin tipo en `~V`, sin `~M` y todo con cantidad 1: no enseña importes ni PEM, aunque el archivo dé un total de 3.000 €. Al guardarlo queda como tipo 1 | `bc3Read.ts:212` |
| GUID fuera de la norma de IFC | Se exporta `#abc-123`, y el lector lo deja en el comentario: ese elemento no se enlaza, y no se cuenta como «sin GUID» | `bc3Read.ts:170`, `qtoBudget.ts` |
| Bordillos en m³ | La lista de clases dice `ifckern`; la clase es `IfcKerb`. Con longitud declarada, sale en m³ y no en m | `qtoBudget.ts:136` |
| Segunda divisa de `~K` | Al reescribir se pierden los decimales y el nombre de las divisas siguientes; los precios quedan | `bc3Write.ts`, `emitCoefficients` |
| Un byte suelto en un UTF-8 | Todo el texto pasa a leerse como ANSI (`HormigÃ³n`), sin aviso de letras. Se corrige a mano | `charset.ts`, `decodeBc3` |
| Muchos porcentajes con prefijos distintos | 20.000 en un capítulo (0,3 MB): 30 s con el PC cargado, en el Worker. Es un caso artificial | `amounts.ts`, `RunningSum` |

---

## Tests

- `t226` y `t228` tienen límites de tiempo y fallan con el PC ocupado («bounded», «round-trip took 12382 ms»). Solos, pasan los dos. No es un error del visor, pero pueden dar falsos fallos.
- Los tests de ida y vuelta no ven L1, L5 ni L6: ni el ejemplo ni los archivos reales tienen capítulos compartidos certificados a medias, factores sin líneas o conceptos sin `~C`. Faltan esos casos.

## Probado y correcto

- **Aritmética:** 20.000 importes al azar y 300 presupuestos completos (líneas, partidas, PEM, GG, BI, PEC e IVA) contra un cálculo aparte con enteros exactos: ninguna diferencia. Incluye cantidades negativas.
- **Los 8 archivos reales y el ejemplo:** leer → escribir → leer en ANSI, 850, 437 y UTF-8 da el mismo PEM. En ANSI y UTF-8, árbol, mediciones y textos son iguales, salvo un carácter reservado en `guadix` y otro en `planta`, que se sustituyen como dice `docs/21`. En 850 y 437 cambian además los caracteres que no existen en ellos.
- **Totales por capítulo:** en 7 de los 8 archivos coinciden los que vienen escritos. En `corsam` difieren 7, y ya se sabía que se contradice.
- **Certificaciones al azar:** 20 por archivo, exportadas e importadas: iguales.
- **Lector:** sin `~V`, `~K` o `~M`; BOM; archivo vacío; cortado (avisa); números con separador de miles (avisa y no inventa); subtotales con datos; medición negativa; partida repetida sin posición.
- **Archivos dañados:** unos 2.100 cortados o alterados: ningún cierre ni error interno. Capítulos que se contienen en cadena, 20.000 niveles de descomposición, 100.000 paréntesis y 60.000 repeticiones acaban en menos de 5 s.
- **Exportación desde QTO:** 3.600 combinaciones de agrupación, medición y letras con datos al azar vuelven a leerse igual.
- **Puente real, en la aplicación:** 12 archivos con las cinco agrupaciones. Comprobados con un lector aparte en Python: 492 líneas y 492 GUID distintos, los mismos totales en todas las agrupaciones, `~M` igual a la suma de sus líneas y a `~D`, y ningún código de más de 20 caracteres.
- `pnpm run typecheck`, `t225` a `t238` y `budget-check` en `gl2` (todas las comprobaciones): pasan.

## Sin probar

- La aplicación de escritorio, y los modos `gpu` y `none`.
- Exportar con un trazado (PK reales) o con conjuntos de selección en la aplicación: el puente no los tenía, así que esas dos agrupaciones dieron un solo capítulo. Por script, los tramos PK sí se han probado; los conjuntos, solo sin ninguno definido.
- La pareja `first.ifc` + `first.bc3` en 3D, que es del área 3.
- Textos en gallego e inglés de estos diálogos.
- Archivos de cientos de MB.

## Sospechas sin confirmar

- `~K` sin divisa y sin las dos posiciones vacías: los decimales podrían leerse corridos (`bc3Read.ts`, `full.at === 12`). El caso probado dio un resultado correcto, pero no distingue bien.
- En QTO, un muro con `NetFootprintArea` y sin área lateral neta podría exportarse con la huella como m² (orden de `AREA_KEYS`). Ese orden ya está en `main`; aquí pasa a un presupuesto.
- Si se cancela el diálogo de guardar, QTO podría decir que se ha exportado: `QtoPanel.tsx` no mira la respuesta. Las certificaciones sí la miran.

## Evidencias

Capturas, archivos y scripts están fuera del repositorio, en una carpeta temporal que se puede borrar:
`(carpeta temporal, no conservada)`
