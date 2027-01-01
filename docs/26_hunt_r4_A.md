Estado: CORREGIDO (sin cruzar: el chat B está parado por su límite de uso)
# 26 — Ronda 4, chat A: estado, modelo y entorno

Las dos mitades. 3 errores medios.

## Lista de comprobación
| Zona | Estado | Cómo |
|---|---|---|
| Abrir otro presupuesto con una herramienta abierta | Probado en la aplicación | Diez herramientas: sin errores, y los datos de uno no pasan al otro |
| Dos pestañas | Probado en la aplicación | Un cambio llega a la otra; dos cambios a la vez dejan versiones distintas y la que no se guarda lo sabe |
| Ventana aparte | Pruebas automáticas | `window`, `joint` a `joint5` usan todas las herramientas; las incidencias de calidad ya llegan al visor |
| Almacén del navegador bloqueado | Probado en la aplicación | Arranca, avisa y todas las herramientas se abren |
| Cambiar de idioma con datos a medias | Probado en la aplicación | Lo escrito se conserva y «18,5» vale igual en los tres. Sospecha baja: «1,250» escrito en español y guardado en inglés cambia de valor |
| 60.000 partidas | Probado en la aplicación | Abrir 2,0 s, cambiar una medición 0,25 s, todos los precios 1,0 s, deshacer 0,5 s; 133 MB estables tras abrir 6 veces |
| Modelos: el mismo dos veces, uno oculto, los dos ocultos | Probado en la aplicación | No duplica elementos |
| Modelo sustituido o cerrado, vistas guardadas | Solo pruebas automáticas | |
| Escritorio | Sin probar | Necesita permiso del usuario |

## Errores
### R4-A01 — Un número mal escrito se guarda como otro y dice «guardado»
- Gravedad: media en residuos y calidad, baja en carbono
- Pasos: Gestión de residuos → Estudio → superficie «12abc» → Guardar, y luego «Añadir envases según superficie»
- Pasaba: «guardados», con la superficie de antes, y envases para 100 m²; en calidad, «2o» borraba el tamaño del lote
- Arreglo: se dice que no es un número y no se guarda nada

### R4-A02 — El pliego deja la ventana parada 11,5 segundos con 60.000 partidas
- Gravedad: media
- Arreglo: solo se dibuja lo que se ve. Ahora, 0,9 s en abrirse y 0,4 s parada

### R4-A03 — En mantenimiento solo se pueden elegir las 400 primeras partidas
- Gravedad: media con presupuestos grandes
- Parientes: calidad y medir planos ponían todas las partidas en una lista, y en planos una lista por medición
- Arreglo: con más de 400 partidas se escribe el código, con sugerencias
