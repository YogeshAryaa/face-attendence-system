// Small shared UI primitives
export const Card = ({ children, className = '' }) => (
  <div className={`card p-5 ${className}`}>{children}</div>
);

export const StatCard = ({ title, value, sub, tone = 'brand' }) => {
  const tones = {
    brand: 'bg-brand-50 text-brand-700',
    green: 'bg-brand-50 text-brand-700',
    red: 'bg-red-50 text-red-700',
    amber: 'bg-amber-50 text-amber-700',
    violet: 'bg-violet-50 text-violet-700',
  };
  return (
    <div className="card p-4 flex items-center gap-4">
      <div className={`w-12 h-12 rounded-xl grid place-items-center text-lg font-bold ${tones[tone]}`}>
        {title?.[0] || 'S'}
      </div>
      <div>
        <div className="text-2xl font-bold leading-none">{value}</div>
        <div className="text-xs text-slate-500 mt-1">{title}{sub ? ` · ${sub}` : ''}</div>
      </div>
    </div>
  );
};

export const Badge = ({ children, tone = 'slate' }) => {
  const tones = {
    slate: 'bg-slate-100 text-slate-600',
    green: 'bg-brand-100 text-brand-700',
    red: 'bg-red-100 text-red-700',
    amber: 'bg-amber-100 text-amber-700',
    violet: 'bg-violet-100 text-violet-700',
  };
  return <span className={`badge ${tones[tone]}`}>{children}</span>;
};

export const statusTone = (s) => ({
  present: 'green', late: 'amber', half_day: 'amber', absent: 'red',
  on_leave: 'violet', holiday: 'green', weekend: 'slate', pending: 'amber',
  approved: 'green', rejected: 'red',
}[s] || 'slate');

export const Modal = ({ open, onClose, title, children, wide }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50" onClick={onClose}>
      <div className={`card w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} max-h-[90vh] overflow-y-auto p-6`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-xl leading-none">×</button>
        </div>
        {children}
      </div>
    </div>
  );
};

export const Pagination = ({ page, pages, onChange }) => {
  if (pages <= 1) return null;
  return (
    <div className="flex items-center gap-2 justify-end pt-3 text-sm">
      <button className="btn-secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>Prev</button>
      <span className="text-slate-500">Page {page} of {pages}</span>
      <button className="btn-secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button>
    </div>
  );
};

export const Empty = ({ children }) => (
  <div className="py-10 text-center text-slate-400 text-sm">{children}</div>
);
