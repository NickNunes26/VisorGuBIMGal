Estado: CORREGIDO (sin cruzar: el chat B está parado por su límite de uso)
# 26 — Ronda 6, chat A: aspecto y uso

Mirado en español a 1366×768, en inglés a 800×600 y, solo el panel, en gallego a 1400×900 y 1920×1080. Ventana aparte: solo pruebas automáticas.

## Por orden de importancia
| N.º | Qué pasa | Qué se cambia | Riesgo |
|---|---|---|---|
| U1 | 11 iconos sin texto en la barra; a 800×600 la barra ocupa cuatro filas | «Informes» con texto y un menú «Herramientas» con nombres, el mismo menú del planificador | El foco al cerrar cada herramienta |
| U2 | «Comparar con el modelo» también compara presupuestos y ofertas | «Comparar» | Ninguno |
| U3 | Las cifras de las tablas de resumen están a la izquierda en cinco herramientas | A la derecha, como en el resto | Ninguno |
| U4 | El Excel rápido falla sin decir nada | Se dice en pantalla | Ninguno |
| U5 | PDF: «portrait» en el pie, apartados 1, 5, 3, 4 en seguridad, empieza por el 3 en mantenimiento, «60m», «1 operaciones», descripciones cortadas | Textos en su idioma, números seguidos, «60 meses», descripciones en varias líneas | Más páginas |
| U6 | «Deshacer» parece una pestaña más en compras y resultados | Separado a la derecha | Ninguno |
| U7 | El asistente, con descuento o IVA, dice «PEM … (0,00 €)» | Total de antes y de después | Ninguno |
| U8 | La nota de residuos queda pegada a la tabla | Separación | Ninguno |
| U9 | «Acerca de» no cuenta el presupuesto abierto | Lo dice | Ninguno |

## Reglas comunes
- Un botón sin texto solo si es de los de siempre (cerrar, ampliar, deshacer, borrar).
- Las cifras, a la derecha. Las unidades, escritas.
- Lo que falla se dice donde se ha pulsado.
- Nada de piezas nuevas si ya hay una: menú `ToolMenu`, avisos `notice`.

## Error encontrado
### R6-B01 — En gallego, las cifras se escriben y se leen en el idioma del navegador
- Gravedad: alta (cantidad equivocada sin aviso)
- Pasos: navegador en inglés, aplicación en gallego, escribir «1,250»
- Esperado: 1,25. Real: 1250
- Causa: Chrome no trae los datos del gallego y usa los de su idioma; se veía «€ 464,00» en los PDF
- Arreglo: `intlTag` en `src/shared/i18n/format.ts`, en todos los sitios que escriben o leen cifras y fechas
- Limitación: sin esos datos, los meses de las fechas salen en español

## Clics, antes y después
| Tarea | Antes | Ahora |
|---|---|---|
| Abrir una herramienta | 1, adivinando entre 11 iconos | 2, con su nombre |
| Informes | 1, en un icono | 1, con su nombre |
| El resto | Sin cambios | Sin cambios |

## Añadido después
- U10: los códigos largos salen enteros en los PDF, en letra más pequeña si no caben.
- U11: «Letras» pasa a llamarse «Codificación».
- U12: «Lonxitude» y el «Importe» de la descomposición, con más sitio.

## Pruebas finales
Tipos sin errores, 146 archivos de pruebas y 57 pruebas de navegador en cada uno de los tres modos (`gpu`, `gl2`, `none`), con el código de `8fb1df6`.

# Segunda pasada de la interfaz (la mitad de Gemini, hecha por A)

Mirado: las vistas y diálogos en gallego a 1366×768, el modo de edición en español, el panel acoplado en inglés a 800×600, la ventana aparte, los 21 informes PDF en los tres idiomas, los libros de Excel (leyendo el archivo), un presupuesto vacío y otro de 10.000 partidas. Un programa buscó texto cortado, poco contraste, controles sin nombre y controles fuera de la ventana; se probó con cuatro fallos puestos a propósito y los encontró todos.

| N.º | Qué pasaba | Qué se ha cambiado |
|---|---|---|
| U13 | Títulos y códigos de «Pliego» con contraste 4,3:1 (hace falta 4,5) | El azul para textos, también en otros tres diálogos |
| U14 | A 800×600, acoplado, la barra tapaba la tabla | Se abre sobre el modelo si la ventana es pequeña. No se guarda como preferencia |
| U15 | Textos cortados en las tablas de los PDF, también los que propone la aplicación | Enteros, en letra más pequeña si no caben |
| U16 | El pliego hablaba de «~L/~Q/~J» | «Sin texto técnico ni cláusulas de pliego» |
| U17 | «Deshacer» de los cambios, pegado a las cifras | A la derecha, como en compras y resultados |
| U18 | La fecha del diálogo de informes se salía y tapaba su calendario | Cabe en su mitad |
| U19 | «Presupuesto guardado» en ámbar, como un aviso | En el color del texto |
| U20 | Descripciones y dos títulos cortados en las hojas de Excel | En varias líneas, y las columnas con sitio para su título |
| U21 | Con el detalle abierto, «% PEM» quedaba fuera | El detalle es algo más estrecho |

## Las seis tareas de quien empieza
| Tarea | Clics, sin contar el cuadro del sistema |
|---|---|
| Abrir un presupuesto | 3: pestaña 4D, Presupuesto, Abrir BC3 |
| Cambiar un precio | 2 y escribir: Editar, celda |
| Certificar un mes | 2 y escribir: Certificaciones, Nueva |
| Imprimir | 2: Informes / Excel, Exportar PDF |
| Comparar ofertas | 3: Comparar, Ofertas de contratistas, Añadir ofertas |
| Guardar | 1 |

Duda que queda: el presupuesto se abre desde la pestaña «4D», donde quien empieza quizá no lo busque. No se ha movido: cambiaría la pantalla principal del visor.

## Tamaño
10.000 partidas: abrir, 1,5 s; cambiar de vista, menos de 0,4 s, con el ordenador ocupado.

# Pantalla principal (pedido por el usuario)

| Tarea | Clics antes | Ahora |
|---|---|---|
| Abrir el panel del presupuesto | 2: pestaña 4D, Presupuesto | 1: Presupuesto |
| Abrir la planificación | 2: pestaña 4D, Abrir planificador | 1: Planificación |
| Abrir un BC3 sin modelo | 2: la flecha de «Abrir IFC», Abrir presupuesto BC3 | 1: en la pantalla de inicio |

- Nombres: QTO → Mediciones, 4D → Obra 4D, Planos y DXF → Planos, IDS → Requisitos (IDS), BCF → Incidencias (BCF).
- Los seis iconos de la izquierda, con su nombre debajo. La barra pasa de 44 a 64 px.
- En una ventana de menos de 1000 px, el panel izquierdo empieza cerrado: el modelo pasa de 136 a 436 px a 800×600.
- No se ha quitado ninguna función. Prueba nueva: `main-screen-check.mjs`.

## Pruebas finales
Con `b784608`: 148 archivos de pruebas, 58 pruebas de navegador en cada modo y `desktop-check` 16 de 16.
