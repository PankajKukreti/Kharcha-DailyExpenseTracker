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

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#000000] px-6 text-center text-[#E8EAED]">
          <div className="w-full max-w-[360px] rounded-[28px] border border-white/[0.1] bg-[#16171B] p-6">
            <img
              src="/pwa-192x192.png"
              alt="Kharcha icon"
              className="mx-auto mb-4 h-14 w-14 rounded-2xl"
            />
            <h1 className="text-[20px] font-semibold text-white">Something went wrong</h1>
            <p className="mt-2 text-[14px] leading-relaxed text-[#A3AAB3]">
              Your saved expenses stay safe in this browser. Tap below to reload the screen.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="mt-5 min-h-[48px] w-full rounded-2xl bg-[#2563EB] px-5 text-[15px] font-semibold text-white transition-colors duration-500 ease-in-out hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#93C5FD]"
            >
              Reload app
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
