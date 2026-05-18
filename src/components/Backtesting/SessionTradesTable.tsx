import { 
  History, 
  Trash2, 
  XCircle, 
  CheckCircle2, 
  ExternalLink,
  ArrowRightLeft,
  Zap,
  TrendingUp,
  TrendingDown,
  Clock
} from 'lucide-react';
import { cn, formatCurrency } from '../../lib/utils';
import { SessionTrade, Candle } from '../../types';

interface SessionTradesTableProps {
  trades: SessionTrade[];
  onCloseTrade: (id: string) => void;
  onModifyTrade?: (tradeId: string, newSL: number | null, newTP: number | null) => void;
  currentCandle?: Candle;
}

export default function SessionTradesTable({ trades, onCloseTrade, onModifyTrade, currentCandle }: SessionTradesTableProps) {
  const openTrades = trades.filter(t => t.status === 'OPEN');
  const closedTrades = trades.filter(t => t.status === 'CLOSED').reverse();

  return (
    <div className="flex-1 flex flex-col min-h-0">
       <div className="flex border-b border-white/5">
          <div className="flex items-center gap-3 px-8 py-4 border-r border-white/5 bg-accent/5">
             <div className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
             <span className="text-[10px] font-black text-white uppercase tracking-[4px]">OPEN EXPOSURES ({openTrades.length})</span>
          </div>
          <div className="flex items-center gap-3 px-8 py-4 opacity-40">
             <span className="text-[10px] font-black text-white uppercase tracking-[4px]">CLOSED LOGS ({closedTrades.length})</span>
          </div>
       </div>

       <div className="flex-1 overflow-y-auto custom-scrollbar">
          {openTrades.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center grayscale opacity-20 gap-3">
               <ArrowRightLeft className="w-8 h-8" />
               <span className="text-[9px] font-black uppercase tracking-widest text-white">No Active Exposure Nodes</span>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
               <thead className="sticky top-0 bg-[#0a0a0a] z-10">
                  <tr className="border-b border-white/5">
                     <th className="px-8 py-4 text-[9px] font-black text-text-muted uppercase tracking-[3px]">SIDE / SYMBOL</th>
                     <th className="px-8 py-4 text-[9px] font-black text-text-muted uppercase tracking-[3px]">ENTRY DATA</th>
                     <th className="px-8 py-4 text-[9px] font-black text-text-muted uppercase tracking-[3px]">SL</th>
                     <th className="px-8 py-4 text-[9px] font-black text-text-muted uppercase tracking-[3px]">TP</th>
                     <th className="px-8 py-4 text-[9px] font-black text-text-muted uppercase tracking-[3px]">LIVE P&L</th>
                     <th className="px-8 py-4 text-[9px] font-black text-text-muted uppercase tracking-[3px]">ACTIONS</th>
                  </tr>
               </thead>
               <tbody className="divide-y divide-white/5">
                  {openTrades.map((t) => {
                    const unrealizedProfit = currentCandle 
                      ? (t.side === 'buy' ? (currentCandle.close - t.entry_price) : (t.entry_price - currentCandle.close)) * (t.quantity * 100000)
                      : 0;

                    return (
                      <tr key={t.id} className="hover:bg-white/[0.02] transition-colors group">
                         <td className="px-8 py-5">
                            <div className="flex items-center gap-4">
                               <div className={cn(
                                 "w-9 h-9 rounded-xl flex items-center justify-center text-[10px] font-black pnl-shadow",
                                 t.side === 'buy' ? "bg-accent/10 text-accent border border-accent/20" : "bg-red-500/10 text-red-500 border border-red-500/20"
                               )}>
                                  {t.side.toUpperCase()}
                               </div>
                               <div className="flex flex-col">
                                  <span className="text-xs font-black text-white uppercase tracking-wider">{t.symbol}</span>
                                  <span className="text-[9px] font-medium text-text-muted uppercase tracking-widest">{t.quantity} lots</span>
                               </div>
                            </div>
                         </td>
                         <td className="px-8 py-5">
                            <div className="space-y-1">
                               <div className="flex items-center gap-2">
                                  <Zap className="w-3 h-3 text-accent/40" />
                                  <span className="text-xs font-black text-white tabular-nums">{t.entry_price.toFixed(5)}</span>
                               </div>
                               <div className="flex items-center gap-2 text-text-muted text-[9px] font-bold uppercase tracking-widest">
                                  <Clock className="w-3 h-3" />
                                  {new Date(t.entry_time).toLocaleTimeString()}
                               </div>
                            </div>
                         </td>
                         <td className="px-8 py-5">
                            <input
                              type="number"
                              defaultValue={t.stop_loss ?? undefined}
                              onBlur={e => {
                                const value = e.target.value.trim();
                                const sl = value === '' ? null : Number.parseFloat(value);
                                onModifyTrade?.(t.id, Number.isFinite(sl) ? sl : null, t.take_profit ?? null);
                              }}
                              placeholder="SL"
                              className="w-full bg-transparent border border-white/10 rounded-lg px-3 py-2 text-[11px] text-white placeholder:text-white/30"
                            />
                         </td>
                         <td className="px-8 py-5">
                            <input
                              type="number"
                              defaultValue={t.take_profit ?? undefined}
                              onBlur={e => {
                                const value = e.target.value.trim();
                                const tp = value === '' ? null : Number.parseFloat(value);
                                onModifyTrade?.(t.id, t.stop_loss ?? null, Number.isFinite(tp) ? tp : null);
                              }}
                              placeholder="TP"
                              className="w-full bg-transparent border border-white/10 rounded-lg px-3 py-2 text-[11px] text-white placeholder:text-white/30"
                            />
                         </td>
                         <td className="px-8 py-5">
                            <div className="flex flex-col">
                               <span className={cn(
                                 "text-[15px] font-black tabular-nums tracking-tighter",
                                 unrealizedProfit >= 0 ? "text-accent" : "text-red-500"
                               )}>
                                  {unrealizedProfit >= 0 ? '+' : ''}{formatCurrency(unrealizedProfit)}
                               </span>
                               <span className="text-[9px] font-bold text-text-muted uppercase tracking-widest">LIVE P&L</span>
                            </div>
                         </td>
                         <td className="px-8 py-5">
                            <button 
                              onClick={() => onCloseTrade(t.id)}
                              className="px-6 py-2.5 bg-white/5 border border-white/10 rounded-lg text-[9px] font-black text-white uppercase tracking-[2px] hover:bg-red-500 hover:text-white transition-all hover:border-red-500"
                            >
                               CLOSE
                            </button>
                         </td>
                      </tr>
                    );
                  })}
               </tbody>
            </table>
          )}
       </div>
    </div>
  );
}
