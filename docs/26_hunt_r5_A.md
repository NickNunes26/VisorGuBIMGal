Estado: CORREGIDO (sin cruzar: el chat B está parado por su límite de uso)
# 26 — Ronda 5, chat A: historias completas

Ningún error crítico ni alto en esta ronda: no hace falta la 5b.

## Lista de comprobación
| Punto | Estado | Cómo |
|---|---|---|
| Cambio de ojos | No se ha podido | Las dos mitades de las rondas 2 a 4 son del mismo chat |
| Historia A | Cálculo, con Node | 750 obras al azar: modificado, tres certificaciones, facturas, revisión, resultados, tesorería, libros, guardar y abrir. Cada cifra comparada con una cuenta aparte en céntimos enteros: sin diferencias |
| Historia A en pantalla | Pruebas automáticas | `joint` a `joint5` |
| Historia B | Cálculo, con Node | Los 8 presupuestos reales: modificado, comparación, tres meses, cobros, tesorería, libros, guardar y abrir: sin diferencias |
| Repetir los arreglos críticos y altos | Pruebas automáticas | `t278` a `t283` |

## Falsas alarmas
- El total de dos presupuestos reales cambiaba al volver a abrirlos: la prueba escribía el archivo sin `budgetToSave`, que la aplicación siempre usa.
- Un modificado no se podía aplicar: la línea elegida era un capítulo vacío.
