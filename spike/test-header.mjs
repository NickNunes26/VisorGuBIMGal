import { parseSourceHeader } from '@ifc-lite/parser';
import fs from 'fs';

const fileBuffer = fs.readFileSync('./fixtures/minimal_cube.ifc');
const u8 = new Uint8Array(fileBuffer.buffer, fileBuffer.byteOffset, fileBuffer.byteLength);

const header = parseSourceHeader(u8);
console.log('parseSourceHeader:', header);
