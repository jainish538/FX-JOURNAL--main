import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  BarChart3,
  BookOpen,
  CheckSquare,
  ClipboardList,
  Database,
  LineChart as LineChartIcon,
  Loader2,
  Plus,
  Ruler,
  ShieldCheck,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { cn, formatCurrency } from '../../lib/utils';
import { supabase } from '../../lib/supabase';
import BacktestSessionList from './BacktestSessionList';
import BacktestSessionWorkspace from './BacktestSessionWorkspace';
import CandleImport from './CandleImport';

type BacktestPage = 'dashboard' | 'sessions' | 'data' | 'strategies' | 'checklists' | 'journal' | 'analytics';

class WorkspaceErrorBoundary extends React.Component<
  { children: React.ReactNode; onBack: () => void },
  { hasError: boolean; error: Error | null; info: React.ErrorInfo | null }
> {
  constructor(props: { children: React.ReactNode; onBack: () => void }) {
    super(props);
    this.state = { hasError: false, error: null, info: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Backtest workspace error:', error, info);
    this.setState({ info });
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="w-full min-h-full bg-[#050505] p-10 flex items-center justify-center">
        <div className="w-full max-w-3xl rounded-lg bg-red-500/10 border border-red-500/30 p-8 space-y-6">
          <div className="space-y-2">
            <h2 className="text-2xl font-black text-red-200 uppercase tracking-tight">Backtest Workspace Error</h2>
            <p className="text-sm font-bold text-red-100/80">{this.state.error?.message || 'Unknown workspace error'}</p>
          </div>
          <button
            onClick={this.props.onBack}
            className="px-6 py-3 bg-white/10 hover:bg-white/20 text-white text-[11px] font-black uppercase tracking-widest rounded-md transition-all"
          >
            Back to Sessions
          </button>
        </div>
      </div>
    );
  }
}

const pageItems = [
  { id: 'dashboard', label: 'Overview', icon: Activity },
  { id: 'sessions', label: 'Sessions', icon: ClipboardList },
  { id: 'data', label: 'Data', icon: Database },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'journal', label: 'Journal', icon: BookOpen },
  { id: 'strategies', label: 'Rules', icon: Ruler },
  { id: 'checklists', label: 'Checklist', icon: CheckSquare },
] as const;

const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function monthKey(date: string) {
  const d = new Date(date);
  return Number.isNaN(d.getTime()) ? 0 : d.getUTCMonth();
}

function percent(n: number) {
  return `${n.toFixed(1)}%`;
}

