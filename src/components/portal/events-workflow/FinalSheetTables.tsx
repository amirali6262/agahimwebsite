import React from 'react';
import {FormattedNumberInput} from '../../common/FormattedNumberInput';
import {
  formatGroupedDigits,
  formatRials,
  formatRialsInWords,
  toPersianDigits,
} from '../../../utils/jalali';
import {
  ARTICLE169_FINAL_ROWS,
  Article169FinalFieldKey,
  Article169FinalInputs,
  computeArticle169Final,
  computeSalaryFinal,
  computeWithholdingFinal,
  SalaryFinalFieldKey,
  SalaryFinalInputs,
  WithholdingFinalFieldKey,
  WithholdingFinalInputs,
} from './figureInputs';

export interface AutoFinalPaymentsSummary {
  paidPrincipalRials: number;
  paidPenaltyRials: number;
}

const FINAL_INPUT_CLASS =
  'w-full rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 py-1.5 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[34px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]';

const FinalInputField: React.FC<{
  label: string;
  value: string;
  onChange: (val: string) => void;
  ariaLabel?: string;
}> = ({label, value, onChange, ariaLabel}) => (
  <div className="min-w-0">
    <label className="block text-[10px] font-bold text-[var(--p-text-muted)] mb-1 leading-tight">
      {label}
    </label>
    <FormattedNumberInput
      compact
      unitLabel=""
      value={value}
      onChange={onChange}
      ariaLabel={ariaLabel ?? label}
      className={FINAL_INPUT_CLASS}
    />
  </div>
);

export const FinalReadOnlyField: React.FC<{
  label: string;
  amountRials: number;
  ariaLabel?: string;
}> = ({label, amountRials, ariaLabel}) => (
  <div className="min-w-0">
    <label className="block text-[10px] font-bold text-[var(--p-text-muted)] mb-1 leading-tight">
      {label}{' '}
      <span className="font-normal text-[var(--p-tertiary-text)]">
        (خودکار از جدول پرداخت‌ها)
      </span>
    </label>
    <div className="relative">
      <input
        type="text"
        readOnly
        dir="ltr"
        value={formatGroupedDigits(amountRials)}
        aria-label={ariaLabel ?? label}
        className="w-full rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)]/75 px-2.5 py-1.5 text-xs font-mono-num text-left text-[var(--p-tertiary-text)] min-h-[34px] cursor-not-allowed focus:outline-none"
      />
    </div>
  </div>
);

export const FinalAutoBox: React.FC<{
  label: string;
  value: string;
  highlight?: boolean;
  words?: boolean;
  className?: string;
}> = ({label, value, highlight, words, className}) => (
  <div
    className={`min-w-0 rounded-lg border px-2.5 py-1.5 ${
      highlight
        ? 'border-[var(--p-primary)]/40 bg-[var(--p-surface-card)]'
        : 'border-[var(--p-border)] bg-[var(--p-surface-low)]'
    } ${className ?? ''}`}
  >
    <div className="text-[10px] font-bold text-[var(--p-text-muted)] leading-tight mb-0.5">
      {label}
    </div>
    <div
      className={`font-mono-num tabular-nums break-words ${
        words
          ? 'text-[11px] font-bold text-[var(--p-primary-text)] leading-relaxed'
          : highlight
            ? 'text-sm font-extrabold text-[var(--p-primary-text)]'
            : 'text-xs font-extrabold text-[var(--p-text)]'
      }`}
    >
      {value}
    </div>
  </div>
);

const FinalNotesField: React.FC<{
  description: string;
  onChangeDescription: (val: string) => void;
}> = ({description, onChangeDescription}) => (
  <div className="mt-3">
    <label className="block text-[11px] font-semibold text-[var(--p-text)] mb-1">
      توضیحات :
    </label>
    <textarea
      rows={2}
      value={description}
      onChange={(e) => onChangeDescription(e.target.value)}
      aria-label="توضیحات"
      className="w-full rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2.5 py-1.5 text-xs text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 resize-none"
    />
  </div>
);

