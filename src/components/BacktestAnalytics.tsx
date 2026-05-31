import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import {
  TrendingUp,
  BarChart2,
  PieChart,
  Activity,
  DollarSign,
  Target,
  Clock,
  Globe,
  Zap,
  RotateCcw,
  ChevronUp,
  LayoutGrid
} from 'lucide-react';
import { cn, formatCurrency } from '../lib/utils';
import EquityChart from './EquityChart';

interface BacktestTrade {
  symbol: string;
  side: 'buy' | 'sell';
  entryTime: string;
  exitTime: string;
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  profit: number;
  returnPct: number;
}

interface EquityDataPoint {
  date: string;
  value: number;
}

interface BacktestAnalyticsProps {
  trades: BacktestTrade[];
  equityData?: EquityDataPoint[];
  initialBalance?: number;
}

export default function BacktestAnalytics({
  trades,
  equityData = [],
  initialBalance = 10000,
}: BacktestAnalyticsProps) {
  // Calculate main stats
  const stats = useMemo(() => {
    const closedTrades = trades.filter(t => t.exitTime);
    const wins = closedTrades.filter(t => t.profit > 0);
    const losses = closedTrades.filter(t => t.profit <= 0);
    const totalPnl = closedTrades.reduce((acc, t) => acc + t.profit, 0);
    const winRate = closedTrades.length > 0 ? (wins.length / closedTrades.length) * 100 : 0;

    const grossProfit = wins.reduce((acc, t) => acc + t.profit, 0);
    const grossLoss = Math.abs(losses.reduce((acc, t) => acc + t.profit, 0));
    const profitFactor = grossLoss !== 0 ? grossProfit / grossLoss : grossProfit.toFixed(2);

    const longsCount = closedTrades.filter(t => t.side === 'buy').length;
    const shortsCount = closedTrades.filter(t => t.side === 'sell').length;
    const longsPnl = closedTrades
      .filter(t => t.side === 'buy')
      .reduce((acc, t) => acc + t.profit, 0);
    const shortsPnl = closedTrades
      .filter(t => t.side === 'sell')
      .reduce((acc, t) => acc + t.profit, 0);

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
      longsCount,
      shortsCount,
      longsPnl,
      shortsPnl,
      longWinRate: longsCount > 0 ? (closedTrades.filter(t => t.side === 'buy' && t.profit > 0).length / longsCount) * 100 : 0,
      shortWinRate: shortsCount > 0 ? (closedTrades.filter(t => t.side === 'sell' && t.profit > 0).length / shortsCount) * 100 : 0,
    };
  }, [trades]);

  // Performance metrics by side
  const performanceMetrics = useMemo(() => {
    const closedTrades = trades.filter(t => t.exitTime);
    
    const sideStats = {
      long: {
        count: closedTrades.filter(t => t.side === 'buy').length,
        pnl: closedTrades.filter(t => t.side === 'buy').reduce((acc, t) => acc + t.profit, 0),
        winRate: stats.longWinRate,
      },
      short: {
        count: closedTrades.filter(t => t.side === 'sell').length,
        pnl: closedTrades.filter(t => t.side === 'sell').reduce((acc, t) => acc + t.profit, 0),
        winRate: stats.shortWinRate,
      }
    };

    // By hour of day
    const pnlByHour: Record<number, { pnl: number; count: number }> = {};
    closedTrades.forEach(t => {
      const hour = new Date(t.entryTime).getHours();
      if (!pnlByHour[hour]) pnlByHour[hour] = { pnl: 0, count: 0 };
      pnlByHour[hour].pnl += t.profit;
      pnlByHour[hour].count += 1;
    });

    const hourData = Array.from({ length: 24 }, (_, h) => ({
      hour: `${h.toString().padStart(2, '0')}:00`,
      pnl: pnlByHour[h]?.pnl || 0,
      count: pnlByHour[h]?.count || 0,
    }));

    return { sideStats, hourData };
  }, [trades, stats]);

  // Detailed stats
  const detailedStats = useMemo(() => {
    const closedTrades = trades.filter(t => t.exitTime);
    if (closedTrades.length === 0) return [];

    const winners = closedTrades.filter(t => t.profit > 0);
    const losers = closedTrades.filter(t => t.profit < 0);

    const avgWin = winners.length > 0 ? winners.reduce((acc, t) => acc + t.profit, 0) / winners.length : 0;
    const avgLoss = losers.length > 0 ? losers.reduce((acc, t) => acc + t.profit, 0) / losers.length : 0;

    const largestProfit = Math.max(...closedTrades.map(t => t.profit), 0);
    const largestLoss = Math.min(...closedTrades.map(t => t.profit), 0);

    // Max drawdown
    let peak = initialBalance;
    let maxDD = 0;
    equityData.forEach(d => {
      if (d.value > peak) peak = d.value;
      const dd = peak - d.value;
      if (dd > maxDD) maxDD = dd;
    });
    const maxDDPercent = peak !== 0 ? (maxDD / peak) * 100 : 0;

    // Calculate avg hold time
    const avgHoldMs = closedTrades.reduce((acc, t) => {
      const holdTime = new Date(t.exitTime).getTime() - new Date(t.entryTime).getTime();
      return acc + holdTime;
    }, 0) / closedTrades.length;
    const avgHoldHours = Math.floor(avgHoldMs / 3600000);
    const avgHoldMins = Math.floor((avgHoldMs % 3600000) / 60000);

    return [
      { label: 'Total P&L', value: formatCurrency(stats.totalPnl), color: 'text-accent' },
      { label: 'Total Trades', value: stats.totalCount.toString(), color: 'text-text' },
      { label: 'Win Rate', value: `${stats.winRate}%`, color: 'text-accent' },
      { label: 'Profit Factor', value: stats.profitFactor, color: 'text-accent' },
      { label: 'Average Win', value: formatCurrency(avgWin), color: 'text-accent' },
      { label: 'Average Loss', value: formatCurrency(avgLoss), color: 'text-accent-alt' },
      { label: 'Winning Trades', value: stats.winsCount.toString(), color: 'text-accent' },
      { label: 'Losing Trades', value: stats.lossesCount.toString(), color: 'text-accent-alt' },
      { label: 'Largest Profit', value: formatCurrency(largestProfit), color: 'text-accent' },
      { label: 'Largest Loss', value: formatCurrency(largestLoss), color: 'text-accent-alt' },
      { label: 'Max Drawdown', value: formatCurrency(-maxDD), color: 'text-accent-alt' },
      { label: 'Max Drawdown %', value: `-${maxDDPercent.toFixed(2)}%`, color: 'text-accent-alt' },
      { label: 'Expectancy', value: formatCurrency(parseFloat(stats.expectancy)), color: stats.totalPnl >= 0 ? 'text-accent' : 'text-accent-alt' },
      { label: 'Avg Hold Time', value: `${avgHoldHours}h ${avgHoldMins}m`, color: 'text-text' },
    ];
  }, [trades, equityData, initialBalance, stats]);

  const closedTradesCount = trades.filter(t => t.exitTime).length;

  return (
    <div className="space-y-6 pb-8 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center justify-between pt-2 pb-4">
        <div className="flex items-center gap-3">
          <LayoutGrid className="w-5 h-5 text-accent" />
          <h1 className="text-lg font-bold text-text uppercase tracking-tight">Backtest Analytics</h1>
        </div>
      </div>

      {closedTradesCount === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center">
          <Activity className="w-12 h-12 text-text-muted mx-auto mb-4 opacity-50" />
          <p className="text-text-muted text-sm uppercase tracking-widest font-bold">
            Run backtest to see analytics
          </p>
        </div>
      ) : (
        <>
          {/* Performance Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-text-muted">
                <TrendingUp className="w-4 h-4" />
                <span className="text-[10px] font-black uppercase tracking-[3px]">Performance</span>
              </div>
              <div className="flex items-center gap-4">
                <h2 className={cn(
                  "text-5xl font-black tabular-nums tracking-tighter",
                  stats.totalPnl >= 0 ? "text-accent" : "text-accent-alt"
                )}>
                  {formatCurrency(stats.totalPnl)}
                </h2>
                <div className={cn(
                  "px-4 py-1.5 rounded-full flex items-center gap-2 border",
                  stats.totalPnl >= 0 ? "bg-accent/10 border-accent/20 text-accent" : "bg-accent-alt/10 border-accent-alt/20 text-accent-alt"
                )}>
                  <ChevronUp className={cn("w-4 h-4", stats.totalPnl < 0 && "rotate-180")} />
                  <span className="text-xs font-black">{Math.abs(parseFloat(stats.winRate))}% Win</span>
                </div>
              </div>
            </div>
          </div>

          {/* Equity Curve */}
          {equityData.length > 0 && (
            <div className="bg-card border border-border rounded-3xl p-8 lg:p-10">
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-3">
                  <div className="w-2.5 h-2.5 rounded-full bg-accent animate-pulse" />
                  <h3 className="text-[12px] font-black text-white uppercase tracking-[3px]">Equity Curve</h3>
                </div>
                <div className="px-4 py-2 bg-[#111] border border-border rounded-lg">
                  <span className="text-[10px] font-black text-text-muted uppercase tracking-[2px]">
                    {closedTradesCount} Trades
                  </span>
                </div>
              </div>
              <div className="h-[300px]">
                <EquityChart data={equityData} />
              </div>
            </div>
          )}

          {/* Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Long vs Short */}
            <div className="bg-card border border-border rounded-xl p-6 space-y-4">
              <div className="flex flex-col">
                <h3 className="text-[11px] font-bold text-text-muted uppercase tracking-widest flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-accent" />
                  Long vs Short
                </h3>
                <span className="text-[10px] text-text-muted uppercase mt-1">Performance by side</span>
              </div>
              <div className="space-y-3">
                {['long', 'short'].map((side) => {
                  const sideData = performanceMetrics.sideStats[side as 'long' | 'short'];
                  return (
                    <div key={side} className="bg-bg/40 border border-border p-4 rounded-lg flex items-center justify-between group hover:border-accent/30 transition-all">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "w-8 h-8 rounded-lg flex items-center justify-center border text-sm",
                          side === 'long' ? "bg-blue-500/10 border-blue-500/20" : "bg-orange-500/10 border-orange-500/20"
                        )}>
                          <TrendingUp className={cn("w-4 h-4", side === 'long' ? "text-blue-500" : "text-orange-500 rotate-180")} />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-text capitalize">{side}</span>
                          <span className="text-[9px] font-bold text-text-muted uppercase">{sideData.count} Trades</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={cn("text-xs font-bold tabular-nums", sideData.pnl >= 0 ? "text-accent" : "text-accent-alt")}>
                          {formatCurrency(sideData.pnl)}
                        </div>
                        <span className="text-[9px] font-bold text-text-muted uppercase">{sideData.winRate.toFixed(1)}% Win</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Hour Performance */}
            <div className="bg-card border border-border rounded-xl p-6 space-y-4">
              <div className="flex flex-col">
                <h3 className="text-[11px] font-bold text-text-muted uppercase tracking-widest flex items-center gap-2">
                  <BarChart2 className="w-4 h-4 text-accent" />
                  Best Hour
                </h3>
                <span className="text-[10px] text-text-muted uppercase mt-1">Hourly performance</span>
              </div>
              <div className="space-y-2">
                {performanceMetrics.hourData
                  .filter(h => h.count > 0)
                  .sort((a, b) => b.pnl - a.pnl)
                  .slice(0, 3)
                  .map(({ hour, pnl, count }) => (
                    <div key={hour} className="space-y-1">
                      <div className="flex justify-between text-[10px] font-bold uppercase tracking-tight">
                        <span className="text-text-muted">{hour} ({count})</span>
                        <span className={cn(pnl >= 0 ? "text-accent" : "text-accent-alt")}>{formatCurrency(pnl)}</span>
                      </div>
                      <div className="h-1 w-full bg-bg rounded-full overflow-hidden">
                        <div
                          className={cn("h-full rounded-full", pnl >= 0 ? "bg-accent" : "bg-accent-alt")}
                          style={{ width: `${Math.min((Math.abs(pnl) / Math.max(...performanceMetrics.hourData.map(h => Math.abs(h.pnl)))) * 100, 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            {/* Win/Loss Stats */}
            <div className="bg-card border border-border rounded-xl p-6 space-y-4">
              <div className="flex flex-col">
                <h3 className="text-[11px] font-bold text-text-muted uppercase tracking-widest flex items-center gap-2">
                  <PieChart className="w-4 h-4 text-accent" />
                  Distribution
                </h3>
                <span className="text-[10px] text-text-muted uppercase mt-1">Win/Loss breakdown</span>
              </div>
              <div className="flex gap-2">
                <div className="flex-1 bg-accent/10 border border-accent/20 p-3 rounded-lg flex flex-col items-center">
                  <span className="text-[14px] font-black text-accent">{stats.winsCount}</span>
                  <span className="text-[8px] text-accent/60 uppercase font-bold">Wins</span>
                </div>
                <div className="flex-1 bg-accent-alt/10 border border-accent-alt/20 p-3 rounded-lg flex flex-col items-center">
                  <span className="text-[14px] font-black text-accent-alt">{stats.lossesCount}</span>
                  <span className="text-[8px] text-accent-alt/60 uppercase font-bold">Losses</span>
                </div>
              </div>
            </div>
          </div>

          {/* Detailed Stats Table */}
          <div className="bg-card border border-border rounded-xl p-6">
            <h3 className="text-[11px] font-bold text-text-muted uppercase tracking-widest flex items-center gap-2 mb-6">
              <Activity className="w-4 h-4 text-accent" />
              Detailed Stats
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
              {detailedStats.map((row, i) => (
                <div key={i} className="flex items-center justify-between py-2 border-b border-white/[0.03] group hover:bg-white/[0.01] transition-all">
                  <span className="text-[10px] font-medium text-text-muted">{row.label}</span>
                  <span className={cn("text-[10px] font-bold tabular-nums", row.color)}>{row.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Trades */}
          {trades.length > 0 && (
            <div className="bg-card border border-border rounded-xl p-6">
              <h3 className="text-[11px] font-bold text-text-muted uppercase tracking-widest flex items-center gap-2 mb-6">
                <Clock className="w-4 h-4 text-accent" />
                Recent Trades
              </h3>
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {trades
                  .filter(t => t.exitTime)
                  .slice(-10)
                  .reverse()
                  .map((trade, i) => (
                    <div key={i} className="flex items-center justify-between p-3 bg-bg border border-border rounded-lg group hover:border-accent/40 transition-all">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "w-8 h-8 rounded-lg flex items-center justify-center border text-xs",
                          trade.profit > 0 ? "bg-accent/5 border-accent/20" : "bg-accent-alt/5 border-accent-alt/20"
                        )}>
                          <TrendingUp className={cn("w-3 h-3", trade.profit > 0 ? "text-accent" : "text-accent-alt rotate-180")} />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-text">{trade.symbol}</span>
                          <span className="text-[8px] font-bold text-text-muted uppercase">
                            {trade.side === 'buy' ? '▲' : '▼'} {trade.quantity.toFixed(2)}
                          </span>
                        </div>
                      </div>
                      <div className={cn("text-xs font-black tabular-nums", trade.profit > 0 ? "text-accent" : "text-accent-alt")}>
                        {formatCurrency(trade.profit)}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
