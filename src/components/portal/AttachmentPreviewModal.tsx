import React, {useEffect, useState} from 'react';
import {Download, FileText, X} from 'lucide-react';
import {AttachmentMeta} from '../../types/tax';
import {getAttachmentBlob} from '../../utils/storage';
import {toPersianDigits} from '../../utils/jalali';
import {useModalAccessibility} from '../../hooks/useModalAccessibility';

interface AttachmentPreviewModalProps {
  meta: AttachmentMeta | null;
  onClose: () => void;
}

export const AttachmentPreviewModal: React.FC<AttachmentPreviewModalProps> = ({
  meta,
  onClose,
}) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!meta) return;
    let revoked = false;
    let urlToRevoke: string | null = null;
    setLoading(true);
    setError('');
    setObjectUrl(null);

    getAttachmentBlob(meta.id)
      .then((record) => {
        if (revoked) return;
        if (!record) {
          setError('فایل پیوست در حافظه محلی یافت نشد.');
          setLoading(false);
          return;
        }
        const url = URL.createObjectURL(record.blob);
        urlToRevoke = url;
        setObjectUrl(url);
        setLoading(false);
      })
      .catch(() => {
        if (!revoked) {
          setError('خطا در بارگذاری فایل پیوست.');
          setLoading(false);
        }
      });

    return () => {
      revoked = true;
      if (urlToRevoke) URL.revokeObjectURL(urlToRevoke);
    };
  }, [meta]);

  const dialogRef = useModalAccessibility<HTMLDivElement>(Boolean(meta), onClose);

  if (!meta) return null;

  const SAFE_IMAGE_MIME_TYPES = new Set([
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/webp',
    'image/gif',
    'image/bmp',
    'image/avif',
  ]);
  const normalizedMime = (meta.mimeType || '').toLowerCase().trim();
  const isSafeBlobUrl = Boolean(objectUrl && objectUrl.startsWith('blob:'));
  const isImage = isSafeBlobUrl && SAFE_IMAGE_MIME_TYPES.has(normalizedMime);
  const isPdf = isSafeBlobUrl && normalizedMime === 'application/pdf';

  const handleDownload = () => {
    if (!objectUrl) return;
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = meta.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 aizome:bg-[#12192E]/80 backdrop-blur-sm p-4 focus:outline-none"
      role="dialog"
      aria-modal="true"
      aria-label="پیش‌نمایش سند پیوست"
    >
      <div className="w-full max-w-3xl rounded-3xl bg-[#FAF4E6] dark:bg-[#0E1630] aizome:bg-[#222F55] border border-slate-200 dark:border-[#2F6BFF]/45 aizome:border-[#DCDFE0]/25 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#2F6BFF]/30 aizome:border-[#DCDFE0]/20 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-[#1E3B2F] dark:text-[#F6F4EE] aizome:text-[#DCDFE0] truncate">
              {meta.fileName}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70 font-mono-num">
              حجم: {toPersianDigits((meta.size / 1024).toFixed(1))} کیلوبایت
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {objectUrl && (
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF3EA5] hover:bg-[#E62B8F] text-[#090A10] dark:bg-[#FF7A1A] dark:hover:bg-[#E8690E] dark:text-[#090A10] aizome:bg-[#FF5B14] aizome:hover:bg-[#E04D0D] aizome:text-[#12192E] px-3.5 py-2 text-xs font-bold shadow-sm"
              >
                <Download className="w-4 h-4" />
                <span>دانلود فایل</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 aizome:text-[#DCDFE0]/70 hover:bg-[#EDE0C6] dark:hover:bg-[#111B3D] aizome:hover:bg-[#273661]"
              aria-label="بستن"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4 bg-[#F4EAD5] dark:bg-[#090A10] aizome:bg-[#151E3A] flex items-center justify-center min-h-[320px]">
          {loading && (
            <p className="text-sm text-slate-500 dark:text-slate-400 aizome:text-[#DCDFE0]/70">
              در حال بارگذاری سند...
            </p>
          )}
          {error && (
            <p className="text-sm text-rose-600 dark:text-rose-400 aizome:text-rose-300">{error}</p>
          )}
          {objectUrl && isImage && (
            <img
              src={objectUrl}
              alt={meta.fileName}
              className="max-w-full max-h-[70vh] rounded-xl object-contain shadow-md"
            />
          )}
          {objectUrl && isPdf && (
            <iframe
              src={objectUrl}
              title={meta.fileName}
              className="w-full h-[70vh] rounded-xl border border-slate-200 dark:border-slate-800 aizome:border-[#DCDFE0]/25 bg-white"
            />
          )}
          {objectUrl && !isImage && !isPdf && (
            <div className="text-center py-12 space-y-3">
              <FileText className="w-12 h-12 mx-auto text-slate-400 aizome:text-[#DCDFE0]/55" />
              <p className="text-sm text-slate-700 dark:text-slate-300 aizome:text-[#DCDFE0]/85">
                پیش‌نمایش مستقیم برای این فرمت پشتیبانی نمی‌شود؛ می‌توانید فایل را دانلود کنید.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
