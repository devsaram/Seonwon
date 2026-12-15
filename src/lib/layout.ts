import dagre from '@dagrejs/dagre';
import type { Person, SeonwonTreeData, Union } from '@/types/seonwon';

export function getNodeDimensions(
  person: Person,
  isIllegitimateChild = false,
): { width: number; height: number } {
  if (person.role_type === 'MONARCH') {
    return { width: 224, height: 120 };
  }
  if (
    person.role_type === 'CONCUBINE' ||
    (person.role_type === 'ROYAL' && isIllegitimateChild)
  ) {
    return { width: 172, height: 88 };
  }
  return { width: 192, height: 100 };
}

/**
 * Computes a polygamy-aware hierarchical genealogy layout using @dagrejs/dagre.
 * Primary persons (monarchs / heads of family) and their non-monarch spouses
 * are grouped into horizontal family clusters so Dagre keeps spouses side-by-side
 * on the exact same generation rank, and disconnected adoptive branches (like
 * Heungseon -> Gojong -> Sunjong) are anchored beneath their adoptive parents.
 */
export function computeGenealogyLayout(
  data: SeonwonTreeData,
  visiblePersonIds?: Set<string>,
): Record<string, { x: number; y: number }> {
  const persons = visiblePersonIds
    ? data.persons.filter((p) => visiblePersonIds.has(p.person_id))
    : data.persons;

  if (persons.length === 0) return {};

  const personMap = new Map(persons.map((p) => [p.person_id, p]));
  const illegitimateChildIds = new Set(
    data.parentages
      .filter((pa) => pa.legitimacy === 'ILLEGITIMATE')
      .map((pa) => pa.child_id),
  );

  // Determine unions where both partners are visible
  const visibleUnions = data.unions.filter(
    (u) =>
      personMap.has(u.partner_a_id) &&
      personMap.has(u.partner_b_id) &&
      !u.is_collapsed,
  );

  // Group ALL married partners (including external persons, other branches, or dual monarchs)
  // into unified horizontal family clusters using Union-Find so married partners ALWAYS share
  // the exact same horizontal row (Y centerline).
  const parentUF = new Map<string, string>();
  const findRoot = (id: string): string => {
    let cur = id;
    while (parentUF.has(cur) && parentUF.get(cur) !== cur) {
      cur = parentUF.get(cur)!;
    }
    let walk = id;
    while (parentUF.has(walk) && parentUF.get(walk) !== cur) {
      const next = parentUF.get(walk)!;
      parentUF.set(walk, cur);
      walk = next;
    }
    return cur;
  };
  const unionUF = (aId: string, bId: string) => {
    const ra = findRoot(aId);
    const rb = findRoot(bId);
    if (ra !== rb) parentUF.set(rb, ra);
  };

  for (const p of persons) {
    parentUF.set(p.person_id, p.person_id);
  }

  const sortedUnions = [...visibleUnions].sort(
    (a, b) => a.order_index - b.order_index,
  );
  const unionsByPerson = new Map<string, Union[]>();
  for (const union of sortedUnions) {
    unionUF(union.partner_a_id, union.partner_b_id);
    const listA = unionsByPerson.get(union.partner_a_id) ?? [];
    listA.push(union);
    unionsByPerson.set(union.partner_a_id, listA);
    const listB = unionsByPerson.get(union.partner_b_id) ?? [];
    listB.push(union);
    unionsByPerson.set(union.partner_b_id, listB);
  }

  // Group persons by connected union component
  const componentMap = new Map<string, Person[]>();
  for (const person of persons) {
    const root = findRoot(person.person_id);
    const list = componentMap.get(root) ?? [];
    list.push(person);
    componentMap.set(root, list);
  }

  const reignOrderByPerson = new Map<string, number>();
  for (const r of data.reigns) {
    if (r.dynasty_order !== undefined) {
      reignOrderByPerson.set(r.person_id, r.dynasty_order);
    }
  }
  const hasBiologicalParent = new Set(
    data.parentages
      .filter((pa) => pa.relation_type === 'BIOLOGICAL' && personMap.has(pa.parent_id))
      .map((pa) => pa.child_id),
  );

  // Order members within each union component left-to-right starting from the primary head
  const personToCluster = new Map<string, string>();
  const clusterMembers = new Map<string, Person[]>();

  for (const membersRaw of componentMap.values()) {
    if (membersRaw.length === 1) {
      const only = membersRaw[0];
      personToCluster.set(only.person_id, only.person_id);
      clusterMembers.set(only.person_id, [only]);
      continue;
    }

    // Pick cluster head: MONARCH (lowest dynasty_order) > most unions > has parent in tree > partner_a
    const head = [...membersRaw].sort((a, b) => {
      const aMonarch = a.role_type === 'MONARCH' ? 0 : 1;
      const bMonarch = b.role_type === 'MONARCH' ? 0 : 1;
      if (aMonarch !== bMonarch) return aMonarch - bMonarch;

      const aOrder = reignOrderByPerson.get(a.person_id) ?? 9999;
      const bOrder = reignOrderByPerson.get(b.person_id) ?? 9999;
      if (aOrder !== bOrder) return aOrder - bOrder;

      const aUnions = unionsByPerson.get(a.person_id)?.length ?? 0;
      const bUnions = unionsByPerson.get(b.person_id)?.length ?? 0;
      if (aUnions !== bUnions) return bUnions - aUnions;

      const aHasP = hasBiologicalParent.has(a.person_id) ? 0 : 1;
      const bHasP = hasBiologicalParent.has(b.person_id) ? 0 : 1;
      return aHasP - bHasP;
    })[0];

    // BFS from head sorted by union.order_index so spouses line up left-to-right in marriage order
    const ordered: Person[] = [];
    const visited = new Set<string>([head.person_id]);
    const queue: Person[] = [head];

    while (queue.length > 0) {
      const current = queue.shift()!;
      ordered.push(current);
      const links = [...(unionsByPerson.get(current.person_id) ?? [])].sort(
        (a, b) => a.order_index - b.order_index,
      );
      for (const u of links) {
        const otherId =
          u.partner_a_id === current.person_id ? u.partner_b_id : u.partner_a_id;
        if (!visited.has(otherId)) {
          const other = personMap.get(otherId);
          if (other) {
            visited.add(otherId);
            queue.push(other);
          }
        }
      }
    }

    for (const m of ordered) {
      personToCluster.set(m.person_id, head.person_id);
    }
    clusterMembers.set(head.person_id, ordered);
  }

  // Build Dagre graph over clusters
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir: 'TB',
    nodesep: 72,
    ranksep: 148,
    marginx: 48,
    marginy: 48,
    ranker: 'network-simplex',
  });

  const spouseGap = 64;
  const clusterMeta = new Map<
    string,
    { width: number; height: number; members: Person[] }
  >();

  for (const [clusterId, members] of clusterMembers.entries()) {
    let totalWidth = 0;
    let maxHeight = 0;
    members.forEach((m, idx) => {
      const dims = getNodeDimensions(m, illegitimateChildIds.has(m.person_id));
      totalWidth += dims.width + (idx > 0 ? spouseGap : 0);
      if (dims.height > maxHeight) maxHeight = dims.height;
    });
    clusterMeta.set(clusterId, {
      width: totalWidth,
      height: maxHeight,
      members,
    });
    g.setNode(clusterId, { width: totalWidth, height: maxHeight });
  }

  // Track biological parentage across clusters
  const bioParentClustersByChild = new Map<string, Set<string>>();
  const clusterHasIncomingBio = new Set<string>();

  for (const pa of data.parentages) {
    if (pa.relation_type !== 'BIOLOGICAL') continue;
    const parentCluster = personToCluster.get(pa.parent_id);
    const childCluster = personToCluster.get(pa.child_id);
    if (!parentCluster || !childCluster || parentCluster === childCluster) {
      continue;
    }
    clusterHasIncomingBio.add(childCluster);
    const set = bioParentClustersByChild.get(childCluster) ?? new Set<string>();
    set.add(parentCluster);
    bioParentClustersByChild.set(childCluster, set);
  }

  const addedEdges = new Set<string>();
  const addClusterEdge = (fromCluster: string, toCluster: string) => {
    const key = `${fromCluster}->${toCluster}`;
    if (!addedEdges.has(key)) {
      addedEdges.add(key);
      g.setEdge(fromCluster, toCluster);
    }
  };

  // 1. Add all biological parentage edges
  for (const pa of data.parentages) {
    if (pa.relation_type !== 'BIOLOGICAL') continue;
    const parentCluster = personToCluster.get(pa.parent_id);
    const childCluster = personToCluster.get(pa.child_id);
    if (!parentCluster || !childCluster || parentCluster === childCluster) {
      continue;
    }
    addClusterEdge(parentCluster, childCluster);
  }

  // 2. Add adoptive edges when the child has no biological parent OR all of its
  // biological parent clusters are disconnected roots (so collateral branches like
  // Heungseon -> Gojong are anchored beneath Munjo instead of floating at row 0).
  for (const pa of data.parentages) {
    if (pa.relation_type !== 'ADOPTIVE') continue;
    const parentCluster = personToCluster.get(pa.parent_id);
    const childCluster = personToCluster.get(pa.child_id);
    if (!parentCluster || !childCluster || parentCluster === childCluster) {
      continue;
    }
    const bioParents = bioParentClustersByChild.get(childCluster);
    const allBioParentsAreRoots =
      !bioParents ||
      [...bioParents].every((bp) => !clusterHasIncomingBio.has(bp));

    if (allBioParentsAreRoots) {
      addClusterEdge(parentCluster, childCluster);
    }
  }

  // 3. Fallback succession edges for monarchs who lack incoming graph edges (e.g., Monarchs-only filter)
  const orderedReigns = [...data.reigns]
    .filter(
      (r) =>
        r.dynasty_order !== undefined &&
        personToCluster.has(r.person_id),
    )
    .sort((a, b) => (a.dynasty_order ?? 0) - (b.dynasty_order ?? 0));

  for (let i = 0; i < orderedReigns.length - 1; i++) {
    const currCluster = personToCluster.get(orderedReigns[i].person_id)!;
    const nextCluster = personToCluster.get(orderedReigns[i + 1].person_id)!;
    if (currCluster === nextCluster) continue;
    const hasIncoming = [...addedEdges].some((k) =>
      k.endsWith(`->${nextCluster}`),
    );
    if (!hasIncoming) {
      addClusterEdge(currCluster, nextCluster);
    }
  }

  dagre.layout(g);

  // Build parent & child cluster X lookups so we can optimize left-to-right ordering
  // inside each marriage cluster (minimizing edge crossings and overhead spouse arches;
  // male/primary does NOT have to sit on the left!).
  const clusterCenterX = new Map<string, number>();
  for (const clusterId of clusterMeta.keys()) {
    const pos = g.node(clusterId);
    if (pos) clusterCenterX.set(clusterId, pos.x);
  }

  const getMemberBarycenterX = (
    memberId: string,
    ownClusterId: string,
    memberUnionIds: Set<string>,
  ): number | null => {
    const xs: number[] = [];
    for (const pa of data.parentages) {
      if (pa.child_id === memberId) {
        const pc = personToCluster.get(pa.parent_id);
        if (pc && pc !== ownClusterId && clusterCenterX.has(pc)) {
          xs.push(clusterCenterX.get(pc)!);
        }
      } else if (
        pa.parent_id === memberId ||
        (pa.union_id && memberUnionIds.has(pa.union_id))
      ) {
        const cc = personToCluster.get(pa.child_id);
        if (cc && cc !== ownClusterId && clusterCenterX.has(cc)) {
          xs.push(clusterCenterX.get(cc)!);
        }
      }
    }
    if (xs.length === 0) return null;
    return xs.reduce((a, b) => a + b, 0) / xs.length;
  };

  // Unpack cluster center positions: store exact vertical centerY (used with React Flow origin [0, 0.5])
  // so every node on the same horizontal rank is perfectly vertically center-aligned regardless of height.
  const result: Record<string, { x: number; y: number }> = {};

  for (const [clusterId, meta] of clusterMeta.entries()) {
    const nodePos = g.node(clusterId);
    if (!nodePos) continue;

    let orderedMembers = meta.members;

    if (orderedMembers.length === 2) {
      // 2-person marriage: pick [A, B] vs [B, A] to minimize parent/child horizontal crossings
      const [a, b] = orderedMembers;
      const aBary = getMemberBarycenterX(a.person_id, clusterId, new Set());
      const bBary = getMemberBarycenterX(b.person_id, clusterId, new Set());
      if (aBary !== null && bBary !== null && bBary < aBary) {
        orderedMembers = [b, a];
      } else if (aBary === null && bBary !== null && bBary < nodePos.x) {
        orderedMembers = [b, a];
      } else if (bBary === null && aBary !== null && aBary > nodePos.x) {
        orderedMembers = [b, a];
      }
    } else if (orderedMembers.length >= 3) {
      // Multi-spouse cluster (1 hub + k spouses): center the hub between spouses so up to 2 spouses
      // connect directly with flat horizontal lines (0 overhead arches!), ordered by child/parent barycenter.
      const hub = orderedMembers[0];
      const spouses = orderedMembers.slice(1);
      const scored = spouses.map((sp, origIdx) => {
        const uIds = new Set(
          (unionsByPerson.get(sp.person_id) ?? []).map((u) => u.union_id),
        );
        const bary = getMemberBarycenterX(sp.person_id, clusterId, uIds);
        return { sp, bary, origIdx };
      });

      scored.sort((x, y) => {
        if (x.bary !== null && y.bary !== null && x.bary !== y.bary) {
          return x.bary - y.bary;
        }
        if (x.bary !== null && y.bary === null) return x.bary < nodePos.x ? -1 : 1;
        if (x.bary === null && y.bary !== null) return y.bary < nodePos.x ? 1 : -1;
        return x.origIdx - y.origIdx;
      });

      // Split into left side and right side of hub (putting 1 immediate spouse on left, 1 on right)
      const leftCount = Math.floor(scored.length / 2);
      const leftSide = scored.slice(0, leftCount).map((s) => s.sp);
      const rightSide = scored.slice(leftCount).map((s) => s.sp);
      orderedMembers = [...leftSide, hub, ...rightSide];
    }

    let cursorX = nodePos.x - meta.width / 2;
    const centerY = Math.round(nodePos.y);

    for (const member of orderedMembers) {
      const dims = getNodeDimensions(
        member,
        illegitimateChildIds.has(member.person_id),
      );
      result[member.person_id] = {
        x: Math.round(cursorX),
        y: centerY,
      };
      cursorX += dims.width + spouseGap;
    }
  }

  return result;
}
