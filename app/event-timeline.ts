import type { Plan } from "./data";

export type TimelineEvent = Plan & { speciesId: string; name: string };

export function eventId({ petId, planId, sourceDay, slot }: TimelineEvent) {
  return ["event", petId, planId, sourceDay, slot].map(encodeURIComponent).join(":");
}

export function eventParentId(item: TimelineEvent) {
  return item.parentId && item.triggerTime
    ? eventId({ ...item, planId: item.parentId })
    : null;
}

export function groupTimeline(items: TimelineEvent[]) {
  const groups = new Map<string, TimelineEvent[]>();
  for (const item of items) {
    const key = item.next ? (item.time ? item.next : "untimed") : "inactive";
    const group = groups.get(key) ?? [];
    group.push(item);
    groups.set(key, group);
  }
  const untimed = groups.get("untimed");
  groups.delete("untimed");
  return untimed ? [["untimed", untimed] as const, ...groups] : [...groups];
}

type Segment = {
  lane: number;
  before: boolean;
  after: boolean;
  node: boolean;
};

export function connectTimeline(items: TimelineEvent[]) {
  const positions = new Map(items.map((item, index) => [eventId(item), index]));
  const families = new Map<number, Set<number>>();
  for (const [index, item] of items.entries()) {
    const parent = eventParentId(item);
    const start = parent ? positions.get(parent) : undefined;
    if (start === undefined || start === index) continue;
    const family = families.get(start) ?? new Set([start]);
    family.add(index);
    families.set(start, family);
  }

  const routes = Array.from(families.values(), (nodes) => {
    const ordered = [...nodes].sort((a, b) => a - b);
    return { nodes, first: ordered[0], last: ordered[ordered.length - 1] };
  }).sort((a, b) => a.first - b.first);

  const laneEnds: number[] = [];
  const rows: Segment[][] = items.map(() => []);
  for (const { nodes, first, last } of routes) {
    const freeLane = laneEnds.findIndex((end) => end < first);
    const lane = freeLane === -1 ? laneEnds.length : freeLane;
    laneEnds[lane] = last;
    for (let index = first; index <= last; index++) {
      rows[index].push({
        lane,
        before: index > first,
        after: index < last,
        node: nodes.has(index),
      });
    }
  }
  return { rows, laneCount: laneEnds.length };
}