export default function BacktestingView({ user }: { user: any }) {
  const [page, setPage] = useState<BacktestPage>('dashboard');
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [trades, setTrades] = useState<any[]>([]);
  const [sessionsCount, setSessionsCount] = useState(0);

  useEffect(() => {
    const fetchStats = async () => {
      if (!user?.id) return;
      setLoadingStats(true);
      try {
        const [{ data: tradeRows }, { count }] = await Promise.all([
          supabase.from('session_trades').select('*').eq('user_id', user.id),
          supabase.from('backtest_sessions').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
        ]);
        setTrades(tradeRows || []);
        setSessionsCount(count || 0);
      } catch (err) {
        console.error('FX Journal backtest stats fetch failed:', err);
      } finally {
        setLoadingStats(false);
      }
    };
    fetchStats();
  }, [user]);

  const stats = useMemo(() => {
    const closed = trades.filter(t => String(t.status || '').toLowerCase() === 'closed' || t.exit_time);
    const wins = closed.filter(t => Number(t.profit || 0) > 0);
    const losses = closed.filter(t => Number(t.profit || 0) < 0);
    const totalPnl = closed.reduce((sum, t) => sum + Number(t.profit || 0), 0);
    const grossWin = wins.reduce((sum, t) => sum + Number(t.profit || 0), 0);
    const grossLoss = Math.abs(losses.reduce((sum, t) => sum + Number(t.profit || 0), 0));
    const buys = trades.filter(t => String(t.side || '').toLowerCase() === 'buy').length;
    const sells = trades.filter(t => String(t.side || '').toLowerCase() === 'sell').length;
    const winRate = closed.length ? (wins.length / closed.length) * 100 : 0;

    const monthly = monthLabels.map((name, idx) => {
      const monthTrades = closed.filter(t => monthKey(t.exit_time || t.entry_time || t.created_at) === idx);
      const pnl = monthTrades.reduce((sum, t) => sum + Number(t.profit || 0), 0);
      return {
        name,
        pnl,
        trades: monthTrades.length,
        equity: 10000 + pnl,
        winRate: monthTrades.length ? (monthTrades.filter(t => Number(t.profit || 0) > 0).length / monthTrades.length) * 100 : 0,
      };
    });

    const bySymbol = Object.entries(
      trades.reduce<Record<string, number>>((acc, t) => {
        const symbol = String(t.symbol || 'EURUSD').toUpperCase();
        acc[symbol] = (acc[symbol] || 0) + 1;
        return acc;
      }, {})
    ).map(([name, value]) => ({ name, value }));

    return {
      totalTrades: trades.length,
      closedTrades: closed.length,
      winRate,
      totalPnl,
      buyPct: trades.length ? Math.round((buys / trades.length) * 100) : 0,
      sellPct: trades.length ? Math.round((sells / trades.length) * 100) : 0,
      profitFactor: grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? 99 : 0,
      monthly,
      bySymbol,
    };
  }, [trades]);

  if (activeSessionId) {
    return (
      <div className="flex-1 min-h-0 bg-[#050505] overflow-hidden">
        <WorkspaceErrorBoundary onBack={() => setActiveSessionId(null)}>
          <BacktestSessionWorkspace user={user} sessionId={activeSessionId} onClose={() => setActiveSessionId(null)} />
        </WorkspaceErrorBoundary>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-128px)] text-zinc-100">
      <div className="mx-auto max-w-[1500px] space-y-6">
        <section className="relative overflow-hidden rounded-lg border border-white/10 bg-[#0a0b0d] p-6 shadow-2xl">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />
          <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-white/25 bg-white text-black">
                <TrendingUp className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-2xl font-black uppercase tracking-[0.18em] text-white">Backtesting</h2>
                <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.28em] text-zinc-500">
                  Replay, execute, measure, refine
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {pageItems.map(item => (
                <button
                  key={item.id}
                  onClick={() => setPage(item.id)}
                  className={cn(
                    'h-10 rounded-md px-4 text-[11px] font-black uppercase tracking-[0.18em] transition-all flex items-center gap-2',
                    page === item.id
                      ? 'bg-white text-black shadow-lg shadow-white/10'
                      : 'bg-white/[0.04] text-zinc-400 hover:bg-white/[0.08] hover:text-white'
                  )}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </button>
              ))}
              <button
                onClick={() => setPage('sessions')}
                className="h-10 rounded-md bg-[#10b981] px-5 text-[11px] font-black uppercase tracking-[0.18em] text-black transition-all hover:brightness-110 flex items-center gap-2"
              >
                <Plus className="h-4 w-4" />
                New Session
              </button>
            </div>
          </div>
        </section>

        <AnimatePresence mode="wait">
          <motion.div
            key={page}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {page === 'dashboard' && <ReplayDashboard loading={loadingStats} stats={stats} sessionsCount={sessionsCount} onOpenSessions={() => setPage('sessions')} />}
            {page === 'sessions' && <BacktestSessionList user={user} onSelectSession={setActiveSessionId} />}
            {page === 'data' && <CandleImport user={user} />}
            {page === 'analytics' && <ReplayAnalytics stats={stats} />}
            {page === 'journal' && <ReplayJournal trades={trades} />}
            {page === 'strategies' && <ReplayStrategies />}
            {page === 'checklists' && <ReplayChecklists />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function ReplayDashboard({ loading, stats, sessionsCount, onOpenSessions }: { loading: boolean; stats: any; sessionsCount: number; onOpenSessions: () => void }) {
  if (loading) {
    return <div className="p-12 flex items-center gap-3 text-zinc-400"><Loader2 className="w-5 h-5 animate-spin" /> Loading backtest stats...</div>;
  }

  const trustCards = [
    { label: 'Replay Sessions', value: String(sessionsCount), tone: 'white', sub: 'saved workspaces' },
    { label: 'Trades Executed', value: String(stats.totalTrades || 0), tone: 'white', sub: `${stats.buyPct}% buy / ${stats.sellPct}% sell` },
    { label: 'Win Rate', value: percent(stats.winRate), tone: 'blue', sub: 'closed trades only' },
    { label: 'Net Result', value: formatCurrency(stats.totalPnl), tone: stats.totalPnl >= 0 ? 'green' : 'red', sub: `profit factor ${stats.profitFactor.toFixed(2)}` },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {trustCards.map(card => <MetricCard key={card.label} {...card} />)}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.35fr_0.65fr]">
        <ChartCard title="Equity Direction" action={<LineChartIcon className="h-4 w-4 text-zinc-500" />}>
          <ResponsiveContainer width="100%" height={320}>
            <AreaChart data={stats.monthly}>
              <defs>
                <linearGradient id="equityFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f4f4f5" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="#f4f4f5" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(255,255,255,.08)" vertical={false} />
              <XAxis dataKey="name" stroke="#71717a" fontSize={11} />
              <YAxis stroke="#71717a" fontSize={11} />
              <Tooltip contentStyle={{ background: '#09090b', border: '1px solid rgba(255,255,255,.14)', borderRadius: 8 }} />
              <Area dataKey="equity" stroke="#f4f4f5" fill="url(#equityFill)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <div className="rounded-lg border border-white/10 bg-[#0a0b0d] p-6">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 text-[#38bdf8]" />
            <h3 className="text-sm font-black uppercase tracking-[0.2em]">Trust Score</h3>
          </div>
          <div className="mt-6 text-5xl font-black">{Math.min(100, Math.round((stats.winRate || 0) + (stats.profitFactor || 0) * 8))}</div>
          <p className="mt-3 text-sm font-semibold leading-relaxed text-zinc-500">
            Built from win rate, profit factor, and journal sample size. Use it as a discipline meter, not a performance promise.
          </p>
          <button onClick={onOpenSessions} className="mt-6 w-full rounded-md bg-white py-3 text-[11px] font-black uppercase tracking-[0.22em] text-black">
            Open Replay Workspace
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ChartCard title="Trades By Symbol">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={stats.bySymbol.length ? stats.bySymbol : [{ name: 'No Data', value: 0 }]}>
              <CartesianGrid stroke="rgba(255,255,255,.08)" vertical={false} />
              <XAxis dataKey="name" stroke="#71717a" fontSize={11} />
              <YAxis stroke="#71717a" fontSize={11} />
              <Tooltip contentStyle={{ background: '#09090b', border: '1px solid rgba(255,255,255,.14)', borderRadius: 8 }} />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                {(stats.bySymbol.length ? stats.bySymbol : [{ name: 'No Data' }]).map((_: any, i: number) => (
                  <Cell key={i} fill={['#f4f4f5', '#38bdf8', '#10b981', '#a1a1aa'][i % 4]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Execution Focus">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              ['Plan', 'Bias, levels, risk before entry'],
              ['Execute', 'One setup at a time'],
              ['Review', 'Screenshot and note the lesson'],
            ].map(([title, body]) => (
              <div key={title} className="rounded-lg border border-white/10 bg-white/[0.03] p-4">
                <div className="text-sm font-black uppercase tracking-[0.16em] text-white">{title}</div>
                <p className="mt-3 text-xs font-semibold leading-relaxed text-zinc-500">{body}</p>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>
    </div>
  );
}

function ReplayAnalytics({ stats }: { stats: any }) {
  return (
    <div className="space-y-6">
      <ChartCard title="Monthly Performance">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-xs">
            <thead>
              <tr>{['Year', ...monthLabels, 'YTD'].map(h => <th key={h} className="p-3 text-left font-black uppercase tracking-widest text-zinc-500">{h}</th>)}</tr>
            </thead>
            <tbody>
              <tr className="border-t border-white/10">
                <td className="p-3 font-black text-white">2026</td>
                {stats.monthly.map((m: any) => (
                  <td key={m.name} className={cn('p-3 font-black', m.pnl >= 0 ? 'text-[#10b981]' : 'text-red-300')}>
                    {m.pnl ? `${m.pnl >= 0 ? '+' : ''}${formatCurrency(m.pnl)}` : '-'}
                  </td>
                ))}
                <td className={cn('p-3 font-black', stats.totalPnl >= 0 ? 'text-[#10b981]' : 'text-red-300')}>{formatCurrency(stats.totalPnl)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
}

function ReplayJournal({ trades }: { trades: any[] }) {
  const rows = trades.slice(0, 6);
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {rows.length ? rows.map((t, i) => (
        <div key={t.id || i} className="rounded-lg border border-white/10 bg-[#0a0b0d] p-5">
          <div className="flex items-center justify-between">
            <div className="text-sm font-black">{t.symbol || 'PAIR'}</div>
            <div className={cn('text-xs font-black', Number(t.pnl || 0) >= 0 ? 'text-[#10b981]' : 'text-red-300')}>{formatCurrency(Number(t.pnl || 0))}</div>
          </div>
          <div className="mt-4 h-24 rounded-md border border-white/10 bg-[#050505] flex items-center justify-center text-[10px] font-black uppercase tracking-widest text-zinc-600">
            Trade screenshot
          </div>
          <p className="mt-4 text-xs font-semibold leading-relaxed text-zinc-500">Entry {Number(t.entry_price || 0).toFixed(5)}. Add review notes after replay to improve pattern memory.</p>
        </div>
      )) : (
        <EmptyState title="No Replay Journal Yet" body="Close a backtest trade and use the journal panel to capture the lesson." />
      )}
    </div>
  );
}

function ReplayStrategies() {
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
      {['Silver Bullet', 'ICT', 'London Open Model'].map(name => (
        <div key={name} className="rounded-lg border border-white/10 bg-[#0a0b0d] p-6">
          <div className="flex items-center gap-3">
            <Target className="h-5 w-5 text-white" />
            <div className="text-base font-black uppercase tracking-widest">{name}</div>
          </div>
          <div className="mt-5 space-y-3">
            {['Bias confirmed', 'Liquidity swept', 'Entry trigger printed', 'Risk below limit'].map(item => (
              <label key={item} className="flex items-center gap-3 text-sm font-semibold text-zinc-400">
                <input type="checkbox" className="accent-white" />
                {item}
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function ReplayChecklists() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      {['Session Bias', 'Entry Trigger', 'Risk Rules', 'Post Trade'].map(title => (
        <div key={title} className="rounded-lg border border-white/10 bg-[#0a0b0d] p-5">
          <div className="text-sm font-black uppercase tracking-widest text-white">{title}</div>
          <div className="mt-4 space-y-2 text-xs font-semibold text-zinc-500">
            <div>[ ] Mark higher timeframe level</div>
            <div>[ ] Confirm timing window</div>
            <div>[ ] Screenshot before entry</div>
          </div>
        </div>
      ))}
    </div>
  );
}

function MetricCard({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-[#0a0b0d] p-5 min-h-[132px]">
      <div className="text-[11px] uppercase tracking-[0.22em] text-zinc-500 font-black">{label}</div>
      <div className={cn(
        'mt-4 text-3xl font-black tabular-nums',
        tone === 'green' && 'text-[#10b981]',
        tone === 'red' && 'text-red-300',
        tone === 'blue' && 'text-[#38bdf8]'
      )}>{value}</div>
      {sub && <div className="mt-3 text-xs font-bold text-zinc-500">{sub}</div>}
    </div>
  );
}

function ChartCard({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-white/10 bg-[#0a0b0d] p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-black uppercase tracking-[0.18em] text-zinc-300">{title}</h3>
        {action || <Activity className="w-4 h-4 text-zinc-500" />}
      </div>
      {children}
    </section>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="col-span-full rounded-lg border border-white/10 bg-[#0a0b0d] p-12 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04]">
        <Activity className="h-5 w-5 text-zinc-500" />
      </div>
      <h3 className="mt-4 text-base font-black uppercase tracking-widest">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm font-semibold leading-relaxed text-zinc-500">{body}</p>
    </div>
  );
}
