# ADR-001 — IFClite como motor primario

- **Estado:** Accepted (condicionado al veredicto Go/No-Go de `SPIKE_REPORT.md`)
- **Fecha:** 2026-10-17
- **Contexto:** Se necesita parseo IFC, geometría, renderizado y dibujo 2D en el navegador con licencia compatible y plazo corto.
- **Decisión:** Usar `@ifc-lite/*` detrás de puertos hexagonales; ningún import fuera de `src/infrastructure/ifclite/`.
- **Consecuencias:** (+) velocidad de entrega; (+) sustituible por un kernel propio (`SPEC_CUSTOM_BIM_KERNEL.md`) cambiando solo el adaptador; (−) dependencia de versiones fijadas y de WebGPU (RSK de `RIESGOS.md`).
- **Revisión:** si el Spike devuelve No-Go en T01–T03, reabrir.
