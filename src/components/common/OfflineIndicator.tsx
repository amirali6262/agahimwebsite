import React from 'react';
import {WifiOff} from 'lucide-react';
import {useOnlineStatus} from '../../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-[#1E3B2F] dark:bg-[#2F6BFF] border border-[#F4EAD5]/30 dark:border-white/25 px-3.5 py-2 text-xs font-bold text-[#F4EAD5] dark:text-white shadow-lg">
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>حالت آفلاین فعال است — اطلاعات ذخیره‌شده محلی در دسترس هستند</span>
    </div>
  );
};
