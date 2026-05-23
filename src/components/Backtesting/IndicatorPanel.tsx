import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Search,
  Zap,
  Clock,
  TrendingUp,
  Activity,
  Waves,
  BarChart3,
  Shield,
  Box,
  Settings2,
  Star,
  X,
  Layers,
} from 'lucide-react';
import { INDICATOR_LIST } from '../../lib/indicators';
import { cn } from '../../lib/utils';

interface IndicatorPanelProps {
  activeIndicators: Set<string>;
  onToggle: (name: string) => void;
  onOpenSettings?: (name: string) => void;
  isOpen: boolean;
  onTogglePanel: () => void;
  customIndicators?: Array<{ id: string; name: string; access: string; source: string; enabled: boolean }>;
}

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  'Session & Time': Clock,
  Trend: TrendingUp,
  Momentum: Activity,
  Volatility: Waves,
  Volume: BarChart3,
  'Support/Resistance': Shield,
  'Price Patterns': Box,
  'Custom Pine': Layers,
};

type TabId = 'all' | 'active' | 'favorites';

const FAVORITES_KEY = 'fx-journal-indicator-favorites';

function loadFavorites(): Set<string> {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    return new Set(raw ? JSON.parse(raw) : ['Session Range', 'Volume', 'EMA', 'RSI', 'VWAP']);
  } catch {
    return new Set(['Session Range', 'Volume']);
  }
}

