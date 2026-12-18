'use client';

import {
  Handle,
  Position,
  useStore as useFlowStore,
  type NodeProps,
} from '@xyflow/react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Crown,
  Gem,
  Plus,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { cn, formatLifespan, formatReignYears } from '@/lib/utils';
import { useSeonwonStore } from '@/store/useSeonwonStore';
import type { RelativeKind, SeonwonNodeData } from '@/types/seonwon';

const CHILD_OPTIONS: { kind: RelativeKind; label: string; desc: string }[] = [
  { kind: 'child_legitimate', label: '적자', desc: '대군 · 공주' },
  { kind: 'child_illegitimate', label: '서자', desc: '군 · 옹주' },
  { kind: 'child_adoptive', label: '양자', desc: '입양 · 후사' },
];

const SPOUSE_OPTIONS: { kind: RelativeKind; label: string; desc: string }[] = [
  { kind: 'spouse_primary', label: '정실 (왕비)', desc: '실선 혼인' },
  { kind: 'spouse_secondary', label: '후궁 (측실)', desc: '점선 혼인' },
  { kind: 'sibling', label: '형제 · 자매', desc: '동일 세대' },
];

function PersonNodeInner({
  id,
  data,
  selected,
}: NodeProps & { data: SeonwonNodeData }) {
  const isCompactZoom = useFlowStore((s) => s.transform[2] < 0.5);

  const mode = useSeonwonStore((s) => s.mode);
  const quiz = useSeonwonStore((s) => s.quiz);
  const inlineEditPersonId = useSeonwonStore((s) => s.inlineEditPersonId);
  const setInlineEditPersonId = useSeonwonStore((s) => s.setInlineEditPersonId);
  const updatePerson = useSeonwonStore((s) => s.updatePerson);
  const addRelative = useSeonwonStore((s) => s.addRelative);
  const toggleSpouseGroupCollapse = useSeonwonStore(
    (s) => s.toggleSpouseGroupCollapse,
  );
  const setHoveredLineageId = useSeonwonStore((s) => s.setHoveredLineageId);
  const revealQuizPerson = useSeonwonStore((s) => s.revealQuizPerson);
  const submitQuizTextAnswer = useSeonwonStore((s) => s.submitQuizTextAnswer);
  const gradeQuizPerson = useSeonwonStore((s) => s.gradeQuizPerson);

  const [openMenu, setOpenMenu] = useState<'bottom' | 'right' | null>(null);
  const [draftName, setDraftName] = useState(data.person.name_title);
  const [quizInput, setQuizInput] = useState('');
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const isEditing = inlineEditPersonId === id && mode === 'editor';

  useEffect(() => {
    setDraftName(data.person.name_title);
  }, [data.person.name_title]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  useEffect(() => {
    if (!selected) setOpenMenu(null);
  }, [selected]);

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    };
  }, []);

  const commitInlineEdit = () => {
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== data.person.name_title) {
      updatePerson(id, { name_title: trimmed });
    } else {
      setDraftName(data.person.name_title);
    }
    setInlineEditPersonId(null);
  };

  const handleMouseEnter = () => {
    if (mode !== 'editor') return;
    hoverTimerRef.current = setTimeout(() => {
      setHoveredLineageId(id);
    }, 450);
  };

  const handleMouseLeave = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    if (useSeonwonStore.getState().hoveredLineageId === id) {
      setHoveredLineageId(null);
    }
  };

  const { person, reign, events } = data;
  const isMonarch = person.role_type === 'MONARCH';
  const isDeposed = isMonarch && reign?.status === 'DEPOSED';
  const isPosthumous = isMonarch && reign?.status === 'POSTHUMOUS';
  const isConsort = person.role_type === 'CONSORT';
  const isConcubine = person.role_type === 'CONCUBINE';
  const isRoyal = person.role_type === 'ROYAL';
  const isRoyalMale = isRoyal && person.gender === 'M';
  const isRoyalFemale = isRoyal && person.gender === 'F';
  const isIllegitimateRoyal = isRoyal && data.isIllegitimateChild;

  const hasHeaderContent =
    isMonarch ||
    isConsort ||
    reign?.dynasty_order !== undefined ||
    isDeposed ||
    isPosthumous ||
    Boolean(person.rank_badge) ||
    isIllegitimateRoyal ||
    data.isReigningInTimeline;

  // Quiz masking logic
  const isQuizActive = mode === 'quiz' && quiz.active && data.isQuizTarget;
  const isPlainTagless =
    !hasHeaderContent && events.length === 0 && !isQuizActive;

  // Dimensions & visual rules per Section 4.1 (with M/F distinction for ROYAL)
  const royalRadius = isRoyalFemale
    ? 'rounded-2xl'
    : isRoyalMale
      ? 'rounded-lg'
      : 'rounded-xl';

  const sizeClass = isMonarch
    ? 'w-[224px] min-h-[104px] rounded-md'
    : isConcubine || isIllegitimateRoyal
      ? isPlainTagless
        ? `w-[172px] ${isRoyal ? royalRadius : 'rounded-xl'}`
        : `w-[172px] min-h-[78px] ${isRoyal ? royalRadius : 'rounded-xl'}`
      : isPlainTagless
        ? `w-[192px] ${isRoyal ? royalRadius : 'rounded-xl'}`
        : `w-[192px] min-h-[84px] ${isRoyal ? royalRadius : 'rounded-xl'}`;

  const styleClass = isDeposed
    ? 'border-2 border-dashed border-[#8C2F39] dark:border-[#C44D5A] bg-[var(--deposed-bg)]'
    : isPosthumous
      ? 'border-[3px] border-double border-[#C59B27]/85 dark:border-[#E0B84C]/85 bg-[var(--bg-surface)]'
      : isMonarch
        ? 'border-2 border-[#C59B27] dark:border-[#E0B84C] bg-[var(--monarch-tint)] shadow-sm'
        : isConsort
          ? 'border-[1.5px] border-[#7A2E4D] dark:border-[#C77294] bg-[var(--bg-surface)]'
          : isConcubine
            ? 'border border-[#9AA3AF] dark:border-[#556070] bg-[var(--bg-surface)]'
            : isRoyalFemale
              ? isIllegitimateRoyal
                ? 'border border-dashed border-[#B5536E] dark:border-[#DF88A1] bg-[#FDF7F8] dark:bg-[#271C21]'
                : 'border-[1.5px] border-[#B5536E] dark:border-[#DF88A1] bg-[#FDF7F8] dark:bg-[#271C21]'
              : isRoyalMale
                ? isIllegitimateRoyal
                  ? 'border border-dashed border-[#4B6B94] dark:border-[#6B8FB8] bg-[#F7FAFD] dark:bg-[#19222E]'
                  : 'border-[1.5px] border-[#1E3A5F] dark:border-[#5887C6] bg-[#F7FAFD] dark:bg-[#19222E]'
                : isIllegitimateRoyal
                  ? 'border border-dashed border-[#64748B] dark:border-[#6B7C93] bg-[var(--bg-surface)]'
                  : 'border-[1.5px] border-[#64748B] dark:border-[#7B8B9E] bg-[var(--bg-surface)]';

  const isRevealed = isQuizActive ? Boolean(quiz.revealedByPerson[id]) : true;
  const maskName =
    isQuizActive && !isRevealed && quiz.config.maskedFields.includes('name');
  const maskReign =
    isQuizActive && !isRevealed && quiz.config.maskedFields.includes('reign');
  const maskBio =
    isQuizActive && !isRevealed && quiz.config.maskedFields.includes('bio');
  const quizGrade = quiz.grades[id];
  const textCorrect = quiz.textCorrectness[id];

  const handleQuickAdd = (e: React.MouseEvent, kind: RelativeKind) => {
    e.stopPropagation();
    setOpenMenu(null);
    addRelative(id, kind);
  };

  return (
    <div
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onDoubleClick={(e) => {
        if (mode === 'editor') {
          e.stopPropagation();
          setInlineEditPersonId(id);
        }
      }}
      onClick={() => {
        if (isQuizActive && quiz.config.inputMode === 'flashcard' && !isRevealed) {
          revealQuizPerson(id);
        }
      }}
      className={cn(
        'group relative flex flex-col justify-center transition-[border-color,box-shadow,background-color] duration-150 select-none px-3 text-[var(--text-primary)]',
        isPlainTagless ? 'py-3' : 'py-2.5',
        sizeClass,
        styleClass,
        isConsort ? 'border-l-4 border-l-[#7A2E4D] dark:border-l-[#C77294]' : '',
        selected
          ? 'ring-2 ring-[var(--accent-primary)] ring-offset-2 ring-offset-[var(--bg-canvas)] shadow-md'
          : 'hover:shadow-md',
        data.isSearchMatch
          ? 'ring-2 ring-[#C59B27] dark:ring-[#E0B84C] shadow-lg'
          : '',
        data.isReigningInTimeline
          ? 'ring-2 ring-[#C59B27] dark:ring-[#E0B84C] shadow-lg'
          : '',
        data.isLineageHighlighted
          ? 'ring-2 ring-[var(--accent-primary)]'
          : '',
        data.isDimmed ? 'opacity-25' : 'opacity-100',
        quizGrade === 'MASTERED'
          ? 'ring-2 ring-[#C59B27] dark:ring-[#E0B84C]'
          : quizGrade === 'REVIEW_NEEDED'
            ? 'ring-2 ring-[#8C2F39] dark:ring-[#C44D5A]'
            : '',
      )}
    >
      {/* React Flow Handles (invisible until hover/selected) */}
      <Handle id="top" type="target" position={Position.Top} />
      <Handle id="bottom" type="source" position={Position.Bottom} />
      <Handle id="left" type="target" position={Position.Left} />
      <Handle id="right" type="source" position={Position.Right} />

      {/* Semantic Zoom < 0.5: Compact Icon + Name only */}
      {isCompactZoom ? (
        <div className="flex h-full min-h-[64px] flex-col items-center justify-center gap-1 text-center">
          <div className="flex items-center gap-1.5">
            {isMonarch ? (
              <Crown
                className={cn(
                  'h-5 w-5 shrink-0',
                  isDeposed
                    ? 'text-[#8C2F39] dark:text-[#C44D5A] -rotate-12'
                    : 'text-[#C59B27] dark:text-[#E0B84C]',
                )}
                fill={isPosthumous || isDeposed ? 'none' : 'currentColor'}
              />
            ) : isConsort ? (
              <Gem className="h-4 w-4 text-[#7A2E4D] dark:text-[#C77294]" />
            ) : null}
            {reign?.dynasty_order !== undefined ? (
              <span className="text-xs font-semibold text-[var(--accent-primary)]">
                {reign.dynasty_order}대
              </span>
            ) : null}
          </div>
          <div className="font-serif-kr text-lg font-bold leading-tight truncate max-w-full">
            {maskName ? '???' : person.name_title}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          {/* Header Row: Icon + Dynasty Order + Status Badges */}
          {hasHeaderContent ? (
            <div className="flex items-center justify-between gap-1.5 min-h-[20px]">
              <div className="flex items-center gap-1.5 min-w-0">
                {isMonarch ? (
                  <Crown
                    className={cn(
                      'h-4 w-4 shrink-0',
                      isDeposed
                        ? 'text-[#8C2F39] dark:text-[#C44D5A] -rotate-12'
                        : 'text-[#C59B27] dark:text-[#E0B84C]',
                    )}
                    fill={isPosthumous || isDeposed ? 'none' : 'currentColor'}
                  />
                ) : isConsort ? (
                  <Gem className="h-3.5 w-3.5 shrink-0 text-[#7A2E4D] dark:text-[#C77294]" />
                ) : null}

                {reign?.dynasty_order !== undefined ? (
                  <span className="inline-flex items-center rounded bg-[var(--accent-primary)]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                    {reign.dynasty_order}대
                  </span>
                ) : null}

                {isDeposed ? (
                  <span className="inline-flex items-center rounded bg-[#8C2F39]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[#8C2F39] dark:text-[#E8858F]">
                    폐위
                  </span>
                ) : isPosthumous ? (
                  <span className="inline-flex items-center rounded bg-[#C59B27]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#967213] dark:text-[#E0B84C]">
                    추존
                  </span>
                ) : null}

                {person.rank_badge ? (
                  <span className="inline-flex items-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                    {person.rank_badge}
                  </span>
                ) : null}

                {isIllegitimateRoyal ? (
                  <span className="inline-flex items-center rounded bg-slate-500/12 px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                    서
                  </span>
                ) : null}
              </div>

              {data.isReigningInTimeline ? (
                <span className="inline-flex items-center gap-0.5 rounded bg-[#C59B27] px-1.5 py-0.5 text-[10px] font-bold text-white">
                  재위
                </span>
              ) : null}
            </div>
          ) : null}

          {/* Title / Name */}
          {isEditing ? (
            <input
              ref={inputRef}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              onBlur={commitInlineEdit}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') {
                  commitInlineEdit();
                } else if (e.key === 'Escape') {
                  setDraftName(data.person.name_title);
                  setInlineEditPersonId(null);
                }
              }}
              className="nodrag w-full rounded border border-[var(--accent-primary)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-serif-kr text-sm font-bold text-[var(--text-primary)] outline-none"
            />
          ) : maskName ? (
            <div className="my-0.5 flex items-center justify-center rounded border border-dashed border-[var(--accent-secondary)] bg-[var(--bg-surface-muted)] py-1 font-serif-kr text-sm font-bold tracking-widest text-[var(--accent-secondary)]">
              ? ? ?
            </div>
          ) : (
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-baseline gap-1.5 min-w-0">
                <span className="font-serif-kr text-[15px] font-bold leading-snug tracking-tight truncate">
                  {person.name_title}
                </span>
                {person.name_given ? (
                  <span className="text-[11px] text-[var(--text-secondary)] truncate">
                    {person.name_given}
                  </span>
                ) : null}
              </div>
              {isRoyalMale ? (
                <span
                  title="남성 왕족"
                  className="shrink-0 text-[11px] font-bold text-[#1E3A5F]/75 dark:text-[#5887C6]"
                >
                  ♂
                </span>
              ) : isRoyalFemale ? (
                <span
                  title="여성 왕족"
                  className="shrink-0 text-[11px] font-bold text-[#B5536E] dark:text-[#DF88A1]"
                >
                  ♀
                </span>
              ) : null}
            </div>
          )}

          {/* Lifespan & Reign Years */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--text-secondary)]">
            <span>{formatLifespan(person)}</span>
            {reign ? (
              maskReign ? (
                <span className="rounded bg-[var(--bg-surface-muted)] px-1 font-semibold text-[var(--accent-secondary)]">
                  재위 ????~????
                </span>
              ) : (
                <span className="font-medium text-[var(--accent-primary)]">
                  {reign.status === 'POSTHUMOUS'
                    ? '추존'
                    : `재위 ${formatReignYears(reign)}`}
                </span>
              )
            ) : null}
          </div>

          {/* Bio Snippet (in Quiz mode if bio is unmasked or revealed, or subtle event badges) */}
          {isQuizActive && quiz.config.maskedFields.includes('bio') ? (
            maskBio ? (
              <div className="mt-1 rounded border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2 py-1 text-[11px] text-[var(--text-secondary)]">
                주요 업적: ? ? ?
              </div>
            ) : person.bio_memo ? (
              <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[var(--text-secondary)]">
                {person.bio_memo}
              </p>
            ) : null
          ) : events.length > 0 ? (
            <div className="mt-0.5 flex flex-wrap gap-1">
              {events.slice(0, 2).map((ev) => (
                <span
                  key={ev.event_id}
                  className="inline-block max-w-[90px] truncate rounded bg-[var(--bg-surface-muted)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]"
                >
                  #{ev.event_name}
                </span>
              ))}
              {events.length > 2 ? (
                <span className="text-[10px] text-[var(--text-secondary)]">
                  +{events.length - 2}
                </span>
              ) : null}
            </div>
          ) : null}

          {/* Quiz Interactive Controls */}
          {isQuizActive ? (
            <div
              className="nodrag nopan mt-1.5 border-t border-[var(--border-subtle)] pt-1.5"
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
            >
              {!isRevealed ? (
                quiz.config.inputMode === 'text' ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      submitQuizTextAnswer(id, quizInput);
                    }}
                    className="flex gap-1"
                  >
                    <input
                      value={quizInput}
                      onChange={(e) => setQuizInput(e.target.value)}
                      onKeyDown={(e) => e.stopPropagation()}
                      placeholder="정답 입력..."
                      className="nodrag nopan w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                    />
                    <button
                      type="submit"
                      className="shrink-0 rounded bg-[var(--accent-primary)] px-2 py-0.5 text-[10px] font-semibold text-white"
                    >
                      확인
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => revealQuizPerson(id)}
                    className="flex w-full items-center justify-center gap-1 rounded bg-[var(--accent-primary)]/10 py-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/20"
                  >
                    <Sparkles className="h-3 w-3" />
                    카드 클릭해 정답 확인
                  </button>
                )
              ) : (
                <div className="flex flex-col gap-1">
                  {textCorrect !== undefined && textCorrect !== null ? (
                    <div
                      className={cn(
                        'text-[10px] font-semibold',
                        textCorrect
                          ? 'text-[#C59B27] dark:text-[#E0B84C]'
                          : 'text-[#8C2F39] dark:text-[#C44D5A]',
                      )}
                    >
                      {textCorrect
                        ? `정답! (${quiz.textAnswers[id]})`
                        : `오답 (${quiz.textAnswers[id] || '미입력'})`}
                    </div>
                  ) : null}
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => gradeQuizPerson(id, 'MASTERED')}
                      className={cn(
                        'flex flex-1 items-center justify-center gap-1 rounded py-1 text-[10px] font-semibold transition-colors',
                        quizGrade === 'MASTERED'
                          ? 'bg-[#C59B27] text-white'
                          : 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)] hover:bg-[#C59B27]/20',
                      )}
                    >
                      <Check className="h-3 w-3" />
                      알고 있음
                    </button>
                    <button
                      type="button"
                      onClick={() => gradeQuizPerson(id, 'REVIEW_NEEDED')}
                      className={cn(
                        'flex flex-1 items-center justify-center gap-1 rounded py-1 text-[10px] font-semibold transition-colors',
                        quizGrade === 'REVIEW_NEEDED'
                          ? 'bg-[#8C2F39] text-white'
                          : 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)] hover:bg-[#8C2F39]/20',
                      )}
                    >
                      <RotateCcw className="h-3 w-3" />
                      다시 볼 것
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* Polygamy Spouse Group Collapse/Expand Pill */}
      {mode === 'editor' && data.spouseCount > 0 ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleSpouseGroupCollapse(id);
          }}
          title="배우자 및 소생 자녀 접기/펼치기"
          className={cn(
            'nodrag absolute -top-3 right-2 z-10 inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold shadow-sm transition-colors',
            data.hasAnyCollapsedUnion
              ? 'border-[var(--accent-secondary)] bg-[var(--accent-secondary)] text-white'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
          )}
        >
          {data.hasAnyCollapsedUnion ? (
            <ChevronRight className="h-3 w-3" />
          ) : (
            <ChevronDown className="h-3 w-3" />
          )}
          배우자 {data.spouseCount}명
        </button>
      ) : null}

      {/* Directional '+' Quick-Add Handles (Editor Mode only) */}
      {mode === 'editor' ? (
        <>
          {/* Top: Add Parent */}
          <button
            type="button"
            onClick={(e) => handleQuickAdd(e, 'parent')}
            title="선대(부모) 추가"
            className="nodrag absolute -top-3 left-1/2 -translate-x-1/2 z-20 flex h-5 w-5 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--accent-primary)] opacity-0 shadow-sm transition-all hover:scale-110 hover:bg-[var(--accent-primary)] hover:text-white group-hover:opacity-100"
          >
            <Plus className="h-3 w-3" />
          </button>

          {/* Bottom: Add Child Menu */}
          <div className="nodrag absolute -bottom-3 left-1/2 -translate-x-1/2 z-20">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setOpenMenu(openMenu === 'bottom' ? null : 'bottom');
              }}
              title="자녀 추가 (적자 / 서자 / 양자)"
              className={cn(
                'flex h-5 w-5 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--accent-primary)] shadow-sm transition-all hover:scale-110 hover:bg-[var(--accent-primary)] hover:text-white',
                selected || openMenu === 'bottom'
                  ? 'opacity-100'
                  : 'opacity-0 group-hover:opacity-100',
              )}
            >
              <Plus className="h-3 w-3" />
            </button>
            {openMenu === 'bottom' ? (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute left-1/2 top-6 z-50 w-36 -translate-x-1/2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-xl"
              >
                {CHILD_OPTIONS.map((opt) => (
                  <button
                    key={opt.kind}
                    type="button"
                    onClick={(e) => handleQuickAdd(e, opt.kind)}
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

          {/* Right: Add Spouse / Sibling Menu */}
          <div className="nodrag absolute top-1/2 -right-3 -translate-y-1/2 z-20">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setOpenMenu(openMenu === 'right' ? null : 'right');
              }}
              title="배우자 또는 형제 추가"
              className={cn(
                'flex h-5 w-5 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--accent-primary)] shadow-sm transition-all hover:scale-110 hover:bg-[var(--accent-primary)] hover:text-white',
                selected || openMenu === 'right'
                  ? 'opacity-100'
                  : 'opacity-0 group-hover:opacity-100',
              )}
            >
              <Plus className="h-3 w-3" />
            </button>
            {openMenu === 'right' ? (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute left-6 top-1/2 z-50 w-40 -translate-y-1/2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-xl"
              >
                {SPOUSE_OPTIONS.map((opt) => (
                  <button
                    key={opt.kind}
                    type="button"
                    onClick={(e) => handleQuickAdd(e, opt.kind)}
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

          {/* Left: Add Sibling */}
          <button
            type="button"
            onClick={(e) => handleQuickAdd(e, 'sibling')}
            title="동일 세대 형제 추가"
            className="nodrag absolute top-1/2 -left-3 -translate-y-1/2 z-20 flex h-5 w-5 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--accent-primary)] opacity-0 shadow-sm transition-all hover:scale-110 hover:bg-[var(--accent-primary)] hover:text-white group-hover:opacity-100"
          >
            <Plus className="h-3 w-3" />
          </button>
        </>
      ) : null}
    </div>
  );
}

export const PersonNode = React.memo(PersonNodeInner);
