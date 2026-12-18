'use client';

import {
  BookOpen,
  CalendarClock,
  Clock,
  Crown,
  Download,
  FilePlus2,
  FolderOpen,
  GitFork,
  GraduationCap,
  Keyboard,
  Layers,
  Moon,
  Pencil,
  Play,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import React, { useMemo, useRef } from 'react';
import {
  createBlankTemplate,
  createJoseonFullTemplate,
} from '@/data/joseonTemplate';
import { importTreeFromFile, SeonwonValidationError } from '@/lib/storage';
import { formatYear, sortEventsByYear } from '@/lib/utils';
import { useSeonwonStore } from '@/store/useSeonwonStore';
import type { SeonwonTreeData } from '@/types/seonwon';

const FEATURES = [
  {
    icon: Layers,
    accent:
      'text-[#1E3A5F] dark:text-[#5887C6] bg-[#1E3A5F]/10 border-[#1E3A5F]/25 dark:border-[#5887C6]/30',
    title: '다처제·양자·비직계 계승 시각화',
    desc: '정실·후궁 혼인과 적자·서자·입양·반정·방계 승계까지 색상, 선 패턴, 기호를 결합해 한눈에 구분하고 배우자 그룹을 접거나 펼칠 수 있습니다.',
  },
  {
    icon: CalendarClock,
    accent:
      'text-[#0D9488] dark:text-[#2DD4BF] bg-[#0D9488]/10 border-[#0D9488]/25 dark:border-[#2DD4BF]/30',
    title: '연대기 타임라인 & 직계 혈통 추적',
    desc: '하단 연도 슬라이더로 특정 시대에 생존·재위했던 인물만 하이라이트하고, 인물 카드 길게 호버 시 직계 조상과 후손 경로를 즉시 추적합니다.',
  },
  {
    icon: GraduationCap,
    accent:
      'text-[#C59B27] dark:text-[#E0B84C] bg-[#C59B27]/12 border-[#C59B27]/30 dark:border-[#E0B84C]/35',
    title: '블라인드 퀴즈 & 오답 집중 재시험',
    desc: '이름/묘호·재위 기간·업적을 가린 채 플래시카드 확인이나 주관식 입력으로 암기하고, [다시 볼 것]으로 표시한 인물만 즉시 재시험합니다.',
  },
  {
    icon: Download,
    accent:
      'text-[#8C2F39] dark:text-[#E8858F] bg-[#8C2F39]/10 border-[#8C2F39]/25 dark:border-[#E8858F]/30',
    title: '로컬 우선 저장 & 고해상도 내보내기',
    desc: '서버 없이 브라우저 IndexedDB에 자동 저장되며, PNG·SVG·PDF 문서 출력 및 .seonwon.json 파일 백업·불러오기를 지원합니다.',
  },
];

const USAGE_STEPS = [
  {
    step: '01',
    title: '템플릿 선택 또는 새 가계도 생성',
    desc: '조선 왕조 27대 기본 계보로 바로 탐색하거나, 빈 가계도를 만들어 고려·삼국·세계사 왕조 계보를 새롭게 설계합니다.',
  },
  {
    step: '02',
    title: '+ 핸들과 단축키로 빠른 인물 확장',
    desc: '인물 카드 상·하·좌·우 + 핸들을 눌러 선대·적자·서자·양자·정실·후궁·형제를 추가하고 자동 정렬 레이아웃을 유지합니다.',
  },
  {
    step: '03',
    title: '재위 이력 · 역사 사건 태그 연결',
    desc: '우측 인스펙터에서 대수, 재위 기간, 폐위/추존 상태, 업적 메모와 #임진왜란 같은 역사 사건 태그를 연결해 필터링합니다.',
  },
  {
    step: '04',
    title: '타임라인 · 블라인드 퀴즈 · 내보내기',
    desc: '연대기 슬라이더로 시대별 인물을 확인하고 블라인드 퀴즈로 복습한 뒤, PNG·SVG·PDF 또는 JSON 파일로 소장합니다.',
  },
];

const SHORTCUTS = [
  { key: 'Tab', label: '선택 인물 하위 세대(적자) 추가' },
  { key: 'Enter', label: '선택 인물 동일 세대(형제) 추가' },
  { key: '더블클릭', label: '카드 이름 인라인 빠른 편집' },
  { key: '길게 호버', label: '직계 조상·후손 혈통 하이라이트' },
  { key: 'Cmd/Ctrl+Z', label: '실행 취소 (Undo)' },
  { key: 'Cmd/Ctrl+Shift+Z', label: '다시 실행 (Redo)' },
  { key: 'Delete', label: '선택한 인물 삭제' },
];

function getTreeYearRangeLabel(data: SeonwonTreeData): string | null {
  let minYear = Infinity;
  let maxYear = -Infinity;
  for (const p of data.persons) {
    if (p.birth_year !== undefined && p.birth_year < minYear) {
      minYear = p.birth_year;
    }
    if (p.death_year !== undefined && p.death_year > maxYear) {
      maxYear = p.death_year;
    }
  }
  for (const r of data.reigns) {
    if (r.start_year !== undefined && r.start_year < minYear) {
      minYear = r.start_year;
    }
    if (r.end_year !== undefined && r.end_year > maxYear) {
      maxYear = r.end_year;
    }
  }
  if (!Number.isFinite(minYear) || !Number.isFinite(maxYear)) return null;
  if (minYear === maxYear) return `${formatYear(minYear)}년`;
  return `${formatYear(minYear)} ~ ${formatYear(maxYear)}`;
}

function formatUpdatedAt(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('ko-KR', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function HomeScreen() {
  const savedTrees = useSeonwonStore((s) => s.savedTrees);
  const darkMode = useSeonwonStore((s) => s.darkMode);
  const toggleDarkMode = useSeonwonStore((s) => s.toggleDarkMode);
  const openTreeInMode = useSeonwonStore((s) => s.openTreeInMode);
  const openSavedTreeInMode = useSeonwonStore((s) => s.openSavedTreeInMode);
  const removeSavedTree = useSeonwonStore((s) => s.removeSavedTree);
  const setImportError = useSeonwonStore((s) => s.setImportError);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const sortedTrees = useMemo(
    () =>
      [...savedTrees].sort((a, b) => {
        const ta = new Date(a.updated_at || 0).getTime();
        const tb = new Date(b.updated_at || 0).getTime();
        return tb - ta;
      }),
    [savedTrees],
  );

  const handleCreateBlank = () => {
    const blank = createBlankTemplate('새 왕조 가계도');
    void openTreeInMode(blank, 'editor');
  };

  const handleOpenJoseonTemplate = (targetMode: 'editor' | 'quiz') => {
    const joseon = createJoseonFullTemplate();
    void openTreeInMode(joseon, targetMode);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = await importTreeFromFile(file);
      await openTreeInMode(parsed, 'editor');
    } catch (err) {
      if (err instanceof SeonwonValidationError) {
        setImportError({ fileName: file.name, reasons: err.reasons });
      } else {
        setImportError({
          fileName: file.name,
          reasons: [
            err instanceof Error
              ? err.message
              : 'JSON 파일을 불러오지 못했습니다.',
          ],
        });
      }
    }
  };

  return (
    <div className="h-screen w-screen overflow-y-auto bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* 은은한 모던 아카이브 배경 그라디언트 + 도트 느낌 */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          backgroundImage:
            'radial-gradient(ellipse at top, rgba(197, 155, 39, 0.12), transparent 55%), radial-gradient(ellipse at bottom right, rgba(30, 58, 95, 0.10), transparent 52%)',
        }}
      />

      <div className="relative mx-auto max-w-5xl px-6 py-10 space-y-10">
        {/* 히어로 헤더 */}
        <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between border-b border-[var(--border-subtle)] pb-8">
          <div className="space-y-3">
            <div className="flex items-center gap-3.5">
              <img
                src="/logo.svg"
                alt="선원 로고"
                className="h-12 w-12 rounded-xl object-contain shadow-md border border-[var(--border-subtle)] bg-[#F9F8F4]"
              />
              <div>
                <h1 className="font-serif-kr text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
                  선원{' '}
                  <span className="text-xl font-medium text-[var(--text-secondary)] sm:text-2xl">
                    璿源
                  </span>
                </h1>
                <p className="mt-1 text-xs font-medium text-[var(--text-secondary)]">
                  <span className="font-serif-kr font-semibold text-[#9A7612] dark:text-[#E0B84C]">
                    {' — '}아름다운 옥의 근원이라는 뜻으로, 임금의 집안을 이르는 말
                  </span>
                </p>
              </div>
            </div>
            <p className="max-w-2xl break-keep text-sm leading-relaxed text-[var(--text-secondary)]">
              다처제, 양자, 방계 승계 등 복잡한 왕조 계보를 직관적인 관계선으로 시각화하고,
              <br className="hidden sm:inline" />{' '}
              연대기 타임라인과 블라인드 퀴즈로 역사 흐름을 학습하는 로컬 우선 인터랙티브 왕조 가계도 스튜디오입니다.
            </p>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={toggleDarkMode}
              title={darkMode ? '라이트 모드로 전환' : '다크 모드로 전환'}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)] transition-colors cursor-pointer shadow-xs"
            >
              {darkMode ? (
                <>
                  <Sun className="h-4 w-4 text-[#E0B84C]" />
                  <span>라이트 모드</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-[var(--accent-primary)]" />
                  <span>다크 모드</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* 바로 시작하기 */}
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            <Crown className="h-3.5 w-3.5 text-[#C59B27]" />
            바로 시작하기
          </h2>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={handleCreateBlank}
              className="group flex flex-col justify-between rounded-2xl border border-[#C59B27]/50 bg-gradient-to-br from-[#C59B27]/12 via-[var(--bg-surface)] to-[#1E3A5F]/8 p-5 text-left transition hover:border-[#C59B27] hover:from-[#C59B27]/20 cursor-pointer shadow-xs"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#1E3A5F] to-[#2B5284] text-[#F9F8F4] shadow-sm">
                <FilePlus2 className="h-5 w-5" />
              </div>
              <div className="mt-4 space-y-1">
                <div className="font-serif-kr text-base font-bold text-[var(--text-primary)]">
                  새 가계도 만들기
                </div>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  시조 인물부터 시작해 왕조 계보와 사건 태그를 직접 설계합니다.
                </p>
              </div>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".seonwon.json,.json,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group flex flex-col justify-between rounded-2xl border border-[#8C2F39]/35 bg-[var(--bg-surface)] p-5 text-left transition hover:border-[#8C2F39] hover:bg-[var(--bg-surface-muted)] cursor-pointer shadow-xs"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8C2F39]/12 text-[#8C2F39] dark:text-[#E8858F]">
                <Upload className="h-5 w-5" />
              </div>
              <div className="mt-4 space-y-1">
                <div className="font-serif-kr text-base font-bold text-[var(--text-primary)]">
                  JSON 불러오기
                </div>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  백업해 둔{' '}
                  <code className="text-[#8C2F39] dark:text-[#E8858F]">
                    .seonwon.json
                  </code>{' '}
                  파일을 열어 이어서 편집합니다.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleOpenJoseonTemplate('quiz')}
              className="group flex flex-col justify-between rounded-2xl border border-[#0D9488]/40 bg-[var(--bg-surface)] p-5 text-left transition hover:border-[#0D9488] hover:bg-[var(--bg-surface-muted)] cursor-pointer shadow-xs"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0D9488]/12 text-[#0D9488] dark:text-[#2DD4BF]">
                <Play className="ml-0.5 h-5 w-5 fill-current" />
              </div>
              <div className="mt-4 space-y-1">
                <div className="font-serif-kr text-base font-bold text-[var(--text-primary)]">
                  조선 27대 퀴즈 체험
                </div>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  태조~순종 왕조 계보로 블라인드 퀴즈·오답 재시험을 바로 체험합니다.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleOpenJoseonTemplate('editor')}
              className="group flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-left transition hover:border-[var(--accent-primary)] hover:bg-[var(--bg-surface-muted)] cursor-pointer shadow-xs"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-surface-muted)] text-[var(--accent-primary)]">
                <GitFork className="h-5 w-5" />
              </div>
              <div className="mt-4 space-y-1">
                <div className="font-serif-kr text-base font-bold text-[var(--text-primary)]">
                  조선 27대 편집기 열기
                </div>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  다처제·양자 입양·비직계 계승이 담긴 조선 왕조 템플릿을 탐색합니다.
                </p>
              </div>
            </button>
          </div>
        </section>

        {/* 생성/저장한 내 가계도 목록 (1개 이상 있을 때만 표시) */}
        {sortedTrees.length > 0 ? (
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              <FolderOpen className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              내 가계도 ({sortedTrees.length})
            </h2>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {sortedTrees.map((rec) => {
                const yearRange = getTreeYearRangeLabel(rec.data);
                const updatedLabel = formatUpdatedAt(rec.updated_at);
                const monarchCount = rec.data.persons.filter(
                  (p) => p.role_type === 'MONARCH',
                ).length;

                return (
                  <div
                    key={rec.tree_id}
                    className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition hover:border-[var(--accent-primary)]/60 shadow-xs"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-serif-kr line-clamp-1 text-sm font-bold text-[var(--text-primary)]">
                          {rec.title}
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                `"${rec.title}" 가계도를 삭제할까요?`,
                              )
                            ) {
                              void removeSavedTree(rec.tree_id);
                            }
                          }}
                          className="shrink-0 rounded p-1 text-[var(--text-secondary)] hover:bg-[#8C2F39]/10 hover:text-[#8C2F39] transition-colors cursor-pointer"
                          title="가계도 삭제"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1 text-[11px]">
                        {sortEventsByYear(rec.data.events).slice(0, 4).map((ev) => (
                          <span
                            key={ev.event_id}
                            className="inline-flex items-center rounded bg-[var(--bg-surface-muted)] px-1.5 py-0.5 text-[var(--text-secondary)]"
                          >
                            #{ev.event_name}
                          </span>
                        ))}
                        {rec.data.events.length > 4 ? (
                          <span className="text-[11px] text-[var(--text-secondary)]">
                            +{rec.data.events.length - 4}
                          </span>
                        ) : null}
                      </div>

                      {yearRange ? (
                        <div className="text-[11px] font-semibold text-[var(--accent-primary)]">
                          {yearRange}
                        </div>
                      ) : null}

                      <div className="flex items-center gap-3 text-[11px] text-[var(--text-secondary)]">
                        <span>군주 {monarchCount}</span>
                        <span>인물 {rec.data.persons.length}</span>
                        <span>사건 {rec.data.events.length}</span>
                        {updatedLabel ? (
                          <span className="ml-auto inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {updatedLabel}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
                      <button
                        type="button"
                        onClick={() =>
                          void openSavedTreeInMode(rec.tree_id, 'editor')
                        }
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-bold text-white transition hover:opacity-90 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        이어서 편집
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void openSavedTreeInMode(rec.tree_id, 'quiz')
                        }
                        className="flex items-center justify-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[#C59B27] cursor-pointer"
                      >
                        <GraduationCap className="h-3.5 w-3.5 text-[#C59B27]" />
                        퀴즈
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* 핵심 기능 안내 */}
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            <BookOpen className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            핵심 기능 안내
          </h2>

          <div className="grid gap-3 sm:grid-cols-2">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="flex gap-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 p-4"
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${feat.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      {feat.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                      {feat.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 빠른 사용법 & 주요 단축키 */}
        <section className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 p-5 space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              빠른 사용법 가이드
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {USAGE_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/80 p-3.5 space-y-1"
                >
                  <div className="font-mono text-[11px] font-bold text-[#C59B27] dark:text-[#E0B84C]">
                    STEP {item.step}
                  </div>
                  <div className="text-xs font-bold text-[var(--text-primary)]">
                    {item.title}
                  </div>
                  <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 p-5 space-y-3">
            <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              <Keyboard className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              주요 단축키 &amp; 조작
            </h2>
            <div className="space-y-1.5">
              {SHORTCUTS.map((sc) => (
                <div
                  key={sc.key}
                  className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
                >
                  <span className="text-[var(--text-primary)]">{sc.label}</span>
                  <kbd className="shrink-0 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--accent-primary)]">
                    {sc.key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
