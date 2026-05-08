import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trade, ViewType, Strategy } from '../types';
import TradeAnalysisView from './TradeAnalysisView';
import AIReport from './AIReport';
import EquityChart from './EquityChart';
import { 
  TrendingUp, 
  BarChart2, 
  PieChart, 
  Activity, 
  DollarSign, 
  Target, 
  Clock, 
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Search,
  Coins,
  Globe,
  Zap,
  LayoutGrid,
  ChevronUp,
  RotateCcw,
  Bot,
  Lock,
  Sparkles
} from 'lucide-react';
import { cn, formatCurrency } from '../lib/utils';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, subMonths, addMonths, subDays } from 'date-fns';
import { toZonedTime } from 'date-fns-tz';

interface AnalysisViewProps {
  trades: Trade[];
  strategies?: Strategy[];
  timezone: string;
  view?: ViewType;
  user?: any;
  onUpdateTrade?: (trade: any) => Promise<void>;
  onDeleteTrade?: (id: string) => Promise<void>;
  aiEnabled?: boolean;
}

export default function AnalysisView({ trades, strategies = [], timezone, view, user, onUpdateTrade, onDeleteTrade, aiEnabled = true }: AnalysisViewProps) {
  const [activeTab, setActiveTab] = useState<'performance' | 'analysis' | 'ai-report'>('performance');
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<Date | null>(null);
  const [timeframe, setTimeframe] = useState<'1D' | '1W' | '1M' | '3M' | 'ALL'>('ALL');
  
  // Comparison State
  const [isCompareMode, setIsCompareMode] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const filteredTrades = useMemo(() => {
    if (timeframe === 'ALL') return trades;
    const now = new Date();
    let cutoff = new Date();
    if (timeframe === '1D') cutoff = subDays(now, 1);
    if (timeframe === '1W') cutoff = subDays(now, 7);
    if (timeframe === '1M') cutoff = subMonths(now, 1);
    if (timeframe === '3M') cutoff = subMonths(now, 3);
    
    return trades.filter(t => new Date(t.entryDate) >= cutoff);
  }, [trades, timeframe]);

  const selectedDayTrades = useMemo(() => {
    if (!selectedCalendarDate) return [];
    return filteredTrades.filter(t => t.exitDate && isSameDay(toZonedTime(new Date(t.exitDate), timezone), selectedCalendarDate));
  }, [filteredTrades, selectedCalendarDate, timezone]);

  // Update tab when view prop changes (sidebar navigation)
  useEffect(() => {
    if (view === 'Performance') setActiveTab('performance');
    if (view === 'Trade Analysis') setActiveTab('analysis');
    if (view === 'AI Report') setActiveTab('ai-report');
  }, [view]);

  const stats = useMemo(() => {
    const closedTrades = filteredTrades.filter(t => t.exitPrice !== undefined);
    const wins = closedTrades.filter(t => (t.pnl || 0) > 0);
    const losses = closedTrades.filter(t => (t.pnl || 0) <= 0);
    const totalPnl = closedTrades.reduce((acc, t) => acc + (t.pnl || 0), 0);
    const winRate = closedTrades.length > 0 ? (wins.length / closedTrades.length) * 100 : 0;
    
    const grossProfit = wins.reduce((acc, t) => acc + (t.pnl || 0), 0);
    const grossLoss = Math.abs(losses.reduce((acc, t) => acc + (t.pnl || 0), 0));
    const profitFactor = grossLoss !== 0 ? grossProfit / grossLoss : grossProfit.toFixed(2);
    
    // Day trades (trades opened and closed on same day in user's timezone)
    const dayTrades = closedTrades.filter(t => isSameDay(toZonedTime(new Date(t.entryDate), timezone), toZonedTime(new Date(t.exitDate || ''), timezone)));
    const dayTradesPnl = dayTrades.reduce((acc, t) => acc + (t.pnl || 0), 0);

    return {
      totalPnl,
      winRate: winRate.toFixed(1),
      profitFactor: parseFloat(profitFactor.toString()).toFixed(2),
      expectancy: (totalPnl / closedTrades.length || 0).toFixed(2),
      winsCount: wins.length,
      lossesCount: losses.length,
      totalCount: closedTrades.length,
      grossProfit,
      grossLoss,
      dayTradesCount: dayTrades.length,
      dayTradesPnl
    };
  }, [filteredTrades, timezone]); // Fix: stats should depend on filteredTrades to update when timeframe changes

  const performanceMetrics = useMemo(() => {
    const closedTrades = filteredTrades.filter(t => t.exitPrice !== undefined);
    
    // Side Performance
    const longs = closedTrades.filter(t => t.type === 'Long');
    const shorts = closedTrades.filter(t => t.type === 'Short');
    
    const sideStats = {
      long: {
        count: longs.length,
        pnl: longs.reduce((acc, t) => acc + (t.pnl || 0), 0),
        winRate: longs.length > 0 ? (longs.filter(t => (t.pnl || 0) > 0).length / longs.length) * 100 : 0
      },
      short: {
        count: shorts.length,
        pnl: shorts.reduce((acc, t) => acc + (t.pnl || 0), 0),
        winRate: shorts.length > 0 ? (shorts.filter(t => (t.pnl || 0) > 0).length / shorts.length) * 100 : 0
      }
    };

    // Day of Week Performance (Zoned)
    const daysArr = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const pnlByDay = daysArr.map(day => {
      const dayTrades = closedTrades.filter(t => {
        const zonedDate = toZonedTime(new Date(t.entryDate), timezone);
        return format(zonedDate, 'EEE') === day;
      });
      return {
        day,
        pnl: dayTrades.reduce((acc, t) => acc + (t.pnl || 0), 0),
        count: dayTrades.length
      };
    });

    // Top Symbols
    const symbolsMap: { [key: string]: { pnl: number, count: number, wins: number } } = {};
    closedTrades.forEach(t => {
      if (!symbolsMap[t.symbol]) symbolsMap[t.symbol] = { pnl: 0, count: 0, wins: 0 };
      symbolsMap[t.symbol].pnl += (t.pnl || 0);
      symbolsMap[t.symbol].count += 1;
      if ((t.pnl || 0) > 0) symbolsMap[t.symbol].wins += 1;
    });
    const topSymbols = Object.entries(symbolsMap)
      .map(([symbol, data]) => ({ symbol, ...data, winRate: (data.wins / data.count) * 100 }))
      .sort((a, b) => b.pnl - a.pnl)
      .slice(0, 5);

    // Session Performance (Fixed Session Logic based on Zoned Time)
    const getSession = (entryDate: string) => {
      const zonedDate = toZonedTime(new Date(entryDate), timezone);
      const hour = zonedDate.getHours();
      const mins = zonedDate.getMinutes();
      const timeNum = hour + mins / 60;

      // User mentioned India London Open @ 12:30 specifically (usually 7:00 UTC)
      // Standard sessions in local time can vary, but we'll use standard UTC ranges translated to timezone
      if (timezone === 'Asia/Kolkata') {
         // London Open @ 12:30 PM IST (7:00 UTC)
         if (timeNum >= 12.5 && timeNum < 20.5) return 'London';
         if (timeNum >= 18 && timeNum < 2.5) return 'New York'; // Overlap
         if (timeNum >= 5.5 && timeNum < 14.5) return 'Asian';
      }

      // Default UTC-based fallback logic translated to zoned hour
      const utcHour = new Date(entryDate).getUTCHours();
      if (utcHour >= 7 && utcHour < 15) return 'London';
      if (utcHour >= 13 && utcHour < 21) return 'New York';
      return 'Asian';
    };

    const sessionStats = {
      Asian: { pnl: 0, count: 0, wins: 0 },
      London: { pnl: 0, count: 0, wins: 0 },
      'New York': { pnl: 0, count: 0, wins: 0 }
    };

    closedTrades.forEach(t => {
      const session = getSession(t.entryDate) as keyof typeof sessionStats;
      sessionStats[session].pnl += (t.pnl || 0);
      sessionStats[session].count += 1;
      if ((t.pnl || 0) > 0) sessionStats[session].wins += 1;
    });

    return { sideStats, pnlByDay, topSymbols, sessionStats };
  }, [filteredTrades, timezone]);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

  const equityData = useMemo(() => {
    let runningPnl = 0;
    return filteredTrades
      .filter(t => t.exitPrice)
      .sort((a, b) => new Date(a.entryDate).getTime() - new Date(b.entryDate).getTime())
      .map(t => {
        runningPnl += (t.pnl || 0);
        return {
          date: format(new Date(t.entryDate), 'MMM d'),
          value: runningPnl
        };
      });
  }, [filteredTrades]);

  const detailedStats = useMemo(() => {
    const closedTrades = filteredTrades.filter(t => t.exitPrice !== undefined);
    if (closedTrades.length === 0) return [];

    const winners = closedTrades.filter(t => (t.pnl || 0) > 0);
    const losers = closedTrades.filter(t => (t.pnl || 0) < 0);
    const breakevens = closedTrades.filter(t => (t.pnl || 0) === 0);

    const avgWin = winners.length > 0 ? winners.reduce((acc, t) => acc + (t.pnl || 0), 0) / winners.length : 0;
    const avgLoss = losers.length > 0 ? losers.reduce((acc, t) => acc + (t.pnl || 0), 0) / losers.length : 0;
    
    const largestProfit = Math.max(...closedTrades.map(t => t.pnl || 0), 0);
    const largestLoss = Math.min(...closedTrades.map(t => t.pnl || 0), 0);
    
    // Group by Day
    const dayMap: { [key: string]: number } = {};
    closedTrades.forEach(t => {
      const date = format(new Date(t.entryDate), 'yyyy-MM-dd');
      dayMap[date] = (dayMap[date] || 0) + (t.pnl || 0);
    });
    const dayEntries = Object.entries(dayMap).sort((a, b) => a[0].localeCompare(b[0]));
    
    const winningDays = dayEntries.filter(e => e[1] > 0);
    const losingDays = dayEntries.filter(e => e[1] < 0);
    const breakevenDays = dayEntries.filter(e => e[1] === 0);
    
    const avgWinningDayPnl = winningDays.length > 0 ? winningDays.reduce((acc, e) => acc + e[1], 0) / winningDays.length : 0;
    const avgLosingDayPnl = losingDays.length > 0 ? losingDays.reduce((acc, e) => acc + e[1], 0) / losingDays.length : 0;
    
    const largestProfitableDay = Math.max(...dayEntries.map(e => e[1]), 0);
    const largestLosingDay = Math.min(...dayEntries.map(e => e[1]), 0);

    const avgVolume = closedTrades.length / (dayEntries.length || 1);

    // Streaks (Trades)
    let currentStreak = 0;
    let maxWinStreak = 0;
    let maxLossStreak = 0;
    closedTrades.sort((a, b) => new Date(a.entryDate).getTime() - new Date(b.entryDate).getTime()).forEach((t, i) => {
      const pnl = t.pnl || 0;
      if (i === 0) {
        currentStreak = 1;
      } else {
        const lastPnl = closedTrades[i-1].pnl || 0;
        if ((pnl > 0 && lastPnl > 0) || (pnl < 0 && lastPnl < 0)) {
          currentStreak++;
        } else {
          currentStreak = 1;
        }
      }
      if (pnl > 0) maxWinStreak = Math.max(maxWinStreak, currentStreak);
      else if (pnl < 0) maxLossStreak = Math.max(maxLossStreak, currentStreak);
    });

    // Streaks (Days)
    let currentDayStreak = 0;
    let maxWinDayStreak = 0;
    let maxLossDayStreak = 0;
    dayEntries.forEach((e, i) => {
      const pnl = e[1];
      if (i === 0) {
        currentDayStreak = 1;
      } else {
        const lastPnl = dayEntries[i-1][1];
        if ((pnl > 0 && lastPnl > 0) || (pnl < 0 && lastPnl < 0)) {
          currentDayStreak++;
        } else {
          currentDayStreak = 1;
        }
      }
      if (pnl > 0) maxWinDayStreak = Math.max(maxWinDayStreak, currentDayStreak);
      else if (pnl < 0) maxLossDayStreak = Math.max(maxLossDayStreak, currentDayStreak);
    });

    // Hold Times
    const calculateAvgHold = (tradesList: Trade[]) => {
      if (tradesList.length === 0) return '0h 0m';
      const totalMs = tradesList.reduce((acc, t) => {
        if (!t.exitDate) return acc;
        return acc + (new Date(t.exitDate).getTime() - new Date(t.entryDate).getTime());
      }, 0);
      const avgMs = totalMs / tradesList.length;
      const hours = Math.floor(avgMs / 3600000);
      const mins = Math.floor((avgMs % 3600000) / 60000);
      return `${hours}h ${mins}m`;
    };

    // Drawdown
    let peak = 0;
    let maxDD = 0;
    let runningBalance = 0;
    equityData.forEach(d => {
      runningBalance = d.value;
      if (runningBalance > peak) peak = runningBalance;
      const dd = peak - runningBalance;
      if (dd > maxDD) maxDD = dd;
    });
    const maxDDPercent = peak !== 0 ? (maxDD / peak) * 100 : 0;

    return [
      { label: 'Total P&L', value: formatCurrency(stats.totalPnl), color: stats.totalPnl >= 0 ? 'text-accent' : 'text-accent-alt' },
      { label: 'Open trades', value: trades.filter(t => t.status === 'Open').length.toString(), color: 'text-text' },
      { label: 'Average daily volume', value: avgVolume.toFixed(2), color: 'text-text' },
      { label: 'Total trading days', value: dayEntries.length.toString(), color: 'text-text' },
      { label: 'Average winning trade', value: formatCurrency(avgWin), color: 'text-accent' },
      { label: 'Winning days', value: winningDays.length.toString(), color: 'text-accent' },
      { label: 'Average losing trade', value: formatCurrency(avgLoss), color: 'text-accent-alt' },
      { label: 'Losing days', value: losingDays.length.toString(), color: 'text-accent-alt' },
      { label: 'Total number of trades', value: closedTrades.length.toString(), color: 'text-text' },
      { label: 'Breakeven days', value: breakevenDays.length.toString(), color: 'text-text' },
      { label: 'Number of winning trades', value: winners.length.toString(), color: 'text-accent' },
      { label: 'Max consecutive winning days', value: maxWinDayStreak.toString(), color: 'text-accent' },
      { label: 'Number of losing trades', value: losers.length.toString(), color: 'text-accent-alt' },
      { label: 'Max consecutive losing days', value: maxLossDayStreak.toString(), color: 'text-accent-alt' },
      { label: 'Number of break even trades', value: breakevens.length.toString(), color: 'text-text' },
      { label: 'Average daily P&L', value: formatCurrency(dayEntries.length > 0 ? stats.totalPnl / dayEntries.length : 0), color: 'text-blue-400' },
      { label: 'Max consecutive wins', value: maxWinStreak.toString(), color: 'text-accent' },
      { label: 'Average winning day P&L', value: formatCurrency(avgWinningDayPnl), color: 'text-accent' },
      { label: 'Max consecutive losses', value: maxLossStreak.toString(), color: 'text-accent-alt' },
      { label: 'Average losing day P&L', value: formatCurrency(avgLosingDayPnl), color: 'text-accent-alt' },
      { label: 'Total commissions', value: '$0.00', color: 'text-text-muted' },
      { label: 'Largest profitable day', value: formatCurrency(largestProfitableDay), color: 'text-accent' },
      { label: 'Total swap', value: '$0.00', color: 'text-text-muted' },
      { label: 'Largest losing day', value: formatCurrency(largestLosingDay), color: 'text-accent-alt' },
      { label: 'Largest profit', value: formatCurrency(largestProfit), color: 'text-accent' },
      { label: 'Trade expectancy', value: formatCurrency(parseFloat(stats.expectancy)), color: stats.totalPnl >= 0 ? 'text-accent' : 'text-accent-alt' },
      { label: 'Largest loss', value: formatCurrency(largestLoss), color: 'text-accent-alt' },
      { label: 'Max drawdown', value: formatCurrency(-maxDD), color: 'text-accent-alt' },
      { label: 'Avg hold time (All)', value: calculateAvgHold(closedTrades), color: 'text-text' },
      { label: 'Max drawdown %', value: `-${maxDDPercent.toFixed(2)}%`, color: 'text-accent-alt' },
      { label: 'Avg hold time (Winners)', value: calculateAvgHold(winners), color: 'text-accent' },
      { label: 'Avg hold time (Losers)', value: calculateAvgHold(losers), color: 'text-accent-alt' },
    ];
  }, [filteredTrades, stats, equityData]); // Fix: detailedStats should depend on filteredTrades to update correctly

  const monthlyStats = useMemo(() => {
    const closedTrades = filteredTrades.filter(t => t.exitPrice !== undefined);
    const months: { [key: string]: number } = {};
    
    closedTrades.forEach(t => {
      const monthKey = format(new Date(t.entryDate), 'MMM yyyy');
      months[monthKey] = (months[monthKey] || 0) + (t.pnl || 0);
    });

    const monthEntries = Object.entries(months);
    if (monthEntries.length === 0) return { best: null, worst: null, avg: 0 };

    const sorted = [...monthEntries].sort((a, b) => b[1] - a[1]);
    const avg = monthEntries.reduce((acc, [_, v]) => acc + v, 0) / monthEntries.length;

    return {
      best: { month: sorted[0][0], value: sorted[0][1] },
      worst: sorted.length > 1 ? { month: sorted[sorted.length - 1][0], value: sorted[sorted.length - 1][1] } : null,
      avg
    };
  }, [filteredTrades]);

  return (
    <div className="space-y-6 animate-in fade-in duration-700">
      {activeTab !== 'analysis' && (
        <div className="flex items-center justify-between overflow-x-auto pb-2 scrollbar-hide">
          <div className="flex items-center gap-2">
             {activeTab === 'performance' ? (
               <>
                 <LayoutGrid className="w-5 h-5 text-accent" />
                 <h1 className="text-xl font-bold text-text uppercase tracking-tight">Performance Analytics</h1>
               </>
             ) : (
               <>
                 <Search className="w-5 h-5 text-blue-500" />
                 <h1 className="text-xl font-bold text-text uppercase tracking-tight">Execution Analysis</h1>
               </>
             )}
          </div>
          <div className="flex bg-card border border-border rounded-lg p-1 shrink-0">
             {([
               { id: 'performance', label: 'Performance', color: 'accent' },
               { id: 'analysis', label: 'Trade Analysis', color: 'blue' },
               aiEnabled ? { id: 'ai-report', label: 'AI Report', color: 'ai' } : null
             ].filter(Boolean) as any[]).map((tab) => {
               return (
                 <button 
                   key={tab.id}
                   onClick={() => setActiveTab(tab.id as any)}
                   className={cn(
                     "px-6 py-2 rounded text-[11px] font-bold uppercase tracking-widest transition-all whitespace-nowrap",
                     (activeTab as string) === (tab.id as string)
                       ? (tab.color === 'blue' ? "bg-blue-500 text-white" : tab.color === 'ai' ? "bg-ai-accent text-black" : "bg-accent text-black")
                       : "text-text-muted hover:text-text"
                   )}
                 >
                   {tab.label}
                 </button>
               );
             })}
          </div>
        </div>
      )}

      {activeTab === 'performance' ? (
        <div className="space-y-12 pb-12">
            {/* New Performance Header - Like Screenshot 1 */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 pt-4">
               <div className="space-y-4">
                  <div className="flex items-center gap-2 text-text-muted">
                     <TrendingUp className="w-4 h-4" />
                     <span className="text-[10px] font-black uppercase tracking-[3px]">Performance</span>
                  </div>
                  <div className="flex items-center gap-6">
                     <h2 className={cn(
                        "text-6xl font-black tabular-nums tracking-tighter",
                        stats.totalPnl >= 0 ? "text-accent" : "text-accent-alt"
                     )}>
                        {formatCurrency(stats.totalPnl)}
                     </h2>
                     <div className={cn(
                        "px-4 py-1.5 rounded-full flex items-center gap-2 border",
                        stats.totalPnl >= 0 ? "bg-accent/10 border-accent/20 text-accent" : "bg-accent-alt/10 border-accent-alt/20 text-accent-alt"
                     )}>
                        <ChevronUp className={cn("w-4 h-4", stats.totalPnl < 0 && "rotate-180")} />
                        <span className="text-xs font-black">2.4%</span>
                     </div>
                  </div>
               </div>

               <div className="flex bg-[#111] border border-border p-1 rounded-xl shadow-xl">
                  {['1D', '1W', '1M', '3M', 'ALL'].map(tf => (
                    <motion.button 
                      key={tf}
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => setTimeframe(tf as any)}
                      className={cn(
                        "px-5 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all relative z-10",
                        timeframe === tf 
                          ? "text-black" 
                          : "text-text-muted hover:text-white"
                      )}
                    >
                      {timeframe === tf && (
                        <motion.div 
                          layoutId="timeframe-bg"
                          className="absolute inset-0 bg-white rounded-lg -z-10 shadow-[0_0_20px_rgba(255,255,255,0.4)]"
                          transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                        />
                      )}
                      {tf}
                    </motion.button>
                  ))}
               </div>
            </div>

           <div className="bg-card border border-border rounded-3xl p-8 lg:p-12">
              <div className="flex items-center justify-between mb-12">
                 <div className="flex items-center gap-3">
                    <div className="w-2.5 h-2.5 rounded-full bg-accent animate-pulse" />
                    <h3 className="text-[12px] font-black text-white uppercase tracking-[3px]">Live Equity Curve</h3>
                 </div>
                 <div className="flex items-center gap-4">
                    <button onClick={() => window.dispatchEvent(new CustomEvent('reset-chart-zoom'))} className="p-3 bg-[#1a1a1a] border border-border rounded-xl text-text-muted hover:text-white transition-all">
                       <RotateCcw className="w-4 h-4" />
                    </button>
                    <div className="px-5 py-3 bg-[#111] border border-border rounded-xl">
                       <span className="text-[10px] font-black text-text-muted uppercase tracking-[2px]">Drag to Zoom</span>
                    </div>
                 </div>
              </div>
              <div className="h-[450px]">
                 <EquityChart data={equityData} />
              </div>
           </div>

           {/* Metrics Grid */}
           <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {/* Long vs Short */}
               <div className="bg-card border border-border rounded-xl p-8 space-y-6">
                  <div className="flex flex-col">
                     <h3 className="text-[11px] font-bold text-text-muted uppercase tracking-widest flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-accent" />
                        Long vs Short
                     </h3>
                     <span className="text-[10px] text-text-muted uppercase mt-1">Performance by trade direction</span>
                  </div>
                  <div className="space-y-4">
                     {['long', 'short'].map((side) => {
                        const sideData = performanceMetrics.sideStats[side as 'long' | 'short'];
                        return (
                           <div key={side} className="bg-bg/40 border border-border p-5 rounded-xl flex items-center justify-between group hover:border-accent/30 transition-all">
                              <div className="flex items-center gap-4">
                                 <div className={cn(
                                    "w-10 h-10 rounded-lg flex items-center justify-center border",
                                    side === 'long' ? "bg-blue-500/10 border-blue-500/20" : "bg-orange-500/10 border-orange-500/20"
                                 )}>
                                    <TrendingUp className={cn("w-5 h-5", side === 'long' ? "text-blue-500" : "text-orange-500 rotate-180")} />
                                 </div>
                                 <div className="flex flex-col">
                                    <span className="text-sm font-bold text-text capitalize">{side}</span>
                                    <span className="text-[10px] font-bold text-text-muted uppercase">{sideData.count} Trades</span>
                                 </div>
                              </div>
                              <div className="text-right">
                                 <div className={cn("text-sm font-bold tabular-nums", sideData.pnl >= 0 ? "text-accent" : "text-accent-alt")}>
                                    {formatCurrency(sideData.pnl)}
                                 </div>
                                 <span className="text-[10px] font-bold text-text-muted uppercase whitespace-nowrap">{sideData.winRate.toFixed(1)}% Win %</span>
                              </div>
                           </div>
                        );
                     })}
                  </div>
               </div>

                {/* Day Performance */}
                <div className="bg-card border border-border rounded-xl p-8 space-y-6">
                   <div className="flex flex-col">
                      <h3 className="text-[11px] font-bold text-text-muted uppercase tracking-widest flex items-center gap-2">
                         <BarChart2 className="w-4 h-4 text-accent" />
                         Day Performance
                      </h3>
                      <span className="text-[10px] text-text-muted uppercase mt-1">Find your best trading days</span>
                   </div>
                   <div className="space-y-3">
                      {performanceMetrics.pnlByDay.map(({ day, pnl, count }) => {
                         const maxAbsPnl = Math.max(...performanceMetrics.pnlByDay.map(d => Math.abs(d.pnl)), 1);
                         const percentage = (Math.abs(pnl) / maxAbsPnl) * 100;
                         return (
                            <div key={day} className="space-y-1">
                               <div className="flex justify-between text-[10px] font-bold uppercase tracking-tight">
                                  <span className="text-text-muted">{day} ({count} Trades)</span>
                                  <span className={cn(pnl >= 0 ? "text-accent" : "text-accent-alt")}>{formatCurrency(pnl)}</span>
                               </div>
                               <div className="h-1.5 w-full bg-bg rounded-full overflow-hidden">
                                  <div 
                                     className={cn("h-full rounded-full transition-all duration-1000", pnl >= 0 ? "bg-accent" : "bg-accent-alt")} 
                                     style={{ width: `${pnl === 0 ? 0 : Math.max(percentage, 5)}%` }} 
                                  />
                               </div>
                            </div>
                         );
                      })}
                   </div>
                </div>

               {/* Top Symbols */}
               <div className="bg-card border border-border rounded-xl p-8 space-y-6">
                  <div className="flex flex-col">
                     <h3 className="text-[11px] font-bold text-text-muted uppercase tracking-widest flex items-center gap-2">
                        <Activity className="w-4 h-4 text-accent" />
                        Top Symbols
                     </h3>
                     <span className="text-[10px] text-text-muted uppercase mt-1">Best performing assets</span>
                  </div>
                  <div className="space-y-4">
                     {performanceMetrics.topSymbols.length > 0 ? performanceMetrics.topSymbols.map((item, i) => (
                        <div key={item.symbol} className="flex items-center justify-between group">
                           <div className="flex items-center gap-3">
                              <div className="w-6 h-6 rounded bg-accent/10 flex items-center justify-center text-[10px] font-black text-accent">
                                 {i + 1}
                              </div>
                              <div className="flex flex-col">
                                 <span className="text-xs font-bold text-text">{item.symbol}</span>
                                 <span className="text-[9px] font-black text-text-muted uppercase tracking-tighter">
                                    {item.count} Trades • {item.winRate.toFixed(0)}% Win
                                 </span>
                              </div>
                           </div>
                           <div className={cn("text-xs font-black tabular-nums", item.pnl >= 0 ? "text-accent" : "text-accent-alt")}>
                              {formatCurrency(item.pnl)}
                           </div>
                        </div>
                     )) : (
                        <div className="py-12 text-center text-[10px] text-text-muted font-bold uppercase tracking-widest">No Symbol Data</div>
                     )}
                  </div>
               </div>
            </div>

            {/* Row 4: Session Performance */}
            <div className="bg-card border border-border rounded-xl p-8 space-y-8">
               <div className="flex flex-col">
                  <h3 className="text-[11px] font-bold text-text-muted uppercase tracking-widest flex items-center gap-2">
                     <Globe className="w-4 h-4 text-accent" />
                     Session Performance
                  </h3>
                  <span className="text-[10px] text-text-muted uppercase mt-1">Breakdown by trading session - Asian, London & New York</span>
               </div>
               
               <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8">
                  {Object.entries(performanceMetrics.sessionStats).map(([session, data]) => (
                     <div key={session} className="space-y-6">
                        <div className="flex items-center gap-4">
                           <div className={cn(
                              "w-12 h-12 rounded-xl flex items-center justify-center border",
                              session === 'Asian' ? "bg-orange-500/10 border-orange-500/20" : session === 'London' ? "bg-blue-500/10 border-blue-500/20" : "bg-accent/10 border-accent/20"
                           )}>
                              <Zap className={cn("w-6 h-6", session === 'Asian' ? "text-orange-500" : session === 'London' ? "text-blue-500" : "text-accent")} />
                           </div>
                           <div className="flex flex-col">
                              <span className="text-sm font-black text-text uppercase tracking-tight">{session}</span>
                              <span className="text-[10px] font-bold text-text-muted uppercase tracking-widest">
                                 {(() => {
                                   const formatTimeRange = (startHour: number, endHour: number) => {
                                     const now = new Date();
                                     const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), startHour));
                                     const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), endHour));
                                     const zonedStart = format(toZonedTime(start, timezone), 'HH:mm');
                                     const zonedEnd = format(toZonedTime(end, timezone), 'HH:mm');
                                     return `${zonedStart} - ${zonedEnd}`;
                                   };
                                   if (session === 'Asian') return `${formatTimeRange(22, 8)}`;
                                   if (session === 'London') return `${formatTimeRange(8, 16)}`;
                                   return `${formatTimeRange(13, 22)}`;
                                 })()}
                              </span>
                           </div>
                        </div>
                        
                        <div className="space-y-4">
                           <div className={cn("text-2xl font-black tabular-nums", data.pnl >= 0 ? "text-accent" : "text-accent-alt")}>
                              {formatCurrency(data.pnl)}
                           </div>
                           <div className="w-full bg-bg h-1.5 rounded-full overflow-hidden">
                              <div 
                                 className={cn("h-full transition-all duration-1000", data.pnl >= 0 ? "bg-accent" : "bg-accent-alt")} 
                                 style={{ width: `${(data.wins / (data.count || 1)) * 100}%` }} 
                              />
                           </div>
                           <div className="grid grid-cols-2 gap-4">
                              <div className="flex flex-col">
                                 <span className="text-[9px] font-bold text-text-muted uppercase">Trades</span>
                                 <span className="text-xs font-black">{data.count}</span>
                              </div>
                              <div className="flex flex-col">
                                 <span className="text-[9px] font-bold text-text-muted uppercase">Win Rate</span>
                                 <span className="text-xs font-black">{data.count > 0 ? ((data.wins / data.count) * 100).toFixed(1) : 0}%</span>
                              </div>
                           </div>
                        </div>
                     </div>
                  ))}
               </div>
            </div>

            {/* Row 5: Calendar - Like Screenshot 2 */}
           <div className="bg-card border border-border rounded-xl p-8">
              <div className="flex items-center justify-between mb-8">
                <h3 className="text-[11px] font-bold text-text-muted uppercase tracking-widest flex items-center gap-2">
                   <CalendarIcon className="w-4 h-4 text-accent" />
                   Trading Calendar
                </h3>
                <div className="flex items-center gap-4">
                   <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} className="p-1 hover:bg-white/5 rounded border border-border">
                      <ChevronLeft className="w-4 h-4 text-text-muted" />
                   </button>
                   <span className="text-sm font-black text-text uppercase tracking-widest">{format(currentMonth, 'MMMM yyyy')}</span>
                   <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} className="p-1 hover:bg-white/5 rounded border border-border">
                      <ChevronRight className="w-4 h-4 text-text-muted" />
                   </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2 mb-4">
                 {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Weekly'].map(d => (
                   <div key={d} className={cn(
                     "text-center text-[10px] font-black uppercase tracking-widest",
                     d === 'Weekly' ? "text-accent" : "text-text-muted"
                   )}>{d}</div>
                 ))}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2">
                 {/* Padding for start of month */}
                 {Array.from({ length: (monthStart.getDay() + 6) % 7 }).map((_, i) => (
                   <div key={`pad-${i}`} className="aspect-[4/3] rounded-xl bg-white/[0.02] border border-transparent" />
                 ))}
                 {days.map((day, idx) => {
                   const tradesOnDay = trades.filter(t => t.exitDate && isSameDay(new Date(t.exitDate), day));
                   const pnl = tradesOnDay.reduce((acc, t) => acc + (t.pnl || 0), 0);
                   const isSelected = selectedCalendarDate && isSameDay(day, selectedCalendarDate);
                   
                   // Determine if we need to show weekly summary after Sunday (7th day in our Mon-Sun grid)
                   const dayOfWeek = (day.getDay() + 6) % 7; // 0=Mon, 6=Sun
                   
                   const showWeekly = dayOfWeek === 6 || idx === days.length - 1;
                   let weeklyStats = null;
                   if (showWeekly) {
                      const weekStart = new Date(day);
                      weekStart.setDate(day.getDate() - dayOfWeek);
                      const weekTrades = trades.filter(t => {
                         if (!t.exitDate) return false;
                         const exitDate = new Date(t.exitDate);
                         return exitDate >= weekStart && exitDate <= day;
                      });
                      const weekPnl = weekTrades.reduce((acc, t) => acc + (t.pnl || 0), 0);
                      const weekCount = new Set(weekTrades.map(t => format(new Date(t.exitDate || ''), 'yyyy-MM-dd'))).size;
                      weeklyStats = { pnl: weekPnl, count: weekCount };
                   }

                   return (
                     <div key={day.toISOString()} className="contents">
                      <div 
                        onClick={() => setSelectedCalendarDate(day)}
                        className={cn(
                        "aspect-[4/3] rounded-xl border p-3 flex flex-col justify-between group transition-all cursor-pointer relative overflow-hidden",
                        tradesOnDay.length > 0 
                          ? pnl > 0 ? "bg-accent/5 border-accent/20 hover:bg-accent/10" : "bg-accent-alt/5 border-accent-alt/20 hover:bg-accent-alt/10"
                          : "bg-bg border-border hover:border-text-muted/30",
                        isSelected && "ring-2 ring-accent border-accent shadow-[0_0_15px_rgba(46,204,113,0.2)]"
                      )}>
                        <span className="text-[10px] font-bold text-text-muted">{format(day, 'd')}</span>
                        {tradesOnDay.length > 0 && (
                          <div className="flex flex-col">
                             <span className={cn("text-[11px] font-black tabular-nums", pnl > 0 ? "text-accent" : "text-accent-alt")}>
                                {formatCurrency(pnl)}
                             </span>
                          </div>
                        )}
                      </div>
                      {showWeekly && (
                        <div className="aspect-[4/3] rounded-xl bg-accent-alt/5 border border-accent-alt/20 p-3 flex flex-col justify-between" key={`weekly-${day.toISOString()}`}>
                          <span className="text-[9px] font-black text-accent-alt uppercase tracking-tighter">Weekly</span>
                 <div className="flex items-center gap-2 text-[10px] font-black text-text-muted uppercase tracking-widest">
                   Weekly: 
                   <span className={cn(weeklyStats!.pnl >= 0 ? "text-accent" : "text-accent-alt")}>
                      {formatCurrency(weeklyStats!.pnl)}
                   </span>
                   <span className="text-[8px] text-text-muted font-bold uppercase">Days {weeklyStats!.count}</span>
                </div>
                        </div>
                      )}
                      {/* If last day of month isn't Sunday, fill with empty cells to keep grid aligned */}
                      {idx === days.length - 1 && dayOfWeek < 6 && Array.from({ length: 6 - dayOfWeek }).map((_, i) => (
                        <div key={`fill-${i}`} className="aspect-[4/3] rounded-xl bg-white/[0.02] border border-transparent" />
                      ))}
                     </div>
                   );
                 })}
              </div>
           </div>

           {/* Row 4: Dist & Recent - Like Screenshot 3 */}
           <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-4 bg-card border border-border rounded-xl p-8 space-y-8">
                 <h3 className="text-[11px] font-bold text-text-muted uppercase tracking-widest flex items-center gap-2">
                    <PieChart className="w-4 h-4 text-accent" />
                    Win/Loss Distribution
                 </h3>
                 <div className="flex gap-2">
                    <div className="flex-1 bg-accent/10 border border-accent/20 p-4 rounded-lg flex flex-col items-center">
                       <span className="text-[18px] font-black text-accent">{stats.winsCount}W</span>
                    </div>
                    <div className="flex-1 bg-accent-alt/10 border border-accent-alt/20 p-4 rounded-lg flex flex-col items-center">
                       <span className="text-[18px] font-black text-accent-alt">{stats.lossesCount}L</span>
                    </div>
                 </div>
                 <div className="space-y-4">
                    <div className="flex justify-between border-b border-border pb-3">
                       <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-accent" />
                          <span className="text-[10px] font-bold text-text-muted uppercase">Gross Profit</span>
                       </div>
                       <span className="text-[11px] font-black text-accent tabular-nums">{formatCurrency(stats.grossProfit)}</span>
                    </div>
                    <div className="flex justify-between border-b border-border pb-3">
                       <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-accent-alt" />
                          <span className="text-[10px] font-bold text-text-muted uppercase">Gross Loss</span>
                       </div>
                       <span className="text-[11px] font-black text-accent-alt tabular-nums">{formatCurrency(-stats.grossLoss)}</span>
                    </div>
                    <div className="flex justify-between group pt-2 px-4 py-3 bg-bg rounded-lg border border-border">
                       <span className="text-[10px] font-black text-text uppercase">Net Result</span>
                       <span className={cn("text-[11px] font-black tabular-nums", stats.totalPnl >= 0 ? "text-accent" : "text-accent-alt")}>
                          {formatCurrency(stats.totalPnl)}
                       </span>
                    </div>
                 </div>
              </div>

              <div className="lg:col-span-8 bg-card border border-border rounded-xl p-8">
                 <h3 className="text-[11px] font-bold text-text-muted uppercase tracking-widest flex items-center gap-2 mb-8">
                    <Clock className="w-4 h-4 text-accent" />
                    Recent Trades
                 </h3>
                 <div className="space-y-4">
                    {trades.slice(-5).reverse().map((trade) => (
                      <div key={trade.id} className="flex items-center justify-between p-4 bg-bg border border-border rounded-xl group hover:border-accent/40 transition-all">
                         <div className="flex items-center gap-4">
                            <div className={cn(
                               "w-10 h-10 rounded-lg flex items-center justify-center border",
                               (trade.pnl || 0) > 0 ? "bg-accent/5 border-accent/20" : "bg-accent-alt/5 border-accent-alt/20"
                            )}>
                               <TrendingUp className={cn("w-5 h-5", (trade.pnl || 0) > 0 ? "text-accent" : "text-accent-alt rotate-180")} />
                            </div>
                            <div className="flex flex-col">
                               <span className="text-sm font-bold text-text">{trade.symbol}</span>
                               <span className="text-[10px] font-bold text-text-muted uppercase">{format(new Date(trade.entryDate), 'MMM d')}</span>
                            </div>
                         </div>
                         <div className={cn("text-sm font-black tabular-nums", (trade.pnl || 0) > 0 ? "text-accent" : "text-accent-alt")}>
                            {formatCurrency(trade.pnl || 0)}
                         </div>
                      </div>
                    ))}
                 </div>
              </div>
           </div>

           {/* Row 5: Detailed Stats Table - Like Screenshot 4 */}
           <div className="bg-card border border-border rounded-xl overflow-hidden p-8">
              <h3 className="text-[11px] font-bold text-text-muted uppercase tracking-widest flex items-center gap-2 mb-8">
                 Your Detailed Stats
                 <span className="px-2 py-0.5 bg-bg border border-border rounded text-[9px]">30 DAYS</span>
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
                 <div className="bg-accent/5 border border-accent/20 p-6 rounded-xl">
                    <span className="text-[9px] font-bold text-accent uppercase tracking-widest block mb-1">Best Month</span>
                    <div className="text-xl font-black text-accent">{monthlyStats.best ? formatCurrency(monthlyStats.best.value) : '-'}</div>
                    <span className="text-[9px] text-accent/60 uppercase font-bold mt-1 block">{monthlyStats.best?.month || 'No Data'}</span>
                 </div>
                 <div className="bg-accent-alt/5 border border-accent-alt/20 p-6 rounded-xl">
                    <span className="text-[9px] font-bold text-accent-alt uppercase tracking-widest block mb-1">Worst Month</span>
                    <div className="text-xl font-black text-accent-alt">{monthlyStats.worst ? formatCurrency(monthlyStats.worst.value) : '-'}</div>
                    <span className="text-[9px] text-accent-alt/60 uppercase font-bold mt-1 block">{monthlyStats.worst?.month || 'No Data'}</span>
                 </div>
                 <div className="bg-blue-500/5 border border-blue-500/20 p-6 rounded-xl">
                    <span className="text-[9px] font-bold text-blue-500 uppercase tracking-widest block mb-1">Average P&L</span>
                    <div className="text-xl font-black text-blue-500">{formatCurrency(monthlyStats.avg)}</div>
                    <span className="text-[9px] text-blue-500/60 uppercase font-bold mt-1 block">Per Month</span>
                 </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-4">
                 {detailedStats.length > 0 ? (
                   detailedStats.map((row, i) => (
                     <div key={i} className="flex items-center justify-between py-3 border-b border-white/[0.03] group hover:bg-white/[0.01] transition-all">
                        <span className="text-[11px] font-medium text-text-muted">{row.label}</span>
                        <span className={cn("text-[11px] font-bold tabular-nums", row.color)}>{row.value}</span>
                     </div>
                   ))
                 ) : (
                   <div className="col-span-2 py-20 text-center text-text-muted uppercase font-black tracking-widest text-[11px]">
                      Awaiting Trade Data for Analysis
                   </div>
                 )}
              </div>
           </div>
        </div>
      ) : activeTab === 'analysis' ? (
        <TradeAnalysisView 
          trades={filteredTrades} 
          strategies={strategies} 
          onUpdateTrade={onUpdateTrade} 
          onDeleteTrade={onDeleteTrade}
          aiEnabled={aiEnabled} 
        />
      ) : (
        <AIReport trades={filteredTrades} timezone={timezone} />
      )}
    </div>
  );
}
