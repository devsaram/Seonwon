import Dexie, { type Table } from 'dexie';
import type { SeonwonTreeData } from '@/types/seonwon';

export interface StoredTreeRecord {
  tree_id: string;
  title: string;
  updated_at: string;
  data: SeonwonTreeData;
}

interface StoredSetting {
  key: string;
  value: string;
}

class SeonwonDatabase extends Dexie {
  trees!: Table<StoredTreeRecord, string>;
  settings!: Table<StoredSetting, string>;

  constructor() {
    super('SeonwonDB');
    this.version(1).stores({
      trees: 'tree_id, updated_at, title',
      settings: 'key',
    });
  }
}

let dbInstance: SeonwonDatabase | null = null;

function getDb(): SeonwonDatabase | null {
  if (typeof window === 'undefined') return null;
  if (!dbInstance) {
    dbInstance = new SeonwonDatabase();
  }
  return dbInstance;
}

const LS_TREES_KEY = 'seonwon_trees_fallback_v1';
const LS_ACTIVE_KEY = 'seonwon_active_tree_id_v1';

function readFallbackTrees(): Record<string, StoredTreeRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LS_TREES_KEY);
    return raw ? (JSON.parse(raw) as Record<string, StoredTreeRecord>) : {};
  } catch {
    return {};
  }
}

function writeFallbackTrees(map: Record<string, StoredTreeRecord>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LS_TREES_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota errors
  }
}

export async function listSavedTrees(): Promise<StoredTreeRecord[]> {
  const db = getDb();
  if (db) {
    try {
      const items = await db.trees.orderBy('updated_at').reverse().toArray();
      return items;
    } catch {
      // fallback below
    }
  }
  return Object.values(readFallbackTrees()).sort((a, b) =>
    b.updated_at.localeCompare(a.updated_at),
  );
}

export async function loadTreeById(
  treeId: string,
): Promise<SeonwonTreeData | null> {
  const db = getDb();
  if (db) {
    try {
      const rec = await db.trees.get(treeId);
      if (rec) return rec.data;
    } catch {
      // fallback
    }
  }
  const map = readFallbackTrees();
  return map[treeId]?.data ?? null;
}

export async function saveTree(data: SeonwonTreeData): Promise<void> {
  const record: StoredTreeRecord = {
    tree_id: data.tree.tree_id,
    title: data.tree.title,
    updated_at: data.tree.updated_at,
    data,
  };
  const db = getDb();
  if (db) {
    try {
      await db.trees.put(record);
      return;
    } catch {
      // fallback
    }
  }
  const map = readFallbackTrees();
  map[record.tree_id] = record;
  writeFallbackTrees(map);
}

export async function deleteTree(treeId: string): Promise<void> {
  const db = getDb();
  if (db) {
    try {
      await db.trees.delete(treeId);
      return;
    } catch {
      // fallback
    }
  }
  const map = readFallbackTrees();
  delete map[treeId];
  writeFallbackTrees(map);
}

export async function getActiveTreeId(): Promise<string | null> {
  const db = getDb();
  if (db) {
    try {
      const item = await db.settings.get('active_tree_id');
      if (item) return item.value;
    } catch {
      // fallback
    }
  }
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(LS_ACTIVE_KEY);
  } catch {
    return null;
  }
}

export async function setActiveTreeId(treeId: string): Promise<void> {
  const db = getDb();
  if (db) {
    try {
      await db.settings.put({ key: 'active_tree_id', value: treeId });
      return;
    } catch {
      // fallback
    }
  }
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LS_ACTIVE_KEY, treeId);
  } catch {
    // ignore
  }
}

