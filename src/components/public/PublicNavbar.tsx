import React, {useEffect, useState} from 'react';
import {Landmark, LogIn, Menu, PlayCircle, X} from 'lucide-react';

export type PublicPage = 'home' | 'rules' | 'contact';

interface PublicNavbarProps {
  activePage: PublicPage;
  onNavigate: (page: PublicPage) => void;
  onOpenPortal: () => void;
  isLoggedIn: boolean;
}

type NavEntry =
  | {id: string; kind: 'page'; page: PublicPage; label: string}
  | {id: string; kind: 'anchor'; anchor: string; label: string};

const NAV_ENTRIES: NavEntry[] = [
  {id: 'home', kind: 'page', page: 'home', label: 'صفحه نخست'},
  {id: 'capabilities', kind: 'anchor', anchor: 'capabilities', label: 'امکانات سامانه'},
  {id: 'workflow', kind: 'anchor', anchor: 'workflow', label: 'نحوه کار'},
  {id: 'rules', kind: 'page', page: 'rules', label: 'قوانین و مقررات'},
  {id: 'contact', kind: 'page', page: 'contact', label: 'تماس با ما'},
];

export const PublicNavbar: React.FC<PublicNavbarProps> = ({
  activePage,
  onNavigate,
  onOpenPortal,
  isLoggedIn,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeAnchor, setActiveAnchor] = useState<string | null>(null);

  useEffect(() => {
    const updateScroll = () => {
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const progress =
        docHeight > 0 ? Math.min(Math.max(window.scrollY / docHeight, 0), 1) : 0;
      setScrollProgress(progress);

      if (activePage !== 'home') {
        setActiveAnchor(null);
        return;
      }

      const workflowEl = document.getElementById('workflow');
      const capabilitiesEl = document.getElementById('capabilities');
      const probeY = window.scrollY + 180;
      if (workflowEl && probeY >= workflowEl.offsetTop) {
        setActiveAnchor('workflow');
      } else if (capabilitiesEl && probeY >= capabilitiesEl.offsetTop) {
        setActiveAnchor('capabilities');
      } else {
        setActiveAnchor(null);
      }
    };

    updateScroll();
    window.addEventListener('scroll', updateScroll, {passive: true});
    window.addEventListener('resize', updateScroll, {passive: true});
    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
    };
  }, [activePage]);

  const scrollToAnchor = (anchor: string) => {
    setMobileMenuOpen(false);
    const tryScroll = () => {
      const el = document.getElementById(anchor);
      if (el) {
        el.scrollIntoView({behavior: 'smooth', block: 'start'});
      }
    };
    if (activePage !== 'home') {
      onNavigate('home');
      window.setTimeout(tryScroll, 80);
    } else {
      tryScroll();
    }
  };

  const handleSelectPage = (page: PublicPage) => {
    onNavigate(page);
    setActiveAnchor(null);
    setMobileMenuOpen(false);
  };

  const isEntryActive = (entry: NavEntry) => {
    if (entry.kind === 'anchor') {
      return activePage === 'home' && activeAnchor === entry.anchor;
    }
    if (entry.page === 'home') {
      return activePage === 'home' && !activeAnchor;
    }
    return activePage === entry.page;
  };

  return (
    <header className="sticky top-0 z-40 bg-[var(--p-surface-card)]/95 backdrop-blur-md border-b border-[var(--p-border)]">
      <div className="max-w-7xl mx-auto px-4 lg:px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-2.5 shrink-0 min-w-0">
          <button
            type="button"
            onClick={() => handleSelectPage('home')}
            aria-label="صفحه نخست آگاهیم"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-sidebar-bg)] text-[var(--p-sidebar-text)] px-3.5 py-1.5 shrink-0 hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p-primary)]"
          >
            <Landmark className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
            <span className="text-[15px] font-bold leading-6">آگاهیم</span>
          </button>
          <span
            aria-hidden="true"
            className="hidden xl:inline text-[var(--p-border)]"
          >
            /
          </span>
          <span className="hidden xl:inline text-[12px] font-semibold text-[var(--p-text-muted)] whitespace-nowrap">
            دستیار هوشمند پرونده‌های مالیاتی
          </span>
        </div>

        {/* Primary Site Links */}
        <nav
          aria-label="منوی اصلی وب‌سایت"
          className="hidden md:flex items-center gap-1"
        >
          {NAV_ENTRIES.map((entry) => {
            const active = isEntryActive(entry);
            return (
              <button
                key={entry.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() =>
                  entry.kind === 'page'
                    ? handleSelectPage(entry.page)
                    : scrollToAnchor(entry.anchor)
                }
                className={`inline-flex items-center px-3.5 py-2 rounded-xl text-[13px] transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                  active
                    ? 'bg-[var(--p-surface-low)] text-[var(--p-primary-text)] font-bold'
                    : 'text-[var(--p-text-muted)] hover:text-[var(--p-text)] hover:bg-[var(--p-surface-low)] font-semibold'
                }`}
              >
                {entry.label}
              </button>
            );
          })}
        </nav>

        {/* Header CTAs */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => scrollToAnchor('workflow')}
            className="hidden sm:inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--p-surface-card)] text-[var(--p-text)] border border-[var(--p-border)] px-3.5 py-2 min-h-[40px] text-[13px] font-bold hover:bg-[var(--p-surface-low)] transition-colors whitespace-nowrap"
          >
            <PlayCircle
              className="w-[18px] h-[18px] text-[var(--p-primary-text)] shrink-0"
              aria-hidden="true"
            />
            <span>دموی تعاملی</span>
          </button>

          <button
            type="button"
            onClick={onOpenPortal}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--p-primary)] text-[var(--p-on-primary)] px-4 py-2 min-h-[40px] text-[13px] font-bold hover:bg-[var(--p-primary-hover)] transition-colors whitespace-nowrap"
          >
            <LogIn className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
            <span>{isLoggedIn ? 'ورود به پرتال من' : 'ورود به پرتال من'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text)] hover:bg-[var(--p-surface-low)] w-10 h-10 transition-colors"
            aria-label={mobileMenuOpen ? 'بستن منو' : 'باز کردن منو'}
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Scroll Progress Indicator */}
      <div
        className="h-0.5 w-full bg-[var(--p-surface-low)] overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="h-full bg-[var(--p-primary)] origin-right transition-transform duration-75"
          style={{transform: `scaleX(${scrollProgress})`}}
        />
      </div>

      {/* Mobile Dropdown */}
      {mobileMenuOpen && (
        <nav
          className="md:hidden border-t border-[var(--p-border)] bg-[var(--p-surface-card)] px-4 py-3 space-y-1 shadow-lg"
          aria-label="منوی موبایل"
        >
          {NAV_ENTRIES.map((entry) => {
            const active = isEntryActive(entry);
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() =>
                  entry.kind === 'page'
                    ? handleSelectPage(entry.page)
                    : scrollToAnchor(entry.anchor)
                }
                className={`w-full text-right px-3.5 py-2.5 rounded-xl text-[13px] transition-colors min-h-[44px] flex items-center ${
                  active
                    ? 'bg-[var(--p-primary)] text-[var(--p-on-primary)] font-bold'
                    : 'text-[var(--p-text)] hover:bg-[var(--p-surface-low)] font-semibold'
                }`}
              >
                {entry.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => scrollToAnchor('workflow')}
            className="sm:hidden w-full text-right px-3.5 py-2.5 rounded-xl text-[13px] font-semibold text-[var(--p-primary-text)] bg-[var(--p-surface-low)] min-h-[44px] flex items-center gap-2"
          >
            <PlayCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>دموی تعاملی</span>
          </button>
        </nav>
      )}
    </header>
  );
};
