Estado: CORREGIDO
# 26 — Segunda revisión de las rondas 2 a 6

El usuario pidió terminar sin el chat B. Lo ha hecho el mismo chat, releyendo los cambios enteros: no son otros ojos.

## Errores
| N.º | Gravedad | Qué pasaba | Arreglo |
|---|---|---|---|
| R7-A01 | Media | «Modifica el precio de A a 30», «mueve A…» o «¿puedes borrar A?» se contestaban con un resumen, como si estuviera hecho. Pariente de R3-A04 | Dice que no entiende la orden. Ante otra pregunta que no entiende, lo dice antes del resumen |
| R7-A02 | Media | Leer un plano PDF tardaba con el cuadrado de su tamaño: 8.000 dibujos, 10 s. Lo causó el arreglo R2-A02 | Los tamaños se buscan una sola vez |
| R7-A03 | Baja | Un segundo capítulo de seguridad, o uno dentro de otro, contaba como obra | Cuentan todos como seguridad |
| R7-A04 | Baja | El aviso de índices provisionales desaparecía si dos importes se anulaban (sospecha de B en la ronda 1) | Se mira cada periodo. Comprobado solo leyendo |

## R1-B02, donde A y B no coincidían
Probado: con 8.000 € previstos, el coste final es 8.000 € antes del pedido de 5.000 €, con el pedido y con su factura. Con 13.000 €, subiría al pedir y bajaría al llegar la factura. Se queda en 8.000 €.

## Ahora con prueba automática
Elección de partida en mantenimiento y en planos, y aviso de cifra ilegible en carbono (`C4-6` a `C4-8`).

## Escritorio
`desktop-check`: 16 de 16, repetido con `b784608`, que incluye esta revisión.
