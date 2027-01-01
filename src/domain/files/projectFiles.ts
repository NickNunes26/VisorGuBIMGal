/** What a file is for in the viewer. */
export type ProjectFileKind = 'model' | 'alignment' | 'plan' | 'budget' | 'ids' | 'bcf';

const KIND_BY_EXTENSION: Readonly<Record<string, ProjectFileKind>> = {
  ifc: 'model',
  landxml: 'alignment',
  bc3: 'budget',
  datos5d: 'budget',
  xer: 'plan',
  csv: 'plan',
  json: 'plan',
  ids: 'ids',
  bcf: 'bcf',
  bcfzip: 'bcf'
};

/** An `.xml` can be an alignment, a plan of MS Project or an IDS: what its first element is called says which. */
const KIND_BY_ROOT: Readonly<Record<string, ProjectFileKind>> = { LandXML: 'alignment', Project: 'plan', ids: 'ids' };

/** Characters of an `.xml` that are enough to find its first element. */
const HEAD_BYTES = 65_536;

/** The name of the first element, without its prefix. Null when `head` does not reach it. */
export function xmlRootName(head: string): string | null {
  const start = head.replace(/<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE[^>[]*(\[[\s\S]*?\]\s*)?>/g, '').replace(/^\uFEFF/, '').trimStart();
  return /^<(?:[\w.-]+:)?([\w.-]+)[\s/>]/.exec(start)?.[1] ?? null;
}

/** Null for a file that the viewer does not open on its own, such as another kind of `.xml`. */
export async function projectFileKind(file: Pick<File, 'name' | 'slice'>): Promise<ProjectFileKind | null> {
  const extension = file.name.toLowerCase().split('.').pop() ?? '';
  if (extension !== 'xml') return Object.hasOwn(KIND_BY_EXTENSION, extension) ? KIND_BY_EXTENSION[extension] : null;
  const root = xmlRootName(await file.slice(0, HEAD_BYTES).text());
  return root !== null && Object.hasOwn(KIND_BY_ROOT, root) ? KIND_BY_ROOT[root] : null;
}
