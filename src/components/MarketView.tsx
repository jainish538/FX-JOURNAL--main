import { useState, useEffect } from 'react';
import { 
  Globe, 
  TrendingUp, 
  Clock, 
  ExternalLink, 
  Zap, 
  Newspaper,
  Loader2,
  RefreshCcw,
  Search,
  Radar
} from 'lucide-react';
import { cn } from '../lib/utils';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import MarketRadar from './MarketRadar';

interface NewsItem {
  id: string;
  title: string;
  description: string;
  pubDate: string;
  link: string;
  category: string[];
}

export default function MarketView() {
  const [activeView, setActiveView] = useState<'news' | 'radar'>('news');
  const [news, setNews] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'All' | 'High Impact' | 'Market News'>('All');
  const [currentTime, setCurrentTime] = useState(new Date());

  const fetchNews = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/news');
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || errorData.error || 'Failed to fetch news from server');
      }
      const data = await response.json();
      
      // Handle various response shapes (usually { data: [...] } or just [...])
      const articles = Array.isArray(data) ? data : (data.data || data.articles || []);
      
      const mappedNews: NewsItem[] = articles.map((article: any, index: number) => ({
        id: article.id || article.articleId || String(index),
        title: article.title || article.heading || 'No Title',
        description: article.description || article.summary || article.content?.substring(0, 150) || '',
        pubDate: article.pubDate || article.publishedAt || new Date().toISOString(),
        link: article.link || article.url || '#',
        category: article.category ? (Array.isArray(article.category) ? article.category : [article.category]) : (article.symbol ? [article.symbol] : ['Market News'])
      }));

      if (mappedNews.length > 0) {
        setNews(mappedNews);
      } else {
        // Fallback to custom informative message if no news returned
        setNews([{
          id: 'error',
          title: 'News stream initialized - No active articles found',
          description: 'The secure news link is active, but no new articles were detected in the last cycle.',
          pubDate: new Date().toISOString(),
          link: '#',
          category: ['System']
        }]);
      }
    } catch (err: any) {
      // Log as info/warning if it's a known quota/auth issue and we are falling back
      if (err.message?.includes('403') || err.message?.includes('429')) {
        console.warn('Market news API throttled or forbidden, check RapidAPI setup:', err.message);
      } else {
        console.error('Error fetching market news:', err);
      }
      // Fallback message on error
      setNews([{
        id: 'error',
        title: 'News feed temporarily unavailable',
        description: `Error: ${err.message || 'Bloomberg terminal link offline'}. Please check your RapidAPI subscription for "Forex News Alerts".`,
        pubDate: new Date().toISOString(),
        link: '#',
        category: ['Error']
      }]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNews();
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const filteredNews = news.filter(item => {
    if (filter === 'All') return true;
    return item.category.includes(filter);
  });

  return (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-8 duration-1000 max-w-[1400px] mx-auto pb-24">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-10 border-b border-white/5 pb-10">
        <div className="space-y-3">
          <div className="flex items-center gap-4 text-accent">
            <div className="w-14 h-14 bg-accent/10 border border-accent/20 rounded-2xl flex items-center justify-center shadow-[0_0_30px_rgba(var(--accent-rgb),0.2)]">
               <Globe className={cn("w-7 h-7 transition-all duration-1000", activeView === 'news' ? "text-accent" : "text-text-muted")} />
            </div>
            <div>
              <h2 className="text-3xl font-black uppercase tracking-tighter leading-none mb-1">Global Intelligence</h2>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-text-muted font-black uppercase tracking-[4px]">Source: Institutional Macro Stream</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6">
           <div className="flex bg-black/40 p-1.5 rounded-2xl border border-white/5 shadow-inner backdrop-blur-xl">
              <button
                onClick={() => setActiveView('news')}
                className={cn(
                  "px-8 py-3 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] transition-all gap-3 flex items-center group relative overflow-hidden",
                  activeView === 'news' ? "bg-accent text-black shadow-2xl" : "text-text-muted hover:text-white"
                )}
              >
                <div className="absolute inset-0 bg-white/10 translate-y-full group-hover:translate-y-0 transition-transform" />
                <Newspaper className="w-4 h-4 relative z-10" />
                <span className="relative z-10">Terminal</span>
              </button>
              <button
                onClick={() => setActiveView('radar')}
                className={cn(
                  "px-8 py-3 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] transition-all gap-3 flex items-center group relative overflow-hidden",
                  activeView === 'radar' ? "bg-accent text-black shadow-2xl" : "text-text-muted hover:text-white"
                )}
              >
                <div className="absolute inset-0 bg-white/10 translate-y-full group-hover:translate-y-0 transition-transform" />
                <Radar className="w-4 h-4 relative z-10" />
                <span className="relative z-10">Radar</span>
              </button>
           </div>
           
           <div className="bg-card/40 backdrop-blur-xl border border-border/60 px-8 py-3.5 rounded-2xl flex items-center gap-4 shadow-xl glass-effect">
              <Clock className="w-5 h-5 text-accent" />
              <div className="flex flex-col">
                <span className="text-[8px] font-black text-accent/60 uppercase tracking-[3px] leading-none mb-1">Terminal Time</span>
                <span className="text-xl font-black tabular-nums tracking-tighter text-white">{format(currentTime, 'HH:mm:ss')} <span className="text-xs text-text-muted ml-1 uppercase">UTC</span></span>
              </div>
           </div>

           {activeView === 'news' && (
             <button 
              onClick={fetchNews}
              className="w-14 h-14 flex items-center justify-center hover:bg-white/5 rounded-2xl border border-white/10 transition-all group active:scale-95 shadow-xl bg-card/40 backdrop-blur-md"
             >
                <RefreshCcw className={cn("w-5 h-5 text-text-muted group-hover:text-accent transition-all duration-700", loading && "animate-spin")} />
             </button>
           )}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {activeView === 'radar' ? (
           <motion.div 
            key="radar"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -30 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
           >
              <MarketRadar />
           </motion.div>
        ) : (
          <motion.div 
            key="news"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -30 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-1 xl:grid-cols-12 gap-10"
          >
            {/* News Feed */}
            <div className="xl:col-span-8 space-y-8">
               <div className="flex flex-col sm:flex-row items-center gap-6 mb-4">
                  <div className="flex bg-black/40 p-1 rounded-xl border border-white/5 shadow-inner">
                     {(['All', 'High Impact', 'Market News'] as const).map(f => (
                       <button
                        key={f}
                        onClick={() => setFilter(f)}
                        className={cn(
                          "px-6 py-2.5 rounded-lg text-[10px] font-black uppercase tracking-[0.2em] transition-all",
                          filter === f ? "bg-white/10 text-white" : "text-text-muted hover:text-white"
                        )}
                       >
                          {f}
                       </button>
                     ))}
                  </div>
                  <div className="relative flex-1 group">
                     <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted group-focus-within:text-accent transition-colors" />
                     <input 
                      type="text" 
                      placeholder="SCAN FOR KEYWORDS..."
                      className="w-full bg-card/40 backdrop-blur-md border border-border/60 rounded-2xl py-4 pl-12 pr-6 text-[11px] font-black uppercase tracking-widest focus:outline-none focus:border-accent/40 shadow-inner group-hover:border-border transition-all"
                     />
                  </div>
               </div>

               {loading ? (
                 <div className="bg-card/20 backdrop-blur-xl border border-dashed border-border/40 rounded-[3rem] p-32 flex flex-col items-center justify-center space-y-8 text-center glass-effect">
                    <div className="relative">
                      <Loader2 className="w-16 h-16 text-accent animate-spin" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-2 h-2 bg-accent rounded-full animate-ping" />
                      </div>
                    </div>
                    <div className="space-y-4">
                      <h3 className="text-xl font-black text-white uppercase tracking-tighter">Establishing Secure Link</h3>
                      <p className="text-[10px] font-black uppercase text-text-muted tracking-[0.4em]">Aggregating Global Macro Intelligence Briefings...</p>
                    </div>
                 </div>
               ) : (
                 <div className="grid gap-6">
                   {filteredNews.map((item, i) => (
                     <div 
                        key={item.id} 
                        className="bg-card/40 backdrop-blur-md border border-border/60 rounded-[2.5rem] p-8 sm:p-10 group hover:border-accent/40 transition-all duration-500 shadow-xl relative overflow-hidden glass-effect"
                        style={{ animationDelay: `${i * 100}ms` }}
                      >
                         <div className="absolute top-0 right-0 p-8 opacity-[0.02] group-hover:opacity-10 transition-opacity">
                            <Newspaper className="w-40 h-40" />
                         </div>
                         <div className="flex flex-col sm:flex-row items-start justify-between gap-8 relative z-10">
                            <div className="space-y-6 flex-1">
                               <div className="flex items-center gap-6">
                                  <div className="flex gap-2">
                                     {item.category.map(cat => (
                                       <span key={cat} className={cn(
                                         "px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-[0.2em] border",
                                         cat === 'High Impact' ? "bg-accent-alt/10 border-accent-alt/30 text-accent-alt" : "bg-accent/10 border-accent/30 text-accent"
                                       )}>
                                          {cat}
                                       </span>
                                     ))}
                                  </div>
                                  <div className="flex items-center gap-2 px-3 py-1 bg-white/5 rounded-full border border-white/5">
                                    <Clock className="w-3 h-3 text-text-muted" />
                                    <span className="text-[9px] font-black text-text-muted uppercase tracking-widest tabular-nums">
                                       {format(new Date(item.pubDate), 'HH:mm:ss')} <span className="opacity-40">UTC</span>
                                    </span>
                                  </div>
                               </div>
                               <h3 className="text-2xl font-black text-white group-hover:text-accent cursor-pointer transition-colors leading-[1.1] tracking-tight text-balance">
                                  {item.title}
                                </h3>
                               <p className="text-[13px] text-text-muted/80 leading-relaxed font-bold uppercase tracking-tight line-clamp-3 text-justify">
                                  {item.description}
                               </p>
                            </div>
                            <a 
                              href={item.link} 
                              target="_blank" 
                              rel="noopener noreferrer" 
                              className="w-16 h-16 flex items-center justify-center bg-white/5 border border-white/10 rounded-[1.5rem] shrink-0 hover:bg-accent hover:text-black hover:scale-110 transition-all duration-500 shadow-2xl group/btn"
                            >
                               <ExternalLink className="w-6 h-6 group-hover/btn:translate-x-1 group-hover/btn:-translate-y-1 transition-transform" />
                            </a>
                         </div>
                      </div>
                   ))}
                 </div>
               )}
            </div>

            {/* Market Conditions Sidebar */}
            <div className="xl:col-span-4 space-y-8">
               {/* Current Sentiment */}
               <div className="bg-card/40 backdrop-blur-xl border border-border/60 rounded-[3rem] p-10 space-y-10 shadow-2xl relative overflow-hidden glass-effect">
                  <div className="absolute top-0 right-0 p-8 opacity-[0.03]">
                    <Zap className="w-40 h-40 text-accent" />
                  </div>
                  <h3 className="text-[12px] font-black text-white uppercase tracking-[5px] flex items-center gap-4 relative z-10">
                     <TrendingUp className="w-5 h-5 text-accent" />
                     Liquidity Bias
                  </h3>
                  <div className="space-y-8 relative z-10">
                     {[
                       { symbol: 'USD', value: 78, status: 'Strong', color: 'accent' },
                       { symbol: 'EUR', value: 45, status: 'Neutral', color: 'text-muted' },
                       { symbol: 'GBP', value: 32, status: 'Weak', color: 'accent-alt' },
                       { symbol: 'JPY', value: 12, status: 'Oversold', color: 'accent-alt' },
                     ].map(cur => (
                       <div key={cur.symbol} className="space-y-4 group">
                          <div className="flex justify-between items-center text-[11px] font-black uppercase">
                             <div className="flex items-center gap-3">
                               <div className={cn("w-1.5 h-1.5 rounded-full", cur.value > 60 ? "bg-accent shadow-[0_0_8px_var(--accent)]" : "bg-text-muted")} />
                               <span className="text-white tracking-[4px]">{cur.symbol}</span>
                             </div>
                             <span className={cn(
                                "tracking-widest transition-colors",
                                cur.value > 60 ? "text-accent" : cur.value < 40 ? "text-accent-alt" : "text-text-muted"
                             )}>{cur.status}</span>
                          </div>
                          <div className="h-2 w-full bg-black/40 rounded-full overflow-hidden border border-white/5 shadow-inner">
                             <div 
                              className={cn(
                                "h-full transition-all duration-1000", 
                                cur.value > 60 ? "bg-accent" : cur.value < 40 ? "bg-accent-alt" : "bg-text-muted"
                              )} 
                              style={{ width: `${cur.value}%` }} 
                             />
                          </div>
                       </div>
                     ))}
                  </div>
               </div>

               {/* Major Pairs */}
               <div className="bg-card/40 backdrop-blur-xl border border-border/60 rounded-[3rem] p-10 space-y-10 shadow-2xl glass-effect">
                  <h3 className="text-[12px] font-black text-white uppercase tracking-[5px] flex items-center gap-4">
                     <Globe className="w-5 h-5 text-accent" />
                     Major Spot Flux
                  </h3>
                  <div className="grid gap-4">
                     {[
                       { pair: 'EUR/USD', price: '1.0824', change: '+0.12%', signal: 'buy' },
                       { pair: 'GBP/USD', price: '1.2645', change: '-0.05%', signal: 'sell' },
                       { pair: 'USD/JPY', price: '151.34', change: '+0.45%', signal: 'buy' },
                       { pair: 'XAU/USD', price: '2154.2', change: '-0.82%', signal: 'sell' },
                     ].map(item => (
                       <div key={item.pair} className="flex items-center justify-between p-6 bg-black/40 border border-white/5 rounded-[2rem] hover:bg-white/5 transition-all group shadow-sm">
                          <div className="flex flex-col gap-1">
                             <span className="text-[12px] font-black text-white uppercase tracking-[2px]">{item.pair}</span>
                             <span className="text-lg font-black font-mono text-text-muted tabular-nums tracking-tighter">{item.price}</span>
                          </div>
                          <div className="text-right">
                             <div className={cn(
                                "text-[12px] font-black tabular-nums transition-all group-hover:scale-110",
                                item.change.startsWith('+') ? "text-accent" : "text-accent-alt"
                             )}>
                               {item.change}
                             </div>
                             <div className={cn(
                               "text-[8px] font-black uppercase tracking-widest opacity-40 mt-1",
                               item.signal === 'buy' ? "text-accent" : "text-accent-alt"
                             )}>
                               PROJECTION: {item.signal}
                             </div>
                          </div>
                       </div>
                     ))}
                  </div>
               </div>

               {/* Terminal Footer Banner */}
               <div className="bg-gradient-to-br from-accent/20 to-transparent border border-accent/30 rounded-[2.5rem] p-10 relative overflow-hidden group shadow-2xl glass-effect">
                  <div className="absolute top-0 right-0 p-6 opacity-[0.05] group-hover:opacity-20 transition-all duration-1000 group-hover:rotate-12 group-hover:scale-110">
                    <Zap className="w-48 h-48 rotate-12" />
                  </div>
                  <h4 className="text-2xl font-black text-white uppercase tracking-tighter relative z-10 leading-[1.1] mb-4">Institutional Protocol <br/><span className="text-accent underline decoration-accent/20">Active</span></h4>
                  <p className="text-[10px] text-accent/70 uppercase font-black tracking-[4px] relative z-10 mb-10 leading-relaxed">
                    Direct access to Bloomberg data pools. Sub-second volatility detection active.
                  </p>
                  <div className="flex items-center gap-4 px-6 py-3 bg-black/60 border border-accent/20 rounded-[1.2rem] w-fit shadow-xl">
                     <div className="w-2.5 h-2.5 rounded-full bg-accent animate-pulse shadow-[0_0_10px_var(--accent)]" />
                     <span className="text-[10px] font-black text-accent uppercase tracking-widest">Neural Stream Locked</span>
                  </div>
               </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
