import type { Edge, Node } from '@xyflow/react';
import { computeGenealogyLayout, getNodeDimensions } from '@/lib/layout';
import {
  getLineageSets,
  isPersonAliveOrReigning,
  sortEventsByYear,
} from '@/lib/utils';
import type {
  AppMode,
  HistoricalEvent,
  QuizSessionState,
  Reign,
  SeonwonEdgeData,
  SeonwonNodeData,
  SeonwonTreeData,
  SeonwonUnionNodeData,
  ViewFilter,
} from '@/types/seonwon';

export type SeonwonFlowNode =
  | Node<SeonwonNodeData, 'personNode'>
  | Node<SeonwonUnionNodeData, 'unionNode'>;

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

const UNION_NODE_SIZE = 28;

export function transformTreeToFlow(
  data: SeonwonTreeData,
  opts: GraphTransformOptions,
): { nodes: SeonwonFlowNode[]; edges: Edge<SeonwonEdgeData>[] } {
  const personMap = new Map(data.persons.map((p) => [p.person_id, p]));
  const reignByPerson = new Map<string, Reign>();
  for (const r of data.reigns) {
    const prev = reignByPerson.get(r.person_id);
    if (
      !prev ||
      (r.dynasty_order !== undefined && prev.dynasty_order === undefined)
    ) {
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

  const illegitimateChildren = new Set<string>();
  const adoptiveChildren = new Set<string>();
  for (const pa of data.parentages) {
    if (pa.legitimacy === 'ILLEGITIMATE') illegitimateChildren.add(pa.child_id);
    if (pa.relation_type === 'ADOPTIVE') adoptiveChildren.add(pa.child_id);
  }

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

  const filteredCoords =
    opts.viewFilter === 'monarchs'
      ? computeGenealogyLayout(data, visiblePersonIds)
      : null;

  const getPos = (personId: string) => {
    if (filteredCoords && filteredCoords[personId]) {
      return filteredCoords[personId];
    }
    const p = personMap.get(personId);
    return { x: p?.pos_x ?? 0, y: p?.pos_y ?? 0 };
  };

  const lineage = opts.hoveredLineageId
    ? getLineageSets(opts.hoveredLineageId, data.parentages)
    : null;

  const normalizedQuery = opts.searchQuery.trim().toLowerCase();
  const eventLinkedPersons = opts.selectedEventId
    ? new Set(
        data.person_events
          .filter((pe) => pe.event_id === opts.selectedEventId)
          .map((pe) => pe.person_id),
      )
    : null;

  const quizTargetSet = new Set(opts.quiz.targetPersonIds);

  const nodes: SeonwonFlowNode[] = [];
  for (const p of data.persons) {
    if (!visiblePersonIds.has(p.person_id)) continue;
    const reign = reignByPerson.get(p.person_id);
    const pEvents = sortEventsByYear(eventsByPerson.get(p.person_id) ?? []);
    const unionsForPerson = unionsByPrimary.get(p.person_id) ?? [];
    const collapsedCount = unionsForPerson.filter((u) => u.is_collapsed).length;

    const isSearchMatch =
      normalizedQuery.length > 0 &&
      (p.name_title.toLowerCase().includes(normalizedQuery) ||
        (p.name_given?.toLowerCase().includes(normalizedQuery) ?? false) ||
        (p.bio_memo?.toLowerCase().includes(normalizedQuery) ?? false));

    let isDimmed = false;
    let isReigningInTimeline = false;

    const isQuizTarget =
      opts.mode === 'quiz' &&
      opts.quiz.active &&
      quizTargetSet.has(p.person_id);

    if (opts.mode === 'quiz' && opts.quiz.active) {
      // Never dim active quiz target cards; only dim non-target cards when scoped to an event
      isDimmed = !isQuizTarget && opts.quiz.config.scope === 'event';
    } else {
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
    }

    const pos = getPos(p.person_id);

    nodes.push({
      id: p.person_id,
      type: 'personNode',
      position: { x: pos.x, y: pos.y },
      origin: [0, 0.5],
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
        isLineageHighlighted: lineage
          ? lineage.personIds.has(p.person_id)
          : false,
        isReigningInTimeline,
        isQuizTarget:
          opts.mode === 'quiz' &&
          opts.quiz.active &&
          quizTargetSet.has(p.person_id),
      },
    });
  }

  const edges: Edge<SeonwonEdgeData>[] = [];

  // Track which unions are actively traversed by the current lineage highlight
  const lineageUnionIds = new Set<string>();
  if (lineage) {
    for (const pa of data.parentages) {
      if (pa.union_id && lineage.parentageIds.has(pa.parentage_id)) {
        lineageUnionIds.add(pa.union_id);
      }
    }
  }

  // 1. Union Junction Nodes & Half-Edges (supports spouses on BOTH left and right of a monarch!)
  // A union is flat horizontal whenever no other visible person sits between the two partners on the same row.
  const visiblePersonBoxes = [...visiblePersonIds].map((pid) => {
    const p = personMap.get(pid)!;
    const pos = getPos(pid);
    const dims = getNodeDimensions(p, illegitimateChildren.has(pid));
    return { id: pid, x1: pos.x, x2: pos.x + dims.width, y: pos.y };
  });

  const activeUnionNodeMap = new Map<string, string>(); // union_id -> unionNodeId
  const singlePrimaryUnionByParent = new Map<string, string>(); // parentId -> unionNodeId
  const archCountByAnchor = new Map<string, number>();

  // Count visible PRIMARY unions per person for fallback single-primary anchoring
  const primaryUnionsByPerson = new Map<string, string[]>();
  for (const u of data.unions) {
    if (
      u.is_collapsed ||
      !visiblePersonIds.has(u.partner_a_id) ||
      !visiblePersonIds.has(u.partner_b_id)
    ) {
      continue;
    }
    if (u.union_type === 'PRIMARY') {
      const listA = primaryUnionsByPerson.get(u.partner_a_id) ?? [];
      listA.push(u.union_id);
      primaryUnionsByPerson.set(u.partner_a_id, listA);
      const listB = primaryUnionsByPerson.get(u.partner_b_id) ?? [];
      listB.push(u.union_id);
      primaryUnionsByPerson.set(u.partner_b_id, listB);
    }
  }
  for (const [pid, uIds] of primaryUnionsByPerson.entries()) {
    if (uIds.length === 1) {
      singlePrimaryUnionByParent.set(pid, `union_node_${uIds[0]}`);
    }
  }

  for (const u of data.unions) {
    if (
      u.is_collapsed ||
      !visiblePersonIds.has(u.partner_a_id) ||
      !visiblePersonIds.has(u.partner_b_id)
    ) {
      continue;
    }
    const pA = personMap.get(u.partner_a_id)!;
    const pB = personMap.get(u.partner_b_id)!;
    const posA = getPos(u.partner_a_id);
    const posB = getPos(u.partner_b_id);

    const leftId = posA.x <= posB.x ? u.partner_a_id : u.partner_b_id;
    const rightId = leftId === u.partner_a_id ? u.partner_b_id : u.partner_a_id;
    const leftPerson = personMap.get(leftId)!;
    const leftPos = getPos(leftId);
    const rightPos = getPos(rightId);
    const leftDims = getNodeDimensions(
      leftPerson,
      illegitimateChildren.has(leftId),
    );

    // Determine primary partner (monarch / partner_a) for quick-add child anchoring
    const primaryId =
      pB.role_type === 'MONARCH' && pA.role_type !== 'MONARCH'
        ? u.partner_b_id
        : u.partner_a_id;
    const secondaryId =
      primaryId === u.partner_a_id ? u.partner_b_id : u.partner_a_id;

    // Check geometrically if any other visible person card sits between leftId and rightId on this row
    const gapStart = leftPos.x + leftDims.width;
    const gapEnd = rightPos.x;
    const rowY = (leftPos.y + rightPos.y) / 2;
    const hasInterveningNode = visiblePersonBoxes.some(
      (box) =>
        box.id !== leftId &&
        box.id !== rightId &&
        Math.abs(box.y - rowY) < 60 &&
        box.x2 > gapStart + 4 &&
        box.x1 < gapEnd - 4,
    );

    const isArched = hasInterveningNode;
    let archIndex = 0;
    if (isArched) {
      const nextArch = (archCountByAnchor.get(primaryId) ?? 0) + 1;
      archCountByAnchor.set(primaryId, nextArch);
      archIndex = nextArch;
    }

    const unionNodeId = `union_node_${u.union_id}`;
    activeUnionNodeMap.set(u.union_id, unionNodeId);

    const primaryIsOnLeft = primaryId === leftId;
    let unionX: number;
    let unionY: number;

    if (!isArched) {
      unionX = Math.round((gapStart + gapEnd) / 2 - UNION_NODE_SIZE / 2);
      unionY = Math.round((leftPos.y + rightPos.y) / 2);
    } else if (primaryIsOnLeft) {
      // Spouse is further to the right: place UnionNode in the 64px corridor to the left of spouse
      unionX = Math.round(rightPos.x - 32 - UNION_NODE_SIZE / 2);
      unionY = rightPos.y;
    } else {
      // Spouse is further to the left: place UnionNode in the 64px corridor to the right of spouse
      unionX = Math.round(gapStart + 32 - UNION_NODE_SIZE / 2);
      unionY = leftPos.y;
    }

    const inLineage = lineageUnionIds.has(u.union_id);
    const unionDimmed =
      (lineage !== null &&
        !inLineage &&
        !(lineage.personIds.has(leftId) && lineage.personIds.has(rightId))) ||
      opts.timelineYear !== null ||
      eventLinkedPersons !== null;

    nodes.push({
      id: unionNodeId,
      type: 'unionNode',
      position: { x: unionX, y: unionY },
      origin: [0, 0.5],
      draggable: false,
      selectable: opts.mode === 'editor',
      data: {
        unionId: u.union_id,
        primaryPartnerId: primaryId,
        secondaryPartnerId: secondaryId,
        unionType: u.union_type,
        archIndex,
        label: u.union_type === 'DIVORCED' ? '폐위' : undefined,
        isDimmed: unionDimmed,
      },
    });

    const category =
      u.union_type === 'SECONDARY' ? 'UNION_SECONDARY' : 'UNION_PRIMARY';

    if (!isArched) {
      // Direct flat horizontal connection: leftId -> unionNode -> rightId
      edges.push({
        id: `edge_union_${u.union_id}_a`,
        source: leftId,
        target: unionNodeId,
        sourceHandle: 'right',
        targetHandle: 'left',
        type: 'relationEdge',
        data: {
          category,
          sourceKind: 'union',
          sourceRecordId: u.union_id,
          unionType: u.union_type,
          archIndex: 0,
          isDimmed: unionDimmed,
          isHighlighted: inLineage,
        },
      });
      edges.push({
        id: `edge_union_${u.union_id}_b`,
        source: unionNodeId,
        target: rightId,
        sourceHandle: 'right',
        targetHandle: 'left',
        type: 'relationEdge',
        data: {
          category,
          sourceKind: 'union',
          sourceRecordId: u.union_id,
          unionType: u.union_type,
          archIndex: 0,
          isDimmed: unionDimmed,
          isHighlighted: inLineage,
        },
      });
    } else if (primaryIsOnLeft) {
      // Arched to the right: primary (top) -> unionNode (top), unionNode (right) -> rightId (left)
      edges.push({
        id: `edge_union_${u.union_id}_a`,
        source: primaryId,
        target: unionNodeId,
        sourceHandle: 'top',
        targetHandle: 'top',
        type: 'relationEdge',
        data: {
          category,
          sourceKind: 'union',
          sourceRecordId: u.union_id,
          unionType: u.union_type,
          archIndex,
          isDimmed: unionDimmed,
          isHighlighted: inLineage,
        },
      });
      edges.push({
        id: `edge_union_${u.union_id}_b`,
        source: unionNodeId,
        target: rightId,
        sourceHandle: 'right',
        targetHandle: 'left',
        type: 'relationEdge',
        data: {
          category,
          sourceKind: 'union',
          sourceRecordId: u.union_id,
          unionType: u.union_type,
          archIndex: 0,
          isDimmed: unionDimmed,
          isHighlighted: false,
        },
      });
    } else {
      // Arched to the left: primary (top) -> unionNode (top), leftId (right) -> unionNode (left)
      edges.push({
        id: `edge_union_${u.union_id}_a`,
        source: primaryId,
        target: unionNodeId,
        sourceHandle: 'top',
        targetHandle: 'top',
        type: 'relationEdge',
        data: {
          category,
          sourceKind: 'union',
          sourceRecordId: u.union_id,
          unionType: u.union_type,
          archIndex,
          isDimmed: unionDimmed,
          isHighlighted: inLineage,
        },
      });
      edges.push({
        id: `edge_union_${u.union_id}_b`,
        source: leftId,
        target: unionNodeId,
        sourceHandle: 'right',
        targetHandle: 'left',
        type: 'relationEdge',
        data: {
          category,
          sourceKind: 'union',
          sourceRecordId: u.union_id,
          unionType: u.union_type,
          archIndex: 0,
          isDimmed: unionDimmed,
          isHighlighted: false,
        },
      });
    }
  }

  // 2. Parentage vertical edges — originate from Union Junction (between King & Queen) when available,
  // and allocate distinct horizontal bus lanes (busY) per source family within each rank band so lines never overlap!
  const nodePosById = new Map(nodes.map((n) => [n.id, n.position]));

  interface PendingParentageEdge {
    pa: (typeof data.parentages)[number];
    sourceId: string;
    category: SeonwonEdgeData['category'];
    bandKey: string;
    laneKey: string;
    sourceX: number;
    sourceY: number;
    targetY: number;
    isAdoptive: boolean;
  }

  const pendingParentages: PendingParentageEdge[] = [];
  const bandLaneOrder = new Map<
    string,
    Map<string, { sourceX: number; isAdoptive: boolean }>
  >();

  for (const pa of data.parentages) {
    if (
      !visiblePersonIds.has(pa.parent_id) ||
      !visiblePersonIds.has(pa.child_id)
    ) {
      continue;
    }

    let sourceId = pa.parent_id;
    if (pa.union_id && activeUnionNodeMap.has(pa.union_id)) {
      sourceId = activeUnionNodeMap.get(pa.union_id)!;
    } else if (
      pa.relation_type === 'BIOLOGICAL' &&
      pa.legitimacy === 'LEGITIMATE' &&
      singlePrimaryUnionByParent.has(pa.parent_id)
    ) {
      sourceId = singlePrimaryUnionByParent.get(pa.parent_id)!;
    }

    let category: SeonwonEdgeData['category'] = 'PARENT_LEGITIMATE';
    if (pa.relation_type === 'ADOPTIVE') {
      category = 'PARENT_ADOPTIVE';
    } else if (pa.legitimacy === 'ILLEGITIMATE') {
      category = 'PARENT_ILLEGITIMATE';
    }

    const sPos = nodePosById.get(sourceId) ?? getPos(pa.parent_id);
    const tPos = nodePosById.get(pa.child_id) ?? getPos(pa.child_id);
    const bandKey = `${Math.round(sPos.y / 20) * 20}->${Math.round(tPos.y / 20) * 20}`;
    const isAdoptive = pa.relation_type === 'ADOPTIVE';
    const laneKey = `${sourceId}:${isAdoptive ? 'adopt' : 'bio'}`;

    let lanes = bandLaneOrder.get(bandKey);
    if (!lanes) {
      lanes = new Map();
      bandLaneOrder.set(bandKey, lanes);
    }
    if (!lanes.has(laneKey)) {
      lanes.set(laneKey, { sourceX: sPos.x, isAdoptive });
    }

    pendingParentages.push({
      pa,
      sourceId,
      category,
      bandKey,
      laneKey,
      sourceX: sPos.x,
      sourceY: sPos.y,
      targetY: tPos.y,
      isAdoptive,
    });
  }

  // Compute sorted lane index per band (biological first left-to-right, adoptive separated on lower lane)
  const laneIndexByBand = new Map<string, Map<string, { idx: number; count: number }>>();
  for (const [bandKey, lanes] of bandLaneOrder.entries()) {
    const sorted = [...lanes.entries()].sort((a, b) => {
      if (a[1].isAdoptive !== b[1].isAdoptive) {
        return a[1].isAdoptive ? 1 : -1;
      }
      return a[1].sourceX - b[1].sourceX;
    });
    const idxMap = new Map<string, { idx: number; count: number }>();
    sorted.forEach(([key], i) => {
      idxMap.set(key, { idx: i, count: sorted.length });
    });
    laneIndexByBand.set(bandKey, idxMap);
  }

  for (const item of pendingParentages) {
    const { pa, sourceId, category, bandKey, laneKey, sourceY, targetY } = item;
    const laneInfo = laneIndexByBand.get(bandKey)?.get(laneKey) ?? {
      idx: 0,
      count: 1,
    };

    // Place bus lanes cleanly in the upper-middle of the vertical corridor
    // (leaving the bottom ~48px above the child row clear for multi-spouse top arches)
    const midY = (sourceY + targetY) / 2;
    const laneStep = 14;
    const rawBusY =
      midY - 6 + (laneInfo.idx - (laneInfo.count - 1) / 2) * laneStep;
    const busY = Math.round(rawBusY);

    const isHighlighted = lineage
      ? lineage.parentageIds.has(pa.parentage_id)
      : false;
    const isDimmed = lineage ? !isHighlighted : false;

    edges.push({
      id: `edge_pa_${pa.parentage_id}`,
      source: sourceId,
      target: pa.child_id,
      sourceHandle: 'bottom',
      targetHandle: 'top',
      type: 'relationEdge',
      data: {
        category,
        sourceKind: 'parentage',
        sourceRecordId: pa.parentage_id,
        busY,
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
        r.dynasty_order !== undefined && visiblePersonIds.has(r.person_id),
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

    const posPrev = getPos(prev.person_id);
    const posCurr = getPos(curr.person_id);
    const dx = posCurr.x - posPrev.x;
    const dy = posCurr.y - posPrev.y;

    let sourceHandle = 'bottom';
    let targetHandle = 'top';
    let curveOffset = 44;

    if (Math.abs(dy) < 90) {
      // Same-generation succession (e.g. 정종->태종, 인종->명종, 경종->영조):
      // Bow cleanly underneath both monarchs so it never crosses horizontal union lines or top arches
      sourceHandle = 'bottom';
      targetHandle = 'bottom';
      curveOffset = 42;
    } else if (dy < -90) {
      // Upward succession (e.g. 단종->세조, 헌종->철종): sweep smoothly to the outer side
      sourceHandle = dx >= 0 ? 'right' : 'left';
      targetHandle = 'bottom';
      curveOffset = dx >= 0 ? 48 : -48;
    } else {
      // Downward collateral/coup succession: offset laterally so it doesn't sit on vertical bloodlines
      sourceHandle = 'bottom';
      targetHandle = 'top';
      curveOffset = dx >= 0 ? 52 : -52;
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
      sourceHandle,
      targetHandle,
      type: 'relationEdge',
      data: {
        category: 'SUCCESSION_NON_DIRECT',
        sourceKind: 'succession',
        sourceRecordId: curr.reign_id,
        successionType: curr.succession_type,
        curveOffset,
        label: badge ?? '계승',
        isDimmed,
        isHighlighted: false,
      },
    });
  }

  return { nodes, edges };
}
