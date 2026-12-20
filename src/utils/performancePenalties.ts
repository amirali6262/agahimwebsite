import {
  Article193BooksPenaltyKind,
  EntityType,
  PerformancePenaltyBreakdown,
  TaxCase,
} from '../types/tax';
import {computeArticle192Penalty} from './article192';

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

/**
 * Recomputes the other statutory penalties (Articles 192, 193 and 272) when the
 * assessed tax is adjusted in a later stage (e.g. Article 238 or board verdict).
 * The Article 190 amount saved on the original sheet is kept unchanged because
 * the live late-payment figure is estimated separately.
 */
export function recomputeOtherPenalties(params: {
  taxCase: TaxCase;
  assessedTaxRials: number;
  entityType?: EntityType;
}): PerformancePenaltyBreakdown | undefined {
  const {taxCase, entityType} = params;
  const tax = Math.max(0, Math.round(Number(params.assessedTaxRials) || 0));
  const base = taxCase.penaltyBreakdown;
  const hasConcealment = Boolean(taxCase.article192HasConcealment);
  if (!base && !hasConcealment) return undefined;

  let article192Rials = Math.max(0, Math.round(base?.article192Rials ?? 0));
  if (hasConcealment) {
    article192Rials = computeArticle192Penalty({
      taxCase,
      entityType,
      overrideDirectTaxRials:
        (taxCase.article192BaseMode ?? 'income') === 'tax' ? tax : undefined,
    }).penaltyRials;
  } else if (article192Rials > 0) {
    article192Rials = computeFlatPercentOfTax(
      tax,
      taxCase.fiscalYear <= 1394 ? 40 : 30,
    );
  }

  const has193Balance =
    Math.max(0, base?.article193BalanceSheetRials ?? 0) > 0;
  const booksKind = base?.article193BooksKind ?? 'none';
  const booksRate = getArticle193BooksRate(booksKind);
  const has272 = Math.max(0, base?.article272AuditRials ?? 0) > 0;

  return {
    article190Rials: base?.article190Rials,
    article192Rials,
    article193BalanceSheetRials: has193Balance
      ? computeFlatPercentOfTax(tax, 20)
      : 0,
    article193BooksKind: booksKind,
    article193BooksRials:
      booksRate > 0 ? computeFlatPercentOfTax(tax, booksRate) : 0,
    article272AuditRials: has272 ? computeFlatPercentOfTax(tax, 20) : 0,
  };
}
