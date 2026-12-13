import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

// If a page throws while rendering (an unexpected response, a bug, or a code file that could not be downloaded after an update), only that
// page is replaced by this message. The navigation bar stays, other pages keep working, and the message goes away when the visitor navigates.
// Without it, React removes the whole application and the visitor sees a blank screen.
interface Props { children: ReactNode; resetKey?: string; compact?: boolean }
interface State { failed: boolean }

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };
  static getDerivedStateFromError(): State { return { failed: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('A page failed to render:', error, info.componentStack); }
  componentDidUpdate(prev: Props) { if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false }); }
  render() {
    if (!this.state.failed) return this.props.children;
    if (this.props.compact) return (
      <div data-error-boundary role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-4 text-sm">
        This section could not be shown. The rest of the page is unaffected. <button type="button" onClick={() => window.location.reload()} className="ml-1 underline">Reload the page</button> to try again.
      </div>
    );
    return (
      <main data-error-boundary className="container-x grid min-h-[60vh] place-items-center pt-32 text-center" role="alert">
        <div className="max-w-md">
          <h1 className="font-display text-3xl font-bold">This page hit a problem</h1>
          <p className="mt-3 text-[var(--muted)]">Something went wrong while showing this page. Reloading usually fixes it, especially if the site was just updated. If it keeps happening, please tell the site administrator.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => window.location.reload()} className="btn btn-primary">Reload page</button>
            <a href="/" className="btn btn-ghost">Go to the home page</a>
          </div>
        </div>
      </main>
    );
  }
}

/** The boundary used by the router: it resets itself whenever the address changes. */
export function RouteBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <ErrorBoundary resetKey={pathname}>{children}</ErrorBoundary>;
}
