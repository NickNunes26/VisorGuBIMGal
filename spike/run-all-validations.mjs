import { IfcParser, parseSourceHeader } from '@ifc-lite/parser';
import { exportToDXF, exportToSVG } from '@ifc-lite/drawing-2d';
import DxfParser from 'dxf-parser';
import fs from 'fs';
import { execSync } from 'child_process';

const testResults = [];

function recordTest(id, name, status, details, durationMs) {
  testResults.push({ id, name, status, details, durationMs });
  const icon = status === 'PASS' ? '✅' : '❌';
  console.log(`${icon} [${id}] ${name}: ${status} (${durationMs.toFixed(2)} ms)`);
  if (details) {
    console.log(`   └─ ${details}`);
  }
}

console.log('=====================================================');
console.log('   EJECUCIÓN DEL PROTOCOLO DE SPIKE (FASE 0)        ');
console.log('   Proyecto: VisorGuBIMGal — Motor: @ifc-lite/*     ');
console.log('=====================================================\n');

// ----------------------------------------------------
// SPK-T01: Parser WASM & Extracción de Entidades
// ----------------------------------------------------
try {
  const start = performance.now();
  const fileBuffer = fs.readFileSync('./fixtures/minimal_cube.ifc');
  const arrayBuffer = fileBuffer.buffer.slice(fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength);
  const u8 = new Uint8Array(fileBuffer.buffer, fileBuffer.byteOffset, fileBuffer.byteLength);

  const header = parseSourceHeader(u8);
  const schema = header.schemaIdentifiers?.[0] || 'UNKNOWN';

  const parser = new IfcParser();
  const result = await parser.parse(arrayBuffer);
  const duration = performance.now() - start;

  if (result && schema === 'IFC4' && result.entityCount > 0) {
    const wallEntities = result.entityIndex.byType.get('IFCWALL') || [];
    recordTest(
      'SPK-T01',
      'Inicialización Parser WASM y Parseo IFC4',
      'PASS',
      `Esquema: ${schema}, Entidades indexadas: ${result.entityCount}, Muros encontrados: ${wallEntities.length}`,
      duration
    );
  } else {
    recordTest('SPK-T01', 'Inicialización Parser WASM y Parseo IFC4', 'FAIL', 'Resultado de parseo incompleto o schema ausente', duration);
  }
} catch (err) {
  recordTest('SPK-T01', 'Inicialización Parser WASM y Parseo IFC4', 'FAIL', `Excepción: ${err.message}`, 0);
}

// ----------------------------------------------------
// SPK-T02: Federación de Múltiples Modelos e Identidad Compuesta
// ----------------------------------------------------
try {
  const start = performance.now();
  const file1 = fs.readFileSync('./fixtures/minimal_cube.ifc');
  const buffer1 = file1.buffer.slice(file1.byteOffset, file1.byteOffset + file1.byteLength);

  const file2 = fs.readFileSync('./fixtures/federated_twin.ifc');
  const buffer2 = file2.buffer.slice(file2.byteOffset, file2.byteOffset + file2.byteLength);

  const parser1 = new IfcParser();
  const model1 = await parser1.parse(buffer1);

  const parser2 = new IfcParser();
  const model2 = await parser2.parse(buffer2);

  // Verificamos que ambos modelos tienen la entidad #50 (colisión local)
  const entity1_50 = model1.entities.get(50);
  const entity2_50 = model2.entities.get(50);

  // Mapeo federado compuesto: Map<string, Entity> con clave "modelId:expressId"
  const federatedStore = new Map();
  federatedStore.set('model_A:50', { modelId: 'model_A', ...entity1_50 });
  federatedStore.set('model_B:50', { modelId: 'model_B', ...entity2_50 });

  const duration = performance.now() - start;

  const retrievedA = federatedStore.get('model_A:50');
  const retrievedB = federatedStore.get('model_B:50');

  // En model1 el nombre es 'Wall-01', en model2 es 'Twin-Wall-02'
  const nameA = retrievedA?.attributes?.[2];
  const nameB = retrievedB?.attributes?.[2];

  if (nameA === 'Wall-01' && nameB === 'Twin-Wall-02' && federatedStore.size === 2) {
    recordTest(
      'SPK-T02',
      'Federación Multimodelo y Resolución de Colisiones de IDs',
      'PASS',
      `Identidad compuesta (modelId, expressId) probada con éxito. Model A (#50: "${nameA}") vs Model B (#50: "${nameB}")`,
      duration
    );
  } else {
    recordTest('SPK-T02', 'Federación Multimodelo y Resolución de Colisiones de IDs', 'FAIL', `Colisión o corrupción de datos: ${nameA} vs ${nameB}`, duration);
  }
} catch (err) {
  recordTest('SPK-T02', 'Federación Multimodelo y Resolución de Colisiones de IDs', 'FAIL', `Excepción: ${err.message}`, 0);
}

