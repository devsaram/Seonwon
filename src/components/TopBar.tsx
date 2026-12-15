'use client';

import { useReactFlow } from '@xyflow/react';
import {
  CalendarClock,
  Download,
  FileJson,
  FolderOpen,
  GraduationCap,
  Image as ImageIcon,
  Moon,
  PenTool,
  Redo2,
  Sun,
  Undo2,
  Upload,
} from 'lucide-react';
import React, { useRef, useState } from 'react';
import { useStore } from 'zustand';
import { exportCanvasImage } from '@/lib/exportCanvas';
import { transformTreeToFlow } from '@/lib/graphTransform';
import {
  exportTreeAsJson,
  importTreeFromFile,
  SeonwonValidationError,
} from '@/lib/storage';
import { cn } from '@/lib/utils';
import { useSeonwonStore } from '@/store/useSeonwonStore';

export function TopBar() {
  const { getNodes } = useReactFlow();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const data = useSeonwonStore((s) => s.data);
  const mode = useSeonwonStore((s) => s.mode);
  const darkMode = useSeonwonStore((s) => s.darkMode);
  const viewFilter = useSeonwonStore((s) => s.viewFilter);
  const showIllegitimate = useSeonwonStore((s) => s.showIllegitimate);
  const timelineOpen = useSeonwonStore((s) => s.timelineOpen);
  const saveStatus = useSeonwonStore((s) => s.saveStatus);

  const setTreeTitle = useSeonwonStore((s) => s.setTreeTitle);
  const setMode = useSeonwonStore((s) => s.setMode);
  const goHome = useSeonwonStore((s) => s.goHome);
  const toggleDarkMode = useSeonwonStore((s) => s.toggleDarkMode);
  const setViewFilter = useSeonwonStore((s) => s.setViewFilter);
  const setShowIllegitimate = useSeonwonStore((s) => s.setShowIllegitimate);
  const setTimelineOpen = useSeonwonStore((s) => s.setTimelineOpen);
  const setProjectModalOpen = useSeonwonStore((s) => s.setProjectModalOpen);
  const setImportError = useSeonwonStore((s) => s.setImportError);
  const loadTree = useSeonwonStore((s) => s.loadTree);

  // Zundo temporal undo/redo state
  const pastCount = useStore(useSeonwonStore.temporal, (s) => s.pastStates.length);
  const futureCount = useStore(
    useSeonwonStore.temporal,
    (s) => s.futureStates.length,
  );
  const undo = () => useSeonwonStore.temporal.getState().undo();
  const redo = () => useSeonwonStore.temporal.getState().redo();

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(data.tree.title);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const commitTitle = () => {
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== data.tree.title) {
      setTreeTitle(trimmed);
    } else {
      setTitleDraft(data.tree.title);
    }
    setEditingTitle(false);
  };

  const handleExportImage = async (format: 'png' | 'svg' | 'pdf') => {
    setExportMenuOpen(false);
    setExporting(true);
    try {
      const currentNodes = getNodes();
      const flowNodes =
        currentNodes.length > 0
          ? currentNodes
          : transformTreeToFlow(data, {
              viewFilter,
              showIllegitimate,
              selectedEventId: null,
              searchQuery: '',
              timelineYear: null,
              hoveredLineageId: null,
              mode,
              quiz: useSeonwonStore.getState().quiz,
            }).nodes;
      await exportCanvasImage(format, flowNodes as never, data.tree.title, darkMode);
    } catch (err) {
      alert(
        err instanceof Error ? err.message : '이미지 내보내기 중 오류가 발생했습니다.',
      );
    } finally {
      setExporting(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const imported = await importTreeFromFile(file);
      await loadTree(imported);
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
    <header className="relative z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 sm:px-4 whitespace-nowrap">
      {/* Left: Brand & Project Title */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink">
        <button
          type="button"
          onClick={goHome}
          title="시작 화면으로 이동"
          className="flex items-center gap-2 shrink-0 rounded-lg px-1 py-0.5 transition-colors hover:bg-[var(--bg-surface-muted)] cursor-pointer"
        >
          <img
            src="/logo.svg"
            alt="선원 로고"
            className="h-8 w-8 rounded-lg object-contain shadow-xs border border-[var(--border-subtle)]"
          />
          <div className="leading-none text-left">
            <span className="font-serif-kr text-base font-bold tracking-tight text-[var(--text-primary)]">
              선원
            </span>
            <span className="ml-1 font-serif-kr text-xs text-[var(--text-secondary)]">
              璿源
            </span>
          </div>
        </button>

        <span className="h-4 w-px bg-[var(--border-subtle)]" />

        {editingTitle ? (
          <input
            autoFocus
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitTitle();
              if (e.key === 'Escape') {
                setTitleDraft(data.tree.title);
                setEditingTitle(false);
              }
            }}
            className="w-56 rounded border border-[var(--accent-primary)] bg-[var(--bg-canvas)] px-2 py-1 text-sm font-semibold text-[var(--text-primary)] outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setTitleDraft(data.tree.title);
              setEditingTitle(true);
            }}
            className="truncate max-w-[230px] rounded px-2 py-1 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
            title="클릭하여 프로젝트명 수정"
          >
            {data.tree.title}
          </button>
        )}

        <button
          type="button"
          onClick={() => setProjectModalOpen(true)}
          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap"
          title="보관함 / 템플릿 열기"
        >
          <FolderOpen className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">템플릿·보관함</span>
        </button>

        <span className="hidden xl:inline-block shrink-0 text-[11px] text-[var(--text-secondary)]">
          {saveStatus === 'saving'
            ? '저장 중...'
            : saveStatus === 'saved'
              ? '로컬 저장됨'
              : '저장 대기'}
        </span>
      </div>

      {/* Center: Mode Switch & View Filter */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setMode('editor')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-all whitespace-nowrap',
              mode === 'editor'
                ? 'bg-[var(--bg-surface)] text-[var(--accent-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
            )}
          >
            <PenTool className="h-3.5 w-3.5" />
            에디터
          </button>
          <button
            type="button"
            onClick={() => setMode('quiz')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-all whitespace-nowrap',
              mode === 'quiz'
                ? 'bg-[var(--accent-secondary)] text-white shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
            )}
          >
            <GraduationCap className="h-3.5 w-3.5" />
            블라인드 퀴즈
          </button>
        </div>

        {/* View Filter */}
        <div className="hidden md:flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setViewFilter('all')}
            className={cn(
              'rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap',
              viewFilter === 'all'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)]',
            )}
          >
            전체 보기
          </button>
          <button
            type="button"
            onClick={() => setViewFilter('monarchs')}
            className={cn(
              'rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap',
              viewFilter === 'monarchs'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)]',
            )}
          >
            왕위 계승자만
          </button>
        </div>

        {viewFilter === 'all' ? (
          <button
            type="button"
            onClick={() => setShowIllegitimate(!showIllegitimate)}
            className={cn(
              'hidden 2xl:inline-flex shrink-0 items-center rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap',
              showIllegitimate
                ? 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                : 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]',
            )}
            title="후궁 및 서자 계보 표시 여부"
          >
            {showIllegitimate ? '후궁·서자 표시 중' : '적자·왕비만 표시'}
          </button>
        ) : null}
      </div>

      {/* Right: Undo/Redo, Timeline Toggle, Export/Import, Theme */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={undo}
          disabled={pastCount === 0 || mode === 'quiz'}
          title="실행 취소 (Ctrl/Cmd+Z)"
          className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)] disabled:opacity-35"
        >
          <Undo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={futureCount === 0 || mode === 'quiz'}
          title="다시 실행 (Ctrl/Cmd+Shift+Z)"
          className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)] disabled:opacity-35"
        >
          <Redo2 className="h-4 w-4" />
        </button>

        <span className="mx-1 h-4 w-px bg-[var(--border-subtle)]" />

        <button
          type="button"
          onClick={() => setTimelineOpen(!timelineOpen)}
          title="하단 연대기 타임라인 토글"
          className={cn(
            'inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
            timelineOpen
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]'
              : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
          )}
        >
          <CalendarClock className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">타임라인</span>
        </button>

        {/* JSON Import */}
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
          title="JSON 파일 불러오기"
          className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]"
        >
          <Upload className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">불러오기</span>
        </button>

        {/* Export Dropdown */}
        <div className="relative">
          <button
            type="button"
            disabled={exporting}
            onClick={() => setExportMenuOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-primary)] px-2.5 py-1 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{exporting ? '생성 중...' : '내보내기'}</span>
          </button>

          {exportMenuOpen ? (
            <div
              onMouseLeave={() => setExportMenuOpen(false)}
              className="absolute right-0 top-9 z-50 w-44 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-xl"
            >
              <button
                type="button"
                onClick={() => {
                  setExportMenuOpen(false);
                  exportTreeAsJson(data);
                }}
                className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
              >
                <FileJson className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                JSON 데이터 백업
              </button>
              <button
                type="button"
                onClick={() => handleExportImage('png')}
                className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
              >
                <ImageIcon className="h-3.5 w-3.5 text-[#C59B27]" />
                고해상도 PNG 이미지
              </button>
              <button
                type="button"
                onClick={() => handleExportImage('svg')}
                className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
              >
                <ImageIcon className="h-3.5 w-3.5 text-[#0D9488]" />
                벡터 SVG 이미지
              </button>
              <button
                type="button"
                onClick={() => handleExportImage('pdf')}
                className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
              >
                <ImageIcon className="h-3.5 w-3.5 text-[#8C2F39]" />
                인쇄용 PDF 문서
              </button>
            </div>
          ) : null}
        </div>

        <button
          type="button"
          onClick={toggleDarkMode}
          title={darkMode ? '라이트 모드로 전환' : '다크 모드로 전환'}
          className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]"
        >
          {darkMode ? (
            <Sun className="h-4 w-4 text-[#E0B84C]" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>
      </div>
    </header>
  );
}
