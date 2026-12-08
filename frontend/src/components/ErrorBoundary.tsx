import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error details intentionally withheld from end-user UI
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAF6ED] px-6 text-center text-[#29251F]">
          <p className="text-[11px] uppercase tracking-[0.26em] text-[#C6A46B] font-semibold">Mrida Living India</p>
          <h1 className="font-serif-luxury text-4xl sm:text-5xl text-[#252E17] mt-2">Something Went Unexpectedly Wrong</h1>
          <p className="mt-3 max-w-md text-sm text-[#6B645A]">
            We encountered a temporary display issue. Your cart and order data remain safe—please refresh or return to our homepage.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => window.location.reload()}
              className="rounded-full bg-[#39451F] hover:bg-[#252E17] text-[#FAF6ED] px-7 py-3 text-xs uppercase tracking-widest transition"
            >
              Reload Page
            </button>
            <a
              href="/"
              className="rounded-full border border-[#39451F] text-[#252E17] px-7 py-3 text-xs uppercase tracking-widest hover:bg-[#39451F] hover:text-[#FAF6ED] transition"
            >
              Return Home
            </a>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
