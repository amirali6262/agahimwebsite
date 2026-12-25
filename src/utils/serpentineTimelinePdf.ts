import type {DotTone, TimelineDotNode} from '../components/portal/SerpentineDottedTimeline';
import {toPersianDigits} from './jalali';

export interface SerpentineTimelinePdfOptions {
  title: string;
  subtitle: string;
  reportDate: string;
  nodes: TimelineDotNode[];
  fileName: string;
}

const PAGE_W = 1754;
const PAGE_H = 1240;
const MARGIN_X = 76;
const MARGIN_TOP = 60;
const MARGIN_BOTTOM = 70;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const RIGHT_X = PAGE_W - MARGIN_X;
const LEFT_X = MARGIN_X;

const COLS_PER_ROW = 5;
const ROWS_PER_PAGE = 3;
const ROW_STRIDE = 270;
const TRACK_OFFSET_Y = 148;
const CIRCLE_R = 24;

const TONE_COLORS: Record<
  DotTone,
  {fill: string; ring: string; border: string; text: string; glyph: string}
> = {
  green: {
    fill: '#10B981',
    ring: 'rgba(16, 185, 129, 0.22)',
    border: '#10B981',
    text: '#0B1C30',
    glyph: '#FFFFFF',
  },
  red: {
    fill: '#EF4444',
    ring: 'rgba(239, 68, 68, 0.22)',
    border: '#EF4444',
    text: '#991B1B',
    glyph: '#FFFFFF',
  },
  yellow: {
    fill: '#FACC15',
    ring: 'rgba(250, 204, 21, 0.26)',
    border: '#EAB308',
    text: '#0B1C30',
    glyph: '#111827',
  },
  blue: {
    fill: '#3B82F6',
    ring: 'rgba(59, 130, 246, 0.22)',
    border: '#3B82F6',
    text: '#0B1C30',
    glyph: '#FFFFFF',
  },
  voided: {
    fill: '#FEE2E2',
    ring: 'rgba(191, 7, 21, 0.16)',
    border: '#BF0715',
    text: '#64748B',
    glyph: '#93000B',
  },
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else if (current) {
      lines.push(current);
      if (lines.length === maxLines) {
        const last = lines[lines.length - 1];
        lines[lines.length - 1] =
          last.length > 3 ? `${last.slice(0, -1)}…` : last;
        return lines;
      }
      current = word;
    } else {
      lines.push(word);
      if (lines.length === maxLines) return lines;
      current = '';
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

function drawChevronBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  direction: 'left' | 'right' | 'down',
  color: string,
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 11, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = color;
  ctx.stroke();

  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const s = 4.2;
  if (direction === 'left') {
    ctx.moveTo(cx + s * 0.6, cy - s);
    ctx.lineTo(cx - s * 0.7, cy);
    ctx.lineTo(cx + s * 0.6, cy + s);
  } else if (direction === 'right') {
    ctx.moveTo(cx - s * 0.6, cy - s);
    ctx.lineTo(cx + s * 0.7, cy);
    ctx.lineTo(cx - s * 0.6, cy + s);
  } else {
    ctx.moveTo(cx - s, cy - s * 0.5);
    ctx.lineTo(cx, cy + s * 0.75);
    ctx.lineTo(cx + s, cy - s * 0.5);
  }
  ctx.stroke();
  ctx.restore();
}

function drawNodeGlyph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  tone: DotTone,
) {
  const glyphColor = TONE_COLORS[tone].glyph;
  ctx.save();
  ctx.strokeStyle = glyphColor;
  ctx.fillStyle = glyphColor;
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (tone === 'green') {
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 1);
    ctx.lineTo(cx - 2, cy + 7);
    ctx.lineTo(cx + 9, cy - 6);
    ctx.stroke();
  } else if (tone === 'red') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx, cy + 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy + 8, 1.9, 0, Math.PI * 2);
    ctx.fill();
  } else if (tone === 'yellow') {
    ctx.beginPath();
    ctx.arc(cx, cy, 8.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - 4.5);
    ctx.lineTo(cx, cy + 0.5);
    ctx.lineTo(cx + 3.8, cy + 2.5);
    ctx.stroke();
  } else if (tone === 'blue') {
    drawRoundedRect(ctx, cx - 7, cy - 9, 14, 18, 2.5);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 3.5, cy - 3);
    ctx.lineTo(cx + 3.5, cy - 3);
    ctx.moveTo(cx - 3.5, cy + 1.5);
    ctx.lineTo(cx + 3.5, cy + 1.5);
    ctx.moveTo(cx - 3.5, cy + 5.5);
    ctx.lineTo(cx + 1.5, cy + 5.5);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy, 7.5, Math.PI * 0.15, Math.PI * 1.75);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 4.5, cy - 8);
    ctx.lineTo(cx + 5.8, cy - 2.5);
    ctx.lineTo(cx + 0.6, cy - 3.6);
    ctx.stroke();
  }
  ctx.restore();
}

function createPageCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is not available');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  ctx.direction = 'rtl';
  ctx.textBaseline = 'top';
  return {canvas, ctx};
}

function drawHeader(
  ctx: CanvasRenderingContext2D,
  fontFamily: string,
  options: SerpentineTimelinePdfOptions,
): number {
  const y = MARGIN_TOP;

  // Stage count pill on the left
  const badgeText = `${toPersianDigits(options.nodes.length)} مرحله`;
  ctx.font = `700 20px ${fontFamily}`;
  const badgeW = Math.max(130, ctx.measureText(badgeText).width + 40);
  const badgeH = 42;
  ctx.fillStyle = '#004AC6';
  drawRoundedRect(ctx, LEFT_X, y + 4, badgeW, badgeH, 12);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.fillText(badgeText, LEFT_X + badgeW / 2, y + 14);

  ctx.font = `500 17px ${fontFamily}`;
  ctx.fillStyle = '#475569';
  ctx.textAlign = 'left';
  ctx.fillText(
    `تاریخ گزارش: ${toPersianDigits(options.reportDate)}`,
    LEFT_X,
    y + badgeH + 16,
  );

  // Title & subtitle on the right
  const rightMaxW = CONTENT_W - badgeW - 40;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0B1C30';
  ctx.font = `800 32px ${fontFamily}`;
  ctx.fillText(options.title, RIGHT_X, y, rightMaxW);

  ctx.font = `500 19px ${fontFamily}`;
  ctx.fillStyle = '#434655';
  ctx.fillText(options.subtitle, RIGHT_X, y + 48, rightMaxW);

  const dividerY = y + 98;
  ctx.strokeStyle = '#0B1C30';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(LEFT_X, dividerY);
  ctx.lineTo(RIGHT_X, dividerY);
  ctx.stroke();

  return dividerY + 34;
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  fontFamily: string,
  pageNumber: number,
  totalPages: number,
  totalNodes: number,
) {
  const lineY = PAGE_H - MARGIN_BOTTOM;
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(LEFT_X, lineY);
  ctx.lineTo(RIGHT_X, lineY);
  ctx.stroke();

  ctx.font = `500 17px ${fontFamily}`;
  ctx.fillStyle = '#64748B';
  ctx.textAlign = 'right';
  ctx.fillText(
    `مجموع مراحل مسیر تعاملی: ${toPersianDigits(totalNodes)}`,
    RIGHT_X,
    lineY + 18,
  );
  ctx.textAlign = 'left';
  ctx.fillText(
    `صفحه ${toPersianDigits(pageNumber)} از ${toPersianDigits(totalPages)}`,
    LEFT_X,
    lineY + 18,
  );
}

