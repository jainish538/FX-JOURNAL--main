import { useState, useEffect } from 'react';
import { 
  History, 
  Trash2, 
  Loader2, 
  ChevronRight, 
  BarChart, 
  TrendingUp, 
  Calendar,
  Zap,
  ArrowRight
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { cn, formatCurrency } from '../../lib/utils';

export default function BacktestHistory({ user }: { user: any }) {
  const [backtests, setBacktests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTest, setSelectedTest] = useState<any | null>(null);

  const fetchHistory = async () => {
    try {
      const { data, error } = await supabase
        .from('backtests')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      setBacktests(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [user]);

  const deleteBacktest = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await supabase.from('backtests').delete().eq('id', id);
      fetchHistory();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading && backtests.length === 0) {
    return (
      <div className="flex items-center justify-center p-20">
         <Loader2 className="w-8 h-8 text-accent animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-10 space-y-8">
      <div className="flex items-center justify-between">
         <div className="space-y-1">
            <h3 className="text-xl font-black text-white uppercase tracking-tight">Archive: Simulation Database</h3>
            <p className="text-text-muted text-[10px] font-bold uppercase tracking-widest leading-loose">
               Historical strategy snapshots and quantified edge reports.
            </p>
         </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
         {backtests.map((bt) => (
           <div 
             key={bt.id} 
             className="bg-white/5 border border-white/10 rounded-[2rem] p-8 flex flex-col lg:flex-row lg:items-center gap-8 group hover:bg-accent/5 hover:border-accent/20 transition-all cursor-pointer relative overflow-hidden"
             onClick={() => setSelectedTest(bt)}
           >
              <div className="flex items-center gap-6 lg:border-r lg:border-white/5 lg:pr-8">
                 <div className="w-14 h-14 rounded-2xl bg-black border border-white/5 flex items-center justify-center">
                    <History className="w-6 h-6 text-accent group-hover:scale-110 transition-transform" />
                 </div>
                 <div className="space-y-1">
                    <h4 className="text-sm font-black text-white uppercase tracking-wider">{bt.name}</h4>
                    <div className="flex items-center gap-3">
                       <span className="text-[9px] font-black text-accent uppercase tracking-widest">{bt.symbol}</span>
                       <div className="w-1 h-1 rounded-full bg-white/20" />
                       <span className="text-[9px] font-black text-text-muted uppercase tracking-widest">{bt.timeframe}</span>
                       <div className="w-1 h-1 rounded-full bg-white/20" />
                       <span className="text-[9px] font-black text-text-muted uppercase tracking-widest">{new Date(bt.created_at).toLocaleDateString()}</span>
                    </div>
                 </div>
              </div>

              <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-4 px-4">
                 <div className="space-y-1">
                    <span className="text-[9px] font-black text-text-muted uppercase tracking-widest block opacity-50">NET PROFIT</span>
                    <span className={cn(
                      "text-base font-black tabular-nums",
                      bt.total_profit >= 0 ? "text-accent" : "text-red-500"
                    )}>
                       {bt.total_profit >= 0 ? '+' : ''}{formatCurrency(bt.total_profit)}
                    </span>
                 </div>
                 <div className="space-y-1">
                    <span className="text-[9px] font-black text-text-muted uppercase tracking-widest block opacity-50">PROBABILITY</span>
                    <span className="text-base font-black text-white tabular-nums">{bt.win_rate?.toFixed(1)}%</span>
                 </div>
                 <div className="space-y-1">
                    <span className="text-[9px] font-black text-text-muted uppercase tracking-widest block opacity-50">DRAWDOWN</span>
                    <span className="text-base font-black text-red-500 tabular-nums">-{bt.max_drawdown?.toFixed(2)}%</span>
                 </div>
                 <div className="space-y-1">
                    <span className="text-[9px] font-black text-text-muted uppercase tracking-widest block opacity-50">SAMPLES</span>
                    <span className="text-base font-black text-white tabular-nums">{bt.trade_count}</span>
                 </div>
              </div>

              <div className="flex items-center gap-4 lg:pl-8">
                 <button 
                   onClick={(e) => deleteBacktest(bt.id, e)}
                   className="p-3 bg-red-500/10 text-red-500 rounded-xl hover:bg-red-500 opacity-0 group-hover:opacity-100 transition-all hover:text-white"
                 >
                    <Trash2 className="w-4 h-4" />
                 </button>
                 <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center group-hover:bg-accent group-hover:text-black transition-all">
                    <ArrowRight className="w-5 h-5" />
                 </div>
              </div>

              {/* Status accent */}
              <div className={cn(
                "absolute top-0 left-0 w-1.5 h-full",
                bt.total_profit >= 0 ? "bg-accent" : "bg-red-500"
              )} />
           </div>
         ))}

         {backtests.length === 0 && (
           <div className="flex flex-col items-center justify-center py-20 grayscale opacity-40 gap-4">
              <History className="w-12 h-12 text-text-muted" />
              <p className="text-[10px] font-black uppercase tracking-[4px]">Simulation Vault Empty</p>
           </div>
         )}
      </div>
    </div>
  );
}
