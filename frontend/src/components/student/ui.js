'use client';
import { LoadingSkeleton, EmptyState, ErrorState } from '@/components/common/FeedbackStates';

export const fmtDateTime = (iso) =>
  new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const fmtDate = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
export const courseName = (l) => (l ? `${l.code} · ${l.title}` : 'Course');

export function Async({ state, isEmpty, empty, children }) {
  if (state.loading) return <LoadingSkeleton rows={4} />;
  if (state.error) return <ErrorState message={state.error} onRetry={state.reload} />;
  if (isEmpty && isEmpty(state.data)) return <EmptyState title={empty.title} description={empty.description} />;
  return children(state.data);
}

export function Section({ title, children }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs transition-all duration-200 hover:border-slate-300 hover:shadow-xs sm:p-5">
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      <div className="mt-3 overflow-x-auto">{children}</div>
    </section>
  );
}

export function PageTitle({ title, subtitle }) {
  return (
    <div className="mb-5 sm:mb-6">
      <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
      {subtitle && <p className="mt-1 text-sm leading-relaxed text-slate-500">{subtitle}</p>}
    </div>
  );
}

const PILL = {
  PRESENT: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  LATE: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  ABSENT: 'bg-rose-50 text-rose-700 ring-rose-600/20',
};
export const StatusPill = ({ status }) => (
  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${PILL[status] || 'bg-slate-100 text-slate-700 ring-slate-500/20'}`}>
    {status.charAt(0) + status.slice(1).toLowerCase()}
  </span>
);
