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

export function validateImportedTree(raw: unknown): SeonwonTreeData {
  if (!raw || typeof raw !== 'object') {
    throw new Error('유효한 JSON 객체가 아닙니다.');
  }
  const obj = raw as Partial<SeonwonTreeData>;
  if (!obj.tree || typeof obj.tree.title !== 'string') {
    throw new Error('tree 메타데이터(title)가 누락되었습니다.');
  }
  if (!Array.isArray(obj.persons)) {
    throw new Error('persons 배열이 누락되었습니다.');
  }
  const now = new Date().toISOString();
  return {
    tree: {
      tree_id: obj.tree.tree_id || `tree_${Date.now()}`,
      title: obj.tree.title,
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
  const text = await file.text();
  const parsed: unknown = JSON.parse(text);
  const validated = validateImportedTree(parsed);
  // Assign a fresh tree_id so importing doesn't accidentally overwrite existing template unless desired
  validated.tree.tree_id = `imported_${Date.now()}`;
  return validated;
}
