'use client';

import { AlertTriangle, X } from 'lucide-react';
import React from 'react';
import { useSeonwonStore } from '@/store/useSeonwonStore';

export function ImportErrorModal() {
  const importError = useSeonwonStore((s) => s.importError);
  const setImportError = useSeonwonStore((s) => s.setImportError);

  if (!importError) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="import-error-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#8C2F39]/40 bg-[var(--bg-surface)] shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#8C2F39]/12 text-[#8C2F39] dark:text-[#E8858F]">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="import-error-title"
                className="font-serif-kr text-base font-bold text-[var(--text-primary)]"
              >
                유효하지 않은 파일은 불러올 수 없습니다
              </h2>
              <p className="mt-0.5 text-[11px] text-[var(--text-secondary)] truncate max-w-[260px]">
                {importError.fileName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setImportError(null)}
            className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <p className="leading-relaxed text-[var(--text-secondary)]">
            선택한 파일이 선원(<code className="text-[#8C2F39] dark:text-[#E8858F]">*.seonwon.json</code>) 데이터 형식에 맞지 않아 불러오기를 중단했습니다.
          </p>

          <div className="max-h-48 overflow-y-auto rounded-xl border border-[#8C2F39]/25 bg-[#8C2F39]/6 p-3 space-y-1.5">
            <div className="text-[11px] font-bold text-[#8C2F39] dark:text-[#E8858F]">
              검증 실패 사유 ({importError.reasons.length}건)
            </div>
            <ul className="list-disc pl-4 space-y-1 text-[11px] leading-relaxed text-[var(--text-primary)]">
              {importError.reasons.map((reason, idx) => (
                <li key={idx}>{reason}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex items-center justify-end border-t border-[var(--border-subtle)] px-5 py-3">
          <button
            type="button"
            onClick={() => setImportError(null)}
            className="rounded-lg bg-[#8C2F39] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
          >
            확인
          </button>
        </div>
      </div>
    </div>
  );
}
