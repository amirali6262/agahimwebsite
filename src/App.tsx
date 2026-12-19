/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, {Suspense, lazy, useCallback, useEffect, useMemo, useState} from 'react';
import {
  Globe,
  LogOut,
  MessageSquare,
} from 'lucide-react';
import {LanguageSwitcher} from './components/common/LanguageSwitcher';
import {OfflineIndicator} from './components/common/OfflineIndicator';
import {PWAInstallButton} from './components/common/PWAInstallButton';
import {SmsSimulatorOverlay} from './components/common/SmsSimulatorOverlay';
import {ThemeSwitcher} from './components/common/ThemeSwitcher';
import {HomeSliderPage} from './components/public/HomeSliderPage';
import {PublicNavbar, PublicPage} from './components/public/PublicNavbar';

function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{default: T}>,
) {
  return lazy(() =>
    factory().catch(async (err) => {
      await new Promise((r) => setTimeout(r, 350));
      try {
        return await factory();
      } catch {
        throw err;
      }
    }),
  );
}

const BusinessDashboard = lazyWithRetry(() =>
  import('./components/portal/BusinessDashboard').then((m) => ({
    default: m.BusinessDashboard,
  })),
);
const BusinessSelector = lazyWithRetry(() =>
  import('./components/portal/BusinessSelector').then((m) => ({
    default: m.BusinessSelector,
  })),
);
const PortalAuth = lazyWithRetry(() =>
  import('./components/portal/PortalAuth').then((m) => ({
    default: m.PortalAuth,
  })),
);
const ContactPage = lazyWithRetry(() =>
  import('./components/public/ContactPage').then((m) => ({
    default: m.ContactPage,
  })),
);
const RulesPage = lazyWithRetry(() =>
  import('./components/public/RulesPage').then((m) => ({
    default: m.RulesPage,
  })),
);
import {
  ActiveSession,
  AlertSettings,
  Business,
  CustomerProfile,
  SmsMessage,
  TaxCase,
} from './types/tax';
import {
  buildDeadlineSmsBody,
  getCaseAlertEvaluation,
} from './utils/caseChains';
import {resolveCaseEngine} from './utils/caseLifecycle';
import {createId} from './utils/ids';
import {toPersianDigits} from './utils/jalali';
import {
  AppTheme,
  collectCaseAttachmentIds,
  deleteAttachmentBlob,
  loadAlertSettings,
  loadBusinesses,
  loadCustomers,
  loadSession,
  loadSmsMessages,
  loadTaxCases,
  loadTheme,
  onStorageWriteError,
  saveAlertSettings,
  saveBusinesses,
  saveCustomers,
  saveSession,
  saveSmsMessages,
  saveTaxCases,
  saveTheme,
  subscribeStorage,
} from './utils/storage';

