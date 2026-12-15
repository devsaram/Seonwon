'use client';

import { Crown, Pause, Play, RotateCcw } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { formatYear, isPersonAliveOrReigning } from '@/lib/utils';
import { useSeonwonStore } from '@/store/useSeonwonStore';

export function TimelineBar() {
  const timelineOpen = useSeonwonStore((s) => s.timelineOpen);
  const timelineYear = useSeonwonStore((s) => s.timelineYear);
  const setTimelineYear = useSeonwonStore((s) => s.setTimelineYear);
  const data = useSeonwonStore((s) => s.data);

  const [playing, setPlaying] = useState(false);

  const { minYear, maxYear } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const p of data.persons) {
      if (p.birth_year !== undefined) min = Math.min(min, p.birth_year);
      if (p.death_year !== undefined) max = Math.max(max, p.death_year);
    }
    for (const r of data.reigns) {
      if (r.start_year !== undefined) min = Math.min(min, r.start_year);
      if (r.end_year !== undefined) max = Math.max(max, r.end_year);
    }
    if (!Number.isFinite(min) || !Number.isFinite(max)) {
      return { minYear: 1350, maxYear: 1926 };
    }
    return { minYear: min, maxYear: max };
  }, [data.persons, data.reigns]);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      const current = useSeonwonStore.getState().timelineYear ?? minYear;
      if (current >= maxYear) {
        setPlaying(false);
        return;
      }
      setTimelineYear(Math.min(maxYear, current + 3));
    }, 180);
    return () => clearInterval(timer);
  }, [playing, minYear, maxYear, setTimelineYear]);

  useEffect(() => {
    if (!timelineOpen) setPlaying(false);
  }, [timelineOpen]);

  const activeSummary = useMemo(() => {
    if (timelineYear === null) return null;
    const reignMap = new Map(data.reigns.map((r) => [r.person_id, r]));
    let aliveCount = 0;
    const reigningNames: string[] = [];
    for (const p of data.persons) {
      const status = isPersonAliveOrReigning(
        p,
        reignMap.get(p.person_id),
        timelineYear,
      );
      if (status.active) aliveCount++;
      if (status.reigning) reigningNames.push(p.name_title);
    }
    return { aliveCount, reigningNames };
  }, [data.persons, data.reigns, timelineYear]);

  if (!timelineOpen) return null;

  return (
    <footer className="relative z-20 flex h-12 shrink-0 items-center gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4">
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            if (timelineYear === null) setTimelineYear(minYear);
            setPlaying((v) => !v);
          }}
          className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-white"
          title={playing ? '타임라인 정지' : '연대기 자동 재생'}
        >
          {playing ? (
            <Pause className="h-3.5 w-3.5" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
        </button>

        <span className="text-xs font-bold text-[var(--text-primary)] w-24 tabular-nums">
          {timelineYear !== null ? `${formatYear(timelineYear)}년` : '전체 시대'}
        </span>
      </div>

      <input
        type="range"
        min={minYear}
        max={maxYear}
        value={timelineYear ?? minYear}
        onChange={(e) => {
          setPlaying(false);
          setTimelineYear(Number(e.target.value));
        }}
        className="h-1.5 flex-1 cursor-pointer accent-[var(--accent-primary)]"
      />

      <div className="flex items-center gap-2 shrink-0 text-xs">
        {activeSummary ? (
          <>
            {activeSummary.reigningNames.length > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#C59B27]/15 px-2.5 py-0.5 font-semibold text-[#9A7612] dark:text-[#E0B84C]">
                <Crown className="h-3 w-3" />
                재위: {activeSummary.reigningNames.join(', ')}
              </span>
            ) : null}
            <span className="hidden sm:inline text-[var(--text-secondary)]">
              생존·활동 {activeSummary.aliveCount}명
            </span>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setTimelineYear(null);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3 w-3" />
              필터 해제
            </button>
          </>
        ) : (
          <span className="text-[11px] text-[var(--text-secondary)]">
            슬라이더를 움직여 연도별 생존·재위 인물을 강조하세요 ({formatYear(minYear)} ~ {formatYear(maxYear)})
          </span>
        )}
      </div>
    </footer>
  );
}
