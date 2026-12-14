/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Globe,
  LogOut,
  MessageSquare,
  Moon,
  Sun,
} from 'lucide-react';
import {OfflineIndicator} from './components/common/OfflineIndicator';
import {PWAInstallButton} from './components/common/PWAInstallButton';
import {SmsSimulatorOverlay} from './components/common/SmsSimulatorOverlay';
import {BusinessDashboard} from './components/portal/BusinessDashboard';
import {BusinessSelector} from './components/portal/BusinessSelector';
import {PortalAuth} from './components/portal/PortalAuth';
import {ContactPage} from './components/public/ContactPage';
import {HomeSliderPage} from './components/public/HomeSliderPage';
import {PublicNavbar, PublicPage} from './components/public/PublicNavbar';
import {RulesPage} from './components/public/RulesPage';
import {
  ActiveSession,
  AlertSettings,
  Business,
  CustomerProfile,
  SmsMessage,
  TaxCase,
} from './types/tax';
import {formatDocumentTitle} from './utils/caseChains';
import {daysUntilJalaliDate, toPersianDigits} from './utils/jalali';
import {
  deleteAttachmentBlob,
  loadAlertSettings,
  loadBusinesses,
  loadCustomers,
  loadSession,
  loadSmsMessages,
  loadTaxCases,
  loadTheme,
  saveAlertSettings,
  saveBusinesses,
  saveCustomers,
  saveSession,
  saveSmsMessages,
  saveTaxCases,
  saveTheme,
} from './utils/storage';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [appMode, setAppMode] = useState<'public' | 'portal'>('public');
  const [publicPage, setPublicPage] = useState<PublicPage>('home');
  const [dashboardTab, setDashboardTab] = useState<
    'dashboard' | 'cases' | 'calendar' | 'reports'
  >('dashboard');

  // Persistent state
  const [customers, setCustomers] = useState<CustomerProfile[]>(() =>
    loadCustomers(),
  );
  const [businesses, setBusinesses] = useState<Business[]>(() =>
    loadBusinesses(),
  );
  const [taxCases, setTaxCases] = useState<TaxCase[]>(() => loadTaxCases());
  const [smsMessages, setSmsMessages] = useState<SmsMessage[]>(() =>
    loadSmsMessages(),
  );
  const [alertSettings, setAlertSettings] = useState<AlertSettings>(() =>
    loadAlertSettings(),
  );
  const [session, setSession] = useState<ActiveSession | null>(() =>
    loadSession(),
  );

  // Simulated SMS UI state
  const [activeSmsToast, setActiveSmsToast] = useState<SmsMessage | null>(null);
  const [smsInboxOpen, setSmsInboxOpen] = useState(false);
  const [autoFillOtp, setAutoFillOtp] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveCustomers(customers);
  }, [customers]);

  useEffect(() => {
    saveBusinesses(businesses);
  }, [businesses]);

  useEffect(() => {
    saveTaxCases(taxCases);
  }, [taxCases]);

  useEffect(() => {
    saveSmsMessages(smsMessages);
  }, [smsMessages]);

  useEffect(() => {
    saveAlertSettings(alertSettings);
  }, [alertSettings]);

  useEffect(() => {
    saveSession(session);
  }, [session]);

  const activeCustomer = useMemo(
    () => customers.find((c) => c.id === session?.customerId) ?? null,
    [customers, session],
  );

  const customerBusinesses = useMemo(
    () =>
      activeCustomer
        ? businesses.filter((b) => b.customerId === activeCustomer.id)
        : [],
    [businesses, activeCustomer],
  );

  const activeBusiness = useMemo(
    () =>
      customerBusinesses.find((b) => b.id === session?.activeBusinessId) ??
      null,
    [customerBusinesses, session],
  );

  const activeBusinessCases = useMemo(
    () =>
      activeBusiness
        ? taxCases.filter((c) => c.businessId === activeBusiness.id)
        : [],
    [taxCases, activeBusiness],
  );

  const pushSimulatedSms = useCallback(
    (msg: Omit<SmsMessage, 'id' | 'createdAt' | 'read'>) => {
      const fullMsg: SmsMessage = {
        ...msg,
        id: `sms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
        read: false,
      };
      setSmsMessages((prev) => [fullMsg, ...prev].slice(0, 100));
      setActiveSmsToast(fullMsg);
    },
    [],
  );

  const handleSendOtpSms = useCallback(
    (phone: string, otpCode: string, contextTitle: string) => {
      pushSimulatedSms({
        phone,
        kind: 'otp',
        title: contextTitle,
        body: `کد تایید شما در سامانه آگاهیم: ${toPersianDigits(otpCode)} (این کد تا ۹۰ ثانیه معتبر است).`,
        otpCode,
      });
    },
    [pushSimulatedSms],
  );

  const handleSendDeadlineSms = useCallback(
    (taxCase: TaxCase, daysRemaining: number) => {
      if (!activeCustomer) return;
      const biz = businesses.find((b) => b.id === taxCase.businessId);
      const timingText =
        daysRemaining < 0
          ? `${toPersianDigits(Math.abs(daysRemaining))} روز از موعد آن گذشته است`
          : daysRemaining === 0
            ? 'امروز آخرین مهلت آن است'
            : `${toPersianDigits(daysRemaining)} روز تا سررسید آن باقی مانده است`;

      pushSimulatedSms({
        phone: activeCustomer.phone,
        kind: 'deadline_alert',
        title: `هشدار سررسید مالیاتی · ${biz?.name || ''}`,
        body: `${formatDocumentTitle(taxCase)} (${taxCase.taxType}${taxCase.season ? ` - فصل ${taxCase.season}` : ''}) سال مالی ${toPersianDigits(taxCase.fiscalYear)} با تاریخ سررسید ${toPersianDigits(taxCase.dueDate)} — ${timingText}.`,
        businessId: taxCase.businessId,
        taxCaseId: taxCase.id,
      });
    },
    [activeCustomer, businesses, pushSimulatedSms],
  );

  const handleCompleteRegister = ({
    customer,
    initialBusiness,
  }: {
    customer: Omit<CustomerProfile, 'id' | 'createdAt'>;
    initialBusiness: Omit<Business, 'id' | 'customerId' | 'createdAt'>;
  }) => {
    const now = new Date().toISOString();
    const customerId = `cust_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newCustomer: CustomerProfile = {
      ...customer,
      id: customerId,
      createdAt: now,
    };

    const newBusiness: Business = {
      ...initialBusiness,
      id: `biz_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      customerId,
      createdAt: now,
    };

    setCustomers((prev) => [...prev, newCustomer]);
    setBusinesses((prev) => [...prev, newBusiness]);
    // Per user choice: start completely blank (no sample tax cases) and let user see their business list
    setSession({customerId, activeBusinessId: null});
    setActiveSmsToast(null);
  };

  const handleCompleteLogin = (customer: CustomerProfile) => {
    setSession({customerId: customer.id, activeBusinessId: null});
    setActiveSmsToast(null);

    if (alertSettings.autoNotifyOnLogin) {
      const myBizIds = new Set(
        businesses
          .filter((b) => b.customerId === customer.id)
          .map((b) => b.id),
      );
      const urgentCase = taxCases.find((c) => {
        if (!myBizIds.has(c.businessId)) return false;
        const d = daysUntilJalaliDate(c.dueDate);
        return d !== null && d <= alertSettings.leadDays;
      });
      if (urgentCase) {
        const d = daysUntilJalaliDate(urgentCase.dueDate) ?? 0;
        const biz = businesses.find((b) => b.id === urgentCase.businessId);
        pushSimulatedSms({
          phone: customer.phone,
          kind: 'deadline_alert',
          title: `یادآور خودکار سررسید · ${biz?.name || ''}`,
          body: `${formatDocumentTitle(urgentCase)} (${urgentCase.taxType}${urgentCase.season ? ` - فصل ${urgentCase.season}` : ''}) سال مالی ${toPersianDigits(urgentCase.fiscalYear)} سررسید ${toPersianDigits(urgentCase.dueDate)} نیازمند پیگیری است.`,
          businessId: urgentCase.businessId,
          taxCaseId: urgentCase.id,
        });
        void d;
      }
    }
  };

  const handleAddBusiness = (
    payload: Omit<Business, 'id' | 'customerId' | 'createdAt'>,
  ) => {
    if (!activeCustomer) return;
    const newBiz: Business = {
      ...payload,
      id: `biz_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      customerId: activeCustomer.id,
      createdAt: new Date().toISOString(),
    };
    setBusinesses((prev) => [newBiz, ...prev]);
  };

  const handleUpdateBusiness = (updated: Business) => {
    setBusinesses((prev) =>
      prev.map((b) => (b.id === updated.id ? updated : b)),
    );
  };

  const handleDeleteBusiness = (businessId: string) => {
    const casesToRemove = taxCases.filter((c) => c.businessId === businessId);
    casesToRemove.forEach((c) => {
      if (c.attachment?.id) {
        deleteAttachmentBlob(c.attachment.id).catch(() => {});
      }
      c.stageAttachments?.forEach((att) => {
        deleteAttachmentBlob(att.id).catch(() => {});
      });
      c.workflowEvents?.forEach((evt) => {
        if (evt.attachment?.id) {
          deleteAttachmentBlob(evt.attachment.id).catch(() => {});
        }
      });
    });
    setTaxCases((prev) => prev.filter((c) => c.businessId !== businessId));
    setBusinesses((prev) => prev.filter((b) => b.id !== businessId));
    if (session?.activeBusinessId === businessId) {
      setSession((prev) =>
        prev ? {...prev, activeBusinessId: null} : null,
      );
    }
  };

  const handleAddTaxCase = (newCaseOrList: TaxCase | TaxCase[]) => {
    const incoming = Array.isArray(newCaseOrList)
      ? newCaseOrList
      : [newCaseOrList];
    setTaxCases((prev) => [...incoming, ...prev]);
    for (const item of incoming) {
      const days = daysUntilJalaliDate(item.dueDate);
      if (days !== null && days <= alertSettings.leadDays) {
        handleSendDeadlineSms(item, days);
      }
    }
  };

  const handleUpdateTaxCase = (updated: TaxCase) => {
    setTaxCases((prev) =>
      prev.map((c) => (c.id === updated.id ? updated : c)),
    );
  };

  const handleDeleteTaxCases = (caseIds: string[]) => {
    const deleteSet = new Set(caseIds);
    const targets = taxCases.filter((c) => deleteSet.has(c.id));
    if (targets.length === 0) return;

    // Protect referential integrity if a single node with an active surviving child is passed
    const wouldOrphan = taxCases.some(
      (c) =>
        !deleteSet.has(c.id) &&
        ((c.parentCaseId && deleteSet.has(c.parentCaseId)) ||
          (c.previousAssessment?.sourceCaseId &&
            deleteSet.has(c.previousAssessment.sourceCaseId))),
    );
    if (wouldOrphan) return;

    const candidateIds: string[] = [];
    for (const target of targets) {
      if (target.attachment?.id) candidateIds.push(target.attachment.id);
      target.stageAttachments?.forEach((att) => candidateIds.push(att.id));
      target.workflowEvents?.forEach((evt) => {
        if (evt.attachment?.id) candidateIds.push(evt.attachment.id);
      });
    }

    const remaining = taxCases.filter((c) => !deleteSet.has(c.id));
    candidateIds.forEach((attId) => {
      const stillReferenced = remaining.some(
        (c) =>
          c.attachment?.id === attId ||
          c.stageAttachments?.some((att) => att.id === attId) ||
          c.workflowEvents?.some((evt) => evt.attachment?.id === attId),
      );
      if (!stillReferenced) {
        deleteAttachmentBlob(attId).catch(() => {});
      }
    });

    // If a child node was deleted individually (e.g. from Timeline), revert its surviving parent's stage
    const revertedParentMap = new Map<string, TaxCase>();
    for (const target of targets) {
      const pid = target.parentCaseId ?? target.previousAssessment?.sourceCaseId;
      if (pid && !deleteSet.has(pid)) {
        const parent = remaining.find((c) => c.id === pid);
        if (parent) {
          const events = parent.workflowEvents ?? [];
          const lastEvt = events[events.length - 1];
          if (lastEvt?.snapshotBefore) {
            revertedParentMap.set(parent.id, {
              ...parent,
              ...lastEvt.snapshotBefore,
              workflowEvents: events.slice(0, -1),
              updatedAt: new Date().toISOString(),
            });
          } else {
            revertedParentMap.set(parent.id, {
              ...parent,
              workflowStage: 'initial_assessment',
              workflowStatus:
                parent.documentType === 'برگ مطالبه'
                  ? 'برگ مطالبه اولیه'
                  : 'برگ تشخیص اولیه',
              workflowEvents: events.length > 0 ? events.slice(0, -1) : events,
              updatedAt: new Date().toISOString(),
            });
          }
        }
      }
    }

    setTaxCases(
      remaining.map((c) => {
        const updated = revertedParentMap.get(c.id) ?? c;
        if (
          updated.supplementaryOfCaseId &&
          deleteSet.has(updated.supplementaryOfCaseId)
        ) {
          return {...updated, supplementaryOfCaseId: undefined};
        }
        return updated;
      }),
    );
  };

  const handleDeleteTaxCase = (caseId: string) => {
    handleDeleteTaxCases([caseId]);
  };

  const unreadSmsCount = smsMessages.filter((m) => !m.read).length;

  return (
    <div className="min-h-screen flex flex-col bg-[#F4EAD5] dark:bg-[#090A10] text-[#1E3B2F] dark:text-[#F6F4EE]">
      {appMode === 'public' ? (
        <>
          <PublicNavbar
            activePage={publicPage}
            onNavigate={(page) => {
              setPublicPage(page);
              window.scrollTo({top: 0, behavior: 'smooth'});
            }}
            onOpenPortal={() => setAppMode('portal')}
            isLoggedIn={!!activeCustomer}
          />

          <main className="flex-1">
            {publicPage === 'home' && (
              <HomeSliderPage
                onOpenPortal={() => setAppMode('portal')}
                onNavigate={(page) => {
                  setPublicPage(page);
                  window.scrollTo({top: 0, behavior: 'smooth'});
                }}
              />
            )}
            {publicPage === 'rules' && (
              <RulesPage onOpenPortal={() => setAppMode('portal')} />
            )}
            {publicPage === 'contact' && <ContactPage />}
          </main>

          <footer className="border-t border-[#1E3B2F]/15 dark:border-[#2F6BFF]/30 bg-[#F4EAD5] dark:bg-[#090A10] py-8">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#284A3C] dark:text-[#90AEFF]">
                <span className="inline-flex items-center rounded-lg bg-[#1E3B2F] dark:bg-[#0E1630] dark:border dark:border-[#2F6BFF]/40 px-2 py-1">
                  <img
                    src="/assets/aistudio/download_4bf2ed15.png"
                    alt="آگاهیم"
                    className="h-6 w-auto object-contain"
                  />
                </span>
                <span aria-hidden="true">·</span>
                <span>سامانه مدیریت تعهدات و اوراق مالیاتی آگاهیم</span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setPublicPage('rules')}
                  className="hover:text-slate-900 dark:hover:text-white"
                >
                  قوانین و مقررات
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setPublicPage('contact')}
                  className="hover:text-slate-900 dark:hover:text-white"
                >
                  تماس با ما
                </button>
              </div>

              <div className="flex items-center gap-2.5">
                <PWAInstallButton variant="subtle" />
                <button
                  type="button"
                  onClick={() =>
                    setTheme((t) => (t === 'light' ? 'dark' : 'light'))
                  }
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-w-[40px] min-h-[40px] flex items-center justify-center"
                  aria-label={
                    theme === 'light' ? 'تغییر به تم تیره' : 'تغییر به تم روشن'
                  }
                >
                  {theme === 'light' ? (
                    <Moon className="w-4 h-4" />
                  ) : (
                    <Sun className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          </footer>
        </>
      ) : !activeCustomer ? (
        <PortalAuth
          customers={customers}
          onBackToWebsite={() => setAppMode('public')}
          onSendOtpSms={handleSendOtpSms}
          onCompleteRegister={handleCompleteRegister}
          onCompleteLogin={handleCompleteLogin}
          autoFillOtp={autoFillOtp}
          onClearAutoFillOtp={() => setAutoFillOtp(null)}
        />
      ) : (
        <div className="min-h-screen flex flex-col">
          {/* Portal Top App Bar */}
          <header className="no-print sticky top-0 z-40 bg-[#F4EAD5]/95 dark:bg-[#090A10]/95 backdrop-blur-md border-b border-[#1E3B2F]/15 dark:border-[#2F6BFF]/30">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() =>
                    setSession((prev) =>
                      prev ? {...prev, activeBusinessId: null} : null,
                    )
                  }
                  aria-label="لیست کسب‌وکارهای آگاهیم"
                  className="inline-flex items-center rounded-xl bg-[#1E3B2F] dark:bg-[#0E1630] px-2.5 py-1 border border-[#1E3B2F]/20 dark:border-[#2F6BFF]/40 shrink-0"
                >
                  <img
                    src="/assets/aistudio/download_4bf2ed15.png"
                    alt="آگاهیم"
                    className="h-8 w-auto object-contain"
                  />
                </button>
                <span className="hidden sm:inline text-[#1E3B2F]/35 dark:text-[#2F6BFF]/50">
                  /
                </span>
                <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-lg bg-[#1E3B2F]/10 dark:bg-[#2F6BFF]/20 border border-[#1E3B2F]/20 dark:border-[#2F6BFF]/40 text-xs font-semibold text-[#1E3B2F] dark:text-[#F6F4EE] truncate">
                  پرتال مشتریان · {activeCustomer.fullName}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setAppMode('public')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#1E3B2F]/25 dark:border-[#2F6BFF]/40 px-3 py-2 text-xs font-medium text-[#1E3B2F] dark:text-[#F6F4EE] hover:bg-[#1E3B2F]/10 dark:hover:bg-[#2F6BFF]/20 min-h-[40px]"
                  title="مشاهده وب‌سایت عمومی"
                >
                  <Globe className="w-4 h-4" />
                  <span className="hidden sm:inline">وب‌سایت</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSmsInboxOpen(true)}
                  className="relative inline-flex items-center gap-1.5 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] px-3 py-2 text-xs font-bold text-[#090A10] min-h-[40px] transition-colors"
                  aria-label="صندوق پیامک‌های شبیه‌سازی‌شده"
                >
                  <MessageSquare className="w-4 h-4 text-[#090A10]" />
                  <span className="hidden sm:inline">صندوق پیامک</span>
                  {unreadSmsCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md bg-[#1E3B2F] text-[#F4EAD5] dark:bg-[#090A10] dark:text-[#FF7A1A] text-[10px] font-bold tabular-nums">
                      {toPersianDigits(unreadSmsCount)}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setTheme((t) => (t === 'light' ? 'dark' : 'light'))
                  }
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 min-w-[40px] min-h-[40px] flex items-center justify-center"
                  aria-label={
                    theme === 'light' ? 'تغییر به تم تیره' : 'تغییر به تم روشن'
                  }
                >
                  {theme === 'light' ? (
                    <Moon className="w-4 h-4" />
                  ) : (
                    <Sun className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setSession(null)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 min-h-[40px]"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">خروج</span>
                </button>
              </div>
            </div>
          </header>

          <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
            {!activeBusiness ? (
              <BusinessSelector
                customer={activeCustomer}
                businesses={customerBusinesses}
                taxCases={taxCases}
                onSelectBusiness={(id) => {
                  setSession({
                    customerId: activeCustomer.id,
                    activeBusinessId: id,
                  });
                  setDashboardTab('dashboard');
                }}
                onAddBusiness={handleAddBusiness}
                onUpdateBusiness={handleUpdateBusiness}
                onDeleteBusiness={handleDeleteBusiness}
              />
            ) : (
              <BusinessDashboard
                business={activeBusiness}
                allBusinesses={customerBusinesses}
                cases={activeBusinessCases}
                alertSettings={alertSettings}
                onUpdateAlertSettings={setAlertSettings}
                onSwitchBusiness={(id) => {
                  setSession({
                    customerId: activeCustomer.id,
                    activeBusinessId: id,
                  });
                  setDashboardTab('dashboard');
                }}
                onOpenBusinessList={() =>
                  setSession({
                    customerId: activeCustomer.id,
                    activeBusinessId: null,
                  })
                }
                onAddCase={handleAddTaxCase}
                onUpdateCase={handleUpdateTaxCase}
                onDeleteCase={handleDeleteTaxCase}
                onDeleteCases={handleDeleteTaxCases}
                onSendDeadlineSms={handleSendDeadlineSms}
                activeTab={dashboardTab}
                onChangeTab={setDashboardTab}
              />
            )}
          </main>
        </div>
      )}

      <SmsSimulatorOverlay
        messages={smsMessages}
        activeToast={activeSmsToast}
        onDismissToast={() => setActiveSmsToast(null)}
        isOpen={smsInboxOpen}
        onClose={() => setSmsInboxOpen(false)}
        onMarkAllRead={() =>
          setSmsMessages((prev) => prev.map((m) => ({...m, read: true})))
        }
        onClearAll={() => setSmsMessages([])}
        onUseOtp={(code) => {
          setAutoFillOtp(code);
          setActiveSmsToast(null);
        }}
      />

      <OfflineIndicator />
    </div>
  );
}
