import React, {useState} from 'react';
import {
  ArrowLeft,
  Building2,
  Edit3,
  Plus,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {Business, CustomerProfile, EntityType, TaxCase} from '../../types/tax';
import {buildTaxCaseChains} from '../../utils/caseChains';
import {formatRials, toEnglishDigits, toPersianDigits} from '../../utils/jalali';
import {useModalAccessibility} from '../../hooks/useModalAccessibility';

interface BusinessSelectorProps {
  customer: CustomerProfile;
  businesses: Business[];
  taxCases: TaxCase[];
  leadDays: number;
  onSelectBusiness: (businessId: string) => void;
  onAddBusiness: (
    payload: Omit<Business, 'id' | 'customerId' | 'createdAt'>,
  ) => void;
  onUpdateBusiness: (business: Business) => void;
  onDeleteBusiness: (businessId: string) => void;
}

export const BusinessSelector: React.FC<BusinessSelectorProps> = ({
  customer,
  businesses,
  taxCases,
  leadDays,
  onSelectBusiness,
  onAddBusiness,
  onUpdateBusiness,
  onDeleteBusiness,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Business | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const modalDialogRef = useModalAccessibility<HTMLDivElement>(
    modalOpen,
    () => setModalOpen(false),
  );

  // Form states
  const [entityType, setEntityType] = useState<EntityType>('حقوقی');
  const [name, setName] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [economicCode, setEconomicCode] = useState('');
  const [taxOfficeCode, setTaxOfficeCode] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');

  const openCreateModal = () => {
    setEditing(null);
    setEntityType('حقوقی');
    setName('');
    setNationalId('');
    setEconomicCode('');
    setTaxOfficeCode('');
    setCity('');
    setAddress('');
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (biz: Business) => {
    setEditing(biz);
    setEntityType(biz.entityType);
    setName(biz.name);
    setNationalId(biz.nationalId);
    setEconomicCode(biz.economicCode);
    setTaxOfficeCode(biz.taxOfficeCode || '');
    setCity(biz.city);
    setAddress(biz.address);
    setError('');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (name.trim().length < 2) {
      setError('نام کسب‌وکار یا شرکت را وارد کنید.');
      return;
    }

    const cleanNational = toEnglishDigits(nationalId).replace(/\s|-/g, '');
    if (entityType === 'حقیقی' && !/^\d{10}$/.test(cleanNational)) {
      setError('کد ملی شخص حقیقی باید ۱۰ رقم باشد.');
      return;
    }
    if (entityType === 'حقوقی' && !/^\d{11}$/.test(cleanNational)) {
      setError('شناسه ملی شخص حقوقی باید ۱۱ رقم باشد.');
      return;
    }

    if (editing) {
      onUpdateBusiness({
        ...editing,
        entityType,
        name: name.trim(),
        nationalId: cleanNational,
        economicCode: toEnglishDigits(economicCode).trim(),
        taxOfficeCode: toEnglishDigits(taxOfficeCode).trim(),
        city: city.trim() || 'تهران',
        address: address.trim(),
      });
    } else {
      onAddBusiness({
        entityType,
        name: name.trim(),
        nationalId: cleanNational,
        economicCode: toEnglishDigits(economicCode).trim(),
        taxOfficeCode: toEnglishDigits(taxOfficeCode).trim(),
        city: city.trim() || 'تهران',
        address: address.trim(),
      });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Welcome & Primary Action Header */}
      <section className="rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1.5 min-w-0">
          <span className="inline-flex self-start items-center px-2.5 py-1 rounded-lg bg-[var(--p-surface-container)] text-[var(--p-primary-text)] text-xs font-semibold">
            خوش آمدید، {customer.fullName}
          </span>
          <h1 className="text-[22px] leading-8 font-extrabold text-[var(--p-text)]">
            کسب‌وکارهای تعریف‌شده
          </h1>
          <p className="text-xs leading-5 text-[var(--p-text-muted)]">
            می‌توانید به تعداد نامحدود کسب‌وکار جدید ایجاد کرده و برای مدیریت پرونده‌ها وارد داشبورد اختصاصی هر کدام شوید.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-6 py-2.5 text-[13px] font-bold transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
        >
          <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>تعریف کسب‌وکار جدید</span>
        </button>
      </section>

      {businesses.length === 0 ? (
        <div className="rounded-2xl bg-[var(--p-surface-card)] border border-dashed border-[var(--p-border)] py-16 px-6 text-center">
          <Building2 className="w-12 h-12 mx-auto text-[var(--p-text-muted)] opacity-50" />
          <h2 className="mt-4 text-lg font-bold text-[var(--p-text)]">
            هنوز هیچ کسب‌وکاری ثبت نشده است
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-[var(--p-text-muted)] max-w-md mx-auto">
            اولین کسب‌وکار حقیقی یا حقوقی خود را تعریف کنید تا داشبورد مالیاتی اختصاصی آن فعال شود.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-5 py-2.5 min-h-[40px] text-[13px] font-bold transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>افزودن اولین کسب‌وکار</span>
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {businesses.map((biz) => {
            const bizCases = taxCases.filter((c) => c.businessId === biz.id);
            const bizChains = buildTaxCaseChains(bizCases, leadDays);
            const urgentCount = bizChains.filter(
              (ch) => ch.hasUrgentDeadline,
            ).length;
            const totalAmount = bizChains.reduce(
              (acc, ch) => acc + (ch.currentDebtRials || 0),
              0,
            );

            return (
              <article
                key={biz.id}
                className="min-w-0 rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] hover:border-[var(--p-primary)] p-5 flex flex-col justify-between gap-4 transition-colors"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-xs text-[var(--p-text-muted)] min-w-0">
                      {biz.entityType === 'حقوقی' ? (
                        <Building2 className="w-[18px] h-[18px] text-[var(--p-primary-text)] shrink-0" aria-hidden="true" />
                      ) : (
                        <UserCheck className="w-[18px] h-[18px] text-[var(--p-tertiary)] shrink-0" aria-hidden="true" />
                      )}
                      <span className="font-semibold text-[var(--p-text)] truncate">
                        شخص {biz.entityType} · {biz.city || 'تهران'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(biz)}
                        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[var(--p-text-muted)] hover:bg-[var(--p-surface-low)] hover:text-[var(--p-text)] transition-colors"
                        aria-label={`ویرایش ${biz.name}`}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(biz.id)}
                        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[var(--p-text-muted)] hover:bg-[var(--p-error-bg)] hover:text-[var(--p-error)] transition-colors"
                        aria-label={`حذف ${biz.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <h2 className="text-lg leading-7 font-bold text-[var(--p-text)] truncate">
                    {biz.name}
                  </h2>

                  <p className="text-xs font-semibold text-[var(--p-text-muted)] font-mono-num tabular-nums truncate">
                    {biz.entityType === 'حقوقی' ? 'شناسه ملی' : 'کد ملی'}:{' '}
                    {toPersianDigits(biz.nationalId)}
                    {biz.economicCode && (
                      <>
                        {' · '}کد اقتصادی: {toPersianDigits(biz.economicCode)}
                      </>
                    )}
                  </p>

                  {/* Per-Business Stats Strip */}
                  <div className="pt-4 mt-2 border-t border-[var(--p-border)] grid grid-cols-3 gap-2">
                    <div>
                      <span className="block text-xs font-semibold text-[var(--p-text-muted)]">
                        پرونده‌ها
                      </span>
                      <span className="mt-0.5 block text-[15px] font-bold text-[var(--p-text)] tabular-nums">
                        {toPersianDigits(bizCases.length)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-xs font-semibold text-[var(--p-text-muted)]">
                        نزدیک موعد
                      </span>
                      <div className="mt-0.5">
                        {urgentCount > 0 ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[var(--p-warning-bg)] text-[var(--p-warning-text)] text-xs font-semibold tabular-nums whitespace-nowrap">
                            {toPersianDigits(urgentCount)} فوری
                          </span>
                        ) : (
                          <span className="text-xs font-semibold text-[var(--p-tertiary)] tabular-nums">
                            {toPersianDigits(0)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-xs font-semibold text-[var(--p-text-muted)]">
                        جمع مبالغ
                      </span>
                      <span className="mt-0.5 block text-xs font-semibold text-[var(--p-text)] tabular-nums truncate">
                        {formatRials(totalAmount)}
                      </span>
                    </div>
                  </div>
                </div>

                {confirmDeleteId === biz.id ? (
                  <div className="pt-4 border-t border-[var(--p-error)]/40 space-y-2">
                    <p className="text-xs text-[var(--p-error)] font-medium">
                      تمامی پرونده‌های این کسب‌وکار حذف می‌شود. مطمئن هستید؟
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteBusiness(biz.id);
                          setConfirmDeleteId(null);
                        }}
                        className="flex-1 rounded-xl bg-[var(--p-error)] hover:opacity-90 text-white py-2 text-xs font-semibold transition-opacity"
                      >
                        تایید حذف
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="flex-1 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] hover:bg-[var(--p-surface-container)] py-2 text-xs font-medium text-[var(--p-text)] transition-colors"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectBusiness(biz.id)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] px-4 py-2.5 text-[13px] font-bold transition-colors min-h-[40px]"
                  >
                    <span>ورود به داشبورد مالیاتی</span>
                    <ArrowLeft className="w-[18px] h-[18px]" aria-hidden="true" />
                  </button>
                )}
              </article>
            );
          })}
        </section>
      )}

      {/* Create / Edit Business Modal */}
      {modalOpen && (
        <div
          ref={modalDialogRef}
          tabIndex={-1}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 focus:outline-none"
          role="dialog"
          aria-modal="true"
          aria-label={editing ? 'ویرایش کسب‌وکار' : 'تعریف کسب‌وکار جدید'}
        >
          <div className="w-full max-w-2xl rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--p-border)]">
              <h2 className="text-base font-bold text-[var(--p-text)]">
                {editing ? 'ویرایش اطلاعات کسب‌وکار' : 'تعریف کسب‌وکار جدید'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-9 h-9 inline-flex items-center justify-center rounded-xl text-[var(--p-text-muted)] hover:bg-[var(--p-surface-low)] hover:text-[var(--p-text)] transition-colors"
                aria-label="بستن"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-3">
              {error && (
                <div className="rounded-xl bg-[var(--p-error-bg)] border border-[var(--p-error)]/40 px-3.5 py-2.5 text-xs font-medium text-[var(--p-error-text)]">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-5 min-w-0">
                  <label className="block text-xs font-semibold text-[var(--p-text-muted)] mb-1">
                    نوع شخصیت *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['حقوقی', 'حقیقی'] as EntityType[]).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setEntityType(type)}
                        className={`h-9 rounded-xl border px-3 text-xs font-bold transition-colors ${
                          entityType === type
                            ? 'border-[var(--p-primary)] bg-[var(--p-primary)] text-[var(--p-on-primary)]'
                            : 'border-[var(--p-border)] bg-[var(--p-surface-low)] text-[var(--p-text-muted)] hover:text-[var(--p-text)]'
                        }`}
                      >
                        شخص {type}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="sm:col-span-7 min-w-0">
                  <label className="block text-xs font-semibold text-[var(--p-text-muted)] mb-1">
                    {entityType === 'حقوقی'
                      ? 'نام شرکت / موسسه *'
                      : 'نام کسب‌وکار / واحد صنفی *'}
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 text-sm text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-[var(--p-text-muted)] mb-1">
                    {entityType === 'حقوقی'
                      ? 'شناسه ملی (۱۱ رقم) *'
                      : 'کد ملی (۱۰ رقم) *'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={nationalId}
                    onChange={(e) => setNationalId(e.target.value)}
                    className="w-full h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 text-sm text-[var(--p-text)] font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-[var(--p-text-muted)] mb-1">
                    کد اقتصادی
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={economicCode}
                    onChange={(e) => setEconomicCode(e.target.value)}
                    className="w-full h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 text-sm text-[var(--p-text)] font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-semibold text-[var(--p-text-muted)] mb-1">
                    کد واحد مالیاتی (اختیاری)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={taxOfficeCode}
                    onChange={(e) => setTaxOfficeCode(e.target.value)}
                    className="w-full h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 text-sm text-[var(--p-text)] font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-4 min-w-0">
                  <label className="block text-xs font-semibold text-[var(--p-text-muted)] mb-1">
                    شهر
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="تهران"
                    className="w-full h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 text-sm text-[var(--p-text)] placeholder:text-[var(--p-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
                  />
                </div>
                <div className="sm:col-span-8 min-w-0">
                  <label className="block text-xs font-semibold text-[var(--p-text-muted)] mb-1">
                    نشانی (اختیاری)
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full h-9 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 text-sm text-[var(--p-text)] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="submit"
                  className="flex-1 h-10 rounded-xl bg-[var(--p-primary)] hover:bg-[var(--p-primary-hover)] text-[var(--p-on-primary)] text-sm font-bold transition-colors"
                >
                  {editing ? 'ذخیره تغییرات' : 'ایجاد کسب‌وکار'}
                </button>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-5 h-10 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] hover:bg-[var(--p-surface-container)] text-sm font-medium text-[var(--p-text)] transition-colors"
                >
                  انصراف
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
