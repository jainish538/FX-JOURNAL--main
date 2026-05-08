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
  currentCandle?: Candle;
}

export default function SessionTradesTable({ trades, onCloseTrade, currentCandle }: SessionTradesTableProps) {
  const openTrades = trades.filter(t => t.status === 'open');
  const closedTrades = trades.filter(t => t.status === 'closed').reverse();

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
                     <th className="px-8 py-4 text-[9px] font-black text-text-muted uppercase tracking-[3px]">RUNNING P/L</th>
                     <th className="px-8 py-4 text-[9px] font-black text-text-muted uppercase tracking-[3px]">COMMANDS</th>
                  </tr>
               </thead>
               <tbody className="divide-y divide-white/5">
                  {openTrades.map((t) => {
                    const unrealizedProfit = currentCandle 
                      ? (t.side === 'buy' ? (currentCandle.close - t.entry_price) : (t.entry_price - currentCandle.close)) * t.quantity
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
                                  <span className="text-[9px] font-medium text-text-muted uppercase tracking-widest">{t.quantity} UNITS</span>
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
                            <div className="flex flex-col">
                               <span className={cn(
                                 "text-[15px] font-black tabular-nums tracking-tighter",
                                 unrealizedProfit >= 0 ? "text-accent" : "text-red-500"
                               )}>
                                  {unrealizedProfit >= 0 ? '+' : ''}{formatCurrency(unrealizedProfit)}
                               </span>
                               <span className="text-[9px] font-bold text-text-muted uppercase tracking-widest">UNCAPTURED NODE GAIN</span>
                            </div>
                         </td>
                         <td className="px-8 py-5">
                            <button 
                              onClick={() => onCloseTrade(t.id)}
                              className="px-6 py-2.5 bg-white/5 border border-white/10 rounded-lg text-[9px] font-black text-white uppercase tracking-[2px] hover:bg-red-500 hover:text-white transition-all hover:border-red-500"
                            >
                               CLOSE NODE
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
