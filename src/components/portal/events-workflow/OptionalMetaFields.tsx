import React from 'react';
import {Eye, FileText, Paperclip, Upload, X} from 'lucide-react';
import {AttachmentMeta} from '../../../types/tax';

interface OptionalMetaFieldsProps {
  isBoardVerdictAdjust: boolean;
  requiresDocumentNumber: boolean;
  documentNumber: string;
  setDocumentNumber: React.Dispatch<React.SetStateAction<string>>;
  description: string;
  setDescription: React.Dispatch<React.SetStateAction<string>>;
  selectedFile: File | null;
  existingAttachment: AttachmentMeta | null;
  handleFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onPreviewAttachment: ((attachment: AttachmentMeta) => void) | undefined;
  setSelectedFile: React.Dispatch<React.SetStateAction<File | null>>;
  setExistingAttachment: React.Dispatch<React.SetStateAction<AttachmentMeta | null>>;
  setObjectionEditorDraft: React.Dispatch<React.SetStateAction<string>>;
  objectionText: string;
  setObjectionEditorHadSavedText: React.Dispatch<React.SetStateAction<boolean>>;
  setIsObjectionEditorOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

export const OptionalMetaFields: React.FC<OptionalMetaFieldsProps> = ({
  isBoardVerdictAdjust,
  requiresDocumentNumber,
  documentNumber,
  setDocumentNumber,
  description,
  setDescription,
  selectedFile,
  existingAttachment,
  handleFileChange,
  onPreviewAttachment,
  setSelectedFile,
  setExistingAttachment,
  setObjectionEditorDraft,
  objectionText,
  setObjectionEditorHadSavedText,
  setIsObjectionEditorOpen,
}) => (
  <div className="space-y-1.5">
    <p className="text-[11px] font-bold text-[var(--p-text-muted)]">
      {isBoardVerdictAdjust
        ? 'ضمیمه رأی (اختیاری)'
        : 'شماره نامه، توضیح یا پیوست سند (اختیاری)'}
    </p>
    <div
      className={`grid grid-cols-1 ${
        isBoardVerdictAdjust ? '' : 'sm:grid-cols-3'
      } gap-2.5 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] p-2.5`}
    >
      {!requiresDocumentNumber && (
        <input
          type="text"
          dir="ltr"
          value={documentNumber}
          onChange={(e) => setDocumentNumber(e.target.value)}
          placeholder="شماره نامه / دادنامه"
          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 py-1.5 text-xs font-mono-num text-left text-[var(--p-text)] min-h-[36px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
        />
      )}
      {!isBoardVerdictAdjust && (
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="توضیح کوتاه (اختیاری)..."
          className="w-full rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 py-1.5 text-xs text-[var(--p-text)] min-h-[36px] focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)]"
        />
      )}
      <div className="flex items-center gap-1.5 min-w-0">
        <label className="flex-1 min-w-0 flex items-center justify-between gap-2 rounded-xl border border-dashed border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 py-1.5 text-xs text-[var(--p-text-muted)] cursor-pointer hover:border-[var(--p-primary)] min-h-[36px] transition-colors">
          <span className="inline-flex items-center gap-1.5 truncate">
            {selectedFile ? (
              <>
                <Paperclip className="w-3.5 h-3.5 text-[var(--p-primary-text)] shrink-0" />
                <span className="truncate font-semibold text-[var(--p-text)]">
                  {selectedFile.name}
                </span>
              </>
            ) : existingAttachment ? (
              <>
                <Paperclip className="w-3.5 h-3.5 text-[var(--p-tertiary-text)] shrink-0" />
                <span className="truncate font-semibold text-[var(--p-text)]">
                  {existingAttachment.fileName}
                </span>
              </>
            ) : (
              <>
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">انتخاب فایل پیوست...</span>
              </>
            )}
          </span>
          <input
            type="file"
            accept=".pdf,image/*"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
        {!selectedFile && existingAttachment && onPreviewAttachment && (
          <button
            type="button"
            onClick={() => onPreviewAttachment(existingAttachment)}
            title="مشاهده پیوست فعلی"
            className="shrink-0 h-9 px-2 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] text-[var(--p-primary-text)] hover:bg-[var(--p-surface-container)]"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
        )}
        {(selectedFile || existingAttachment) && (
          <button
            type="button"
            onClick={() => {
              setSelectedFile(null);
              setExistingAttachment(null);
            }}
            title="حذف پیوست"
            className="shrink-0 h-9 px-2 rounded-xl border border-[var(--p-error)]/30 bg-[var(--p-surface-card)] text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
    <button
      type="button"
      onClick={() => {
        setObjectionEditorDraft(objectionText);
        setObjectionEditorHadSavedText(
          objectionText.trim().length > 0,
        );
        setIsObjectionEditorOpen(true);
      }}
      className="w-full rounded-xl border border-[var(--p-primary)]/35 bg-[var(--p-surface-container)] hover:border-[var(--p-primary)] px-3 py-2 flex items-center justify-between gap-2 text-right transition-colors"
    >
      <span className="flex items-center gap-2 min-w-0">
        <FileText className="w-4 h-4 text-[var(--p-primary-text)] shrink-0" />
        <span className="text-xs font-bold text-[var(--p-primary-text)] leading-snug">
          متن اعتراض (میتوانید لایحه یا متن اعتراض را در اینجا
          ذخیره کنید)
        </span>
      </span>
      <span className="shrink-0 rounded-md bg-[var(--p-surface-card)] border border-[var(--p-border)] px-2 py-0.5 text-[10px] font-semibold text-[var(--p-text-muted)]">
        {objectionText.trim().length > 0
          ? 'ویرایش متن'
          : 'ثبت متن'}
      </span>
    </button>
  </div>
);
