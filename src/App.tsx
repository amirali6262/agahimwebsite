/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, {Suspense, lazy, useCallback, useEffect, useMemo, useState} from 'react';
import {
  Globe,
  Landmark,
  LogOut,
  MessageSquare,
  Scale,
  Search,
  ShieldCheck,
} from 'lucide-react';
import {ErrorBoundary} from './components/common/ErrorBoundary';
import {LanguageSwitcher} from './components/common/LanguageSwitcher';
import {OfflineIndicator} from './components/common/OfflineIndicator';
import {PWAInstallButton} from './components/common/PWAInstallButton';
import {SmsSimulatorOverlay} from './components/common/SmsSimulatorOverlay';
import {ThemeSwitcher} from './components/common/ThemeSwitcher';
import {BusinessSelector} from './components/portal/BusinessSelector';
import {GlobalQuickSearch} from './components/portal/GlobalQuickSearch';
import {PortalAuth} from './components/portal/PortalAuth';
import {HomeSliderPage} from './components/public/HomeSliderPage';
import {PublicNavbar, PublicPage} from './components/public/PublicNavbar';

const CHUNK_RELOAD_KEY = 'agahim_chunk_reload_attempted';

function isModuleFetchError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk/i.test(
    msg,
  );
}

function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{default: T}>,
) {
  return lazy(() =>
    factory()
      .then((mod) => {
        try {
          window.sessionStorage.removeItem(CHUNK_RELOAD_KEY);
        } catch {
          // Ignore storage restrictions
        }
        return mod;
      })
      .catch(async (err) => {
        await new Promise((r) => setTimeout(r, 350));
        try {
          return await factory();
        } catch (retryErr) {
          if (isModuleFetchError(retryErr)) {
            try {
              const alreadyReloaded =
                window.sessionStorage.getItem(CHUNK_RELOAD_KEY) === '1';
              if (!alreadyReloaded) {
                window.sessionStorage.setItem(CHUNK_RELOAD_KEY, '1');
                window.location.reload();
                return new Promise<{default: T}>(() => {});
              }
            } catch {
              // Fall through to throw error to ErrorBoundary
            }
          }
          throw err;
        }
      }),
  );
}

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
const BusinessDashboard = lazyWithRetry(() =>
  import('./components/portal/BusinessDashboard').then((m) => ({
    default: m.BusinessDashboard,
  })),
);
const StatutoryDeadlinesAdminPage = lazyWithRetry(() =>
  import('./components/admin/StatutoryDeadlinesAdminPage').then((m) => ({
    default: m.StatutoryDeadlinesAdminPage,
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
  DeadlineRevisionLog,
  GlobalStatutoryDeadline,
  NotificationDispatchLog,
  ReminderScheduleRule,
  UserStatutoryPreference,
} from './types/statutory';
import {NotificationDispatchAdapter} from './utils/statutoryEngine';
import {
  createStatutoryAdminAuthAdapter,
  defaultStatutoryRepository,
  getDefaultUserStatutoryPreference,
} from './utils/statutoryStorage';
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
    'dashboard' | 'cases' | 'financial-status' | 'calendar' | 'reports'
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

  // Isolated global statutory deadlines module state (persisted via swappable repository adapter)
  const [statutoryInitial] = useState(() =>
    defaultStatutoryRepository.loadSnapshot(),
  );
  const [statutoryDeadlines, setStatutoryDeadlines] = useState<
    GlobalStatutoryDeadline[]
  >(() => statutoryInitial.deadlines);
  const [statutoryRevisions, setStatutoryRevisions] = useState<
    DeadlineRevisionLog[]
  >(() => statutoryInitial.revisions);
  const [statutoryRules, setStatutoryRules] = useState<ReminderScheduleRule[]>(
    () => statutoryInitial.rules,
  );
  const [statutoryLogs, setStatutoryLogs] = useState<NotificationDispatchLog[]>(
    () => statutoryInitial.dispatchLogs,
  );
  const [statutoryUserPrefs, setStatutoryUserPrefs] = useState<
    Record<string, UserStatutoryPreference>
  >(() => statutoryInitial.userPreferences);
  const [statutoryAdminOpen, setStatutoryAdminOpen] = useState(false);

  // Simulated SMS UI state
  const [activeSmsToast, setActiveSmsToast] = useState<SmsMessage | null>(null);
  const [smsInboxOpen, setSmsInboxOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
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
    root.classList.remove('dark', 'aizome');
    root.setAttribute('data-portal-palette', theme);
    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute(
        'content',
        theme === 'emerald' ? '#19362A' : '#111C2D',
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

  useEffect(() => {
    defaultStatutoryRepository.saveDeadlines(statutoryDeadlines);
  }, [statutoryDeadlines]);

  useEffect(() => {
    defaultStatutoryRepository.saveRevisions(statutoryRevisions);
  }, [statutoryRevisions]);

  useEffect(() => {
    defaultStatutoryRepository.saveRules(statutoryRules);
  }, [statutoryRules]);

  useEffect(() => {
    defaultStatutoryRepository.saveDispatchLogs(statutoryLogs);
  }, [statutoryLogs]);

  useEffect(() => {
    defaultStatutoryRepository.saveUserPreferences(statutoryUserPrefs);
  }, [statutoryUserPrefs]);

  const activeCustomer = useMemo(
    () => customers.find((c) => c.id === session?.customerId) ?? null,
    [customers, session],
  );

  useEffect(() => {
    if (appMode !== 'portal' || !activeCustomer) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSearchOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [appMode, activeCustomer]);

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

  // Isolated RBAC boundary: swap getActorFn with verified server session/JWT claims in production.
  const statutoryAdminAuth = useMemo(
    () =>
      createStatutoryAdminAuthAdapter(() => ({
        id: activeCustomer?.id ?? 'platform-admin',
        name: activeCustomer?.fullName ?? 'مدیر پلتفرم',
        role: 'platform_admin',
      })),
    [activeCustomer?.id, activeCustomer?.fullName],
  );

  const statutoryDispatchAdapter = useMemo<NotificationDispatchAdapter>(
    () => ({
      sendSms: ({to, title, body, isTest}) => {
        pushSimulatedSms({
          phone: to,
          kind: 'deadline_alert',
          title: isTest ? `[تست] ${title}` : title,
          body,
        });
        return {ok: true};
      },
      sendPush: ({title, body, isTest}) => {
        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification(isTest ? `[تست] ${title}` : title, {body});
          } catch {
            // Fall through to in-app preview toast
          }
        }
        setAppNotice(`${isTest ? '[پیش‌نمایش اعلان] ' : ''}${title}: ${body}`);
        return {ok: true};
      },
    }),
    [pushSimulatedSms],
  );

  const activeUserStatutoryPreference = useMemo<UserStatutoryPreference | undefined>(
    () =>
      activeCustomer
        ? (statutoryUserPrefs[activeCustomer.id] ??
          getDefaultUserStatutoryPreference(activeCustomer.id))
        : undefined,
    [activeCustomer, statutoryUserPrefs],
  );

  const handleUpdateStatutoryPreference = useCallback(
    (
      patch: Partial<
        Pick<
          UserStatutoryPreference,
          'allowStatutorySms' | 'allowStatutoryPush'
        >
      >,
    ) => {
      if (!activeCustomer) return;
      setStatutoryUserPrefs((prev) => {
        const current =
          prev[activeCustomer.id] ??
          getDefaultUserStatutoryPreference(activeCustomer.id);
        return {
          ...prev,
          [activeCustomer.id]: {
            ...current,
            ...patch,
            updatedAt: new Date().toISOString(),
          },
        };
      });
    },
    [activeCustomer],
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
    <div className="min-h-screen flex flex-col bg-[var(--p-bg)] text-[var(--p-text)] transition-colors duration-150 overflow-x-hidden">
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

          <main className="flex-1 flex flex-col">
            {publicPage === 'home' && (
              <HomeSliderPage
                onOpenPortal={() => setAppMode('portal')}
                onNavigate={(page) => {
                  setPublicPage(page);
                  window.scrollTo({top: 0, behavior: 'smooth'});
                }}
              />
            )}
            <ErrorBoundary>
              <Suspense
                fallback={
                  <div className="min-h-[50vh] flex items-center justify-center text-sm font-medium text-[var(--p-text-muted)]">
                    در حال بارگذاری...
                  </div>
                }
              >
                {publicPage === 'rules' && (
                  <RulesPage onOpenPortal={() => setAppMode('portal')} />
                )}
                {publicPage === 'contact' && <ContactPage />}
              </Suspense>
            </ErrorBoundary>
          </main>

          <footer className="border-t border-[var(--p-border)] bg-[var(--p-surface-card)]">
            <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-sidebar-bg)] text-[var(--p-sidebar-text)] px-3 py-1">
                  <Landmark className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="text-[13px] font-bold">آگاهیم</span>
                </span>
                <span className="text-[12px] text-[var(--p-text-muted)]">
                  سامانه هوشمند مدیریت پرونده‌ها و تعهدات مالیاتی
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setPublicPage('home');
                    window.scrollTo({top: 0, behavior: 'smooth'});
                  }}
                  className="text-[12px] font-semibold text-[var(--p-text-muted)] hover:text-[var(--p-primary-text)] transition-colors"
                >
                  صفحه نخست
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (publicPage !== 'home') {
                      setPublicPage('home');
                      window.setTimeout(() => {
                        document
                          .getElementById('capabilities')
                          ?.scrollIntoView({behavior: 'smooth', block: 'start'});
                      }, 80);
                    } else {
                      document
                        .getElementById('capabilities')
                        ?.scrollIntoView({behavior: 'smooth', block: 'start'});
                    }
                  }}
                  className="text-[12px] font-semibold text-[var(--p-text-muted)] hover:text-[var(--p-primary-text)] transition-colors"
                >
                  امکانات
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPublicPage('rules');
                    window.scrollTo({top: 0, behavior: 'smooth'});
                  }}
                  className="text-[12px] font-semibold text-[var(--p-text-muted)] hover:text-[var(--p-primary-text)] transition-colors"
                >
                  قوانین و مقررات
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPublicPage('contact');
                    window.scrollTo({top: 0, behavior: 'smooth'});
                  }}
                  className="text-[12px] font-semibold text-[var(--p-text-muted)] hover:text-[var(--p-primary-text)] transition-colors"
                >
                  تماس با ما
                </button>
                <span
                  dir="ltr"
                  className="text-[12px] font-semibold font-mono-num text-[var(--p-text-muted)] tabular-nums"
                >
                  {toPersianDigits('021-88904510')}
                </span>
                <div className="flex items-center gap-2">
                  <PWAInstallButton variant="subtle" />
                  <ThemeSwitcher
                    theme={theme}
                    onChange={setTheme}
                    direction="up"
                    buttonClassName="inline-flex items-center justify-center rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-text-muted)] hover:bg-[var(--p-surface-low)] w-9 h-9 transition-colors"
                  />
                </div>
              </div>
            </div>
          </footer>
        </>
      ) : !activeCustomer ? (
        <div
          data-portal-palette={theme}
          className="min-h-screen flex flex-col bg-[var(--p-bg)] text-[var(--p-text)] transition-colors duration-150"
        >
          <PortalAuth
            customers={customers}
            portalPalette={theme}
            onChangePortalPalette={setTheme}
            onBackToWebsite={() => setAppMode('public')}
            onSendOtpSms={handleSendOtpSms}
            onCompleteRegister={handleCompleteRegister}
            onCompleteLogin={handleCompleteLogin}
            autoFillOtp={autoFillOtp}
            onClearAutoFillOtp={() => setAutoFillOtp(null)}
          />
        </div>
      ) : (
        <div
          data-portal-palette={theme}
          className="min-h-screen flex flex-col bg-[var(--p-bg)] text-[var(--p-text)] transition-colors duration-150"
        >
          {/* Portal Top App Bar */}
          <header className="no-print sticky top-0 z-40 w-full h-14 bg-[var(--p-surface-card)] border-b border-[var(--p-border)]">
            <div className="w-full px-3 sm:px-4 h-14 flex items-center justify-between gap-3">
              {/* Brand & Portal Identity */}
              <div className="flex items-center gap-2 min-w-0 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setSession((prev) =>
                      prev ? {...prev, activeBusinessId: null} : null,
                    )
                  }
                  aria-label="لیست کسب‌وکارهای آگاهیم"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-sidebar-bg)] text-[var(--p-sidebar-text)] px-3 py-1.5 shrink-0 hover:opacity-95 transition-opacity"
                >
                  <Landmark className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="text-[15px] font-bold leading-6">آگاهیم</span>
                </button>
                <span
                  aria-hidden="true"
                  className="text-[var(--p-border)] hidden sm:inline"
                >
                  /
                </span>
                <span className="hidden xl:inline-flex items-center px-2.5 py-1 rounded-lg bg-[var(--p-surface-low)] text-[var(--p-text)] text-xs font-semibold truncate">
                  پرتال مشتریان · {activeCustomer.fullName}
                </span>
              </div>

              {/* Center Global Quick Search (Ctrl+K) */}
              <div className="hidden md:flex flex-1 max-w-md min-w-0 mx-2">
                <button
                  type="button"
                  onClick={() => setQuickSearchOpen(true)}
                  aria-label="جستجوی سریع پرونده، شماره برگ یا کسب‌وکار"
                  className="flex items-center justify-between gap-2 w-full h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] hover:border-[var(--p-primary)]/60 px-3 text-xs text-[var(--p-text-muted)] transition-colors min-w-0"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      جستجوی سریع پرونده، شماره برگ یا کسب‌وکار...
                    </span>
                  </span>
                  <kbd className="inline-flex items-center rounded-md border border-[var(--p-border)] bg-[var(--p-surface-card)] px-1.5 py-0.5 text-[10px] font-mono-num text-[var(--p-text-muted)] shrink-0">
                    Ctrl+K
                  </kbd>
                </button>
              </div>

              {/* Global Actions */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setQuickSearchOpen(true)}
                  aria-label="جستجوی سریع"
                  className="md:hidden inline-flex items-center justify-center rounded-xl bg-[var(--p-surface-card)] text-[var(--p-text-muted)] border border-[var(--p-border)] w-9 h-9 hover:bg-[var(--p-surface-low)] transition-colors"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                </button>

                {activeBusiness && !statutoryAdminOpen && (
                  <button
                    type="button"
                    onClick={() => setDashboardTab('financial-status')}
                    aria-current={
                      dashboardTab === 'financial-status' ? 'page' : undefined
                    }
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold h-9 transition-colors whitespace-nowrap ${
                      dashboardTab === 'financial-status'
                        ? 'bg-[var(--p-primary)] text-[var(--p-on-primary)] border-[var(--p-primary)] font-bold'
                        : 'bg-[var(--p-surface-card)] text-[var(--p-text)] border-[var(--p-border)] hover:bg-[var(--p-surface-low)]'
                    }`}
                    title="وضعیت مالی پرونده مالیاتی"
                  >
                    <Scale className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="hidden sm:inline">وضعیت مالی پرونده</span>
                  </button>
                )}

                {statutoryAdminAuth.canAccessAdmin() && (
                  <button
                    type="button"
                    onClick={() => setStatutoryAdminOpen((open) => !open)}
                    aria-current={statutoryAdminOpen ? 'page' : undefined}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold h-9 transition-colors whitespace-nowrap ${
                      statutoryAdminOpen
                        ? 'bg-[var(--p-primary)] text-[var(--p-on-primary)] border-[var(--p-primary)] font-bold'
                        : 'bg-[var(--p-surface-card)] text-[var(--p-text)] border-[var(--p-border)] hover:bg-[var(--p-surface-low)]'
                    }`}
                    title="مدیریت سررسیدهای عمومی قانونی (ادمین پلتفرم)"
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="hidden sm:inline">ادمین سررسیدها</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setAppMode('public')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--p-surface-card)] text-[var(--p-text)] border border-[var(--p-border)] px-3 text-xs font-semibold hover:bg-[var(--p-surface-low)] h-9 transition-colors whitespace-nowrap"
                  title="مشاهده وب‌سایت عمومی"
                >
                  <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">وب‌سایت</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSmsInboxOpen(true)}
                  className="relative inline-flex items-center gap-1.5 rounded-xl bg-[var(--p-surface-card)] text-[var(--p-text)] border border-[var(--p-border)] px-3 text-xs font-semibold hover:bg-[var(--p-surface-low)] h-9 transition-colors whitespace-nowrap"
                  aria-label={
                    unreadSmsCount > 0
                      ? `صندوق پیامک، ${toPersianDigits(unreadSmsCount)} پیام خوانده‌نشده`
                      : 'صندوق پیامک‌های شبیه‌سازی‌شده'
                  }
                >
                  <MessageSquare
                    className="w-4 h-4 text-[var(--p-primary-text)] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="hidden sm:inline">صندوق پیامک</span>
                  {unreadSmsCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="inline-flex items-center justify-center rounded-lg bg-[var(--p-surface-container)] text-[var(--p-primary-text)] px-2 py-0.5 text-xs font-semibold tabular-nums"
                    >
                      {toPersianDigits(unreadSmsCount)}
                    </span>
                  )}
                </button>

                <ThemeSwitcher
                  theme={theme}
                  onChange={setTheme}
                  direction="down"
                  buttonClassName="inline-flex items-center justify-center rounded-xl bg-[var(--p-surface-card)] text-[var(--p-text-muted)] border border-[var(--p-border)] w-9 h-9 hover:bg-[var(--p-surface-low)] transition-colors"
                />

                <button
                  type="button"
                  onClick={() => setSession(null)}
                  aria-label="خروج از حساب کاربری"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-error)] px-3 text-xs font-semibold hover:bg-[var(--p-error-bg)] hover:text-[var(--p-error-text)] h-9 transition-colors whitespace-nowrap"
                >
                  <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">خروج</span>
                </button>
              </div>
            </div>
          </header>

          <main
            className={`flex-1 w-full ${
              activeBusiness && !statutoryAdminOpen ? 'p-0' : 'px-3 sm:px-4 py-4'
            }`}
          >
            <ErrorBoundary>
              <Suspense
                fallback={
                  <div className="min-h-[50vh] flex items-center justify-center text-sm font-medium text-[#1E3B2F]/70 dark:text-slate-300 aizome:text-[#DCDFE0]/80">
                    در حال بارگذاری...
                  </div>
                }
              >
                {statutoryAdminOpen ? (
                  <StatutoryDeadlinesAdminPage
                    deadlines={statutoryDeadlines}
                    revisions={statutoryRevisions}
                    rules={statutoryRules}
                    dispatchLogs={statutoryLogs}
                    userPreferences={statutoryUserPrefs}
                    customers={customers}
                    businesses={businesses}
                    auth={statutoryAdminAuth}
                    dispatchAdapter={statutoryDispatchAdapter}
                    onChangeDeadlines={setStatutoryDeadlines}
                    onChangeRevisions={setStatutoryRevisions}
                    onChangeRules={setStatutoryRules}
                    onChangeDispatchLogs={setStatutoryLogs}
                    onTestPushPreview={(title, body) =>
                      setAppNotice(`[پیش‌نمایش اعلان] ${title}: ${body}`)
                    }
                    onBack={() => setStatutoryAdminOpen(false)}
                  />
                ) : !activeBusiness ? (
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
                    statutoryDeadlines={statutoryDeadlines}
                    statutoryPreference={activeUserStatutoryPreference}
                    onUpdateStatutoryPreference={handleUpdateStatutoryPreference}
                  />
                )}
              </Suspense>
            </ErrorBoundary>
          </main>
        </div>
      )}

      <div data-portal-palette={theme}>
        <GlobalQuickSearch
          isOpen={quickSearchOpen && appMode === 'portal' && !!activeCustomer}
          onClose={() => setQuickSearchOpen(false)}
          businesses={customerBusinesses}
          taxCases={taxCases}
          onSelectBusiness={(id) => {
            if (!activeCustomer) return;
            setSession({customerId: activeCustomer.id, activeBusinessId: id});
            setDashboardTab('dashboard');
          }}
          onSelectCase={(tc) => {
            if (!activeCustomer) return;
            setSession({
              customerId: activeCustomer.id,
              activeBusinessId: tc.businessId,
            });
            setDashboardTab('cases');
          }}
        />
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
      </div>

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
