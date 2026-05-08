import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  History, 
  Globe, 
  FileUp, 
  BarChart2, 
  Settings2, 
  TrendingUp, 
  Play, 
  Activity,
  Target,
  ChevronRight,
  Database,
  ArrowRightLeft
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { supabase } from '../../lib/supabase';
import BrokerConnect from './BrokerConnect';
import CandleImport from './CandleImport';
import BacktestRunner from './BacktestRunner';
import BacktestHistory from './BacktestHistory';
import BacktestSessionList from './BacktestSessionList';
import BacktestSessionWorkspace from './BacktestSessionWorkspace';

type BacktestTab = 'runner' | 'history' | 'data' | 'connection' | 'sessions';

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
    console.error('WorkspaceErrorBoundary caught an error:', error, info);
    this.setState({ info });
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="w-full min-h-full bg-[#030303] p-10 flex items-center justify-center">
        <div className="w-full max-w-3xl bg-red-500/10 border border-red-500/30 p-8 space-y-6">
          <div className="space-y-2">
            <h2 className="text-2xl font-black text-red-500 uppercase tracking-tight">Workspace Runtime Error</h2>
            <p className="text-sm font-bold text-red-200">{this.state.error?.message || 'Unknown workspace error'}</p>
          </div>
          {process.env.NODE_ENV === 'development' && (
            <pre className="max-h-96 overflow-auto bg-black/60 border border-red-500/20 p-4 text-[11px] text-red-200 whitespace-pre-wrap">
              {this.state.error?.stack}
              {this.state.info?.componentStack}
            </pre>
          )}
          <button
            onClick={this.props.onBack}
            className="px-6 py-3 bg-white/10 hover:bg-white/20 text-white text-[11px] font-black uppercase tracking-widest transition-all"
          >
            Back to Backtesting
          </button>
        </div>
      </div>
    );
  }
}

export default function BacktestingView({ user }: { user: any }) {
  const [activeTab, setActiveTab] = useState<BacktestTab>('runner');
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [stats, setStats] = useState({
    totalBacktests: 0,
    totalCandles: 0,
    connectedAccounts: 0
  });

  useEffect(() => {
    const fetchGlobalStats = async () => {
      if (!user) return;
      
      const [
        { count: backtestCount },
        { count: candleCount },
        { count: accountCount }
      ] = await Promise.all([
        supabase.from('backtests').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('candles').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('broker_accounts').select('*', { count: 'exact', head: true }).eq('user_id', user.id)
      ]);

      setStats({
        totalBacktests: backtestCount || 0,
        totalCandles: candleCount || 0,
        connectedAccounts: accountCount || 0
      });
    };

    fetchGlobalStats();
  }, [user, activeTab]);

  const tabs = [
    { id: 'runner', name: 'Strategy Engine', icon: Play, color: 'text-accent' },
    { id: 'sessions', name: 'Backtest Sessions', icon: Target, color: 'text-orange-400' },
    { id: 'history', name: 'Test Results', icon: History, color: 'text-blue-400' },
    { id: 'data', name: 'Data Center', icon: Database, color: 'text-purple-400' },
    { id: 'connection', name: 'Node Bridge', icon: ArrowRightLeft, color: 'text-emerald-400' },
  ];

  if (activeSessionId) {
    return (
      <div className="flex-1 min-h-0 bg-[#030303] overflow-hidden">
        <WorkspaceErrorBoundary onBack={() => setActiveSessionId(null)}>
          <BacktestSessionWorkspace 
            user={user} 
            sessionId={activeSessionId} 
            onClose={() => setActiveSessionId(null)}
          />
        </WorkspaceErrorBoundary>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-bg overflow-hidden p-8 gap-8">
      {/* Header Section */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
             <div className="w-10 h-10 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center">
                <History className="w-5 h-5 text-accent" />
             </div>
             <h2 className="text-2xl font-black text-white uppercase tracking-tighter">Backtesting Lab</h2>
          </div>
          <p className="text-text-muted text-xs font-medium uppercase tracking-[3px] ml-1">Simulation Environment v2.4</p>
        </div>

        <div className="flex items-center gap-4">
           {/* Mini Stat Cards */}
           {[
             { label: 'SIMULATIONS', val: stats.totalBacktests, icon: Activity },
             { label: 'NODES', val: stats.connectedAccounts, icon: ArrowRightLeft },
             { label: 'DATAPOINTS', val: stats.totalCandles > 1000 ? `${(stats.totalCandles / 1000).toFixed(1)}K` : stats.totalCandles, icon: Database },
           ].map((s, idx) => (
             <div key={idx} className="bg-white/5 border border-white/10 rounded-2xl p-4 min-w-[120px] flex flex-col gap-1 hover:border-accent/40 transition-all cursor-default group">
                <div className="flex items-center justify-between">
                   <span className="text-[10px] font-black text-text-muted group-hover:text-accent transition-colors">{s.label}</span>
                   <s.icon className="w-3 h-3 text-text-muted/40" />
                </div>
                <span className="text-xl font-black text-white tabular-nums">{s.val}</span>
             </div>
           ))}
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex gap-2 p-2 bg-black/40 border border-white/5 rounded-3xl self-start">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as BacktestTab)}
            className={cn(
               "flex items-center gap-3 px-6 py-3.5 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all relative group overflow-hidden",
               activeTab === tab.id 
                 ? "bg-accent/10 text-white shadow-2xl shadow-accent/20" 
                 : "text-text-muted hover:text-white hover:bg-white/5"
            )}
          >
            {activeTab === tab.id && (
              <motion.div 
                layoutId="active-tab"
                className="absolute inset-0 bg-accent/10 border border-accent/30 rounded-2xl"
              />
            )}
            <tab.icon className={cn("w-4 h-4 transition-colors relative z-10", activeTab === tab.id ? tab.color : "text-text-muted transition-all group-hover:scale-110")} />
            <span className="relative z-10">{tab.name}</span>
          </button>
        ))}
      </div>

      {/* Dynamic Content Area */}
      <div className="flex-1 min-h-0 bg-white/[0.02] border border-white/5 rounded-[2.5rem] overflow-hidden relative shadow-2xl">
         <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="h-full w-full overflow-y-auto custom-scrollbar"
            >
              {activeTab === 'runner' && <BacktestRunner user={user} />}
              {activeTab === 'sessions' && !activeSessionId && (
                <BacktestSessionList 
                  user={user} 
                  onSelectSession={(id) => setActiveSessionId(id)} 
                />
              )}
              {activeTab === 'history' && <BacktestHistory user={user} />}
              {activeTab === 'data' && <CandleImport user={user} />}
              {activeTab === 'connection' && <BrokerConnect user={user} />}
            </motion.div>
         </AnimatePresence>
      </div>
    </div>
  );
}
