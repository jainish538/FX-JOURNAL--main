import { LucideIcon } from 'lucide-react';
import { cn } from '../lib/utils';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  variant?: 'blue' | 'orange' | 'green' | 'default';
  className?: string;
}

export default function StatCard({ title, value, subtitle, icon: Icon, variant = 'default', className }: StatCardProps) {
  const variants = {
    default: 'bg-slate-900/40 border-slate-800 text-slate-400 group-hover:border-slate-700',
    blue: 'bg-blue-600/10 border-blue-900/30 text-blue-400',
    orange: 'bg-orange-600/10 border-orange-900/30 text-orange-400',
    green: 'bg-green-600/10 border-green-900/30 text-green-400',
  };

  const iconColors = {
    default: 'text-slate-500',
    blue: 'text-blue-500',
    orange: 'text-orange-500',
    green: 'text-green-500',
  };

  return (
    <div className={cn(
      "p-6 rounded-2xl border transition-all duration-300 group hover:shadow-2xl hover:shadow-black hover:-translate-y-0.5",
      variants[variant],
      className
    )}>
      <div className="flex items-start justify-between mb-4">
        <div className={cn("p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 shadow-inner", iconColors[variant])}>
          <Icon className="w-6 h-6" />
        </div>
        <span className="text-[10px] font-black tracking-[0.2em] uppercase opacity-40">Total</span>
      </div>
      <div className="space-y-1">
        <h3 className="text-sm font-semibold tracking-wide uppercase opacity-60">{title}</h3>
        <div className="flex items-baseline gap-2">
          <span className={cn("text-3xl font-black tracking-tight", variant === 'default' ? 'text-white' : '')}>
            {value}
          </span>
        </div>
        {subtitle && (
          <p className="text-xs font-medium opacity-40 mt-2 flex items-center gap-1.5 focus-visible:">
            <span className="w-1 h-1 rounded-full bg-current"></span>
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
