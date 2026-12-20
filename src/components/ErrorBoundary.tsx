import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Keep console clean of sensitive user data (Rule #16)
  }

  private handleGoBack = () => {
    this.setState({ hasError: false });
  };

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="relative flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#000000] px-6 text-center text-[#E8EAED]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(30,64,175,0.42)_0%,rgba(23,37,84,0.22)_20%,rgba(0,0,0,0)_52%)]"
          />
          <div className="relative z-10 w-full max-w-[360px] rounded-[28px] border border-white/[0.1] bg-[#16171B] p-6">
            <img
              src="/pwa-192x192.png"
              alt="Kharcha icon"
              className="mx-auto mb-4 h-14 w-14 rounded-2xl"
            />
            <h1 className="text-[20px] font-semibold text-white">Something went wrong</h1>
            <p className="mt-2 text-[14px] leading-relaxed text-[#A3AAB3]">
              Your saved expenses are safe on this phone. Go back or reload to continue.
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={this.handleGoBack}
                className="min-h-[48px] w-full rounded-2xl bg-[#2563EB] px-5 text-[15px] font-semibold text-white transition-colors duration-500 ease-in-out hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#93C5FD]"
              >
                Go back
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                className="min-h-[48px] w-full rounded-2xl bg-white/[0.08] px-5 text-[15px] font-medium text-[#E8EAED] transition-colors duration-500 ease-in-out hover:bg-white/[0.14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#93C5FD]"
              >
                Reload app
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
