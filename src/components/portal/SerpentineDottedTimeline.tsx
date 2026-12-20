import React, {useEffect, useMemo, useState} from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  FileText,
  Plus,
  RotateCcw,
} from 'lucide-react';
import {toPersianDigits} from '../../utils/jalali';

export type DotTone = 'blue' | 'yellow' | 'green' | 'red' | 'voided';

export interface TimelineDotNode {
  id: string;
  stepNumber: number;
  title: string;
  shortDate: string;
  tone: DotTone;
  isVoided?: boolean;
  isLatest?: boolean;
  summaryLines: string[];
  summaryAmount?: string;
  onOpenForm?: () => void;
}

export interface NextPendingDotNode {
  label: string;
  summary: string;
  onClick: () => void;
}

interface SerpentineDottedTimelineProps {
  nodes: TimelineDotNode[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  nextActionNode?: NextPendingDotNode | null;
}

type RenderCell =
  | {kind: 'node'; node: TimelineDotNode; globalIdx: number}
  | {kind: 'next'; next: NextPendingDotNode; globalIdx: number};

const NODE_CIRCLE_TONES: Record<DotTone, string> = {
  green:
    'bg-[#10B981] text-white border-[#34D399]/75 ring-[5px] ring-[#10B981]/25',
  red: 'bg-[#EF4444] text-white border-[#F87171]/75 ring-[5px] ring-[#EF4444]/25',
  yellow:
    'bg-[#FACC15] text-[#111827] border-[#FEF08A]/85 ring-[5px] ring-[#FACC15]/25',
  blue: 'bg-[#3B82F6] text-white border-[#60A5FA]/75 ring-[5px] ring-[#3B82F6]/25',
  voided:
    'bg-rose-50 text-rose-500 border-dashed border-rose-400 ring-[4px] ring-rose-400/15 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-500 dark:ring-rose-500/20 aizome:bg-rose-950/60 aizome:text-rose-300 aizome:border-rose-500 aizome:ring-rose-500/20',
};

const SEGMENT_FROM_TONE: Record<DotTone, string> = {
  green: 'from-[#10B981]',
  red: 'from-[#EF4444]',
  yellow: 'from-[#FACC15]',
  blue: 'from-[#3B82F6]',
  voided: 'from-rose-400',
};

const SEGMENT_TO_TONE: Record<DotTone, string> = {
  green: 'to-[#10B981]',
  red: 'to-[#EF4444]',
  yellow: 'to-[#FACC15]',
  blue: 'to-[#3B82F6]',
  voided: 'to-rose-400',
};

const TRACK_BORDER_TONE: Record<DotTone, string> = {
  green: 'border-[#10B981]',
  red: 'border-[#EF4444]',
  yellow: 'border-[#FACC15]',
  blue: 'border-[#3B82F6]',
  voided: 'border-rose-400/75',
};

const STEM_TONE: Record<DotTone, string> = {
  green: 'bg-[#10B981]/75',
  red: 'bg-[#EF4444]/75',
  yellow: 'bg-[#FACC15]/80',
  blue: 'bg-[#3B82F6]/75',
  voided: 'bg-rose-400/50',
};

const TONE_INDICATOR_DOT: Record<DotTone, string> = {
  green: 'bg-[#10B981]',
  red: 'bg-[#EF4444]',
  yellow: 'bg-[#FACC15]',
  blue: 'bg-[#3B82F6]',
  voided: 'bg-rose-400',
};

const LABEL_CARD_TONES: Record<DotTone, string> = {
  green: 'border-[#10B981]/60 hover:border-[#10B981]',
  red: 'border-[#EF4444]/70 hover:border-[#EF4444]',
  yellow: 'border-[#FACC15]/65 hover:border-[#FACC15]',
  blue: 'border-[#3B82F6]/60 hover:border-[#3B82F6]',
  voided:
    'border-dashed border-rose-300/80 dark:border-rose-500/40 aizome:border-rose-400/40',
};

const LEGEND_ITEMS: ReadonlyArray<{
  tone: Exclude<DotTone, 'voided'>;
  label: string;
}> = [
  {tone: 'green', label: 'برگ تشخیص / قطعی / توافق'},
  {tone: 'red', label: 'ثبت اعتراض / مختومه'},
  {tone: 'yellow', label: 'ابلاغ دعوت به هیأت / کارشناسی'},
  {tone: 'blue', label: 'آراء هیأت‌ها و مراجع'},
];

function renderToneIcon(node: TimelineDotNode) {
  if (node.isVoided || node.tone === 'voided') {
    return <RotateCcw className="w-4 h-4" />;
  }
  switch (node.tone) {
    case 'green':
      return <Check className="w-4 h-4 stroke-[2.6]" />;
    case 'blue':
      return <FileText className="w-4 h-4" />;
    case 'yellow':
      return <Clock className="w-4 h-4" />;
    case 'red':
      return <AlertCircle className="w-4 h-4" />;
  }
}

export const TimelineSectionHeader: React.FC<{
  stepCount: number;
}> = ({stepCount}) => (
  <div className="pb-3.5 border-b border-slate-200/80 dark:border-[#2F6BFF]/25 aizome:border-[#DCDFE0]/15 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
    <div className="space-y-1">
      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <h3 className="text-sm sm:text-[15px] font-extrabold tracking-tight text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
          مسیر تعاملی مراحل پرونده
        </h3>
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65 tabular-nums">
          · {toPersianDigits(stepCount)} مرحله
        </span>
      </div>
      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65">
        برای مشاهدهٔ جزئیات روی نام مرحله کلیک کنید؛ برای ورود مستقیم به فرم،
        دایرهٔ هر مرحله را بزنید.
      </p>
    </div>

    <div
      aria-label="راهنمای رنگ و وضعیت مراحل"
      className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80"
    >
      {LEGEND_ITEMS.map((item) => (
        <span key={item.tone} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${TONE_INDICATOR_DOT[item.tone]}`}
          />
          <span className="whitespace-nowrap">{item.label}</span>
        </span>
      ))}
    </div>
  </div>
);

function getColsForWidth(width: number): number {
  if (width >= 1536) return 6;
  if (width >= 1280) return 5;
  if (width >= 1024) return 4;
  if (width >= 768) return 3;
  if (width >= 640) return 2;
  return 1;
}

export const SerpentineDottedTimeline: React.FC<
  SerpentineDottedTimelineProps
> = ({nodes, selectedId, onSelect, nextActionNode}) => {
  const [colsPerRow, setColsPerRow] = useState<number>(() =>
    typeof window !== 'undefined' ? getColsForWidth(window.innerWidth) : 5,
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    const onResize = () => {
      setColsPerRow(getColsForWidth(window.innerWidth));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const cells = useMemo<RenderCell[]>(() => {
    const list: RenderCell[] = nodes.map((node, idx) => ({
      kind: 'node',
      node,
      globalIdx: idx,
    }));
    if (nextActionNode) {
      list.push({
        kind: 'next',
        next: nextActionNode,
        globalIdx: nodes.length,
      });
    }
    return list;
  }, [nodes, nextActionNode]);

  const rows = useMemo<RenderCell[][]>(() => {
    if (colsPerRow <= 1) return [cells];
    const chunked: RenderCell[][] = [];
    for (let i = 0; i < cells.length; i += colsPerRow) {
      chunked.push(cells.slice(i, i + colsPerRow));
    }
    return chunked;
  }, [cells, colsPerRow]);

  // Mobile (< 640px): compact vertical track with colored icon circles & Persian stage name only
  if (colsPerRow <= 1) {
    return (
      <div className="relative pr-6 space-y-3 py-1" dir="rtl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[20px] top-5 bottom-5 w-0 border-r-[2.5px] border-dashed border-slate-300 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/30"
        />
        {cells.map((cell) => {
          if (cell.kind === 'next') {
            return (
              <div
                key="__next_action__"
                className="relative flex items-center gap-3.5"
              >
                <button
                  type="button"
                  onClick={cell.next.onClick}
                  aria-label={cell.next.label}
                  className="relative z-10 -mr-6 w-9 h-9 rounded-full border-2 border-slate-300 dark:border-slate-500 aizome:border-[#DCDFE0]/45 ring-[4px] ring-slate-200/70 dark:ring-slate-700/40 aizome:ring-[#DCDFE0]/12 bg-white dark:bg-[#0E1630] aizome:bg-[#1C2747] text-slate-400 dark:text-slate-300 aizome:text-[#FF7A40] flex items-center justify-center shrink-0 transition-transform duration-150 hover:scale-105"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={cell.next.onClick}
                  className="flex-1 text-right rounded-xl border border-dashed border-slate-300 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/30 bg-white/80 dark:bg-[#111B3A]/85 aizome:bg-[#16203B]/90 px-3 py-2 shadow-xs transition-colors hover:bg-white dark:hover:bg-[#152147] aizome:hover:bg-[#1E2B4F]"
                >
                  <p className="text-xs font-bold text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/85 leading-relaxed">
                    {cell.next.label}
                  </p>
                </button>
              </div>
            );
          }

          const {node} = cell;
          const isSelected = selectedId === node.id;
          const handleCircleClick = () => {
            if (node.onOpenForm) {
              node.onOpenForm();
            } else {
              onSelect(isSelected ? null : node.id);
            }
          };

          return (
            <div key={node.id} className="relative flex items-center gap-3.5">
              <button
                type="button"
                onClick={handleCircleClick}
                title={
                  node.onOpenForm
                    ? `ورود مستقیم به فرم ${node.title}`
                    : node.title
                }
                aria-label={
                  node.onOpenForm
                    ? `ورود مستقیم به فرم ${node.title}`
                    : node.title
                }
                className={`relative z-10 -mr-6 w-9 h-9 rounded-full border-2 flex items-center justify-center shrink-0 transition-transform duration-150 ${
                  NODE_CIRCLE_TONES[node.tone]
                } ${isSelected ? 'scale-105' : ''}`}
              >
                {renderToneIcon(node)}
              </button>

              <button
                type="button"
                onClick={() => onSelect(isSelected ? null : node.id)}
                aria-expanded={isSelected}
                className={`flex-1 min-w-0 text-right rounded-xl border px-3 py-2 shadow-xs transition-all duration-150 focus-visible:outline-none ${
                  node.isVoided ? 'opacity-75' : ''
                } ${
                  isSelected
                    ? 'bg-white dark:bg-[#16234B] aizome:bg-[#273661] border-[#1E3B2F] dark:border-[#5D89FF] aizome:border-[#FF5B14] ring-2 ring-[#1E3B2F]/15 dark:ring-[#2F6BFF]/30 aizome:ring-[#FF5B14]/25'
                    : `bg-white dark:bg-[#111B3A]/95 aizome:bg-[#16203B]/95 ${LABEL_CARD_TONES[node.tone]}`
                }`}
              >
                <p
                  className={`text-xs font-bold leading-relaxed ${
                    node.isVoided
                      ? 'line-through text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/55'
                      : isSelected
                        ? 'text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40]'
                        : node.tone === 'red'
                          ? 'text-rose-700 dark:text-rose-300 aizome:text-rose-300'
                          : 'text-slate-800 dark:text-[#F6F4EE] aizome:text-[#DCDFE0]'
                  }`}
                >
                  {node.title}
                  {node.shortDate && (
                    <span className="block text-[9px] font-normal leading-tight mt-0.5 text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/60 tabular-nums">
                      {toPersianDigits(node.shortDate)}
                    </span>
                  )}
                </p>
              </button>
            </div>
          );
        })}
      </div>
    );
  }

  // Desktop & Tablet: Full-Width Compact Serpentine Track with Top-Only Persian Stage Labels
  return (
    <div className="space-y-5 py-1">
      {rows.map((row, rowIndex) => {
        const isEvenRow = rowIndex % 2 === 0;
        const hasNextRow = rowIndex < rows.length - 1;
        const nextRowFirstCell = hasNextRow ? rows[rowIndex + 1][0] : undefined;

        return (
          <div
            key={`row_${rowIndex}`}
            dir={isEvenRow ? 'rtl' : 'ltr'}
            className="grid gap-0 items-stretch"
            style={{
              gridTemplateColumns: `repeat(${colsPerRow}, minmax(0, 1fr))`,
            }}
          >
            {row.map((cell, colIdx) => {
              const nextCellInRow =
                colIdx < row.length - 1 ? row[colIdx + 1] : undefined;
              const hasHorizontalNext = Boolean(nextCellInRow);
              const hasVerticalDrop = hasNextRow && colIdx === row.length - 1;
              const isLeadInNode = rowIndex === 0 && colIdx === 0;

              const cellId =
                cell.kind === 'node' ? cell.node.id : '__next_action__';
              const isHovered = hoveredId === cellId;

              const isRightmostVisual = isEvenRow
                ? colIdx === 0
                : colIdx === colsPerRow - 1;
              const isLeftmostVisual = isEvenRow
                ? colIdx === colsPerRow - 1
                : colIdx === 0;
              const popoverAlignClass = isRightmostVisual
                ? 'right-2'
                : isLeftmostVisual
                  ? 'left-2'
                  : 'left-1/2 -translate-x-1/2';

              const fromTone: DotTone =
                cell.kind === 'node' ? cell.node.tone : 'green';
              const toTone: DotTone =
                nextCellInRow?.kind === 'node'
                  ? nextCellInRow.node.tone
                  : fromTone;
              const connectsToNextPending = nextCellInRow?.kind === 'next';
              const uTurnToNextPending = nextRowFirstCell?.kind === 'next';

              const renderLabelBox = () => {
                if (cell.kind === 'next') {
                  return (
                    <button
                      type="button"
                      onClick={cell.next.onClick}
                      className="w-full max-w-[190px] rounded-xl border border-dashed border-slate-300 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/30 bg-white/85 dark:bg-[#111B3A]/85 aizome:bg-[#16203B]/90 px-2.5 py-1.5 shadow-xs text-center transition-all duration-150 hover:bg-white dark:hover:bg-[#152147] aizome:hover:bg-[#1F2D54] hover:border-[#1E3B2F]/60 dark:hover:border-[#5D89FF] aizome:hover:border-[#FF5B14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3B2F]/30 dark:focus-visible:ring-[#2F6BFF]/45 aizome:focus-visible:ring-[#FF5B14]"
                    >
                      <span className="block text-[11px] font-bold leading-[1.35] text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/85 line-clamp-2">
                        {cell.next.label}
                      </span>
                    </button>
                  );
                }

                const {node} = cell;
                const isSelected = selectedId === node.id;

                return (
                  <button
                    type="button"
                    onClick={() => onSelect(isSelected ? null : node.id)}
                    aria-expanded={isSelected}
                    className={`w-full max-w-[210px] rounded-xl border px-2.5 py-1.5 shadow-xs text-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3B2F]/40 dark:focus-visible:ring-[#2F6BFF]/50 aizome:focus-visible:ring-[#FF5B14] ${
                      node.isVoided ? 'opacity-75' : ''
                    } ${
                      isSelected
                        ? 'bg-white dark:bg-[#16234B] aizome:bg-[#273661] border-[#1E3B2F] dark:border-[#5D89FF] aizome:border-[#FF5B14] ring-2 ring-[#1E3B2F]/15 dark:ring-[#2F6BFF]/30 aizome:ring-[#FF5B14]/25 shadow-sm'
                        : `bg-white dark:bg-[#111B3A]/95 aizome:bg-[#16203B]/95 hover:shadow-sm ${LABEL_CARD_TONES[node.tone]}`
                    }`}
                  >
                    <span
                      className={`block text-[11px] font-bold leading-[1.35] line-clamp-2 ${
                        node.isVoided
                          ? 'line-through text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/55'
                          : isSelected
                            ? 'text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40]'
                            : node.tone === 'red'
                              ? 'text-rose-700 dark:text-rose-300 aizome:text-rose-300'
                              : 'text-slate-800 dark:text-[#F6F4EE] aizome:text-[#DCDFE0]'
                      }`}
                    >
                      {node.title}
                      {node.shortDate && (
                        <span className="block text-[9px] font-normal leading-tight mt-0.5 text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/60 tabular-nums">
                          {toPersianDigits(node.shortDate)}
                        </span>
                      )}
                    </span>
                  </button>
                );
              };

              const renderStem = () => {
                if (cell.kind === 'next') {
                  return (
                    <span
                      aria-hidden="true"
                      className="w-[1.5px] h-1.5 bg-slate-300/80 dark:bg-slate-600/70 aizome:bg-[#DCDFE0]/25 shrink-0"
                    />
                  );
                }
                return (
                  <span
                    aria-hidden="true"
                    className={`w-[1.5px] h-1.5 shrink-0 ${STEM_TONE[cell.node.tone]}`}
                  />
                );
              };

              return (
                <div
                  key={cellId}
                  dir="rtl"
                  onMouseEnter={() => setHoveredId(cellId)}
                  onMouseLeave={() =>
                    setHoveredId((cur) => (cur === cellId ? null : cur))
                  }
                  className="relative flex flex-col items-stretch px-3.5"
                >
                  {/* 1. Top-Only Label Lane (fixed 56px height keeps all track lines perfectly aligned) */}
                  <div className="h-[56px] flex flex-col items-center justify-end relative z-10">
                    {renderLabelBox()}
                    {renderStem()}
                  </div>

                  {/* 2. Center Serpentine Track & Icon Circle Lane (48px; exact vertical center at 56 + 24 = 80px) */}
                  <div className="h-12 relative flex items-center justify-center">
                    {/* Subtle lead-in segment entering the first stage */}
                    {isLeadInNode && cell.kind === 'node' && (
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 right-2 w-[calc(50%-8px)] h-[3px] rounded-full bg-gradient-to-l ${SEGMENT_FROM_TONE[cell.node.tone]} ${SEGMENT_TO_TONE[cell.node.tone]} z-0 opacity-85`}
                      />
                    )}

