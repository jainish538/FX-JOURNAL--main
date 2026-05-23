import React from 'react';
import { BarChart3, Layers, Search, TrendingUp, Volume2, VolumeX } from 'lucide-react';
import { cn } from '../../lib/utils';

interface ChartToolbarProps {
  symbol: string;
  timeframe: string;
  activeIndicatorsCount: number;
  showVolume: boolean;
  sessionRangeOn: boolean;
  onOpenIndicators: () => void;
  onToggleVolume: () => void;
  onToggleSessionRange: () => void;
  onOpenSymbolSearch?: () => void;
}

export default function ChartToolbar({
  symbol,
  timeframe,
  activeIndicatorsCount,
  showVolume,
  sessionRangeOn,
  onOpenIndicators,
  onToggleVolume,
  onToggleSessionRange,
  onOpenSymbolSearch,
}: ChartToolbarProps) {
  return (
    <div className="absolute top-2 left-2 right-2 z-30 flex items-center gap-2 pointer-events-none">
      <div className="pointer-events-auto flex items-center gap-1.5 px-2 py-1.5 rounded-xl bg-[#0a0b0d]/90 border border-white/10 backdrop-blur-md shadow-lg">
        <span className="text-[10px] font-black text-white/90 uppercase tracking-wider px-1">{symbol}</span>
        <span className="text-[9px] font-bold text-white/30">•</span>
        <span className="text-[10px] font-black text-accent uppercase">{timeframe}</span>
      </div>

      <div className="pointer-events-auto flex items-center gap-1 p-1 rounded-xl bg-[#0a0b0d]/90 border border-white/10 backdrop-blur-md shadow-lg">
        <button
          type="button"
          onClick={onOpenIndicators}
          className="flex items-center gap-2 h-8 px-3 rounded-lg text-[10px] font-black uppercase tracking-wider text-white/80 hover:bg-white/10 hover:text-accent transition-colors"
          title="Indicators"
        >
          <Layers className="w-4 h-4" />
          <span className="hidden sm:inline">Indicators</span>
          {activeIndicatorsCount > 0 && (
            <span className="min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-accent/20 text-accent text-[9px] font-black">
              {activeIndicatorsCount}
            </span>
          )}
        </button>

        <div className="w-px h-5 bg-white/10" />

        <button
          type="button"
          onClick={onToggleVolume}
          className={cn(
            'flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-colors',
            showVolume ? 'bg-accent/15 text-accent' : 'text-white/50 hover:bg-white/10 hover:text-white'
          )}
          title="Toggle volume"
        >
          {showVolume ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          <span className="hidden md:inline">Vol</span>
        </button>

        <button
          type="button"
          onClick={onToggleSessionRange}
          className={cn(
            'flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-colors',
            sessionRangeOn ? 'bg-blue-500/15 text-blue-400' : 'text-white/50 hover:bg-white/10 hover:text-white'
          )}
          title="FXN session range"
        >
          <TrendingUp className="w-4 h-4" />
          <span className="hidden md:inline">Sessions</span>
        </button>

        {onOpenSymbolSearch && (
          <>
            <div className="w-px h-5 bg-white/10" />
            <button
              type="button"
              onClick={onOpenSymbolSearch}
              className="h-8 w-8 flex items-center justify-center rounded-lg text-white/50 hover:bg-white/10 hover:text-sky-400 transition-colors"
              title="Symbol search"
            >
              <Search className="w-4 h-4" />
            </button>
          </>
        )}
      </div>

      <div className="pointer-events-auto ml-auto flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0a0b0d]/80 border border-white/5">
        <BarChart3 className="w-3.5 h-3.5 text-white/25" />
        <span className="text-[9px] font-bold text-white/30 uppercase tracking-widest">Replay</span>
      </div>
    </div>
  );
}