const VALID_ROLES = new Set(['MONARCH', 'CONSORT', 'CONCUBINE', 'ROYAL']);
const VALID_GENDERS = new Set(['M', 'F', 'UNKNOWN']);
const VALID_UNION_TYPES = new Set(['PRIMARY', 'SECONDARY', 'DIVORCED']);
const VALID_RELATION_TYPES = new Set(['BIOLOGICAL', 'ADOPTIVE']);
const VALID_LEGITIMACIES = new Set(['LEGITIMATE', 'ILLEGITIMATE', 'NONE']);
const VALID_REIGN_STATUSES = new Set([
  'NORMAL',
  'DEPOSED',
  'POSTHUMOUS',
  'ABDICATED',
]);
const VALID_SUCCESSION_TYPES = new Set([
  'DIRECT',
  'BROTHER',
  'COLLATERAL',
  'COUP',
]);
const VALID_QUIZ_STATUSES = new Set(['MASTERED', 'REVIEW_NEEDED']);

const MAX_IMPORT_BYTES = 20 * 1024 * 1024; // 20MB

export class SeonwonValidationError extends Error {
  readonly reasons: string[];

  constructor(reasons: string[]) {
    super(
      reasons.length > 0
        ? `유효하지 않은 선원 파일입니다: ${reasons[0]}`
        : '유효하지 않은 선원 파일입니다.',
    );
    this.name = 'SeonwonValidationError';
    this.reasons = reasons;
  }
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

function isOptionalFiniteNumber(v: unknown): boolean {
  return v === undefined || (typeof v === 'number' && Number.isFinite(v));
}

export function validateImportedTree(raw: unknown): SeonwonTreeData {
  const reasons: string[] = [];
  const pushReason = (msg: string) => {
    if (reasons.length < 12) reasons.push(msg);
  };

  if (!isPlainObject(raw)) {
    throw new SeonwonValidationError([
      '최상위 구조가 올바른 JSON 객체가 아닙니다.',
    ]);
  }

  // 1. Validate tree metadata
  const treeRaw = raw.tree;
  if (!isPlainObject(treeRaw)) {
    pushReason('필수 항목인 tree 메타데이터 객체가 누락되었습니다.');
  } else {
    if (!isNonEmptyString(treeRaw.title)) {
      pushReason('tree.title(가계도 제목)은 비어 있지 않은 문자열이어야 합니다.');
    }
    if (treeRaw.tree_id !== undefined && typeof treeRaw.tree_id !== 'string') {
      pushReason('tree.tree_id는 문자열이어야 합니다.');
    }
  }

  // 2. Validate persons
  const personIds = new Set<string>();
  if (!Array.isArray(raw.persons)) {
    pushReason('필수 항목인 persons 배열이 누락되었습니다.');
  } else {
    raw.persons.forEach((item, idx) => {
      if (!isPlainObject(item)) {
        pushReason(`persons[${idx}] 항목이 객체 형식이 아닙니다.`);
        return;
      }
      if (!isNonEmptyString(item.person_id)) {
        pushReason(`persons[${idx}].person_id가 누락되었거나 비어 있습니다.`);
      } else if (personIds.has(item.person_id)) {
        pushReason(`중복된 person_id가 발견되었습니다: "${item.person_id}"`);
      } else {
        personIds.add(item.person_id);
      }

      if (!isNonEmptyString(item.name_title)) {
        pushReason(`persons[${idx}].name_title(이름/묘호)이 누락되었습니다.`);
      }
      if (typeof item.gender !== 'string' || !VALID_GENDERS.has(item.gender)) {
        pushReason(
          `persons[${idx}].gender 값이 유효하지 않습니다 (M, F, UNKNOWN 중 하나여야 함).`,
        );
      }
      if (
        typeof item.role_type !== 'string' ||
        !VALID_ROLES.has(item.role_type)
      ) {
        pushReason(
          `persons[${idx}].role_type 값이 유효하지 않습니다 (MONARCH, CONSORT, CONCUBINE, ROYAL).`,
        );
      }
      if (typeof item.pos_x !== 'number' || !Number.isFinite(item.pos_x)) {
        pushReason(`persons[${idx}].pos_x 좌표가 유효한 숫자가 아닙니다.`);
      }
      if (typeof item.pos_y !== 'number' || !Number.isFinite(item.pos_y)) {
        pushReason(`persons[${idx}].pos_y 좌표가 유효한 숫자가 아닙니다.`);
      }
      if (!isOptionalFiniteNumber(item.birth_year)) {
        pushReason(`persons[${idx}].birth_year는 숫자여야 합니다.`);
      }
      if (!isOptionalFiniteNumber(item.death_year)) {
        pushReason(`persons[${idx}].death_year는 숫자여야 합니다.`);
      }
    });
  }

  // 3. Validate unions
  const unionIds = new Set<string>();
  if (raw.unions !== undefined) {
    if (!Array.isArray(raw.unions)) {
      pushReason('unions 항목은 배열이어야 합니다.');
    } else {
      raw.unions.forEach((item, idx) => {
        if (!isPlainObject(item)) {
          pushReason(`unions[${idx}] 항목이 객체 형식이 아닙니다.`);
          return;
        }
        if (!isNonEmptyString(item.union_id)) {
          pushReason(`unions[${idx}].union_id가 누락되었습니다.`);
        } else if (unionIds.has(item.union_id)) {
          pushReason(`중복된 union_id가 발견되었습니다: "${item.union_id}"`);
        } else {
          unionIds.add(item.union_id);
        }
        if (
          typeof item.partner_a_id !== 'string' ||
          !personIds.has(item.partner_a_id)
        ) {
          pushReason(
            `unions[${idx}].partner_a_id가 존재하지 않는 인물을 참조합니다.`,
          );
        }
        if (
          typeof item.partner_b_id !== 'string' ||
          !personIds.has(item.partner_b_id)
        ) {
          pushReason(
            `unions[${idx}].partner_b_id가 존재하지 않는 인물을 참조합니다.`,
          );
        }
        if (
          typeof item.partner_a_id === 'string' &&
          item.partner_a_id === item.partner_b_id
        ) {
          pushReason(`unions[${idx}]에서 동일 인물을 배우자로 연결할 수 없습니다.`);
        }
        if (
          typeof item.union_type !== 'string' ||
          !VALID_UNION_TYPES.has(item.union_type)
        ) {
          pushReason(`unions[${idx}].union_type 값이 유효하지 않습니다.`);
        }
        if (
          typeof item.order_index !== 'number' ||
          !Number.isFinite(item.order_index)
        ) {
          pushReason(`unions[${idx}].order_index는 숫자여야 합니다.`);
        }
        if (typeof item.is_collapsed !== 'boolean') {
          pushReason(`unions[${idx}].is_collapsed는 불리언(true/false)이어야 합니다.`);
        }
      });
    }
  }

  // 4. Validate parentages
  if (raw.parentages !== undefined) {
    if (!Array.isArray(raw.parentages)) {
      pushReason('parentages 항목은 배열이어야 합니다.');
    } else {
      const parentageIds = new Set<string>();
      raw.parentages.forEach((item, idx) => {
        if (!isPlainObject(item)) {
          pushReason(`parentages[${idx}] 항목이 객체 형식이 아닙니다.`);
          return;
        }
        if (!isNonEmptyString(item.parentage_id)) {
          pushReason(`parentages[${idx}].parentage_id가 누락되었습니다.`);
        } else if (parentageIds.has(item.parentage_id)) {
          pushReason(
            `중복된 parentage_id가 발견되었습니다: "${item.parentage_id}"`,
          );
        } else {
          parentageIds.add(item.parentage_id);
        }
        if (
          typeof item.parent_id !== 'string' ||
          !personIds.has(item.parent_id)
        ) {
          pushReason(
            `parentages[${idx}].parent_id가 존재하지 않는 인물을 참조합니다.`,
          );
        }
        if (
          typeof item.child_id !== 'string' ||
          !personIds.has(item.child_id)
        ) {
          pushReason(
            `parentages[${idx}].child_id가 존재하지 않는 인물을 참조합니다.`,
          );
        }
        if (
          typeof item.parent_id === 'string' &&
          item.parent_id === item.child_id
        ) {
          pushReason(`parentages[${idx}]에서 자기 자신을 부모로 연결할 수 없습니다.`);
        }
        if (
          item.union_id !== undefined &&
          (typeof item.union_id !== 'string' || !unionIds.has(item.union_id))
        ) {
          pushReason(
            `parentages[${idx}].union_id가 존재하지 않는 혼인 관계를 참조합니다.`,
          );
        }
        if (
          typeof item.relation_type !== 'string' ||
          !VALID_RELATION_TYPES.has(item.relation_type)
        ) {
          pushReason(`parentages[${idx}].relation_type 값이 유효하지 않습니다.`);
        }
        if (
          typeof item.legitimacy !== 'string' ||
          !VALID_LEGITIMACIES.has(item.legitimacy)
        ) {
          pushReason(`parentages[${idx}].legitimacy 값이 유효하지 않습니다.`);
        }
      });
    }
  }

  // 5. Validate reigns
  if (raw.reigns !== undefined) {
    if (!Array.isArray(raw.reigns)) {
      pushReason('reigns 항목은 배열이어야 합니다.');
    } else {
      raw.reigns.forEach((item, idx) => {
        if (!isPlainObject(item)) {
          pushReason(`reigns[${idx}] 항목이 객체 형식이 아닙니다.`);
          return;
        }
        if (!isNonEmptyString(item.reign_id)) {
          pushReason(`reigns[${idx}].reign_id가 누락되었습니다.`);
        }
        if (
          typeof item.person_id !== 'string' ||
          !personIds.has(item.person_id)
        ) {
          pushReason(
            `reigns[${idx}].person_id가 존재하지 않는 인물을 참조합니다.`,
          );
        }
        if (
          typeof item.status !== 'string' ||
          !VALID_REIGN_STATUSES.has(item.status)
        ) {
          pushReason(`reigns[${idx}].status 값이 유효하지 않습니다.`);
        }
        if (
          typeof item.succession_type !== 'string' ||
          !VALID_SUCCESSION_TYPES.has(item.succession_type)
        ) {
          pushReason(`reigns[${idx}].succession_type 값이 유효하지 않습니다.`);
        }
        if (
          !isOptionalFiniteNumber(item.dynasty_order) ||
          !isOptionalFiniteNumber(item.start_year) ||
          !isOptionalFiniteNumber(item.end_year)
        ) {
          pushReason(`reigns[${idx}]의 대수 또는 재위 연도는 숫자여야 합니다.`);
        }
        if (
          (item.is_manual_order !== undefined &&
            typeof item.is_manual_order !== 'boolean') ||
          (item.is_manual_start_year !== undefined &&
            typeof item.is_manual_start_year !== 'boolean') ||
          (item.is_manual_end_year !== undefined &&
            typeof item.is_manual_end_year !== 'boolean')
        ) {
          pushReason(`reigns[${idx}]의 수동 지정 플래그는 불리언이어야 합니다.`);
        }
      });
    }
  }

  // 6. Validate events & person_events
  const eventIds = new Set<string>();
  if (raw.events !== undefined) {
    if (!Array.isArray(raw.events)) {
      pushReason('events 항목은 배열이어야 합니다.');
    } else {
      raw.events.forEach((item, idx) => {
        if (!isPlainObject(item)) {
          pushReason(`events[${idx}] 항목이 객체 형식이 아닙니다.`);
          return;
        }
        if (!isNonEmptyString(item.event_id)) {
          pushReason(`events[${idx}].event_id가 누락되었습니다.`);
        } else if (eventIds.has(item.event_id)) {
          pushReason(`중복된 event_id가 발견되었습니다: "${item.event_id}"`);
        } else {
          eventIds.add(item.event_id);
        }
        if (!isNonEmptyString(item.event_name)) {
          pushReason(`events[${idx}].event_name이 누락되었습니다.`);
        }
        if (!isOptionalFiniteNumber(item.event_year)) {
          pushReason(`events[${idx}].event_year는 숫자여야 합니다.`);
        }
      });
    }
  }

  if (raw.person_events !== undefined) {
    if (!Array.isArray(raw.person_events)) {
      pushReason('person_events 항목은 배열이어야 합니다.');
    } else {
      raw.person_events.forEach((item, idx) => {
        if (!isPlainObject(item)) {
          pushReason(`person_events[${idx}] 항목이 객체 형식이 아닙니다.`);
          return;
        }
        if (
          typeof item.person_id !== 'string' ||
          !personIds.has(item.person_id)
        ) {
          pushReason(
            `person_events[${idx}].person_id가 존재하지 않는 인물을 참조합니다.`,
          );
        }
        if (typeof item.event_id !== 'string' || !eventIds.has(item.event_id)) {
          pushReason(
            `person_events[${idx}].event_id가 존재하지 않는 사건을 참조합니다.`,
          );
        }
      });
    }
  }

  // 7. Validate quiz_logs
  if (raw.quiz_logs !== undefined) {
    if (!Array.isArray(raw.quiz_logs)) {
      pushReason('quiz_logs 항목은 배열이어야 합니다.');
    } else {
      raw.quiz_logs.forEach((item, idx) => {
        if (!isPlainObject(item)) {
          pushReason(`quiz_logs[${idx}] 항목이 객체 형식이 아닙니다.`);
          return;
        }
        if (
          typeof item.person_id !== 'string' ||
          !personIds.has(item.person_id)
        ) {
          pushReason(
            `quiz_logs[${idx}].person_id가 존재하지 않는 인물을 참조합니다.`,
          );
        }
        if (
          typeof item.status !== 'string' ||
          !VALID_QUIZ_STATUSES.has(item.status)
        ) {
          pushReason(`quiz_logs[${idx}].status 값이 유효하지 않습니다.`);
        }
      });
    }
  }

  if (reasons.length > 0) {
    throw new SeonwonValidationError(reasons);
  }

  const obj = raw as unknown as SeonwonTreeData;
  const now = new Date().toISOString();
  return {
    tree: {
      tree_id: obj.tree.tree_id || `tree_${Date.now()}`,
      title: obj.tree.title.trim(),
      created_at: obj.tree.created_at || now,
      updated_at: now,
    },
    persons: obj.persons,
    unions: Array.isArray(obj.unions) ? obj.unions : [],
    parentages: Array.isArray(obj.parentages) ? obj.parentages : [],
    reigns: Array.isArray(obj.reigns) ? obj.reigns : [],
    events: Array.isArray(obj.events) ? obj.events : [],
    person_events: Array.isArray(obj.person_events) ? obj.person_events : [],
    quiz_logs: Array.isArray(obj.quiz_logs) ? obj.quiz_logs : [],
  };
}

export function exportTreeAsJson(data: SeonwonTreeData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = data.tree.title.replace(/[^\w가-힣\s-]/g, '').trim() || 'seonwon';
  a.href = url;
  a.download = `${safeName}.seonwon.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function importTreeFromFile(file: File): Promise<SeonwonTreeData> {
  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith('.seonwon.json') && !lowerName.endsWith('.json')) {
    throw new SeonwonValidationError([
      '지원하지 않는 파일 형식입니다. *.seonwon.json 파일만 불러올 수 있습니다.',
    ]);
  }
  if (file.size === 0) {
    throw new SeonwonValidationError(['비어 있는 파일은 불러올 수 없습니다.']);
  }
  if (file.size > MAX_IMPORT_BYTES) {
    throw new SeonwonValidationError([
      '파일 크기가 너무 큽니다 (최대 20MB까지 지원).',
    ]);
  }

  let parsed: unknown;
  try {
    const text = await file.text();
    parsed = JSON.parse(text);
  } catch {
    throw new SeonwonValidationError([
      'JSON 구문이 손상되었거나 올바른 JSON 파일이 아닙니다.',
    ]);
  }

  const validated = validateImportedTree(parsed);
  // Assign a fresh tree_id so importing doesn't accidentally overwrite existing template
  validated.tree.tree_id = `imported_${Date.now()}`;
  return validated;
}
