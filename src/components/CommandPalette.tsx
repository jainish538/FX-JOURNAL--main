import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Search, 
  LayoutGrid, 
  History as HistoryIcon, 
  BookOpen, 
  User, 
  BarChart2, 
  PieChart, 
  Zap, 
  Settings, 
  X,
  Target,
  Globe,
  ArrowRight,
  Bot
} from 'lucide-react';
import { cn } from '../lib/utils';
import { ViewType, Trade } from '../types';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (view: ViewType) => void;
  onTradeSelect: (trade: Trade) => void;
  trades: Trade[];
}

interface CommandItem {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  category: 'MAIN' | 'ANALYTICS' | 'COMMANDS';
  view?: ViewType;
}

export default function CommandPalette({ isOpen, onClose, onNavigate, onTradeSelect, trades }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const mainCommands: CommandItem[] = [
    { id: 'dashboard', title: 'Dashboard', description: 'View your trading overview and stats', icon: <LayoutGrid className="w-4 h-4" />, category: 'MAIN', view: 'Dashboard' },
    { id: 'trades', title: 'Trades', description: 'View and manage all your trades', icon: <HistoryIcon className="w-4 h-4" />, category: 'MAIN', view: 'Trades' },
    { id: 'journal', title: 'Journal', description: 'Write and review your trade journal entries', icon: <BookOpen className="w-4 h-4" />, category: 'MAIN', view: 'Journal' },
    { id: 'lounge', title: 'Trader POV', description: 'View trader POV dashboards or manage your access codes', icon: <User className="w-4 h-4" />, category: 'MAIN', view: 'Traders Lounge' },
  ];

  const analyticsCommands: CommandItem[] = [
    { id: 'perf', title: 'Performance Analysis', description: 'Analyze your trading performance metrics', icon: <BarChart2 className="w-4 h-4" />, category: 'ANALYTICS', view: 'Performance' },
    { id: 'trade-analysis', title: 'Trade Analysis', description: 'Deep dive into individual trade analytics', icon: <Target className="w-4 h-4" />, category: 'ANALYTICS', view: 'Trade Analysis' },
    { id: 'ai-report', title: 'AI Insights', description: 'Get AI powered reports on your trading behavior', icon: <Bot className="w-4 h-4" />, category: 'ANALYTICS', view: 'AI Report' },
  ];

  const toolsCommands: CommandItem[] = [
    { id: 'market', title: 'Market terminal', description: 'Global market hours and session tracking', icon: <Globe className="w-4 h-4" />, category: 'COMMANDS', view: 'Market' },
    { id: 'settings', title: 'Settings', description: 'Manage your profile and application preferences', icon: <Settings className="w-4 h-4" />, category: 'COMMANDS', view: 'Settings' },
  ];

  const filteredItems = useMemo(() => {
    const q = query.toLowerCase();
    
    // Filter static commands
    const allStatic = [...mainCommands, ...analyticsCommands, ...toolsCommands];
    const filteredStatic = allStatic.filter(item => 
      item.title.toLowerCase().includes(q) || item.description.toLowerCase().includes(q)
    );

    // Filter trades (max 5)
    // IMPORTANT: Only include non-deleted trades (though trades prop should already be filtered)
    const filteredTrades = trades
      .filter(t => t.symbol.toLowerCase().includes(q))
      .slice(0, 5)
      .map(t => ({
        id: `trade-${t.id}`,
        title: t.symbol.toUpperCase(),
        description: `${t.type} position from ${new Date(t.entryDate).toLocaleDateString()}`,
        icon: <Zap className={cn("w-4 h-4", t.pnl && t.pnl > 0 ? "text-accent" : "text-accent-alt")} />,
        category: 'TRADES' as any,
        trade: t
      }));

    return [...filteredStatic, ...filteredTrades];
  }, [query, trades]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) {
        if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
          e.preventDefault();
          onClose(); // Inverted logic in parent usually handles toggle, but here we just need to signal open
        }
        return;
      }

      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => (prev + 1) % filteredItems.length);
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev => (prev - 1 + filteredItems.length) % filteredItems.length);
      }
      if (e.key === 'Enter' && filteredItems[selectedIndex]) {
        handleSelect(filteredItems[selectedIndex]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, selectedIndex, filteredItems]);

  const handleSelect = (item: any) => {
    if (item.view) {
      onNavigate(item.view);
    } else if (item.trade) {
      onTradeSelect(item.trade);
    }
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-start justify-center pt-[15vh] p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200" onClick={onClose} />
      
      <div className="relative w-full max-w-2xl bg-[#0a0a0a] border border-border rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-in slide-in-from-top-4 duration-300">
        {/* Search Input Area */}
        <div className="flex items-center p-6 border-b border-border bg-[#0d0d0d]">
          <Search className="w-5 h-5 text-text-muted mr-4" />
          <input 
            ref={inputRef}
            type="text"
            placeholder="Search pages, trades, or symbols..."
            className="flex-1 bg-transparent border-none text-lg font-medium text-white placeholder:text-text-muted/50 outline-none"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
          />
          <div className="flex items-center gap-1 ml-4">
             <span className="text-[10px] font-black text-text-muted bg-white/5 border border-border px-1.5 py-0.5 rounded leading-none">ESC</span>
          </div>
        </div>

        {/* Results Area */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto max-h-[450px] custom-scrollbar p-2">
          {filteredItems.length === 0 ? (
            <div className="p-12 text-center space-y-2">
               <Search className="w-10 h-10 text-text-muted/20 mx-auto" />
               <p className="text-sm font-bold text-text-muted uppercase tracking-widest">No results found for "{query}"</p>
               <p className="text-xs text-text-muted/40">Try searching for a different term or command.</p>
            </div>
          ) : (
            <div className="space-y-4 py-2">
              {['MAIN', 'ANALYTICS', 'TRADES', 'COMMANDS'].map((cat) => {
                const items = filteredItems.filter(item => item.category === cat);
                if (items.length === 0) return null;

                return (
                  <div key={cat} className="space-y-1">
                    <h3 className="px-4 text-[10px] font-black text-text-muted uppercase tracking-[3px] mb-2">{cat}</h3>
                    <div className="space-y-1">
                      {items.map((item) => {
                        const globalIndex = filteredItems.indexOf(item);
                        const isSelected = selectedIndex === globalIndex;
                        
                        return (
                          <div 
                            key={item.id}
                            onClick={() => handleSelect(item)}
                            className={cn(
                              "flex items-center gap-4 px-4 py-3 rounded-xl transition-all cursor-pointer group relative",
                              isSelected ? "bg-accent/10 border border-accent/20" : "hover:bg-white/5 border border-transparent"
                            )}
                          >
                             <div className={cn(
                               "w-10 h-10 rounded-xl flex items-center justify-center border transition-all",
                               isSelected ? "bg-accent/20 border-accent/40" : "bg-card border-border group-hover:border-text-muted"
                             )}>
                                {item.icon}
                             </div>
                             <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                   <h4 className={cn("text-xs font-black uppercase tracking-tight", isSelected ? "text-accent" : "text-white")}>
                                      {item.title}
                                   </h4>
                                   {isSelected && <ArrowRight className="w-3 h-3 text-accent animate-in slide-in-from-left-2" />}
                                </div>
                                <p className="text-[10px] text-text-muted font-bold truncate uppercase tracking-tighter opacity-60">
                                   {item.description}
                                </p>
                             </div>
                             {isSelected && (
                               <div className="hidden sm:flex items-center gap-1">
                                  <span className="text-[8px] font-black text-accent bg-accent/10 border border-accent/20 px-1.5 py-0.5 rounded leading-none">SELECT</span>
                               </div>
                             )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="p-4 border-t border-border bg-[#080808] flex items-center justify-between text-[9px] font-black text-text-muted uppercase tracking-widest">
           <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                 <div className="flex gap-1">
                    <span className="bg-white/5 border border-border px-1 rounded">↑</span>
                    <span className="bg-white/5 border border-border px-1 rounded">↓</span>
                 </div>
                 <span>Navigate</span>
              </div>
              <div className="flex items-center gap-2">
                 <span className="bg-white/5 border border-border px-1.5 rounded">↵</span>
                 <span>Select</span>
              </div>
              <div className="flex items-center gap-2">
                 <span className="bg-white/5 border border-border px-1.5 rounded">ESC</span>
                 <span>Close</span>
              </div>
           </div>
           <div className="flex items-center gap-2 opacity-40">
              <HistoryIcon className="w-3 h-3" />
              <span>Shadow History Active</span>
           </div>
        </div>
      </div>
    </div>
  );
}
