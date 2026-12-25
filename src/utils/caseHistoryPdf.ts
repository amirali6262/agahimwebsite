import {toPersianDigits} from './jalali';

export interface CaseHistoryPdfEntry {
  id: string;
  index: number;
  date: string;
  actionTitle: string;
  outcomeLabel?: string;
  resultingStatus: string;
}

export interface CaseHistoryPdfOptions {
  title: string;
  subtitle: string;
  statusLabel: string;
  isClosed: boolean;
  reportDate: string;
  entries: CaseHistoryPdfEntry[];
  fileName: string;
}

const PAGE_W = 1240;
const PAGE_H = 1754;
const MARGIN_X = 72;
const MARGIN_TOP = 64;
const MARGIN_BOTTOM = 78;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const RIGHT_X = PAGE_W - MARGIN_X;
const LEFT_X = MARGIN_X;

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
      if (ctx.measureText(word).width <= maxWidth) {
        current = word;
      } else {
        // Hard-break an extra-long single token
        let chunk = '';
        for (const ch of word) {
          const next = chunk + ch;
          if (ctx.measureText(next).width > maxWidth && chunk) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk = next;
          }
        }
        current = chunk;
      }
    } else {
      lines.push(word);
      current = '';
    }
  }
  if (current) lines.push(current);
  return lines;
}

function createPageCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is not available');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  ctx.direction = 'rtl';
  ctx.textBaseline = 'top';
  return {canvas, ctx};
}

function drawFullHeader(
  ctx: CanvasRenderingContext2D,
  fontFamily: string,
  options: CaseHistoryPdfOptions,
): number {
  let y = MARGIN_TOP;

  // Status badge on the left
  ctx.font = `700 21px ${fontFamily}`;
  const badgeText = options.statusLabel;
  const badgeW = Math.max(150, Math.min(340, ctx.measureText(badgeText).width + 44));
  const badgeH = 44;
  ctx.fillStyle = options.isClosed ? '#006058' : '#004AC6';
  drawRoundedRect(ctx, LEFT_X, y + 4, badgeW, badgeH, 12);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.fillText(badgeText, LEFT_X + badgeW / 2, y + 15, badgeW - 20);

  // Report date under status badge
  ctx.font = `500 18px ${fontFamily}`;
  ctx.fillStyle = '#475569';
  ctx.textAlign = 'left';
  ctx.fillText(`تاریخ گزارش: ${toPersianDigits(options.reportDate)}`, LEFT_X, y + badgeH + 18);

  // Title & subtitle on the right
  const rightColMaxW = CONTENT_W - badgeW - 36;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0B1C30';
  ctx.font = `800 34px ${fontFamily}`;
  ctx.fillText(options.title, RIGHT_X, y, rightColMaxW);
  y += 50;

  ctx.font = `500 19px ${fontFamily}`;
  ctx.fillStyle = '#434655';
  const subtitleLines = wrapText(ctx, options.subtitle, rightColMaxW);
  for (const line of subtitleLines) {
    ctx.fillText(line, RIGHT_X, y);
    y += 30;
  }

  y = Math.max(y + 12, MARGIN_TOP + 106);

  // Thick navy divider
  ctx.strokeStyle = '#0B1C30';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(LEFT_X, y);
  ctx.lineTo(RIGHT_X, y);
  ctx.stroke();

  return y + 26;
}

function drawContinuationHeader(
  ctx: CanvasRenderingContext2D,
  fontFamily: string,
  options: CaseHistoryPdfOptions,
): number {
  const y = MARGIN_TOP;
  ctx.font = `700 22px ${fontFamily}`;
  ctx.fillStyle = '#0B1C30';
  ctx.textAlign = 'right';
  ctx.fillText(options.title, RIGHT_X, y);

  ctx.font = `500 17px ${fontFamily}`;
  ctx.fillStyle = '#475569';
  ctx.textAlign = 'left';
  ctx.fillText(`تاریخ گزارش: ${toPersianDigits(options.reportDate)}`, LEFT_X, y + 4);

  const lineY = y + 40;
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(LEFT_X, lineY);
  ctx.lineTo(RIGHT_X, lineY);
  ctx.stroke();

  return lineY + 24;
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  fontFamily: string,
  pageNumber: number,
  totalPages: number,
  totalEntries: number,
) {
  const footerLineY = PAGE_H - MARGIN_BOTTOM;
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(LEFT_X, footerLineY);
  ctx.lineTo(RIGHT_X, footerLineY);
  ctx.stroke();

  ctx.font = `500 17px ${fontFamily}`;
  ctx.fillStyle = '#64748B';
  ctx.textAlign = 'right';
  ctx.fillText(
    `مجموع مراحل ثبت‌شده: ${toPersianDigits(totalEntries)}`,
    RIGHT_X,
    footerLineY + 18,
  );
  ctx.textAlign = 'left';
  ctx.fillText(
    `صفحه ${toPersianDigits(pageNumber)} از ${toPersianDigits(totalPages)}`,
    LEFT_X,
    footerLineY + 18,
  );
}

