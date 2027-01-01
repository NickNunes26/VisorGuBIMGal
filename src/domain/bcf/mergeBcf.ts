import type { BcfProject, BcfTopic } from './bcfTypes';

export interface BcfMerge {
  project: BcfProject;
  /** Issues that were not there, and those that the file changes. */
  added: number;
  updated: number;
}

const stampOf = (item: { date?: string; creationDate?: string; modifiedDate?: string }): number =>
  Date.parse(item.modifiedDate ?? item.creationDate ?? item.date ?? '') || 0;

const union = <T>(a: readonly T[], b: readonly T[]): T[] => [...new Set([...a, ...b])];

/** What `b` has and `a` does not goes after; of those in both, `pick` says which stays. */
function unionByGuid<T extends { guid: string }>(a: readonly T[], b: readonly T[], pick: (a: T, b: T) => T): T[] {
  const theirs = new Map(b.map((item) => [item.guid, item]));
  const mine = new Set(a.map((item) => item.guid));
  return [...a.map((item) => (theirs.has(item.guid) ? pick(item, theirs.get(item.guid)!) : item)), ...b.filter((item) => !mine.has(item.guid))];
}

const FIELDS = ['title', 'topicType', 'topicStatus', 'priority', 'description', 'assignedTo', 'dueDate', 'stage'] as const;

/** The same issue in two places: the last one changed, with the comments and the viewpoints of both. */
function mergeTopic(mine: BcfTopic, theirs: BcfTopic): BcfTopic {
  const newer = stampOf(theirs) >= stampOf(mine) ? theirs : mine;
  return {
    ...newer,
    comments: unionByGuid(mine.comments, theirs.comments, (a, b) => (stampOf(b) >= stampOf(a) ? b : a)),
    viewpoints: unionByGuid(mine.viewpoints, theirs.viewpoints, (a, b) => (newer === theirs ? b : a))
  };
}

const sameTopic = (a: BcfTopic, b: BcfTopic): boolean =>
  FIELDS.every((field) => a[field] === b[field]) &&
  a.viewpoints.length === b.viewpoints.length &&
  a.comments.length === b.comments.length &&
  a.comments.every((comment, i) => comment.guid === b.comments[i].guid && comment.comment === b.comments[i].comment);

/** The issues of a file with those there are: none of ours is lost. */
export function mergeBcf(mine: BcfProject, theirs: BcfProject): BcfMerge {
  if (mine.topics.length === 0) return { project: theirs, added: theirs.topics.length, updated: 0 };
  const known = new Map(mine.topics.map((topic) => [topic.guid, topic]));
  const topics = unionByGuid(mine.topics, theirs.topics, mergeTopic);
  const a = mine.extensions;
  const b = theirs.extensions;
  return {
    project: {
      ...mine,
      extensions: {
        topicTypes: union(a.topicTypes, b.topicTypes),
        topicStatuses: union(a.topicStatuses, b.topicStatuses),
        priorities: union(a.priorities, b.priorities),
        topicLabels: union(a.topicLabels, b.topicLabels),
        users: union(a.users, b.users),
        snippetTypes: union(a.snippetTypes, b.snippetTypes),
        stages: union(a.stages, b.stages)
      },
      topics,
      otherFiles: new Map([...mine.otherFiles, ...theirs.otherFiles])
    },
    added: topics.length - mine.topics.length,
    updated: topics.filter((topic) => known.has(topic.guid) && !sameTopic(known.get(topic.guid)!, topic)).length
  };
}