                    {/* Horizontal Connector Rail between adjacent circles */}
                    {hasHorizontalNext &&
                      (connectsToNextPending ? (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1/2 -translate-y-1/2 h-0 border-t-[3px] border-dashed border-slate-300 dark:border-slate-600 aizome:border-[#DCDFE0]/30 z-0"
                          style={
                            isEvenRow
                              ? {right: '50%', width: '100%'}
                              : {left: '50%', width: '100%'}
                          }
                        />
                      ) : (
                        <div
                          aria-hidden="true"
                          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 h-[3px] z-0 ${
                            isEvenRow ? 'bg-gradient-to-l' : 'bg-gradient-to-r'
                          } ${SEGMENT_FROM_TONE[fromTone]} ${SEGMENT_TO_TONE[toTone]}`}
                          style={
                            isEvenRow
                              ? {right: '50%', width: '100%'}
                              : {left: '50%', width: '100%'}
                          }
                        />
                      ))}

                    {/* Circle Node */}
                    {cell.kind === 'next' ? (
                      <button
                        type="button"
                        onClick={cell.next.onClick}
                        onFocus={() => setHoveredId(cellId)}
                        onBlur={() =>
                          setHoveredId((cur) => (cur === cellId ? null : cur))
                        }
                        aria-label={cell.next.label}
                        className="relative z-10 w-9 h-9 rounded-full border-2 border-slate-300 dark:border-slate-500 aizome:border-[#DCDFE0]/45 ring-[5px] ring-slate-200/70 dark:ring-slate-700/40 aizome:ring-[#DCDFE0]/12 bg-white dark:bg-[#0E1630] aizome:bg-[#1C2747] text-slate-400 dark:text-slate-300 aizome:text-[#FF7A40] flex items-center justify-center shadow-xs transition-transform duration-150 hover:scale-105 hover:border-[#1E3B2F] dark:hover:border-[#5D89FF] aizome:hover:border-[#FF5B14] focus-visible:outline-none"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    ) : (
                      (() => {
                        const {node} = cell;
                        const isSelected = selectedId === node.id;
                        const isLatestActive = Boolean(
                          node.isLatest && !node.isVoided,
                        );
                        const handleCircleClick = () => {
                          if (node.onOpenForm) {
                            node.onOpenForm();
                          } else {
                            onSelect(isSelected ? null : node.id);
                          }
                        };

                        return (
                          <button
                            type="button"
                            onClick={handleCircleClick}
                            onFocus={() => setHoveredId(node.id)}
                            onBlur={() =>
                              setHoveredId((cur) =>
                                cur === node.id ? null : cur,
                              )
                            }
                            title={
                              node.onOpenForm
                                ? `ورود مستقیم به فرم ${node.title}`
                                : node.title
                            }
                            aria-label={
                              node.onOpenForm
                                ? `ورود مستقیم به فرم ${node.title}`
                                : node.title
                            }
                            className={`relative z-10 w-9 h-9 rounded-full border-2 flex items-center justify-center shadow-xs transition-transform duration-150 focus-visible:outline-none ${
                              NODE_CIRCLE_TONES[node.tone]
                            } ${
                              isSelected
                                ? 'scale-110 ring-offset-2 ring-offset-[#FAF4E6] dark:ring-offset-[#0E1630] aizome:ring-offset-[#222F55]'
                                : isLatestActive
                                  ? 'scale-105 hover:scale-110'
                                  : 'hover:scale-110'
                            }`}
                          >
                            {renderToneIcon(node)}
                          </button>
                        );
                      })()
                    )}
                  </div>

                  {/* Smooth Semicircular U-Turn Connector between Row N (80px) and Row N+1 (80px) */}
                  {hasVerticalDrop && (
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute z-0 ${
                        uTurnToNextPending
                          ? 'border-dashed border-slate-300 dark:border-slate-600 aizome:border-[#DCDFE0]/30'
                          : `border-solid ${TRACK_BORDER_TONE[fromTone]}`
                      } ${
                        isEvenRow
                          ? 'border-t-[3px] border-l-[3px] border-b-[3px] rounded-l-full'
                          : 'border-t-[3px] border-r-[3px] border-b-[3px] rounded-r-full'
                      }`}
                      style={
                        isEvenRow
                          ? {
                              top: '80px',
                              height: 'calc(100% + 20px)',
                              left: '4px',
                              width: 'calc(50% - 4px)',
                            }
                          : {
                              top: '80px',
                              height: 'calc(100% + 20px)',
                              right: '4px',
                              width: 'calc(50% - 4px)',
                            }
                      }
                    />
                  )}

                  {/* Hover Quick Summary Tooltip — opens upward on last multi-row line to avoid bottom scroll overflow */}
                  {cell.kind === 'node' &&
                    isHovered &&
                    selectedId !== cell.node.id && (
                      <div
                        role="tooltip"
                        className={`pointer-events-none absolute z-40 w-64 rounded-xl border border-slate-200 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/30 bg-white dark:bg-[#0E1630] aizome:bg-[#16203B] p-3 shadow-xl text-right space-y-1.5 ${popoverAlignClass} ${
                          rows.length > 1 && rowIndex === rows.length - 1
                            ? 'bottom-[110px]'
                            : 'top-[106px]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-extrabold text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0] truncate">
                            {cell.node.title}
                          </span>
                          <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 shrink-0 tabular-nums">
                            {toPersianDigits(cell.node.shortDate)}
                          </span>
                        </div>

                        {cell.node.summaryLines.length > 0 && (
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80 space-y-0.5 leading-relaxed">
                            {cell.node.summaryLines.map((line, i) => (
                              <p key={i}>{line}</p>
                            ))}
                          </div>
                        )}

                        {cell.node.summaryAmount && (
                          <p className="text-[11px] font-bold text-[#1E3B2F] dark:text-[#90AEFF] aizome:text-[#FF7A40] tabular-nums pt-1.5 border-t border-slate-100 dark:border-slate-800 aizome:border-[#DCDFE0]/15">
                            {cell.node.summaryAmount}
                          </p>
                        )}

                        <p className="text-[10px] text-slate-400 dark:text-slate-500 aizome:text-[#DCDFE0]/55 pt-0.5">
                          {cell.node.onOpenForm
                            ? 'کلیک روی نام: جزئیات · کلیک روی دایره: ورود به فرم'
                            : 'برای مشاهدهٔ جزئیات روی نام مرحله کلیک کنید'}
                        </p>
                      </div>
                    )}

                  {cell.kind === 'next' && isHovered && (
                    <div
                      role="tooltip"
                      className={`pointer-events-none absolute z-40 w-60 rounded-xl border border-slate-200 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/30 bg-white dark:bg-[#0E1630] aizome:bg-[#16203B] p-3 shadow-xl text-right space-y-1 ${popoverAlignClass} ${
                        rows.length > 1 && rowIndex === rows.length - 1
                          ? 'bottom-[110px]'
                          : 'top-[106px]'
                      }`}
                    >
                      <p className="text-xs font-extrabold text-[#1E3B2F] dark:text-white aizome:text-[#DCDFE0]">
                        {cell.next.label}
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0]/80 leading-relaxed">
                        {cell.next.summary}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};
