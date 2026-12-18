import { temporal } from 'zundo';
import { create } from 'zustand';
import { createBlankTemplate, createJoseonFullTemplate } from '@/data/joseonTemplate';
import { computeGenealogyLayout } from '@/lib/layout';
import {
  deleteTree,
  getActiveTreeId,
  listSavedTrees,
  loadTreeById,
  saveTree,
  setActiveTreeId,
  type StoredTreeRecord,
} from '@/lib/storage';
import {
  generateId,
  sortEventsByYear,
  syncReignsMetadata,
} from '@/lib/utils';
import type {
  AppMode,
  HistoricalEvent,
  Parentage,
  Person,
  QuizConfig,
  QuizSessionState,
  Reign,
  RelativeKind,
  SeonwonTreeData,
  Union,
  ViewFilter,
} from '@/types/seonwon';

export type SaveStatus = 'saved' | 'saving' | 'unsaved';

export interface ImportErrorState {
  fileName: string;
  reasons: string[];
}

export interface SelectedEdgeRef {
  edgeId: string;
  sourceKind: 'union' | 'parentage' | 'succession';
  sourceRecordId: string;
}

interface SeonwonState {
  data: SeonwonTreeData;
  isHydrated: boolean;
  savedTrees: StoredTreeRecord[];
  saveStatus: SaveStatus;

  // Layout & UI state
  mode: AppMode;
  darkMode: boolean;
  leftSidebarOpen: boolean;
  timelineOpen: boolean;
  timelineYear: number | null;
  viewFilter: ViewFilter;
  showIllegitimate: boolean;
  selectedEventId: string | null;
  searchQuery: string;
  hoveredLineageId: string | null;
  selectedPersonId: string | null;
  selectedEdge: SelectedEdgeRef | null;
  inlineEditPersonId: string | null;
  focusRequest: { personId: string; nonce: number } | null;

  // Modals
  quizSetupOpen: boolean;
  projectModalOpen: boolean;
  importError: ImportErrorState | null;
  quiz: QuizSessionState;

  // Initialization & Persistence
  hydrateFromStorage: () => Promise<void>;
  refreshSavedTrees: () => Promise<void>;
  loadTree: (treeData: SeonwonTreeData) => Promise<void>;
  openTreeInMode: (treeData: SeonwonTreeData, targetMode: 'editor' | 'quiz') => Promise<void>;
  openSavedTreeInMode: (treeId: string, targetMode: 'editor' | 'quiz') => Promise<void>;
  switchSavedTree: (treeId: string) => Promise<void>;
  removeSavedTree: (treeId: string) => Promise<void>;

  // Tree Metadata & Layout
  setTreeTitle: (title: string) => void;
  runAutoLayout: () => void;

  // UI Toggles & Selection
  setMode: (mode: AppMode) => void;
  goHome: () => void;
  toggleDarkMode: () => void;
  setLeftSidebarOpen: (open: boolean) => void;
  setTimelineOpen: (open: boolean) => void;
  setTimelineYear: (year: number | null) => void;
  setViewFilter: (filter: ViewFilter) => void;
  setShowIllegitimate: (show: boolean) => void;
  setSelectedEventId: (eventId: string | null) => void;
  setSearchQuery: (q: string) => void;
  setHoveredLineageId: (personId: string | null) => void;
  selectPerson: (personId: string | null) => void;
  selectEdge: (edge: SelectedEdgeRef | null) => void;
  setInlineEditPersonId: (personId: string | null) => void;
  requestFocusPerson: (personId: string) => void;
  setQuizSetupOpen: (open: boolean) => void;
  setProjectModalOpen: (open: boolean) => void;
  setImportError: (err: ImportErrorState | null) => void;

  // Person & Graph CRUD
  updatePerson: (personId: string, patch: Partial<Person>) => void;
  updatePersonPosition: (personId: string, x: number, y: number) => void;
  commitPositions: (positions: Record<string, { x: number; y: number }>) => void;
  deletePerson: (personId: string) => void;
  addRelative: (
    sourceId: string,
    kind: RelativeKind,
    unionId?: string,
  ) => string | null;
  addStandalonePerson: () => string;

  // Union & Parentage CRUD
  connectExistingUnion: (
    partnerAId: string,
    partnerBId: string,
    unionType?: Union['union_type'],
  ) => string | null;
  toggleSpouseGroupCollapse: (personId: string) => void;
  updateUnion: (unionId: string, patch: Partial<Union>) => void;
  deleteUnion: (unionId: string) => void;
  updateParentage: (parentageId: string, patch: Partial<Parentage>) => void;
  deleteParentage: (parentageId: string) => void;

  // Reign & Events CRUD
  upsertReign: (personId: string, patch: Partial<Reign>) => void;
  resetReignAutoOrder: (personId: string) => void;
  resetReignAutoStartYear: (personId: string) => void;
  resetReignAutoEndYear: (personId: string) => void;
  removeReign: (personId: string) => void;
  attachEventToPerson: (personId: string, eventId: string, roleNote?: string) => void;
  createAndAttachEvent: (personId: string, eventName: string, eventYear?: number) => void;
  detachEventFromPerson: (personId: string, eventId: string) => void;
  deleteEvents: (eventIds: string[]) => void;
  clearAllEvents: () => void;

