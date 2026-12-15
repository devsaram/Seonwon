'use client';

import { ReactFlowProvider } from '@xyflow/react';
import React, { useEffect } from 'react';
import { GenealogyCanvas } from '@/components/canvas/GenealogyCanvas';
import { HomeScreen } from '@/components/home/HomeScreen';
import { LeftSidebar } from '@/components/LeftSidebar';
import { ImportErrorModal } from '@/components/modals/ImportErrorModal';
import { ProjectModal } from '@/components/modals/ProjectModal';
import { QuizSetupModal } from '@/components/quiz/QuizSetupModal';
import { QuizSummaryModal } from '@/components/quiz/QuizSummaryModal';
import { RightInspector } from '@/components/RightInspector';
import { TimelineBar } from '@/components/TimelineBar';
import { TopBar } from '@/components/TopBar';
import { useSeonwonStore } from '@/store/useSeonwonStore';

export function SeonwonWorkspace() {
  const mode = useSeonwonStore((s) => s.mode);
  const hydrateFromStorage = useSeonwonStore((s) => s.hydrateFromStorage);

  useEffect(() => {
    hydrateFromStorage();
  }, [hydrateFromStorage]);

  // Global keyboard shortcuts: Undo/Redo, Tab (add child), Enter (add sibling), Delete
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      const state = useSeonwonStore.getState();

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (isTyping || state.mode !== 'editor') return;
        e.preventDefault();
        if (e.shiftKey) {
          useSeonwonStore.temporal.getState().redo();
        } else {
          useSeonwonStore.temporal.getState().undo();
        }
        return;
      }

      if (isTyping || state.mode !== 'editor') return;

      if (e.key === 'Tab' && state.selectedPersonId) {
        e.preventDefault();
        state.addRelative(state.selectedPersonId, 'child_legitimate');
      } else if (e.key === 'Enter' && state.selectedPersonId) {
        e.preventDefault();
        state.addRelative(state.selectedPersonId, 'sibling');
      } else if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        state.selectedPersonId &&
        !state.inlineEditPersonId
      ) {
        e.preventDefault();
        state.deletePerson(state.selectedPersonId);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (mode === 'home') {
    return (
      <>
        <HomeScreen />
        <ImportErrorModal />
      </>
    );
  }

  return (
    <ReactFlowProvider>
      <div className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <TopBar />
        <main className="flex flex-1 min-h-0 overflow-hidden">
          <LeftSidebar />
          <GenealogyCanvas />
          <RightInspector />
        </main>
        <TimelineBar />
        <QuizSetupModal />
        <QuizSummaryModal />
        <ProjectModal />
        <ImportErrorModal />
      </div>
    </ReactFlowProvider>
  );
}
