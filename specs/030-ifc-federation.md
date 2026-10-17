# 030 — Federación de modelos IFC

Estado: Draft · Implementa: `application/use-cases/federation/` · Tests: `tests/unit/application/federation.test.ts`

## Requisitos
- **FR-030-1** Identidad de elemento = `(modelId, expressId)`; usar `elementKey()` para Map/Set. Nunca `expressId` solo.
- **FR-030-2** `LoadIfcUseCase` registra el modelo como `loading`, parsea, carga geometría y pasa a `ready`. Si falla, queda `error` con `errorMessage`, y se liberan parser y renderer.
- **FR-030-3** `RemoveModelUseCase` libera geometría (renderer) y memoria (parser) antes de borrar el registro.
- **FR-030-4** `ToggleVisibilityUseCase` e `IsolateElementsUseCase` solo operan sobre modelos `ready`; `isolate(null | [])` restaura.
- **FR-030-5** Los IFC no se fusionan ni se modifican; la alineación manual vive en `ModelRecord.displayTransform`.

## Pendiente
Cola con concurrencia limitada de cargas (SPEC §10), GlobalIds ausentes/duplicados, test con fixtures reales (`FIX-01` + `FIX-03`, SPK-T02) cuando el Spike emita su informe.
