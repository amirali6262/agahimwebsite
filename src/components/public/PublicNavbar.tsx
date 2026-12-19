import React, {useEffect, useState} from 'react';
import {Menu, X} from 'lucide-react';

export type PublicPage = 'home' | 'rules' | 'contact';

interface PublicNavbarProps {
  activePage: PublicPage;
  onNavigate: (page: PublicPage) => void;
  onOpenPortal: () => void;
  isLoggedIn: boolean;
}

export const PublicNavbar: React.FC<PublicNavbarProps> = ({
  activePage,
  onNavigate,
  onOpenPortal,
  isLoggedIn,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 12);
    handleScroll();
    window.addEventListener('scroll', handleScroll, {passive: true});
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navItems: {id: PublicPage; label: string}[] = [
    {id: 'home', label: 'صفحه نخست'},
    {id: 'rules', label: 'قوانین و مقررات'},
    {id: 'contact', label: 'تماس با ما'},
  ];

  const handleSelect = (page: PublicPage) => {
    onNavigate(page);
    setMobileMenuOpen(false);
  };

  return (
    <header
      className={`sticky top-0 z-40 bg-[#F4EAD5]/95 dark:bg-[#090A10]/95 aizome:bg-[#1C2747]/95 backdrop-blur-md border-b border-[#1E3B2F]/15 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/20 transition-shadow duration-300 ${
        scrolled ? 'shadow-lg shadow-[#1E3B2F]/10 dark:shadow-black/50' : ''
      }`}
    >
      <div
        className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8 transition-[height] duration-300 ${
          scrolled ? 'h-14' : 'h-16'
        }`}
      >
        {/* Zone 1: Single Brand Wordmark / Logo */}
        <button
          type="button"
          onClick={() => handleSelect('home')}
          aria-label="صفحه نخست آگاهیم"
          className="flex items-center shrink-0 rounded-xl bg-[#1E3B2F] dark:bg-[#0E1630] aizome:bg-[#16203B] px-2.5 py-1 border border-[#1E3B2F]/20 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3EA5] dark:focus-visible:ring-[#FF7A1A] aizome:focus-visible:ring-[#FF5B14]"
        >
          <img
            src="/assets/aistudio/download_4bf2ed15.png"
            alt="آگاهیم"
            className={`w-auto object-contain transition-[height] duration-300 ${
              scrolled ? 'h-7' : 'h-8'
            }`}
          />
        </button>

        {/* Zone 2: Exactly 3 Navigation Menus */}
        <nav
          className="hidden md:flex items-center gap-8"
          aria-label="منوی اصلی سایت"
        >
          {navItems.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`relative py-2 text-sm transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'font-bold text-[#1E3B2F] dark:text-[#749AFF] aizome:text-[#DCDFE0]'
                    : 'font-medium text-[#1E3B2F]/75 dark:text-[#F6F4EE]/80 aizome:text-[#DCDFE0]/75 hover:text-[#1E3B2F] dark:hover:text-white aizome:hover:text-[#DCDFE0]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 right-0 left-0 h-0.5 bg-[#FF3EA5] dark:bg-[#FF7A1A] aizome:bg-[#FF5B14] rounded-full"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary Action + Mobile Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenPortal}
            className="px-4 py-2 text-xs sm:text-sm font-bold text-[#090A10] aizome:text-[#12192E] bg-[#FF3EA5] hover:bg-[#E62B8F] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] rounded-xl transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
          >
            {isLoggedIn ? 'ورود به پرتال من' : 'پرتال مشتریان'}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-lg text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] hover:bg-[#1E3B2F]/10 dark:hover:bg-[#2F6BFF]/20 aizome:hover:bg-[#222F55] min-w-[40px] min-h-[40px] flex items-center justify-center"
            aria-label={mobileMenuOpen ? 'بستن منو' : 'باز کردن منو'}
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown for the 3 menus */}
      {mobileMenuOpen && (
        <nav
          className="md:hidden border-t border-[#1E3B2F]/15 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/20 bg-[#F4EAD5] dark:bg-[#090A10] aizome:bg-[#1C2747] px-4 py-3 space-y-1"
          aria-label="منوی موبایل"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`w-full text-right px-3 py-2.5 rounded-xl text-sm font-medium transition-colors min-h-[44px] flex items-center ${
                activePage === item.id
                  ? 'bg-[#FF3EA5] dark:bg-[#FF7A1A] aizome:bg-[#FF5B14] text-[#090A10] aizome:text-[#12192E] font-bold'
                  : 'text-[#1E3B2F] dark:text-[#F6F4EE]/85 aizome:text-[#DCDFE0] hover:bg-[#1E3B2F]/10 dark:hover:bg-[#2F6BFF]/20 aizome:hover:bg-[#222F55]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      )}
    </header>
  );
};