export default function App() {
  const [theme, setTheme] = useState<AppTheme>(() => loadTheme());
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
  const [appNotice, setAppNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!appNotice) return;
    const timer = window.setTimeout(() => setAppNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [appNotice]);

  // Cross-tab synchronization: mirror data changed in other open tabs.
  useEffect(() => {
    const unsubscribers = [
      subscribeStorage('customers', () => setCustomers(loadCustomers())),
      subscribeStorage('businesses', () => setBusinesses(loadBusinesses())),
      subscribeStorage('taxCases', () => setTaxCases(loadTaxCases())),
      subscribeStorage('smsMessages', () => setSmsMessages(loadSmsMessages())),
      subscribeStorage('alertSettings', () =>
        setAlertSettings(loadAlertSettings()),
      ),
      subscribeStorage('session', () => setSession(loadSession())),
      subscribeStorage('theme', () => setTheme(loadTheme())),
    ];
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, []);

  // Tell the user when browser storage is full so data is not lost silently.
  useEffect(() => {
    return onStorageWriteError(() => {
      setAppNotice(
        'حافظه مرورگر پر است و ذخیره‌سازی انجام نشد. برخی تغییرات اخیر ذخیره نشده‌اند. فضا را آزاد کنید یا از داده‌ها پشتیبان بگیرید.',
      );
    });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.classList.toggle('aizome', theme === 'aizome');
    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute(
        'content',
        theme === 'dark'
          ? '#090A10'
          : theme === 'aizome'
            ? '#1C2747'
            : '#1E3B2F',
      );
    }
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
        id: createId('sms'),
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

      pushSimulatedSms({
        phone: activeCustomer.phone,
        kind: 'deadline_alert',
        title: `هشدار سررسید مالیاتی · ${biz?.name || ''}`,
        body: buildDeadlineSmsBody(taxCase, daysRemaining, 'manual'),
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
    const customerId = createId('cust');
    const newCustomer: CustomerProfile = {
      ...customer,
      id: customerId,
      createdAt: now,
    };

    const newBusiness: Business = {
      ...initialBusiness,
      id: createId('biz'),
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
      // Send one reminder for every urgent case (latest node of each chain),
      // not only the first one.
      const urgentCases = taxCases
        .filter(
          (c) =>
            myBizIds.has(c.businessId) &&
            getCaseAlertEvaluation(c, alertSettings.leadDays).isUrgent,
        )
        .sort(
          (a, b) =>
            (getCaseAlertEvaluation(a, alertSettings.leadDays).daysLeft ?? 0) -
            (getCaseAlertEvaluation(b, alertSettings.leadDays).daysLeft ?? 0),
        );
      for (const urgentCase of urgentCases) {
        const d =
          getCaseAlertEvaluation(urgentCase, alertSettings.leadDays).daysLeft ??
          0;
        const biz = businesses.find((b) => b.id === urgentCase.businessId);
        pushSimulatedSms({
          phone: customer.phone,
          kind: 'deadline_alert',
          title: `یادآور خودکار سررسید · ${biz?.name || ''}`,
          body: buildDeadlineSmsBody(urgentCase, d, 'auto_login'),
          businessId: urgentCase.businessId,
          taxCaseId: urgentCase.id,
        });
      }
    }
  };

  const handleAddBusiness = (
    payload: Omit<Business, 'id' | 'customerId' | 'createdAt'>,
  ) => {
    if (!activeCustomer) return;
    const newBiz: Business = {
      ...payload,
      id: createId('biz'),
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
      collectCaseAttachmentIds(c).forEach((attId) => {
        deleteAttachmentBlob(attId).catch(() => {});
      });
    });
    setTaxCases((prev) => prev.filter((c) => c.businessId !== businessId));
    setSmsMessages((prev) => prev.filter((m) => m.businessId !== businessId));
    setBusinesses((prev) => prev.filter((b) => b.id !== businessId));
    if (session?.activeBusinessId === businessId) {
      setSession((prev) =>
        prev ? {...prev, activeBusinessId: null} : null,
      );
    }
  };

  const handleAddTaxCase = (newCaseOrList: TaxCase | TaxCase[]) => {
    const incomingRaw = Array.isArray(newCaseOrList)
      ? newCaseOrList
      : [newCaseOrList];
    const incoming = incomingRaw.map((item) => ({
      ...item,
      engine: resolveCaseEngine(item),
    }));
    setTaxCases((prev) => [...incoming, ...prev]);
    for (const item of incoming) {
      const evalInfo = getCaseAlertEvaluation(item, alertSettings.leadDays);
      // Do not send alerts for historical/overdue cases added later.
      if (
        evalInfo.isUrgent &&
        evalInfo.daysLeft !== null &&
        evalInfo.daysLeft >= 0
      ) {
        handleSendDeadlineSms(item, evalInfo.daysLeft);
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
    if (wouldOrphan) {
      setAppNotice(
        'این پرونده مرحلهٔ بعدی فعال دارد و به‌صورت تکی حذف نشد. ابتدا مرحلهٔ بعدی را حذف کنید یا کل پرونده را حذف نمایید.',
      );
      return;
    }

    const candidateIds: string[] = [];
    for (const target of targets) {
      candidateIds.push(...collectCaseAttachmentIds(target));
    }

    const remaining = taxCases.filter((c) => !deleteSet.has(c.id));
    const remainingIds = new Set<string>();
    for (const c of remaining) {
      collectCaseAttachmentIds(c).forEach((id) => remainingIds.add(id));
    }
    candidateIds.forEach((attId) => {
      if (!remainingIds.has(attId)) {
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

    setSmsMessages((prev) =>
      prev.filter((m) => !m.taxCaseId || !deleteSet.has(m.taxCaseId)),
    );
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
    <div className="min-h-screen flex flex-col bg-[#F4EAD5] dark:bg-[#090A10] aizome:bg-[#1C2747] text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
      <LanguageSwitcher />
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
            <Suspense
              fallback={
                <div className="min-h-[50vh] flex items-center justify-center text-sm font-medium text-[#1E3B2F]/70 dark:text-slate-300 aizome:text-[#DCDFE0]/80">
                  در حال بارگذاری...
                </div>
              }
            >
              {publicPage === 'rules' && (
                <RulesPage onOpenPortal={() => setAppMode('portal')} />
              )}
              {publicPage === 'contact' && <ContactPage />}
            </Suspense>
          </main>

          <footer className="border-t border-[#1E3B2F]/15 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/20 bg-[#F4EAD5] dark:bg-[#090A10] aizome:bg-[#1C2747] pt-8 pb-28 sm:pb-8">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#284A3C] dark:text-[#90AEFF] aizome:text-[#DCDFE0]/80">
                <span className="inline-flex items-center rounded-lg bg-[#1E3B2F] dark:bg-[#0E1630] dark:border dark:border-[#2F6BFF]/40 aizome:bg-[#16203B] aizome:border aizome:border-[#DCDFE0]/25 px-2 py-1">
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
                  className="hover:text-slate-900 dark:hover:text-white aizome:hover:text-[#DCDFE0]"
                >
                  قوانین و مقررات
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setPublicPage('contact')}
                  className="hover:text-slate-900 dark:hover:text-white aizome:hover:text-[#DCDFE0]"
                >
                  تماس با ما
                </button>
              </div>

              <div className="flex items-center gap-2.5">
                <PWAInstallButton variant="subtle" />
                <ThemeSwitcher
                  theme={theme}
                  onChange={setTheme}
                  direction="up"
                  buttonClassName="p-2 rounded-lg border border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/25 text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#222F55] min-w-[40px] min-h-[40px] flex items-center justify-center transition-colors"
                />
              </div>
            </div>
          </footer>
        </>
      ) : !activeCustomer ? (
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center text-sm font-medium text-[#1E3B2F]/70 dark:text-slate-300 aizome:text-[#DCDFE0]/80">
              در حال بارگذاری پرتال...
            </div>
          }
        >
          <PortalAuth
            customers={customers}
            onBackToWebsite={() => setAppMode('public')}
            onSendOtpSms={handleSendOtpSms}
            onCompleteRegister={handleCompleteRegister}
            onCompleteLogin={handleCompleteLogin}
            autoFillOtp={autoFillOtp}
            onClearAutoFillOtp={() => setAutoFillOtp(null)}
          />
        </Suspense>
      ) : (
        <div className="min-h-screen flex flex-col">
          {/* Portal Top App Bar */}
          <header className="no-print sticky top-0 z-40 bg-[#F4EAD5]/95 dark:bg-[#090A10]/95 aizome:bg-[#1C2747]/95 backdrop-blur-md border-b border-[#1E3B2F]/15 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/20">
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
                  className="inline-flex items-center rounded-xl bg-[#1E3B2F] dark:bg-[#0E1630] aizome:bg-[#16203B] px-2.5 py-1 border border-[#1E3B2F]/20 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/25 shrink-0"
                >
                  <img
                    src="/assets/aistudio/download_4bf2ed15.png"
                    alt="آگاهیم"
                    className="h-8 w-auto object-contain"
                  />
                </button>
                <span className="hidden sm:inline text-[#1E3B2F]/35 dark:text-[#2F6BFF]/50 aizome:text-[#DCDFE0]/40">
                  /
                </span>
                <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-lg bg-[#1E3B2F]/10 dark:bg-[#2F6BFF]/20 aizome:bg-[#222F55] border border-[#1E3B2F]/20 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/25 text-xs font-semibold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] truncate">
                  پرتال مشتریان · {activeCustomer.fullName}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setAppMode('public')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#1E3B2F]/25 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/30 px-3 py-2 text-xs font-medium text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] hover:bg-[#1E3B2F]/10 dark:hover:bg-[#2F6BFF]/20 aizome:hover:bg-[#222F55] min-h-[40px]"
                  title="مشاهده وب‌سایت عمومی"
                >
                  <Globe className="w-4 h-4" />
                  <span className="hidden sm:inline">وب‌سایت</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSmsInboxOpen(true)}
                  className="relative inline-flex items-center gap-1.5 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] px-3 py-2 text-xs font-bold text-[#090A10] aizome:text-[#12192E] min-h-[40px] transition-colors"
                  aria-label="صندوق پیامک‌های شبیه‌سازی‌شده"
                >
                  <MessageSquare className="w-4 h-4 text-[#090A10] aizome:text-[#12192E]" />
                  <span className="hidden sm:inline">صندوق پیامک</span>
                  {unreadSmsCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md bg-[#1E3B2F] text-[#F4EAD5] dark:bg-[#090A10] dark:text-[#FF7A1A] aizome:bg-[#1C2747] aizome:text-[#DCDFE0] text-[10px] font-bold tabular-nums">
                      {toPersianDigits(unreadSmsCount)}
                    </span>
                  )}
                </button>

                <ThemeSwitcher
                  theme={theme}
                  onChange={setTheme}
                  direction="down"
                  buttonClassName="p-2 rounded-xl border border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/25 text-slate-600 dark:text-slate-300 aizome:text-[#DCDFE0] hover:bg-slate-50 dark:hover:bg-slate-800 aizome:hover:bg-[#222F55] min-w-[40px] min-h-[40px] flex items-center justify-center transition-colors"
                />

                <button
                  type="button"
                  onClick={() => setSession(null)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 aizome:border-rose-500/40 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-400 aizome:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 aizome:hover:bg-rose-950/40 min-h-[40px]"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">خروج</span>
                </button>
              </div>
            </div>
          </header>

          <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
            <Suspense
              fallback={
                <div className="min-h-[50vh] flex items-center justify-center text-sm font-medium text-[#1E3B2F]/70 dark:text-slate-300 aizome:text-[#DCDFE0]/80">
                  در حال بارگذاری داشبورد...
                </div>
              }
            >
              {!activeBusiness ? (
                <BusinessSelector
                  customer={activeCustomer}
                  businesses={customerBusinesses}
                  taxCases={taxCases}
                  leadDays={alertSettings.leadDays}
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
            </Suspense>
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

      {appNotice && (
        <div
          role="alert"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[90] w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-rose-700 text-white px-4 py-3 shadow-2xl text-xs sm:text-sm font-semibold flex items-start justify-between gap-3"
        >
          <span>{appNotice}</span>
          <button
            type="button"
            onClick={() => setAppNotice(null)}
            aria-label="بستن پیام"
            className="shrink-0 rounded-lg px-2 py-0.5 bg-white/15 hover:bg-white/25"
          >
            بستن
          </button>
        </div>
      )}
    </div>
  );
}
