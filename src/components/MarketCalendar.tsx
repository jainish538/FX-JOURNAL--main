import { useState, useEffect } from 'react';
import { cn } from '../lib/utils';
import { Globe, Clock, Sparkles, Loader2, Calendar, Newspaper, BarChart3, TrendingUp, Info, AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';
import { format } from 'date-fns';
import { aiService } from '../services/aiService';
import Markdown from 'react-markdown';

interface EconomicEvent {
  title: string;
  country: string;
  date: string;
  time: string;
  impact: 'High' | 'Medium' | 'Low' | 'Non-Economic';
  forecast: string;
  previous: string;
  actual?: string;
  unit?: string;
}

interface MarketCalendarProps {
  timezone: string;
}

export default function MarketCalendar({ timezone }: MarketCalendarProps) {
  const [pulse, setPulse] = useState<string | null>(null);
  const [events, setEvents] = useState<EconomicEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [activeSession, setActiveSession] = useState<'London' | 'New York' | 'Tokyo' | 'Sydney'>('London');
  const [tab, setTab] = useState<'Pulse' | 'Events'>('Pulse');
  const [error, setError] = useState<string | null>(null);

  const fetchPulse = async () => {
    setLoading(true);
    try {
      const prompt = "Provide a detailed macro-economic pulse report for FX and Commodity traders. Focus on key technical levels for Majros, Gold, and OIL, and highlight upcoming volatility catalysts for this session.";
      const text = await aiService.generateContent(prompt, { useSearch: true });
      setPulse(text);
    } catch (error) {
      console.error('Pulse Sync Error:', error);
      setPulse("semantic link to global liquidity pools temporarily offline.");
    } finally {
      setLoading(false);
    }
  };

  const fetchEvents = async () => {
    setEventsLoading(true);
    try {
      const now = new Date();
      const response = await fetch(`/api/news?year=${now.getFullYear()}&month=${now.getMonth() + 1}&day=${now.getDate()}`);
      if (!response.ok) throw new Error('Failed to fetch events');
      const data = await response.json();
      
      // Map API response to our format
      const mappedEvents = data.map((item: any) => {
        // Handle different possible field names from RapidAPI
        const impactValue = item.importance || item.impact || 'Low';
        let impact: 'High' | 'Medium' | 'Low' | 'Non-Economic' = 'Low';
        
        if (impactValue === 3 || String(impactValue).toLowerCase() === 'high') impact = 'High';
        else if (impactValue === 2 || String(impactValue).toLowerCase() === 'medium') impact = 'Medium';
        else if (impactValue === 1 || String(impactValue).toLowerCase() === 'low') impact = 'Low';

        // Attempt to parse time - often comes as Unix seconds in these APIs
        let displayTime = item.time || '';
        if (typeof item.time === 'number' || (!isNaN(Number(item.time)) && String(item.time).length >= 10)) {
           try {
             displayTime = format(new Date(Number(item.time) * 1000), 'HH:mm');
           } catch {
             displayTime = String(item.time);
           }
        }

        return {
          title: item.title || item.event_name || 'Economic Event',
          country: item.country || item.currency || 'ALL',
          date: item.date || now.toISOString().split('T')[0],
          time: displayTime,
          impact,
          forecast: item.forecast || '-',
          previous: item.previous || '-',
          actual: item.actual || '-',
          unit: item.unit || ''
        };
      });
      
      setEvents(mappedEvents);
      setError(null);
    } catch (error: any) {
      console.error('Events Sync Error:', error);
      setError(error.message || 'Failed to fetch events');
    } finally {
      setEventsLoading(false);
    }
  };

  useEffect(() => {
    fetchPulse();
    fetchEvents();
  }, [timezone]);

  // Determine current active session
  useEffect(() => {
    const hour = new Date().getUTCHours();
    if (hour >= 8 && hour < 16) setActiveSession('London');
    else if (hour >= 13 && hour < 21) setActiveSession('New York');
    else if (hour >= 0 && hour < 8) setActiveSession('Tokyo');
    else setActiveSession('Sydney');
  }, []);

  return (
    <div className="space-y-8 animate-in fade-in duration-1000 pb-20">
      {error && (
        <div className="bg-accent-alt/10 border border-accent-alt/20 p-6 rounded-2xl flex items-start gap-4">
          <AlertTriangle className="w-5 h-5 text-accent-alt shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="text-sm font-black text-white uppercase tracking-widest">Feed Synchronization Warning</h4>
            <p className="text-xs text-text-muted leading-relaxed">
              {error.includes('not subscribed') 
                ? 'Your RapidAPI key is active but not subscribed to the "Forex Factory Scraper" API. Please visit RapidAPI to enable the feed.' 
                : error.includes('Too many requests')
                ? 'RapidAPI rate limit exceeded. The feed will naturally recover in a few minutes thanks to our server-side caching.'
                : 'The institutional news feed is temporarily unavailable. Retrying with semantic bridge...'}
            </p>
            <button 
              onClick={() => { setError(null); fetchEvents(); }}
              className="mt-3 text-[10px] font-black uppercase text-accent hover:underline"
            >
              Force Re-Sync
            </button>
          </div>
        </div>
      )}
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-1">
           <div className="flex items-center bg-bg/50 border border-border p-1 rounded-xl mb-2 w-fit">
              <button 
                onClick={() => setTab('Pulse')}
                className={cn(
                  "px-4 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all",
                  tab === 'Pulse' ? "bg-accent text-black" : "text-text-muted hover:text-text"
                )}
              >
                Market Pulse
              </button>
              <button 
                onClick={() => setTab('Events')}
                className={cn(
                  "px-4 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all",
                  tab === 'Events' ? "bg-accent text-black" : "text-text-muted hover:text-text"
                )}
              >
                Economic Events
              </button>
           </div>
           <h2 className="text-[13px] font-black text-text-muted uppercase tracking-[3px] flex items-center gap-3">
              <span className={cn("w-2 h-2 rounded-full animate-pulse", tab === 'Pulse' ? 'bg-accent' : 'bg-ai-accent')} />
              {tab === 'Pulse' ? 'GLOBAL MARKET PULSE' : 'REAL-TIME ECONOMIC RADAR'}
           </h2>
           <p className="text-[10px] text-text-muted/60 font-bold uppercase tracking-widest">
             {tab === 'Pulse' ? 'Synthetic intelligence mapped to real-time liquidity' : 'Direct institutional impact feed from Forex Factory'}
           </p>
        </div>
        <div className="flex items-center gap-6">
           <div className="flex items-center gap-3 bg-card px-4 py-2 rounded-xl border border-border">
              <Clock className="w-4 h-4 text-accent" />
              <div className="flex flex-col">
                 <span className="text-[10px] font-black text-text-muted uppercase">Active Session</span>
                 <span className="text-xs font-bold text-white uppercase">{activeSession}</span>
              </div>
           </div>
           <button 
            onClick={tab === 'Pulse' ? fetchPulse : fetchEvents}
            disabled={loading || eventsLoading}
            className={cn(
              "p-2.5 rounded-xl text-white hover:opacity-90 transition-all active:scale-95 disabled:opacity-50",
              tab === 'Pulse' ? "bg-ai-accent" : "bg-accent"
            )}
           >
             <Sparkles className={cn("w-5 h-5", (loading || eventsLoading) && "animate-spin")} />
           </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
         {/* Live Intelligence Feed */}
         <div className="lg:col-span-2 space-y-8">
            {tab === 'Pulse' ? (
              <div className="bg-gradient-to-br from-[#121212] to-[#0a0a0a] border border-white/5 rounded-3xl p-10 relative overflow-hidden shadow-2xl min-h-[400px]">
                <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-accent/5 rounded-full -mr-64 -mt-64 blur-[120px] pointer-events-none" />
                <div className="flex items-center gap-3 mb-10 relative z-10">
                   <Globe className="w-5 h-5 text-accent" />
                   <h3 className="text-sm font-black uppercase tracking-[4px] text-white">Semantic Market Analysis</h3>
                </div>

                {loading ? (
                  <div className="py-20 flex flex-col items-center justify-center space-y-6">
                     <Loader2 className="w-12 h-12 text-accent animate-spin" />
                     <div className="text-center">
                        <p className="text-[11px] font-black uppercase tracking-[5px] text-white animate-pulse mb-2">Syncing Global Datasets</p>
                        <p className="text-[9px] font-bold text-text-muted uppercase tracking-widest">Grounding in real-time institutional flow...</p>
                     </div>
                  </div>
                ) : (
                  <div className="relative z-10 prose prose-invert max-w-none prose-h1:text-lg prose-h1:font-black prose-h1:text-accent prose-p:text-text-muted prose-p:text-sm prose-p:leading-relaxed prose-li:text-text-muted prose-li:text-sm prose-strong:text-white">
                     <Markdown>{pulse}</Markdown>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {eventsLoading ? (
                  <div className="bg-card border border-border rounded-3xl p-20 flex flex-col items-center justify-center space-y-4">
                    <Loader2 className="w-10 h-10 text-accent animate-spin" />
                    <span className="text-[10px] font-black text-text-muted uppercase tracking-widest">Scanning Forex Factory feed...</span>
                  </div>
                ) : events.length > 0 ? (
                  <div className="bg-card border border-border rounded-3xl overflow-hidden">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="bg-white/[0.02] border-b border-border">
                          <th className="px-6 py-4 text-[10px] font-black text-text-muted uppercase tracking-widest">Time</th>
                          <th className="px-6 py-4 text-[10px] font-black text-text-muted uppercase tracking-widest">Cur</th>
                          <th className="px-6 py-4 text-[10px] font-black text-text-muted uppercase tracking-widest">Impact</th>
                          <th className="px-6 py-4 text-[10px] font-black text-text-muted uppercase tracking-widest">Event</th>
                          <th className="px-6 py-4 text-[10px] font-black text-text-muted uppercase tracking-widest text-right">Actual / Forecast</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {events.map((event, idx) => (
                          <tr key={idx} className="hover:bg-white/[0.01] transition-colors group">
                            <td className="px-6 py-4 text-xs font-mono text-text-muted">{event.time}</td>
                            <td className="px-6 py-4">
                              <span className="px-1.5 py-0.5 bg-bg border border-border rounded text-[10px] font-black text-white">{event.country}</span>
                            </td>
                            <td className="px-6 py-4">
                              <div className={cn(
                                "w-3 h-3 rounded-[2px]",
                                event.impact === 'High' ? "bg-accent-alt shadow-[0_0_8px_rgba(231,76,60,0.5)]" :
                                event.impact === 'Medium' ? "bg-orange-500" :
                                event.impact === 'Low' ? "bg-yellow-500" : "bg-zinc-600"
                              )} title={event.impact} />
                            </td>
                            <td className="px-6 py-4 text-xs font-bold text-text group-hover:text-white transition-colors">{event.title}</td>
                            <td className="px-6 py-4 text-right tabular-nums">
                              <div className="flex flex-col items-end gap-0.5">
                                <span className={cn(
                                  "text-xs font-black",
                                  event.actual && event.forecast && event.actual > event.forecast ? "text-accent" : 
                                  event.actual && event.forecast && event.actual < event.forecast ? "text-accent-alt" : "text-text"
                                )}>
                                  {event.actual}
                                </span>
                                <span className="text-[9px] text-text-muted font-bold">F: {event.forecast}</span>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="bg-card border border-border rounded-3xl p-20 flex flex-col items-center justify-center space-y-4 text-center">
                    <Calendar className="w-12 h-12 text-text-muted opacity-20" />
                    <div>
                      <h4 className="text-sm font-black text-white uppercase tracking-widest">No Events Found</h4>
                      <p className="text-[10px] text-text-muted mt-2">No economic data releases scheduled for today.</p>
                    </div>
                  </div>
                )}
              </div>
            )}
         </div>

         {/* Market Radar Sidebar */}
         <div className="space-y-8">
            <div className="bg-card border border-border rounded-3xl p-8 space-y-8">
               <h3 className="text-[11px] font-black uppercase tracking-[2px] text-text-muted flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-accent" />
                  Market Radar
               </h3>
               
                  {/* Market Radar Sidebar items */}
                  {[
                    { pair: 'EURUSD', sentiment: 'Bullish', bias: '0.65', change: '+0.12%' },
                    { pair: 'XAUUSD', sentiment: 'Neutral', bias: '0.42', change: '-0.05%' },
                    { pair: 'USDJPY', sentiment: 'Bearish', bias: '0.28', change: '-0.45%' },
                  ].map((item, i) => (
                    <div key={item.pair} className="flex items-center justify-between p-4 bg-bg/50 border border-border rounded-2xl group hover:border-accent/40 transition-all">
                       <div className="space-y-1">
                          <div className="text-sm font-black text-white">{item.pair}</div>
                          <div className={cn(
                            "text-[10px] font-black uppercase tracking-tighter",
                            item.sentiment === 'Bullish' ? "text-accent" : item.sentiment === 'Bearish' ? "text-accent-alt" : "text-text-muted"
                          )}>{item.sentiment}</div>
                       </div>
                       <div className="text-right">
                          <div className="text-xs font-mono font-bold text-white">{item.change}</div>
                          <div className="w-16 h-1.5 bg-border rounded-full mt-2 overflow-hidden">
                             <div 
                              className={cn(
                                "h-full transition-all duration-1000",
                                item.sentiment === 'Bullish' ? "bg-accent" : item.sentiment === 'Bearish' ? "bg-accent-alt" : "bg-slate-500"
                              )} 
                              style={{ width: `${Number(item.bias) * 100}%` }}
                             />
                          </div>
                       </div>
                    </div>
                  ))}
               </div>

               <div className="bg-accent/5 border border-accent/20 rounded-3xl p-8 space-y-4">
                  <div className="flex items-center gap-3">
                     <Info className="w-4 h-4 text-accent" />
                     <h4 className="text-[10px] font-black uppercase tracking-widest text-white">Strategic Note</h4>
                  </div>
                  <p className="text-[12px] text-text-muted leading-relaxed italic">
                    "Liquidity typically thins during the London-NY overlap on Mondays. Expect wider spreads and increased stop-hunting activity."
                  </p>
               </div>
            </div>
         </div>
      </div>
  );
}
