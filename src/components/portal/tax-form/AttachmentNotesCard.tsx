import React from 'react';
import {Eye, FileText, Paperclip, Plus, Trash2, Upload} from 'lucide-react';
import {AttachmentMeta, TaxDocumentType} from '../../../types/tax';
import {toPersianDigits} from '../../../utils/jalali';
import {CaseRowDraft} from './formDrafts';

interface AttachmentNotesCardProps {
  singleRow: CaseRowDraft;
  onPreviewAttachment: ((attachment: AttachmentMeta) => void) | undefined;
  isEditing: boolean;
  updateRow: (rowId: string, updater: (row: CaseRowDraft) => CaseRowDraft) => void;
  documentType: TaxDocumentType | '';
  handleRowFileChange: (rowId: string, e: React.ChangeEvent<HTMLInputElement>) => void;
  renderFieldError: (key: string) => React.JSX.Element | null;
  rowErrKey: (rowId: string, field: string) => string;
  handleRowAuditReportFilesChange: (rowId: string, e: React.ChangeEvent<HTMLInputElement>) => void;
  handleRemoveAuditReportExisting: (rowId: string, attachmentId: string) => void;
  handleRemoveAuditReportNew: (rowId: string, index: number) => void;
  openAuditReportEditor: (row: CaseRowDraft) => void;
}

