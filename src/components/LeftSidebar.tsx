'use client';

import {
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  Filter,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { cn, formatYear, sortEventsByYear } from '@/lib/utils';
import { useSeonwonStore } from '@/store/useSeonwonStore';

export function LeftSidebar() {
  const mode = useSeonwonStore((s) => s.mode);
  const open = useSeonwonStore((s) => s.leftSidebarOpen);
  const setOpen = useSeonwonStore((s) => s.setLeftSidebarOpen);
  const data = useSeonwonStore((s) => s.data);
  const searchQuery = useSeonwonStore((s) => s.searchQuery);
  const setSearchQuery = useSeonwonStore((s) => s.setSearchQuery);
  const selectedEventId = useSeonwonStore((s) => s.selectedEventId);
  const setSelectedEventId = useSeonwonStore((s) => s.setSelectedEventId);
  const selectedPersonId = useSeonwonStore((s) => s.selectedPersonId);
  const requestFocusPerson = useSeonwonStore((s) => s.requestFocusPerson);
  const deleteEvents = useSeonwonStore((s) => s.deleteEvents);
  const clearAllEvents = useSeonwonStore((s) => s.clearAllEvents);

  const [manageEvents, setManageEvents] = useState(false);
  const [checkedEventIds, setCheckedEventIds] = useState<Set<string>>(
    () => new Set(),
  );

  const toggleCheckedEvent = (eventId: string) => {
    setCheckedEventIds((prev) => {
      const next = new Set(prev);
      if (next.has(eventId)) next.delete(eventId);
      else next.add(eventId);
      return next;
    });
  };

  const sortedEvents = useMemo(
    () => sortEventsByYear(data.events),
    [data.events],
  );

  const reignMap = useMemo(
    () => new Map(data.reigns.map((r) => [r.person_id, r])),
    [data.reigns],
  );

  const filteredPersons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const eventLinked = selectedEventId
      ? new Set(
          data.person_events
            .filter((pe) => pe.event_id === selectedEventId)
            .map((pe) => pe.person_id),
        )
      : null;

    return data.persons
      .filter((p) => {
        if (eventLinked && !eventLinked.has(p.person_id)) return false;
        if (!q) return true;
        return (
          p.name_title.toLowerCase().includes(q) ||
          (p.name_given?.toLowerCase().includes(q) ?? false) ||
          (p.bio_memo?.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        const ra = reignMap.get(a.person_id)?.dynasty_order ?? 999;
        const rb = reignMap.get(b.person_id)?.dynasty_order ?? 999;
        if (ra !== rb) return ra - rb;
        return (a.birth_year ?? 9999) - (b.birth_year ?? 9999);
      });
  }, [data.persons, data.person_events, reignMap, searchQuery, selectedEventId]);

  if (mode === 'quiz') {
    return null;
  }

  if (!open) {
    return (
      <div className="relative z-20 flex h-full w-10 shrink-0 flex-col items-center border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] py-3">
        <button
          type="button"
          onClick={() => setOpen(true)}
          title="좌측 탐색 패널 펼치기"
          className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <aside className="relative z-20 flex h-full w-[240px] shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      {/* Header + Search */}
      <div className="border-b border-[var(--border-subtle)] p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            계보 탐색
          </span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            title="탐색 패널 접기"
            className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="인물·묘호·업적 검색..."
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-1.5 pl-8 pr-7 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Historical Event Tag Filter & Bulk Delete */}
      {data.events.length > 0 ? (
        <div className="border-b border-[var(--border-subtle)] p-3">
          <div className="mb-2 flex items-center justify-between gap-1">
            <span className="flex items-center gap-1 text-[11px] font-semibold text-[var(--text-secondary)]">
              <Filter className="h-3 w-3" />
              사건 태그 ({sortedEvents.length})
            </span>
            <div className="flex items-center gap-2">
              {!manageEvents && selectedEventId ? (
                <button
                  type="button"
                  onClick={() => setSelectedEventId(null)}
                  className="text-[10px] font-medium text-[var(--accent-alert)] hover:underline"
                >
                  해제
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setManageEvents((v) => !v);
                  setCheckedEventIds(new Set());
                }}
                className={cn(
                  'inline-flex items-center gap-0.5 text-[10px] font-semibold transition-colors',
                  manageEvents
                    ? 'text-[var(--accent-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[#8C2F39]',
                )}
              >
                {manageEvents ? (
                  '완료'
                ) : (
                  <>
                    <Trash2 className="h-2.5 w-2.5" />
                    일괄 삭제
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex max-h-28 flex-wrap gap-1 overflow-y-auto pr-0.5">
            {sortedEvents.map((ev) => {
              const active = manageEvents
                ? checkedEventIds.has(ev.event_id)
                : selectedEventId === ev.event_id;
              return (
                <button
                  key={ev.event_id}
                  type="button"
                  title={
                    ev.event_year !== undefined
                      ? `${ev.event_name} (${formatYear(ev.event_year)})`
                      : ev.event_name
                  }
                  onClick={() => {
                    if (manageEvents) {
                      toggleCheckedEvent(ev.event_id);
                    } else {
                      setSelectedEventId(active ? null : ev.event_id);
                    }
                  }}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors',
                    manageEvents
                      ? active
                        ? 'border-[#8C2F39] bg-[#8C2F39] text-white'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] hover:border-[#8C2F39]/60'
                      : active
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                  )}
                >
                  {manageEvents && active ? (
                    <Check className="h-2.5 w-2.5" />
                  ) : null}
                  #{ev.event_name}
                </button>
              );
            })}
          </div>

          {manageEvents ? (
            <div className="mt-2.5 flex flex-col gap-1.5 border-t border-[var(--border-subtle)] pt-2">
              <div className="flex items-center justify-between text-[10px]">
                <button
                  type="button"
                  onClick={() => {
                    if (checkedEventIds.size === sortedEvents.length) {
                      setCheckedEventIds(new Set());
                    } else {
                      setCheckedEventIds(
                        new Set(sortedEvents.map((e) => e.event_id)),
                      );
                    }
                  }}
                  className="font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
                >
                  {checkedEventIds.size === sortedEvents.length
                    ? '전체 해제'
                    : '전체 선택'}
                </button>
                <span className="text-[var(--text-secondary)]">
                  {checkedEventIds.size}개 선택됨
                </span>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={checkedEventIds.size === 0}
                  onClick={() => {
                    deleteEvents([...checkedEventIds]);
                    setCheckedEventIds(new Set());
                    if (checkedEventIds.size === sortedEvents.length) {
                      setManageEvents(false);
                    }
                  }}
                  className="flex-1 rounded-md bg-[#8C2F39] py-1 text-[11px] font-semibold text-white hover:opacity-90 disabled:opacity-35"
                >
                  선택 삭제 ({checkedEventIds.size})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      window.confirm(
                        `모든 사건 태그(${sortedEvents.length}개)를 일괄 삭제할까요?`,
                      )
                    ) {
                      clearAllEvents();
                      setCheckedEventIds(new Set());
                      setManageEvents(false);
                    }
                  }}
                  className="rounded-md border border-[#8C2F39]/40 bg-[#8C2F39]/8 px-2 py-1 text-[11px] font-semibold text-[#8C2F39] hover:bg-[#8C2F39]/15"
                >
                  전체 삭제
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Outline List */}
      <div className="flex-1 overflow-y-auto p-2">
        <div className="px-1.5 pb-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
          인물 아웃라인 ({filteredPersons.length})
        </div>
        <div className="space-y-0.5">
          {filteredPersons.map((p) => {
            const reign = reignMap.get(p.person_id);
            const isSelected = selectedPersonId === p.person_id;
            return (
              <button
                key={p.person_id}
                type="button"
                onClick={() => requestFocusPerson(p.person_id)}
                className={cn(
                  'flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors',
                  isSelected
                    ? 'bg-[var(--accent-primary)]/12 font-semibold text-[var(--accent-primary)]'
                    : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]',
                )}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  {p.role_type === 'MONARCH' ? (
                    <Crown
                      className={cn(
                        'h-3.5 w-3.5 shrink-0',
                        reign?.status === 'DEPOSED'
                          ? 'text-[#8C2F39]'
                          : 'text-[#C59B27]',
                      )}
                    />
                  ) : (
                    <User className="h-3 w-3 shrink-0 text-[var(--text-secondary)]" />
                  )}
                  <span className="font-serif-kr truncate">{p.name_title}</span>
                </div>
                {reign?.dynasty_order !== undefined ? (
                  <span className="ml-1 shrink-0 rounded bg-[var(--bg-surface-muted)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                    {reign.dynasty_order}대
                  </span>
                ) : p.rank_badge ? (
                  <span className="ml-1 shrink-0 text-[10px] text-[var(--text-secondary)]">
                    {p.rank_badge}
                  </span>
                ) : null}
              </button>
            );
          })}
          {filteredPersons.length === 0 ? (
            <div className="px-2 py-6 text-center text-xs text-[var(--text-secondary)]">
              조건에 맞는 인물이 없습니다.
            </div>
          ) : null}
        </div>
      </div>
    </aside>
  );
}