export const WithholdingFinalSheetTable: React.FC<{
  inputs: WithholdingFinalInputs;
  autoFinalPayments: AutoFinalPaymentsSummary;
  onChange: (key: WithholdingFinalFieldKey, val: string) => void;
}> = ({inputs, autoFinalPayments, onChange}) => {
  const calc = computeWithholdingFinal(inputs, autoFinalPayments);
  const field = (key: WithholdingFinalFieldKey, label: string) => (
    <FinalInputField
      key={key}
      label={label}
      value={inputs[key]}
      onChange={(val) => onChange(key, val)}
      ariaLabel={label}
    />
  );

  return (
    <div className="rounded-xl border border-[var(--p-border)] overflow-hidden">
      <div className="bg-[var(--p-surface-low)] px-3 py-2 text-center text-xs font-extrabold text-[var(--p-text)] border-b border-[var(--p-border)]">
        محاسبه مالیات تکلیفی
      </div>
      <div className="p-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-3 gap-y-2.5">
          {field('payments', 'پرداختی مشمول مالیات تکلیفی')}
          {field('tax', 'مالیات تکلیفی')}
        </div>
        <div className="mt-3 mb-2 text-[11px] font-bold text-[var(--p-text)] border-b border-[var(--p-border)]/60 pb-1">
          اضافه می‌شود :
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-3 gap-y-2.5">
          {field('p104', 'جمع جرایم موضوع ماده ۱۰۴ ق.م.م')}
          {field('p53', 'جمع جرایم موضوع ماده ۵۳ ق.م.م')}
          {field('p107', 'جمع جرایم موضوع ماده ۱۰۷ ق.م.م')}
          {field('pOther', 'جمع جرایم سایر مواد قانونی و احکام بودجه')}
          {field('p199', 'جریمه موضوع ماده ۱۹۹ - تأخیر در پرداخت')}
          {field('courtCost', 'هزینه دادرسی')}
          <FinalReadOnlyField
            label="پرداختی بابت اصل مالیات"
            amountRials={calc.paidPrincipal}
          />
          <FinalReadOnlyField
            label="پرداختی بابت جریمه"
            amountRials={calc.paidPenalty}
          />
          {field('penaltyWaiver', 'کسـر می‌شود بخشودگی جرایم')}
        </div>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <FinalAutoBox
            label="کسـر می‌شود جمع پرداختی"
            value={formatRials(calc.totalPaid)}
          />
          <FinalAutoBox
            label="جمع بدهی مالیاتی"
            value={formatRials(calc.debt)}
            highlight
          />
        </div>
      </div>
    </div>
  );
};

export const SalaryFinalSheetTable: React.FC<{
  inputs: SalaryFinalInputs;
  autoFinalPayments: AutoFinalPaymentsSummary;
  description: string;
  onChange: (key: SalaryFinalFieldKey, val: string) => void;
  onChangeDescription: (val: string) => void;
}> = ({inputs, autoFinalPayments, description, onChange, onChangeDescription}) => {
  const calc = computeSalaryFinal(inputs, autoFinalPayments);
  const field = (key: SalaryFinalFieldKey, label: string) => (
    <FinalInputField
      key={key}
      label={label}
      value={inputs[key]}
      onChange={(val) => onChange(key, val)}
      ariaLabel={label}
    />
  );

  return (
    <div className="rounded-xl border border-[var(--p-border)] overflow-hidden">
      <div className="bg-[var(--p-surface-low)] px-3 py-2 text-center text-xs font-extrabold text-[var(--p-text)] border-b border-[var(--p-border)]">
        محاسبه مالیات حقوق
      </div>
      <div className="p-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-3 gap-y-2.5">
          {field('taxBase', 'مأخذ محاسبه مالیات')}
          {field('assessedTax', 'مالیات متعلق')}
        </div>
        <div className="mt-3 mb-2 text-[11px] font-bold text-[var(--p-text)] border-b border-[var(--p-border)]/60 pb-1">
          اضافه می‌شود :
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-3 gap-y-2.5">
          {field('p197', 'جریمه موضوع ماده ۱۹۷')}
          {field('p199', 'جریمه موضوع ماده ۱۹۹')}
          {field('p199Delay', 'جریمه موضوع ماده ۱۹۹ - تأخیر در پرداخت')}
          {field('courtCost', 'هزینه دادرسی')}
          <FinalReadOnlyField
            label="پرداختی بابت اصل مالیات"
            amountRials={calc.paidPrincipal}
          />
          <FinalReadOnlyField
            label="پرداختی بابت جریمه"
            amountRials={calc.paidPenalty}
          />
          {field('paidTax', 'کسـر می‌شود مالیات پرداخت شده')}
          {field('penaltyWaiver', 'کسـر می‌شود بخشودگی جرایم')}
        </div>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <FinalAutoBox
            label="جمع بدهی مالیاتی"
            value={formatRials(calc.debt)}
            highlight
          />
          <FinalAutoBox
            label="جمع بدهی مالیاتی (بحروف)"
            value={formatRialsInWords(calc.debt)}
            words
          />
        </div>
        <FinalNotesField
          description={description}
          onChangeDescription={onChangeDescription}
        />
      </div>
    </div>
  );
};

