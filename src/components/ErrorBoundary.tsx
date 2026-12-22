import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AppLanguage, t } from '../lib/i18n';
import { STORAGE_KEY } from '../lib/store';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  retries: number;
  retrying: boolean;
}

const MAX_AUTO_RETRIES = 2;

function readSavedLanguage(): AppLanguage {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return 'en';
    const parsed = JSON.parse(raw) as { settings?: { language?: string } };
    const lang = parsed?.settings?.language;
    if (lang === 'hi' || lang === 'pa') return lang;
  } catch {
    // Ignore storage read issues
  }
  return 'en';
}

export class ErrorBoundary extends Component<Props, State> {
  private retryTimer: number | null = null;

  public state: State = {
    hasError: false,
    retries: 0,
    retrying: false,
  };

  public static getDerivedStateFromError(): Partial<State> {
    return { hasError: true };
  }

  public componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Auto-retry cleanly up to 2 times so temporary glitches never freeze the screen
    if (this.state.retries < MAX_AUTO_RETRIES) {
      this.setState({ retrying: true });
      if (this.retryTimer !== null) {
        window.clearTimeout(this.retryTimer);
      }
      this.retryTimer = window.setTimeout(() => {
        this.retryTimer = null;
        this.setState((prev) => ({
          hasError: false,
          retrying: false,
          retries: prev.retries + 1,
        }));
      }, 650);
    }
  }

  public componentWillUnmount(): void {
    if (this.retryTimer !== null) {
      window.clearTimeout(this.retryTimer);
    }
  }

  private handleTryAgain = () => {
    this.setState({ hasError: false, retries: 0, retrying: false });
  };

  private handleGoHome = () => {
    window.location.href = '/';
  };

  public render() {
    if (this.state.hasError) {
      const lang = readSavedLanguage();

      return (
        <div className="relative flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#080A0E] px-6 text-center text-[#F1F5F9]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(245,158,11,0.16)_0%,rgba(15,23,42,0.22)_30%,rgba(8,10,14,0)_65%)]"
          />
          <div className="relative z-10 w-full max-w-[360px] rounded-[28px] border border-white/[0.1] bg-[#121620] p-6 shadow-2xl">
            <img
              src="/pwa-192x192.png"
              alt="Kharcha icon"
              className="mx-auto mb-4 h-14 w-14 rounded-2xl border border-white/[0.14]"
            />
            <h1 className="text-[20px] font-semibold text-white">
              {t(lang, 'crashTitle')}
            </h1>
            <p className="mt-2 text-[14px] leading-relaxed text-[#94A3B8]">
              {this.state.retrying
                ? 'Checking once more automatically…'
                : t(lang, 'crashDesc')}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={this.handleTryAgain}
                className="min-h-[48px] w-full rounded-2xl bg-[#EA580C] px-5 text-[15px] font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDE68A]"
              >
                {t(lang, 'tryAgain')}
              </button>
              <button
                type="button"
                onClick={this.handleGoHome}
                className="min-h-[48px] w-full rounded-2xl bg-white/[0.08] px-5 text-[15px] font-medium text-[#E2E8F0] transition-colors hover:bg-white/[0.14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                {t(lang, 'goHome')}
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
