import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Parentage, Person, Reign } from '@/types/seonwon';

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
