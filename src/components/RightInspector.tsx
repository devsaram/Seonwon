'use client';

import {
  Crown,
  Link2,
  Plus,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import { formatYear, sortEventsByYear } from '@/lib/utils';
import { useSeonwonStore } from '@/store/useSeonwonStore';
import type {
  LegitimacyType,
  ReignStatus,
  RelationType,
  RoleType,
  SuccessionType,
  UnionType,
} from '@/types/seonwon';

export function RightInspector() {
  const mode = useSeonwonStore((s) => s.mode);
  const data = useSeonwonStore((s) => s.data);
  const selectedPersonId = useSeonwonStore((s) => s.selectedPersonId);
  const selectedEdge = useSeonwonStore((s) => s.selectedEdge);

  const selectPerson = useSeonwonStore((s) => s.selectPerson);
  const selectEdge = useSeonwonStore((s) => s.selectEdge);
  const updatePerson = useSeonwonStore((s) => s.updatePerson);
  const deletePerson = useSeonwonStore((s) => s.deletePerson);
  const addRelative = useSeonwonStore((s) => s.addRelative);
  const upsertReign = useSeonwonStore((s) => s.upsertReign);
  const resetReignAutoOrder = useSeonwonStore((s) => s.resetReignAutoOrder);
  const resetReignAutoStartYear = useSeonwonStore(
    (s) => s.resetReignAutoStartYear,
  );
  const resetReignAutoEndYear = useSeonwonStore((s) => s.resetReignAutoEndYear);
  const removeReign = useSeonwonStore((s) => s.removeReign);
  const attachEventToPerson = useSeonwonStore((s) => s.attachEventToPerson);
  const createAndAttachEvent = useSeonwonStore((s) => s.createAndAttachEvent);
  const detachEventFromPerson = useSeonwonStore((s) => s.detachEventFromPerson);
  const updateUnion = useSeonwonStore((s) => s.updateUnion);
  const deleteUnion = useSeonwonStore((s) => s.deleteUnion);
  const connectExistingUnion = useSeonwonStore((s) => s.connectExistingUnion);
  const updateParentage = useSeonwonStore((s) => s.updateParentage);
  const deleteParentage = useSeonwonStore((s) => s.deleteParentage);

  const [newEventName, setNewEventName] = useState('');
  const [newEventYear, setNewEventYear] = useState('');
  const [existingSpouseId, setExistingSpouseId] = useState('');
  const [existingUnionType, setExistingUnionType] =
    useState<UnionType>('PRIMARY');
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (mode === 'quiz') return null;

  const person = selectedPersonId
    ? data.persons.find((p) => p.person_id === selectedPersonId)
    : undefined;

  if (!person && !selectedEdge) return null;

  // Edge Inspector
  if (selectedEdge && !person) {
    const union =
      selectedEdge.sourceKind === 'union'
        ? data.unions.find((u) => u.union_id === selectedEdge.sourceRecordId)
        : undefined;
    const parentage =
      selectedEdge.sourceKind === 'parentage'
        ? data.parentages.find(
            (pa) => pa.parentage_id === selectedEdge.sourceRecordId,
          )
        : undefined;
    const reign =
      selectedEdge.sourceKind === 'succession'
        ? data.reigns.find((r) => r.reign_id === selectedEdge.sourceRecordId)
        : undefined;

    const findName = (id: string) =>
      data.persons.find((p) => p.person_id === id)?.name_title ?? id;

    return (
      <aside className="relative z-20 flex h-full w-[320px] shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-[var(--accent-primary)]" />
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              관계선 속성 편집
            </h2>
          </div>
          <button
            type="button"
            onClick={() => selectEdge(null)}
            className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {union ? (
            <>
              <div className="rounded-lg bg-[var(--bg-surface-muted)] p-3">
                <div className="text-[11px] text-[var(--text-secondary)]">
                  혼인 연결
                </div>
                <div className="mt-1 font-serif-kr text-sm font-bold">
                  {findName(union.partner_a_id)} ↔ {findName(union.partner_b_id)}
                </div>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-[var(--text-secondary)]">
                  혼인 유형
                </span>
                <select
                  value={union.union_type}
                  onChange={(e) =>
                    updateUnion(union.union_id, {
                      union_type: e.target.value as UnionType,
                    })
                  }
                  className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs outline-none focus:border-[var(--accent-primary)]"
                >
                  <option value="PRIMARY">정실 혼인 (PRIMARY)</option>
                  <option value="SECONDARY">측실/후궁 혼인 (SECONDARY)</option>
                  <option value="DIVORCED">폐위/이혼 (DIVORCED)</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-[var(--text-secondary)]">
                  배치 순서 (order_index)
                </span>
                <input
                  type="number"
                  value={union.order_index}
                  onChange={(e) =>
                    updateUnion(union.union_id, {
                      order_index: Number(e.target.value) || 1,
                    })
                  }
                  className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs outline-none focus:border-[var(--accent-primary)]"
                />
              </label>

              <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
                <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  이 혼인(왕-배우자) 사이 자녀 추가
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      addRelative(
                        union.partner_a_id,
                        'child_legitimate',
                        union.union_id,
                      )
                    }
                    className="rounded border border-[var(--border-subtle)] px-2 py-1.5 text-left font-medium hover:bg-[var(--bg-surface-muted)]"
                  >
                    + 적자 추가
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addRelative(
                        union.partner_a_id,
                        'child_illegitimate',
                        union.union_id,
                      )
                    }
                    className="rounded border border-[var(--border-subtle)] px-2 py-1.5 text-left font-medium hover:bg-[var(--bg-surface-muted)]"
                  >
                    + 서자 추가
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => deleteUnion(union.union_id)}
                className="flex w-full items-center justify-center gap-1.5 rounded-md border border-[#8C2F39]/30 bg-[#8C2F39]/10 py-2 font-semibold text-[#8C2F39] hover:bg-[#8C2F39]/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                혼인 관계 삭제
              </button>
            </>
          ) : parentage ? (
            <>
              <div className="rounded-lg bg-[var(--bg-surface-muted)] p-3">
                <div className="text-[11px] text-[var(--text-secondary)]">
                  부모-자녀 출생/입양 관계
                </div>
                <div className="mt-1 font-serif-kr text-sm font-bold">
                  {findName(parentage.parent_id)} → {findName(parentage.child_id)}
                </div>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-[var(--text-secondary)]">
                  관계 성격
                </span>
                <select
                  value={parentage.relation_type}
                  onChange={(e) =>
                    updateParentage(parentage.parentage_id, {
                      relation_type: e.target.value as RelationType,
                    })
                  }
                  className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs outline-none focus:border-[var(--accent-primary)]"
                >
                  <option value="BIOLOGICAL">친자 (BIOLOGICAL)</option>
                  <option value="ADOPTIVE">양자/입양 (ADOPTIVE)</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-[var(--text-secondary)]">
                  적서 구분
                </span>
                <select
                  value={parentage.legitimacy}
                  onChange={(e) =>
                    updateParentage(parentage.parentage_id, {
                      legitimacy: e.target.value as LegitimacyType,
                    })
                  }
                  className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs outline-none focus:border-[var(--accent-primary)]"
                >
                  <option value="LEGITIMATE">적자 (LEGITIMATE)</option>
                  <option value="ILLEGITIMATE">서자 (ILLEGITIMATE)</option>
                  <option value="NONE">해당 없음 (NONE)</option>
                </select>
              </label>

              {(() => {
                const parentUnions = data.unions
                  .filter(
                    (u) =>
                      u.partner_a_id === parentage.parent_id ||
                      u.partner_b_id === parentage.parent_id,
                  )
                  .sort((a, b) => a.order_index - b.order_index);
                if (parentUnions.length === 0) return null;
                return (
                  <label className="block space-y-1">
                    <span className="font-semibold text-[var(--text-secondary)]">
                      소생 혼인 (왕-배우자 연결)
                    </span>
                    <select
                      value={parentage.union_id ?? ''}
                      onChange={(e) =>
                        updateParentage(parentage.parentage_id, {
                          union_id: e.target.value || undefined,
                        })
                      }
                      className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs outline-none focus:border-[var(--accent-primary)]"
                    >
                      <option value="">지정 안 함 (부모 단독 연결)</option>
                      {parentUnions.map((u) => {
                        const spouseId =
                          u.partner_a_id === parentage.parent_id
                            ? u.partner_b_id
                            : u.partner_a_id;
                        const tag =
                          u.union_type === 'PRIMARY'
                            ? '정실'
                            : u.union_type === 'DIVORCED'
                              ? '폐비'
                              : '후궁';
                        return (
                          <option key={u.union_id} value={u.union_id}>
                            {findName(spouseId)} ({tag})
                          </option>
                        );
                      })}
                    </select>
                  </label>
                );
              })()}

              <button
                type="button"
                onClick={() => deleteParentage(parentage.parentage_id)}
                className="flex w-full items-center justify-center gap-1.5 rounded-md border border-[#8C2F39]/30 bg-[#8C2F39]/10 py-2 font-semibold text-[#8C2F39] hover:bg-[#8C2F39]/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                혈연/입양 관계 삭제
              </button>
            </>
          ) : reign ? (
            <div className="space-y-3">
              <div className="rounded-lg bg-[var(--bg-surface-muted)] p-3">
                <div className="text-[11px] text-[var(--text-secondary)]">
                  왕위 계승 연결
                </div>
                <div className="mt-1 font-serif-kr text-sm font-bold">
                  {reign.dynasty_order}대 {findName(reign.person_id)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => selectPerson(reign.person_id)}
                className="w-full rounded-md bg-[var(--accent-primary)] py-2 font-semibold text-white"
              >
                군주 상세 정보 편집하기
              </button>
            </div>
          ) : null}
        </div>
      </aside>
    );
  }

  if (!person) return null;

  const reign = data.reigns.find((r) => r.person_id === person.person_id);
  const linkedEventIds = new Set(
    data.person_events
      .filter((pe) => pe.person_id === person.person_id)
      .map((pe) => pe.event_id),
  );
  const sortedEvents = sortEventsByYear(data.events);
  const linkedEvents = sortedEvents.filter((ev) => linkedEventIds.has(ev.event_id));
  const unlinkedEvents = sortedEvents.filter((ev) => !linkedEventIds.has(ev.event_id));

  return (
    <aside className="relative z-20 flex h-full w-[320px] shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            인물 속성 인스펙터
          </div>
          <h2 className="font-serif-kr truncate text-base font-bold text-[var(--text-primary)]">
            {person.name_title}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => {
            setConfirmDelete(false);
            selectPerson(null);
          }}
          className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
        {/* Basic Info */}
        <section className="space-y-2.5">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            기본 정보
          </h3>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--text-secondary)]">
                묘호 / 시호 / 작호
              </span>
              <input
                value={person.name_title}
                onChange={(e) =>
                  updatePerson(person.person_id, { name_title: e.target.value })
                }
                className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-serif-kr font-semibold outline-none focus:border-[var(--accent-primary)]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--text-secondary)]">
                본명 / 휘 (諱)
              </span>
              <input
                value={person.name_given ?? ''}
                onChange={(e) =>
                  updatePerson(person.person_id, { name_given: e.target.value })
                }
                placeholder="예: 이도"
                className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 outline-none focus:border-[var(--accent-primary)]"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--text-secondary)]">
                신분 / 역할
              </span>
              <select
                value={person.role_type}
                onChange={(e) =>
                  updatePerson(person.person_id, {
                    role_type: e.target.value as RoleType,
                  })
                }
                className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5 outline-none focus:border-[var(--accent-primary)]"
              >
                <option value="MONARCH">왕 / 군주 (MONARCH)</option>
                <option value="CONSORT">왕비 / 정실 (CONSORT)</option>
                <option value="CONCUBINE">후궁 / 측실 (CONCUBINE)</option>
                <option value="ROYAL">왕족 / 종친 (ROYAL)</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-[var(--text-secondary)]">
                품계 / 배지
              </span>
              <input
                value={person.rank_badge ?? ''}
                onChange={(e) =>
                  updatePerson(person.person_id, {
                    rank_badge: e.target.value || undefined,
                  })
                }
                placeholder="예: 희빈, 세자"
                className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 outline-none focus:border-[var(--accent-primary)]"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--text-secondary)]">
                출생년
              </span>
              <input
                type="number"
                value={person.birth_year ?? ''}
                onChange={(e) =>
                  updatePerson(person.person_id, {
                    birth_year:
                      e.target.value === '' ? undefined : Number(e.target.value),
                  })
                }
                placeholder="1397"
                className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5 outline-none focus:border-[var(--accent-primary)]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--text-secondary)]">
                사망년
              </span>
              <input
                type="number"
                value={person.death_year ?? ''}
                onChange={(e) =>
                  updatePerson(person.person_id, {
                    death_year:
                      e.target.value === '' ? undefined : Number(e.target.value),
                  })
                }
                placeholder="1450"
                className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5 outline-none focus:border-[var(--accent-primary)]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--text-secondary)]">
                성별
              </span>
              <select
                value={person.gender}
                onChange={(e) =>
                  updatePerson(person.person_id, {
                    gender: e.target.value as 'M' | 'F' | 'UNKNOWN',
                  })
                }
                className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-1.5 outline-none focus:border-[var(--accent-primary)]"
              >
                <option value="M">남 (M)</option>
                <option value="F">여 (F)</option>
                <option value="UNKNOWN">미상</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] text-[var(--text-secondary)]">
              생몰년 표기 (선택)
            </span>
            <input
              value={person.date_display ?? ''}
              onChange={(e) =>
                updatePerson(person.person_id, {
                  date_display: e.target.value || undefined,
                })
              }
              placeholder="비우면 출생~사망년 자동 표시"
              className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 outline-none focus:border-[var(--accent-primary)]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] text-[var(--text-secondary)]">
              주요 업적 및 학습 메모
            </span>
            <textarea
              rows={3}
              value={person.bio_memo ?? ''}
              onChange={(e) =>
                updatePerson(person.person_id, { bio_memo: e.target.value })
              }
              placeholder="업적, 역사적 의의, 핵심 키워드..."
              className="w-full resize-y rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 leading-relaxed outline-none focus:border-[var(--accent-primary)]"
            />
          </label>
        </section>

        {/* Reign Section */}
        <section className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              <Crown className="h-3.5 w-3.5 text-[#C59B27]" />
              재위 이력 (Reign)
            </h3>
            {reign ? (
              <button
                type="button"
                onClick={() => removeReign(person.person_id)}
                className="text-[11px] text-[#8C2F39] hover:underline"
              >
                재위 삭제
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  upsertReign(person.person_id, {
                    status: 'NORMAL',
                    succession_type: 'DIRECT',
                  })
                }
                className="inline-flex items-center gap-1 rounded bg-[var(--accent-primary)]/10 px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-primary)]"
              >
                <Plus className="h-3 w-3" />
                재위 추가
              </button>
            )}
          </div>

          {reign ? (
            <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 p-2.5">
              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-1">
                  <span className="flex items-center justify-between text-[10px] text-[var(--text-secondary)]">
                    <span>왕조 대수</span>
                    {reign.is_manual_order ? (
                      <button
                        type="button"
                        onClick={() => resetReignAutoOrder(person.person_id)}
                        title="임의 지정 해제 후 자동 대수로 복원"
                        className="text-[9px] font-semibold text-[var(--accent-primary)] hover:underline"
                      >
                        자동 복원
                      </button>
                    ) : (
                      <span className="text-[9px] text-[var(--accent-adoptive)]">
                        자동
                      </span>
                    )}
                  </span>
                  <input
                    type="number"
                    value={reign.dynasty_order ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '') {
                        resetReignAutoOrder(person.person_id);
                      } else {
                        upsertReign(person.person_id, {
                          dynasty_order: Number(val),
                          is_manual_order: true,
                        });
                      }
                    }}
                    placeholder={
                      reign.status === 'POSTHUMOUS' ? '추존' : '자동'
                    }
                    className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 outline-none"
                  />
                </label>
                <label className="space-y-1">
                  <span className="flex items-center justify-between text-[10px] text-[var(--text-secondary)]">
                    <span>즉위년</span>
                    {reign.is_manual_start_year ? (
                      <button
                        type="button"
                        onClick={() =>
                          resetReignAutoStartYear(person.person_id)
                        }
                        title="선대왕 퇴위/승하년으로 자동 복원"
                        className="text-[9px] font-semibold text-[var(--accent-primary)] hover:underline"
                      >
                        자동
                      </button>
                    ) : (
                      <span className="text-[9px] text-[var(--accent-adoptive)]">
                        자동
                      </span>
                    )}
                  </span>
                  <input
                    type="number"
                    value={reign.start_year ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '') {
                        resetReignAutoStartYear(person.person_id);
                      } else {
                        upsertReign(person.person_id, {
                          start_year: Number(val),
                          is_manual_start_year: true,
                        });
                      }
                    }}
                    placeholder="선대 퇴위"
                    className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 outline-none"
                  />
                </label>
                <label className="space-y-1">
                  <span className="flex items-center justify-between text-[10px] text-[var(--text-secondary)]">
                    <span>퇴위/승하년</span>
                    {reign.is_manual_end_year ? (
                      <button
                        type="button"
                        onClick={() => resetReignAutoEndYear(person.person_id)}
                        title="사망년으로 자동 복원"
                        className="text-[9px] font-semibold text-[var(--accent-primary)] hover:underline"
                      >
                        자동
                      </button>
                    ) : (
                      <span className="text-[9px] text-[var(--accent-adoptive)]">
                        자동
                      </span>
                    )}
                  </span>
                  <input
                    type="number"
                    value={reign.end_year ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '') {
                        resetReignAutoEndYear(person.person_id);
                      } else {
                        upsertReign(person.person_id, {
                          end_year: Number(val),
                          is_manual_end_year: true,
                        });
                      }
                    }}
                    placeholder="사망년"
                    className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[10px] text-[var(--text-secondary)]">
                    재위 상태
                  </span>
                  <select
                    value={reign.status}
                    onChange={(e) =>
                      upsertReign(person.person_id, {
                        status: e.target.value as ReignStatus,
                      })
                    }
                    className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-1 outline-none"
                  >
                    <option value="NORMAL">정상 (NORMAL)</option>
                    <option value="DEPOSED">폐위 (DEPOSED)</option>
                    <option value="POSTHUMOUS">추존 (POSTHUMOUS)</option>
                    <option value="ABDICATED">선위/양위 (ABDICATED)</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] text-[var(--text-secondary)]">
                    계승 방식
                  </span>
                  <select
                    value={reign.succession_type}
                    onChange={(e) =>
                      upsertReign(person.person_id, {
                        succession_type: e.target.value as SuccessionType,
                      })
                    }
                    className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-1 outline-none"
                  >
                    <option value="DIRECT">직계 (DIRECT)</option>
                    <option value="BROTHER">형제 (BROTHER)</option>
                    <option value="COLLATERAL">방계 (COLLATERAL)</option>
                    <option value="COUP">반정/역성 (COUP)</option>
                  </select>
                </label>
              </div>
            </div>
          ) : null}
        </section>

        {/* Events Section */}
        <section className="space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            관련 역사 사건 태그
          </h3>

          <div className="flex flex-wrap gap-1.5">
            {linkedEvents.map((ev) => (
              <span
                key={ev.event_id}
                className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-primary)]/12 px-2.5 py-1 text-[11px] font-medium text-[var(--accent-primary)]"
              >
                #{ev.event_name}
                {ev.event_year !== undefined ? ` (${formatYear(ev.event_year)})` : ''}
                <button
                  type="button"
                  onClick={() =>
                    detachEventFromPerson(person.person_id, ev.event_id)
                  }
                  className="hover:text-[#8C2F39]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            {linkedEvents.length === 0 ? (
              <span className="text-[11px] text-[var(--text-secondary)]">
                연결된 사건이 없습니다.
              </span>
            ) : null}
          </div>

          {unlinkedEvents.length > 0 ? (
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) {
                  attachEventToPerson(person.person_id, e.target.value);
                }
              }}
              className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5 text-xs outline-none"
            >
              <option value="">기존 사건 태그 추가 선택...</option>
              {unlinkedEvents.map((ev) => (
                <option key={ev.event_id} value={ev.event_id}>
                  #{ev.event_name}
                  {ev.event_year !== undefined ? ` (${formatYear(ev.event_year)})` : ''}
                </option>
              ))}
            </select>
          ) : null}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newEventName.trim()) return;
              createAndAttachEvent(
                person.person_id,
                newEventName,
                newEventYear ? Number(newEventYear) : undefined,
              );
              setNewEventName('');
              setNewEventYear('');
            }}
            className="flex gap-1.5"
          >
            <input
              value={newEventName}
              onChange={(e) => setNewEventName(e.target.value)}
              placeholder="새 사건명 (예: 기축옥사)"
              className="flex-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 outline-none focus:border-[var(--accent-primary)]"
            />
            <input
              type="number"
              value={newEventYear}
              onChange={(e) => setNewEventYear(e.target.value)}
              placeholder="연도"
              className="w-16 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 outline-none focus:border-[var(--accent-primary)]"
            />
            <button
              type="submit"
              className="rounded-md bg-[var(--bg-surface-muted)] px-2.5 py-1 font-semibold text-[var(--text-primary)] hover:bg-[var(--accent-primary)] hover:text-white"
            >
              추가
            </button>
          </form>
        </section>

        {/* Spouses / Multiple Primary Consorts Management */}
        <section className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              배우자 / 혼인 목록 (복수 정실 가능)
            </h3>
          </div>
          {(() => {
            const personUnions = data.unions
              .filter(
                (u) =>
                  u.partner_a_id === person.person_id ||
                  u.partner_b_id === person.person_id,
              )
              .sort((a, b) => a.order_index - b.order_index);
            return (
              <div className="space-y-1.5">
                {personUnions.map((u) => {
                  const spouseId =
                    u.partner_a_id === person.person_id
                      ? u.partner_b_id
                      : u.partner_a_id;
                  const spouse = data.persons.find(
                    (p) => p.person_id === spouseId,
                  );
                  return (
                    <div
                      key={u.union_id}
                      className="flex items-center justify-between gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 px-2.5 py-1.5"
                    >
                      <button
                        type="button"
                        onClick={() => selectPerson(spouseId)}
                        className="font-serif-kr font-semibold text-[var(--text-primary)] truncate hover:underline"
                      >
                        {spouse?.name_title ?? spouseId}
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <select
                          value={u.union_type}
                          onChange={(e) =>
                            updateUnion(u.union_id, {
                              union_type: e.target.value as UnionType,
                            })
                          }
                          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1 py-0.5 text-[10px] outline-none"
                        >
                          <option value="PRIMARY">정실</option>
                          <option value="SECONDARY">후궁</option>
                          <option value="DIVORCED">폐비</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            addRelative(
                              person.person_id,
                              u.union_type === 'SECONDARY'
                                ? 'child_illegitimate'
                                : 'child_legitimate',
                              u.union_id,
                            )
                          }
                          title="이 배우자 소생 자녀 추가"
                          className="rounded bg-[var(--accent-primary)]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-white"
                        >
                          +자녀
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteUnion(u.union_id)}
                          title="혼인 연결 해제"
                          className="rounded p-0.5 text-[var(--text-secondary)] hover:bg-[#8C2F39]/12 hover:text-[#8C2F39]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
                {personUnions.length === 0 ? (
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    연결된 배우자가 없습니다.
                  </p>
                ) : null}

                {/* Connect with an existing person node */}
                {(() => {
                  const linkedSpouseIds = new Set(
                    personUnions.map((u) =>
                      u.partner_a_id === person.person_id
                        ? u.partner_b_id
                        : u.partner_a_id,
                    ),
                  );
                  const candidates = data.persons
                    .filter(
                      (p) =>
                        p.person_id !== person.person_id &&
                        !linkedSpouseIds.has(p.person_id),
                    )
                    .sort((a, b) =>
                      a.name_title.localeCompare(b.name_title, 'ko-KR'),
                    );

                  if (candidates.length === 0) return null;

                  return (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!existingSpouseId) return;
                        connectExistingUnion(
                          person.person_id,
                          existingSpouseId,
                          existingUnionType,
                        );
                        setExistingSpouseId('');
                      }}
                      className="space-y-1.5 rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2"
                    >
                      <div className="text-[10px] font-semibold text-[var(--text-secondary)]">
                        기존 노드와 혼인 연결
                      </div>
                      <div className="flex gap-1.5">
                        <select
                          value={existingSpouseId}
                          onChange={(e) => setExistingSpouseId(e.target.value)}
                          className="min-w-0 flex-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] outline-none focus:border-[var(--accent-primary)]"
                        >
                          <option value="">기존 인물 선택...</option>
                          {candidates.map((c) => (
                            <option key={c.person_id} value={c.person_id}>
                              {c.name_title}
                              {c.name_given ? ` (${c.name_given})` : ''}
                            </option>
                          ))}
                        </select>
                        <select
                          value={existingUnionType}
                          onChange={(e) =>
                            setExistingUnionType(e.target.value as UnionType)
                          }
                          className="w-16 shrink-0 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1 py-1 text-[11px] outline-none"
                        >
                          <option value="PRIMARY">정실</option>
                          <option value="SECONDARY">후궁</option>
                          <option value="DIVORCED">폐비</option>
                        </select>
                        <button
                          type="submit"
                          disabled={!existingSpouseId}
                          className="shrink-0 rounded bg-[var(--accent-primary)] px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-90 disabled:opacity-40"
                        >
                          연결
                        </button>
                      </div>
                    </form>
                  );
                })()}

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => addRelative(person.person_id, 'spouse_primary')}
                    className="rounded border border-[#6D2E46]/40 bg-[#6D2E46]/8 px-2 py-1.5 text-left font-medium text-[#6D2E46] dark:text-[#C77294] hover:bg-[#6D2E46]/15"
                  >
                    + 정실(계비) 추가
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addRelative(person.person_id, 'spouse_secondary')
                    }
                    className="rounded border border-[var(--border-subtle)] px-2 py-1.5 text-left font-medium hover:bg-[var(--bg-surface-muted)]"
                  >
                    + 후궁(측실) 추가
                  </button>
                </div>
              </div>
            );
          })()}
        </section>

        {/* Quick-add Relatives */}
        <section className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
          <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            <UserPlus className="h-3.5 w-3.5" />
            관계 인물 빠른 추가
          </h3>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => addRelative(person.person_id, 'child_legitimate')}
              className="rounded border border-[var(--border-subtle)] px-2 py-1.5 text-left hover:bg-[var(--bg-surface-muted)]"
            >
              + 적자 추가
            </button>
            <button
              type="button"
              onClick={() => addRelative(person.person_id, 'child_illegitimate')}
              className="rounded border border-[var(--border-subtle)] px-2 py-1.5 text-left hover:bg-[var(--bg-surface-muted)]"
            >
              + 서자 추가
            </button>
            <button
              type="button"
              onClick={() => addRelative(person.person_id, 'child_adoptive')}
              className="rounded border border-[var(--border-subtle)] px-2 py-1.5 text-left hover:bg-[var(--bg-surface-muted)]"
            >
              + 양자 입양
            </button>
            <button
              type="button"
              onClick={() => addRelative(person.person_id, 'spouse_primary')}
              className="rounded border border-[var(--border-subtle)] px-2 py-1.5 text-left hover:bg-[var(--bg-surface-muted)]"
            >
              + 정실 배우자
            </button>
            <button
              type="button"
              onClick={() => addRelative(person.person_id, 'spouse_secondary')}
              className="rounded border border-[var(--border-subtle)] px-2 py-1.5 text-left hover:bg-[var(--bg-surface-muted)]"
            >
              + 후궁(측실)
            </button>
            <button
              type="button"
              onClick={() => addRelative(person.person_id, 'sibling')}
              className="rounded border border-[var(--border-subtle)] px-2 py-1.5 text-left hover:bg-[var(--bg-surface-muted)]"
            >
              + 형제·자매
            </button>
          </div>
        </section>

        {/* Delete Person */}
        <section className="border-t border-[var(--border-subtle)] pt-4">
          {confirmDelete ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmDelete(false);
                  deletePerson(person.person_id);
                }}
                className="flex-1 rounded-md bg-[#8C2F39] py-2 font-semibold text-white"
              >
                삭제 확인
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="flex-1 rounded-md border border-[var(--border-subtle)] py-2 font-semibold"
              >
                취소
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-md border border-[#8C2F39]/30 bg-[#8C2F39]/8 py-2 font-semibold text-[#8C2F39] hover:bg-[#8C2F39]/15"
            >
              <Trash2 className="h-3.5 w-3.5" />
              인물 카드 삭제
            </button>
          )}
        </section>
      </div>
    </aside>
  );
}
