'use client';

import { Award, CheckCircle2, RotateCcw, X } from 'lucide-react';
import React from 'react';
import { useSeonwonStore } from '@/store/useSeonwonStore';

export function QuizSummaryModal() {
  const quiz = useSeonwonStore((s) => s.quiz);
  const data = useSeonwonStore((s) => s.data);
  const retryReviewNeeded = useSeonwonStore((s) => s.retryReviewNeeded);
  const exitQuiz = useSeonwonStore((s) => s.exitQuiz);

  if (!quiz.active || !quiz.showSummary) return null;

  const personMap = new Map(data.persons.map((p) => [p.person_id, p]));
  const mastered = quiz.targetPersonIds.filter(
    (id) => quiz.grades[id] === 'MASTERED',
  );
  const reviewNeeded = quiz.targetPersonIds.filter(
    (id) => quiz.grades[id] !== 'MASTERED',
  );
  const scorePercent =
    quiz.targetPersonIds.length > 0
      ? Math.round((mastered.length / quiz.targetPersonIds.length) * 100)
      : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-[#C59B27]" />
            <h2 className="font-serif-kr text-base font-bold text-[var(--text-primary)]">
              블라인드 퀴즈 결과 요약
            </h2>
          </div>
          <button
            type="button"
            onClick={exitQuiz}
            className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3">
              <div className="text-[11px] text-[var(--text-secondary)]">
                정답률
              </div>
              <div className="mt-1 font-serif-kr text-2xl font-bold text-[var(--accent-primary)]">
                {scorePercent}%
              </div>
            </div>
            <div className="rounded-xl border border-[#C59B27]/30 bg-[#C59B27]/10 p-3">
              <div className="text-[11px] text-[#9A7612] dark:text-[#E0B84C]">
                알고 있음
              </div>
              <div className="mt-1 font-serif-kr text-2xl font-bold text-[#9A7612] dark:text-[#E0B84C]">
                {mastered.length}
              </div>
            </div>
            <div className="rounded-xl border border-[#8C2F39]/30 bg-[#8C2F39]/10 p-3">
              <div className="text-[11px] text-[#8C2F39] dark:text-[#E8858F]">
                다시 볼 것 / 미확인
              </div>
              <div className="mt-1 font-serif-kr text-2xl font-bold text-[#8C2F39] dark:text-[#E8858F]">
                {reviewNeeded.length}
              </div>
            </div>
          </div>

          {reviewNeeded.length > 0 ? (
            <div className="space-y-2">
              <div className="text-xs font-bold text-[var(--text-primary)]">
                복습이 필요한 인물 ({reviewNeeded.length}명)
              </div>
              <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5">
                {reviewNeeded.map((id) => {
                  const p = personMap.get(id);
                  if (!p) return null;
                  return (
                    <span
                      key={id}
                      className="rounded-md border border-[#8C2F39]/30 bg-[#8C2F39]/8 px-2 py-1 font-serif-kr text-xs font-semibold text-[#8C2F39] dark:text-[#E8858F]"
                    >
                      {p.name_title}
                    </span>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-[#C59B27]/40 bg-[#C59B27]/10 p-3 text-xs font-semibold text-[#9A7612] dark:text-[#E0B84C]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              출제된 모든 인물을 완벽하게 숙지했습니다!
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] px-5 py-3.5">
          <button
            type="button"
            onClick={exitQuiz}
            className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
          >
            에디터로 돌아가기
          </button>
          {reviewNeeded.length > 0 ? (
            <button
              type="button"
              onClick={retryReviewNeeded}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#8C2F39] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              다시 볼 것만 재시험 ({reviewNeeded.length}명)
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
