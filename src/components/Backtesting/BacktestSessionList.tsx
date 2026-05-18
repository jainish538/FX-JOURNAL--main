import { useState, useEffect } from 'react';
import { 
  Plus, 
  Target, 
  Calendar, 
  DollarSign, 
  Trash2, 
  ArrowRight, 
  Loader2,
  TrendingUp,
  Activity,
  AlertCircle,
  ChevronDown
} from 'lucide-react';
import { FinageService } from '../../services/finageService';
import { backtestSessionService } from '../../lib/sessionService';
import { supabase } from '../../lib/supabase';
import { cn, formatCurrency } from '../../lib/utils';
import { BacktestSession } from '../../types';

const pad = (value: number) => String(value).padStart(2, '0');
const toLocalDateTime = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;

interface BacktestSessionListProps {
  user: any;
  onSelectSession: (id: string) => void;
}

export default function BacktestSessionList({ user, onSelectSession }: BacktestSessionListProps) {
  const [sessions, setSessions] = useState<BacktestSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [symbols, setSymbols] = useState<string[]>([]);
  const [availableTimeframes, setAvailableTimeframes] = useState<string[]>([]);
  const [dateRange, setDateRange] = useState({ min: '', max: '' });

  const [newSession, setNewSession] = useState({
    name: '',
    symbol: '',
    timeframe: 'M1',
    start_date: '',
    end_date: '',
    starting_balance: 10000,
    currency: 'USD',
    risk_per_trade_pct: 1,
    spread: 0,
    commission: 0,
    slippage: 0,
    mode: 'manual' as 'manual' | 'strategy'
  });

  useEffect(() => {
    fetchSessions();
    fetchSymbols();
  }, [user]);

  useEffect(() => {
    if (newSession.symbol) {
      fetchTimeframes(newSession.symbol);
    }
  }, [newSession.symbol]);

  useEffect(() => {
    if (newSession.symbol && newSession.timeframe) {
      fetchDateRange(newSession.symbol, newSession.timeframe);
    }
  }, [newSession.symbol, newSession.timeframe]);

  const fetchSessions = async () => {
    try {
      const data = await backtestSessionService.getSessions(user.id);
      setSessions(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSymbols = async () => {
    try {
      const { data, error } = await supabase
        .from('candles')
        .select('symbol');
      
      if (error) throw error;

      const dbSymbols = Array.from(new Set((data || []).map(d => d.symbol)));
      const majors = ['XAUUSD', 'EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'BTCUSD', 'ETHUSD'];
      const uniqueSymbols = Array.from(new Set([...dbSymbols, ...majors])).sort();
      
      setSymbols(uniqueSymbols);
      
      if (uniqueSymbols.length > 0 && !newSession.symbol) {
        setNewSession(prev => ({ ...prev, symbol: uniqueSymbols[0] }));
      }
    } catch (err) {
      console.error("Error fetching symbols:", err);
    }
  };

  const fetchTimeframes = async (symbol: string) => {
    try {
      const { data, error } = await supabase
        .from('candles')
        .select('timeframe')
        .eq('symbol', symbol);
      
      if (error) throw error;

      let uniqueTfs = Array.from(new Set((data || []).map(d => d.timeframe)));
      
      // Fallback for common assets if no data in DB
      if (uniqueTfs.length === 0) {
        uniqueTfs = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1'];
      }

      const defaultTf = uniqueTfs.includes('M1') ? 'M1' : uniqueTfs[0] || 'M1';
      setAvailableTimeframes(uniqueTfs);
      setNewSession(prev => ({ ...prev, timeframe: defaultTf }));
    } catch (err) {
      console.error("Error fetching timeframes:", err);
    }
  };

  const fetchDateRange = async (symbol: string, timeframe: string) => {
    try {
      setDateRange({ min: '', max: '' });
      const { data: minData } = await supabase
        .from('candles')
        .select('time')
        .eq('symbol', symbol)
        .eq('timeframe', timeframe)
        .order('time', { ascending: true })
        .limit(1);

      const { data: maxData } = await supabase
        .from('candles')
        .select('time')
        .eq('symbol', symbol)
        .eq('timeframe', timeframe)
        .order('time', { ascending: false })
        .limit(1);

      if (minData?.[0] && maxData?.[0]) {
        setDateRange({ min: minData[0].time, max: maxData[0].time });
        setNewSession(prev => ({
          ...prev,
          start_date: toLocalDateTime(new Date(minData[0].time)),
          end_date: toLocalDateTime(new Date(maxData[0].time))
        }));
      } else {
        // Fallback: Default to last 30 days if no data in DB
        const now = new Date();
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        setDateRange({ min: monthAgo.toISOString(), max: now.toISOString() });
        setNewSession(prev => ({
          ...prev,
          start_date: toLocalDateTime(monthAgo),
          end_date: toLocalDateTime(now)
        }));
      }
    } catch (err) {
      console.error("Error fetching date range:", err);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (!user?.id) throw new Error('User must be signed in to create a backtest session.');

      const normSymbol = newSession.symbol.toUpperCase().replace("-", "").replace("/", "");
      const normTimeframe = newSession.timeframe.toUpperCase();
      const startDate = new Date(newSession.start_date).toISOString();
      const endDate = new Date(newSession.end_date).toISOString();

      if (isNaN(new Date(startDate).getTime()) || isNaN(new Date(endDate).getTime())) {
        throw new Error('Please provide a valid start and end date for the session.');
      }

      // 1. Verify data existence for range
      const { data: candleData, error: countError } = await supabase
        .from('candles')
        .select('*', { count: 'exact' })
        .eq('symbol', normSymbol)
        .eq('timeframe', normTimeframe)
        .gte('time', startDate)
        .lte('time', endDate)
        .limit(1);

      if (countError) throw countError;
      if (!candleData || candleData.length === 0) {
        alert("No candle data found for this asset, timeframe, and date range.");
        setLoading(false);
        return;
      }

      const session = await backtestSessionService.createSession({
        ...newSession,
        symbol: normSymbol,
        timeframe: normTimeframe,
        start_date: startDate,
        end_date: endDate,
        user_id: user.id,
        current_balance: newSession.starting_balance,
        status: 'active',
        current_candle_index: 0,
        settings: {}
      });
      setIsCreating(false);
      fetchSessions();
      onSelectSession(session.id); // Navigate to session automatically
    } catch (err: any) {
      console.error("Full session creation error:", err);
      const msg = err?.message || err?.error_description || "An unexpected error occurred while creating the backtest session.";
      alert(`Error creating session: ${msg}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Permanent deletion. Proceed?')) return;
    try {
      await backtestSessionService.deleteSession(id);
      fetchSessions();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading && sessions.length === 0) {
    return (
      <div className="flex items-center justify-center p-20">
         <Loader2 className="w-8 h-8 text-accent animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
         <div className="space-y-1">
            <h3 className="text-xl font-black text-white uppercase tracking-[0.16em]">Backtest Sessions</h3>
            <p className="text-text-muted text-[10px] font-bold uppercase tracking-widest leading-loose">
               Glass replay workspaces for manual execution, journaling, and behavioral analysis.
            </p>
         </div>
         <button 
           onClick={() => setIsCreating(!isCreating)}
           className={cn(
             "px-6 py-3 rounded-md text-[10px] font-black uppercase tracking-[2px] transition-all flex items-center gap-3",
             isCreating ? "bg-white/10 text-white" : "bg-white text-black hover:bg-zinc-200 active:scale-95"
           )}
         >
            {isCreating ? <Plus className="w-4 h-4 rotate-45" /> : <Plus className="w-4 h-4" />}
            {isCreating ? 'CANCEL INITIALIZATION' : 'NEW BACKTEST SESSION'}
         </button>
      </div>

      {isCreating && (
        <div className="bg-[#0a0b0d] border border-white/10 rounded-lg p-8 space-y-8 animate-in fade-in slide-in-from-top-4">
           <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-md bg-white text-black flex items-center justify-center">
                 <Target className="w-6 h-6" />
              </div>
              <div>
                 <h4 className="text-[13px] font-black text-white uppercase tracking-widest">Backtest Setup</h4>
                 <p className="text-[10px] font-bold text-accent uppercase tracking-widest opacity-70">Define session parameters</p>
              </div>
           </div>

           <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              <div className="space-y-2">
                 <label className="text-[9px] font-black text-text-muted uppercase tracking-widest ml-1">Session Identity</label>
                 <input 
                   type="text" 
                   required
                   placeholder="E.G. GOLD SCALPING REPLAY"
                   value={newSession.name}
                   onChange={e => setNewSession({...newSession, name: e.target.value})}
                   className="w-full bg-black/40 border border-white/10 rounded-md p-4 text-sm font-black text-white outline-none focus:border-white/40 transition-all uppercase"
                 />
              </div>

              <div className="space-y-2">
                 <label className="text-[9px] font-black text-text-muted uppercase tracking-widest ml-1">Target Asset</label>
                 <div className="flex gap-2">
                    <select 
                      value={newSession.symbol}
                      onChange={e => setNewSession({...newSession, symbol: e.target.value})}
                      className="flex-1 bg-black/40 border border-white/10 rounded-md p-4 text-sm font-black text-white outline-none focus:border-white/40"
                    >
                       {symbols.length === 0 && <option value="">NO NODES FOUND</option>}
                       {symbols.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <input 
                      type="text"
                      placeholder="OR TYPE SYMBOL..."
                      className="w-32 bg-black/40 border border-white/10 rounded-md p-4 text-[10px] font-black text-white outline-none focus:border-white/40 uppercase"
                      onBlur={(e) => {
                         if (e.target.value) {
                            setNewSession(prev => ({ ...prev, symbol: e.target.value.toUpperCase() }));
                         }
                      }}
                    />
                 </div>
                 {symbols.length === 0 && (
                    <p className="text-[8px] font-bold text-red-500 uppercase tracking-widest flex items-center gap-1 mt-2">
                       <AlertCircle className="w-2 h-2" />
                       No candle data found. Import CSV files first.
                    </p>
                 )}
              </div>

              <div className="space-y-2">
                 <label className="text-[9px] font-black text-text-muted uppercase tracking-widest ml-1">Timeframe</label>
                 <select 
                   value={newSession.timeframe}
                   onChange={e => setNewSession({...newSession, timeframe: e.target.value})}
                   className="w-full bg-black/40 border border-white/10 rounded-md p-4 text-sm font-black text-white outline-none focus:border-white/40"
                 >
                    {availableTimeframes.length === 0 && <option value="">SELECT ASSET FIRST</option>}
                    {availableTimeframes.map(tf => <option key={tf} value={tf}>{tf}</option>)}
                 </select>
                 <p className="text-[8px] font-bold text-text-muted uppercase tracking-widest mt-2">Default to 1 minute replay for fastest session load.</p>
              </div>

              <div className="space-y-2">
                 <label className="text-[9px] font-black text-text-muted uppercase tracking-widest ml-1">Initial Capital</label>
                 <input 
                   type="number" 
                   required
                   value={newSession.starting_balance}
                   onChange={e => setNewSession({...newSession, starting_balance: Number(e.target.value)})}
                   className="w-full bg-black/40 border border-white/10 rounded-md p-4 text-sm font-black text-white outline-none focus:border-white/40"
                 />
              </div>

              <div className="space-y-2">
                 <label className="text-[9px] font-black text-text-muted uppercase tracking-widest ml-1">Start Horizon</label>
                 <input 
                   type="datetime-local" 
                   required
                   value={newSession.start_date}
                   onChange={e => setNewSession({...newSession, start_date: e.target.value})}
                   className="w-full bg-black/40 border border-white/10 rounded-md p-4 text-[10px] font-black text-white outline-none focus:border-white/40 uppercase"
                 />
                 {dateRange.min && (
                   <p className="text-[8px] font-bold text-text-muted uppercase tracking-widest ml-1 mt-1">
                     Available from: {new Date(dateRange.min).toLocaleString()}
                   </p>
                 )}
              </div>

              <div className="space-y-2">
                 <label className="text-[9px] font-black text-text-muted uppercase tracking-widest ml-1">End Horizon</label>
                 <input 
                   type="datetime-local" 
                   required
                   value={newSession.end_date}
                   onChange={e => setNewSession({...newSession, end_date: e.target.value})}
                   className="w-full bg-black/40 border border-white/10 rounded-md p-4 text-[10px] font-black text-white outline-none focus:border-white/40 uppercase"
                 />
                 {dateRange.max && (
                   <p className="text-[8px] font-bold text-text-muted uppercase tracking-widest ml-1 mt-1">
                     Available until: {new Date(dateRange.max).toLocaleString()}
                   </p>
                 )}
              </div>

              <div className="col-span-full border-t border-white/5 pt-8">
                 <button 
                   type="submit"
                   disabled={loading || symbols.length === 0}
                   className="w-full py-5 bg-white text-black rounded-md text-[11px] font-black uppercase tracking-[5px] shadow-2xl shadow-white/10 hover:bg-zinc-200 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                 >
                    {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Activity className="w-5 h-5" />}
                    START FX JOURNAL SESSION
                 </button>
              </div>
           </form>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
         {sessions.map((s) => (
           <div 
             key={s.id}
             onClick={() => onSelectSession(s.id)}
             className="bg-[#0a0b0d] border border-white/10 rounded-lg p-6 flex flex-col gap-6 group hover:bg-white/[0.04] hover:border-white/25 transition-all cursor-pointer relative overflow-hidden"
           >
              <div className="flex items-start justify-between relative z-10">
                 <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-black border border-white/10 rounded-md flex items-center justify-center group-hover:bg-white group-hover:text-black transition-all">
                       <Target className="w-6 h-6" />
                    </div>
                    <div>
                       <h4 className="text-sm font-black text-white uppercase tracking-wider">{s.name}</h4>
                       <div className="flex items-center gap-2">
                          <span className="text-[10px] font-black text-accent uppercase tracking-widest">{s.symbol}</span>
                          <span className="text-[9px] font-bold text-text-muted opacity-40">|</span>
                          <span className="text-[10px] font-black text-text-muted uppercase tracking-widest">{s.timeframe}</span>
                       </div>
                    </div>
                 </div>
                 <button 
                  onClick={(e) => handleDelete(s.id, e)}
                  className="p-2.5 bg-red-500/10 text-red-500 rounded-xl hover:bg-red-500 hover:text-white transition-all opacity-0 group-hover:opacity-100"
                 >
                    <Trash2 className="w-4 h-4" />
                 </button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                 <div className="bg-black/20 p-4 rounded-2xl border border-white/5 space-y-1">
                    <span className="text-[8px] font-black text-text-muted uppercase tracking-[2px] block">BALANCE</span>
                    <span className="text-sm font-black text-white tabular-nums">{formatCurrency(s.current_balance)}</span>
                 </div>
                 <div className="bg-black/20 p-4 rounded-2xl border border-white/5 space-y-1">
                    <span className="text-[8px] font-black text-text-muted uppercase tracking-[2px] block">ROI</span>
                    <span className={cn(
                      "text-sm font-black tabular-nums",
                      s.current_balance >= s.starting_balance ? "text-accent" : "text-red-500"
                    )}>
                       {((s.current_balance - s.starting_balance) / s.starting_balance * 100).toFixed(2)}%
                    </span>
                 </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-white/5 mt-auto">
                 <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                    <span className="text-[9px] font-black text-accent uppercase tracking-widest">{s.status} session</span>
                 </div>
                 <div className="flex items-center gap-2 text-text-muted text-[10px] font-black uppercase tracking-widest group-hover:text-white transition-colors">
                    RESUME SESSION
                    <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                 </div>
              </div>

              {/* Background gradient */}
              <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-accent/5 blur-3xl rounded-full group-hover:bg-accent/10 transition-all pointer-events-none" />
           </div>
         ))}

         {sessions.length === 0 && !isCreating && (
           <div className="col-span-full py-32 flex flex-col items-center justify-center grayscale opacity-40 gap-6">
              <div className="w-24 h-24 rounded-[3rem] bg-white/5 border border-white/10 flex items-center justify-center">
                 <TrendingUp className="w-10 h-10 text-white/20" />
              </div>
              <div className="text-center space-y-2">
                 <h4 className="text-lg font-black text-white uppercase tracking-tight">No Backtest Sessions</h4>
                 <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest leading-relaxed">
                    Create a session to begin chart replay and trade execution practice.
                 </p>
              </div>
              <button 
                onClick={() => setIsCreating(true)}
                className="px-10 py-5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-md text-[10px] font-black uppercase tracking-[3px] text-white transition-all"
              >
                 CREATE FIRST SESSION
              </button>
           </div>
         )}
      </div>
    </div>
  );
}
