import {
  Article193BooksPenaltyKind,
  PerformancePenaltyBreakdown,
} from '../types/tax';

export function sumPenaltyBreakdown(
  breakdown?: PerformancePenaltyBreakdown,
): number {
  if (!breakdown) return 0;
  return (
    Math.max(0, Math.round(breakdown.article190Rials ?? 0)) +
    Math.max(0, Math.round(breakdown.article192Rials ?? 0)) +
    Math.max(0, Math.round(breakdown.article193BalanceSheetRials ?? 0)) +
    Math.max(0, Math.round(breakdown.article193BooksRials ?? 0)) +
    Math.max(0, Math.round(breakdown.article272AuditRials ?? 0))
  );
}

export function hasPenaltyBreakdownValues(
  breakdown?: PerformancePenaltyBreakdown,
): boolean {
  if (!breakdown) return false;
  return (
    (breakdown.article190Rials ?? 0) > 0 ||
    (breakdown.article192Rials ?? 0) > 0 ||
    (breakdown.article193BalanceSheetRials ?? 0) > 0 ||
    (breakdown.article193BooksRials ?? 0) > 0 ||
    (breakdown.article272AuditRials ?? 0) > 0
  );
}

export function getArticle193BooksRate(
  kind: Article193BooksPenaltyKind | undefined,
): number {
  if (kind === 'not_provided_20') return 20;
  if (kind === 'rejected_10') return 10;
  return 0;
}

export function getArticle193BooksLabel(
  kind: Article193BooksPenaltyKind | undefined,
): string {
  switch (kind) {
    case 'not_provided_20':
      return 'عدم ارائه دفاتر قانونی (۲۰٪ مقطوع)';
    case 'rejected_10':
      return 'رد دفاتر قانونی (۱۰٪ مقطوع)';
    case 'none':
    default:
      return 'بدون جریمه دفاتر';
  }
}

export function computeFlatPercentOfTax(
  assessedTaxRials: number,
  ratePercent: number,
): number {
  const base = Math.max(0, Number(assessedTaxRials) || 0);
  return Math.round(base * (ratePercent / 100));
}
