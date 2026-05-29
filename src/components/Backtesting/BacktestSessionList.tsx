import { useState, useEffect } from 'react';
import {
  Plus,
  Target,
  Trash2,
  Loader2,
  Database,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { backtestSessionService } from '../../lib/sessionService';
import { supabase } from '../../lib/supabase';
import { cn, formatCurrency } from '../../lib/utils';
import { BacktestSession } from '../../types';
import NewSessionModal from './NewSessionModal';

interface BacktestSessionListProps {
  user: { id: string };
  onSelectSession: (id: string) => void;
}

export default function BacktestSessionList({ user, onSelectSession }: BacktestSessionListProps) {
  const [sessions, setSessions] = useState<(BacktestSession & { tradeCount: number })[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchSessions();
  }, [user]);

  const fetchSessions = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const data = await backtestSessionService.getSessions(user.id);
      const withStats = await Promise.all(
        data.map(async (s) => {
          const { count } = await supabase
            .from('session_trades')
            .select('*', { count: 'exact', head: true })
            .eq('session_id', s.id);
          return { ...s, tradeCount: count || 0 };
        })
      );
      setSessions(withStats as (BacktestSession & { tradeCount: number })[]);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Delete session?')) {
      await backtestSessionService.deleteSession(id);
      fetchSessions();
    }
  };

  const handleCreateSession = async (sessionData: Record<string, unknown>) => {
    setCreating(true);
    try {
      const session = await backtestSessionService.createSession({
        ...sessionData,
        user_id: user.id,
      } as Parameters<typeof backtestSessionService.createSession>[0]);
      await fetchSessions();
      setShowCreateModal(false);
      onSelectSession(session.id);
    } catch (err) {
      console.error('Create error:', err);
      throw err;
    } finally {
      setCreating(false);
    }
  };

  if (loading && sessions.length === 0) {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center py-20 space-y-4">
        <Loader2 className="w-12 h-12 text-accent animate-spin" />
        <p className="text-[10px] font-black uppercase tracking-[4px] text-zinc-500">Initializing Workspace List...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-transparent text-white">
      <div className="flex flex-col gap-4 pb-4 border-b border-white/10 mb-6">
        <div>
          <h2 className="text-2xl font-black uppercase tracking-[0.25em]">Replay Sessions</h2>
          <p className="text-[10px] text-white/50 uppercase tracking-[0.3em]">Create and manage saved backtest workspaces</p>
        </div>
        <div className="flex items-center gap-3">
          <motion.button
            onClick={() => setShowCreateModal(true)}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className="h-11 rounded-xl bg-accent px-6 text-[10px] font-black uppercase tracking-[0.2em] text-black transition-colors shadow-[0_4px_24px_rgba(34,197,94,0.25)] flex items-center gap-2.5"
          >
            <Plus className="h-4 w-4" />
            New Session
          </motion.button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar">
        <AnimatePresence mode="wait">
          {sessions.length === 0 ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center justify-center py-40 space-y-8"
            >
              <motion.div
                className="w-24 h-24 rounded-[2.5rem] bg-white/5 border border-white/10 flex items-center justify-center text-white/20"
                animate={{ boxShadow: ['0 0 0 rgba(34,197,94,0)', '0 0 40px rgba(34,197,94,0.08)', '0 0 0 rgba(34,197,94,0)'] }}
                transition={{ duration: 3, repeat: Infinity }}
              >
                <Database className="w-10 h-10" />
              </motion.div>
              <div className="text-center space-y-2">
                <h3 className="text-xl font-black uppercase tracking-tighter">No Active Workspaces</h3>
                <p className="text-[10px] font-black text-white/20 uppercase tracking-[0.3em]">
                  Launch a backtest with your chosen asset & date range
                </p>
              </div>
              <motion.button
                onClick={() => setShowCreateModal(true)}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="bg-accent text-black px-10 py-4 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] shadow-2xl shadow-accent/20"
              >
                Create First Session
              </motion.button>
            </motion.div>
          ) : (
            <motion.div
              key="grid"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6"
            >
              {sessions.map((s, i) => (
                <motion.div
                  key={s.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05, duration: 0.3 }}
                  onClick={() => onSelectSession(s.id)}
                  whileHover={{ y: -4, transition: { duration: 0.2 } }}
                  className="group relative bg-[#0a0a0c] border border-white/5 rounded-[2rem] p-8 space-y-6 cursor-pointer overflow-hidden hover:border-accent/20 hover:bg-white/[0.03]"
                >
                  <div className="flex items-start justify-between relative z-10">
                    <div className="flex items-center gap-5">
                      <div className="w-14 h-14 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center group-hover:bg-accent group-hover:text-black transition-colors duration-300">
                        <Target className="w-7 h-7" />
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-sm font-black uppercase tracking-wider">{s.name}</h4>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-black text-accent uppercase tracking-widest">{s.symbol}</span>
                          <span className="text-[9px] font-black text-white/25 uppercase">{s.timeframe}</span>
                          {s.settings?.propFirm?.enabled && (
                            <span className="text-[8px] font-black uppercase tracking-[0.35em] bg-accent/10 text-accent px-2 py-1 rounded-full">Prop Firm</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={(e) => handleDelete(s.id, e)}
                      className="p-3 bg-red-500/5 text-red-500/40 rounded-xl hover:bg-red-500 hover:text-white transition-all opacity-0 group-hover:opacity-100"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { label: 'Equity', value: formatCurrency(s.current_balance) },
                      { label: 'Trades', value: String(s.tradeCount ?? 0), accent: true },
                      { label: 'Progress', value: String(s.current_candle_index), accent: true },
                    ].map((stat) => (
                      <div key={stat.label} className="bg-white/[0.02] p-3 rounded-xl border border-white/5 space-y-1">
                        <span className="text-[8px] font-black text-white/20 uppercase tracking-[0.2em] block">{stat.label}</span>
                        <span className={cn('text-sm font-black tabular-nums', stat.accent && 'text-accent')}>{stat.value}</span>
                      </div>
                    ))}
                  </div>

                  <div className="absolute top-0 right-0 w-32 h-32 bg-accent/[0.03] rounded-full -mr-16 -mt-16 blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <NewSessionModal
        isOpen={showCreateModal}
        onClose={() => !creating && setShowCreateModal(false)}
        onCreate={handleCreateSession}
        userId={user.id}
      />
    </div>
  );
}
