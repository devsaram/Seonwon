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

  // Assign non-monarch spouses to their primary partner's cluster
  const attachedToPrimary = new Map<string, string>(); // spouseId -> primaryId
  const primarySpouses = new Map<string, { spouse: Person; union: Union }[]>();

  const sortedUnions = [...visibleUnions].sort(
    (a, b) => a.order_index - b.order_index,
  );

  for (const union of sortedUnions) {
    const a = personMap.get(union.partner_a_id);
    const b = personMap.get(union.partner_b_id);
    if (!a || !b) continue;

    let primary = a;
    let secondary = b;
    if (b.role_type === 'MONARCH' && a.role_type !== 'MONARCH') {
      primary = b;
      secondary = a;
    }

    if (
      secondary.role_type !== 'MONARCH' &&
      !attachedToPrimary.has(secondary.person_id) &&
      !primarySpouses.has(secondary.person_id)
    ) {
      attachedToPrimary.set(secondary.person_id, primary.person_id);
      const list = primarySpouses.get(primary.person_id) ?? [];
      list.push({ spouse: secondary, union });
      primarySpouses.set(primary.person_id, list);
    }
  }

  // Map every visible person to a cluster ID
  const personToCluster = new Map<string, string>();
  const clusterMembers = new Map<string, Person[]>();

  for (const person of persons) {
    if (attachedToPrimary.has(person.person_id)) {
      const primaryId = attachedToPrimary.get(person.person_id)!;
      personToCluster.set(person.person_id, primaryId);
      continue;
    }

    const spouses = (primarySpouses.get(person.person_id) ?? []).map(
      (item) => item.spouse,
    );
    const members = [person, ...spouses];
    personToCluster.set(person.person_id, person.person_id);
    for (const s of spouses) {
      personToCluster.set(s.person_id, person.person_id);
    }
    clusterMembers.set(person.person_id, members);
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

  // Unpack cluster center positions: store exact vertical centerY (used with React Flow origin [0, 0.5])
  // so every node on the same horizontal rank is perfectly vertically center-aligned regardless of height.
  const result: Record<string, { x: number; y: number }> = {};

  for (const [clusterId, meta] of clusterMeta.entries()) {
    const nodePos = g.node(clusterId);
    if (!nodePos) continue;

    let cursorX = nodePos.x - meta.width / 2;
    const centerY = Math.round(nodePos.y);

    for (const member of meta.members) {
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
