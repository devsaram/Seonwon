'use client';

import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  getStraightPath,
  Position,
  type EdgeProps,
} from '@xyflow/react';
import React from 'react';
import { cn } from '@/lib/utils';
import type { SeonwonEdgeData } from '@/types/seonwon';

function buildTopArchPath(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  archIndex: number,
): [string, number, number] {
  // Stagger the riser X slightly when a monarch has multiple overhead spouse arches
  const startX = sx + (archIndex - 1) * 12;
  const lift = 18 + archIndex * 14;
  const topY = Math.min(sy, ty) - lift;
  const dir = tx >= startX ? 1 : -1;
  const r = Math.min(8, Math.abs(tx - startX) / 2, Math.abs(sy - topY));

  const path = [
    `M ${startX} ${sy}`,
    `L ${startX} ${topY + r}`,
    `Q ${startX} ${topY} ${startX + dir * r} ${topY}`,
    `L ${tx - dir * r} ${topY}`,
    `Q ${tx} ${topY} ${tx} ${topY + r}`,
    `L ${tx} ${ty}`,
  ].join(' ');

  return [path, (startX + tx) / 2, topY];
}

function buildLanedOrthogonalPath(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  busY: number,
): [string, number, number] {
  // Clamp busY cleanly between sourceY + 12 and targetY - 12 when flowing downward
  const minSafe = sy + 14;
  const maxSafe = ty - 14;
  const clampedBusY =
    maxSafe > minSafe ? Math.max(minSafe, Math.min(maxSafe, busY)) : (sy + ty) / 2;

  if (Math.abs(tx - sx) < 2) {
    return [`M ${sx} ${sy} L ${tx} ${ty}`, sx, clampedBusY];
  }

  const dir = tx >= sx ? 1 : -1;
  const r = Math.min(
    8,
    Math.abs(tx - sx) / 2,
    Math.abs(clampedBusY - sy) / 2,
    Math.abs(ty - clampedBusY) / 2,
  );

  const path = [
    `M ${sx} ${sy}`,
    `L ${sx} ${clampedBusY - r}`,
    `Q ${sx} ${clampedBusY} ${sx + dir * r} ${clampedBusY}`,
    `L ${tx - dir * r} ${clampedBusY}`,
    `Q ${tx} ${clampedBusY} ${tx} ${clampedBusY + r}`,
    `L ${tx} ${ty}`,
  ].join(' ');

  return [path, (sx + tx) / 2, clampedBusY];
}

function buildCurvedSuccessionPath(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  sourcePos: Position,
  targetPos: Position,
  curveOffset: number,
): [string, number, number] {
  // Same-row bottom-to-bottom U-arc underneath both monarchs
  if (sourcePos === Position.Bottom && targetPos === Position.Bottom) {
    const bowY = Math.max(sy, ty) + Math.abs(curveOffset);
    const midX = (sx + tx) / 2;
    const path = `M ${sx} ${sy} Q ${midX} ${bowY} ${tx} ${ty}`;
    // Exact quadratic Bezier midpoint at t = 0.5
    const labelY = 0.25 * sy + 0.5 * bowY + 0.25 * ty;
    return [path, midX, labelY];
  }

  // Cross-row sweeping quadratic arc offset laterally to avoid orthogonal bloodlines
  const midX = (sx + tx) / 2 + curveOffset;
  const midY = (sy + ty) / 2;
  const path = `M ${sx} ${sy} Q ${midX} ${midY} ${tx} ${ty}`;
  const labelX = 0.25 * sx + 0.5 * midX + 0.25 * tx;
  const labelY = 0.25 * sy + 0.5 * midY + 0.25 * ty;
  return [path, labelX, labelY];
}

