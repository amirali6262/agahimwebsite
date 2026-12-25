import React, {useEffect, useMemo, useState} from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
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
    'bg-[var(--p-error-bg)] text-[var(--p-error-text)] border-dashed border-[var(--p-error)] ring-[4px] ring-[var(--p-error)]/20',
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
    'border-dashed border-[var(--p-error)]/55',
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
  <div className="pb-3.5 border-b border-[var(--p-border)]/70 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
    <div className="space-y-1">
      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <h3 className="text-sm sm:text-[15px] font-extrabold tracking-tight text-[var(--p-text)]">
          مسیر تعاملی مراحل پرونده
        </h3>
        <span className="text-xs font-semibold text-[var(--p-text-muted)] tabular-nums">
          · {toPersianDigits(stepCount)} مرحله
        </span>
      </div>
      <p className="text-[11px] leading-relaxed text-[var(--p-text-muted)]">
        برای مشاهدهٔ جزئیات روی نام مرحله کلیک کنید؛ برای ورود مستقیم به فرم،
        دایرهٔ هر مرحله را بزنید.
      </p>
    </div>

    <div
      aria-label="راهنمای رنگ و وضعیت مراحل"
      className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[var(--p-text-muted)]"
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
          className="pointer-events-none absolute right-[20px] top-5 bottom-5 w-0 border-r-[2.5px] border-dashed border-[var(--p-border)]"
        />
        {cells.map((cell) => {
          if (cell.kind === 'next') {
            return (
              <div
                key="__next_action__"
                className="relative flex items-center gap-3.5"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-[14px] -top-[20px] flex flex-col items-center -space-y-1.5 text-[var(--p-text-muted)] z-10"
                >
                  <ChevronDown className="w-3 h-3 stroke-[2.8]" />
                  <ChevronDown className="w-3 h-3 stroke-[2.8]" />
                </span>
                <button
                  type="button"
                  onClick={cell.next.onClick}
                  aria-label={cell.next.label}
                  className="relative z-10 -mr-6 w-9 h-9 rounded-full border-2 border-[var(--p-border)] ring-[4px] ring-[var(--p-surface-low)] bg-[var(--p-surface-card)] text-[var(--p-text-muted)] flex items-center justify-center shrink-0 transition-transform duration-150 hover:scale-105 hover:border-[var(--p-primary)] hover:text-[var(--p-primary-text)]"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={cell.next.onClick}
                  className="flex-1 text-right rounded-xl border border-dashed border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 shadow-xs transition-colors hover:border-[var(--p-primary)] hover:bg-[var(--p-surface-container)]"
                >
                  <p className="text-xs font-bold text-[var(--p-text-muted)] leading-relaxed">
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
              {cell.globalIdx > 0 && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-[14px] -top-[20px] flex flex-col items-center -space-y-1.5 text-[var(--p-primary-text)] z-10"
                >
                  <ChevronDown className="w-3 h-3 stroke-[2.8]" />
                  <ChevronDown className="w-3 h-3 stroke-[2.8]" />
                </span>
              )}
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
                    ? 'bg-[var(--p-surface-container)] border-[var(--p-primary)] ring-2 ring-[var(--p-primary)]/20'
                    : `bg-[var(--p-surface-card)] ${LABEL_CARD_TONES[node.tone]}`
                }`}
              >
                <p
                  className={`text-xs font-bold leading-relaxed ${
                    node.isVoided
                      ? 'line-through text-[var(--p-text-muted)]'
                      : isSelected
                        ? 'text-[var(--p-primary-text)]'
                        : node.tone === 'red'
                          ? 'text-[var(--p-error-text)]'
                          : 'text-[var(--p-text)]'
                  }`}
                >
                  {node.title}
                  {node.shortDate && (
                    <span className="block text-[9px] font-normal leading-tight mt-0.5 text-[var(--p-text-muted)] tabular-nums">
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
                      className="w-full max-w-[190px] rounded-xl border border-dashed border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 py-1.5 shadow-xs text-center transition-all duration-150 hover:bg-[var(--p-surface-container)] hover:border-[var(--p-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p-primary)]/40"
                    >
                      <span className="block text-[11px] font-bold leading-[1.35] text-[var(--p-text-muted)] line-clamp-2">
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
                    className={`w-full max-w-[210px] rounded-xl border px-2.5 py-1.5 shadow-xs text-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p-primary)]/40 ${
                      node.isVoided ? 'opacity-75' : ''
                    } ${
                      isSelected
                        ? 'bg-[var(--p-surface-container)] border-[var(--p-primary)] ring-2 ring-[var(--p-primary)]/20 shadow-sm'
                        : `bg-[var(--p-surface-card)] hover:shadow-sm ${LABEL_CARD_TONES[node.tone]}`
                    }`}
                  >
                    <span
                      className={`block text-[11px] font-bold leading-[1.35] line-clamp-2 ${
                        node.isVoided
                          ? 'line-through text-[var(--p-text-muted)]'
                          : isSelected
                            ? 'text-[var(--p-primary-text)]'
                            : node.tone === 'red'
                              ? 'text-[var(--p-error-text)]'
                              : 'text-[var(--p-text)]'
                      }`}
                    >
                      {node.title}
                      {node.shortDate && (
                        <span className="block text-[9px] font-normal leading-tight mt-0.5 text-[var(--p-text-muted)] tabular-nums">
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
                      className="w-[1.5px] h-1.5 bg-[var(--p-border)] shrink-0"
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

                    {/* Horizontal Connector Rail between adjacent circles with 2 directional arrows */}
                    {hasHorizontalNext && (
                      <>
                        {connectsToNextPending ? (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute top-1/2 -translate-y-1/2 h-0 border-t-[3px] border-dashed border-[var(--p-border)] z-0"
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
                        )}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1/2 -translate-y-1/2 z-[1] flex items-center justify-evenly px-8"
                          style={
                            isEvenRow
                              ? {right: '50%', width: '100%'}
                              : {left: '50%', width: '100%'}
                          }
                        >
                          {[0, 1].map((arrowIdx) => (
                            <span
                              key={arrowIdx}
                              className={`w-4 h-4 rounded-full bg-[var(--p-surface-card)] border flex items-center justify-center shadow-xs ${
                                connectsToNextPending
                                  ? 'border-[var(--p-border)] text-[var(--p-text-muted)]'
                                  : 'border-[var(--p-primary)]/45 text-[var(--p-primary-text)]'
                              }`}
                            >
                              {isEvenRow ? (
                                <ChevronLeft className="w-3 h-3 stroke-[3]" />
                              ) : (
                                <ChevronRight className="w-3 h-3 stroke-[3]" />
                              )}
                            </span>
                          ))}
                        </div>
                      </>
                    )}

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
                        className="relative z-10 w-9 h-9 rounded-full border-2 border-[var(--p-border)] ring-[5px] ring-[var(--p-surface-low)] bg-[var(--p-surface-card)] text-[var(--p-text-muted)] flex items-center justify-center shadow-xs transition-transform duration-150 hover:scale-105 hover:border-[var(--p-primary)] hover:text-[var(--p-primary-text)] focus-visible:outline-none"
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
                                ? 'scale-110 ring-offset-2 ring-offset-[var(--p-surface-card)]'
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

                  {/* Smooth Semicircular U-Turn Connector between Row N (80px) and Row N+1 (80px) with 2 downward arrows */}
                  {hasVerticalDrop && (
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute z-0 ${
                        uTurnToNextPending
                          ? 'border-dashed border-[var(--p-border)]'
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
                    >
                      {[32, 68].map((pct) => (
                        <span
                          key={pct}
                          style={{top: `${pct}%`}}
                          className={`absolute -translate-y-1/2 w-4 h-4 rounded-full bg-[var(--p-surface-card)] border flex items-center justify-center shadow-xs ${
                            isEvenRow ? '-left-[9.5px]' : '-right-[9.5px]'
                          } ${
                            uTurnToNextPending
                              ? 'border-[var(--p-border)] text-[var(--p-text-muted)]'
                              : 'border-[var(--p-primary)]/45 text-[var(--p-primary-text)]'
                          }`}
                        >
                          <ChevronDown className="w-3 h-3 stroke-[3]" />
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Hover Quick Summary Tooltip — opens upward on last multi-row line to avoid bottom scroll overflow */}
                  {cell.kind === 'node' &&
                    isHovered &&
                    selectedId !== cell.node.id && (
                      <div
                        role="tooltip"
                        className={`pointer-events-none absolute z-40 w-64 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] p-3 shadow-xl text-right space-y-1.5 ${popoverAlignClass} ${
                          rows.length > 1 && rowIndex === rows.length - 1
                            ? 'bottom-[110px]'
                            : 'top-[106px]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-extrabold text-[var(--p-text)] truncate">
                            {cell.node.title}
                          </span>
                          <span className="font-mono-num text-[11px] text-[var(--p-text-muted)] shrink-0 tabular-nums">
                            {toPersianDigits(cell.node.shortDate)}
                          </span>
                        </div>

                        {cell.node.summaryLines.length > 0 && (
                          <div className="text-[11px] text-[var(--p-text-muted)] space-y-0.5 leading-relaxed">
                            {cell.node.summaryLines.map((line, i) => (
                              <p key={i}>{line}</p>
                            ))}
                          </div>
                        )}

                        {cell.node.summaryAmount && (
                          <p className="text-[11px] font-bold text-[var(--p-primary-text)] tabular-nums pt-1.5 border-t border-[var(--p-border)]/60">
                            {cell.node.summaryAmount}
                          </p>
                        )}

                        <p className="text-[10px] text-[var(--p-text-muted)]/80 pt-0.5">
                          {cell.node.onOpenForm
                            ? 'کلیک روی نام: جزئیات · کلیک روی دایره: ورود به فرم'
                            : 'برای مشاهدهٔ جزئیات روی نام مرحله کلیک کنید'}
                        </p>
                      </div>
                    )}

                  {cell.kind === 'next' && isHovered && (
                    <div
                      role="tooltip"
                      className={`pointer-events-none absolute z-40 w-60 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] p-3 shadow-xl text-right space-y-1 ${popoverAlignClass} ${
                        rows.length > 1 && rowIndex === rows.length - 1
                          ? 'bottom-[110px]'
                          : 'top-[106px]'
                      }`}
                    >
                      <p className="text-xs font-extrabold text-[var(--p-text)]">
                        {cell.next.label}
                      </p>
                      <p className="text-[11px] text-[var(--p-text-muted)] leading-relaxed">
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
