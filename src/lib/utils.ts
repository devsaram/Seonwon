import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { HistoricalEvent, Parentage, Person, Reign } from '@/types/seonwon';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function formatYear(year: number): string {
  if (year < 0) {
    return `BC ${Math.abs(year)}`;
  }
  return `${year}`;
}

export function formatLifespan(person: Person): string {
  if (person.date_display && person.date_display.trim().length > 0) {
    return person.date_display;
  }
  if (person.birth_year !== undefined && person.death_year !== undefined) {
    return `${formatYear(person.birth_year)} ~ ${formatYear(person.death_year)}`;
  }
  if (person.birth_year !== undefined) {
    return `${formatYear(person.birth_year)} ~ ?`;
  }
  if (person.death_year !== undefined) {
    return `? ~ ${formatYear(person.death_year)}`;
  }
  return '생몰년 미상';
}

export function formatReignYears(reign?: Reign): string {
  if (!reign) return '';
  if (reign.status === 'POSTHUMOUS') return '추존';
  if (reign.start_year !== undefined && reign.end_year !== undefined) {
    return `${formatYear(reign.start_year)} ~ ${formatYear(reign.end_year)}`;
  }
  if (reign.start_year !== undefined) {
    return `${formatYear(reign.start_year)} ~`;
  }
  return '';
}

export function getLineageSets(
  personId: string,
  parentages: Parentage[],
): { personIds: Set<string>; parentageIds: Set<string> } {
  const personIds = new Set<string>([personId]);
  const parentageIds = new Set<string>();

  // Walk ancestors (parents)
  const upQueue: string[] = [personId];
  const upVisited = new Set<string>([personId]);
  while (upQueue.length > 0) {
    const current = upQueue.shift()!;
    for (const p of parentages) {
      if (p.child_id === current) {
        parentageIds.add(p.parentage_id);
        personIds.add(p.parent_id);
        if (!upVisited.has(p.parent_id)) {
          upVisited.add(p.parent_id);
          upQueue.push(p.parent_id);
        }
      }
    }
  }

  // Walk descendants (children)
  const downQueue: string[] = [personId];
  const downVisited = new Set<string>([personId]);
  while (downQueue.length > 0) {
    const current = downQueue.shift()!;
    for (const p of parentages) {
      if (p.parent_id === current) {
        parentageIds.add(p.parentage_id);
        personIds.add(p.child_id);
        if (!downVisited.has(p.child_id)) {
          downVisited.add(p.child_id);
          downQueue.push(p.child_id);
        }
      }
    }
  }

  return { personIds, parentageIds };
}

export function isPersonAliveOrReigning(
  person: Person,
  reign: Reign | undefined,
  year: number,
): { active: boolean; reigning: boolean } {
  const reigning =
    reign !== undefined &&
    reign.status !== 'POSTHUMOUS' &&
    reign.start_year !== undefined &&
    year >= reign.start_year &&
    (reign.end_year === undefined || year <= reign.end_year);

  const alive =
    person.birth_year !== undefined &&
    year >= person.birth_year &&
    (person.death_year === undefined || year <= person.death_year);

  return { active: alive || reigning, reigning };
}

/**
 * Automatically assigns sequential `dynasty_order` (1, 2, 3, ...) to non-posthumous reigns
 * that are not manually overridden (`!is_manual_order`), sorted chronologically by
 * start_year -> end_year -> birth_year -> existing order / insertion index.
 * Preserves user-specified `is_manual_order` values and avoids number collisions with them.
 */
export function recalculateDynastyOrders(
  reigns: Reign[],
  persons: Person[],
): Reign[] {
  const personMap = new Map(persons.map((p) => [p.person_id, p]));
  const reservedOrders = new Set<number>();

  for (const r of reigns) {
    if (r.is_manual_order && r.dynasty_order !== undefined) {
      reservedOrders.add(r.dynasty_order);
    }
  }

  const autoItems = reigns
    .map((reign, index) => ({ reign, index }))
    .filter(
      ({ reign }) =>
        !reign.is_manual_order && reign.status !== 'POSTHUMOUS',
    );

  autoItems.sort((a, b) => {
    const aStart = a.reign.start_year;
    const bStart = b.reign.start_year;
    if (aStart !== undefined && bStart !== undefined && aStart !== bStart) {
      return aStart - bStart;
    }
    if (aStart !== undefined && bStart === undefined) return -1;
    if (aStart === undefined && bStart !== undefined) return 1;

    const aEnd = a.reign.end_year;
    const bEnd = b.reign.end_year;
    if (aEnd !== undefined && bEnd !== undefined && aEnd !== bEnd) {
      return aEnd - bEnd;
    }

    const aBirth = personMap.get(a.reign.person_id)?.birth_year;
    const bBirth = personMap.get(b.reign.person_id)?.birth_year;
    if (aBirth !== undefined && bBirth !== undefined && aBirth !== bBirth) {
      return aBirth - bBirth;
    }

    const aOrd = a.reign.dynasty_order ?? Number.MAX_SAFE_INTEGER;
    const bOrd = b.reign.dynasty_order ?? Number.MAX_SAFE_INTEGER;
    if (aOrd !== bOrd) return aOrd - bOrd;

    return a.index - b.index;
  });

  const assignedById = new Map<string, number>();
  let nextOrder = 1;
  for (const { reign } of autoItems) {
    while (reservedOrders.has(nextOrder)) {
      nextOrder++;
    }
    assignedById.set(reign.reign_id, nextOrder);
    nextOrder++;
  }

  return reigns.map((r) => {
    if (r.is_manual_order) return r;
    if (r.status === 'POSTHUMOUS') {
      return r.dynasty_order === undefined ? r : { ...r, dynasty_order: undefined };
    }
    const next = assignedById.get(r.reign_id);
    return r.dynasty_order === next ? r : { ...r, dynasty_order: next };
  });
}

export function sortEventsByYear(
  events: HistoricalEvent[],
): HistoricalEvent[] {
  return [...events].sort((a, b) => {
    const aHas = a.event_year !== undefined;
    const bHas = b.event_year !== undefined;
    if (aHas && bHas && a.event_year !== b.event_year) {
      return a.event_year! - b.event_year!;
    }
    if (aHas && !bHas) return -1;
    if (!aHas && bHas) return 1;
    return a.event_name.localeCompare(b.event_name, 'ko-KR');
  });
}
