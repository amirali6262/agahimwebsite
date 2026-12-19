import React, {useEffect, useRef, useState} from 'react';
import {Check, Moon, Palette, Sun} from 'lucide-react';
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
    id: 'light',
    label: 'روشن (کلاسیک)',
    swatches: ['#F4EAD5', '#1E3B2F', '#FF3EA5'],
  },
  {
    id: 'dark',
    label: 'تیره (شب)',
    swatches: ['#090A10', '#2F6BFF', '#FF7A1A'],
  },
  {
    id: 'aizome',
    label: 'Aizome Indigo',
    swatches: ['#1C2747', '#DCDFE0', '#FF5B14'],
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
        {theme === 'light' ? (
          <Sun className="w-4 h-4" />
        ) : theme === 'dark' ? (
          <Moon className="w-4 h-4" />
        ) : (
          <Palette className="w-4 h-4" />
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="انتخاب ترکیب رنگی"
          className={`absolute left-0 z-50 w-52 rounded-xl border border-[#1E3B2F]/15 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/25 bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] shadow-xl p-1.5 space-y-1 ${
            direction === 'up' ? 'bottom-full mb-2' : 'top-full mt-2'
          }`}
        >
          <p className="px-2.5 py-1 text-[10px] font-bold text-[#284A3C]/80 dark:text-[#90AEFF] aizome:text-[#DCDFE0]/70">
            انتخاب ترکیب رنگی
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
                    ? 'bg-[#1E3B2F] text-[#F4EAD5] dark:bg-[#2F6BFF] dark:text-white aizome:bg-[#FF5B14] aizome:text-[#12192E] font-bold'
                    : 'text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] hover:bg-[#1E3B2F]/10 dark:hover:bg-[#2F6BFF]/20 aizome:hover:bg-[#2C3C69] font-medium'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex items-center -space-x-1 rtl:space-x-reverse shrink-0">
                    {opt.swatches.map((hex) => (
                      <span
                        key={hex}
                        className="w-3 h-3 rounded-full border border-black/20 dark:border-white/25 aizome:border-[#DCDFE0]/40"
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
