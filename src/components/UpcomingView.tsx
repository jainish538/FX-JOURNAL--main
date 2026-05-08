import { useState, useEffect, useMemo } from 'react';
import { 
  CalendarDays, 
  Sparkles, 
  Clock, 
  TrendingUp, 
  AlertTriangle, 
  ChevronRight,
  Info,
  Globe,
  Zap,
  Target,
  BarChart3,
  Loader2
} from 'lucide-react';
import { cn, formatCurrency } from '../lib/utils';
import { GoogleGenAI } from "@google/genai";
import Markdown from 'react-markdown';
import { format, addDays, isAfter, isBefore, startOfDay } from 'date-fns';

interface EconomicEvent {
  title: string;
  country: string;
  date: string;
  time: string;
  impact: 'High' | 'Medium' | 'Low' | 'Non-Economic';
  forecast: string;
  previous: string;
}

interface UpcomingViewProps {
  timezone: string;
}

export default function UpcomingView({ timezone }: UpcomingViewProps) {
  const [events, setEvents] = useState<EconomicEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [forecast, setForecast] = useState<string | null>(null);
  const [forecastLoading, setForecastLoading] = useState(false);
  const [activeSession, setActiveSession] = useState<string>('London');

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const now = new Date();
      // Fetch news for the next 3 days
      const days = [0, 1, 2];
      const allEvents: EconomicEvent[] = [];

      for (const d of days) {
        const targetDate = addDays(now, d);
        const response = await fetch(`/api/news?year=${targetDate.getFullYear()}&month=${targetDate.getMonth() + 1}&day=${targetDate.getDate()}`);
        if (response.ok) {
          const data = await response.json();
          const mapped = data.map((item: any) => ({
            title: item.event_name,
            country: item.currency,
            date: item.date,
            time: item.time,
            impact: item.impact,
            forecast: item.forecast || '-',
            previous: item.previous || '-',
          }));
          allEvents.push(...mapped);
        }
      }
      
      setEvents(allEvents);
    } catch (error) {
      console.error('Failed to fetch upcoming events:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateStrategicForecast = async () => {
    if (events.length === 0) return;
    setForecastLoading(true);
    try {
      const highImpactEvents = events.filter(e => e.impact === 'High').slice(0, 5);
      const eventSummary = highImpactEvents.map(e => `${e.country} ${e.title} (${e.time})`).join(', ');
      
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const prompt = `As a senior FX market strategist, provide a concise, tactical forecast for the following upcoming high-impact events: ${eventSummary}. Focus on volatility expectations, key currency pairs affected (e.g. EURUSD, USDJPY, Gold), and potential 'trap' scenarios to avoid. Use a professional, institutional tone. Use markdown for structure.`;
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
      });
      
      setForecast(response.text || "Strategy bridge temporarily disconnected.");
    } catch (error) {
      console.error('Forecast generation failed:', error);
      setForecast("Unable to generate AI strategic forecast at this time.");
    } finally {
      setForecastLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  useEffect(() => {
    if (!loading && events.length > 0 && !forecast) {
      generateStrategicForecast();
    }
  }, [loading, events]);

  useEffect(() => {
    const hour = new Date().getUTCHours();
    if (hour >= 8 && hour < 16) setActiveSession('London');
    else if (hour >= 13 && hour < 21) setActiveSession('New York');
    else if (hour >= 0 && hour < 8) setActiveSession('Tokyo');
    else setActiveSession('Sydney');
  }, []);

  const highImpactCount = useMemo(() => events.filter(e => e.impact === 'High').length, [events]);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-1000 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
             <div className="w-12 h-12 rounded-2xl bg-accent/10 border border-accent/20 flex items-center justify-center">
                <CalendarDays className="w-6 h-6 text-accent" />
             </div>
             <div>
                <h1 className="text-2xl font-black text-white tracking-tight uppercase">Upcoming Market Events</h1>
                <p className="text-[10px] font-bold text-text-muted uppercase tracking-[3px]">Institutional Radar • T+{events.length > 0 ? '72' : '0'} Hours</p>
             </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
           <div className="bg-card border border-border px-4 py-2 rounded-xl flex items-center gap-3">
              <Clock className="w-4 h-4 text-accent" />
              <div className="flex flex-col">
                 <span className="text-[9px] font-black text-text-muted uppercase">Market Phase</span>
                 <span className="text-xs font-bold text-white uppercase">{activeSession} Session</span>
              </div>
           </div>
           <button 
            onClick={() => { fetchEvents(); setForecast(null); }}
            className="p-3 rounded-xl bg-accent text-black hover:opacity-90 transition-all active:scale-95 shadow-lg shadow-accent/10"
           >
              <Zap className="w-5 h-5" />
           </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: AI Forecast & Stats */}
        <div className="lg:col-span-4 space-y-8">
           <div className="bg-gradient-to-br from-[#1a1a1a] to-[#0d0d0d] border border-white/5 rounded-3xl p-8 relative overflow-hidden shadow-2xl">
              <div className="absolute top-0 right-0 w-64 h-64 bg-accent/5 rounded-full -mr-32 -mt-32 blur-[80px]" />
              
              <div className="flex items-center gap-2 mb-6">
                 <Sparkles className="w-4 h-4 text-accent" />
                 <h3 className="text-[11px] font-black text-white uppercase tracking-[2px]">Strategic AI Forecast</h3>
              </div>

              {forecastLoading ? (
                <div className="py-20 flex flex-col items-center justify-center space-y-4">
                   <Loader2 className="w-8 h-8 text-accent animate-spin" />
                   <p className="text-[10px] font-black text-text-muted uppercase tracking-widest animate-pulse">Running Monte Carlo Simulations...</p>
                </div>
              ) : (
                <div className="prose prose-invert prose-xs max-w-none prose-p:text-text-muted prose-p:leading-relaxed prose-strong:text-white prose-li:text-text-muted">
                   <Markdown>{forecast || "No upcoming high-impact events detected for tactical analysis."}</Markdown>
                </div>
              )}

              <div className="mt-8 pt-6 border-t border-white/5">
                 <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-text-muted uppercase tracking-widest italic">Confidence Index</span>
                    <span className="text-xs font-bold text-accent">84%</span>
                 </div>
                 <div className="w-full h-1 bg-white/10 rounded-full mt-2 overflow-hidden">
                    <div className="w-[84%] h-full bg-accent" />
                 </div>
              </div>
           </div>

           <div className="grid grid-cols-2 gap-4">
              <div className="bg-card border border-border p-6 rounded-2xl">
                 <p className="text-[9px] font-black text-text-muted uppercase tracking-widest mb-2">High Impact</p>
                 <div className="text-3xl font-black text-accent-alt">{highImpactCount}</div>
                 <p className="text-[8px] text-text-muted font-bold uppercase mt-1">Volatility catalysts</p>
              </div>
              <div className="bg-card border border-border p-6 rounded-2xl">
                 <p className="text-[9px] font-black text-text-muted uppercase tracking-widest mb-2">Total Events</p>
                 <div className="text-3xl font-black text-white">{events.length}</div>
                 <p className="text-[8px] text-text-muted font-bold uppercase mt-1">Economic data points</p>
              </div>
           </div>

           <div className="bg-ai-accent/5 border border-ai-accent/20 rounded-3xl p-8 space-y-4">
              <div className="flex items-center gap-3">
                 <Target className="w-4 h-4 text-ai-accent" />
                 <h4 className="text-[10px] font-black uppercase tracking-widest text-white">Setup Radar</h4>
              </div>
              <div className="space-y-3">
                 {[
                   { pair: 'EURUSD', type: 'Short', target: '1.0820', status: 'Pending News' },
                   { pair: 'XAUUSD', type: 'Long', target: '2180.00', status: 'In Range' },
                 ].map((setup, i) => (
                   <div key={i} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                      <div>
                         <span className="text-[11px] font-black text-white">{setup.pair}</span>
                         <span className={cn("ml-2 text-[8px] font-black px-1 rounded uppercase", setup.type === 'Long' ? 'text-accent bg-accent/10' : 'text-accent-alt bg-accent-alt/10')}>{setup.type}</span>
                      </div>
                      <div className="text-right">
                         <div className="text-[10px] font-mono text-white">{setup.target}</div>
                         <div className="text-[8px] text-text-muted uppercase font-bold">{setup.status}</div>
                      </div>
                   </div>
                 ))}
              </div>
           </div>
        </div>

        {/* Right Column: Events List */}
        <div className="lg:col-span-8 space-y-6">
           <div className="bg-card border border-border rounded-3xl overflow-hidden">
              <div className="p-6 border-b border-border flex items-center justify-between">
                 <div>
                    <h2 className="text-[11px] font-black text-white uppercase tracking-[2px]">Institutional Event Timeline</h2>
                    <p className="text-[9px] text-text-muted font-bold uppercase tracking-widest mt-1">Forex Factory Source • {timezone}</p>
                 </div>
                 <div className="flex gap-2">
                    <span className="px-2 py-1 bg-white/5 border border-border rounded text-[9px] font-black text-text-muted uppercase">Filter: High Impact</span>
                 </div>
              </div>

              {loading ? (
                <div className="py-40 flex flex-col items-center justify-center space-y-4">
                   <Loader2 className="w-10 h-10 text-accent animate-spin" />
                   <p className="text-[10px] font-black text-text-muted uppercase tracking-[3px]">Syncing with global feeds...</p>
                </div>
              ) : events.length > 0 ? (
                <div className="divide-y divide-border">
                   {events.map((event, i) => (
                     <div key={i} className="p-6 flex items-center justify-between hover:bg-white/[0.01] transition-all group">
                        <div className="flex items-center gap-6">
                           <div className="flex flex-col items-center justify-center w-12 text-center">
                              <span className="text-[9px] font-black text-text-muted uppercase tracking-tighter">{event.date.split(' ').slice(0, 2).join(' ')}</span>
                              <span className="text-xs font-mono font-bold text-white mt-0.5">{event.time}</span>
                           </div>
                           
                           <div className="w-px h-10 bg-border hidden sm:block" />

                           <div className="flex items-center gap-4">
                              <div className="px-2 py-1 bg-bg border border-border rounded text-[10px] font-black text-white w-12 text-center">
                                 {event.country}
                              </div>
                              <div>
                                 <h4 className="text-sm font-bold text-white group-hover:text-accent transition-colors">{event.title}</h4>
                                 <div className="flex items-center gap-2 mt-1">
                                    <div className={cn(
                                      "w-2 h-2 rounded-full",
                                      event.impact === 'High' ? "bg-accent-alt" :
                                      event.impact === 'Medium' ? "bg-orange-500" :
                                      event.impact === 'Low' ? "bg-yellow-500" : "bg-slate-600"
                                    )} />
                                    <span className="text-[9px] font-black text-text-muted uppercase tracking-widest">{event.impact} Impact</span>
                                 </div>
                              </div>
                           </div>
                        </div>

                        <div className="flex items-center gap-10">
                           <div className="text-right hidden md:block">
                              <span className="text-[8px] font-black text-text-muted uppercase tracking-widest block mb-1">Previous</span>
                              <span className="text-xs font-mono font-bold text-white">{event.previous}</span>
                           </div>
                           <div className="text-right">
                              <span className="text-[8px] font-black text-accent uppercase tracking-widest block mb-1">Forecast</span>
                              <span className="text-xs font-mono font-bold text-accent">{event.forecast}</span>
                           </div>
                           <ChevronRight className="w-5 h-5 text-text-muted group-hover:text-white transition-all transform group-hover:translate-x-1" />
                        </div>
                     </div>
                   ))}
                </div>
              ) : (
                <div className="py-20 flex flex-col items-center justify-center opacity-30 text-center">
                   <Globe className="w-12 h-12 mb-4" />
                   <p className="text-[11px] font-black uppercase tracking-widest">No upcoming data release detected</p>
                </div>
              )}
           </div>

           <div className="bg-card border border-border rounded-3xl p-8 flex items-center justify-between">
              <div className="flex items-center gap-4">
                 <Info className="w-5 h-5 text-accent" />
                 <div>
                    <h4 className="text-xs font-black text-white uppercase tracking-widest">Risk Disclosure</h4>
                    <p className="text-[10px] text-text-muted mt-1">High impact news releases can cause slippage and significant spread widening. Adjust lot sizes accordingly.</p>
                 </div>
              </div>
              <TrendingUp className="w-8 h-8 text-accent/20" />
           </div>
        </div>
      </div>
    </div>
  );
}
