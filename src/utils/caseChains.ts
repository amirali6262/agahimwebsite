import {TaxCase} from '../types/tax';
import {daysUntilJalaliDate, toPersianDigits} from './jalali';

export interface TaxCaseChain {
  id: string;
  rootCase: TaxCase;
  latestCase: TaxCase;
  nodes: TaxCase[];
  isFinalized: boolean;
  isInDispute: boolean;
  isRefund: boolean;
  hasUrgentDeadline: boolean;
  minDaysLeft: number | null;
  currentDebtRials: number;
}

const FINALIZED_STATUSES = new Set([
  'برگ قطعی صادره',
  'قبول برگ تشخیص و صدور برگ قطعی',
  'عدم توافق - صدور برگ قطعی',
]);

const DISPUTE_STATUSES = new Set([
  'اعتراض ماده ۲۳۸ ق.م.م',
  'عدم توافق - ثبت اعتراض به هیأت',
  'ابلاغ دعوت به هیات بدوی',
  'ابلاغ رای هیات - اجرای قرار کارشناسی',
  'رای هیات بدوی - تایید عینی برگ تشخیص',
  'برگ تشخیص تعدیل‌شده (رای هیات بدوی)',
]);

export function getEffectiveWorkflowStatus(item: TaxCase): string {
  return (
    item.workflowStatus ||
    (item.documentType === 'برگ تشخیص'
      ? 'برگ تشخیص اولیه'
      : item.documentType === 'برگ قطعی'
        ? 'برگ قطعی صادره'
        : 'ثبت‌شده')
  );
}

export function getWorkflowBadgeInfo(item: TaxCase): {
  label: string;
  tone: 'rose' | 'amber' | 'teal' | 'neutral';
  badgeClass: string;
} {
  const status = getEffectiveWorkflowStatus(item);

  if (
    status === 'عدم توافق - ثبت اعتراض به هیأت' ||
    status === 'رای هیات بدوی - تایید عینی برگ تشخیص'
  ) {
    return {
      label: status,
      tone: 'rose',
      badgeClass:
        'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-900',
    };
  }
  if (
    status === 'اعتراض ماده ۲۳۸ ق.م.م' ||
    status === 'ابلاغ دعوت به هیات بدوی' ||
    status === 'ابلاغ رای هیات - اجرای قرار کارشناسی'
  ) {
    return {
      label: status,
      tone: 'amber',
      badgeClass:
        'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-900',
    };
  }
  if (
    status === 'قبول برگ تشخیص و صدور برگ قطعی' ||
    status === 'توافق ممیز کل - صدور برگ تشخیص جدید' ||
    status === 'عدم توافق - صدور برگ قطعی' ||
    status === 'رای هیات بدوی - تعدیل برگ تشخیص' ||
    status === 'برگ تشخیص تعدیل‌شده (رای هیات بدوی)' ||
    status === 'برگ قطعی صادره'
  ) {
    return {
      label: status,
      tone: 'teal',
      badgeClass:
        'bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-900',
    };
  }
  return {
    label: status,
    tone: 'neutral',
    badgeClass:
      'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  };
}

export function getDueBadgeText(
  dueDate: string,
  leadDays: number,
): {label: string; className: string; isUrgent: boolean} {
  const days = daysUntilJalaliDate(dueDate);
  if (days === null) {
    return {label: '—', className: 'text-slate-500', isUrgent: false};
  }
  if (days < 0) {
    return {
      label: `${toPersianDigits(Math.abs(days))} روز تاخیر از موعد`,
      className: 'text-rose-600 dark:text-rose-400 font-bold',
      isUrgent: true,
    };
  }
  if (days === 0) {
    return {
      label: 'امروز آخرین مهلت است',
      className: 'text-rose-600 dark:text-rose-400 font-bold',
      isUrgent: true,
    };
  }
  if (days <= leadDays) {
    return {
      label: `${toPersianDigits(days)} روز تا سررسید`,
      className: 'text-amber-600 dark:text-amber-400 font-bold',
      isUrgent: true,
    };
  }
  return {
    label: `${toPersianDigits(days)} روز باقیمانده`,
    className: 'text-slate-500 dark:text-slate-400',
    isUrgent: false,
  };
}

function getParentId(item: TaxCase): string | undefined {
  return item.parentCaseId ?? item.previousAssessment?.sourceCaseId;
}

export function buildTaxCaseChains(
  cases: TaxCase[],
  leadDays: number,
): TaxCaseChain[] {
  if (cases.length === 0) return [];

  const byId = new Map<string, TaxCase>();
  for (const c of cases) {
    byId.set(c.id, c);
  }

  const childrenMap = new Map<string, TaxCase[]>();
  const roots: TaxCase[] = [];

  for (const c of cases) {
    const pid = getParentId(c);
    if (pid && pid !== c.id && byId.has(pid)) {
      const list = childrenMap.get(pid) ?? [];
      list.push(c);
      childrenMap.set(pid, list);
    } else {
      roots.push(c);
    }
  }

  const visited = new Set<string>();
  const chains: TaxCaseChain[] = [];

  const collectChainNodes = (start: TaxCase): TaxCase[] => {
    const nodes: TaxCase[] = [];
    const queue: TaxCase[] = [start];

    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (visited.has(curr.id)) continue;
      visited.add(curr.id);
      nodes.push(curr);

      const children = childrenMap.get(curr.id) ?? [];
      const sortedChildren = [...children].sort((a, b) =>
        a.createdAt.localeCompare(b.createdAt),
      );
      for (const ch of sortedChildren) {
        if (!visited.has(ch.id)) {
          queue.push(ch);
        }
      }
    }

    return nodes.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  };

  for (const root of roots) {
    if (visited.has(root.id)) continue;
    const nodes = collectChainNodes(root);
    if (nodes.length === 0) continue;
    chains.push(finalizeChain(nodes, leadDays));
  }

  // Fallback for any disconnected cycles
  for (const c of cases) {
    if (!visited.has(c.id)) {
      const nodes = collectChainNodes(c);
      if (nodes.length > 0) {
        chains.push(finalizeChain(nodes, leadDays));
      }
    }
  }

  // Sort chains by latest updatedAt descending
  return chains.sort((a, b) =>
    b.latestCase.updatedAt.localeCompare(a.latestCase.updatedAt),
  );
}

