import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string;
  subtitle: string;
  icon: LucideIcon;
  tone?: 'default' | 'accent' | 'warning' | 'danger';
  onClick?: () => void;
}

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'default',
  onClick,
}: StatCardProps) {
  const iconStyles: Record<NonNullable<StatCardProps['tone']>, string> = {
    default: 'bg-slate-100 text-slate-700',
    accent: 'bg-blue-50 text-blue-700',
    warning: 'bg-amber-50 text-amber-700',
    danger: 'bg-red-50 text-red-700',
  };

  const valueStyles: Record<NonNullable<StatCardProps['tone']>, string> = {
    default: 'text-slate-900',
    accent: 'text-blue-700',
    warning: 'text-amber-700',
    danger: 'text-red-700',
  };

  const content = (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-slate-500 truncate">{title}</p>
        <p
          className={`mt-2 text-2xl sm:text-[26px] font-semibold tracking-tight tabular-nums leading-none ${valueStyles[tone]}`}
        >
          {value}
        </p>
        <p className="mt-2.5 text-xs text-slate-500 truncate">{subtitle}</p>
      </div>
      <div
        className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${iconStyles[tone]}`}
      >
        <Icon className="w-5 h-5" aria-hidden="true" />
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-blue-300 hover:bg-slate-50/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
      >
        {content}
      </button>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      {content}
    </div>
  );
}
