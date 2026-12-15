import type { Edge, Node } from '@xyflow/react';
import { getLineageSets, isPersonAliveOrReigning } from '@/lib/utils';
import type {
  AppMode,
  HistoricalEvent,
  QuizSessionState,
  Reign,
  SeonwonEdgeData,
  SeonwonNodeData,
  SeonwonTreeData,
  ViewFilter,
} from '@/types/seonwon';

export interface GraphTransformOptions {
  viewFilter: ViewFilter;
  showIllegitimate: boolean;
  selectedEventId: string | null;
  searchQuery: string;
  timelineYear: number | null;
  hoveredLineageId: string | null;
  mode: AppMode;
  quiz: QuizSessionState;
}

const SUCCESSION_BADGE_MAP: Record<string, string> = {
  COUP: '반정',
  COLLATERAL: '방계',
  BROTHER: '형제',
};

export function transformTreeToFlow(
  data: SeonwonTreeData,
  opts: GraphTransformOptions,
): { nodes: Node<SeonwonNodeData>[]; edges: Edge<SeonwonEdgeData>[] } {
  const personMap = new Map(data.persons.map((p) => [p.person_id, p]));
  const reignByPerson = new Map<string, Reign>();
  for (const r of data.reigns) {
    // Prefer reign with dynasty_order if multiple exist
    const prev = reignByPerson.get(r.person_id);
    if (!prev || (r.dynasty_order !== undefined && prev.dynasty_order === undefined)) {
      reignByPerson.set(r.person_id, r);
    }
  }

  const eventMap = new Map<string, HistoricalEvent>(
    data.events.map((e) => [e.event_id, e]),
  );
  const eventsByPerson = new Map<string, HistoricalEvent[]>();
  for (const pe of data.person_events) {
    const ev = eventMap.get(pe.event_id);
    if (!ev) continue;
    const arr = eventsByPerson.get(pe.person_id) ?? [];
    arr.push(ev);
    eventsByPerson.set(pe.person_id, arr);
  }

  // Track illegitimacy & adoptiveness per child
  const illegitimateChildren = new Set<string>();
  const adoptiveChildren = new Set<string>();
  for (const pa of data.parentages) {
    if (pa.legitimacy === 'ILLEGITIMATE') illegitimateChildren.add(pa.child_id);
    if (pa.relation_type === 'ADOPTIVE') adoptiveChildren.add(pa.child_id);
  }

  // Count spouses per person and determine collapsed partners/children
  const unionsByPrimary = new Map<string, typeof data.unions>();
  const hiddenPersonIds = new Set<string>();

  for (const u of data.unions) {
    const pA = personMap.get(u.partner_a_id);
    const pB = personMap.get(u.partner_b_id);
    if (!pA || !pB) continue;

    let primaryId = u.partner_a_id;
    let secondaryId = u.partner_b_id;
    if (pB.role_type === 'MONARCH' && pA.role_type !== 'MONARCH') {
      primaryId = u.partner_b_id;
      secondaryId = u.partner_a_id;
    }

    const list = unionsByPrimary.get(primaryId) ?? [];
    list.push(u);
    unionsByPrimary.set(primaryId, list);

    if (u.is_collapsed) {
      if (personMap.get(secondaryId)?.role_type !== 'MONARCH') {
        hiddenPersonIds.add(secondaryId);
      }
      for (const pa of data.parentages) {
        if (pa.union_id === u.union_id) {
          const child = personMap.get(pa.child_id);
          if (child && child.role_type !== 'MONARCH') {
            hiddenPersonIds.add(child.person_id);
          }
        }
      }
    }
  }

  // Apply viewFilter & showIllegitimate visibility
  const visiblePersonIds = new Set<string>();
  for (const p of data.persons) {
    if (hiddenPersonIds.has(p.person_id)) continue;
    if (opts.viewFilter === 'monarchs' && p.role_type !== 'MONARCH') {
      continue;
    }
    if (
      !opts.showIllegitimate &&
      p.role_type !== 'MONARCH' &&
      (p.role_type === 'CONCUBINE' || illegitimateChildren.has(p.person_id))
    ) {
      continue;
    }
    visiblePersonIds.add(p.person_id);
  }

  // Lineage highlight set when hovering long on a person
  const lineage = opts.hoveredLineageId
    ? getLineageSets(opts.hoveredLineageId, data.parentages)
    : null;

  // Search query & event filter sets
  const normalizedQuery = opts.searchQuery.trim().toLowerCase();
  const eventLinkedPersons = opts.selectedEventId
    ? new Set(
        data.person_events
          .filter((pe) => pe.event_id === opts.selectedEventId)
          .map((pe) => pe.person_id),
      )
    : null;

  const quizTargetSet = new Set(opts.quiz.targetPersonIds);

  // Build Nodes
  const nodes: Node<SeonwonNodeData>[] = [];
  for (const p of data.persons) {
    if (!visiblePersonIds.has(p.person_id)) continue;
    const reign = reignByPerson.get(p.person_id);
    const pEvents = eventsByPerson.get(p.person_id) ?? [];
    const unionsForPerson = unionsByPrimary.get(p.person_id) ?? [];
    const collapsedCount = unionsForPerson.filter((u) => u.is_collapsed).length;

    const isSearchMatch =
      normalizedQuery.length > 0 &&
      (p.name_title.toLowerCase().includes(normalizedQuery) ||
        (p.name_given?.toLowerCase().includes(normalizedQuery) ?? false) ||
        (p.bio_memo?.toLowerCase().includes(normalizedQuery) ?? false));

    let isDimmed = false;
    let isReigningInTimeline = false;

    if (opts.timelineYear !== null) {
      const status = isPersonAliveOrReigning(p, reign, opts.timelineYear);
      isReigningInTimeline = status.reigning;
      if (!status.active) isDimmed = true;
    }
    if (eventLinkedPersons && !eventLinkedPersons.has(p.person_id)) {
      isDimmed = true;
    }
    if (normalizedQuery.length > 0 && !isSearchMatch) {
      isDimmed = true;
    }
    if (lineage && !lineage.personIds.has(p.person_id)) {
      isDimmed = true;
    }

    nodes.push({
      id: p.person_id,
      type: 'personNode',
      position: { x: p.pos_x, y: p.pos_y },
      data: {
        person: p,
        reign,
        events: pEvents,
        spouseCount: unionsForPerson.length,
        collapsedSpouseCount: collapsedCount,
        hasAnyCollapsedUnion: collapsedCount > 0,
        isIllegitimateChild: illegitimateChildren.has(p.person_id),
        isAdoptiveChild: adoptiveChildren.has(p.person_id),
        isDimmed,
        isSearchMatch,
        isLineageHighlighted: lineage ? lineage.personIds.has(p.person_id) : false,
        isReigningInTimeline,
        isQuizTarget: opts.mode === 'quiz' && opts.quiz.active && quizTargetSet.has(p.person_id),
      },
    });
  }

  const edges: Edge<SeonwonEdgeData>[] = [];
  const unionMap = new Map(data.unions.map((u) => [u.union_id, u]));

  // 1. Union (Spouse) horizontal edges
  for (const u of data.unions) {
    if (
      u.is_collapsed ||
      !visiblePersonIds.has(u.partner_a_id) ||
      !visiblePersonIds.has(u.partner_b_id)
    ) {
      continue;
    }
    const pA = personMap.get(u.partner_a_id);
    const pB = personMap.get(u.partner_b_id);
    if (!pA || !pB) continue;

    // Orient left-to-right based on pos_x so horizontal union lines never cross cards
    const leftId = pA.pos_x <= pB.pos_x ? pA.person_id : pB.person_id;
    const rightId = leftId === pA.person_id ? pB.person_id : pA.person_id;

    const category =
      u.union_type === 'SECONDARY' ? 'UNION_SECONDARY' : 'UNION_PRIMARY';

    const dimmed =
      lineage !== null &&
      !(lineage.personIds.has(leftId) && lineage.personIds.has(rightId));

    edges.push({
      id: `edge_union_${u.union_id}`,
      source: leftId,
      target: rightId,
      sourceHandle: 'right',
      targetHandle: 'left',
      type: 'relationEdge',
      data: {
        category,
        sourceKind: 'union',
        sourceRecordId: u.union_id,
        unionType: u.union_type,
        label: u.union_type === 'DIVORCED' ? '폐위' : undefined,
        isDimmed: dimmed || opts.timelineYear !== null || eventLinkedPersons !== null,
        isHighlighted: false,
      },
    });
  }

  // 2. Parentage vertical edges
  for (const pa of data.parentages) {
    if (
      !visiblePersonIds.has(pa.parent_id) ||
      !visiblePersonIds.has(pa.child_id)
    ) {
      continue;
    }

    // If parentage is linked to a visible union spouse, anchor edge cleanly from primary parent
    let effectiveSourceId = pa.parent_id;
    if (pa.union_id) {
      const union = unionMap.get(pa.union_id);
      if (union && visiblePersonIds.has(union.partner_b_id) && visiblePersonIds.has(union.partner_a_id)) {
        // Keep primary parent as source so tree lines stay crisp
        effectiveSourceId = pa.parent_id;
      }
    }

    let category: SeonwonEdgeData['category'] = 'PARENT_LEGITIMATE';
    if (pa.relation_type === 'ADOPTIVE') {
      category = 'PARENT_ADOPTIVE';
    } else if (pa.legitimacy === 'ILLEGITIMATE') {
      category = 'PARENT_ILLEGITIMATE';
    }

    const isHighlighted = lineage ? lineage.parentageIds.has(pa.parentage_id) : false;
    const isDimmed = lineage ? !isHighlighted : false;

    edges.push({
      id: `edge_pa_${pa.parentage_id}`,
      source: effectiveSourceId,
      target: pa.child_id,
      sourceHandle: 'bottom',
      targetHandle: 'top',
      type: 'relationEdge',
      data: {
        category,
        sourceKind: 'parentage',
        sourceRecordId: pa.parentage_id,
        label: pa.relation_type === 'ADOPTIVE' ? '입양' : undefined,
        isDimmed,
        isHighlighted,
      },
    });
  }

  // 3. Non-direct succession edges (or all consecutive reigns when in 'monarchs' filter)
  const orderedReigns = [...data.reigns]
    .filter(
      (r) =>
        r.dynasty_order !== undefined &&
        visiblePersonIds.has(r.person_id),
    )
    .sort((a, b) => (a.dynasty_order ?? 0) - (b.dynasty_order ?? 0));

  for (let i = 0; i < orderedReigns.length - 1; i++) {
    const prev = orderedReigns[i];
    const curr = orderedReigns[i + 1];
    if (prev.person_id === curr.person_id) continue;

    const isNonDirect = curr.succession_type !== 'DIRECT';
    if (opts.viewFilter !== 'monarchs' && !isNonDirect) {
      continue;
    }

    const badge = SUCCESSION_BADGE_MAP[curr.succession_type];
    const isDimmed =
      lineage !== null &&
      !(
        lineage.personIds.has(prev.person_id) &&
        lineage.personIds.has(curr.person_id)
      );

    edges.push({
      id: `edge_succ_${prev.reign_id}_${curr.reign_id}`,
      source: prev.person_id,
      target: curr.person_id,
      sourceHandle: 'bottom',
      targetHandle: 'top',
      type: 'relationEdge',
      data: {
        category: 'SUCCESSION_NON_DIRECT',
        sourceKind: 'succession',
        sourceRecordId: curr.reign_id,
        successionType: curr.succession_type,
        label: badge ?? '계승',
        isDimmed,
        isHighlighted: false,
      },
    });
  }

  return { nodes, edges };
}
