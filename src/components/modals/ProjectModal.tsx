'use client';

import { BookCopy, FilePlus2, FolderOpen, Trash2, X } from 'lucide-react';
import React from 'react';
import {
  createBlankTemplate,
  createJoseonFullTemplate,
  createSukjongYeongjeongjoTemplate,
} from '@/data/joseonTemplate';
import { cn } from '@/lib/utils';
import { useSeonwonStore } from '@/store/useSeonwonStore';

export function ProjectModal() {
  const open = useSeonwonStore((s) => s.projectModalOpen);
  const setOpen = useSeonwonStore((s) => s.setProjectModalOpen);
  const savedTrees = useSeonwonStore((s) => s.savedTrees);
  const currentTreeId = useSeonwonStore((s) => s.data.tree.tree_id);
  const loadTree = useSeonwonStore((s) => s.loadTree);
  const switchSavedTree = useSeonwonStore((s) => s.switchSavedTree);
  const removeSavedTree = useSeonwonStore((s) => s.removeSavedTree);

  if (!open) return null;

  const handleCloneTemplate = async (
    factory: () => ReturnType<typeof createJoseonFullTemplate>,
    suffix?: string,
  ) => {
    const t = factory();
    t.tree.tree_id = `tree_${Date.now()}`;
    if (suffix) t.tree.title = `${t.tree.title} ${suffix}`;
    await loadTree(t);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="w-full max-w-xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-5 w-5 text-[var(--accent-primary)]" />
            <div>
              <h2 className="font-serif-kr text-base font-bold text-[var(--text-primary)]">
                선원 보관함 및 내장 템플릿
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                브라우저 IndexedDB에 저장된 가계도를 열거나 공식 템플릿을 복제합니다.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 text-xs">
          {/* Built-in Templates */}
          <div className="space-y-2">
            <div className="font-bold text-[var(--text-primary)]">
              내장 역사 템플릿 복제 생성
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() =>
                  handleCloneTemplate(createJoseonFullTemplate, '(사본)')
                }
                className="flex flex-col items-start gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3 text-left hover:border-[var(--accent-primary)]"
              >
                <BookCopy className="h-4 w-4 text-[#C59B27]" />
                <div className="font-serif-kr font-bold text-[var(--text-primary)]">
                  조선 왕조 27대
                </div>
                <div className="text-[10px] text-[var(--text-secondary)]">
                  태조~순종·추존·폐위왕·사건 포함
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleCloneTemplate(createSukjongYeongjeongjoTemplate)}
                className="flex flex-col items-start gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3 text-left hover:border-[var(--accent-primary)]"
              >
                <BookCopy className="h-4 w-4 text-[#7A2E4D]" />
                <div className="font-serif-kr font-bold text-[var(--text-primary)]">
                  숙종·영정조 집중
                </div>
                <div className="text-[10px] text-[var(--text-secondary)]">
                  다처제·서자·임오화변 학습용
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleCloneTemplate(() => createBlankTemplate())}
                className="flex flex-col items-start gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3 text-left hover:border-[var(--accent-primary)]"
              >
                <FilePlus2 className="h-4 w-4 text-[var(--accent-primary)]" />
                <div className="font-serif-kr font-bold text-[var(--text-primary)]">
                  빈 가계도 시작
                </div>
                <div className="text-[10px] text-[var(--text-secondary)]">
                  고려·삼국·세계사 직접 설계
                </div>
              </button>
            </div>
          </div>

          {/* Saved Trees in Local Storage */}
          <div className="space-y-2">
            <div className="font-bold text-[var(--text-primary)]">
              로컬 보관함 ({savedTrees.length})
            </div>
            <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
              {savedTrees.map((rec) => {
                const isActive = rec.tree_id === currentTreeId;
                return (
                  <div
                    key={rec.tree_id}
                    className={cn(
                      'flex items-center justify-between rounded-xl border px-3 py-2.5',
                      isActive
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/8'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => switchSavedTree(rec.tree_id)}
                      className="flex-1 text-left min-w-0"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-serif-kr font-bold text-[var(--text-primary)] truncate">
                          {rec.title}
                        </span>
                        {isActive ? (
                          <span className="rounded bg-[var(--accent-primary)] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            현재 열림
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-0.5 text-[10px] text-[var(--text-secondary)]">
                        인물 {rec.data.persons.length}명 · 수정{' '}
                        {new Date(rec.updated_at).toLocaleString('ko-KR')}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => removeSavedTree(rec.tree_id)}
                      title="보관함에서 삭제"
                      className="ml-2 rounded p-1.5 text-[var(--text-secondary)] hover:bg-[#8C2F39]/10 hover:text-[#8C2F39]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