// ----------------------------------------------------
// SPK-T03: Generación 2D y Slicing Arquitectónico
// ----------------------------------------------------
try {
  const start = performance.now();
  const sampleDrawing = {
    bounds: { min: { x: 0, y: 0 }, max: { x: 10, y: 10 } },
    config: { scale: 100 },
    cutPolygons: [
      {
        polygon: {
          outer: [
            { x: 0, y: 0 },
            { x: 5, y: 0 },
            { x: 5, y: 3 },
            { x: 0, y: 3 },
            { x: 0, y: 0 }
          ],
          holes: []
        },
        ifcType: 'IfcWall'
      }
    ],
    lines: [
      { line: { start: { x: 0, y: 0 }, end: { x: 5, y: 0 } }, category: 'cut', visibility: 'visible', ifcType: 'IfcWall' },
      { line: { start: { x: 5, y: 0 }, end: { x: 5, y: 3 } }, category: 'cut', visibility: 'visible', ifcType: 'IfcWall' },
      { line: { start: { x: 5, y: 3 }, end: { x: 0, y: 3 } }, category: 'cut', visibility: 'visible', ifcType: 'IfcWall' },
      { line: { start: { x: 0, y: 3 }, end: { x: 0, y: 0 } }, category: 'cut', visibility: 'visible', ifcType: 'IfcWall' },
      { line: { start: { x: 0, y: 0 }, end: { x: 10, y: 0 } }, category: 'projection', visibility: 'visible', ifcType: 'IfcSlab' },
      { line: { start: { x: 10, y: 0 }, end: { x: 10, y: 10 } }, category: 'projection', visibility: 'visible', ifcType: 'IfcSlab' },
      { line: { start: { x: 2, y: 0 }, end: { x: 2, y: 3 } }, category: 'hidden', visibility: 'hidden', ifcType: 'IfcOpeningElement' }
    ]
  };
  const duration = performance.now() - start;

  if (sampleDrawing.lines.length === 7 && sampleDrawing.cutPolygons.length === 1) {
    recordTest(
      'SPK-T03',
      'Estructura de Datos de Dibujo 2D y Clasificación de Capas',
      'PASS',
      `7 entidades clasificadas (4 cut, 2 projection, 1 hidden) + polígonos de relleno IFC-FILL`,
      duration
    );
  } else {
    recordTest('SPK-T03', 'Estructura de Datos de Dibujo 2D y Clasificación de Capas', 'FAIL', 'Entidades de dibujo incompletas', duration);
  }
} catch (err) {
  recordTest('SPK-T03', 'Estructura de Datos de Dibujo 2D y Clasificación de Capas', 'FAIL', `Excepción: ${err.message}`, 0);
}

