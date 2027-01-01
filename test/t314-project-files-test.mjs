// What each file is for, when it is dropped on the viewer. Run: node --experimental-strip-types test/t314-project-files-test.mjs
import assert from 'node:assert/strict';
import { projectFileKind, xmlRootName } from '../src/domain/files/projectFiles.ts';

const kind = (name, text = '') => projectFileKind(new File([text], name));

for (const [name, expected] of [
  ['Edificio.IFC', 'model'], ['traza.landxml', 'alignment'], ['obra.BC3', 'budget'], ['obra.datos5d', 'budget'],
  ['plan.xer', 'plan'], ['plan.csv', 'plan'], ['plan.json', 'plan'],
  ['requisitos.ids', 'ids'], ['incidencias.bcf', 'bcf'], ['incidencias.BCFZIP', 'bcf'], ['foto.png', null], ['sin-extension', null], ['x.constructor', null]
]) assert.equal(await kind(name), expected, name);

// An .xml says what it is in its first element, whatever its name and whatever goes before.
const project = '<Project xmlns="http://schemas.microsoft.com/project"><Name>Obra</Name></Project>';
assert.equal(await kind('a.xml', project), 'plan');
assert.equal(await kind('a.XML', `\uFEFF<?xml version="1.0" encoding="UTF-8"?>\r\n<!-- <LandXML> --><!DOCTYPE Project [ <!ENTITY a "b>"> ]>\n${project}`), 'plan');
assert.equal(await kind('a.xml', '<?xml version="1.0"?><LandXML version="1.2"><Project name="p"/></LandXML>'), 'alignment', 'a LandXML has a Project inside');
assert.equal(await kind('a.xml', '<l:LandXML xmlns:l="x"/>'), 'alignment');
assert.equal(await kind('a.xml', '<ids:ids xmlns:ids="x"/>'), 'ids');
for (const text of ['', 'hola', '<Projects/>', '<constructor/>', '<?xml version="1.0"?><!-- without an end <Project>']) {
  assert.equal(await kind('a.xml', text), null, text);
}
assert.equal(xmlRootName('<Project>'), 'Project');

console.log('t314: files recognised by name and by their first element');
