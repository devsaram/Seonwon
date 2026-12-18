'use client';

import { GraduationCap, Play, X } from 'lucide-react';
import React, { useState } from 'react';
import { cn, formatYear, sortEventsByYear } from '@/lib/utils';
import { useSeonwonStore } from '@/store/useSeonwonStore';
import type {
  QuizInputMode,
  QuizMaskField,
  QuizScope,
} from '@/types/seonwon';

const MASK_OPTIONS: { id: QuizMaskField; label: string; desc: string }[] = [
  { id: 'name', label: '이름 / 묘호', desc: '예: 태조, 세종, 희빈 장씨' },
  { id: 'reign', label: '재위 기간', desc: '예: 1418 ~ 1450' },
  { id: 'bio', label: '주요 업적', desc: '예: 훈민정음 창제, 탕평책' },
];

export function QuizSetupModal() {
  const open = useSeonwonStore((s) => s.quizSetupOpen);
  const data = useSeonwonStore((s) => s.data);
  const quiz = useSeonwonStore((s) => s.quiz);
  const startQuiz = useSeonwonStore((s) => s.startQuiz);
  const exitQuiz = useSeonwonStore((s) => s.exitQuiz);
  const setQuizSetupOpen = useSeonwonStore((s) => s.setQuizSetupOpen);

  const sortedEvents = sortEventsByYear(data.events);

  const [maskedFields, setMaskedFields] = useState<QuizMaskField[]>(
    quiz.config.maskedFields.length > 0 ? quiz.config.maskedFields : ['name'],
  );
  const [scope, setScope] = useState<QuizScope>(quiz.config.scope);
  const [eventId, setEventId] = useState<string>(
    quiz.config.eventId ?? sortedEvents[0]?.event_id ?? '',
  );
  const [inputMode, setInputMode] = useState<QuizInputMode>(
    quiz.config.inputMode,
  );

  if (!open) return null;

  const toggleField = (field: QuizMaskField) => {
    setMaskedFields((prev) => {
      if (prev.includes(field)) {
        return prev.length > 1 ? prev.filter((f) => f !== field) : prev;
      }
      return [...prev, field];
    });
  };

  const handleClose = () => {
    if (quiz.active) {
      setQuizSetupOpen(false);
    } else {
      exitQuiz();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#C59B27]/15 text-[#C59B27]">
              <GraduationCap className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-serif-kr text-base font-bold text-[var(--text-primary)]">
                블라인드 퀴즈 설정
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                가릴 정보와 출제 범위를 선택해 계보 흐름을 암기하세요.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 text-xs">
          {/* Masked Fields */}
          <div className="space-y-2">
            <div className="font-bold text-[var(--text-primary)]">
              가릴 항목 (복수 선택)
            </div>
            <div className="space-y-1.5">
              {MASK_OPTIONS.map((opt) => {
                const checked = maskedFields.includes(opt.id);
                return (
                  <label
                    key={opt.id}
                    className={cn(
                      'flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 transition-colors',
                      checked
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/8'
                        : 'border-[var(--border-subtle)] hover:bg-[var(--bg-surface-muted)]',
                    )}
                  >
                    <div>
                      <div className="font-semibold text-[var(--text-primary)]">
                        {opt.label}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        {opt.desc}
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleField(opt.id)}
                      className="h-4 w-4 accent-[var(--accent-primary)]"
                    />
                  </label>
                );
              })}
            </div>
          </div>

          {/* Scope */}
          <div className="space-y-2">
            <div className="font-bold text-[var(--text-primary)]">출제 범위</div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'monarchs', label: '군주만' },
                  { id: 'all', label: '전체 인물' },
                  { id: 'event', label: '사건 태그별' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.id === 'event' && data.events.length === 0}
                  onClick={() => setScope(item.id)}
                  className={cn(
                    'rounded-lg border py-2 font-semibold transition-colors disabled:opacity-40',
                    scope === item.id
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[var(--text-primary)]',
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
            {scope === 'event' && data.events.length > 0 ? (
              <select
                value={eventId}
                onChange={(e) => setEventId(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs outline-none focus:border-[var(--accent-primary)]"
              >
                {sortedEvents.map((ev) => (
                  <option key={ev.event_id} value={ev.event_id}>
                    #{ev.event_name}
                    {ev.event_year !== undefined ? ` (${formatYear(ev.event_year)})` : ''}
                  </option>
                ))}
              </select>
            ) : null}
          </div>

          {/* Input Mode */}
          <div className="space-y-2">
            <div className="font-bold text-[var(--text-primary)]">풀이 방식</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setInputMode('flashcard')}
                className={cn(
                  'rounded-lg border p-2.5 text-left transition-colors',
                  inputMode === 'flashcard'
                    ? 'border-[var(--accent-secondary)] bg-[var(--accent-secondary)]/12'
                    : 'border-[var(--border-subtle)]',
                )}
              >
                <div className="font-semibold text-[var(--text-primary)]">
                  플래시카드 클릭 확인
                </div>
                <div className="mt-0.5 text-[10px] text-[var(--text-secondary)]">
                  카드를 클릭해 정답을 확인하고 자가 평가
                </div>
              </button>
              <button
                type="button"
                onClick={() => setInputMode('text')}
                className={cn(
                  'rounded-lg border p-2.5 text-left transition-colors',
                  inputMode === 'text'
                    ? 'border-[var(--accent-secondary)] bg-[var(--accent-secondary)]/12'
                    : 'border-[var(--border-subtle)]',
                )}
              >
                <div className="font-semibold text-[var(--text-primary)]">
                  주관식 텍스트 입력
                </div>
                <div className="mt-0.5 text-[10px] text-[var(--text-secondary)]">
                  카드 입력창에 묘호·휘를 직접 입력해 채점
                </div>
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] px-5 py-3.5">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
          >
            취소
          </button>
          <button
            type="button"
            onClick={() =>
              startQuiz({
                maskedFields,
                scope,
                eventId: scope === 'event' ? eventId : undefined,
                inputMode,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
          >
            <Play className="h-3.5 w-3.5" />
            퀴즈 시작하기
          </button>
        </div>
      </div>
    </div>
  );
}
