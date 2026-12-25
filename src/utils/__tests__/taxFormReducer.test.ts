import {describe, expect, it} from 'vitest';
import {
  createInitialTaxCaseFormState,
  taxCaseFormReducer,
} from '../../components/portal/tax-form/taxFormReducer';
import {TAX_SEASONS, TaxCase} from '../../types/tax';

function makeTaxCase(overrides: Partial<TaxCase> = {}): TaxCase {
  return {
    id: 'case_test_1',
    businessId: 'biz_1',
    fiscalYear: 1403,
    taxType: 'مالیات بر عملکرد',
    documentType: 'برگ تشخیص',
    documentNumber: '12345',
    issueDate: '1403/04/01',
    notificationDate: '1403/04/10',
    dueDate: '1403/05/10',
    amountRials: 150_000_000,
    taxableIncomeRials: 500_000_000,
    assessedTaxRials: 100_000_000,
    taxPenaltiesRials: 50_000_000,
    taxDebtRials: 150_000_000,
    notes: '',
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('taxCaseFormReducer', () => {
  describe('createInitialTaxCaseFormState', () => {
    it('initializes a blank annual case in basic step', () => {
      const state = createInitialTaxCaseFormState({});
      expect(state.isEditing).toBe(true);
      expect(state.formStep).toBe('basic');
      expect(state.fiscalYear).toBeNull();
      expect(state.taxType).toBe('');
      expect(state.notificationType).toBe('واقعی');
      expect(state.rows).toHaveLength(1);
    });

    it('creates four seasonal rows when preset with VAT or terminal tax', () => {
      const vatState = createInitialTaxCaseFormState({
        draftTemplate: {
          taxType: 'مالیات بر ارزش افزوده',
          season: 'تابستان',
          fiscalYear: 1403,
        },
      });
      expect(vatState.rows).toHaveLength(4);
      expect(vatState.rows.map((r) => r.season)).toEqual([...TAX_SEASONS]);
      expect(vatState.fiscalYear).toBe(1403);

      const terminalState = createInitialTaxCaseFormState({
        draftTemplate: {taxType: 'قانون پایانه‌های فروشگاهی'},
      });
      expect(terminalState.rows).toHaveLength(4);
      expect(terminalState.rows.map((r) => r.season)).toEqual([...TAX_SEASONS]);
    });

    it('opens existing case in details step and migrates legacy salary penalty to article 197', () => {
      const existing = makeTaxCase({
        taxType: 'مالیات بر حقوق',
        taxPenaltiesRials: 12_500_000,
        article197PenaltyRials: undefined,
        article199PenaltyRials: undefined,
      });
      const state = createInitialTaxCaseFormState({
        initialCase: existing,
        initialEditMode: false,
      });
      expect(state.formStep).toBe('details');
      expect(state.isEditing).toBe(false);
      expect(state.taxType).toBe('مالیات بر حقوق');
      expect(state.pen197Input).toBe('12500000');
      expect(state.pen199Input).toBe('');
    });
  });

  describe('SET_FIELD and PATCH_STATE', () => {
    it('updates fields directly and via functional updater, preserving reference when unchanged', () => {
      const state = createInitialTaxCaseFormState({});
      const same = taxCaseFormReducer(state, {
        type: 'SET_FIELD',
        field: 'formStep',
        value: 'basic',
      });
      expect(same).toBe(state);

      const next = taxCaseFormReducer(state, {
        type: 'SET_FIELD',
        field: 'formStep',
        value: (prev) => (prev === 'basic' ? 'details' : 'basic'),
      });
      expect(next.formStep).toBe('details');

      const patched = taxCaseFormReducer(next, {
        type: 'PATCH_STATE',
        patch: {fiscalYear: 1404, confirmDelete: true},
      });
      expect(patched.fiscalYear).toBe(1404);
      expect(patched.confirmDelete).toBe(true);
    });
  });

  describe('field errors', () => {
    it('clears single or multiple field errors and returns same reference when keys are absent', () => {
      const base = taxCaseFormReducer(createInitialTaxCaseFormState({}), {
        type: 'SET_FIELD',
        field: 'fieldErrors',
        value: {a: 'errA', b: 'errB', c: 'errC'},
      });
      const unchanged = taxCaseFormReducer(base, {
        type: 'CLEAR_FIELD_ERROR',
        key: 'missing',
      });
      expect(unchanged).toBe(base);

      const afterSingle = taxCaseFormReducer(base, {
        type: 'CLEAR_FIELD_ERROR',
        key: 'a',
      });
      expect(afterSingle.fieldErrors).toEqual({b: 'errB', c: 'errC'});

      const unchangedMulti = taxCaseFormReducer(afterSingle, {
        type: 'CLEAR_FIELD_ERRORS',
        keys: ['x', 'y'],
      });
      expect(unchangedMulti).toBe(afterSingle);

      const afterMulti = taxCaseFormReducer(afterSingle, {
        type: 'CLEAR_FIELD_ERRORS',
        keys: ['b', 'z'],
      });
      expect(afterMulti.fieldErrors).toEqual({c: 'errC'});
    });
  });

  describe('audit report editor actions', () => {
    it('opens and closes the audit report editor cleanly', () => {
      const opened = taxCaseFormReducer(createInitialTaxCaseFormState({}), {
        type: 'OPEN_AUDIT_EDITOR',
        rowId: 'row_1',
        draft: 'متن گزارش',
        hadSavedText: true,
      });
      expect(opened.auditReportEditorRowId).toBe('row_1');
      expect(opened.auditReportEditorDraft).toBe('متن گزارش');
      expect(opened.auditReportEditorHadSavedText).toBe(true);

      const closed = taxCaseFormReducer(opened, {type: 'CLOSE_AUDIT_EDITOR'});
      expect(closed.auditReportEditorRowId).toBeNull();
      expect(closed.auditReportEditorDraft).toBe('متن گزارش');
    });
  });

  describe('SET_PERFORMANCE_FINAL_AND_SYNC_ROW', () => {
    it('syncs computed figures to the first row and selectively clears validation errors', () => {
      const initial = createInitialTaxCaseFormState({
        initialCase: makeTaxCase({documentType: 'برگ قطعی'}),
      });
      const rowId = initial.rows[0].rowId;
      const withErrors = taxCaseFormReducer(initial, {
        type: 'SET_FIELD',
        field: 'fieldErrors',
        value: {
          [`${rowId}:taxableIncomeRials`]: 'required',
          [`${rowId}:assessedTaxRials`]: 'required',
          [`${rowId}:paidTaxRials`]: 'required',
          other: 'keep',
        },
      });

      const nextWithoutPaid = {
        ...withErrors.performanceFinalState,
        taxableIncome: '100000000',
        taxPaid: '',
      };
      const syncedNoPaid = taxCaseFormReducer(withErrors, {
        type: 'SET_PERFORMANCE_FINAL_AND_SYNC_ROW',
        next: nextWithoutPaid,
        autoFinalPayments: {paidPrincipalRials: 0, paidPenaltyRials: 0},
      });
      expect(syncedNoPaid.fieldErrors[`${rowId}:taxableIncomeRials`]).toBeUndefined();
      expect(syncedNoPaid.fieldErrors[`${rowId}:assessedTaxRials`]).toBeUndefined();
      expect(syncedNoPaid.fieldErrors[`${rowId}:paidTaxRials`]).toBe('required');
      expect(syncedNoPaid.fieldErrors.other).toBe('keep');
      expect(syncedNoPaid.rows[0].fieldInputs.paidTaxRials).toBe('');

      const nextWithPaid = {
        ...nextWithoutPaid,
        taxPaid: '5000000',
      };
      const syncedWithPaid = taxCaseFormReducer(syncedNoPaid, {
        type: 'SET_PERFORMANCE_FINAL_AND_SYNC_ROW',
        next: nextWithPaid,
        autoFinalPayments: {paidPrincipalRials: 0, paidPenaltyRials: 0},
      });
      expect(syncedWithPaid.fieldErrors[`${rowId}:paidTaxRials`]).toBeUndefined();
      expect(syncedWithPaid.rows[0].fieldInputs.paidTaxRials).toBe('5000000');
    });
  });
});
