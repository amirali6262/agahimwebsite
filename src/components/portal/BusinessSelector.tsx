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
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/20">
        <div>
          <p className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-[#EDE0C6] dark:bg-[#111B3D] aizome:bg-[#16203B] border border-[#1E3B2F]/20 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 text-xs font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
            خوش آمدید، {customer.fullName}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
            کسب‌وکارهای تعریف‌شده
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400 aizome:text-[#DCDFE0]/75">
            می‌توانید به تعداد نامحدود کسب‌وکار جدید ایجاد کرده و برای مدیریت پرونده‌ها وارد داشبورد اختصاصی هر کدام شوید.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E] px-5 py-3 text-sm font-bold transition-colors whitespace-nowrap shrink-0 min-h-[46px] shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>تعریف کسب‌وکار جدید</span>
        </button>
      </div>

      {businesses.length === 0 ? (
        <div className="rounded-3xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-dashed border-[#1E3B2F]/25 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/30 py-16 px-6 text-center">
          <Building2 className="w-12 h-12 mx-auto text-[#1E3B2F]/40 dark:text-[#2F6BFF]/60 aizome:text-[#DCDFE0]/45" />
          <h2 className="mt-4 text-lg font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0]">
            هنوز هیچ کسب‌وکاری ثبت نشده است
          </h2>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 max-w-md mx-auto">
            اولین کسب‌وکار حقیقی یا حقوقی خود را تعریف کنید تا داشبورد مالیاتی اختصاصی آن فعال شود.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E] px-5 py-2.5 text-sm font-bold shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>افزودن اولین کسب‌وکار</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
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
              <div
                key={biz.id}
                className="rounded-2xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/40 aizome:border-[#DCDFE0]/20 p-6 flex flex-col justify-between hover:border-[#1E3B2F]/60 dark:hover:border-[#2F6BFF] aizome:hover:border-[#DCDFE0]/50 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
                      {biz.entityType === 'حقوقی' ? (
                        <Building2 className="w-4 h-4 text-[#1E3B2F] dark:text-[#2F6BFF] aizome:text-[#DCDFE0]" />
                      ) : (
                        <UserCheck className="w-4 h-4 text-[#1E3B2F] dark:text-[#749AFF] aizome:text-[#FF7A40]" />
                      )}
                      <span className="font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]">
                        شخص {biz.entityType}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{biz.city || 'تهران'}</span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(biz)}
                        className="p-2 rounded-lg text-slate-400 aizome:text-[#DCDFE0]/60 hover:text-slate-700 dark:hover:text-slate-200 aizome:hover:text-[#DCDFE0] hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#2C3C69]"
                        aria-label={`ویرایش ${biz.name}`}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(biz.id)}
                        className="p-2 rounded-lg text-slate-400 aizome:text-[#DCDFE0]/60 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 aizome:hover:bg-rose-950/35"
                        aria-label={`حذف ${biz.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-white aizome:text-[#DCDFE0] truncate">
                    {biz.name}
                  </h2>

                  <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 font-mono-num">
                    {biz.entityType === 'حقوقی' ? 'شناسه ملی' : 'کد ملی'}:{' '}
                    {toPersianDigits(biz.nationalId)}
                    {biz.economicCode && (
                      <>
                        {' · '}کد اقتصادی: {toPersianDigits(biz.economicCode)}
                      </>
                    )}
                  </div>

                  {/* Per-Business Stats Strip */}
                  <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 aizome:border-[#DCDFE0]/15 grid grid-cols-3 gap-3 text-xs">
                    <div>
                      <p className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">پرونده‌ها</p>
                      <p className="mt-1 text-base font-bold text-slate-900 dark:text-white aizome:text-[#DCDFE0] tabular-nums">
                        {toPersianDigits(bizCases.length)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">نزدیک موعد</p>
                      <p className="mt-1">
                        <span
                          className={`inline-block text-base font-bold tabular-nums ${
                            urgentCount > 0
                              ? 'px-2 py-0.5 rounded-lg bg-[#1E3B2F] text-[#F4EAD5] dark:bg-[#2F6BFF] dark:text-white aizome:bg-[#FF5B14] aizome:text-[#12192E]'
                              : 'text-[#1E3B2F] dark:text-[#749AFF] aizome:text-[#DCDFE0]'
                          }`}
                        >
                          {toPersianDigits(urgentCount)}
                        </span>
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">جمع مبالغ</p>
                      <p className="mt-1 text-xs font-bold text-slate-900 dark:text-white aizome:text-[#DCDFE0] tabular-nums truncate">
                        {formatRials(totalAmount)}
                      </p>
                    </div>
                  </div>
                </div>

                {confirmDeleteId === biz.id ? (
                  <div className="mt-5 pt-4 border-t border-rose-200 dark:border-rose-900/50 aizome:border-rose-800/60 space-y-2">
                    <p className="text-xs text-rose-700 dark:text-rose-300 aizome:text-rose-300 font-medium">
                      تمامی پرونده‌های این کسب‌وکار حذف می‌شود. مطمئن هستید؟
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteBusiness(biz.id);
                          setConfirmDeleteId(null);
                        }}
                        className="flex-1 rounded-xl bg-rose-600 hover:bg-rose-700 text-white py-2 text-xs font-semibold"
                      >
                        تایید حذف
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/30 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0] aizome:hover:bg-[#2C3C69]"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectBusiness(biz.id)}
                    className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E] py-2.5 text-sm font-bold transition-colors min-h-[44px] shadow-sm"
                  >
                    <span>ورود به داشبورد مالیاتی</span>
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Business Modal */}
      {modalOpen && (
        <div
          ref={modalDialogRef}
          tabIndex={-1}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 aizome:bg-[#12192E]/75 backdrop-blur-sm p-4 focus:outline-none"
          role="dialog"
          aria-modal="true"
          aria-label={editing ? 'ویرایش کسب‌وکار' : 'تعریف کسب‌وکار جدید'}
        >
          <div className="w-full max-w-lg rounded-3xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 p-6 sm:p-7 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 aizome:border-[#DCDFE0]/15">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white aizome:text-[#DCDFE0]">
                {editing ? 'ویرایش اطلاعات کسب‌وکار' : 'تعریف کسب‌وکار جدید'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-lg text-slate-500 aizome:text-[#DCDFE0]/70 hover:bg-slate-100 dark:hover:bg-slate-800 aizome:hover:bg-[#273661]"
                aria-label="بستن"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              {error && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 aizome:bg-rose-950/40 border border-rose-200 dark:border-rose-900 aizome:border-rose-700/60 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300 aizome:text-rose-200">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-2">
                  نوع شخصیت *
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {(['حقوقی', 'حقیقی'] as EntityType[]).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setEntityType(type)}
                      className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
                        entityType === type
                          ? 'border-[#1E3B2F] bg-[#1E3B2F] text-[#F4EAD5] dark:border-[#2F6BFF] dark:bg-[#2F6BFF] dark:text-white aizome:border-[#DCDFE0] aizome:bg-[#DCDFE0] aizome:text-[#1C2747]'
                          : 'border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/25 text-slate-600 dark:text-slate-400 aizome:text-[#DCDFE0]/70 aizome:hover:bg-[#273661]'
                      }`}
                    >
                      شخص {type}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                  {entityType === 'حقوقی'
                    ? 'نام شرکت / موسسه *'
                    : 'نام کسب‌وکار / واحد صنفی *'}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                    {entityType === 'حقوقی'
                      ? 'شناسه ملی (۱۱ رقم) *'
                      : 'کد ملی (۱۰ رقم) *'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={nationalId}
                    onChange={(e) => setNationalId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                    کد اقتصادی
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={economicCode}
                    onChange={(e) => setEconomicCode(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                    کد واحد مالیاتی (اختیاری)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={taxOfficeCode}
                    onChange={(e) => setTaxOfficeCode(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] font-mono-num text-left focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                    شهر
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="تهران"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85 mb-1.5">
                  نشانی (اختیاری)
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/25 bg-white dark:bg-slate-950 aizome:bg-[#151E3A] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white aizome:text-[#DCDFE0] focus:outline-none focus:ring-2 focus:ring-teal-600 aizome:focus:ring-[#FF5B14]"
                />
              </div>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E] py-3 text-sm font-bold transition-colors shadow-sm"
                >
                  {editing ? 'ذخیره تغییرات' : 'ایجاد کسب‌وکار'}
                </button>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-5 rounded-xl border border-slate-300 dark:border-slate-700 aizome:border-[#DCDFE0]/30 py-3 text-sm font-medium text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0] aizome:hover:bg-[#2C3C69]"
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
