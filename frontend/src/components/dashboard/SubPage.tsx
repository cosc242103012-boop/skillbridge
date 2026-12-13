import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Logo from '../Logo';
import { useAuth } from '../../context/AuthContext';

// Full page inside the signed-in area (portfolio builder, applications, employer listings) that is too large for a dashboard panel.
export default function SubPage({ title, subtitle, back, backLabel, actions, children }: { title: string; subtitle?: string; back: string; backLabel: string; actions?: ReactNode; children: ReactNode }) {
  const { user } = useAuth();
  return (
    <div className="relative min-h-screen">
      <div className="aurora opacity-50" />
      <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-white/10 bg-navy-950/80 px-5 backdrop-blur-xl md:px-8"><Logo /><span className="hidden text-sm text-[var(--muted)] sm:block">{user?.fullName}</span></header>
      <main className="relative mx-auto max-w-6xl px-5 pb-24 pt-8 md:px-8">
        <Link to={back} className="inline-flex items-center gap-2 text-sm text-[var(--muted)] hover:text-white"><ArrowLeft size={16} />{backLabel}</Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4"><div><h1 className="font-display text-3xl font-bold md:text-4xl">{title}</h1>{subtitle && <p className="mt-2 max-w-2xl text-[var(--muted)]">{subtitle}</p>}</div>{actions}</div>
        <div className="mt-8 space-y-8">{children}</div>
      </main>
    </div>
  );
}
