import { Component, type ErrorInfo, type ReactNode } from 'react';
import {
  clearCrashLoopFlag,
  CrashDiagnostic,
  formatDiagnosticText,
  recordCrashDiagnostic,
  sendCrashReport,
} from '../lib/diagnostics';
import { AppLanguage, t } from '../lib/i18n';
import { STORAGE_KEY } from '../lib/store';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  retries: number;
  retrying: boolean;
  loopStopped: boolean;
  diagnostic: CrashDiagnostic | null;
  showDetails: boolean;
  reportStatus: 'idle' | 'sending' | 'sent' | 'error';
  reportMessage: string | null;
}

const MAX_AUTO_RETRIES = 1;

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
    loopStopped: false,
    diagnostic: null,
    showDetails: false,
    reportStatus: 'idle',
    reportMessage: null,
  };

  public static getDerivedStateFromError(): Partial<State> {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    const firstComponent =
      info.componentStack
        ?.split('\n')
        .map((line) => line.trim())
        .find((line) => line.startsWith('at '))
        ?.replace(/^at\s+/, '')
        .split(/\s+/)[0] || 'App';

    const diagnostic = recordCrashDiagnostic('render', error, firstComponent);
    const shouldStopLoop = diagnostic.loopDetected || this.state.retries >= MAX_AUTO_RETRIES;

    this.setState({
      diagnostic,
      loopStopped: shouldStopLoop,
      retrying: !shouldStopLoop,
      reportStatus: 'idle',
      reportMessage: null,
    });

    // Only auto-retry once if it is NOT a repeat crash loop
    if (!shouldStopLoop) {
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
    clearCrashLoopFlag();
    this.setState({
      hasError: false,
      retries: 0,
      retrying: false,
      loopStopped: false,
      reportStatus: 'idle',
      reportMessage: null,
      showDetails: false,
    });
  };

  private handleGoHome = () => {
    clearCrashLoopFlag();
    window.location.href = '/';
  };

  private handleSendReport = async () => {
    if (!this.state.diagnostic || this.state.reportStatus === 'sending' || this.state.reportStatus === 'sent') {
      return;
    }
    this.setState({ reportStatus: 'sending', reportMessage: null });
    const res = await sendCrashReport(this.state.diagnostic);
    if (res.ok) {
      this.setState({
        reportStatus: 'sent',
        reportMessage: 'Report sent. Thank you for helping fix this quickly!',
      });
    } else {
      this.setState({
        reportStatus: 'error',
        reportMessage: res.reason ?? 'Could not send report right now.',
      });
    }
  };

  public render() {
    if (this.state.hasError) {
      const lang = readSavedLanguage();
      const { diagnostic, loopStopped, retrying, showDetails, reportStatus, reportMessage } =
        this.state;

      return (
        <div className="relative flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#080A0E] px-6 py-8 text-center text-[#F1F5F9]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(to top, var(--wash-accent) 0%, rgba(15,23,42,0.22) 30%, rgba(8,10,14,0) 65%)',
            }}
          />
          <div className="relative z-10 w-full max-w-[min(460px,92vw)] rounded-[var(--radius-sheet)] border border-[var(--border-subtle)] bg-[var(--surface-sheet)] p-6 shadow-2xl">
            <img
              src="/pwa-192x192.png"
              alt="Kharcha icon"
              className="mx-auto mb-4 h-14 w-14 rounded-2xl border border-white/[0.14]"
            />
            <h1 className="text-title font-semibold text-ink-primary">
              {loopStopped ? 'This step hit an error' : t(lang, 'crashTitle')}
            </h1>
            <p className="mt-2 text-ui leading-relaxed text-ink-muted">
              {retrying
                ? 'Checking once more automatically…'
                : loopStopped
                  ? 'We paused retrying so you never get stuck in a loop. Your saved expenses are safe on this device.'
                  : t(lang, 'crashDesc')}
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={this.handleTryAgain}
                style={{ backgroundColor: 'var(--accent)' }}
                className="min-h-[46px] w-full rounded-[14px] px-5 text-body font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-bright)]"
              >
                {t(lang, 'tryAgain')}
              </button>
              <button
                type="button"
                onClick={this.handleGoHome}
                className="min-h-[46px] w-full rounded-[14px] bg-white/[0.08] px-5 text-body font-medium text-ink-secondary transition-colors hover:bg-white/[0.14] hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                {t(lang, 'goHome')}
              </button>
              {diagnostic && (
                <button
                  type="button"
                  onClick={() => void this.handleSendReport()}
                  disabled={reportStatus === 'sending' || reportStatus === 'sent'}
                  style={{ color: 'var(--accent-text)' }}
                  className="min-h-[44px] w-full rounded-[14px] border border-[var(--border-subtle)] bg-transparent px-4 text-ui font-medium transition-colors hover:bg-white/[0.06] disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-bright)]"
                >
                  {reportStatus === 'sending'
                    ? 'Sending report…'
                    : reportStatus === 'sent'
                      ? 'Report sent ✓'
                      : 'Send crash report'}
                </button>
              )}
            </div>

            {reportMessage && (
              <p
                role="status"
                className={`mt-3 text-meta leading-relaxed ${
                  reportStatus === 'sent' ? 'text-[#86EFAC]' : 'text-[#FCA5A5]'
                }`}
              >
                {reportMessage}
              </p>
            )}

            {diagnostic && (
              <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
                <p className="text-meta text-ink-muted">
                  Only technical error info is sent — never your expenses, notes, or email.
                </p>
                <button
                  type="button"
                  onClick={() => this.setState((prev) => ({ showDetails: !prev.showDetails }))}
                  className="mt-1.5 min-h-[36px] text-meta font-medium text-ink-secondary underline-offset-4 hover:underline"
                >
                  {showDetails ? 'Hide report details' : 'See report details'}
                </button>
                {showDetails && (
                  <pre className="mt-2 max-h-[160px] overflow-auto rounded-xl border border-[var(--border-subtle)] bg-black/40 p-3 text-left text-badge leading-relaxed text-ink-secondary whitespace-pre-wrap break-words">
                    {formatDiagnosticText(diagnostic)}
                  </pre>
                )}
              </div>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
