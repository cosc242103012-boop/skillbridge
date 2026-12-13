import { Link } from 'react-router-dom';

export function NotFound() {
  return (
    <main className="container-x grid min-h-screen place-items-center pt-24 text-center">
      <div><h1 className="text-6xl font-extrabold gradient-text">404</h1><p className="mt-4 text-[var(--muted)]">That page doesn't exist. Go back to the <Link className="text-brand-bright" to="/">home page</Link>.</p></div>
    </main>
  );
}
