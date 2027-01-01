// The issues of a file go with those there are, and the window of the budget gets the elements of the model.
// Run: node --experimental-strip-types test/t315-bcf-merge-rules-window-test.mjs
import assert from 'node:assert/strict';
import { registerTsResolve } from '../scripts/lib/ts-resolve.mjs';

registerTsResolve();
const { mergeBcf } = await import('../src/domain/bcf/mergeBcf.ts');
const { createRuleElementsHost, createRuleElementsClient } = await import('../src/ui/components/cost/budgetBridge.ts');

const extensions = (types = []) => ({ topicTypes: types, topicStatuses: [], priorities: [], topicLabels: [], users: [], snippetTypes: [], stages: [] });
const comment = (guid, text, date = '2027-01-01T00:00:00Z') => ({ guid, date, author: 'a', comment: text });
const topic = (guid, more = {}) => ({
  guid, topicType: 'Issue', topicStatus: 'Open', referenceLinks: [], title: guid, labels: [], creationDate: '2027-01-01T00:00:00Z',
  creationAuthor: 'a', documentReferences: [], relatedTopics: [], comments: [], viewpoints: [], files: [], ...more
});
const project = (topics, more = {}) => ({ version: '3.0', project: { projectId: 'mine' }, extensions: extensions(), topics, otherFiles: new Map(), ...more });
const ids = (merge) => merge.project.topics.map((t) => t.guid).join();

// Nothing here yet: the file as it is.
const file = project([topic('x')], { project: { projectId: 'theirs' } });
assert.equal(mergeBcf(project([]), file).project, file);

// None of ours is lost, and neither side is changed.
const mine = project([topic('a'), topic('b', { comments: [comment('1', 'ours')] })], { extensions: extensions(['Clash']), otherFiles: new Map([['d1', new Uint8Array(1)]]) });
const theirs = project([
  topic('b', { topicStatus: 'Closed', modifiedDate: '2027-01-02T00:00:00Z', comments: [comment('2', 'theirs')] }), topic('c')
], { extensions: extensions(['Clash', 'RFI']), otherFiles: new Map([['d2', new Uint8Array(2)]]) });
const copy = structuredClone([mine, theirs]);
const merged = mergeBcf(mine, theirs);
assert.deepEqual([ids(merged), merged.added, merged.updated], ['a,b,c', 1, 1]);
assert.equal(merged.project.topics[1].topicStatus, 'Closed');
assert.deepEqual(merged.project.topics[1].comments.map((c) => c.comment), ['ours', 'theirs']);
assert.deepEqual([merged.project.extensions.topicTypes, [...merged.project.otherFiles.keys()], merged.project.project.projectId], [['Clash', 'RFI'], ['d1', 'd2'], 'mine']);
assert.deepEqual([mine, theirs], copy);

// What we changed later than the file stays. The same file twice changes nothing.
const later = project([topic('b', { topicStatus: 'Resolved', modifiedDate: '2027-01-03T00:00:00Z' })]);
const kept = mergeBcf(later, theirs);
assert.deepEqual([kept.project.topics[0].topicStatus, kept.project.topics[0].comments.length], ['Resolved', 1]);
const again = mergeBcf(merged.project, theirs);
assert.deepEqual([ids(again), again.added, again.updated], ['a,b,c', 0, 0]);

// --- The elements of the model, in parts, to the window of the budget
const elements = Array.from({ length: 4500 }, (_, i) => ({ expressId: i }));
const link = (collect) => {
  const sent = [];
  let client;
  const host = createRuleElementsHost((msg) => { sent.push(msg); client.receive(structuredClone(msg)); }, collect);
  client = createRuleElementsClient((request) => {
    if (request.do === 'rule-elements') void host.start(request.id, request.includeHiddenModels);
    else host.stop(request.id);
  });
  return { client, sent };
};
{
  const asked = [];
  const { client, sent } = link(async (options) => {
    asked.push(options.includeHiddenModels);
    options.onProgress(5, 10);
    return { elements, hiddenModelsIncluded: 1, hiddenModelsOmitted: 0 };
  });
  const progress = [];
  const got = await client.collect({ includeHiddenModels: false, onProgress: (...now) => progress.push(now) });
  assert.deepEqual([got.elements.length, got.elements.at(-1).expressId, got.hiddenModelsIncluded, asked, progress], [4500, 4499, 1, [false], [[5, 10]]]);
  assert.ok(sent.every((msg) => (msg.elements?.length ?? 0) <= 2000));
}
{
  // Asked for again, closed, failed, or without a viewer: each ends, and none gets what is of another.
  let signals = [];
  const { client } = link((options) => new Promise((done, fail) => {
    signals.push(options.signal);
    options.signal.addEventListener('abort', () => fail(new Error('aborted')));
    if (signals.length === 2) done({ elements: elements.slice(0, 1), hiddenModelsIncluded: 0, hiddenModelsOmitted: 0 });
  }));
  const ctrl = new AbortController();
  const first = client.collect({ signal: ctrl.signal });
  ctrl.abort();
  await assert.rejects(first, { name: 'AbortError' });
  assert.ok(signals[0].aborted, 'the viewer stops measuring');
  assert.equal((await client.collect({})).elements.length, 1);
  const third = client.collect({});
  client.drop('gone');
  await assert.rejects(third, /gone/);
}
await assert.rejects(link(async () => { throw new Error('no kernel'); }).client.collect({}), /no kernel/);

console.log('t315: issues merged, and the elements of the model in the window of the budget');