export const Article169FinalSheetTable: React.FC<{
  inputs: Article169FinalInputs;
  autoFinalPayments: AutoFinalPaymentsSummary;
  description: string;
  onChange: (key: Article169FinalFieldKey, val: string) => void;
  onChangeDescription: (val: string) => void;
}> = ({inputs, autoFinalPayments, description, onChange, onChangeDescription}) => {
  const calc = computeArticle169Final(inputs, autoFinalPayments);
  const field = (key: Article169FinalFieldKey, label: string, aria: string) => (
    <FinalInputField
      key={key}
      label={label}
      value={inputs[key]}
      onChange={(val) => onChange(key, val)}
      ariaLabel={aria}
    />
  );

  return (
    <div className="rounded-xl border border-[var(--p-border)] overflow-hidden">
      <div className="bg-[var(--p-surface-low)] px-3 py-2 text-center text-xs font-extrabold text-[var(--p-text)] border-b border-[var(--p-border)]">
        جرائم عدم رعایت ضوابط ماده ۱۶۹ مکرر
      </div>
      <div className="p-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-3 gap-y-2.5">
          {ARTICLE169_FINAL_ROWS.map((row, idx) =>
            field(
              row.key,
              `${toPersianDigits(idx + 1)}. ${row.label}`,
              `مبلغ جریمه - ${row.label}`,
            ),
          )}
        </div>
        <FinalAutoBox
          label="جمع کل جرائم (بعدد)"
          value={formatRials(calc.penaltiesTotal)}
          className="mt-3"
        />
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-3 gap-y-2.5">
          {field(
            'courtCost',
            'اضافه می‌شود هزینه دادرسی',
            'اضافه می‌شود هزینه دادرسی',
          )}
          {field(
            'discount',
            'کسـر می‌شود بخشودگی جرائم',
            'کسـر می‌شود بخشودگی جرائم',
          )}
          <FinalReadOnlyField
            label="پرداختی بابت اصل مالیات"
            amountRials={calc.paidPrincipal}
            ariaLabel="پرداختی بابت اصل مالیات"
          />
          <FinalReadOnlyField
            label="پرداختی بابت جریمه"
            amountRials={calc.paidPenalty}
            ariaLabel="پرداختی بابت جریمه"
          />
        </div>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <FinalAutoBox
            label="کسـر می‌شود جمع پرداختی"
            value={formatRials(calc.totalPaid)}
          />
          <FinalAutoBox
            label="جمع بدهی مالیاتی (بعدد)"
            value={formatRials(calc.debt)}
            highlight
          />
          <FinalAutoBox
            label="جمع (بحروف)"
            value={formatRialsInWords(calc.debt)}
            words
            className="sm:col-span-2 lg:col-span-3"
          />
        </div>
        <FinalNotesField
          description={description}
          onChangeDescription={onChangeDescription}
        />
      </div>
    </div>
  );
};