function RelationEdgeInner({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  selected,
  data,
}: EdgeProps & { data?: SeonwonEdgeData }) {
  const category = data?.category ?? 'PARENT_LEGITIMATE';
  const isUnion =
    category === 'UNION_PRIMARY' || category === 'UNION_SECONDARY';
  const archIndex = data?.archIndex ?? 0;

  let edgePath: string;
  let labelX: number;
  let labelY: number;

  if (isUnion) {
    if (archIndex > 0) {
      [edgePath, labelX, labelY] = buildTopArchPath(
        sourceX,
        sourceY,
        targetX,
        targetY,
        archIndex,
      );
    } else {
      [edgePath, labelX, labelY] = getStraightPath({
        sourceX,
        sourceY,
        targetX,
        targetY,
      });
    }
  } else if (category === 'SUCCESSION_NON_DIRECT') {
    [edgePath, labelX, labelY] = buildCurvedSuccessionPath(
      sourceX,
      sourceY,
      targetX,
      targetY,
      sourcePosition,
      targetPosition,
      data?.curveOffset ?? 44,
    );
  } else if (typeof data?.busY === 'number' && targetY > sourceY) {
    [edgePath, labelX, labelY] = buildLanedOrthogonalPath(
      sourceX,
      sourceY,
      targetX,
      targetY,
      data.busY,
    );
  } else {
    [edgePath, labelX, labelY] = getSmoothStepPath({
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
      borderRadius: 8,
    });
  }

  // Visual rules per Section 4.2
  let stroke = '#475569';
  let strokeWidth = 2;
  let strokeDasharray: string | undefined;
  let markerEnd: string | undefined;

  switch (category) {
    case 'UNION_PRIMARY':
      stroke = data?.unionType === 'DIVORCED' ? '#8C2F39' : '#6D2E46';
      strokeWidth = 2;
      break;
    case 'UNION_SECONDARY':
      stroke = '#64748B';
      strokeWidth = 1.5;
      strokeDasharray = '2 4';
      break;
    case 'PARENT_LEGITIMATE':
      stroke = '#334155';
      strokeWidth = 2;
      break;
    case 'PARENT_ILLEGITIMATE':
      stroke = '#64748B';
      strokeWidth = 1.5;
      strokeDasharray = '6 4';
      break;
    case 'PARENT_ADOPTIVE':
      stroke = '#0D9488';
      strokeWidth = 1.75;
      strokeDasharray = '8 4 2 4';
      markerEnd = 'url(#seonwon-arrow-hollow)';
      break;
    case 'SUCCESSION_NON_DIRECT':
      stroke = data?.successionType === 'COUP' ? '#8C2F39' : '#C59B27';
      strokeWidth = 2.5;
      markerEnd =
        data?.successionType === 'COUP'
          ? 'url(#seonwon-arrow-coup)'
          : 'url(#seonwon-arrow-gold)';
      break;
  }

  if (selected) {
    stroke = 'var(--accent-primary)';
    strokeWidth += 1;
  }

  const opacity = data?.isDimmed ? 0.2 : data?.isHighlighted ? 1 : 0.88;

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          stroke,
          strokeWidth,
          strokeDasharray,
          opacity,
          transition: 'opacity 180ms ease, stroke 150ms ease',
        }}
      />

      {!isUnion && data?.label ? (
        <EdgeLabelRenderer>
          <div
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              opacity,
            }}
            className={cn(
              'nodrag nopan pointer-events-none absolute rounded-full border px-1.5 py-0.5 text-[10px] font-semibold shadow-xs',
              category === 'PARENT_ADOPTIVE'
                ? 'border-[#0D9488]/40 bg-[var(--bg-surface)] text-[#0D9488] dark:text-[#2DD4BF]'
                : data?.successionType === 'COUP'
                  ? 'border-[#8C2F39]/40 bg-[#8C2F39] text-white'
                  : 'border-[#C59B27]/50 bg-[#C59B27] text-white',
            )}
          >
            {data.label}
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
}

export const RelationEdge = React.memo(RelationEdgeInner);
