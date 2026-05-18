import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Search, Zap, Clock, TrendingUp, Activity, Waves, BarChart3, Shield, Box, Settings2 } from 'lucide-react';
import { INDICATOR_LIST } from '../../lib/indicators';
import { cn } from '../../lib/utils';

interface IndicatorPanelProps {
  activeIndicators: Set<string>;
  onToggle: (name: string) => void;
  onOpenSettings?: (name: string) => void;
  isOpen: boolean;
  onTogglePanel: () => void;
}

const CATEGORY_ICONS: Record<string, any> = {
  "Session & Time": Clock,
  "Trend": TrendingUp,
  "Momentum": Activity,
  "Volatility": Waves,
  "Volume": BarChart3,
  "Support/Resistance": Shield,
  "Price Patterns": Box
};

const CATEGORY_COLORS: Record<string, string> = {
  "Session & Time": "text-yellow-400 bg-yellow-400/10 border-yellow-400/20",
  "Trend": "text-blue-400 bg-blue-400/10 border-blue-400/20",
  "Momentum": "text-purple-400 bg-purple-400/10 border-purple-400/20",
  "Volatility": "text-orange-400 bg-orange-400/10 border-orange-400/20",
  "Volume": "text-green-400 bg-green-400/10 border-green-400/20",
  "Support/Resistance": "text-red-400 bg-red-400/10 border-red-400/20",
  "Price Patterns": "text-cyan-400 bg-cyan-400/10 border-cyan-400/20"
};

export default function IndicatorPanel({ activeIndicators, onToggle, onOpenSettings, isOpen, onTogglePanel }: IndicatorPanelProps) {
  const [search, setSearch] = useState("");

  const categories = Array.from(new Set(INDICATOR_LIST.map(i => i.category)));
  
  // Inject Session Range if not present in the master list
  const masterList = [...INDICATOR_LIST];
  if (!masterList.some(i => i.name === 'Session Range')) {
    masterList.push({
      category: "Session & Time",
      name: "Session Range",
      description: "TradingView-style Session Range with high/low extensions"
    });
  }

  const filteredIndicators = masterList.filter(i => 
    i.name.toLowerCase().includes(search.toLowerCase()) || 
    i.category.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className={cn(
      "fixed right-0 top-[100px] bottom-0 z-40 transition-all duration-300 ease-in-out flex",
      isOpen ? "w-80" : "w-0"
    )}>
      {/* Toggle Handle */}
      <button 
        onClick={onTogglePanel}
        className="absolute left-[-32px] top-4 w-8 h-10 bg-[#1a1b1e] border border-white/10 border-r-0 rounded-l-lg flex items-center justify-center text-white/50 hover:text-white transition-colors"
      >
        {isOpen ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
      </button>

      {/* Panel Content */}
      <div className="flex-1 bg-[#1a1b1e] border-l border-white/10 flex flex-col overflow-hidden shadow-2xl">
        <div className="p-4 border-b border-white/10">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-accent/20 flex items-center justify-center">
                <Zap className="w-3.5 h-3.5 text-accent" />
              </div>
              <h3 className="text-xs font-black uppercase tracking-widest text-white">Indicators</h3>
            </div>
            <span className="text-[10px] font-bold text-white/30 px-2 py-0.5 bg-white/5 rounded-full">
              {activeIndicators.size} ACTIVE
            </span>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30" />
            <input 
              type="text"
              placeholder="Search indicators..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-lg pl-9 pr-4 py-2 text-xs font-medium text-white placeholder:text-white/20 focus:outline-none focus:border-accent/30 transition-colors"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
          {categories.map(category => {
            const indicatorsInCategory = filteredIndicators.filter(i => i.category === category);
            if (indicatorsInCategory.length === 0) return null;

            const Icon = CATEGORY_ICONS[category] || Box;
            const colorClass = CATEGORY_COLORS[category] || "text-white/50 bg-white/5 border-white/10";

            return (
              <div key={category} className="space-y-3">
                <div className="flex items-center gap-2">
                  <div className={cn("w-5 h-5 rounded flex items-center justify-center border", colorClass.split(' ')[2])}>
                    <Icon className={cn("w-3 h-3", colorClass.split(' ')[0])} />
                  </div>
                  <h4 className="text-[10px] font-black uppercase tracking-wider text-white/40">{category}</h4>
                </div>

                <div className="grid gap-2">
                  {indicatorsInCategory.map(indicator => {
                    const isActive = activeIndicators.has(indicator.name);
                    return (
                      <button
                        key={indicator.name}
                        onClick={() => onToggle(indicator.name)}
                        className={cn(
                          "flex flex-col items-start p-3 rounded-xl border text-left transition-all group relative overflow-hidden",
                          isActive 
                            ? "bg-accent/10 border-accent/30 shadow-[0_0_20px_rgba(240,185,11,0.05)]" 
                            : "bg-white/[0.02] border-white/5 hover:bg-white/[0.05] hover:border-white/10"
                        )}
                      >
                        <div className="flex items-center justify-between w-full mb-1">
                          <span className={cn(
                            "text-xs font-bold transition-colors",
                            isActive ? "text-accent" : "text-white/80 group-hover:text-white"
                          )}>
                            {indicator.name}
                          </span>
                          <div className="flex items-center gap-2">
                            {indicator.name === 'Session Range' && (
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenSettings?.(indicator.name);
                                }}
                                className="p-1 rounded bg-white/5 hover:bg-white/10 text-white/40 hover:text-white transition-colors"
                              >
                                <Settings2 className="w-3 h-3" />
                              </button>
                            )}
                            <div className={cn(
                              "w-1.5 h-1.5 rounded-full transition-all duration-300",
                              isActive ? "bg-accent scale-125 shadow-[0_0_8px_rgba(240,185,11,0.5)]" : "bg-white/10"
                            )} />
                          </div>
                        </div>
                        <p className="text-[10px] text-white/30 leading-relaxed font-medium line-clamp-2">
                          {indicator.description}
                        </p>
                        
                        {isActive && (
                          <div className="absolute right-[-4px] bottom-[-4px] opacity-10">
                            <Zap className="w-12 h-12 text-accent" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-4 border-t border-white/10 bg-black/20">
          <button 
            onClick={() => activeIndicators.forEach(name => onToggle(name))}
            disabled={activeIndicators.size === 0}
            className="w-full py-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/50 hover:text-white text-[10px] font-black uppercase tracking-[2px] transition-all disabled:opacity-30 disabled:cursor-not-allowed"
          >
            Clear All
          </button>
        </div>
      </div>
    </div>
  );
}