function finalizeChain(nodes: TaxCase[], leadDays: number): TaxCaseChain {
  const rootCase = nodes[0];
  const latestCase = nodes[nodes.length - 1];
  const latestStatus = getEffectiveWorkflowStatus(latestCase);
  const daysLeft = daysUntilJalaliDate(latestCase.dueDate);

  const isRefund = latestCase.documentType === 'برگ استرداد';
  const isInDispute =
    !FINALIZED_STATUSES.has(latestStatus) &&
    (DISPUTE_STATUSES.has(latestStatus) || Boolean(latestCase.boardObjectionDate));

  // A case chain is considered finalized/archived when it reached برگ قطعی or is registered as non-assessment completed document past deadline unless disputed
  const isFinalized =
    FINALIZED_STATUSES.has(latestStatus) &&
    !isInDispute &&
    (daysLeft === null || daysLeft > leadDays || latestCase.documentType === 'برگ قطعی');

  // If برگ قطعی still has an upcoming/overdue payment deadline, surface it as actionable if within leadDays
  const hasActionableFinalDeadline =
    latestCase.documentType === 'برگ قطعی' &&
    daysLeft !== null &&
    daysLeft <= leadDays;

  const isArchived = isFinalized && !hasActionableFinalDeadline;

  const hasUrgentDeadline =
    daysLeft !== null && daysLeft <= leadDays && (!isArchived || hasActionableFinalDeadline);

  const currentDebtRials =
    latestCase.taxDebtRials ?? latestCase.amountRials ?? 0;

  return {
    id: rootCase.id,
    rootCase,
    latestCase,
    nodes,
    isFinalized: isArchived,
    isInDispute,
    isRefund,
    hasUrgentDeadline,
    minDaysLeft: daysLeft,
    currentDebtRials,
  };
}
