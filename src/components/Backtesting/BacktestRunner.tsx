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
import ChartView from './ChartView';
import BacktestAnalytics from '../BacktestAnalytics';

export default function BacktestRunner({ user }: { user: any }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<BacktestResult | null>(null);
  const [symbols, setSymbols] = useState<string[]>([]);
  const [historicalCandles, setHistoricalCandles] = useState<Candle[]>([]);
  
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

      setHistoricalCandles(candles);

      const simulationResult = runBacktest(candles, params);
      setResult(simulationResult);

      // Save backtest record to Supabase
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

      // Save trades if existing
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
            profit: t.profit,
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
      color: t.side === 'buy' ? '#00b3a4' : '#ff4d4d',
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
      <div className="p-6 border-b border-white/5 bg-white/[0.01] grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4 relative z-10">
         <div className="space-y-1">
            <label className="text-[10px] font-black text-white/50 uppercase tracking-[2px] ml-1">Asset Node</label>
            <select 
              value={params.symbol}
              onChange={e => setParams({...params, symbol: e.target.value})}
              className="w-full bg-black/60 border border-white/10 rounded-xl p-3 text-xs font-bold text-white outline-none focus:border-accent/50 transition-all"
            >
               {symbols.length === 0 && <option value="">NO DATA NODES</option>}
               {symbols.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
         </div>

         <div className="space-y-1">
            <label className="text-[10px] font-black text-white/50 uppercase tracking-[2px] ml-1">Interval</label>
            <select 
              value={params.timeframe}
              onChange={e => setParams({...params, timeframe: e.target.value})}
              className="w-full bg-black/60 border border-white/10 rounded-xl p-3 text-xs font-bold text-white outline-none focus:border-accent/50 transition-all"
            >
               {['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1'].map(tf => <option key={tf} value={tf}>{tf}</option>)}
            </select>
         </div>

         <div className="space-y-1">
            <label className="text-[10px] font-black text-white/50 uppercase tracking-[2px] ml-1">Capital Unit</label>
            <input 
              type="number" 
              value={params.startingBalance}
              onChange={e => setParams({...params, startingBalance: Number(e.target.value)})}
              className="w-full bg-black/60 border border-white/10 rounded-xl p-3 text-xs font-bold text-white outline-none focus:border-accent/50 transition-all"
            />
         </div>

         <div className="space-y-1">
            <label className="text-[10px] font-black text-white/50 uppercase tracking-[2px] ml-1">Risk Exposure %</label>
            <input 
              type="number" 
              value={params.riskPerTradePct}
              onChange={e => setParams({...params, riskPerTradePct: Number(e.target.value)})}
              className="w-full bg-black/60 border border-white/10 rounded-xl p-3 text-xs font-bold text-white outline-none focus:border-accent/50 transition-all"
            />
         </div>

         <div className="space-y-1">
            <label className="text-[10px] font-black text-white/50 uppercase tracking-[2px] ml-1">Fast / Slow MA</label>
            <div className="flex gap-2">
               <input 
                 type="number" 
                 value={params.fastPeriod} 
                 onChange={e => setParams({...params, fastPeriod: Number(e.target.value)})}
                 className="w-1/2 bg-black/60 border border-white/10 rounded-xl p-3 text-xs font-bold text-white outline-none focus:border-accent/50 text-center"
               />
               <input 
                 type="number" 
                 value={params.slowPeriod}
                 onChange={e => setParams({...params, slowPeriod: Number(e.target.value)})}
                 className="w-1/2 bg-black/60 border border-white/10 rounded-xl p-3 text-xs font-bold text-white outline-none focus:border-accent/50 text-center"
               />
            </div>
         </div>

         <div className="flex items-end">
            <button 
              onClick={handleRun}
              disabled={loading || !params.symbol}
              className="w-full py-3 bg-[#00b3a4] text-black rounded-xl text-xs font-black uppercase tracking-[2px] shadow-lg shadow-[#00b3a4]/10 hover:bg-[#00e5cf] hover:scale-[1.01] active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-40"
            >
               {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
               INITIATE SEQUENCE
            </button>
         </div>
      </div>

      {/* Main Simulation Stage */}
      <div className="flex-1 min-h-0 p-6 flex flex-col gap-6 overflow-y-auto">
         {result ? (
           <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              {/* Performance Metrics Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                 <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-6 space-y-2 backdrop-blur-sm">
                    <div className="flex items-center justify-between text-white/40">
                        <span className="text-[10px] font-bold uppercase tracking-wider">NET PERFORMANCE</span>
                        <TrendingUp className="w-4 h-4" />
                    </div>
                    <div className="space-y-0.5">
                        <span className={cn(
                          "text-2xl font-black tabular-nums tracking-tight",
                          result.stats.totalNetProfit >= 0 ? "text-[#00b3a4]" : "text-[#ff4d4d]"
                        )}>
                           {result.stats.totalNetProfit >= 0 ? '+' : ''}{formatCurrency(result.stats.totalNetProfit)}
                        </span>
                        <p className={cn(
                          "text-[10px] font-bold tracking-wide",
                          result.stats.returnPct >= 0 ? "text-[#00b3a4]/70" : "text-[#ff4d4d]/70"
                        )}>
                           {result.stats.returnPct >= 0 ? '+' : ''}{result.stats.returnPct.toFixed(2)}% ROI
                        </p>
                    </div>
                 </div>

                 <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-6 space-y-2 backdrop-blur-sm">
                    <div className="flex items-center justify-between text-white/40">
                        <span className="text-[10px] font-bold uppercase tracking-wider">PROBABILITY SYNC</span>
                        <Target className="w-4 h-4" />
                    </div>
                    <div className="space-y-0.5">
                        <span className="text-2xl font-black text-white tabular-nums tracking-tight">{result.stats.winRate.toFixed(1)}%</span>
                        <p className="text-[10px] font-bold text-white/40 uppercase tracking-wider">
                           WIN RATE ON {result.stats.tradeCount} TRADES
                        </p>
                    </div>
                 </div>

                 <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-6 space-y-2 backdrop-blur-sm">
                    <div className="flex items-center justify-between text-white/40">
                        <span className="text-[10px] font-bold uppercase tracking-wider">PROFIT FACTOR</span>
                        <Zap className="w-4 h-4 text-purple-400" />
                    </div>
                    <div className="space-y-0.5">
                        <span className="text-2xl font-black text-white tabular-nums tracking-tight">{result.stats.profitFactor.toFixed(2)}</span>
                        <p className="text-[10px] font-bold text-white/40 uppercase tracking-wider">GROSS GAIN/LOSS RATIO</p>
                    </div>
                 </div>

                 <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-6 space-y-2 backdrop-blur-sm">
                    <div className="flex items-center justify-between text-white/40">
                        <span className="text-[10px] font-bold uppercase tracking-wider">MAX DRAWDOWN</span>
                        <TrendingDown className="w-4 h-4 text-[#ff4d4d]" />
                    </div>
                    <div className="space-y-0.5">
                        <span className="text-2xl font-black text-[#ff4d4d] tabular-nums tracking-tight">-{result.stats.maxDrawdown.toFixed(2)}%</span>
                        <p className="text-[10px] font-bold text-white/40 uppercase tracking-wider">PEAK-TO-TROUGH RISK</p>
                    </div>
                 </div>
              </div>

              {/* Visualization Node */}
              <div className="space-y-3">
                 <div className="flex items-center justify-between px-1">
                    <h4 className="text-[11px] font-black text-white uppercase tracking-[3px]">SIMULATED CANDLESTICK TIMELINE</h4>
                    <div className="flex items-center gap-4 text-[9px] font-black uppercase tracking-wider">
                       <div className="flex items-center gap-1.5">
                          <div className="w-1.5 h-1.5 rounded-full bg-[#00b3a4]" />
                          <span className="text-white/50">LONG SIGNAL</span>
                       </div>
                       <div className="flex items-center gap-1.5">
                          <div className="w-1.5 h-1.5 rounded-full bg-[#ff4d4d]" />
                          <span className="text-white/50">SHORT SIGNAL</span>
                       </div>
                    </div>
                 </div>
                 {/* FIX applied here: data is now historicalCandles instead of equityCurve */}
                 <div className="border border-white/5 rounded-2xl overflow-hidden bg-[#050505]">
                    <ChartView data={historicalCandles} markers={chartMarkers} height={480} />
                 </div>
              </div>

              {/* Backtest Analytics (same look as Performance page) */}
              <div className="mt-6">
                 <BacktestAnalytics trades={result.trades} equityData={result.equityCurve} initialBalance={params.startingBalance} />
              </div>

              {/* Execution Trade History Log */}
              <div className="bg-white/[0.01] border border-white/5 rounded-2xl overflow-hidden">
                 <div className="p-5 border-b border-white/5 flex items-center justify-between bg-white/[0.01]">
                    <h4 className="text-[10px] font-black text-white uppercase tracking-[2px]">EXECUTION HISTORY</h4>
                    <span className="text-[9px] font-bold text-white/40 uppercase tracking-wider">{result.trades.length} SAMPLES CAPTURED</span>
                 </div>
                 <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                       <thead>
                          <tr className="bg-black/30 border-b border-white/5">
                             <th className="p-4 text-[10px] font-bold text-white/40 uppercase tracking-wider">SIDE</th>
                             <th className="p-4 text-[10px] font-bold text-white/40 uppercase tracking-wider">TIMESTAMP TIMELINE</th>
                             <th className="p-4 text-[10px] font-bold text-white/40 uppercase tracking-wider">PRICING ENTRY / EXIT</th>
                             <th className="p-4 text-[10px] font-bold text-white/40 uppercase tracking-wider text-right">RETURN GROSS GAIN</th>
                          </tr>
                       </thead>
                       <tbody className="divide-y divide-white/5 font-mono text-xs">
                          {result.trades.slice().reverse().map((t, i) => (
                             <tr key={i} className="hover:bg-white/[0.01] transition-colors">
                                <td className="p-4">
                                   <span className={cn(
                                     "px-2 py-0.5 rounded text-[10px] font-bold tracking-wider",
                                     t.side === 'buy' ? "bg-[#00b3a4]/10 text-[#00b3a4]" : "bg-[#ff4d4d]/10 text-[#ff4d4d]"
                                   )}>
                                      {t.side.toUpperCase()}
                                   </span>
                                </td>
                                <td className="p-4 space-y-0.5">
                                   <p className="text-white/80">{new Date(t.entryTime).toLocaleString()}</p>
                                   <p className="text-white/30 text-[10px]">{new Date(t.exitTime).toLocaleString()}</p>
                                </td>
                                <td className="p-4 space-y-0.5">
                                   <p className="text-white font-bold">{t.entryPrice.toFixed(5)}</p>
                                   <p className="text-white/40">{t.exitPrice.toFixed(5)}</p>
                                </td>
                                <td className="p-4 text-right space-y-0.5">
                                   <p className={cn("font-bold", t.profit >= 0 ? "text-[#00b3a4]" : "text-[#ff4d4d]")}>
                                      {t.profit >= 0 ? '+' : ''}{formatCurrency(t.profit)}
                                   </p>
                                   <p className={cn("text-[10px]", t.returnPct >= 0 ? "text-[#00b3a4]/60" : "text-[#ff4d4d]/60")}>
                                      {t.returnPct >= 0 ? '+' : ''}{t.returnPct.toFixed(2)}%
                                   </p>
                                </td>
                             </tr>
                          ))}
                       </tbody>
                    </table>
                 </div>
              </div>
           </div>
         ) : (
           <div className="flex-1 flex flex-col items-center justify-center p-16 gap-4">
              <div className="w-20 h-20 rounded-2xl bg-white/[0.01] border border-white/5 flex items-center justify-center relative group">
                 <Zap className="w-8 h-8 text-white/20 group-hover:text-[#00b3a4] transition-all duration-500" />
              </div>
              <div className="text-center space-y-1 max-w-sm">
                 <h4 className="text-sm font-bold text-white uppercase tracking-wider">Strategy Engine Standby</h4>
                 <p className="text-xs text-white/40 leading-relaxed uppercase tracking-wide">
                    Configure your execution parameters and historical node parameters above to launch operations.
                 </p>
              </div>
           </div>
         )}
      </div>
    </div>
  );
}