export const AttachmentNotesCard: React.FC<AttachmentNotesCardProps> = ({
  singleRow,
  onPreviewAttachment,
  isEditing,
  updateRow,
  documentType,
  handleRowFileChange,
  renderFieldError,
  rowErrKey,
  handleRowAuditReportFilesChange,
  handleRemoveAuditReportExisting,
  handleRemoveAuditReportNew,
  openAuditReportEditor,
}) => (
  <section className="flex-1 rounded-2xl bg-[var(--p-surface-card)] border border-[var(--p-border)] p-4 flex flex-col gap-3">
    <div className="flex items-center gap-2 pb-2 border-b border-[var(--p-border)]/70">
      <span className="w-6 h-6 rounded-md bg-[var(--p-surface-container)] text-[var(--p-primary-text)] text-xs font-bold inline-flex items-center justify-center tabular-nums shrink-0">
        ۳
      </span>
      <h2 className="text-[15px] font-bold text-[var(--p-text)]">
        پیوست برگ و یادداشت
      </h2>
    </div>

    {/* Compact Horizontal Upload Strip */}
    {singleRow && (
      <>
        {singleRow.selectedFile || singleRow.existingAttachment ? (
          <div className="rounded-xl border border-[var(--p-primary)]/30 bg-[var(--p-surface-container)] px-3 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Paperclip className="w-4 h-4 text-[var(--p-primary-text)] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[var(--p-text)] truncate">
                  {singleRow.selectedFile
                    ? singleRow.selectedFile.name
                    : singleRow.existingAttachment?.fileName}
                </p>
                <p className="text-[11px] text-[var(--p-text-muted)] font-mono-num">
                  {toPersianDigits(
                    (
                      (singleRow.selectedFile?.size ??
                        singleRow.existingAttachment?.size ??
                        0) / 1024
                    ).toFixed(1),
                  )}{' '}
                  کیلوبایت
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {singleRow.existingAttachment &&
                !singleRow.selectedFile &&
                onPreviewAttachment && (
                  <button
                    type="button"
                    onClick={() =>
                      onPreviewAttachment(
                        singleRow.existingAttachment!,
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--p-surface-card)] border border-[var(--p-border)] px-2 py-1 text-[11px] font-semibold text-[var(--p-primary-text)] hover:opacity-90"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>مشاهده</span>
                  </button>
                )}
              {isEditing && (
                <button
                  type="button"
                  onClick={() =>
                    updateRow(singleRow.rowId, (r) => ({
                      ...r,
                      selectedFile: null,
                      existingAttachment: undefined,
                    }))
                  }
                  className="p-1.5 rounded-lg text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)]"
                  aria-label="حذف فایل پیوست"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Upload className="w-5 h-5 text-[var(--p-primary-text)] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[var(--p-text)] truncate">
                  تصویر یا PDF {documentType || 'برگ تشخیص'}
                </p>
                <p className="text-[11px] text-[var(--p-text-muted)]">
                  حداکثر ۱۵ مگابایت
                </p>
              </div>
            </div>
            <label
              className={`shrink-0 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2.5 py-1.5 text-xs font-bold text-[var(--p-primary-text)] transition-colors ${
                isEditing
                  ? 'cursor-pointer hover:bg-[var(--p-surface-container)]'
                  : 'opacity-60 cursor-not-allowed'
              }`}
            >
              انتخاب فایل
              <input
                type="file"
                disabled={!isEditing}
                accept="image/*,.pdf,.doc,.docx"
                onChange={(e) =>
                  handleRowFileChange(singleRow.rowId, e)
                }
                className="sr-only"
              />
            </label>
          </div>
        )}
        {renderFieldError(
          rowErrKey(singleRow.rowId, 'attachment'),
        )}

        {/* Audit Report Multi-File Attachments & Full-Screen Text Editor */}
        <div className="pt-2 border-t border-[var(--p-border)]/70 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold text-[var(--p-text)] flex items-center gap-1.5">
              <Paperclip className="w-3.5 h-3.5 text-[var(--p-primary-text)] shrink-0" />
              <span>گزارش رسیدگی</span>
              {singleRow.existingAuditReportAttachments.length +
                singleRow.selectedAuditReportFiles.length >
                0 && (
                <span className="rounded-md bg-[var(--p-surface-container)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--p-primary-text)] font-mono-num">
                  {toPersianDigits(
                    singleRow.existingAuditReportAttachments
                      .length +
                      singleRow.selectedAuditReportFiles.length,
                  )}{' '}
                  فایل
                </span>
              )}
            </label>
            <label
              className={`shrink-0 inline-flex items-center gap-1 rounded-lg border border-[var(--p-border)] bg-[var(--p-surface-card)] px-2 py-1 text-[11px] font-bold text-[var(--p-primary-text)] transition-colors ${
                isEditing
                  ? 'cursor-pointer hover:bg-[var(--p-surface-container)]'
                  : 'opacity-60 cursor-not-allowed'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>افزودن فایل</span>
              <input
                type="file"
                multiple
                disabled={!isEditing}
                accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
                onChange={(e) =>
                  handleRowAuditReportFilesChange(
                    singleRow.rowId,
                    e,
                  )
                }
                className="sr-only"
              />
            </label>
          </div>

          {singleRow.existingAuditReportAttachments.length ===
            0 &&
          singleRow.selectedAuditReportFiles.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 flex items-center gap-2 text-[11px] text-[var(--p-text-muted)]">
              <Upload className="w-4 h-4 text-[var(--p-primary-text)] shrink-0" />
              <span>
                امکان ضمیمه چندتایی عکس، PDF و فایل (حداکثر ۱۵
                مگابایت برای هر فایل)
              </span>
            </div>
          ) : (
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
              {singleRow.existingAuditReportAttachments.map(
                (att) => (
                  <div
                    key={att.id}
                    className="rounded-xl border border-[var(--p-primary)]/25 bg-[var(--p-surface-container)] px-2.5 py-1.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Paperclip className="w-3.5 h-3.5 text-[var(--p-primary-text)] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-[var(--p-text)] truncate">
                          {att.fileName}
                        </p>
                        <p className="text-[10px] text-[var(--p-text-muted)] font-mono-num">
                          {toPersianDigits(
                            (att.size / 1024).toFixed(1),
                          )}{' '}
                          کیلوبایت
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {onPreviewAttachment && (
                        <button
                          type="button"
                          onClick={() => onPreviewAttachment(att)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--p-surface-card)] border border-[var(--p-border)] px-1.5 py-1 text-[10px] font-semibold text-[var(--p-primary-text)] hover:opacity-90"
                        >
                          <Eye className="w-3 h-3" />
                          <span>مشاهده</span>
                        </button>
                      )}
                      {isEditing && (
                        <button
                          type="button"
                          onClick={() =>
                            handleRemoveAuditReportExisting(
                              singleRow.rowId,
                              att.id,
                            )
                          }
                          className="p-1 rounded-lg text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)]"
                          aria-label={`حذف ${att.fileName}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ),
              )}
              {singleRow.selectedAuditReportFiles.map(
                (file, fileIdx) => (
                  <div
                    key={`${file.name}-${file.size}-${fileIdx}`}
                    className="rounded-xl border border-[var(--p-primary)]/30 bg-[var(--p-surface-low)] px-2.5 py-1.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Paperclip className="w-3.5 h-3.5 text-[var(--p-primary-text)] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-[var(--p-text)] truncate">
                          {file.name}
                        </p>
                        <p className="text-[10px] text-[var(--p-text-muted)] font-mono-num">
                          {toPersianDigits(
                            (file.size / 1024).toFixed(1),
                          )}{' '}
                          کیلوبایت · آماده ذخیره
                        </p>
                      </div>
                    </div>
                    {isEditing && (
                      <button
                        type="button"
                        onClick={() =>
                          handleRemoveAuditReportNew(
                            singleRow.rowId,
                            fileIdx,
                          )
                        }
                        className="p-1 rounded-lg text-[var(--p-error-text)] hover:bg-[var(--p-error-bg)] shrink-0"
                        aria-label={`حذف ${file.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ),
              )}
            </div>
          )}
          {renderFieldError(
            rowErrKey(singleRow.rowId, 'auditReport'),
          )}

          <button
            type="button"
            onClick={() => openAuditReportEditor(singleRow)}
            className="w-full rounded-xl border border-[var(--p-primary)]/35 bg-[var(--p-surface-container)] hover:border-[var(--p-primary)] px-3 py-2 flex items-center justify-between gap-2 text-right transition-colors"
          >
            <span className="flex items-center gap-2 min-w-0">
              <FileText className="w-4 h-4 text-[var(--p-primary-text)] shrink-0" />
              <span className="text-[11px] font-bold text-[var(--p-primary-text)] leading-snug">
                متن گزارش رسیدگی (میتوانید فایل متنی را در اینجا
                ذخیره کنید)
              </span>
            </span>
            <span className="shrink-0 rounded-md bg-[var(--p-surface-card)] border border-[var(--p-border)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--p-text-muted)]">
              {singleRow.auditReportText.trim().length > 0
                ? isEditing
                  ? 'ویرایش متن'
                  : 'مشاهده متن'
                : isEditing
                  ? 'ثبت متن'
                  : 'خالی'}
            </span>
          </button>
        </div>

        <div className="flex-1 flex flex-col min-h-[88px]">
          <label className="block text-xs font-semibold text-[var(--p-text)] mb-1">
            یادداشت و توضیحات پرونده
          </label>
          <textarea
            rows={3}
            disabled={!isEditing}
            value={singleRow.notes}
            onChange={(e) =>
              updateRow(singleRow.rowId, (r) => ({
                ...r,
                notes: e.target.value,
              }))
            }
            placeholder="توضیحات تکمیلی، شماره پرونده ممیزی یا نکات جلسه..."
            className="w-full flex-1 rounded-xl border border-[var(--p-border)] bg-[var(--p-surface-low)] px-3 py-2 text-xs text-[var(--p-text)] placeholder:text-[var(--p-text-muted)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--p-primary)]/40 focus:border-[var(--p-primary)] disabled:opacity-60 resize-none"
          />
        </div>
      </>
    )}
  </section>
);
