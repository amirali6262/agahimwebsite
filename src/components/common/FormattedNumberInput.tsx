import React, {useRef} from 'react';
import {extractRawDigits, formatGroupedDigits} from '../../utils/jalali';

interface FormattedNumberInputProps {
  id?: string;
  value: string;
  onChange: (rawDigits: string) => void;
  disabled?: boolean;
  placeholder?: string;
  unitLabel?: string;
  ariaLabel?: string;
  className?: string;
  compact?: boolean;
  allowNegative?: boolean;
}

function formatSignedDigits(raw: string, allowNegative: boolean): string {
  if (!allowNegative) return formatGroupedDigits(raw, true);
  const trimmed = String(raw || '').trim();
  const isNeg = trimmed.startsWith('-');
  const absDigits = extractRawDigits(trimmed);
  if (!absDigits) return isNeg ? '-' : '';
  return `${isNeg ? '-' : ''}${formatGroupedDigits(absDigits, true)}`;
}

export const FormattedNumberInput: React.FC<FormattedNumberInputProps> = ({
  id,
  value,
  onChange,
  disabled = false,
  placeholder = '۰',
  unitLabel = 'ریال',
  ariaLabel,
  className = '',
  compact = false,
  allowNegative = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const formattedValue = formatSignedDigits(value, allowNegative);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.target;
    const rawInput = inputEl.value;
    const caretPos = inputEl.selectionStart ?? rawInput.length;

    const isNeg =
      allowNegative &&
      (rawInput.trimStart().startsWith('-') ||
        (rawInput.includes('-') && rawInput.startsWith('-')));
    const digitsBeforeCaret = extractRawDigits(
      rawInput.slice(0, caretPos),
    ).length;

    const nextDigits = extractRawDigits(rawInput).replace(/^0+(?=\d)/, '');
    const normalizedValue = isNeg ? `-${nextDigits}` : nextDigits;
    onChange(normalizedValue);

    const nextFormatted = formatSignedDigits(normalizedValue, allowNegative);

    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el || document.activeElement !== el) return;
      if (digitsBeforeCaret === 0) {
        const pos = isNeg ? 1 : 0;
        el.setSelectionRange(pos, pos);
        return;
      }
      let seenDigits = 0;
      let targetPos = nextFormatted.length;
      for (let i = 0; i < nextFormatted.length; i++) {
        if (nextFormatted[i] !== ',' && nextFormatted[i] !== '-') {
          seenDigits += 1;
        }
        if (seenDigits >= digitsBeforeCaret) {
          targetPos = i + 1;
          break;
        }
      }
      el.setSelectionRange(targetPos, targetPos);
    });
  };

  const sizeClasses = compact ? 'py-1.5 min-h-[36px]' : 'py-2 min-h-[42px]';

  if (disabled) {
    return (
      <div
        data-portal-field
        className={`w-full rounded-xl border border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/20 bg-slate-100 dark:bg-slate-900 aizome:bg-[#16203B] px-3 ${sizeClasses} flex items-center justify-between gap-2 ${className}`}
      >
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/65 shrink-0">
          {unitLabel}
        </span>
        <span
          dir="ltr"
          className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white aizome:text-[#DCDFE0] font-mono-num tabular-nums text-left truncate"
        >
          {formattedValue || '—'}
        </span>
      </div>
    );
  }

  return (
    <div className="relative flex items-center">
      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="numeric"
        dir="ltr"
        aria-label={ariaLabel}
        value={formattedValue}
        onChange={handleChange}
        placeholder={placeholder}
        className={`w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] pl-2.5 ${unitLabel ? 'pr-11' : 'pr-2.5'} ${sizeClasses} text-xs sm:text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] aizome:placeholder:text-[#DCDFE0]/45 font-mono-num tabular-nums text-left focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14] ${className}`}
      />
      {unitLabel && (
        <span className="pointer-events-none absolute right-3 text-[11px] font-medium text-slate-400 dark:text-slate-500 aizome:text-[#DCDFE0]/55 select-none">
          {unitLabel}
        </span>
      )}
    </div>
  );
};
