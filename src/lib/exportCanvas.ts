import { getNodesBounds, getViewportForBounds, type Node } from '@xyflow/react';
import { toPng, toSvg } from 'html-to-image';
import { jsPDF } from 'jspdf';
import type { SeonwonNodeData } from '@/types/seonwon';

const IMAGE_WIDTH = 2400;
const IMAGE_HEIGHT = 1600;

function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.setAttribute('download', filename);
  a.setAttribute('href', dataUrl);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function getSafeFilename(title: string, ext: string): string {
  const clean = title.replace(/[^\w가-힣\s-]/g, '').trim() || 'seonwon';
  return `${clean}.${ext}`;
}

export async function exportCanvasImage(
  format: 'png' | 'svg' | 'pdf',
  nodes: Node<SeonwonNodeData>[],
  title: string,
  isDark: boolean,
): Promise<void> {
  const viewportEl = document.querySelector(
    '.react-flow__viewport',
  ) as HTMLElement | null;

  if (!viewportEl || nodes.length === 0) {
    throw new Error('내보낼 캔버스 노드가 없습니다.');
  }

  const nodesBounds = getNodesBounds(nodes);
  const viewport = getViewportForBounds(
    nodesBounds,
    IMAGE_WIDTH,
    IMAGE_HEIGHT,
    0.2,
    1.5,
    0.12,
  );

  const backgroundColor = isDark ? '#12161C' : '#F9F8F4';
  const commonOptions = {
    backgroundColor,
    width: IMAGE_WIDTH,
    height: IMAGE_HEIGHT,
    style: {
      width: `${IMAGE_WIDTH}px`,
      height: `${IMAGE_HEIGHT}px`,
      transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
    },
    pixelRatio: 2,
    filter: (node: HTMLElement) => {
      if (node.classList?.contains('react-flow__handle')) return false;
      return true;
    },
  };

  if (format === 'svg') {
    const svgUrl = await toSvg(viewportEl, commonOptions);
    downloadDataUrl(svgUrl, getSafeFilename(title, 'svg'));
    return;
  }

  const pngUrl = await toPng(viewportEl, commonOptions);
  if (format === 'png') {
    downloadDataUrl(pngUrl, getSafeFilename(title, 'png'));
    return;
  }

  // PDF Export
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'px',
    format: [IMAGE_WIDTH, IMAGE_HEIGHT + 80],
  });
  pdf.setFillColor(isDark ? 18 : 249, isDark ? 22 : 248, isDark ? 28 : 244);
  pdf.rect(0, 0, IMAGE_WIDTH, IMAGE_HEIGHT + 80, 'F');
  pdf.setTextColor(isDark ? 241 : 30, isDark ? 239 : 36, isDark ? 234 : 43);
  pdf.setFontSize(28);
  pdf.text(`선원 — ${title}`, 48, 52);
  pdf.addImage(pngUrl, 'PNG', 0, 80, IMAGE_WIDTH, IMAGE_HEIGHT);
  pdf.save(getSafeFilename(title, 'pdf'));
}
