import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  BarChart3,
  ClipboardList,
  LineChart as LineChartIcon,
  Loader2,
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
import BacktestAnalytics from '../BacktestAnalytics';

type BacktestPage = 'dashboard' | 'sessions' | 'analytics';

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
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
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
  const lastUserId = useRef<string | null>(null);

  useEffect(() => {
    const fetchStats = async () => {
      if (!user?.id) {
        setLoadingStats(false);
        return;
      }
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

    if (!user?.id) {
      setLoadingStats(false);
      return;
    }

    if (lastUserId.current === user.id) return;
    lastUserId.current = user.id;
    fetchStats();
  }, [user?.id]);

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

  const equityData = useMemo(() => {
    const closed = trades
      .filter(t => String(t.status || '').toLowerCase() === 'closed' || t.exit_time)
      .sort((a, b) => new Date(a.exit_time || a.entry_time || a.created_at).getTime() - new Date(b.exit_time || b.entry_time || b.created_at).getTime());
    let balance = 10000;
    return closed.map(t => {
      balance += Number(t.profit || 0);
      return { date: (t.exit_time || t.entry_time || t.created_at) as string, value: balance };
    });
  }, [trades]);

  const analyticsTrades = useMemo(() => {
    if (trades.length > 0) return trades;
    // fallback: build synthetic trades from monthly stats
    const year = new Date().getFullYear();
    return stats.monthly.map((m: any, idx: number) => ({
      symbol: 'SYN',
      side: 'buy',
      entry_time: `${year}-${String(idx + 1).padStart(2, '0')}-01T00:00:00Z`,
      exit_time: `${year}-${String(idx + 1).padStart(2, '0')}-02T00:00:00Z`,
      entryPrice: 0,
      exitPrice: 0,
      quantity: 0,
      profit: m.pnl,
      returnPct: 0,
    }));
  }, [trades, stats.monthly]);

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
        <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0a0b0d] p-8 shadow-2xl">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/40 to-transparent" />
          <div className="flex flex-col gap-6 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex items-center gap-6">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-accent/25 bg-accent text-black shadow-[0_0_20px_rgba(34,197,94,0.3)]">
                <TrendingUp className="h-7 w-7" />
              </div>
              <div>
                <h2 className="text-3xl font-black uppercase tracking-[0.2em] text-white leading-none">Backtesting</h2>
                <p className="mt-2 text-[10px] font-black uppercase tracking-[0.4em] text-zinc-500">
                  Replay · Execute · Measure · Refine
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {pageItems.map(item => (
                <button
                  key={item.id}
                  onClick={() => setPage(item.id)}
                  className={cn(
                    'h-11 rounded-xl px-5 text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center gap-2.5',
                    page === item.id
                      ? 'bg-white text-black shadow-xl shadow-white/10 scale-105'
                      : 'bg-white/[0.03] text-zinc-500 border border-white/5 hover:bg-white/[0.08] hover:text-white'
                  )}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </button>
              ))}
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
            {page === 'analytics' && (
              <BacktestAnalytics trades={analyticsTrades} equityData={equityData} initialBalance={10000} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function ReplayDashboard({ loading, stats, sessionsCount, onOpenSessions }: { loading: boolean; stats: any; sessionsCount: number; onOpenSessions: () => void }) {
  if (loading) {
    return (
      <div className="p-12 flex flex-col items-center gap-4 rounded-3xl border border-white/10 bg-[#020203]/80 text-zinc-400">
        <Loader2 className="w-6 h-6 animate-spin" />
        <div className="text-sm font-semibold uppercase tracking-[0.35em] text-zinc-500">Loading your backtest overview</div>
        <p className="max-w-md text-center text-sm text-zinc-500">Fetching session summaries and trade results. This should only happen once while the overview initializes.</p>
      </div>
    );
  }

  const overviewCards = [
    { label: 'Replay sessions', value: String(sessionsCount), tone: 'white', sub: 'Saved workspace history' },
    { label: 'Trades executed', value: String(stats.totalTrades || 0), tone: 'white', sub: `${stats.buyPct}% buy / ${stats.sellPct}% sell` },
    { label: 'Win rate', value: percent(stats.winRate), tone: 'green', sub: 'Closed trades only' },
    { label: 'Net result', value: formatCurrency(stats.totalPnl), tone: stats.totalPnl >= 0 ? 'green' : 'red', sub: `Profit factor ${stats.profitFactor.toFixed(2)}` },
  ];

  const hasTradeData = stats.totalTrades > 0;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {overviewCards.map(card => <MetricCard key={card.label} {...card} />)}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_0.9fr]">
        <ChartCard title="Equity Direction" action={<LineChartIcon className="h-4 w-4 text-zinc-500" />}>
          {hasTradeData ? (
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
          ) : (
            <div className="grid h-[320px] place-items-center rounded-xl border border-dashed border-white/10 bg-black/30 text-center text-sm text-zinc-500">
              No trade history yet. Run a replay session to populate the equity curve.
            </div>
          )}
        </ChartCard>

        <div className="rounded-3xl border border-white/10 bg-[#0a0b0d] p-6 shadow-[0_20px_80px_rgba(0,0,0,0.18)]">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 text-[#38bdf8]" />
            <div>
              <div className="text-sm font-black uppercase tracking-[0.2em] text-zinc-400">Backtest Confidence</div>
              <div className="mt-2 text-xs text-zinc-500">A simple indicator built from win rate, profit factor, and session consistency.</div>
            </div>
          </div>
          <div className="mt-8 flex items-end justify-between gap-4">
            <div>
              <div className="text-6xl font-black text-white">{Math.min(100, Math.round((stats.winRate || 0) + (stats.profitFactor || 0) * 8))}</div>
              <div className="mt-2 text-sm uppercase tracking-[0.22em] text-zinc-500">Trust score</div>
            </div>
            <div className="rounded-3xl bg-white/5 px-4 py-3 text-xs uppercase tracking-[0.28em] text-white">{hasTradeData ? 'Ready to review' : 'Start a session'}</div>
          </div>

          <div className="mt-7 space-y-3 text-sm text-zinc-400">
            <div>Win rate helps you know if your entries are consistently correct.</div>
            <div>Profit factor shows how much the winners cover the losers.</div>
            <div>Replay sessions preserve your workflow so you can improve steadily.</div>
          </div>

          <button onClick={onOpenSessions} className="mt-7 w-full rounded-2xl bg-white py-3 text-sm font-black uppercase tracking-[0.22em] text-black transition hover:bg-zinc-100">
            Open replay workspace
          </button>
        </div>
      </div>

      {hasTradeData ? (
        <div className="grid gap-6 xl:grid-cols-2">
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
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                ['Plan', 'Bias, levels, risk before entry'],
                ['Execute', 'One setup at a time'],
                ['Review', 'Screenshot and note the lesson'],
              ].map(([title, body]) => (
                <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="text-sm font-black uppercase tracking-[0.16em] text-white">{title}</div>
                  <p className="mt-3 text-xs font-semibold leading-relaxed text-zinc-500">{body}</p>
                </div>
              ))}
            </div>
          </ChartCard>
        </div>
      ) : (
        <EmptyState title="No backtest results yet" body="Run a replay session from the Sessions tab to populate the overview with live performance metrics." />
      )}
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


function MetricCard({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#0a0b0d] p-7 min-h-[140px] flex flex-col justify-between group hover:border-white/20 transition-all">
      <div className="text-[10px] uppercase tracking-[0.3em] text-zinc-500 font-black">{label}</div>
      <div className="space-y-3">
        <div className={cn(
          'text-3xl font-black tabular-nums transition-all group-hover:scale-105 origin-left',
          tone === 'green' && 'text-accent',
          tone === 'red' && 'text-red-400',
          tone === 'blue' && 'text-[#38bdf8]',
          tone === 'white' && 'text-white'
        )}>{value}</div>
        {sub && <div className="text-[9px] font-black uppercase tracking-widest text-zinc-600">{sub}</div>}
      </div>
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
