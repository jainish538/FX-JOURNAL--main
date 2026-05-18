import { 
  Play, 
  Pause, 
  ChevronRight, 
  RotateCcw, 
  X, 
  Zap,
  Layout,
} from 'lucide-react';
import { cn, formatCurrency } from '../../lib/utils';
import { BacktestSession } from '../../types';

interface SessionToolbarProps {
  session: BacktestSession;
  balance: number;
  currentIndex: number;
  totalCandles: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onStep: () => void;
  onReset: () => void;
  onClose: () => void;
  playbackSpeed: number;
  onSetSpeed: (speed: number) => void;
  onAddHorizontalLine: () => void;
  onToggleIndicator: (type: string) => void;
  activeIndicators: string[];
}

export default function SessionToolbar({ 
  session, 
  balance, 
  currentIndex, 
  totalCandles, 
  isPlaying, 
  onTogglePlay, 
  onStep, 
  onReset, 
  onClose,
  playbackSpeed,
  onSetSpeed,
  onAddHorizontalLine,
  onToggleIndicator,
  activeIndicators
}: SessionToolbarProps) {
  
  const speeds = [
    { label: '0.5X', val: 1000 },
    { label: '1X', val: 500 },
    { label: '3X', val: 200 },
    { label: '5X', val: 50 },
    { label: 'MAX', val: 10 }
  ];

  const progress = totalCandles > 0 ? (currentIndex / totalCandles) * 100 : 0;

  return (
    <div className="h-24 bg-white/[0.01] border-b border-white/5 flex items-center justify-between px-10 gap-10 shrink-0">
       <div className="flex items-center gap-6">
          <div className="flex items-center gap-4 border-r border-white/5 pr-8">
             <div className="w-10 h-10 rounded-xl bg-accent text-black flex items-center justify-center pnl-shadow shrink-0">
                <Zap className="w-5 h-5 fill-current" />
             </div>
             <div className="min-w-0">
                <h3 className="text-sm font-black text-white uppercase tracking-wider truncate max-w-[150px]">{session.name}</h3>
                <span className="text-[10px] font-bold text-accent uppercase tracking-[2px]">{session.symbol} • {session.timeframe}</span>
             </div>
          </div>

          <div className="flex items-center gap-4 border-r border-white/5 pr-8">
             <button 
               onClick={onAddHorizontalLine}
               className="px-4 py-2 bg-white/5 text-white rounded-xl hover:bg-white/10 transition-all text-[9px] font-black uppercase tracking-widest border border-white/5"
             >
                + H-LINE
             </button>
             {['SMA', 'EMA', 'RSI'].map(type => (
                <button
                  key={type}
                  onClick={() => onToggleIndicator(type)}
                  className={cn(
                    "px-3 py-2 rounded-xl text-[9px] font-black tracking-widest transition-all border",
                    activeIndicators.includes(type) 
                      ? "bg-accent/10 border-accent/40 text-accent" 
                      : "bg-white/5 border-white/5 text-text-muted hover:text-white"
                  )}
                >
                   {type}
                </button>
             ))}
          </div>

          <div className="flex items-center gap-6">
             <div className="flex flex-col">
                <span className="text-[8px] font-black text-text-muted uppercase tracking-widest">REALTIME EQUITY</span>
                <span className="text-lg font-black text-white tabular-nums tracking-tighter">{formatCurrency(balance)}</span>
             </div>
             <div className="flex flex-col">
                <span className="text-[8px] font-black text-text-muted uppercase tracking-widest">SESSION PROGRESS</span>
                <div className="flex items-center gap-3">
                   <span className="text-xs font-black text-white tabular-nums">
                      {Math.round(progress)}%
                   </span>
                   <div className="w-24 h-1 bg-white/5 rounded-full overflow-hidden">
                      <div className="h-full bg-accent transition-all duration-300" style={{ width: `${progress}%` }} />
                   </div>
                </div>
             </div>
          </div>
       </div>

       <div className="flex items-center gap-3 p-2 bg-black/40 border border-white/5 rounded-2xl">
          <button 
            onClick={onTogglePlay}
            className={cn(
              "p-3 rounded-xl transition-all",
              isPlaying ? "bg-red-500/10 text-red-500" : "bg-accent/10 text-accent hover:bg-accent hover:text-black"
            )}
          >
             {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
          </button>
          
          <button 
            onClick={onStep}
            disabled={isPlaying}
            className="p-3 bg-white/5 text-white rounded-xl hover:bg-white/10 disabled:opacity-30 transition-all"
          >
             <ChevronRight className="w-5 h-5" />
          </button>

          <button 
            onClick={onReset}
            className="p-3 bg-white/5 text-white rounded-xl hover:bg-white/10 transition-all border-l border-white/5 ml-2"
          >
             <RotateCcw className="w-5 h-5" />
          </button>
          
          <div className="flex items-center gap-1 ml-4 pr-2">
             {speeds.map(s => (
                <button
                  key={s.val}
                  onClick={() => onSetSpeed(s.val)}
                  className={cn(
                    "px-3 py-2 rounded-lg text-[9px] font-black tracking-tighter transition-all",
                    playbackSpeed === s.val ? "bg-white/10 text-white" : "text-text-muted hover:text-white"
                  )}
                >
                   {s.label}
                </button>
             ))}
          </div>
       </div>

       <div className="flex items-center gap-4">
          <button className="flex items-center gap-3 px-6 py-3.5 bg-white/5 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-white/10 transition-all whitespace-nowrap">
             <Layout className="w-4 h-4 text-purple-400" />
             REDO LAYOUT
          </button>
          <button 
            onClick={onClose}
            className="flex items-center gap-2 p-3.5 px-6 bg-red-500/10 text-red-500 rounded-xl hover:bg-red-500 hover:text-white transition-all text-[10px] font-black uppercase tracking-widest whitespace-nowrap"
          >
             <X className="w-5 h-5" />
             EXIT SESSION
          </button>
       </div>
    </div>
  );
}