function drawTableColumnHeaders(
  ctx: CanvasRenderingContext2D,
  fontFamily: string,
  y: number,
): number {
  const headerH = 44;
  ctx.fillStyle = '#EFF4FF';
  drawRoundedRect(ctx, LEFT_X, y, CONTENT_W, headerH, 8);
  ctx.fill();

  ctx.font = `700 18px ${fontFamily}`;
  ctx.fillStyle = '#1E3A5F';
  ctx.textAlign = 'right';
  ctx.fillText('ردیف', RIGHT_X - 16, y + 12);
  ctx.fillText('تاریخ', RIGHT_X - 88, y + 12);
  ctx.fillText('شرح اقدام، نتیجه و وضعیت بعدی', RIGHT_X - 246, y + 12);

  return y + headerH + 8;
}

export async function downloadCaseHistoryPdf(
  options: CaseHistoryPdfOptions,
): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback fonts if font readiness rejects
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

  const pages: {canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D}[] = [];
  let currentPage = createPageCanvas();
  pages.push(currentPage);

  let y = drawFullHeader(currentPage.ctx, fontFamily, options);
  y = drawTableColumnHeaders(currentPage.ctx, fontFamily, y);

  const rowLineHeight = 32;
  const rowPadY = 14;
  const descColMaxW = CONTENT_W - 270;
  const maxBodyY = PAGE_H - MARGIN_BOTTOM - 22;

  if (options.entries.length === 0) {
    currentPage.ctx.font = `500 22px ${fontFamily}`;
    currentPage.ctx.fillStyle = '#64748B';
    currentPage.ctx.textAlign = 'center';
    currentPage.ctx.fillText(
      'هنوز اقدامی برای این پرونده ثبت نشده است.',
      PAGE_W / 2,
      y + 44,
    );
  } else {
    options.entries.forEach((entry, idx) => {
      const outcomePart = entry.outcomeLabel ? ` ← ${entry.outcomeLabel}` : '';
      const descText = `${entry.actionTitle}${outcomePart} → ${entry.resultingStatus}`;

      currentPage.ctx.font = `600 19px ${fontFamily}`;
      const descLines = wrapText(currentPage.ctx, descText, descColMaxW);
      const rowHeight = Math.max(
        rowLineHeight + rowPadY * 2,
        descLines.length * rowLineHeight + rowPadY * 2,
      );

      if (y + rowHeight > maxBodyY) {
        currentPage = createPageCanvas();
        pages.push(currentPage);
        y = drawContinuationHeader(currentPage.ctx, fontFamily, options);
        y = drawTableColumnHeaders(currentPage.ctx, fontFamily, y);
      }

      const ctx = currentPage.ctx;
      if (idx % 2 === 1) {
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(LEFT_X, y, CONTENT_W, rowHeight);
      }

      // Row index
      ctx.font = `700 19px ${fontFamily}`;
      ctx.fillStyle = '#004AC6';
      ctx.textAlign = 'right';
      ctx.fillText(`${toPersianDigits(entry.index)}.`, RIGHT_X - 18, y + rowPadY);

      // Date
      ctx.font = `500 19px ${fontFamily}`;
      ctx.fillStyle = '#475569';
      ctx.fillText(toPersianDigits(entry.date), RIGHT_X - 88, y + rowPadY);

      // Wrapped description
      ctx.font = `600 19px ${fontFamily}`;
      ctx.fillStyle = '#0B1C30';
      descLines.forEach((line, lineIdx) => {
        ctx.fillText(line, RIGHT_X - 246, y + rowPadY + lineIdx * rowLineHeight);
      });

      y += rowHeight;

      // Subtle divider line
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(LEFT_X, y);
      ctx.lineTo(RIGHT_X, y);
      ctx.stroke();
    });
  }

  // Stamp footers once total page count is known
  const totalPages = pages.length;
  pages.forEach((p, idx) => {
    drawFooter(p.ctx, fontFamily, idx + 1, totalPages, options.entries.length);
  });

  const {jsPDF} = await import('jspdf');
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();

  pages.forEach((p, idx) => {
    if (idx > 0) pdf.addPage();
    const imgData = p.canvas.toDataURL('image/png');
    pdf.addImage(imgData, 'PNG', 0, 0, pdfW, pdfH, undefined, 'FAST');
  });

  pdf.save(options.fileName);
}
