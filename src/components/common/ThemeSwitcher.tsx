import React, {useEffect, useRef, useState} from 'react';
import {Check, Moon} from 'lucide-react';
import {AppTheme} from '../../utils/storage';

interface ThemeSwitcherProps {
  theme: AppTheme;
  onChange: (theme: AppTheme) => void;
  direction?: 'up' | 'down';
  buttonClassName?: string;
}

const THEME_OPTIONS: {
  id: AppTheme;
  label: string;
  swatches: [string, string, string];
}[] = [
  {
    id: 'fintech',
    label: 'تم رنگی 1',
    swatches: ['#F8F9FF', '#111C2D', '#004AC6'],
  },
  {
    id: 'emerald',
    label: 'تم رنگی 2',
    swatches: ['#F8F9FF', '#19362A', '#005C55'],
  },
];

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({
  theme,
  onChange,
  direction = 'down',
  buttonClassName = '',
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const currentOption =
    THEME_OPTIONS.find((opt) => opt.id === theme) ?? THEME_OPTIONS[0];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`انتخاب تم رنگی (فعلی: ${currentOption.label})`}
        title={`انتخاب تم رنگی · ${currentOption.label}`}
        className={buttonClassName}
      >
        <Moon className="w-4 h-4" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="انتخاب تم رنگی"
          className={`absolute left-0 z-50 w-48 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] shadow-xl p-1.5 space-y-1 ${
            direction === 'up' ? 'bottom-full mb-2' : 'top-full mt-2'
          }`}
        >
          <p className="px-2.5 py-1 text-[10px] font-bold text-[var(--p-text-muted)]">
            انتخاب تم رنگی
          </p>
          {THEME_OPTIONS.map((opt) => {
            const active = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  onChange(opt.id);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition-colors ${
                  active
                    ? 'bg-[var(--p-primary)] text-[var(--p-on-primary)] font-bold'
                    : 'text-[var(--p-text)] hover:bg-[var(--p-surface-low)] font-medium'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex items-center -space-x-1 rtl:space-x-reverse shrink-0">
                    {opt.swatches.map((hex) => (
                      <span
                        key={hex}
                        className="w-3 h-3 rounded-full border border-black/15"
                        style={{backgroundColor: hex}}
                      />
                    ))}
                  </span>
                  <span className="truncate">{opt.label}</span>
                </span>
                {active && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
