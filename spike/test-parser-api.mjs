import * as parser from '@ifc-lite/parser';
import fs from 'fs';

console.log('Parser keys:', Object.keys(parser).filter(k => !k.startsWith('Ifc')));

const ifcContent = fs.readFileSync('./fixtures/minimal_cube.ifc');
console.log('File size:', ifcContent.byteLength, 'bytes');

// Check what functions parse IFC
const candidateFunctions = Object.keys(parser).filter(k => k.toLowerCase().includes('parse') || k.toLowerCase().includes('load') || k.toLowerCase().includes('read') || k.toLowerCase().includes('extract'));
console.log('Candidate functions:', candidateFunctions);
