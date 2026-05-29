import { useState, useMemo, useEffect } from 'react';
import { Trade, Strategy } from '../types';
import EquityChart from './EquityChart';
import { calcProfit } from '../lib/tradeUtils';
import { DollarSign, Clock, Target, TrendingUp, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, Award, PieChart, Activity, Globe, BrainCircuit, Zap, Trash2, Loader2, X } from 'lucide-react';
import { formatCurrency, cn } from '../lib/utils';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';

interface DashboardProps {
  user?: any;
  stats: any;
  trades: Trade[];
  strategies: Strategy[];
  timezone: string;
  onEditTrade: (trade: Trade) => void;
  onDeleteTrade?: (id: string) => Promise<void>;
  aiEnabled?: boolean;
  terminalConfig?: {
    showEquityChart: boolean;
    showRadar: boolean;
    showMarketHours: boolean;
    showAIExtractions?: boolean;
    compactMode: boolean;
  };
}

function MarketSessions({ timezone }: { timezone: string }) {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);

  const sessions = [
    { name: 'Asian', open: 0, close: 9, color: 'bg-blue-500' },
    { name: 'London', open: 8, close: 17, color: 'bg-accent' },
    { name: 'New York', open: 13, close: 22, color: 'bg-purple-500' },
  ];

  const currentHourUTC = now.getUTCHours();

  return (
    <div className="bg-[#0a0a0a] border border-border rounded-2xl p-6 relative overflow-hidden">
      <div className="absolute top-0 right-0 p-4 opacity-[0.02]">
         <Globe className="w-24 h-24 text-accent" />
      </div>
      <div className="flex items-center justify-between mb-6 relative z-10">
         <h2 className="text-[11px] font-black text-white uppercase tracking-[3px] flex items-center gap-2">
            <Globe className="w-3.5 h-3.5 text-accent" />
            Global Context
         </h2>
         <div className="text-[9px] font-black text-text-muted uppercase tracking-widest bg-white/5 px-2 py-0.5 rounded border border-white/5">{timezone}</div>
      </div>
      <div className="space-y-4 relative z-10">
        {sessions.map((s) => {
          const isOpen = currentHourUTC >= s.open && currentHourUTC < s.close;
          return (
            <div key={s.name} className="space-y-2">
              <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-text-muted">
                <span>{s.name} Market</span>
                <span className={cn("flex items-center gap-1.5", isOpen ? "text-accent" : "text-text-muted/40 font-bold")}>
                  {isOpen ? <div className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" /> : <div className="w-1.5 h-1.5 rounded-full bg-white/20" />}
                  {isOpen ? 'ACTIVE' : 'DORMANT'}
                </span>
              </div>
              <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                <div 
                  className={cn("h-full transition-all duration-1000", isOpen ? s.color : "bg-white/5")} 
                  style={{ width: isOpen ? '100%' : '0%' }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Dashboard({ 
  user,
  stats, 
  trades, 
  strategies, 
  timezone, 
  onEditTrade, 
  onDeleteTrade,
  aiEnabled = true,
  terminalConfig = {
    showEquityChart: true,
    showRadar: true,
    showAIExtractions: true,
    showMarketHours: true,
    compactMode: false
  }
}: DashboardProps) {
  const [timeframe, setTimeframe] = useState('1W');
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedDayTrades, setSelectedDayTrades] = useState<{date: string, trades: Trade[]} | null>(null);

  const { closedTrades, openTrades } = useMemo(() => {
    return {
      closedTrades: trades.filter(t => t.status === 'Closed'),
      openTrades: trades.filter(t => t.status === 'Open')
    };
  }, [trades]);

  const timeframeTrades = useMemo(() => {
    const now = new Date();
    return trades.filter(t => {
      // Use exitDate if closed, entryDate if open for filtering
      const dateToUse = t.exitDate ? new Date(t.exitDate) : new Date(t.entryDate);
      if (timeframe === '1D') return isSameDay(dateToUse, now);
      if (timeframe === '1W') return dateToUse >= new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      if (timeframe === '1M') return dateToUse >= subMonths(now, 1);
      if (timeframe === '3M') return dateToUse >= subMonths(now, 3);
      return true; // ALL
    }).sort((a, b) => {
      const dateA = new Date(a.exitDate || a.entryDate).getTime();
      const dateB = new Date(b.exitDate || b.entryDate).getTime();
      return dateA - dateB;
    });
  }, [trades, timeframe]);

  const timeframeStats = useMemo(() => {
    const pnl = timeframeTrades.reduce((acc, t) => {
      if (t.status === 'Closed' && typeof t.pnl === 'number') return acc + t.pnl;
      if (t.entryPrice !== undefined && t.exitPrice !== undefined && t.exitPrice !== null) {
        const side = t.type === 'Long' ? 'buy' : 'sell';
        try {
          return acc + calcProfit(side, Number(t.entryPrice), Number(t.exitPrice), Number(t.quantity || 0), t.symbol || '');
        } catch (e) {
          return acc;
        }
      }
      return acc;
    }, 0);
    // Use user metadata starting balance if available, fallback to 1000
    const baseAccount = Number(user?.user_metadata?.starting_balance) || 1000;
    const growth = timeframeTrades.length > 0 ? (pnl / baseAccount) * 100 : 0; 
    
    // Calculate Win Rate for timeframe
    const closed = timeframeTrades.filter(t => t.status === 'Closed');
    const winRate = closed.length > 0 
      ? Math.round((closed.filter(t => (t.pnl || 0) > 0).length / closed.length) * 100) 
      : 0;

    return { pnl, growth, winRate };
  }, [timeframeTrades]);

  // Base account (starting balance) used for growth math. The chart itself tracks P&L
  // so its tooltip matches the selected timeframe result.
  const baseAccount = Number(user?.user_metadata?.starting_balance) || 1000;

  const chartData = useMemo(() => {
    let runningPnl = 0;
    const history = timeframeTrades.map(t => {
      let pnl = 0;
      if (t.status === 'Closed' && typeof t.pnl === 'number') {
        pnl = t.pnl;
      } else if (t.entryPrice !== undefined && t.exitPrice !== undefined && t.exitPrice !== null) {
        try {
          const side = t.type === 'Long' ? 'buy' : 'sell';
          pnl = calcProfit(side, Number(t.entryPrice), Number(t.exitPrice), Number(t.quantity || 0), t.symbol || '');
        } catch (e) {
          pnl = 0;
        }
      }

      runningPnl += pnl;
      return {
        date: formatInTimeZone(new Date(t.exitDate || t.entryDate), timezone, 'MMM d'),
        value: Number(runningPnl.toFixed(2))
      };
    });

    if (history.length === 0) {
      if (trades.length > 0) {
        return [
          { date: 'Initial', value: 0 },
          { date: formatInTimeZone(new Date(), timezone, 'MMM d'), value: 0 }
        ];
      }
      return [{ date: 'No Data', value: 0 }];
    }

    // Ensure at least two points
    if (history.length === 1) {
       return [{ date: 'Launch', value: 0 }, ...history];
    }

    return history;
  }, [timeframeTrades, trades, timezone]);

  const strategyStats = useMemo(() => {
    return strategies.map(strat => {
      const relatedTrades = trades.filter(t => t.strategyId === strat.id);
      const closedTrades = relatedTrades.filter(t => t.status === 'Closed');
      const openTradesCount = relatedTrades.filter(t => t.status === 'Open').length;
      
      const totalPnl = closedTrades.reduce((acc, t) => acc + (t.pnl || 0), 0);
      const winCount = closedTrades.filter(t => (t.pnl || 0) > 0).length;
      const winRate = closedTrades.length > 0 ? Math.round((winCount / closedTrades.length) * 100) : 0;
      
      const totalWin = closedTrades.filter(t => (t.pnl || 0) > 0).reduce((acc, t) => acc + (t.pnl || 0), 0);
      const totalLoss = Math.abs(closedTrades.filter(t => (t.pnl || 0) < 0).reduce((acc, t) => acc + (t.pnl || 0), 0));
      const profitFactor = totalLoss === 0 ? (totalWin > 0 ? 10 : 0) : Number((totalWin / totalLoss).toFixed(2));

      return {
        ...strat,
        totalPnl,
        winRate,
        profitFactor,
        tradeCount: relatedTrades.length,
        openTradesCount
      };
    }).sort((a, b) => b.totalPnl - a.totalPnl);
  }, [trades, strategies]);

  const recentTrades = trades.slice(0, 3);
  
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  
  const handleDeleteTrade = async (id: string) => {
    if (!onDeleteTrade) return;
    if (!confirm('ARCHIVE PURGE: Remove execution from local and cloud node?')) return;
    
    setDeletingId(id);
    try {
      await onDeleteTrade(id);
    } catch (error) {
      console.error("Purge failure:", error);
    } finally {
      setDeletingId(null);
    }
  };

  const handleDayClick = (daysDate: Date) => {
    const dateKey = format(daysDate, 'yyyy-MM-dd');
    const dayTrades = trades.filter(t => {
      const entryKey = formatInTimeZone(new Date(t.entryDate), timezone, 'yyyy-MM-dd');
      const exitKey = t.exitDate ? formatInTimeZone(new Date(t.exitDate), timezone, 'yyyy-MM-dd') : null;
      return entryKey === dateKey || exitKey === dateKey;
    });

    if (dayTrades.length > 0) {
      setSelectedDayTrades({ date: format(daysDate, 'MMMM d, yyyy'), trades: dayTrades });
    }
  };

  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

  const monthlyPnlTotal = useMemo(() => {
    return trades.filter(t => t.exitDate && isSameMonth(new Date(t.exitDate), currentMonth))
      .reduce((acc, t) => acc + (t.pnl || 0), 0);
  }, [trades, currentMonth]);

  // Calculate Daily P&L and Activity
  const dailyPnL = useMemo(() => {
    const map: { [key: string]: number } = {};
    trades.forEach(t => {
      const dateToUse = t.exitDate || t.entryDate;
      if (dateToUse) {
        // Format the date into the selected timezone to get the correct YYYY-MM-DD for that zone
        const dateKey = formatInTimeZone(new Date(dateToUse), timezone, 'yyyy-MM-dd');
        
        if (t.status === 'Closed' && t.pnl !== undefined) {
          map[dateKey] = (map[dateKey] || 0) + t.pnl;
        } else if (!map[dateKey]) {
          map[dateKey] = 0;
        }
      }
    });
    return map;
  }, [trades, timezone]);

  const hasActivityOnDay = useMemo(() => {
    const set = new Set<string>();
    trades.forEach(t => {
      const dateToUse = t.exitDate || t.entryDate;
      if (dateToUse) {
        const dateKey = formatInTimeZone(new Date(dateToUse), timezone, 'yyyy-MM-dd');
        set.add(dateKey);
      }
    });
    return set;
  }, [trades, timezone]);

  // Group days into weeks for calendar
  const weeks = useMemo(() => {
    const calendarWeeks: any[][] = [];
    let currentWeek: any[] = [];
    
    // Padding for first week (Monday start)
    const firstDayOfMonth = monthStart.getDay();
    const padding = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1;
    
    for (let i = 0; i < padding; i++) {
      currentWeek.push(null);
    }
    
    days.forEach(day => {
      currentWeek.push(day);
      if (currentWeek.length === 7) {
        calendarWeeks.push(currentWeek);
        currentWeek = [];
      }
    });
    
    if (currentWeek.length > 0) {
      while (currentWeek.length < 7) currentWeek.push(null);
      calendarWeeks.push(currentWeek);
    }
    
    return calendarWeeks;
  }, [days, monthStart]);

  if (trades.length === 0 && !stats.totalPnl) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-16 h-16 rounded-[2rem] bg-accent/5 flex items-center justify-center overflow-hidden relative group">
           <Activity className="w-8 h-8 text-accent animate-pulse" />
        </div>
        <div className="space-y-1 text-center">
          <h3 className="text-[12px] font-black text-white uppercase tracking-[3px]">Initializing Terminal</h3>
          <p className="text-[9px] font-bold text-white/30 uppercase tracking-widest">Compiling historical sequences...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn(
      "space-y-6 animate-in fade-in duration-700 max-h-screen overflow-y-auto custom-scrollbar pr-2", 
      terminalConfig.compactMode && "gap-4 space-y-4"
    )}>
      {/* Selected Day Trades Modal */}
      {selectedDayTrades && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/80 backdrop-blur-md" onClick={() => setSelectedDayTrades(null)} />
          <div className="relative bg-[#0a0a0a] border border-border w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-white/5 flex items-center justify-between">
              <div>
                <h3 className="text-[14px] font-black text-white uppercase tracking-widest">{selectedDayTrades.date}</h3>
                <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest mt-1">Intelligence Report: {selectedDayTrades.trades.length} Signals Detected</p>
              </div>
              <button onClick={() => setSelectedDayTrades(null)} className="p-2 hover:bg-white/5 rounded-xl transition-all">
                <X className="w-5 h-5 text-text-muted" />
              </button>
            </div>
            <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto custom-scrollbar">
              {selectedDayTrades.trades.map((t, idx) => (
                <div 
                  key={t.id} 
                  onClick={() => {
                    onEditTrade(t);
                    setSelectedDayTrades(null);
                  }}
                  className="p-4 bg-white/5 border border-white/5 rounded-2xl hover:border-accent/40 cursor-pointer transition-all group"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <span className={cn(
                        "px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest",
                        t.type === 'Long' ? "bg-accent/10 text-accent border border-accent/20" : "bg-accent-alt/10 text-accent-alt border border-accent-alt/20"
                      )}>
                        {t.type}
                      </span>
                      <span className="text-[13px] font-black text-white uppercase tracking-tight">{t.symbol}</span>
                    </div>
                    <div className={cn("text-[13px] font-black tabular-nums", (t.pnl || 0) >= 0 ? "text-accent" : "text-accent-alt")}>
                      {formatCurrency(t.pnl || 0)}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-[8px] font-black text-text-muted uppercase tracking-widest mb-1">Execution Entry</div>
                      <div className="text-[11px] font-black text-white">{t.entryPrice}</div>
                    </div>
                    <div>
                      <div className="text-[8px] font-black text-text-muted uppercase tracking-widest mb-1">Status</div>
                      <div className="text-[11px] font-black text-white uppercase tracking-widest">{t.status}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="p-6 bg-white/[0.02] border-t border-white/5 flex justify-end">
              <button 
                onClick={() => setSelectedDayTrades(null)}
                className="px-6 py-2 bg-white/10 text-white rounded-xl text-[11px] font-black uppercase tracking-widest hover:bg-white/20 transition-all"
              >
                CLOSE TERMINAL
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Stats Grid */}
      <div className={cn("grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6", terminalConfig.compactMode && "gap-4")}>
        <div className="bg-[#0a0a0a] border border-border p-6 rounded-2xl relative overflow-hidden group shadow-2xl">
           <div className="absolute top-0 right-0 w-24 h-24 bg-accent/5 rounded-full -mr-12 -mt-12 blur-2xl" />
           <div className="w-10 h-10 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center mb-4 transition-transform group-hover:scale-110">
              <Activity className="w-5 h-5 text-accent" />
           </div>
           <span className="text-[10px] font-black text-text-muted uppercase tracking-[3px] block mb-1">Timeframe Result</span>
           <div className="flex items-center gap-3">
              <div className={cn("text-2xl font-black tracking-tighter tabular-nums", timeframeStats.pnl >= 0 ? "text-accent" : "text-accent-alt")}>
                 {formatCurrency(timeframeStats.pnl)}
              </div>
              <div className={cn(
                "px-2 py-0.5 rounded text-[9px] font-black flex items-center gap-1",
                timeframeStats.growth >= 0 ? "bg-accent/10 text-accent border border-accent/20" : "bg-accent-alt/10 text-accent-alt border border-accent-alt/20"
              )}>
                 {timeframeStats.growth >= 0 ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                 {Math.abs(timeframeStats.growth).toFixed(2)}%
              </div>
           </div>
           <div className="mt-2 text-[9px] font-bold text-text-muted/40 uppercase tracking-widest">
              BASE: {formatCurrency(Number(user?.user_metadata?.starting_balance) || 1000)}
           </div>
        </div>

        <div className="bg-[#0a0a0a] border border-border p-6 rounded-2xl group shadow-2xl relative overflow-hidden">
           <div className="absolute top-0 right-0 w-24 h-24 bg-blue-400/5 rounded-full -mr-12 -mt-12 blur-2xl opacity-50" />
           <div className="w-10 h-10 rounded-xl bg-blue-400/10 border border-blue-400/20 flex items-center justify-center mb-4 transition-transform group-hover:scale-110">
              <Clock className="w-5 h-5 text-blue-400" />
           </div>
           <span className="text-[10px] font-black text-text-muted uppercase tracking-[3px] block mb-1">Unrealized Edge</span>
           <div className={cn("text-2xl font-black tracking-tighter tabular-nums", stats.unrealized >= 0 ? "text-blue-400" : "text-accent-alt")}>
              {formatCurrency(stats.unrealized)}
           </div>
           <div className="mt-2 text-[9px] font-bold text-text-muted/40 uppercase tracking-widest">
              Live Open Positions
           </div>
        </div>

        <div className="bg-[#0a0a0a] border border-border p-6 rounded-2xl group shadow-2xl relative overflow-hidden">
           <div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/5 rounded-full -mr-12 -mt-12 blur-2xl opacity-50" />
           <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center mb-4 transition-transform group-hover:scale-110">
              <TrendingUp className="w-5 h-5 text-purple-500" />
           </div>
           <span className="text-[10px] font-black text-text-muted uppercase tracking-[3px] block mb-1">Win Protocol</span>
           <div className="text-2xl font-black text-white tracking-tighter tabular-nums">{timeframeStats.winRate}%</div>
           <div className="mt-2 text-[9px] font-bold text-text-muted/40 uppercase tracking-widest">
              For {timeframe === 'ALL' ? 'History' : timeframe} Node
           </div>
        </div>

        <div className="bg-[#0a0a0a] border border-border p-6 rounded-2xl group shadow-2xl relative overflow-hidden">
           <div className="absolute top-0 right-0 w-24 h-24 bg-accent/5 rounded-full -mr-12 -mt-12 blur-2xl opacity-50" />
           <div className="w-10 h-10 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center mb-4 transition-transform group-hover:scale-110">
              <Target className="w-5 h-5 text-accent" />
           </div>
           <span className="text-[10px] font-black text-text-muted uppercase tracking-[3px] block mb-1">Relational Delta</span>
           <div className="text-2xl font-black text-white tracking-tighter tabular-nums">
             {(Math.abs(closedTrades.filter(t => (t.pnl || 0) > 0).reduce((acc, curr) => acc + (curr.pnl || 0), 0) / (closedTrades.filter(t => (t.pnl || 0) < 0).reduce((acc, curr) => acc + (curr.pnl || 0), 0) || 1))).toFixed(2)}
           </div>
           <div className="mt-2 text-[9px] font-bold text-text-muted/40 uppercase tracking-widest">
              Profit Factor Analysis
           </div>
        </div>
      </div>

      <div className={cn("grid grid-cols-1 lg:grid-cols-10 gap-6", terminalConfig.compactMode && "gap-4")}>
        {/* Performance Chart */}
        {terminalConfig.showEquityChart && (
          <div className="lg:col-span-6 bg-[#0a0a0a] border border-border rounded-2xl p-8 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/5 rounded-full -mr-32 -mt-32 blur-3xl" />
            
            <div className="flex flex-col sm:flex-row items-center justify-between mb-10 gap-4">
              <div className="flex items-center gap-2 self-start">
                <TrendingUp className="w-4 h-4 text-text-muted" />
                <h2 className="text-[11px] font-black text-text-muted uppercase tracking-[2px]">Performance</h2>
              </div>
              <div className="flex bg-white/10 p-1 rounded-xl border border-white/10 w-full sm:w-auto relative z-10">
                {['1D', '1W', '1M', '3M', 'ALL'].map((p) => (
                  <button 
                    key={p} 
                    onClick={() => setTimeframe(p)}
                    className={cn(
                      "flex-1 sm:flex-initial px-4 py-2 rounded-lg text-[10px] font-black transition-all uppercase tracking-widest cursor-pointer select-none",
                      timeframe === p 
                        ? 'bg-white text-black shadow-[0_0_20px_rgba(255,255,255,0.15)] transform scale-[1.02]' 
                        : 'text-text-muted hover:text-white hover:bg-white/5'
                    )}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-4 mb-4">
              <div className={cn("text-5xl font-black tracking-tighter", timeframeStats.pnl >= 0 ? "text-accent" : "text-accent-alt")}>
                {formatCurrency(timeframeStats.pnl)}
              </div>
              
              <div className="flex flex-col gap-1 mb-1">
                <div className={cn(
                  "px-3 py-1 rounded-full text-[10px] font-black flex items-center gap-1",
                  timeframeStats.pnl >= 0 ? "bg-accent/10 text-accent border border-accent/20" : "bg-accent-alt/10 text-accent-alt border border-accent-alt/20"
                )}>
                  {timeframeStats.pnl >= 0 ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  {Math.abs(timeframeStats.growth).toFixed(1)}% GROWTH
                </div>
                
                <div className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[10px] font-black text-white flex items-center gap-1.5">
                   <Target className="w-3 h-3 text-accent" />
                   {timeframeStats.winRate}% WIN RATE
                </div>
              </div>
            </div>
            
            <div className="h-[400px] mt-4">
              <EquityChart data={chartData} />
            </div>
          </div>
        )}

        {/* Monthly P&L Calendar */}
        <div className={cn(
          "bg-[#0a0a0a] border border-border rounded-2xl p-8",
          terminalConfig.showEquityChart ? "lg:col-span-4" : "lg:col-span-10"
        )}>
          <div className="flex items-center justify-between mb-8">
             <h2 className="text-[11px] font-black text-white uppercase tracking-[2px]">Monthly P&L</h2>
             <div className="text-right">
                <div className="flex items-center gap-2 text-[10px] font-black text-text-muted uppercase tracking-widest">
                   Monthly: 
                   <span className={cn(monthlyPnlTotal >= 0 ? "text-accent" : "text-accent-alt")}>
                      {formatCurrency(monthlyPnlTotal)}
                   </span>
                </div>
                <div className="text-[9px] font-bold text-text-muted/60 uppercase mt-0.5">{format(currentMonth, 'MMMM yyyy')}</div>
             </div>
          </div>
          

          <div className="overflow-x-auto custom-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
            <div className="min-w-[600px] lg:min-w-0">
              <div className="grid grid-cols-8 gap-1 sm:gap-2 mb-4">
                {['M', 'T', 'W', 'T', 'F', 'S', 'S', 'Weekly'].map((d, i) => (
                  <div key={`${d}-${i}`} className="text-center text-[9px] font-black text-text-muted uppercase tracking-tighter py-2 border-b border-white/5">{d}</div>
                ))}
              </div>
              
              <div className="space-y-2">
                {weeks.map((week, weekIdx) => {
                  let weeklyTotal = 0;
                  return (
                    <div key={`week-${weekIdx}`} className="grid grid-cols-8 gap-1 sm:gap-2">
                      {week.map((day, dayIdx) => {
                        if (!day) return <div key={`empty-${weekIdx}-${dayIdx}`} className="aspect-square bg-white/[0.02] border border-white/5 rounded-lg opacity-20"></div>;
                        
                        const dateKey = format(day, 'yyyy-MM-dd');
                        const pnl = dailyPnL[dateKey];
                        const hasActivity = hasActivityOnDay.has(dateKey);
                        if (pnl) weeklyTotal += pnl;

                        return (
                          <div 
                            key={day.toISOString()} 
                            onClick={() => handleDayClick(day)}
                            className={cn(
                              "aspect-square p-1 rounded-xl border flex flex-col items-center justify-center transition-all bg-[#0d0d0d] cursor-pointer hover:scale-105 active:scale-95",
                              hasActivity 
                                ? pnl > 0 
                                  ? 'border-blue-500/20 bg-blue-500/[0.03] shadow-[inset_0_0_12px_rgba(59,130,246,0.05)] hover:border-blue-500/50' 
                                  : pnl < 0
                                    ? 'border-accent-alt/20 bg-accent-alt/[0.03] hover:border-accent-alt/50'
                                    : 'border-blue-400/20 bg-blue-400/[0.02] hover:border-blue-400/50'
                                : 'border-white/5 hover:border-white/10'
                            )}
                          >
                            <span className="text-[7px] font-bold text-text-muted shadow-sm mb-1">{format(day, 'd')}</span>
                            {hasActivity && (
                              <span className={cn("text-[8px] font-black tracking-tighter", 
                                pnl > 0 ? 'text-blue-500' : pnl < 0 ? 'text-accent-alt' : 'text-blue-300'
                              )}>
                                {pnl !== 0 ? formatCurrency(pnl) : 'OPEN'}
                              </span>
                            )}
                          </div>
                        );
                      })}
                      
                      {/* Weekly Column Summary */}
                      <div className={cn(
                        "aspect-square p-1 rounded-xl border flex flex-col items-center justify-center",
                        weeklyTotal > 0 ? "bg-blue-500/10 border-blue-500/40" : weeklyTotal < 0 ? "bg-accent-alt/10 border-accent-alt/40" : "bg-white/5 border-white/10"
                      )}>
                         <div className="text-[7px] font-black text-white/40 uppercase tracking-tighter leading-none mb-1">WEEKLY</div>
                         <div className={cn(
                           "text-[9px] font-black leading-none",
                           weeklyTotal > 0 ? "text-blue-500" : weeklyTotal < 0 ? "text-accent-alt" : "text-white/20"
                         )}>
                            {weeklyTotal !== 0 ? formatCurrency(weeklyTotal) : '$0'}
                         </div>
                         <div className="text-[6px] font-bold text-white/30 uppercase mt-1 tracking-tighter">Traded ...</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
             <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} className="p-2 hover:bg-white/5 rounded-xl border border-white/5 text-text-muted transition-all">
                <ChevronLeft className="w-4 h-4" />
             </button>
             <span className="text-[10px] font-black text-white uppercase tracking-[2px]">{format(currentMonth, 'MMM yyyy')}</span>
             <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} className="p-2 hover:bg-white/5 rounded-xl border border-white/5 text-text-muted transition-all">
                <ChevronRight className="w-4 h-4" />
             </button>
          </div>
        </div>

      <div className={cn("grid grid-cols-1 lg:grid-cols-3 gap-6", terminalConfig.compactMode && "gap-4")}>
        {/* Market Sessions */}
        {terminalConfig.showMarketHours && (
          <div className="lg:col-span-1">
             <MarketSessions timezone={timezone} />
          </div>
        )}

        {/* Execution Stats - Only show if trades exist */}
        {closedTrades.length > 0 ? (
          <div className="bg-[#0a0a0a] border border-border rounded-2xl p-6 lg:col-span-1">
            <h2 className="text-[11px] font-black text-text-muted uppercase tracking-[2px] mb-6">Historical Precision</h2>
            <div className="grid grid-cols-2 gap-4">
               {[
                 { label: 'AVG WIN', value: formatCurrency(closedTrades.filter(t => (t.pnl || 0) > 0).reduce((acc, curr) => acc + (curr.pnl || 0), 0) / (closedTrades.filter(t => (t.pnl || 0) > 0).length || 1)), color: 'text-accent' },
                 { label: 'AVG LOSS', value: formatCurrency(closedTrades.filter(t => (t.pnl || 0) < 0).reduce((acc, curr) => acc + (curr.pnl || 0), 0) / (closedTrades.filter(t => (t.pnl || 0) < 0).length || 1)), color: 'text-accent-alt' },
                 { label: 'BEST TRADE', value: formatCurrency(Math.max(...closedTrades.map(t => t.pnl || 0), 0)), color: 'text-accent' },
                 { label: 'WORST TRADE', value: formatCurrency(Math.min(...closedTrades.map(t => t.pnl || 0), 0)), color: 'text-accent-alt' },
                 { label: 'PROFIT FACTOR', value: (Math.abs(closedTrades.filter(t => (t.pnl || 0) > 0).reduce((acc, curr) => acc + (curr.pnl || 0), 0) / (closedTrades.filter(t => (t.pnl || 0) < 0).reduce((acc, curr) => acc + (curr.pnl || 0), 0) || 1))).toFixed(2), color: 'text-white' },
                 { label: 'SETTLED', value: closedTrades.length.toString(), color: 'text-white' },
               ].map((stat, i) => (
                  <div key={i} className="p-3 rounded-xl bg-white/[0.02] border border-white/5">
                     <div className="text-[8px] font-black text-text-muted mb-1 tracking-widest uppercase">{stat.label}</div>
                     <div className={cn("text-sm font-black tracking-tighter", stat.color)}>{stat.value}</div>
                  </div>
               ))}
            </div>
          </div>
        ) : (
          <div className="bg-[#0a0a0a] border border-border rounded-2xl p-6 lg:col-span-1 flex flex-col items-center justify-center text-center space-y-4">
             <div className="w-12 h-12 rounded-xl bg-accent-alt/5 flex items-center justify-center">
                <Target className="w-6 h-6 text-accent-alt opacity-20" />
             </div>
             <div className="space-y-1">
                <h3 className="text-[10px] font-black text-text uppercase tracking-widest leading-none">Awaiting execution</h3>
                <p className="text-[8px] text-text-muted max-w-[140px] mx-auto uppercase font-bold tracking-tighter">Metrics will populate once trades are logged.</p>
             </div>
          </div>
        )}

        {/* Strategy Efficiency / AI Radar */}
        <div className="lg:col-span-1 space-y-6">
          {/* Recent Activity Mini-List */}
          <div className="bg-[#0a0a0a] border border-border rounded-2xl p-6">
             <div className="flex items-center justify-between mb-6">
                <h3 className="text-[11px] font-black text-white uppercase tracking-widest flex items-center gap-2">
                   <Activity className="w-3.5 h-3.5 text-accent" />
                   Recent Activity
                </h3>
             </div>
             <div className="space-y-3">
                {recentTrades.length > 0 ? (
                  recentTrades.map((t) => (
                    <div key={t.id} className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/5 group transition-all hover:bg-white/[0.04]">
                       <div className="flex items-center gap-3">
                          <div className={cn("w-1.5 h-8 rounded-full", (t.pnl || 0) >= 0 ? "bg-accent" : "bg-accent-alt")} />
                          <div className="flex flex-col">
                             <span className="text-[11px] font-bold text-white uppercase tracking-tight">{t.symbol}</span>
                             <span className="text-[9px] text-text-muted font-bold uppercase">{format(new Date(t.entryDate), 'MMM d, HH:mm')}</span>
                          </div>
                       </div>
                       <div className="flex items-center gap-4">
                          <div className={cn("text-[11px] font-black tabular-nums", (t.pnl || 0) >= 0 ? "text-accent" : "text-accent-alt")}>
                             {formatCurrency(t.pnl || 0)}
                          </div>
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteTrade(t.id);
                            }}
                            disabled={deletingId === t.id}
                            className="p-2 opacity-0 group-hover:opacity-100 hover:bg-accent-alt/10 rounded-lg text-accent-alt transition-all"
                          >
                             {deletingId === t.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                          </button>
                       </div>
                    </div>
                  ))
                ) : (
                  <div className="py-8 text-center opacity-20">
                     <p className="text-[9px] font-black uppercase tracking-widest">No Recent Sequences</p>
                  </div>
                )}
             </div>
          </div>

          {terminalConfig.showRadar ? (
            <div className="bg-[#0a0a0a] border border-border rounded-2xl p-6 relative overflow-hidden group min-h-[220px]">
               <div className="absolute top-0 right-0 p-4 opacity-[0.03] group-hover:opacity-[0.05] transition-opacity">
                 <BrainCircuit className="w-24 h-24 rotate-12 text-accent" />
               </div>
               <div className="flex items-center justify-between mb-4 relative z-10">
                  <h3 className="text-[11px] font-black text-white uppercase tracking-widest flex items-center gap-2">
                     <PieChart className="w-3.5 h-3.5 text-accent" />
                     Strategic Edge
                  </h3>
                  <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-accent/10 border border-accent/20">
                     <div className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                     <span className="text-[8px] font-black text-accent uppercase tracking-widest">Live AI Briefing</span>
                  </div>
               </div>
               
               <div className="space-y-4 relative z-10">
                  {strategyStats.length > 0 ? (
                    strategyStats.slice(0, 2).map((strat) => (
                      <div key={strat.id} className="space-y-2">
                        <div className="flex justify-between items-center text-[10px] font-black uppercase">
                          <span className="text-white tracking-tight truncate max-w-[140px]">{strat.name}</span>
                          <span className={cn(strat.winRate > 50 ? "text-accent" : "text-accent-alt")}>{strat.winRate}% WIN</span>
                        </div>
                        <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                          <div className={cn("h-full", strat.winRate > 50 ? "bg-accent" : "bg-accent-alt")} style={{ width: `${strat.winRate}%` }} />
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-[10px] text-text-muted uppercase font-black tracking-widest leading-relaxed py-4 italic opacity-40">Awaiting strategic deployments...</p>
                  )}

                  <div className="pt-4 border-t border-white/5">
                    <p className="text-[9px] text-text-muted leading-relaxed font-medium line-clamp-3 uppercase tracking-tighter">
                       AI RECON: Volatility clusters detected in JPY crosses. Strategic briefing available in Market Terminal.
                    </p>
                  </div>
               </div>
            </div>
          ) : (
             <div className="bg-[#0a0a0a] border border-border rounded-2xl p-6 flex flex-col min-h-[220px]">
               <h2 className="text-[11px] font-black text-text-muted uppercase tracking-wider flex items-center gap-2 mb-6">
                  <PieChart className="w-3.5 h-3.5 text-accent" />
                  Strategy Efficiency
               </h2>
               <div className="flex-1 space-y-4">
                  {strategyStats.length > 0 ? (
                    strategyStats.slice(0, 2).map((strat) => (
                      <div key={strat.id} className="p-3 rounded-xl bg-white/[0.02] border border-white/5 group hover:border-accent/30 transition-all">
                         <div className="flex items-center justify-between mb-2">
                            <span className="text-[11px] font-bold text-text uppercase tracking-tight truncate max-w-[120px]">{strat.name}</span>
                            <span className={cn("text-[10px] font-black", (strat.totalPnl || 0) >= 0 ? "text-accent" : "text-accent-alt")}>
                               {formatCurrency(strat.totalPnl || 0)}
                            </span>
                         </div>
                         <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                            <div className={cn("h-full", (strat.winRate || 0) > 50 ? "bg-accent" : "bg-accent-alt")} style={{ width: `${strat.winRate}%` }} />
                         </div>
                      </div>
                    ))
                  ) : (
                    <div className="flex flex-col items-center justify-center py-6 space-y-4 text-center opacity-30">
                       <Activity className="w-6 h-6" />
                       <p className="text-[8px] font-black uppercase tracking-widest">No Strategy Data</p>
                    </div>
                  )}
               </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
