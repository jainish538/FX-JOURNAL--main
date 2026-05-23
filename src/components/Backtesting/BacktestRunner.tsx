import { useState, useEffect } from 'react';
import { 
  Play, 
  Settings2, 
  Activity, 
  TrendingUp, 
  TrendingDown, 
  Zap, 
  BarChart, 
  Loader2,
  Calendar,
  DollarSign,
  Target,
  RefreshCcw
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { cn, formatCurrency } from '../../lib/utils';
import { runBacktest, BacktestResult, Candle } from '../../lib/backtestEngine';
import { calcProfit } from '../../lib/tradeUtils';
import ChartView from './ChartView';

export default function BacktestRunner({ user }: { user: any }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<BacktestResult | null>(null);
  const [symbols, setSymbols] = useState<string[]>([]);
  
  const [params, setParams] = useState({
    symbol: '',
    timeframe: 'M15',
    startingBalance: 10000,
    riskPerTradePct: 1,
    fastPeriod: 9,
    slowPeriod: 21,
    spread: 0.2
  });

  useEffect(() => {
    const fetchAvailableSymbols = async () => {
      const { data } = await supabase
        .from('candles')
        .select('symbol');
      
      const uniqueSymbols = Array.from(new Set((data || []).map(d => d.symbol)));
      setSymbols(uniqueSymbols);
      if (uniqueSymbols.length > 0 && !params.symbol) {
        setParams(prev => ({ ...prev, symbol: uniqueSymbols[0] }));
      }
    };
    fetchAvailableSymbols();
  }, [user]);

  const handleRun = async () => {
    if (!params.symbol) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('candles')
        .select('*')
        .eq('symbol', params.symbol)
        .eq('timeframe', params.timeframe)
        .order('time', { ascending: true });

      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error(`Execution halted: No signal data found for ${params.symbol} on ${params.timeframe}. Import CSV data first.`);
      }

      const candles: Candle[] = data.map(c => ({
        time: c.time,
        open: Number(c.open),
        high: Number(c.high),
        low: Number(c.low),
        close: Number(c.close),
        volume: Number(c.volume)
      }));

      const simulationResult = runBacktest(candles, params);
      setResult(simulationResult);

      // Save to Supabase
      const { data: backtestData, error: backtestError } = await supabase
        .from('backtests')
        .insert({
          user_id: user.id,
          name: `${params.symbol} ${params.timeframe} - ${new Date().toLocaleDateString()}`,
          symbol: params.symbol,
          timeframe: params.timeframe,
          start_date: candles[0].time,
          end_date: candles[candles.length - 1].time,
          starting_balance: params.startingBalance,
          ending_balance: simulationResult.stats.endingBalance,
          total_profit: simulationResult.stats.totalNetProfit,
          return_pct: simulationResult.stats.returnPct,
          win_rate: simulationResult.stats.winRate,
          max_drawdown: simulationResult.stats.maxDrawdown,
          profit_factor: simulationResult.stats.profitFactor,
          trade_count: simulationResult.stats.tradeCount,
          strategy: {
            type: 'MA_CROSSOVER',
            fastPeriod: params.fastPeriod,
            slowPeriod: params.slowPeriod
          },
          equity_curve: simulationResult.equityCurve
        })
        .select()
        .single();

      if (backtestError) throw backtestError;

      const { data: sessionData, error: sessionError } = await supabase
        .from('backtest_sessions')
        .insert({
          user_id: user.id,
          name: `${params.symbol} ${params.timeframe} - ${new Date().toLocaleDateString()}`,
          symbol: params.symbol,
          timeframe: params.timeframe,
          start_date: candles[0].time,
          end_date: candles[candles.length - 1].time,
          starting_balance: params.startingBalance,
          current_balance: simulationResult.stats.endingBalance,
          spread: params.spread,
          commission: 0,
          risk_per_trade_pct: params.riskPerTradePct,
          status: 'active',
          mode: 'strategy',
          current_candle_index: 0,
          current_candle_time: candles[0].time
        })
        .select()
        .single();

      if (sessionError) throw sessionError;

      // Save trades
      if (simulationResult.trades.length > 0 && sessionData?.id) {
        await supabase.from('session_trades').insert(
          simulationResult.trades.map(t => ({
            user_id: user.id,
            session_id: sessionData.id,
            symbol: t.symbol,
            side: t.side,
            status: 'closed',
            entry_time: t.entryTime,
            exit_time: t.exitTime,
            entry_price: t.entryPrice,
            exit_price: t.exitPrice,
            quantity: t.quantity,
            profit: calcProfit(t.side, t.entryPrice, t.exitPrice, t.quantity, t.symbol),
            return_pct: t.returnPct
          }))
        );
      }

    } catch (err: any) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  const chartMarkers = result?.trades.map(t => [
    {
      time: t.entryTime,
      position: t.side === 'buy' ? 'belowBar' : 'aboveBar',
      color: t.side === 'buy' ? '#10b981' : '#ef4444',
      shape: t.side === 'buy' ? 'arrowUp' : 'arrowDown',
      text: t.side === 'buy' ? 'BUY' : 'SELL'
    },
    {
      time: t.exitTime,
      position: t.side === 'buy' ? 'aboveBar' : 'belowBar',
      color: '#ffffff',
      shape: 'circle',
      text: 'EXIT'
    }
  ]).flat() as any[];

  return (
    <div className="flex flex-col h-full bg-[#030303] relative overflow-hidden">
      {/* Configuration Panel */}
      <div className="p-8 border-b border-white/5 bg-white/[0.01] grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-6 relative z-10">
         <div className="space-y-2">
            <label className="text-[10px] font-black text-text-muted uppercase tracking-[3px] ml-1">Asset Node</label>
            <select 
              value={params.symbol}
              onChange={e => setParams({...params, symbol: e.target.value})}
              className="w-full bg-black/40 border border-white/10 rounded-xl p-3.5 text-xs font-black text-white outline-none focus:border-accent/40"
            >
               {symbols.length === 0 && <option value="">NO DATA NODES</option>}
               {symbols.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
         </div>

         <div className="space-y-2">
            <label className="text-[10px] font-black text-text-muted uppercase tracking-[3px] ml-1">Interval</label>
            <select 
              value={params.timeframe}
              onChange={e => setParams({...params, timeframe: e.target.value})}
              className="w-full bg-black/40 border border-white/10 rounded-xl p-3.5 text-xs font-black text-white outline-none focus:border-accent/40"
            >
               {['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1'].map(tf => <option key={tf} value={tf}>{tf}</option>)}
            </select>
         </div>

         <div className="space-y-2">
            <label className="text-[10px] font-black text-text-muted uppercase tracking-[3px] ml-1">Capital Unit</label>
            <input 
              type="number" 
              value={params.startingBalance}
              onChange={e => setParams({...params, startingBalance: Number(e.target.value)})}
              className="w-full bg-black/40 border border-white/10 rounded-xl p-3.5 text-xs font-black text-white outline-none focus:border-accent/40"
            />
         </div>

         <div className="space-y-2">
            <label className="text-[10px] font-black text-text-muted uppercase tracking-[3px] ml-1">Risk Exposure %</label>
            <input 
              type="number" 
              value={params.riskPerTradePct}
              onChange={e => setParams({...params, riskPerTradePct: Number(e.target.value)})}
              className="w-full bg-black/40 border border-white/10 rounded-xl p-3.5 text-xs font-black text-white outline-none focus:border-accent/40"
            />
         </div>

         <div className="space-y-2">
            <label className="text-[10px] font-black text-text-muted uppercase tracking-[3px] ml-1">Fast / Slow MA</label>
            <div className="flex gap-2">
               <input 
                 type="number" 
                 value={params.fastPeriod} 
                 onChange={e => setParams({...params, fastPeriod: Number(e.target.value)})}
                 className="w-1/2 bg-black/40 border border-white/10 rounded-xl p-3.5 text-xs font-black text-white outline-none focus:border-accent/40 text-center"
               />
               <input 
                 type="number" 
                 value={params.slowPeriod}
                 onChange={e => setParams({...params, slowPeriod: Number(e.target.value)})}
                 className="w-1/2 bg-black/40 border border-white/10 rounded-xl p-3.5 text-xs font-black text-white outline-none focus:border-accent/40 text-center"
               />
            </div>
         </div>

         <div className="flex items-end">
            <button 
              onClick={handleRun}
              disabled={loading || !params.symbol}
              className="w-full py-4 bg-accent text-black rounded-xl text-[11px] font-black uppercase tracking-[4px] shadow-2xl shadow-accent/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
            >
               {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5 fill-current" />}
               INITIATE SEQUENCE
            </button>
         </div>
      </div>

      {/* Main Simulation Stage */}
      <div className="flex-1 min-h-0 p-8 flex flex-col gap-8 custom-scrollbar overflow-y-auto">
         {result ? (
           <div className="space-y-8 animate-in fade-in slide-in-from-bottom-6 duration-700">
              {/* Stats Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                 <div className="bg-white/5 border border-white/10 rounded-[2rem] p-8 space-y-4">
                    <div className="flex items-center justify-between text-text-muted">
                        <span className="text-[11px] font-black uppercase tracking-widest">NET PERFORMANCE</span>
                        <TrendingUp className="w-4 h-4" />
                    </div>
                    <div className="space-y-1">
                        <span className={cn(
                          "text-3xl font-black tabular-nums",
                          result.stats.totalNetProfit >= 0 ? "text-accent" : "text-red-500"
                        )}>
                           {result.stats.totalNetProfit >= 0 ? '+' : ''}{formatCurrency(result.stats.totalNetProfit)}
                        </span>
                        <p className={cn(
                          "text-[10px] font-bold uppercase tracking-widest",
                          result.stats.returnPct >= 0 ? "text-accent/60" : "text-red-500/60"
                        )}>
                           {result.stats.returnPct >= 0 ? '+' : ''}{result.stats.returnPct.toFixed(2)}% ROI
                        </p>
                    </div>
                 </div>

                 <div className="bg-white/5 border border-white/10 rounded-[2rem] p-8 space-y-4">
                    <div className="flex items-center justify-between text-text-muted">
                        <span className="text-[11px] font-black uppercase tracking-widest">PROBABILITY SYNC</span>
                        <Target className="w-4 h-4" />
                    </div>
                    <div className="space-y-1">
                        <span className="text-3xl font-black text-white tabular-nums">{result.stats.winRate.toFixed(1)}%</span>
                        <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest uppercase tracking-widest">
                           WIN RATE ON {result.stats.tradeCount} SAMPLES
                        </p>
                    </div>
                 </div>

                 <div className="bg-white/5 border border-white/10 rounded-[2rem] p-8 space-y-4">
                    <div className="flex items-center justify-between text-text-muted">
                        <span className="text-[11px] font-black uppercase tracking-widest">EDGE MEASUREMENT</span>
                        <Zap className="w-4 h-4 text-purple-400" />
                    </div>
                    <div className="space-y-1">
                        <span className="text-3xl font-black text-white tabular-nums">{result.stats.profitFactor.toFixed(2)}</span>
                        <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest">PROFIT FACTOR RATIO</p>
                    </div>
                 </div>

                 <div className="bg-white/5 border border-white/10 rounded-[2rem] p-8 space-y-4">
                    <div className="flex items-center justify-between text-text-muted">
                        <span className="text-[11px] font-black uppercase tracking-widest">MAX EXPOSURE DROPOUT</span>
                        <TrendingDown className="w-4 h-4 text-red-400" />
                    </div>
                    <div className="space-y-1">
                        <span className="text-3xl font-black text-red-500 tabular-nums">-{result.stats.maxDrawdown.toFixed(2)}%</span>
                        <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest">MAX DRAWDOWN RECORDED</p>
                    </div>
                 </div>
              </div>

              {/* Visualization Node */}
              <div className="space-y-4">
                 <div className="flex items-center justify-between">
                    <h4 className="text-[11px] font-black text-white uppercase tracking-[4px] ml-2">SIMULATED EXECUTION STREAM</h4>
                    <div className="flex items-center gap-4 text-[9px] font-black uppercase tracking-widest">
                       <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-[#10b981]" />
                          <span className="text-[#10b981]/60">BUY SIGNAL</span>
                       </div>
                       <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-[#ef4444]" />
                          <span className="text-[#ef4444]/60">SELL SIGNAL</span>
                       </div>
                    </div>
                 </div>
                 <ChartView data={result.equityCurve as any} markers={chartMarkers} height={500} />
              </div>

              {/* Trade Log */}
              <div className="bg-white/5 border border-white/10 rounded-[2rem] overflow-hidden">
                 <div className="p-6 border-b border-white/5 flex items-center justify-between">
                    <h4 className="text-[11px] font-black text-white uppercase tracking-[4px]">EXECUTION HISTORY</h4>
                    <span className="text-[9px] font-black text-text-muted uppercase tracking-widest">{result.trades.length} SAMPLES CAPTURED</span>
                 </div>
                 <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                       <thead>
                          <tr className="bg-black/40">
                             <th className="p-6 text-[10px] font-black text-text-muted uppercase tracking-widest">NODE / SIDE</th>
                             <th className="p-6 text-[10px] font-black text-text-muted uppercase tracking-widest">ENTRY / EXIT</th>
                             <th className="p-6 text-[10px] font-black text-text-muted uppercase tracking-widest">PRICING</th>
                             <th className="p-6 text-[10px] font-black text-text-muted uppercase tracking-widest">PROTOCOL GAIN</th>
                          </tr>
                       </thead>
                       <tbody className="divide-y divide-white/5">
                          {result.trades.slice().reverse().map((t, i) => (
                             <tr key={i} className="hover:bg-white/[0.02] transition-colors group">
                                <td className="p-6">
                                   <div className="flex items-center gap-4">
                                      <div className={cn(
                                        "w-8 h-8 rounded-lg flex items-center justify-center text-[10px] font-black pnl-shadow",
                                        t.side === 'buy' ? "bg-accent/10 text-accent border border-accent/20" : "bg-red-500/10 text-red-500 border border-red-500/20"
                                      )}>
                                         {t.side.substring(0, 1).toUpperCase()}
                                      </div>
                                      <div className="flex flex-col">
                                         <span className="text-xs font-black text-white uppercase tracking-tighter">BACKTEST_NODE</span>
                                         <span className="text-[9px] font-bold text-text-muted uppercase tracking-widest">{t.side === 'buy' ? 'LONG' : 'SHORT'}</span>
                                      </div>
                                   </div>
                                </td>
                                <td className="p-6">
                                   <div className="space-y-1 font-mono">
                                      <p className="text-[10px] font-bold text-white">{new Date(t.entryTime).toLocaleString()}</p>
                                      <p className="text-[10px] font-bold text-text-muted opacity-40">{new Date(t.exitTime).toLocaleString()}</p>
                                   </div>
                                </td>
                                <td className="p-6">
                                   <div className="space-y-1 font-mono">
                                      <p className="text-[11px] font-black text-white">{t.entryPrice.toFixed(5)}</p>
                                      <p className="text-[11px] font-black text-text-muted">{t.exitPrice.toFixed(5)}</p>
                                   </div>
                                </td>
                                <td className="p-6">
                                   <div className="flex flex-col">
                                      <span className={cn(
                                        "text-sm font-black tabular-nums",
                                        t.profit >= 0 ? "text-accent" : "text-red-500"
                                      )}>
                                         {t.profit >= 0 ? '+' : ''}{formatCurrency(t.profit)}
                                      </span>
                                      <span className={cn(
                                        "text-[9px] font-bold uppercase tracking-widest",
                                        t.returnPct >= 0 ? "text-accent/60" : "text-red-500/60"
                                      )}>
                                         {t.returnPct >= 0 ? '+' : ''}{t.returnPct.toFixed(2)}%
                                      </span>
                                   </div>
                                </td>
                             </tr>
                          ))}
                       </tbody>
                    </table>
                 </div>
              </div>
           </div>
         ) : (
           <div className="flex-1 flex flex-col items-center justify-center p-20 gap-8">
              <div className="w-32 h-32 rounded-[3rem] bg-white/[0.02] border border-white/5 flex items-center justify-center relative group">
                 <Zap className="w-14 h-14 text-white/5 group-hover:text-accent group-hover:scale-110 transition-all duration-700" />
                 <div className="absolute inset-0 bg-accent/5 blur-3xl opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              <div className="text-center space-y-3 max-w-md">
                 <h4 className="text-xl font-black text-white uppercase tracking-tight">Strategy Engine Standby</h4>
                 <p className="text-xs font-bold text-text-muted uppercase tracking-[3px] leading-relaxed opacity-60">
                    Configure your execution parameters and historical node above to initiate deep simulation.
                 </p>
              </div>
              {symbols.length === 0 && (
                <div className="p-4 bg-accent/5 border border-accent/20 rounded-2xl flex items-center gap-4">
                   <Settings2 className="w-5 h-5 text-accent" />
                   <p className="text-[10px] font-black text-accent uppercase tracking-widest">Protocol Warning: No Signal Data Found. Import CSV first.</p>
                </div>
              )}
           </div>
         )}
      </div>
    </div>
  );
}
