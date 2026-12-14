import React, {useState} from 'react';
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
    <header className="sticky top-0 z-40 bg-[#F4EAD5]/95 dark:bg-[#090A10]/95 backdrop-blur-md border-b border-[#1E3B2F]/15 dark:border-[#2F6BFF]/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single Brand Wordmark / Logo */}
        <button
          type="button"
          onClick={() => handleSelect('home')}
          aria-label="صفحه نخست آگاهیم"
          className="flex items-center shrink-0 rounded-xl bg-[#1E3B2F] dark:bg-[#0E1630] px-2.5 py-1 border border-[#1E3B2F]/20 dark:border-[#2F6BFF]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3EA5] dark:focus-visible:ring-[#FF7A1A]"
        >
          <img
            src="/assets/aistudio/download_4bf2ed15.png"
            alt="آگاهیم"
            className="h-8 w-auto object-contain"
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
                    ? 'font-bold text-[#1E3B2F] dark:text-[#749AFF]'
                    : 'font-medium text-[#1E3B2F]/75 dark:text-[#F6F4EE]/80 hover:text-[#1E3B2F] dark:hover:text-white'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 right-0 left-0 h-0.5 bg-[#FF3EA5] dark:bg-[#FF7A1A] rounded-full"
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
            className="px-4 py-2 text-xs sm:text-sm font-bold text-[#090A10] bg-[#FF3EA5] hover:bg-[#E62B8F] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] rounded-xl transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
          >
            {isLoggedIn ? 'ورود به پرتال من' : 'پرتال مشتریان'}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-lg text-[#1E3B2F] dark:text-[#F6F4EE] hover:bg-[#1E3B2F]/10 dark:hover:bg-[#2F6BFF]/20 min-w-[40px] min-h-[40px] flex items-center justify-center"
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
          className="md:hidden border-t border-[#1E3B2F]/15 dark:border-[#2F6BFF]/30 bg-[#F4EAD5] dark:bg-[#090A10] px-4 py-3 space-y-1"
          aria-label="منوی موبایل"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`w-full text-right px-3 py-2.5 rounded-xl text-sm font-medium transition-colors min-h-[44px] flex items-center ${
                activePage === item.id
                  ? 'bg-[#FF3EA5] dark:bg-[#FF7A1A] text-[#090A10] font-bold'
                  : 'text-[#1E3B2F] dark:text-[#F6F4EE]/85 hover:bg-[#1E3B2F]/10 dark:hover:bg-[#2F6BFF]/20'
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
