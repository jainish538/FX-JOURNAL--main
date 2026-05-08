import { useState } from 'react';
import { 
  ArrowUpCircle, 
  ArrowDownCircle, 
  Target, 
  Shield, 
  Zap,
  TrendingDown,
  TrendingUp,
  AlertCircle
} from 'lucide-react';
import { cn, formatCurrency } from '../../lib/utils';
import { BacktestSession } from '../../types';

interface SessionTradingPanelProps {
  session: BacktestSession;
  balance: number;
  onTrade: (side: 'buy' | 'sell', settings: any) => void;
  activeTradesCount: number;
  disabled?: boolean;
}

export default function SessionTradingPanel({ 
  session, 
  balance, 
  onTrade,
  activeTradesCount,
  disabled = false
}: SessionTradingPanelProps) {
  const [lots, setLots] = useState(1);
  const [sl, setSl] = useState<number | ''>('');
  const [tp, setTp] = useState<number | ''>('');
  const [riskPercent, setRiskPercent] = useState(session.risk_per_trade_pct || 1);

  const calculatePositionSize = () => {
    // Highly simplified: just returning lots for now
    return lots;
  };

  return (
    <div className="space-y-8">
       <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center">
             <Target className="w-5 h-5 text-accent" />
          </div>
          <h4 className="text-[13px] font-black text-white uppercase tracking-widest">Execution Engine</h4>
       </div>

       <div className="grid grid-cols-2 gap-4">
          <button 
            onClick={() => onTrade('buy', { quantity: calculatePositionSize(), stopLoss: sl, takeProfit: tp })}
            disabled={disabled}
            className="group flex flex-col gap-4 p-6 bg-[#10b981]/5 border border-[#10b981]/20 rounded-3xl hover:bg-[#10b981]/10 hover:border-[#10b981]/40 transition-all text-left disabled:opacity-40 disabled:cursor-not-allowed"
          >
             <div className="w-10 h-10 rounded-xl bg-[#10b981]/20 flex items-center justify-center pnl-shadow">
                <TrendingUp className="w-5 h-5 text-[#10b981]" />
             </div>
             <div className="space-y-1">
                <span className="text-[10px] font-black text-[#10b981] uppercase tracking-widest">EXECUTE LONG</span>
                <p className="text-[13px] font-black text-white uppercase tracking-tighter">MARKET BUY</p>
             </div>
          </button>

          <button 
            onClick={() => onTrade('sell', { quantity: calculatePositionSize(), stopLoss: sl, takeProfit: tp })}
            disabled={disabled}
            className="group flex flex-col gap-4 p-6 bg-[#ef4444]/5 border border-[#ef4444]/20 rounded-3xl hover:bg-[#ef4444]/10 hover:border-[#ef4444]/40 transition-all text-left disabled:opacity-40 disabled:cursor-not-allowed"
          >
             <div className="w-10 h-10 rounded-xl bg-[#ef4444]/20 flex items-center justify-center pnl-shadow">
                <TrendingDown className="w-5 h-5 text-[#ef4444]" />
             </div>
             <div className="space-y-1">
                <span className="text-[10px] font-black text-[#ef4444] uppercase tracking-widest">EXECUTE SHORT</span>
                <p className="text-[13px] font-black text-white uppercase tracking-tighter">MARKET SELL</p>
             </div>
          </button>
       </div>

       <div className="space-y-6 pt-6 border-t border-white/5">
          <div className="space-y-2">
             <div className="flex items-center justify-between ml-1">
                <label className="text-[9px] font-black text-text-muted uppercase tracking-widest">POSITION SIZE (UNITS)</label>
                <span className="text-[8px] font-bold text-accent uppercase tracking-widest italic">VAL: {formatCurrency(lots * 100)} SYNC</span>
             </div>
             <input 
               type="number" 
               step="0.1"
               value={lots}
               onChange={e => setLots(Number(e.target.value))}
               className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-xs font-black text-white outline-none focus:border-accent/40"
             />
          </div>

          <div className="grid grid-cols-2 gap-4">
             <div className="space-y-2">
                <label className="text-[9px] font-black text-text-muted uppercase tracking-widest ml-1">PROTECTION (SL)</label>
                <input 
                  type="number" 
                  step="0.00001"
                  placeholder="AUTO"
                  value={sl}
                  onChange={e => setSl(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-xs font-black text-white outline-none focus:border-red-500/40 placeholder:text-white/5"
                />
             </div>
             <div className="space-y-2">
                <label className="text-[9px] font-black text-text-muted uppercase tracking-widest ml-1">OBJECTIVE (TP)</label>
                <input 
                  type="number" 
                  step="0.00001"
                  placeholder="AUTO"
                  value={tp}
                  onChange={e => setTp(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-xs font-black text-white outline-none focus:border-accent/40 placeholder:text-white/5"
                />
             </div>
          </div>

          <div className="p-4 bg-purple-500/5 border border-purple-500/20 rounded-2xl flex items-center gap-4">
             <Shield className="w-5 h-5 text-purple-400" />
             <div>
                <span className="text-[9px] font-black text-purple-400 uppercase tracking-widest block">DYNAMIC RISK MODEL</span>
                <p className="text-[10px] font-medium text-white/60">Currently risking {riskPercent}% per execution</p>
             </div>
          </div>
       </div>

       {activeTradesCount > 0 && (
         <div className="p-4 bg-accent/5 border border-accent/20 rounded-2xl flex items-center gap-3 animate-pulse">
            <AlertCircle className="w-4 h-4 text-accent" />
            <span className="text-[9px] font-black text-accent uppercase tracking-[2px]">
               {activeTradesCount} EXPOSURE NODE{activeTradesCount > 1 ? 'S' : ''} ACTIVE
            </span>
         </div>
       )}
    </div>
  );
}