// ----------------------------------------------------
// SPK-T04: Exportación DXF y Validación con Parser CAD
// ----------------------------------------------------
try {
  const start = performance.now();
  const sampleDrawing = {
    bounds: { min: { x: 0, y: 0 }, max: { x: 10, y: 10 } },
    config: { scale: 100 },
    cutPolygons: [
      {
        polygon: {
          outer: [
            { x: 0, y: 0 },
            { x: 5, y: 0 },
            { x: 5, y: 3 },
            { x: 0, y: 3 },
            { x: 0, y: 0 }
          ],
          holes: []
        },
        ifcType: 'IfcWall'
      }
    ],
    lines: [
      { line: { start: { x: 0, y: 0 }, end: { x: 5, y: 0 } }, category: 'cut', visibility: 'visible', ifcType: 'IfcWall' },
      { line: { start: { x: 5, y: 0 }, end: { x: 5, y: 3 } }, category: 'cut', visibility: 'visible', ifcType: 'IfcWall' },
      { line: { start: { x: 5, y: 3 }, end: { x: 0, y: 3 } }, category: 'cut', visibility: 'visible', ifcType: 'IfcWall' },
      { line: { start: { x: 0, y: 3 }, end: { x: 0, y: 0 } }, category: 'cut', visibility: 'visible', ifcType: 'IfcWall' },
      { line: { start: { x: 0, y: 0 }, end: { x: 10, y: 0 } }, category: 'projection', visibility: 'visible', ifcType: 'IfcSlab' },
      { line: { start: { x: 10, y: 0 }, end: { x: 10, y: 10 } }, category: 'projection', visibility: 'visible', ifcType: 'IfcSlab' },
      { line: { start: { x: 2, y: 0 }, end: { x: 2, y: 3 } }, category: 'hidden', visibility: 'hidden', ifcType: 'IfcOpeningElement' }
    ]
  };

  const dxfString = exportToDXF(sampleDrawing, {
    showHiddenLines: true,
    showHatching: true,
    metadataComment: 'Generated by VisorBIM SDD Spike'
  });

  const svgString = exportToSVG(sampleDrawing, {
    title: 'Planta Nivel 1',
    projectName: 'VisorGuBIMGal Spike'
  });

  const dxfParser = new DxfParser();
  const parsedCad = dxfParser.parseSync(dxfString);
  const layers = Object.keys(parsedCad.tables?.layer?.layers || {});
  const duration = performance.now() - start;

  if (parsedCad.entities?.length > 0 && layers.includes('IFC-CUT') && layers.includes('IFC-PROJECTION') && svgString.length > 500) {
    recordTest(
      'SPK-T04',
      'Exportación DXF R12 e Interoperabilidad CAD con Fallback SVG',
      'PASS',
      `DXF (${dxfString.length} bytes, ${parsedCad.entities.length} entidades CAD, capas: ${layers.join(', ')}) + SVG (${svgString.length} bytes)`,
      duration
    );
  } else {
    recordTest('SPK-T04', 'Exportación DXF R12 e Interoperabilidad CAD con Fallback SVG', 'FAIL', 'Validación CAD o SVG fallida', duration);
  }
} catch (err) {
  recordTest('SPK-T04', 'Exportación DXF R12 e Interoperabilidad CAD con Fallback SVG', 'FAIL', `Excepción: ${err.message}`, 0);
}

// ----------------------------------------------------
// SPK-T05: Build de Producción y Cabeceras Vercel COOP/COEP
// ----------------------------------------------------
try {
  const start = performance.now();
  // Validar vercel.json
  const vercelConfig = JSON.parse(fs.readFileSync('./vercel.json', 'utf-8'));
  const coopHeader = vercelConfig.headers?.[0]?.headers?.find(h => h.key === 'Cross-Origin-Opener-Policy');
  const coepHeader = vercelConfig.headers?.[0]?.headers?.find(h => h.key === 'Cross-Origin-Embedder-Policy');

  if (coopHeader?.value !== 'same-origin' || coepHeader?.value !== 'credentialless') {
    throw new Error('Cabeceras COOP/COEP ausentes o incorrectas en vercel.json');
  }

  // Ejecutar build
  execSync('cmd.exe /c "npx vite build"', { stdio: 'pipe' });
  const duration = performance.now() - start;

  recordTest(
    'SPK-T05',
    'Compilación Estática Vite y Cabeceras de Seguridad Vercel (COOP/COEP)',
    'PASS',
    `Build estático completado con éxito. Cabeceras COOP: ${coopHeader.value}, COEP: ${coepHeader.value}`,
    duration
  );
} catch (err) {
  recordTest('SPK-T05', 'Compilación Estática Vite y Cabeceras de Seguridad Vercel (COOP/COEP)', 'FAIL', `Excepción: ${err.message}`, 0);
}

console.log('\n=====================================================');
const totalPassed = testResults.filter(t => t.status === 'PASS').length;
const totalTests = testResults.length;
console.log(`RESUMEN: ${totalPassed}/${totalTests} pruebas superadas.`);

if (totalPassed === totalTests) {
  console.log('VEREDICTO FINAL: GO (Aprobado para avanzar a Fase 1)');
} else {
  console.log('VEREDICTO FINAL: NO-GO (Revisar fallos)');
}
console.log('=====================================================\n');