export default function IndicatorPanel({
  activeIndicators,
  onToggle,
  onOpenSettings,
  isOpen,
  onTogglePanel,
  customIndicators = [],
}: IndicatorPanelProps) {
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<TabId>('all');
  const [favorites, setFavorites] = useState<Set<string>>(loadFavorites);

  const masterList = useMemo(() => {
    const list = [...INDICATOR_LIST];
    if (!list.some((i) => i.name === 'Session Range')) {
      list.unshift({
        category: 'Session & Time',
        name: 'Session Range',
        description: 'FXN Asian, London & NY session boxes with PDH/PDL & ADR',
      });
    }
    if (!list.some((i) => i.name === 'Volume')) {
      list.push({
        category: 'Volume',
        name: 'Volume',
        description: 'Volume histogram — always available, toggle visibility',
      });
    }
    customIndicators.forEach((ind) => {
      if (!list.some((i) => i.name === ind.name)) {
        list.push({ category: 'Custom Pine', name: ind.name, description: `${ind.access} script` });
      }
    });
    return list;
  }, [customIndicators]);

  const toggleFavorite = (name: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      localStorage.setItem(FAVORITES_KEY, JSON.stringify([...next]));
      return next;
    });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return masterList.filter((i) => {
      const matchSearch =
        !q ||
        i.name.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q);
      if (!matchSearch) return false;
      if (tab === 'active') return activeIndicators.has(i.name);
      if (tab === 'favorites') return favorites.has(i.name);
      return true;
    });
  }, [masterList, search, tab, activeIndicators, favorites]);

  const grouped = useMemo(() => {
    const cats = Array.from(new Set(filtered.map((i) => i.category)));
    return cats.map((cat) => ({ category: cat, items: filtered.filter((i) => i.category === cat) }));
  }, [filtered]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            className="fixed inset-0 z-[90] bg-black/40 backdrop-blur-[2px] lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onTogglePanel}
          />
          <motion.div
            className="fixed right-0 top-0 bottom-0 z-[95] w-full max-w-[380px] flex flex-col bg-[#13151a] border-l border-white/10 shadow-[-20px_0_60px_rgba(0,0,0,0.5)]"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 36 }}
          >
            {/* Header — TradingView style */}
            <div className="shrink-0 p-4 border-b border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-white uppercase tracking-wider">Indicators</h3>
                <button
                  onClick={onTogglePanel}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-white/40 hover:text-white hover:bg-white/5"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/25" />
                <input
                  type="text"
                  autoFocus
                  placeholder="Search indicators..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full h-10 bg-[#0a0b0d] border border-white/10 rounded-xl pl-10 pr-9 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-accent/40 focus:ring-1 focus:ring-accent/20"
                />
                {search && (
                  <button
                    onClick={() => setSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-white/30 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex gap-1 p-0.5 bg-black/40 rounded-lg">
                {(['all', 'active', 'favorites'] as TabId[]).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTab(t)}
                    className={cn(
                      'flex-1 py-1.5 rounded-md text-[10px] font-black uppercase tracking-wider transition-all',
                      tab === t ? 'bg-white/10 text-white' : 'text-white/35 hover:text-white/60'
                    )}
                  >
                    {t === 'all' ? 'All' : t === 'active' ? `On (${activeIndicators.size})` : 'Favorites'}
                  </button>
                ))}
              </div>
            </div>

            {/* Results */}
            <div className="flex-1 overflow-y-auto custom-scrollbar">
              {search && filtered.length > 0 && (
                <div className="px-4 pt-3 pb-1">
                  <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest">
                    {filtered.length} result{filtered.length !== 1 ? 's' : ''}
                  </p>
                </div>
              )}

              {filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
                  <Search className="w-10 h-10 text-white/10 mb-3" />
                  <p className="text-sm font-bold text-white/40">No indicators found</p>
                  <p className="text-[11px] text-white/25 mt-1">Try &quot;EMA&quot;, &quot;session&quot;, or &quot;volume&quot;</p>
                </div>
              ) : (
                <div className="p-3 space-y-5">
                  {grouped.map(({ category, items }) => {
                    const Icon = CATEGORY_ICONS[category] || Zap;
                    return (
                      <div key={category}>
                        <div className="flex items-center gap-2 px-2 mb-2">
                          <Icon className="w-3.5 h-3.5 text-white/30" />
                          <span className="text-[10px] font-black text-white/35 uppercase tracking-[0.2em]">
                            {category}
                          </span>
                        </div>
                        <div className="space-y-0.5">
                          {items.map((indicator) => {
                            const isActive = activeIndicators.has(indicator.name);
                            const isFav = favorites.has(indicator.name);
                            return (
                              <motion.button
                                key={indicator.name}
                                layout
                                onClick={() => onToggle(indicator.name)}
                                className={cn(
                                  'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors group',
                                  isActive ? 'bg-accent/10 hover:bg-accent/15' : 'hover:bg-white/[0.04]'
                                )}
                              >
                                <div
                                  className={cn(
                                    'w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border',
                                    isActive
                                      ? 'bg-accent/20 border-accent/30 text-accent'
                                      : 'bg-white/[0.03] border-white/5 text-white/40'
                                  )}
                                >
                                  <Icon className="w-4 h-4" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span
                                      className={cn(
                                        'text-[13px] font-bold truncate',
                                        isActive ? 'text-accent' : 'text-white/90'
                                      )}
                                    >
                                      {indicator.name}
                                    </span>
                                    {isActive && (
                                      <span className="text-[8px] font-black uppercase px-1.5 py-0.5 rounded bg-accent/20 text-accent">
                                        On
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-white/35 truncate">{indicator.description}</p>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  {indicator.name === 'Session Range' && (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onOpenSettings?.(indicator.name);
                                      }}
                                      className="p-1.5 rounded-lg text-white/30 hover:text-white hover:bg-white/10 opacity-0 group-hover:opacity-100 transition-all"
                                    >
                                      <Settings2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  <button
                                    onClick={(e) => toggleFavorite(indicator.name, e)}
                                    className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
                                  >
                                    <Star
                                      className={cn(
                                        'w-3.5 h-3.5',
                                        isFav ? 'fill-yellow-400 text-yellow-400' : 'text-white/20'
                                      )}
                                    />
                                  </button>
                                </div>
                              </motion.button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="shrink-0 p-4 border-t border-white/10 flex gap-2">
              <button
                onClick={() => {
                  [...activeIndicators].forEach((name) => {
                    if (name !== 'Volume') onToggle(name);
                  });
                }}
                disabled={activeIndicators.size === 0}
                className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-[10px] font-black uppercase tracking-widest text-white/50 hover:text-white disabled:opacity-30"
              >
                Clear All
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
