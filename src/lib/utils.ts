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

/**
 * Synchronizes reign `dynasty_order`, `end_year` (to person's `death_year`),
 * and `start_year` (to predecessor monarch's `end_year`) while preserving
 * any user-modified manual overrides (`is_manual_order`, `is_manual_start_year`, `is_manual_end_year`).
 */
export function syncReignsMetadata(
  reigns: Reign[],
  persons: Person[],
  prevReigns?: Reign[],
  prevPersons?: Person[],
): Reign[] {
  const personMap = new Map(persons.map((p) => [p.person_id, p]));
  const prevPersonMap = new Map(
    (prevPersons ?? persons).map((p) => [p.person_id, p]),
  );

  // Build previous predecessor end_year lookup so we know if an unflagged legacy start_year was tracking its predecessor
  const prevEndByOrder = new Map<number, number | undefined>();
  for (const r of prevReigns ?? reigns) {
    if (r.status !== 'POSTHUMOUS' && r.dynasty_order !== undefined) {
      prevEndByOrder.set(r.dynasty_order, r.end_year);
    }
  }

  // Step 1: Sync end_year to person's death_year for auto-synced non-posthumous reigns
  const withEndYears = reigns.map((r) => {
    if (r.status === 'POSTHUMOUS' || r.is_manual_end_year === true) {
      return r;
    }
    const person = personMap.get(r.person_id);
    const prevPerson = prevPersonMap.get(r.person_id);
    if (!person) return r;

    const shouldSyncEnd =
      r.is_manual_end_year === false ||
      r.end_year === undefined ||
      (prevPerson?.death_year !== undefined &&
        r.end_year === prevPerson.death_year);

    if (shouldSyncEnd && person.death_year !== undefined) {
      return r.end_year === person.death_year
        ? r
        : { ...r, end_year: person.death_year };
    }
    return r;
  });

  // Step 2: Recalculate dynasty_order (respecting manual orders)
  const orderedReigns = recalculateDynastyOrders(withEndYears, persons);

  // Step 3: Sort non-posthumous reigns by dynasty_order and cascade predecessor end_year -> successor start_year
  const sortedNonPosthumous = [...orderedReigns]
    .filter((r) => r.status !== 'POSTHUMOUS' && r.dynasty_order !== undefined)
    .sort((a, b) => (a.dynasty_order ?? 0) - (b.dynasty_order ?? 0));

  const nextStartById = new Map<string, number | undefined>();
  for (let i = 0; i < sortedNonPosthumous.length; i++) {
    const curr = sortedNonPosthumous[i];
    if (curr.is_manual_start_year === true) continue;
    const pred = i > 0 ? sortedNonPosthumous[i - 1] : undefined;
    if (!pred || pred.end_year === undefined) continue;

    const oldPredEnd =
      curr.dynasty_order !== undefined
        ? prevEndByOrder.get(curr.dynasty_order - 1)
        : undefined;

    const shouldSyncStart =
      curr.is_manual_start_year === false ||
      curr.start_year === undefined ||
      (oldPredEnd !== undefined && curr.start_year === oldPredEnd);

    if (shouldSyncStart) {
      nextStartById.set(curr.reign_id, pred.end_year);
    }
  }

  return orderedReigns.map((r) => {
    if (!nextStartById.has(r.reign_id)) return r;
    const syncedStart = nextStartById.get(r.reign_id);
    return r.start_year === syncedStart ? r : { ...r, start_year: syncedStart };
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
