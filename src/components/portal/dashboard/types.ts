import {TaxCase, TaxType} from '../../../types/tax';
import {CaseAlertEvaluation, TaxCaseChain} from '../../../utils/caseChains';

export type DashboardTab =
  | 'dashboard'
  | 'cases'
  | 'financial-status'
  | 'calendar'
  | 'reports';

export type CaseBucket = 'active' | 'archived' | 'all';

export interface UpcomingChainAlert {
  chain: TaxCaseChain;
  taxCase: TaxCase;
  daysLeft: number;
}

export interface CalendarAlert {
  taxCase: TaxCase;
  daysLeft: number;
  evalInfo: CaseAlertEvaluation & {daysLeft: number};
}

export interface DashboardKpis {
  activeCount: number;
  totalChainsCount: number;
  urgentCount: number;
  totalLiabilityDebt: number;
  disputeDebt: number;
  disputeCount: number;
  nearest: UpcomingChainAlert;
}

export interface TaxTypeSummary {
  taxType: TaxType;
  totalCount: number;
  activeCount: number;
  archivedCount: number;
  urgentCount: number;
  totalDebt: number;
  refundTotal: number;
  nearestDays: number | null;
}

export interface FinancialSeed {
  fiscalYear: number;
  taxType: TaxType;
  season?: TaxCase['season'];
  key: number;
}
