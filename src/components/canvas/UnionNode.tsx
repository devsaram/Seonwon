'use client';

import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Plus } from 'lucide-react';
import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { useSeonwonStore } from '@/store/useSeonwonStore';
import type { RelativeKind, SeonwonUnionNodeData } from '@/types/seonwon';

const UNION_CHILD_OPTIONS: { kind: RelativeKind; label: string; desc: string }[] = [
  { kind: 'child_legitimate', label: '적자 추가', desc: '대군 · 공주' },
  { kind: 'child_illegitimate', label: '서자 추가', desc: '군 · 옹주' },
  { kind: 'child_adoptive', label: '양자 추가', desc: '입양 · 후사' },
];

function UnionNodeInner({
  data,
  selected,
}: NodeProps & { data: SeonwonUnionNodeData }) {
  const mode = useSeonwonStore((s) => s.mode);
  const addRelative = useSeonwonStore((s) => s.addRelative);
  const [menuOpen, setMenuOpen] = useState(false);

  const isPrimary = data.unionType === 'PRIMARY';
  const isDivorced = data.unionType === 'DIVORCED';

  const handleAddChild = (e: React.MouseEvent, kind: RelativeKind) => {
    e.stopPropagation();
    setMenuOpen(false);
    addRelative(data.primaryPartnerId, kind, data.unionId);
  };

  return (
    <div
      className={cn(
        'group relative flex h-7 w-7 items-center justify-center rounded-full border transition-all duration-150',
        isPrimary
          ? 'border-[#6D2E46]/60 bg-[var(--bg-surface)] text-[#6D2E46] dark:border-[#C77294]/60 dark:text-[#C77294] shadow-xs'
          : isDivorced
            ? 'border-[#8C2F39]/70 bg-[var(--bg-surface)] text-[#8C2F39] dark:text-[#E8858F] shadow-xs'
            : 'border-[#64748B]/50 bg-[var(--bg-surface)] text-[#64748B] dark:text-[#94A3B8]',
        selected
          ? 'ring-2 ring-[var(--accent-primary)] ring-offset-1 ring-offset-[var(--bg-canvas)]'
          : 'hover:scale-110',
        data.isDimmed ? 'opacity-20' : 'opacity-95',
      )}
      title={
        isPrimary
          ? '정실 혼인 (클릭하여 편집, 하단 +로 소생 자녀 추가)'
          : isDivorced
            ? '폐위/이혼 혼인'
            : '측실/후궁 혼인'
      }
    >
      {/* Hidden connection handles */}
      <Handle
        id="left"
        type="target"
        position={Position.Left}
        className="!opacity-0 !pointer-events-none !w-1 !h-1"
      />
      <Handle
        id="top"
        type="target"
        position={Position.Top}
        className="!opacity-0 !pointer-events-none !w-1 !h-1"
      />
      <Handle
        id="right"
        type="source"
        position={Position.Right}
        className="!opacity-0 !pointer-events-none !w-1 !h-1"
      />
      <Handle
        id="bottom"
        type="source"
        position={Position.Bottom}
        className="!opacity-0 !pointer-events-none !w-1 !h-1"
      />

      {isPrimary ? (
        <span className="text-[12px] font-bold leading-none select-none">∞</span>
      ) : isDivorced ? (
        <span className="text-[10px] font-bold leading-none select-none">✕</span>
      ) : (
        <span className="h-2 w-2 rounded-full bg-current" />
      )}

      {data.label ? (
        <span className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[var(--bg-surface)] px-1 text-[9px] font-semibold text-[#8C2F39] dark:text-[#E8858F] shadow-xs border border-[#8C2F39]/30">
          {data.label}
        </span>
      ) : null}

      {/* Quick + button to add child directly from this King-Queen union */}
      {mode === 'editor' ? (
        <div className="nodrag absolute -bottom-3.5 left-1/2 -translate-x-1/2 z-20">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((v) => !v);
            }}
            title="이 혼인(왕-배우자) 사이에 자녀 추가"
            className={cn(
              'flex h-4 w-4 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--accent-primary)] shadow-xs transition-all hover:scale-110 hover:bg-[var(--accent-primary)] hover:text-white',
              selected || menuOpen
                ? 'opacity-100'
                : 'opacity-0 group-hover:opacity-100',
            )}
          >
            <Plus className="h-2.5 w-2.5" />
          </button>

          {menuOpen ? (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute left-1/2 top-5 z-50 w-36 -translate-x-1/2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-xl"
            >
              {UNION_CHILD_OPTIONS.map((opt) => (
                <button
                  key={opt.kind}
                  type="button"
                  onClick={(e) => handleAddChild(e, opt.kind)}
                  className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs hover:bg-[var(--bg-surface-muted)]"
                >
                  <span className="font-semibold text-[var(--text-primary)]">
                    {opt.label}
                  </span>
                  <span className="text-[10px] text-[var(--text-secondary)]">
                    {opt.desc}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export const UnionNode = React.memo(UnionNodeInner);
