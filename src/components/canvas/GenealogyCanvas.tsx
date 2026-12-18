'use client';

import {
  applyNodeChanges,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  useReactFlow,
  type Edge,
  type NodeChange,
  type OnNodeDrag,
} from '@xyflow/react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Flag,
  LayoutGrid,
  Plus,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { PersonNode } from '@/components/canvas/PersonNode';
import { RelationEdge } from '@/components/canvas/RelationEdge';
import { UnionNode } from '@/components/canvas/UnionNode';
import {
  transformTreeToFlow,
  type SeonwonFlowNode,
} from '@/lib/graphTransform';
import { useSeonwonStore } from '@/store/useSeonwonStore';
import type {
  SeonwonEdgeData,
  SeonwonNodeData,
  SeonwonUnionNodeData,
} from '@/types/seonwon';

const nodeTypes = {
  personNode: PersonNode,
  unionNode: UnionNode,
};

const edgeTypes = {
  relationEdge: RelationEdge,
};

export function GenealogyCanvas() {
  const { setCenter, fitView } = useReactFlow();

  const data = useSeonwonStore((s) => s.data);
  const mode = useSeonwonStore((s) => s.mode);
  const darkMode = useSeonwonStore((s) => s.darkMode);
  const viewFilter = useSeonwonStore((s) => s.viewFilter);
  const showIllegitimate = useSeonwonStore((s) => s.showIllegitimate);
  const selectedEventId = useSeonwonStore((s) => s.selectedEventId);
  const searchQuery = useSeonwonStore((s) => s.searchQuery);
  const timelineYear = useSeonwonStore((s) => s.timelineYear);
  const hoveredLineageId = useSeonwonStore((s) => s.hoveredLineageId);
  const selectedPersonId = useSeonwonStore((s) => s.selectedPersonId);
  const quiz = useSeonwonStore((s) => s.quiz);
  const focusRequest = useSeonwonStore((s) => s.focusRequest);

  const selectPerson = useSeonwonStore((s) => s.selectPerson);
  const selectEdge = useSeonwonStore((s) => s.selectEdge);
  const commitPositions = useSeonwonStore((s) => s.commitPositions);
  const runAutoLayout = useSeonwonStore((s) => s.runAutoLayout);
  const addStandalonePerson = useSeonwonStore((s) => s.addStandalonePerson);
  const finishQuiz = useSeonwonStore((s) => s.finishQuiz);
  const setQuizSetupOpen = useSeonwonStore((s) => s.setQuizSetupOpen);

  const lastFramedKeyRef = React.useRef<string>('');
  const [legendOpen, setLegendOpen] = useState(true);

  const transformed = useMemo(
    () =>
      transformTreeToFlow(data, {
        viewFilter,
        showIllegitimate,
        selectedEventId,
        searchQuery,
        timelineYear,
        hoveredLineageId,
        mode,
        quiz,
      }),
    [
      data,
      viewFilter,
      showIllegitimate,
      selectedEventId,
      searchQuery,
      timelineYear,
      hoveredLineageId,
      mode,
      quiz,
    ],
  );

  const [nodes, setNodes] = useState<SeonwonFlowNode[]>(transformed.nodes);
  const [edges, setEdges] = useState<Edge<SeonwonEdgeData>[]>(transformed.edges);

  useEffect(() => {
    setNodes(
      transformed.nodes.map((n) => ({
        ...n,
        selected: n.type === 'personNode' && n.id === selectedPersonId,
      })),
    );
    setEdges(transformed.edges);
  }, [transformed, selectedPersonId]);

  // Smart initial framing: fit small trees in view; for tall trees (e.g., 27-monarch Joseon),
  // focus on the top-most root at a readable zoom (0.78) instead of shrinking to 0.18 specks.
  useEffect(() => {
    const frameKey = `${data.tree.tree_id}:${viewFilter}`;
    if (lastFramedKeyRef.current === frameKey || transformed.nodes.length === 0) {
      return;
    }
    lastFramedKeyRef.current = frameKey;

    const timer = setTimeout(() => {
      if (transformed.nodes.length <= 12) {
        fitView({ padding: 0.2, maxZoom: 1, duration: 300 });
      } else {
        const sortedByY = [...transformed.nodes].sort(
          (a, b) => a.position.y - b.position.y || a.position.x - b.position.x,
        );
        const topRowY = sortedByY[0].position.y;
        const topRowNodes = sortedByY.filter(
          (n) => Math.abs(n.position.y - topRowY) < 120,
        );
        const minX = Math.min(...topRowNodes.map((n) => n.position.x));
        const maxX = Math.max(...topRowNodes.map((n) => n.position.x + 220));
        setCenter((minX + maxX) / 2, topRowY + 260, {
          zoom: 0.78,
          duration: 350,
        });
      }
    }, 60);

    return () => clearTimeout(timer);
  }, [data.tree.tree_id, viewFilter, transformed.nodes, fitView, setCenter]);

  // Smooth pan & zoom when focusRequest changes
  useEffect(() => {
    if (!focusRequest) return;
    const target = data.persons.find((p) => p.person_id === focusRequest.personId);
    if (!target) return;
    setCenter(target.pos_x + 110, target.pos_y, {
      zoom: 0.95,
      duration: 450,
    });
  }, [focusRequest, data.persons, setCenter]);

  const onNodesChange = useCallback(
    (changes: NodeChange<SeonwonFlowNode>[]) => {
      setNodes((nds) => applyNodeChanges(changes, nds));
    },
    [],
  );

  const onNodeDragStop = useCallback<OnNodeDrag<SeonwonFlowNode>>(
    (_event, draggedNode) => {
      if (draggedNode.type !== 'personNode') return;
      commitPositions({
        [draggedNode.id]: {
          x: draggedNode.position.x,
          y: draggedNode.position.y,
        },
      });
    },
    [commitPositions],
  );

  const handleAutoLayout = useCallback(() => {
    runAutoLayout();
    setTimeout(() => {
      fitView({ padding: 0.16, duration: 400 });
    }, 60);
  }, [runAutoLayout, fitView]);

  // Quiz HUD metrics
  const quizStats = useMemo(() => {
    if (!quiz.active) return { total: 0, mastered: 0, review: 0, answered: 0 };
    const total = quiz.targetPersonIds.length;
    let mastered = 0;
    let review = 0;
    for (const id of quiz.targetPersonIds) {
      if (quiz.grades[id] === 'MASTERED') mastered++;
      else if (quiz.grades[id] === 'REVIEW_NEEDED') review++;
    }
    return { total, mastered, review, answered: mastered + review };
  }, [quiz]);

  return (
    <div className="relative h-full w-full min-w-0 flex-1 bg-[var(--bg-canvas)]">
      {/* Custom SVG Marker Definitions for Adoptive & Non-Direct Succession Arrows */}
      <svg className="pointer-events-none absolute h-0 w-0">
        <defs>
          <marker
            id="seonwon-arrow-hollow"
            viewBox="0 0 12 12"
            refX="10"
            refY="6"
            markerWidth="9"
            markerHeight="9"
            orient="auto-start-reverse"
          >
            <path
              d="M 1 1 L 10 6 L 1 11 z"
              fill={darkMode ? '#12161C' : '#F9F8F4'}
              stroke="#0D9488"
              strokeWidth="1.6"
            />
          </marker>
          <marker
            id="seonwon-arrow-gold"
            viewBox="0 0 12 12"
            refX="10"
            refY="6"
            markerWidth="8"
            markerHeight="8"
            orient="auto-start-reverse"
          >
            <path d="M 1 1 L 10 6 L 1 11 z" fill="#C59B27" />
          </marker>
          <marker
            id="seonwon-arrow-coup"
            viewBox="0 0 12 12"
            refX="10"
            refY="6"
            markerWidth="8"
            markerHeight="8"
            orient="auto-start-reverse"
          >
            <path d="M 1 1 L 10 6 L 1 11 z" fill="#8C2F39" />
          </marker>
        </defs>
      </svg>

      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onNodeDragStop={onNodeDragStop}
        onNodeClick={(_, node) => {
          if (mode !== 'editor') return;
          if (node.type === 'unionNode') {
            const unionData = node.data as SeonwonUnionNodeData;
            selectEdge({
              edgeId: node.id,
              sourceKind: 'union',
              sourceRecordId: unionData.unionId,
            });
            return;
          }
          selectPerson(node.id);
        }}
        onEdgeClick={(_, edge) => {
          if (mode === 'editor' && edge.data) {
            selectEdge({
              edgeId: edge.id,
              sourceKind: edge.data.sourceKind,
              sourceRecordId: edge.data.sourceRecordId,
            });
          }
        }}
        onPaneClick={() => {
          selectPerson(null);
          selectEdge(null);
        }}
        minZoom={0.18}
        maxZoom={2}
        nodesDraggable={mode === 'editor'}
        nodesConnectable={false}
        proOptions={{ hideAttribution: true }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1.25}
          color={darkMode ? '#252D38' : '#E5E2D9'}
        />
        <MiniMap
          position="bottom-right"
          style={{ marginBottom: 56, width: 172, height: 110 }}
          nodeColor={(node) => {
            if (node.type === 'unionNode') return 'transparent';
            const d = node.data as SeonwonNodeData | undefined;
            if (!d || !d.person) return '#94A3B8';
            if (d.reign?.status === 'DEPOSED') return '#8C2F39';
            if (d.person.role_type === 'MONARCH') return '#C59B27';
            if (d.person.role_type === 'CONSORT') return '#7A2E4D';
            if (d.person.role_type === 'ROYAL' && d.person.gender === 'F') {
              return '#B5536E';
            }
            return '#1E3A5F';
          }}
          maskColor={
            darkMode ? 'rgba(18, 22, 28, 0.72)' : 'rgba(249, 248, 244, 0.72)'
          }
          pannable
          zoomable
        />
        <Controls
          position="bottom-right"
          orientation="horizontal"
          showInteractive={false}
        />
      </ReactFlow>

      {/* Top-Center Floating Quiz HUD */}
      {mode === 'quiz' && quiz.active ? (
        <div className="absolute left-1/2 top-4 z-20 flex -translate-x-1/2 items-center gap-3 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-4 py-2 shadow-lg backdrop-blur-sm">
          <span className="text-xs font-semibold text-[var(--accent-primary)]">
            블라인드 퀴즈 진행 중
          </span>
          <span className="h-3 w-px bg-[var(--border-subtle)]" />
          <span className="text-xs text-[var(--text-secondary)]">
            평가 {quizStats.answered} / {quizStats.total}
          </span>
          <span className="rounded bg-[#C59B27]/15 px-2 py-0.5 text-[11px] font-semibold text-[#9A7612] dark:text-[#E0B84C]">
            알고 있음 {quizStats.mastered}
          </span>
          <span className="rounded bg-[#8C2F39]/15 px-2 py-0.5 text-[11px] font-semibold text-[#8C2F39] dark:text-[#E8858F]">
            다시 볼 것 {quizStats.review}
          </span>
          <button
            type="button"
            onClick={() => setQuizSetupOpen(true)}
            className="rounded-md border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
          >
            설정 변경
          </button>
          <button
            type="button"
            onClick={finishQuiz}
            className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-primary)] px-3 py-1 text-xs font-semibold text-white hover:opacity-90"
          >
            <Flag className="h-3 w-3" />
            채점 완료 · 결과 보기
          </button>
        </div>
      ) : null}

      {/* Top-Right Quick Floating Canvas Actions */}
      {mode === 'editor' ? (
        <div className="absolute right-4 top-4 z-10 flex items-center gap-2">
          <button
            type="button"
            onClick={() => addStandalonePerson()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] shadow-sm transition-colors hover:bg-[var(--bg-surface-muted)]"
          >
            <Plus className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            새 인물 추가
          </button>
          <button
            type="button"
            onClick={handleAutoLayout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] shadow-sm transition-colors hover:bg-[var(--bg-surface-muted)]"
            title="계층형 자동 정렬 실행"
          >
            <LayoutGrid className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            자동 정렬
          </button>
        </div>
      ) : null}

      {/* Bottom-Left Collapsible Legend (범례) */}
      <div className="absolute bottom-4 left-4 z-10 max-w-[268px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 shadow-md backdrop-blur-sm">
        <button
          type="button"
          onClick={() => setLegendOpen((v) => !v)}
          className="flex w-full items-center justify-between gap-3 px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
        >
          <span className="flex items-center gap-1.5">
            <BookOpen className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            범례
          </span>
          {legendOpen ? (
            <ChevronDown className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
          )}
        </button>

        {legendOpen ? (
          <div className="border-t border-[var(--border-subtle)] px-3 py-2.5 text-[11px] text-[var(--text-secondary)] space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              <div className="flex items-center gap-1.5">
                <span className="h-3 w-4 rounded-xs border-2 border-[#C59B27] bg-[var(--monarch-tint)]" />
                <span>군주 (왕)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-3 w-4 rounded-xs border-2 border-dashed border-[#8C2F39] bg-[var(--deposed-bg)]" />
                <span>폐위된 왕</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-3 w-4 rounded-xs border-2 border-double border-[#C59B27]" />
                <span>추존왕</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-3 w-4 rounded border border-[#7A2E4D] border-l-2" />
                <span>왕비 (정실)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-3 w-4 rounded border border-[#9AA3AF]" />
                <span>후궁 (측실)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-3 w-4 rounded-sm border-[1.5px] border-[#1E3A5F] bg-[#F7FAFD]" />
                <span>왕족 (남 ♂)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-3 w-4 rounded-full border-[1.5px] border-[#B5536E] bg-[#FDF7F8]" />
                <span>왕족 (여 ♀)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-3 w-4 rounded border border-dashed border-slate-500" />
                <span>서자 (군·옹주)</span>
              </div>
            </div>
            <div className="h-px bg-[var(--border-subtle)]" />
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-8 border-t-2 border-[#6D2E46]" />
                <span>정실 혼인 (∞)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-8 border-t-2 border-dotted border-slate-500" />
                <span>측실 혼인</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-8 border-t-2 border-slate-700" />
                <span>적자 출생</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-8 border-t-2 border-dashed border-slate-500" />
                <span>서자 출생</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-8 border-t-2 border-dashed border-[#0D9488]" />
                <span className="text-[#0D9488] dark:text-[#2DD4BF]">
                  양자 입양 (▷)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-8 border-t-[2.5px] border-[#C59B27]" />
                <span className="text-[#9A7612] dark:text-[#E0B84C]">
                  비직계 계승 (▶)
                </span>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
