import { IfcParser } from '@ifc-lite/parser';
import fs from 'fs';

const fileBuffer = fs.readFileSync('./fixtures/minimal_cube.ifc');
const arrayBuffer = fileBuffer.buffer.slice(fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength);

const parser = new IfcParser();
const start = performance.now();
const result = await parser.parse(arrayBuffer);
const duration = performance.now() - start;

console.log(`Resolved in ${duration.toFixed(2)} ms!`);
console.log('Result type:', typeof result);
console.log('Result constructor:', result?.constructor?.name);
console.log('Result own keys:', Object.keys(result || {}));
console.log('Result proto methods:', Object.getOwnPropertyNames(Object.getPrototypeOf(result || {})));
if (result) {
  for (const k of Object.keys(result)) {
    console.log(`result.${k}:`, typeof result[k], Array.isArray(result[k]) ? `Array(${result[k].length})` : result[k]);
  }
}
