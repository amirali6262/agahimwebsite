import React from 'react';
import {Lock} from 'lucide-react';
import {FormattedNumberInput} from '../../common/FormattedNumberInput';
import {
  formatRials,
  formatRialsInWords,
  parseGroupedNumber,
  toPersianDigits,
} from '../../../utils/jalali';
import {
  ARTICLE169_CATEGORIES,
  Article169CategoryKey,
  Article169FieldKey,
  Article169InputsState,
} from './formDrafts';

interface Article169FinancialSectionProps {
  article169Inputs: Article169InputsState;
  totalPenalties: number;
  isEditing: boolean;
  onChangeArticle169Field: (
    category: Article169CategoryKey,
    field: Article169FieldKey,
    value: string,
  ) => void;
}

export const Article169FinancialSection: React.FC<
  Article169FinancialSectionProps
> = ({
  article169Inputs,
  totalPenalties,
  isEditing,
  onChangeArticle169Field,
}) => {
  const readOnlyBoxClass =
    'w-full min-h-[42px] rounded-xl border border-[var(--p-primary)]/30 bg-[var(--p-surface-container)] px-2.5 flex items-center justify-between gap-2';

  return (
    <div className="w-full max-w-6xl mx-auto flex flex-col gap-2.5">
      <div className="overflow-x-auto rounded-xl border border-[var(--p-border)]">
        <table className="w-full text-right border-collapse min-w-[760px]">
          <thead>
            <tr className="bg-[var(--p-surface-low)] border-b border-[var(--p-border)] text-[11px] font-bold text-[var(--p-text)]">
              <th className="py-2 px-2 whitespace-nowrap w-12">ردیف</th>
              <th className="py-2 px-2 min-w-[220px]">
                مصادیق عدم رعایت ضوابط
              </th>
              <th className="py-2 px-2 whitespace-nowrap w-[1%]">
                تعداد صورتحساب
              </th>
              <th className="py-2 px-2 min-w-[180px]">
                مبلغ مورد معامله / صورتحساب مشمول جریمه
              </th>
              <th className="py-2 px-2 whitespace-nowrap w-[1%]">
                درصد جریمه
              </th>
              <th className="py-2 px-2 whitespace-nowrap w-[24%] min-w-[180px]">
                مبلغ جریمه
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--p-border)]/60 text-xs">
            {ARTICLE169_CATEGORIES.map((cat, idx) => {
              const inputs = article169Inputs[cat.key];
              const amount = parseGroupedNumber(inputs.amount) ?? 0;
              const penalty = Math.round((amount * cat.percent) / 100);
              return (
                <tr key={cat.key} className="align-middle">
                  <td className="py-1.5 px-2 text-center font-mono-num font-bold text-[var(--p-text-muted)] tabular-nums">
                    {toPersianDigits(idx + 1)}
                  </td>
                  <td className="py-1.5 px-2 text-[11px] font-semibold text-[var(--p-text)] leading-snug">
                    {cat.title}
                  </td>
                  <td className="py-1.5 px-1.5 w-[1%]">
                    <div className="w-[96px]">
                      <FormattedNumberInput
                        compact
                        unitLabel=""
                        value={inputs.invoicesCount}
                        disabled={!isEditing}
                        onChange={(val) =>
                          onChangeArticle169Field(cat.key, 'invoicesCount', val)
                        }
                        ariaLabel={`تعداد صورتحساب - ${cat.title}`}
                      />
                    </div>
                  </td>
                  <td className="py-1.5 px-1.5">
                    <FormattedNumberInput
                      compact
                      unitLabel=""
                      value={inputs.amount}
                      disabled={!isEditing}
                      onChange={(val) =>
                        onChangeArticle169Field(cat.key, 'amount', val)
                      }
                      ariaLabel={`مبلغ مورد معامله - ${cat.title}`}
                    />
                  </td>
                  <td className="py-1.5 px-2 w-[1%] text-center font-mono-num text-xs font-bold text-[var(--p-text)] tabular-nums whitespace-nowrap">
                    {toPersianDigits(cat.percent)}٪
                  </td>
                  <td className="py-1.5 px-2">
                    <div className="min-h-[36px] rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-low)] px-2 flex items-center justify-between gap-1">
                      <span className="font-mono-num text-xs font-bold text-[var(--p-text)] tabular-nums truncate">
                        {formatRials(penalty)}
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-start">
        <div className="min-w-0">
          <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
            جمع کل جرائم (عدد)
          </label>
          <div className={readOnlyBoxClass}>
            <span className="font-mono-num text-xs font-extrabold text-[var(--p-primary-text)] tabular-nums truncate">
              {formatRials(totalPenalties)}
            </span>
            <Lock
              className="w-3 h-3 text-[var(--p-primary-text)] shrink-0"
              aria-hidden="true"
            />
          </div>
        </div>
        <div className="min-w-0">
          <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
            جمع (بحروف)
          </label>
          <div className={readOnlyBoxClass}>
            <span className="text-xs font-bold text-[var(--p-primary-text)] leading-snug">
              {formatRialsInWords(totalPenalties)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