  // Quiz Actions
  startQuiz: (config: QuizConfig, overrideTargetIds?: string[]) => void;
  revealQuizPerson: (personId: string) => void;
  submitQuizTextAnswer: (personId: string, answer: string) => void;
  gradeQuizPerson: (personId: string, status: 'MASTERED' | 'REVIEW_NEEDED') => void;
  finishQuiz: () => void;
  retryReviewNeeded: () => void;
  exitQuiz: () => void;
}

const DEFAULT_QUIZ_STATE: QuizSessionState = {
  active: false,
  config: {
    maskedFields: ['name'],
    scope: 'monarchs',
    inputMode: 'flashcard',
  },
  targetPersonIds: [],
  revealedByPerson: {},
  textAnswers: {},
  textCorrectness: {},
  grades: {},
  showSummary: false,
};

function touchData(data: SeonwonTreeData): SeonwonTreeData {
  return {
    ...data,
    tree: {
      ...data.tree,
      updated_at: new Date().toISOString(),
    },
  };
}

function pruneUnusedEvents(
  events: HistoricalEvent[],
  personEvents: SeonwonTreeData['person_events'],
): HistoricalEvent[] {
  const usedIds = new Set(personEvents.map((pe) => pe.event_id));
  return events.filter((ev) => usedIds.has(ev.event_id));
}

function healStaleJoseonLayoutIfNeeded(data: SeonwonTreeData): {
  healed: SeonwonTreeData;
  changed: boolean;
} {
  const gojong = data.persons.find((p) => p.person_id === 'gojong');
  const munjo = data.persons.find((p) => p.person_id === 'munjo');
  const taejo = data.persons.find((p) => p.person_id === 'taejo');
  const sinui = data.persons.find((p) => p.person_id === 'sinui');
  if (
    data.tree.tree_id === 'template_joseon_27' &&
    ((gojong && munjo && gojong.pos_y < munjo.pos_y) ||
      (taejo && sinui && taejo.pos_y !== sinui.pos_y))
  ) {
    const coords = computeGenealogyLayout(data);
    return {
      changed: true,
      healed: {
        ...data,
        persons: data.persons.map((p) => {
          const pos = coords[p.person_id];
          return pos ? { ...p, pos_x: pos.x, pos_y: pos.y } : p;
        }),
      },
    };
  }
  return { healed: data, changed: false };
}

const initialTemplate = createJoseonFullTemplate();

