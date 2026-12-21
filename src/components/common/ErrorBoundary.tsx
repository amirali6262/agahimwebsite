import React from 'react';
import {AlertTriangle, RefreshCw} from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  isModuleLoadError: boolean;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {hasError: false, isModuleLoadError: false};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const message = error?.message ?? '';
    const isModuleLoadError =
      /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk/i.test(
        message,
      );
    return {hasError: true, isModuleLoadError};
  }

  private handleReload = () => {
    try {
      window.sessionStorage.removeItem('agahim_chunk_reload_attempted');
    } catch {
      // Ignore storage restrictions
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        dir="rtl"
        className="min-h-[50vh] flex items-center justify-center p-6"
      >
        <div className="max-w-md w-full rounded-2xl border border-[var(--p-border,rgb(203_213_225))] bg-[var(--p-surface-card,rgb(255_255_255))] text-[var(--p-text,rgb(15_23_42))] p-6 shadow-lg text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[var(--p-warning-bg,rgb(254_243_199))] text-[var(--p-warning-text,rgb(120_53_15))] flex items-center justify-center">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-extrabold">
              {this.state.isModuleLoadError
                ? 'نسخهٔ جدیدی از سامانه در حال بارگذاری است'
                : 'خطایی در نمایش این بخش رخ داد'}
            </h2>
            <p className="text-xs leading-relaxed text-[var(--p-text-muted,rgb(71_85_105))]">
              {this.state.isModuleLoadError
                ? 'لطفاً صفحه را یک بار تازه‌سازی کنید تا همهٔ ماژول‌ها با نسخهٔ فعلی هماهنگ شوند.'
                : 'با تازه‌سازی صفحه معمولاً مشکل برطرف می‌شود. اطلاعات ذخیره‌شدهٔ شما محفوظ است.'}
            </p>
          </div>
          <button
            type="button"
            onClick={this.handleReload}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--p-primary,rgb(0_74_198))] hover:bg-[var(--p-primary-hover,rgb(0_59_160))] text-[var(--p-on-primary,rgb(255_255_255))] px-5 py-2.5 text-xs font-bold shadow-sm transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            <span>تازه‌سازی صفحه</span>
          </button>
        </div>
      </div>
    );
  }
}