export async function downloadSerpentineTimelinePdf(
  options: SerpentineTimelinePdfOptions,
): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font load errors and continue with fallback stack
    }
  }

  const bodyFont =
    typeof window !== 'undefined'
      ? window.getComputedStyle(document.body).fontFamily
      : '';
  const fontFamily =
    bodyFont && bodyFont.trim().length > 0
      ? bodyFont
      : "'IRANSansX', 'IRANSans', 'Vazirmatn', Tahoma, sans-serif";

  // Chunk nodes into visual rows of COLS_PER_ROW
  const allRows: TimelineDotNode[][] = [];
  for (let i = 0; i < options.nodes.length; i += COLS_PER_ROW) {
    allRows.push(options.nodes.slice(i, i + COLS_PER_ROW));
  }
  if (allRows.length === 0) allRows.push([]);

  // Paginate rows across landscape A4 pages
  const pageRowChunks: TimelineDotNode[][][] = [];
  for (let i = 0; i < allRows.length; i += ROWS_PER_PAGE) {
    pageRowChunks.push(allRows.slice(i, i + ROWS_PER_PAGE));
  }

  const trackMarginSide = 68;
  const usableTrackW = CONTENT_W - trackMarginSide * 2;
  const colW = usableTrackW / COLS_PER_ROW;

  const pages: HTMLCanvasElement[] = [];

  pageRowChunks.forEach((rowsOnPage, pageIdx) => {
    const {canvas, ctx} = createPageCanvas();
    pages.push(canvas);
    const bodyStartY = drawHeader(ctx, fontFamily, options);

    if (options.nodes.length === 0) {
      ctx.font = `500 24px ${fontFamily}`;
      ctx.fillStyle = '#64748B';
      ctx.textAlign = 'center';
      ctx.fillText(
        'هنوز مرحله‌ای برای این پرونده ثبت نشده است.',
        PAGE_W / 2,
        PAGE_H / 2,
      );
      return;
    }

    rowsOnPage.forEach((row, localRowIdx) => {
      const globalRowIdx = pageIdx * ROWS_PER_PAGE + localRowIdx;
      const isEvenRow = globalRowIdx % 2 === 0;
      const rowTopY = bodyStartY + localRowIdx * ROW_STRIDE;
      const trackY = rowTopY + TRACK_OFFSET_Y;

      const getColCenterX = (colIdx: number) =>
        isEvenRow
          ? RIGHT_X - trackMarginSide - colW * (colIdx + 0.5)
          : LEFT_X + trackMarginSide + colW * (colIdx + 0.5);

      // Lead-in segment on very first node
      if (globalRowIdx === 0 && row.length > 0) {
        const firstX = getColCenterX(0);
        ctx.strokeStyle = TONE_COLORS[row[0].tone].border;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(firstX + colW * 0.42, trackY);
        ctx.lineTo(firstX, trackY);
        ctx.stroke();
      }

      // Draw horizontal connectors + 2 directional arrows
      for (let colIdx = 0; colIdx < row.length - 1; colIdx++) {
        const fromNode = row[colIdx];
        const toNode = row[colIdx + 1];
        const x1 = getColCenterX(colIdx);
        const x2 = getColCenterX(colIdx + 1);

        const grad = ctx.createLinearGradient(x1, trackY, x2, trackY);
        grad.addColorStop(0, TONE_COLORS[fromNode.tone].border);
        grad.addColorStop(1, TONE_COLORS[toNode.tone].border);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, trackY);
        ctx.lineTo(x2, trackY);
        ctx.stroke();

        // Two directional chevron arrow badges along the segment
        const arrowColor = '#004AC6';
        const dir = isEvenRow ? 'left' : 'right';
        const ax1 = x1 + (x2 - x1) * 0.36;
        const ax2 = x1 + (x2 - x1) * 0.64;
        drawChevronBadge(ctx, ax1, trackY, dir, arrowColor);
        drawChevronBadge(ctx, ax2, trackY, dir, arrowColor);
      }

      // Draw smooth semicircular U-turn curve down to next row on same page
      const hasNextRowOnPage = localRowIdx < rowsOnPage.length - 1;
      if (hasNextRowOnPage && row.length > 0) {
        const lastNode = row[row.length - 1];
        const endX = getColCenterX(row.length - 1);
        const nextTrackY = trackY + ROW_STRIDE;
        const arcR = ROW_STRIDE / 2;
        const arcColor = TONE_COLORS[lastNode.tone].border;

        ctx.save();
        ctx.strokeStyle = arcColor;
        ctx.lineWidth = 5;
        ctx.beginPath();
        if (isEvenRow) {
          const arcCenterX = LEFT_X + arcR + 24;
          ctx.moveTo(endX, trackY);
          ctx.lineTo(arcCenterX, trackY);
          ctx.arc(
            arcCenterX,
            trackY + arcR,
            arcR,
            -Math.PI / 2,
            Math.PI / 2,
            true,
          );
          ctx.lineTo(endX, nextTrackY);
          ctx.stroke();
          // Two downward arrows on the left arc edge
          const outerX = arcCenterX - arcR;
          drawChevronBadge(ctx, outerX, trackY + arcR * 0.68, 'down', '#004AC6');
          drawChevronBadge(ctx, outerX, trackY + arcR * 1.32, 'down', '#004AC6');
        } else {
          const arcCenterX = RIGHT_X - arcR - 24;
          ctx.moveTo(endX, trackY);
          ctx.lineTo(arcCenterX, trackY);
          ctx.arc(
            arcCenterX,
            trackY + arcR,
            arcR,
            -Math.PI / 2,
            Math.PI / 2,
            false,
          );
          ctx.lineTo(endX, nextTrackY);
          ctx.stroke();
          // Two downward arrows on the right arc edge
          const outerX = arcCenterX + arcR;
          drawChevronBadge(ctx, outerX, trackY + arcR * 0.68, 'down', '#004AC6');
          drawChevronBadge(ctx, outerX, trackY + arcR * 1.32, 'down', '#004AC6');
        }
        ctx.restore();
      }

      // Draw each node's label card, vertical stem, and colored circle
      row.forEach((node, colIdx) => {
        const cx = getColCenterX(colIdx);
        const palette = TONE_COLORS[node.tone];

        // Label card above circle
        const cardW = Math.min(242, colW - 22);
        const cardH = 88;
        const cardX = cx - cardW / 2;
        const cardY = trackY - CIRCLE_R - 22 - cardH;

        ctx.save();
        ctx.fillStyle = '#FFFFFF';
        drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 12);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = palette.border;
        if (node.isVoided) ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.restore();

        // Title inside card
        ctx.font = `700 17px ${fontFamily}`;
        ctx.fillStyle = palette.text;
        ctx.textAlign = 'center';
        const titleLines = wrapText(ctx, node.title, cardW - 22, 2);
        const titleStartY =
          titleLines.length === 1 ? cardY + 20 : cardY + 11;
        titleLines.forEach((line, i) => {
          ctx.fillText(line, cx, titleStartY + i * 24, cardW - 18);
        });

        // Short Jalali date inside card
        if (node.shortDate) {
          ctx.font = `500 14px ${fontFamily}`;
          ctx.fillStyle = '#64748B';
          ctx.fillText(
            toPersianDigits(node.shortDate),
            cx,
            cardY + cardH - 25,
            cardW - 18,
          );
        }

        // Vertical stem connecting label card to circle
        ctx.strokeStyle = palette.border;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cx, cardY + cardH);
        ctx.lineTo(cx, trackY - CIRCLE_R - 2);
        ctx.stroke();

        // Outer soft halo ring
        ctx.beginPath();
        ctx.arc(cx, trackY, CIRCLE_R + 7, 0, Math.PI * 2);
        ctx.fillStyle = palette.ring;
        ctx.fill();

        // Main colored circle
        ctx.beginPath();
        ctx.arc(cx, trackY, CIRCLE_R, 0, Math.PI * 2);
        ctx.fillStyle = palette.fill;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = node.isVoided ? palette.border : '#FFFFFF';
        ctx.stroke();

        // White/dark glyph icon inside circle
        drawNodeGlyph(ctx, cx, trackY, node.tone);
      });
    });
  });

  // Draw footers now that totalPages is known
  const totalPages = pages.length;
  pages.forEach((canvas, idx) => {
    const ctx = canvas.getContext('2d');
    if (ctx) {
      drawFooter(ctx, fontFamily, idx + 1, totalPages, options.nodes.length);
    }
  });

  const {jsPDF} = await import('jspdf');
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();

  pages.forEach((canvas, idx) => {
    if (idx > 0) pdf.addPage();
    pdf.addImage(
      canvas.toDataURL('image/png'),
      'PNG',
      0,
      0,
      pdfW,
      pdfH,
      undefined,
      'FAST',
    );
  });

  pdf.save(options.fileName);
}
