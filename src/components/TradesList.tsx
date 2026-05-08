import { useState, useMemo } from 'react';
import { Trade, Strategy } from '../types';
import { format } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';
import { formatCurrency, cn } from '../lib/utils';
import { 
  MoreHorizontal, 
  Plus, 
  Filter, 
  Trash2, 
  Edit2, 
  Share2, 
  Upload, 
  Target, 
  Globe,
  ArrowRight,
  ChevronRight,
  ChevronDown, 
  Loader2, 
  Search, 
  CheckSquare, 
  Square,
  Download,
  XCircle,
  History
} from 'lucide-react';

interface TradesListProps {
  trades: Trade[];
  strategies: Strategy[];
  timezone: string;
  onAddTrade: () => void;
  onEditTrade: (trade: Trade) => void;
  onDeleteTrade: (id: string) => void;
}

export default function TradesList({ trades, strategies, timezone, onAddTrade, onEditTrade, onDeleteTrade }: TradesListProps) {
  const [selectedStrategyId, setSelectedStrategyId] = useState<string>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const filteredTrades = useMemo(() => {
    let result = trades;
    
    if (selectedStrategyId !== 'all') {
      result = result.filter(t => t.strategyId === selectedStrategyId);
    }
    
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(t => t.symbol.toLowerCase().includes(q));
    }
    
    return result;
  }, [trades, selectedStrategyId, searchQuery]);

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!confirm('Permanently delete this execution log? This action cannot be undone.')) return;
    
    setDeletingId(id);
    try {
      await onDeleteTrade(id);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-700 relative">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
           <h2 className="text-[13px] font-bold text-white uppercase tracking-widest flex items-center gap-2">
             <History className="w-4 h-4 text-accent" />
             Execution Terminal
           </h2>
           <p className="text-[10px] text-text-muted mt-1 uppercase font-bold tracking-wider">Review and manage your chronological trade sequence</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
            <div className="relative group w-full xs:w-48">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-muted group-focus-within:text-accent transition-colors" />
              <input 
                type="text" 
                placeholder="SEARCH SYMBOL..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-card border border-border pl-9 pr-4 py-2 rounded-md text-[11px] font-black uppercase tracking-widest focus:outline-none focus:border-accent/40 w-full transition-all"
              />
            </div>

            <div className="relative group/filter cursor-pointer w-full xs:w-auto">
              <div className="flex items-center gap-2 bg-card border border-border px-4 py-2 rounded-md hover:border-accent/40 transition-all">
                <Filter className="w-3.5 h-3.5 text-accent" />
                <select 
                  value={selectedStrategyId} 
                  onChange={(e) => setSelectedStrategyId(e.target.value)}
                  className="bg-transparent text-[11px] font-black uppercase tracking-widest outline-none cursor-pointer appearance-none pr-6 w-full"
                >
                  <option value="all" className="bg-[#0a0a0a]">ALL STRATEGIES</option>
                  {strategies.map(s => (
                    <option key={s.id} value={s.id} className="bg-[#0a0a0a]">{s.name.toUpperCase()}</option>
                  ))}
                </select>
                <ChevronDown className="w-3 h-3 text-text-muted absolute right-3 pointer-events-none" />
              </div>
            </div>

           <button onClick={onAddTrade} className="bg-accent text-black px-6 py-2 rounded-md transition-all font-black text-[11px] uppercase tracking-widest active:scale-95 shadow-lg shadow-accent/10 shrink-0 flex-1 sm:flex-initial">
             + NEW DEPLOYMENT
           </button>
        </div>
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block bg-[#0a0a0a]/60 backdrop-blur-xl border border-border/40 rounded-2xl overflow-hidden shadow-2xl glass-effect">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse table-fixed min-w-[800px]">
            <thead>
              <tr className="border-b border-border/30 text-[10px] font-black text-text-muted uppercase tracking-[2px] bg-white/[0.02]">
                <th className="px-6 py-5 w-[140px]">Unit ID</th>
                <th className="px-4 py-5 w-[100px]">Asset</th>
                <th className="px-6 py-5 w-[180px]">Protocol</th>
                <th className="px-4 py-5 text-center w-[80px]">Vector</th>
                <th className="px-6 py-5 text-right w-[100px]">Entry</th>
                <th className="px-6 py-5 text-right w-[100px]">Price</th>
                <th className="px-4 py-5 text-center w-[80px] hidden lg:table-cell">Size</th>
                <th className="px-6 py-5 text-right w-[120px]">Return</th>
                <th className="px-6 py-5 text-center w-[100px]">Acts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/10">
              {filteredTrades.length === 0 ? (
                <tr>
                   <td colSpan={9} className="px-6 py-20 text-center opacity-30 text-[11px] font-black uppercase tracking-widest">No active deployments found</td>
                </tr>
              ) : (
                filteredTrades.map((trade) => (
                  <tr 
                    key={trade.id} 
                    onClick={() => onEditTrade(trade)}
                    className={cn(
                      "group hover:bg-white/[0.03] transition-all cursor-pointer active:bg-white/[0.05]",
                      deletingId === trade.id && "opacity-30 pointer-events-none scale-[0.98]"
                    )}
                  >
                    <td className="px-6 py-5 whitespace-nowrap">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono text-text-muted/60 tracking-tighter uppercase">
                            #{trade.id.slice(0, 8)}
                          </span>
                          {trade.status === 'Closed' ? (
                            <div className="group/tooltip relative">
                              <span className="px-1.5 py-0.5 rounded-full bg-accent/10 text-[7px] font-black uppercase text-accent border border-accent/20">CLOSED</span>
                              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-black border border-white/10 rounded-lg text-[9px] font-bold uppercase tracking-widest text-white whitespace-nowrap opacity-0 group-hover/tooltip:opacity-100 transition-opacity pointer-events-none z-50">
                                Trade concluded. Capital realized.
                              </div>
                            </div>
                          ) : (
                            <div className="group/tooltip relative">
                              <span className="px-1.5 py-0.5 rounded-full bg-blue-500/10 text-[7px] font-black uppercase text-blue-400 border border-blue-500/20">OPEN</span>
                              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-black border border-white/10 rounded-lg text-[9px] font-bold uppercase tracking-widest text-white whitespace-nowrap opacity-0 group-hover/tooltip:opacity-100 transition-opacity pointer-events-none z-50">
                                Position active. Market fluctuations in progress.
                              </div>
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <div className="flex items-center gap-1.5 text-[10px] font-bold text-white tracking-tight">
                            <div className="w-1.5 h-1.5 rounded-full bg-accent/40" />
                            {formatInTimeZone(new Date(trade.entryDate), timezone, 'MMM d, HH:mm')}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-5 font-black text-white text-[12px] uppercase tracking-widest">
                       {trade.symbol}
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-accent/40 group-hover:bg-accent transition-all" />
                        <span className="text-[11px] font-bold text-text-muted group-hover:text-white transition-colors uppercase tracking-tight truncate">
                          {trade.strategyId ? strategies.find(s => s.id === trade.strategyId)?.name : 'CORE LOGIC'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-5 text-center">
                      <span className={cn(
                        "text-[9px] font-black px-2 py-0.5 rounded-sm uppercase tracking-widest border",
                        trade.type.toUpperCase() === 'LONG' 
                          ? "bg-accent/10 text-accent border-accent/20" 
                          : "bg-accent-alt/10 text-accent-alt border-accent-alt/20"
                      )}>
                        {trade.type}
                      </span>
                    </td>
                    <td className="px-6 py-5 text-right font-mono text-[11px] text-text-muted">{trade.entryPrice.toFixed(2)}</td>
                    <td className="px-6 py-5 text-right font-mono text-[11px] text-text-muted">{trade.exitPrice?.toFixed(2) || '---'}</td>
                    <td className="px-4 py-5 text-center font-mono text-[11px] text-white hidden lg:table-cell">{trade.quantity}</td>
                    <td className="px-6 py-5 text-right">
                      {trade.pnl !== undefined ? (
                        <div className={cn(
                          "inline-flex items-center gap-2 font-mono text-[12px] font-black tracking-tighter",
                          trade.pnl >= 0 ? "text-accent" : "text-accent-alt"
                        )}>
                          {trade.pnl >= 0 ? '+' : ''}{formatCurrency(trade.pnl)}
                          <div className={cn(
                            "w-1 h-1 rounded-full",
                            trade.pnl >= 0 ? "bg-accent shadow-[0_0_8px_rgba(var(--color-accent),0.8)]" : "bg-accent-alt shadow-[0_0_8px_rgba(var(--color-accent-alt),0.8)]"
                          )} />
                        </div>
                      ) : (
                        <span className="text-[10px] text-white font-black tracking-widest uppercase animate-pulse">EXECUTING</span>
                      )}
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex items-center justify-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
                         <button 
                           onClick={(e) => { e.stopPropagation(); onEditTrade(trade); }} 
                           className="text-text-muted hover:text-white transition-colors p-2 hover:bg-white/5 rounded-lg"
                         >
                            <Edit2 className="w-3.5 h-3.5" />
                         </button>
                         <button 
                           onClick={(e) => handleDelete(e, trade.id)}
                           disabled={deletingId === trade.id}
                           className="text-text-muted hover:text-accent-alt transition-colors p-2 hover:bg-white/5 rounded-lg"
                         >
                            {deletingId === trade.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                         </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile/Tablet Card View */}
      <div className="md:hidden space-y-4">
        {filteredTrades.length === 0 ? (
          <div className="p-12 text-center bg-card border border-border/40 rounded-2xl opacity-30 text-[11px] font-black uppercase tracking-widest">No active deployments found</div>
        ) : (
          filteredTrades.map((trade) => (
            <div 
              key={trade.id}
              onClick={() => onEditTrade(trade)}
              className="bg-card/40 border border-border/40 rounded-2xl p-5 space-y-4 glass-effect active:scale-[0.98] transition-all"
            >
              <div className="flex items-center justify-between">
                <div className="flex flex-col">
                  <span className="text-[14px] font-black text-white uppercase tracking-widest">{trade.symbol}</span>
                  <span className="text-[9px] font-bold text-text-muted uppercase tracking-tighter">#{trade.id.slice(0, 8)}</span>
                </div>
                <div className={cn(
                  "text-[14px] font-black tabular-nums tracking-tighter",
                  (trade.pnl || 0) >= 0 ? "text-accent" : "text-accent-alt"
                )}>
                  {trade.pnl !== undefined ? formatCurrency(trade.pnl) : 'OPEN'}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 py-3 border-y border-white/5">
                <div>
                  <span className="text-[8px] font-black text-text-muted uppercase tracking-widest block mb-1">Vector / Type</span>
                  <span className={cn(
                    "text-[10px] font-black uppercase px-2 py-0.5 rounded border inline-block",
                    trade.type === 'Long' ? "bg-accent/10 text-accent border-accent/20" : "bg-accent-alt/10 text-accent-alt border-accent-alt/20"
                  )}>
                    {trade.type}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[8px] font-black text-text-muted uppercase tracking-widest block mb-1">Protocol</span>
                  <span className="text-[10px] font-black text-white uppercase tracking-tight truncate block">
                    {trade.strategyId ? strategies.find(s => s.id === trade.strategyId)?.name : 'CORE'}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between text-[10px] font-bold text-text-muted uppercase tracking-widest">
                <div className="flex flex-col gap-1">
                  <span>Entry: {trade.entryPrice.toFixed(2)}</span>
                  <span>Exit: {trade.exitPrice?.toFixed(2) || '---'}</span>
                </div>
                <div className="text-right flex flex-col gap-1 items-end">
                  <span>{formatInTimeZone(new Date(trade.entryDate), timezone, 'MMM d, HH:mm')}</span>
                  <div className="flex gap-4 items-center">
                    <button 
                      onClick={(e) => { e.stopPropagation(); onEditTrade(trade); }}
                      className="text-accent p-1"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={(e) => handleDelete(e, trade.id)}
                      className="text-accent-alt p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