export const useSeonwonStore = create<SeonwonState>()(
  temporal(
    (set, get) => ({
      data: initialTemplate,
      isHydrated: false,
      savedTrees: [],
      saveStatus: 'saved',

      mode: 'home',
      darkMode: false,
      leftSidebarOpen: true,
      timelineOpen: true,
      timelineYear: null,
      viewFilter: 'all',
      showIllegitimate: true,
      selectedEventId: null,
      searchQuery: '',
      hoveredLineageId: null,
      selectedPersonId: null,
      selectedEdge: null,
      inlineEditPersonId: null,
      focusRequest: null,

      quizSetupOpen: false,
      projectModalOpen: false,
      importError: null,
      quiz: DEFAULT_QUIZ_STATE,

      hydrateFromStorage: async () => {
        if (get().isHydrated) return;
        const activeId = await getActiveTreeId();
        let trees = await listSavedTrees();

        if (trees.length === 0) {
          set({ savedTrees: [], isHydrated: true, saveStatus: 'saved' });
          return;
        }

        const loaded = activeId ? await loadTreeById(activeId) : null;
        const rawChosen = loaded ?? trees[0]?.data ?? createBlankTemplate();
        const { healed: chosen, changed } = healStaleJoseonLayoutIfNeeded(rawChosen);
        if (changed) {
          await saveTree(chosen);
          trees = await listSavedTrees();
        }
        await setActiveTreeId(chosen.tree.tree_id);
        set({
          data: chosen,
          savedTrees: trees,
          isHydrated: true,
          saveStatus: 'saved',
        });
      },

      refreshSavedTrees: async () => {
        const savedTrees = await listSavedTrees();
        set({ savedTrees });
      },

      loadTree: async (treeData) => {
        const stamped = touchData(treeData);
        await saveTree(stamped);
        await setActiveTreeId(stamped.tree.tree_id);
        const savedTrees = await listSavedTrees();
        set({
          data: stamped,
          savedTrees,
          selectedPersonId: null,
          selectedEdge: null,
          timelineYear: null,
          selectedEventId: null,
          searchQuery: '',
          saveStatus: 'saved',
          projectModalOpen: false,
        });
      },

      openTreeInMode: async (treeData, targetMode) => {
        const stamped = touchData(treeData);
        await saveTree(stamped);
        await setActiveTreeId(stamped.tree.tree_id);
        const savedTrees = await listSavedTrees();
        set({
          data: stamped,
          savedTrees,
          mode: targetMode,
          quizSetupOpen: targetMode === 'quiz',
          quiz: DEFAULT_QUIZ_STATE,
          selectedPersonId: null,
          selectedEdge: null,
          inlineEditPersonId: null,
          timelineYear: null,
          selectedEventId: null,
          searchQuery: '',
          saveStatus: 'saved',
          projectModalOpen: false,
        });
      },

      openSavedTreeInMode: async (treeId, targetMode) => {
        const loaded = await loadTreeById(treeId);
        if (!loaded) return;
        const { healed, changed } = healStaleJoseonLayoutIfNeeded(loaded);
        if (changed) {
          await saveTree(healed);
        }
        await setActiveTreeId(treeId);
        set({
          data: healed,
          mode: targetMode,
          quizSetupOpen: targetMode === 'quiz',
          quiz: DEFAULT_QUIZ_STATE,
          selectedPersonId: null,
          selectedEdge: null,
          inlineEditPersonId: null,
          timelineYear: null,
          selectedEventId: null,
          searchQuery: '',
          saveStatus: 'saved',
          projectModalOpen: false,
        });
      },

      switchSavedTree: async (treeId) => {
        const loaded = await loadTreeById(treeId);
        if (!loaded) return;
        const { healed, changed } = healStaleJoseonLayoutIfNeeded(loaded);
        if (changed) {
          await saveTree(healed);
        }
        await setActiveTreeId(treeId);
        set({
          data: healed,
          selectedPersonId: null,
          selectedEdge: null,
          timelineYear: null,
          selectedEventId: null,
          searchQuery: '',
          saveStatus: 'saved',
          projectModalOpen: false,
        });
      },

      removeSavedTree: async (treeId) => {
        await deleteTree(treeId);
        const remaining = await listSavedTrees();
        if (remaining.length === 0) {
          set({
            data: createJoseonFullTemplate(),
            savedTrees: [],
            saveStatus: 'saved',
          });
          return;
        }
        if (get().data.tree.tree_id === treeId) {
          const fallback = remaining[0].data;
          await setActiveTreeId(fallback.tree.tree_id);
          set({ data: fallback, savedTrees: remaining });
        } else {
          set({ savedTrees: remaining });
        }
      },

      setTreeTitle: (title) => {
        set((state) => ({
          data: touchData({
            ...state.data,
            tree: { ...state.data.tree, title },
          }),
        }));
      },

      runAutoLayout: () => {
        set((state) => {
          const coords = computeGenealogyLayout(state.data);
          return {
            data: touchData({
              ...state.data,
              persons: state.data.persons.map((p) => {
                const pos = coords[p.person_id];
                return pos ? { ...p, pos_x: pos.x, pos_y: pos.y } : p;
              }),
            }),
          };
        });
      },

      setMode: (mode) => {
        if (mode === 'home') {
          get().goHome();
          return;
        }
        if (mode === 'quiz') {
          set({
            mode: 'quiz',
            quizSetupOpen: true,
            selectedPersonId: null,
            selectedEdge: null,
            inlineEditPersonId: null,
            hoveredLineageId: null,
            searchQuery: '',
            timelineYear: null,
          });
        } else {
          set({
            mode: 'editor',
            quizSetupOpen: false,
            quiz: DEFAULT_QUIZ_STATE,
          });
        }
      },

      goHome: () => {
        set({
          mode: 'home',
          quizSetupOpen: false,
          projectModalOpen: false,
          selectedPersonId: null,
          selectedEdge: null,
          inlineEditPersonId: null,
          hoveredLineageId: null,
          quiz: DEFAULT_QUIZ_STATE,
        });
        void get().refreshSavedTrees();
      },

      toggleDarkMode: () => {
        set((state) => {
          const next = !state.darkMode;
          if (typeof document !== 'undefined') {
            document.documentElement.classList.toggle('dark', next);
          }
          return { darkMode: next };
        });
      },

      setLeftSidebarOpen: (open) => set({ leftSidebarOpen: open }),
      setTimelineOpen: (open) =>
        set((state) => ({
          timelineOpen: open,
          timelineYear: open ? state.timelineYear : null,
        })),
      setTimelineYear: (year) => set({ timelineYear: year }),
      setViewFilter: (filter) => set({ viewFilter: filter }),
      setShowIllegitimate: (show) => set({ showIllegitimate: show }),
      setSelectedEventId: (eventId) => set({ selectedEventId: eventId }),
      setSearchQuery: (q) => set({ searchQuery: q }),
      setHoveredLineageId: (personId) => set({ hoveredLineageId: personId }),

      selectPerson: (personId) =>
        set({ selectedPersonId: personId, selectedEdge: null }),
      selectEdge: (edge) =>
        set({ selectedEdge: edge, selectedPersonId: null }),
      setInlineEditPersonId: (personId) => set({ inlineEditPersonId: personId }),
      requestFocusPerson: (personId) =>
        set({ focusRequest: { personId, nonce: Date.now() }, selectedPersonId: personId }),
      setQuizSetupOpen: (open) => set({ quizSetupOpen: open }),
      setProjectModalOpen: (open) => set({ projectModalOpen: open }),
      setImportError: (err) => set({ importError: err }),

      updatePerson: (personId, patch) => {
        set((state) => {
          const nextPersons = state.data.persons.map((p) =>
            p.person_id === personId ? { ...p, ...patch } : p,
          );
          const needsReignSync =
            'death_year' in patch || 'birth_year' in patch;
          const nextReigns = needsReignSync
            ? syncReignsMetadata(
                state.data.reigns,
                nextPersons,
                state.data.reigns,
                state.data.persons,
              )
            : state.data.reigns;
          return {
            data: touchData({
              ...state.data,
              persons: nextPersons,
              reigns: nextReigns,
            }),
          };
        });
      },

      updatePersonPosition: (personId, x, y) => {
        set((state) => ({
          data: touchData({
            ...state.data,
            persons: state.data.persons.map((p) =>
              p.person_id === personId
                ? { ...p, pos_x: Math.round(x), pos_y: Math.round(y) }
                : p,
            ),
          }),
        }));
      },

      commitPositions: (positions) => {
        set((state) => ({
          data: touchData({
            ...state.data,
            persons: state.data.persons.map((p) => {
              const next = positions[p.person_id];
              return next
                ? { ...p, pos_x: Math.round(next.x), pos_y: Math.round(next.y) }
                : p;
            }),
          }),
        }));
      },

      deletePerson: (personId) => {
        set((state) => {
          const nextPersons = state.data.persons.filter(
            (p) => p.person_id !== personId,
          );
          const nextPersonEvents = state.data.person_events.filter(
            (pe) => pe.person_id !== personId,
          );
          const nextEvents = pruneUnusedEvents(
            state.data.events,
            nextPersonEvents,
          );
          const remainingEventIds = new Set(nextEvents.map((e) => e.event_id));

          return {
            selectedPersonId:
              state.selectedPersonId === personId ? null : state.selectedPersonId,
            selectedEventId:
              state.selectedEventId && !remainingEventIds.has(state.selectedEventId)
                ? null
                : state.selectedEventId,
            data: touchData({
              ...state.data,
              persons: nextPersons,
              unions: state.data.unions.filter(
                (u) => u.partner_a_id !== personId && u.partner_b_id !== personId,
              ),
              parentages: state.data.parentages.filter(
                (pa) => pa.parent_id !== personId && pa.child_id !== personId,
              ),
              reigns: syncReignsMetadata(
                state.data.reigns.filter((r) => r.person_id !== personId),
                nextPersons,
                state.data.reigns,
                state.data.persons,
              ),
              events: nextEvents,
              person_events: nextPersonEvents,
              quiz_logs: state.data.quiz_logs.filter(
                (ql) => ql.person_id !== personId,
              ),
            }),
          };
        });
      },

      addRelative: (sourceId, kind, explicitUnionId) => {
        const state = get();
        const source = state.data.persons.find((p) => p.person_id === sourceId);
        if (!source) return null;

        const newId = generateId('p');
        let newPerson: Person = {
          person_id: newId,
          name_title: '새 인물',
          name_given: '',
          gender: 'UNKNOWN',
          role_type: 'ROYAL',
          bio_memo: '',
          pos_x: source.pos_x,
          pos_y: source.pos_y,
        };

        const nextUnions = [...state.data.unions];
        const nextParentages = [...state.data.parentages];

        if (kind === 'spouse_primary' || kind === 'spouse_secondary') {
          const existingSpouses = nextUnions.filter(
            (u) => u.partner_a_id === sourceId || u.partner_b_id === sourceId,
          );
          const existingPrimaryCount = existingSpouses.filter(
            (u) => u.union_type === 'PRIMARY',
          ).length;
          const isPrimary = kind === 'spouse_primary';
          newPerson = {
            ...newPerson,
            name_title: isPrimary
              ? existingPrimaryCount > 0
                ? '새 계비 (정실)'
                : '새 왕비'
              : '새 후궁',
            gender: 'F',
            role_type: isPrimary ? 'CONSORT' : 'CONCUBINE',
            rank_badge: isPrimary ? undefined : '빈',
            pos_x: source.pos_x + (existingSpouses.length + 1) * 260,
            pos_y: source.pos_y,
          };
          nextUnions.push({
            union_id: generateId('u'),
            partner_a_id: sourceId,
            partner_b_id: newId,
            union_type: isPrimary ? 'PRIMARY' : 'SECONDARY',
            order_index: existingSpouses.length + 1,
            is_collapsed: false,
          });
        } else if (kind === 'parent') {
          newPerson = {
            ...newPerson,
            name_title: '선대 인물',
            gender: 'M',
            role_type: source.role_type === 'MONARCH' ? 'MONARCH' : 'ROYAL',
            pos_x: source.pos_x,
            pos_y: source.pos_y - 190,
          };
          nextParentages.push({
            parentage_id: generateId('pa'),
            parent_id: newId,
            child_id: sourceId,
            relation_type: 'BIOLOGICAL',
            legitimacy: 'LEGITIMATE',
          });
        } else if (kind === 'sibling') {
          const existingSiblingsCount = nextParentages.filter((pa) =>
            nextParentages.some(
              (srcPa) => srcPa.child_id === sourceId && srcPa.parent_id === pa.parent_id,
            ),
          ).length;
          newPerson = {
            ...newPerson,
            name_title: '형제·자매',
            role_type: 'ROYAL',
            pos_x: source.pos_x + (existingSiblingsCount + 1) * 230,
            pos_y: source.pos_y,
          };
          const sourceParentLinks = state.data.parentages.filter(
            (pa) => pa.child_id === sourceId && pa.relation_type === 'BIOLOGICAL',
          );
          if (sourceParentLinks.length > 0) {
            for (const sp of sourceParentLinks) {
              nextParentages.push({
                parentage_id: generateId('pa'),
                parent_id: sp.parent_id,
                child_id: newId,
                union_id: sp.union_id,
                relation_type: 'BIOLOGICAL',
                legitimacy: sp.legitimacy,
              });
            }
          }
        } else {
          // Child (legitimate, illegitimate, adoptive)
          const existingChildren = nextParentages.filter(
            (pa) => pa.parent_id === sourceId,
          );
          const isIllegitimate = kind === 'child_illegitimate';
          const isAdoptive = kind === 'child_adoptive';
          newPerson = {
            ...newPerson,
            name_title: isAdoptive
              ? '양자'
              : isIllegitimate
                ? '서자 (군/옹주)'
                : '적자 (대군/공주)',
            gender: 'M',
            role_type: 'ROYAL',
            pos_x: source.pos_x + existingChildren.length * 210,
            pos_y: source.pos_y + 200,
          };
          // Resolve union_id: prefer explicitUnionId, then spouse's union, then primary union
          const explicitUnion = explicitUnionId
            ? nextUnions.find((u) => u.union_id === explicitUnionId)
            : undefined;
          const spouseUnion =
            explicitUnion ??
            nextUnions.find(
              (u) => u.partner_b_id === sourceId || u.partner_a_id === sourceId,
            );
          let parentAnchorId = sourceId;
          if (
            (source.role_type === 'CONSORT' || source.role_type === 'CONCUBINE') &&
            spouseUnion
          ) {
            parentAnchorId =
              spouseUnion.partner_a_id === sourceId
                ? spouseUnion.partner_b_id
                : spouseUnion.partner_a_id;
          }

          nextParentages.push({
            parentage_id: generateId('pa'),
            parent_id: parentAnchorId,
            child_id: newId,
            union_id: isAdoptive ? explicitUnion?.union_id : spouseUnion?.union_id,
            relation_type: isAdoptive ? 'ADOPTIVE' : 'BIOLOGICAL',
            legitimacy: isAdoptive
              ? 'NONE'
              : isIllegitimate
                ? 'ILLEGITIMATE'
                : 'LEGITIMATE',
          });
        }

        const nextData: SeonwonTreeData = touchData({
          ...state.data,
          persons: [...state.data.persons, newPerson],
          unions: nextUnions,
          parentages: nextParentages,
        });

        // Recompute layout cleanly so siblings & spouses never collide
        const coords = computeGenealogyLayout(nextData);
        const laidOut: SeonwonTreeData = {
          ...nextData,
          persons: nextData.persons.map((p) => {
            const pos = coords[p.person_id];
            return pos ? { ...p, pos_x: pos.x, pos_y: pos.y } : p;
          }),
        };

        set({
          data: laidOut,
          selectedPersonId: newId,
          selectedEdge: null,
          inlineEditPersonId: newId,
        });

        return newId;
      },

      addStandalonePerson: () => {
        const state = get();
        const id = generateId('p');
        const maxX = state.data.persons.reduce(
          (acc, p) => Math.max(acc, p.pos_x),
          0,
        );
        const newPerson: Person = {
          person_id: id,
          name_title: '새 인물',
          gender: 'UNKNOWN',
          role_type: 'ROYAL',
          pos_x: maxX + 260,
          pos_y: 80,
        };
        set({
          data: touchData({
            ...state.data,
            persons: [...state.data.persons, newPerson],
          }),
          selectedPersonId: id,
          inlineEditPersonId: id,
        });
        return id;
      },

      connectExistingUnion: (partnerAId, partnerBId, unionType = 'PRIMARY') => {
        if (!partnerAId || !partnerBId || partnerAId === partnerBId) {
          return null;
        }
        const state = get();
        const pA = state.data.persons.find((p) => p.person_id === partnerAId);
        const pB = state.data.persons.find((p) => p.person_id === partnerBId);
        if (!pA || !pB) return null;

        // Avoid duplicate union between the exact same two persons
        const existing = state.data.unions.find(
          (u) =>
            (u.partner_a_id === partnerAId && u.partner_b_id === partnerBId) ||
            (u.partner_a_id === partnerBId && u.partner_b_id === partnerAId),
        );
        if (existing) {
          if (existing.union_type !== unionType) {
            get().updateUnion(existing.union_id, { union_type: unionType });
          }
          return existing.union_id;
        }

        // Prefer MONARCH as partner_a so layout clusters spouses consistently
        const primaryId =
          pB.role_type === 'MONARCH' && pA.role_type !== 'MONARCH'
            ? partnerBId
            : partnerAId;
        const secondaryId = primaryId === partnerAId ? partnerBId : partnerAId;

        const existingSpousesCount = state.data.unions.filter(
          (u) => u.partner_a_id === primaryId || u.partner_b_id === primaryId,
        ).length;

        const unionId = generateId('u');
        const nextRole: Person['role_type'] =
          unionType === 'SECONDARY' ? 'CONCUBINE' : 'CONSORT';
        const nextPersons = state.data.persons.map((p) => {
          if (p.person_id !== secondaryId || p.role_type === 'MONARCH') {
            return p;
          }
          return {
            ...p,
            role_type: nextRole,
            rank_badge:
              unionType === 'DIVORCED' && !p.rank_badge
                ? '폐비'
                : p.rank_badge,
          };
        });

        const nextData: SeonwonTreeData = touchData({
          ...state.data,
          persons: nextPersons,
          unions: [
            ...state.data.unions,
            {
              union_id: unionId,
              partner_a_id: primaryId,
              partner_b_id: secondaryId,
              union_type: unionType,
              order_index: existingSpousesCount + 1,
              is_collapsed: false,
            },
          ],
        });

        const coords = computeGenealogyLayout(nextData);
        const laidOut: SeonwonTreeData = {
          ...nextData,
          persons: nextData.persons.map((p) => {
            const pos = coords[p.person_id];
            return pos ? { ...p, pos_x: pos.x, pos_y: pos.y } : p;
          }),
        };

        set({ data: laidOut });
        return unionId;
      },

      toggleSpouseGroupCollapse: (personId) => {
        set((state) => {
          const personMap = new Map(
            state.data.persons.map((p) => [p.person_id, p]),
          );
          const matchingUnionIds = new Set<string>();
          let anyCollapsed = false;

          for (const u of state.data.unions) {
            const pA = personMap.get(u.partner_a_id);
            const pB = personMap.get(u.partner_b_id);
            if (!pA || !pB) continue;
            const primaryId =
              pB.role_type === 'MONARCH' && pA.role_type !== 'MONARCH'
                ? u.partner_b_id
                : u.partner_a_id;
            if (primaryId === personId) {
              matchingUnionIds.add(u.union_id);
              if (u.is_collapsed) anyCollapsed = true;
            }
          }

          if (matchingUnionIds.size === 0) return state;

          const nextCollapsed = !anyCollapsed;
          return {
            data: touchData({
              ...state.data,
              unions: state.data.unions.map((u) =>
                matchingUnionIds.has(u.union_id)
                  ? { ...u, is_collapsed: nextCollapsed }
                  : u,
              ),
            }),
          };
        });
      },

      updateUnion: (unionId, patch) => {
        set((state) => {
          const targetUnion = state.data.unions.find(
            (u) => u.union_id === unionId,
          );
          const nextUnions = state.data.unions.map((u) =>
            u.union_id === unionId ? { ...u, ...patch } : u,
          );

          let nextPersons = state.data.persons;
          if (targetUnion && patch.union_type) {
            const pA = state.data.persons.find(
              (p) => p.person_id === targetUnion.partner_a_id,
            );
            const pB = state.data.persons.find(
              (p) => p.person_id === targetUnion.partner_b_id,
            );
            // Identify which partner is the consort/concubine side
            let spouseId: string | null = null;
            if (pA && pB) {
              if (pA.role_type === 'MONARCH' && pB.role_type !== 'MONARCH') {
                spouseId = pB.person_id;
              } else if (
                pB.role_type === 'MONARCH' &&
                pA.role_type !== 'MONARCH'
              ) {
                spouseId = pA.person_id;
              } else if (
                (pA.role_type === 'CONSORT' || pA.role_type === 'CONCUBINE') &&
                pB.role_type !== 'CONSORT' &&
                pB.role_type !== 'CONCUBINE'
              ) {
                spouseId = pA.person_id;
              } else if (pB.role_type !== 'MONARCH') {
                spouseId = pB.person_id;
              }
            }

            if (spouseId) {
              const nextRole: Person['role_type'] =
                patch.union_type === 'SECONDARY' ? 'CONCUBINE' : 'CONSORT';
              nextPersons = state.data.persons.map((p) => {
                if (p.person_id !== spouseId || p.role_type === 'MONARCH') {
                  return p;
                }
                let nextBadge = p.rank_badge;
                if (patch.union_type === 'DIVORCED' && !nextBadge) {
                  nextBadge = '폐비';
                } else if (
                  patch.union_type === 'PRIMARY' &&
                  nextBadge === '폐비'
                ) {
                  nextBadge = undefined;
                } else if (patch.union_type === 'SECONDARY' && !nextBadge) {
                  nextBadge = '빈';
                } else if (
                  patch.union_type === 'PRIMARY' &&
                  nextBadge === '빈'
                ) {
                  nextBadge = undefined;
                }
                return { ...p, role_type: nextRole, rank_badge: nextBadge };
              });
            }
          }

          return {
            data: touchData({
              ...state.data,
              persons: nextPersons,
              unions: nextUnions,
            }),
          };
        });
      },

      deleteUnion: (unionId) => {
        set((state) => ({
          selectedEdge:
            state.selectedEdge?.sourceRecordId === unionId ? null : state.selectedEdge,
          data: touchData({
            ...state.data,
            unions: state.data.unions.filter((u) => u.union_id !== unionId),
            parentages: state.data.parentages.map((pa) =>
              pa.union_id === unionId ? { ...pa, union_id: undefined } : pa,
            ),
          }),
        }));
      },

      updateParentage: (parentageId, patch) => {
        set((state) => ({
          data: touchData({
            ...state.data,
            parentages: state.data.parentages.map((pa) =>
              pa.parentage_id === parentageId ? { ...pa, ...patch } : pa,
            ),
          }),
        }));
      },

      deleteParentage: (parentageId) => {
        set((state) => ({
          selectedEdge:
            state.selectedEdge?.sourceRecordId === parentageId
              ? null
              : state.selectedEdge,
          data: touchData({
            ...state.data,
            parentages: state.data.parentages.filter(
              (pa) => pa.parentage_id !== parentageId,
            ),
          }),
        }));
      },

      upsertReign: (personId, patch) => {
        set((state) => {
          const existing = state.data.reigns.find((r) => r.person_id === personId);
          const rawReigns = existing
            ? state.data.reigns.map((r) =>
                r.person_id === personId ? { ...r, ...patch } : r,
              )
            : [
                ...state.data.reigns,
                {
                  reign_id: generateId('r'),
                  person_id: personId,
                  status: 'NORMAL' as const,
                  succession_type: 'DIRECT' as const,
                  is_manual_start_year: false,
                  is_manual_end_year: false,
                  ...patch,
                },
              ];

          // Ensure role_type is MONARCH if a reign exists
          const nextPersons = state.data.persons.map((p) =>
            p.person_id === personId && p.role_type !== 'MONARCH'
              ? { ...p, role_type: 'MONARCH' as const }
              : p,
          );

          const nextReigns = syncReignsMetadata(
            rawReigns,
            nextPersons,
            state.data.reigns,
            state.data.persons,
          );

          return {
            data: touchData({
              ...state.data,
              persons: nextPersons,
              reigns: nextReigns,
            }),
          };
        });
      },

      resetReignAutoOrder: (personId) => {
        set((state) => {
          const cleared = state.data.reigns.map((r) =>
            r.person_id === personId
              ? { ...r, is_manual_order: false, dynasty_order: undefined }
              : r,
          );
          const nextReigns = syncReignsMetadata(
            cleared,
            state.data.persons,
            state.data.reigns,
            state.data.persons,
          );
          return {
            data: touchData({
              ...state.data,
              reigns: nextReigns,
            }),
          };
        });
      },

      resetReignAutoStartYear: (personId) => {
        set((state) => {
          const cleared = state.data.reigns.map((r) =>
            r.person_id === personId
              ? { ...r, is_manual_start_year: false, start_year: undefined }
              : r,
          );
          const nextReigns = syncReignsMetadata(
            cleared,
            state.data.persons,
            state.data.reigns,
            state.data.persons,
          );
          return {
            data: touchData({
              ...state.data,
              reigns: nextReigns,
            }),
          };
        });
      },

      resetReignAutoEndYear: (personId) => {
        set((state) => {
          const cleared = state.data.reigns.map((r) =>
            r.person_id === personId
              ? { ...r, is_manual_end_year: false, end_year: undefined }
              : r,
          );
          const nextReigns = syncReignsMetadata(
            cleared,
            state.data.persons,
            state.data.reigns,
            state.data.persons,
          );
          return {
            data: touchData({
              ...state.data,
              reigns: nextReigns,
            }),
          };
        });
      },

      removeReign: (personId) => {
        set((state) => {
          const remaining = state.data.reigns.filter(
            (r) => r.person_id !== personId,
          );
          return {
            data: touchData({
              ...state.data,
              reigns: syncReignsMetadata(
                remaining,
                state.data.persons,
                state.data.reigns,
                state.data.persons,
              ),
            }),
          };
        });
      },

      attachEventToPerson: (personId, eventId, roleNote) => {
        set((state) => {
          const exists = state.data.person_events.some(
            (pe) => pe.person_id === personId && pe.event_id === eventId,
          );
          if (exists) return state;
          return {
            data: touchData({
              ...state.data,
              person_events: [
                ...state.data.person_events,
                { person_id: personId, event_id: eventId, role_note: roleNote },
              ],
            }),
          };
        });
      },

      createAndAttachEvent: (personId, eventName, eventYear) => {
        const trimmed = eventName.trim();
        if (!trimmed) return;
        set((state) => {
          const existing = state.data.events.find(
            (e) => e.event_name === trimmed,
          );
          const eventId = existing ? existing.event_id : generateId('ev');
          const nextEvents: HistoricalEvent[] = existing
            ? state.data.events
            : sortEventsByYear([
                ...state.data.events,
                { event_id: eventId, event_name: trimmed, event_year: eventYear },
              ]);
          const alreadyLinked = state.data.person_events.some(
            (pe) => pe.person_id === personId && pe.event_id === eventId,
          );
          const nextPE = alreadyLinked
            ? state.data.person_events
            : [...state.data.person_events, { person_id: personId, event_id: eventId }];

          return {
            data: touchData({
              ...state.data,
              events: nextEvents,
              person_events: nextPE,
            }),
          };
        });
      },

      detachEventFromPerson: (personId, eventId) => {
        set((state) => {
          const nextPersonEvents = state.data.person_events.filter(
            (pe) => !(pe.person_id === personId && pe.event_id === eventId),
          );
          const nextEvents = pruneUnusedEvents(
            state.data.events,
            nextPersonEvents,
          );
          const stillExists = nextEvents.some((ev) => ev.event_id === eventId);

          return {
            selectedEventId:
              state.selectedEventId === eventId && !stillExists
                ? null
                : state.selectedEventId,
            data: touchData({
              ...state.data,
              events: nextEvents,
              person_events: nextPersonEvents,
            }),
          };
        });
      },

      deleteEvents: (eventIds) => {
        if (eventIds.length === 0) return;
        const removeSet = new Set(eventIds);
        set((state) => ({
          selectedEventId:
            state.selectedEventId && removeSet.has(state.selectedEventId)
              ? null
              : state.selectedEventId,
          data: touchData({
            ...state.data,
            events: state.data.events.filter((ev) => !removeSet.has(ev.event_id)),
            person_events: state.data.person_events.filter(
              (pe) => !removeSet.has(pe.event_id),
            ),
          }),
        }));
      },

      clearAllEvents: () => {
        set((state) => ({
          selectedEventId: null,
          data: touchData({
            ...state.data,
            events: [],
            person_events: [],
          }),
        }));
      },

      startQuiz: (config, overrideTargetIds) => {
        const state = get();
        let targetIds: string[] = [];

        if (overrideTargetIds && overrideTargetIds.length > 0) {
          targetIds = overrideTargetIds;
        } else if (config.scope === 'monarchs') {
          const monarchOrder = new Map(
            state.data.reigns.map((r) => [r.person_id, r.dynasty_order ?? 999]),
          );
          targetIds = state.data.persons
            .filter((p) => p.role_type === 'MONARCH')
            .sort(
              (a, b) =>
                (monarchOrder.get(a.person_id) ?? 999) -
                (monarchOrder.get(b.person_id) ?? 999),
            )
            .map((p) => p.person_id);
        } else if (config.scope === 'event' && config.eventId) {
          const linked = new Set(
            state.data.person_events
              .filter((pe) => pe.event_id === config.eventId)
              .map((pe) => pe.person_id),
          );
          targetIds = state.data.persons
            .filter((p) => linked.has(p.person_id))
            .map((p) => p.person_id);
        } else {
          targetIds = state.data.persons.map((p) => p.person_id);
        }

        set({
          mode: 'quiz',
          quizSetupOpen: false,
          hoveredLineageId: null,
          searchQuery: '',
          timelineYear: null,
          viewFilter: config.scope === 'monarchs' ? 'monarchs' : 'all',
          selectedEventId:
            config.scope === 'event' && config.eventId ? config.eventId : null,
          quiz: {
            active: true,
            config,
            targetPersonIds: targetIds,
            revealedByPerson: {},
            textAnswers: {},
            textCorrectness: {},
            grades: {},
            showSummary: false,
          },
          focusRequest: targetIds[0]
            ? { personId: targetIds[0], nonce: Date.now() }
            : null,
        });
      },

      revealQuizPerson: (personId) => {
        set((state) => ({
          quiz: {
            ...state.quiz,
            revealedByPerson: {
              ...state.quiz.revealedByPerson,
              [personId]: true,
            },
          },
        }));
      },

      submitQuizTextAnswer: (personId, answer) => {
        const state = get();
        const person = state.data.persons.find((p) => p.person_id === personId);
        if (!person) return;
        const normalizedInput = answer.replace(/\s+/g, '').toLowerCase();
        const normalizedTitle = person.name_title.replace(/\s+/g, '').toLowerCase();
        const baseTitle = normalizedTitle.split('(')[0];
        const normalizedGiven = (person.name_given ?? '')
          .replace(/\s+/g, '')
          .toLowerCase();

        const isCorrect =
          normalizedInput.length > 0 &&
          (normalizedInput === normalizedTitle ||
            normalizedInput === baseTitle ||
            (normalizedGiven.length > 0 && normalizedInput === normalizedGiven));

        set((prev) => ({
          quiz: {
            ...prev.quiz,
            textAnswers: { ...prev.quiz.textAnswers, [personId]: answer },
            textCorrectness: {
              ...prev.quiz.textCorrectness,
              [personId]: isCorrect,
            },
            revealedByPerson: {
              ...prev.quiz.revealedByPerson,
              [personId]: true,
            },
            grades: {
              ...prev.quiz.grades,
              [personId]: isCorrect ? 'MASTERED' : 'REVIEW_NEEDED',
            },
          },
        }));
      },

      gradeQuizPerson: (personId, status) => {
        const now = new Date().toISOString();
        set((state) => {
          const existingIdx = state.data.quiz_logs.findIndex(
            (ql) => ql.person_id === personId,
          );
          const nextLogs = [...state.data.quiz_logs];
          if (existingIdx >= 0) {
            nextLogs[existingIdx] = {
              person_id: personId,
              status,
              last_tested_at: now,
            };
          } else {
            nextLogs.push({ person_id: personId, status, last_tested_at: now });
          }

          return {
            data: touchData({
              ...state.data,
              quiz_logs: nextLogs,
            }),
            quiz: {
              ...state.quiz,
              grades: { ...state.quiz.grades, [personId]: status },
            },
          };
        });
      },

      finishQuiz: () => {
        set((state) => ({
          quiz: {
            ...state.quiz,
            showSummary: true,
          },
        }));
      },

      retryReviewNeeded: () => {
        const state = get();
        const reviewIds = state.quiz.targetPersonIds.filter(
          (id) => state.quiz.grades[id] !== 'MASTERED',
        );
        if (reviewIds.length === 0) return;
        get().startQuiz(state.quiz.config, reviewIds);
      },

      exitQuiz: () => {
        set({
          mode: 'editor',
          quizSetupOpen: false,
          viewFilter: 'all',
          selectedEventId: null,
          quiz: DEFAULT_QUIZ_STATE,
        });
      },
    }),
    {
      limit: 50,
      partialize: (state) => ({ data: state.data }),
      equality: (past, current) => past.data === current.data,
    },
  ),
);

// Setup debounced auto-save subscription (1000ms)
let saveTimer: ReturnType<typeof setTimeout> | null = null;
if (typeof window !== 'undefined') {
  let prevData = useSeonwonStore.getState().data;
  useSeonwonStore.subscribe((state) => {
    if (!state.isHydrated || state.mode === 'home') {
      prevData = state.data;
      return;
    }
    if (state.data !== prevData) {
      prevData = state.data;
      useSeonwonStore.setState({ saveStatus: 'saving' });
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(async () => {
        try {
          await saveTree(useSeonwonStore.getState().data);
          await setActiveTreeId(useSeonwonStore.getState().data.tree.tree_id);
          const savedTrees = await listSavedTrees();
          useSeonwonStore.setState({ saveStatus: 'saved', savedTrees });
        } catch {
          useSeonwonStore.setState({ saveStatus: 'unsaved' });
        }
      }, 1000);
    }
  });
}
