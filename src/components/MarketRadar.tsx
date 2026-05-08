import { useState, useEffect } from 'react';
import { 
  Radar, 
  AlertTriangle, 
  Zap, 
  Target, 
  Clock, 
  TrendingUp,
  Loader2,
  RefreshCcw,
  ChevronDown,
  ChevronUp,
  BrainCircuit,
  CalendarDays,
  Globe
} from 'lucide-react';
import { aiService, MarketRadarData } from '../services/aiService';
import { cn } from '../lib/utils';
import { format, parseISO } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';

export default function MarketRadar() {
  const [data, setData] = useState<MarketRadarData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedEvent, setExpandedEvent] = useState<string | null>(null);

  const fetchAnalysis = async () => {
    setLoading(true);
    setError(null);
    try {
      const analysis = await aiService.getMarketRadarAnalysis();
      setData(analysis);
    } catch (err: any) {
      setError(err.message || "Failed to engage AI Market Radar");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalysis();
  }, []);

  if (loading && !data) {
    return (
      <div className="bg-card border border-border rounded-3xl p-12 flex flex-col items-center justify-center space-y-6 min-h-[400px]">
        <div className="relative">
          <div className="absolute inset-0 bg-accent/20 blur-3xl animate-pulse rounded-full" />
          <Loader2 className="w-12 h-12 text-accent animate-spin relative z-10" />
        </div>
        <div className="space-y-2 text-center">
          <h3 className="text-sm font-black text-white uppercase tracking-[0.2em]">Deploying AI Recon Probes</h3>
          <p className="text-[10px] text-text-muted font-bold uppercase tracking-widest animate-pulse">Scanning global economic calendars & institutional data streams...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card border border-border rounded-3xl overflow-hidden relative group">
      {/* Background Effect */}
      <div className="absolute top-0 right-0 p-8 opacity-[0.03] group-hover:opacity-[0.05] transition-opacity pointer-events-none">
        <Radar className="w-64 h-64 rotate-12" />
      </div>

      {/* Header */}
      <div className="px-8 py-6 border-b border-border flex items-center justify-between relative z-10 bg-card/50 backdrop-blur-sm">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-accent/10 rounded-2xl border border-accent/20">
            <BrainCircuit className="w-5 h-5 text-accent" />
          </div>
          <div>
            <h2 className="text-lg font-black text-white uppercase tracking-tight leading-none mb-1">AI Market Radar</h2>
            <p className="text-[9px] text-text-muted font-bold uppercase tracking-[0.2em]">Next 7-Day Strategic Intelligence</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          {data && (
            <div className="flex flex-col items-end">
              <span className="text-[8px] font-black text-text-muted uppercase tracking-widest">Last Update</span>
              <span className="text-[10px] font-black text-white tabular-nums">{format(parseISO(data.lastUpdated), 'HH:mm')} UTC</span>
            </div>
          )}
          <button 
            onClick={fetchAnalysis}
            disabled={loading}
            className="p-2.5 bg-white/5 hover:bg-white/10 border border-border rounded-xl transition-all group/btn disabled:opacity-50"
          >
            <RefreshCcw className={cn("w-4 h-4 text-text-muted group-hover/btn:text-accent transition-colors", loading && "animate-spin")} />
          </button>
        </div>
      </div>

      <div className="p-8 space-y-8 relative z-10">
        {error && (
          <div className="p-4 bg-accent-alt/5 border border-accent-alt/20 rounded-2xl flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-accent-alt mt-0.5 shrink-0" />
            <div className="space-y-1">
              <p className="text-xs font-bold text-accent-alt">Radar System Interference</p>
              <p className="text-[10px] text-text-muted font-medium">{error}</p>
            </div>
          </div>
        )}

        {data && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left: General Briefing & Insights */}
            <div className="lg:col-span-4 space-y-8">
              {/* Strategic Briefing */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Target className="w-3.5 h-3.5 text-accent" />
                  <span className="text-[10px] font-black text-white uppercase tracking-widest">Strategic Outlook</span>
                </div>
                <div className="p-5 bg-white/[0.02] border border-border rounded-2xl">
                  <p className="text-xs text-text-muted leading-relaxed font-medium italic">
                    "{data.briefing}"
                  </p>
                </div>
              </div>

              {/* Actionable Insights */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Zap className="w-3.5 h-3.5 text-accent" />
                  <span className="text-[10px] font-black text-white uppercase tracking-widest">Actionable Intel</span>
                </div>
                <div className="space-y-2">
                  {data.insights.map((insight, idx) => (
                    <motion.div 
                      key={idx}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.1 }}
                      className="p-3 bg-bg border border-border rounded-xl flex items-start gap-3 group/item border-l-2 border-l-transparent hover:border-l-accent transition-all"
                    >
                      <div className="w-1 h-1 rounded-full bg-accent mt-1.5 shrink-0" />
                      <span className="text-[11px] text-text-muted font-bold group-hover/item:text-text transition-colors">{insight}</span>
                    </motion.div>
                  ))}
                </div>
              </div>

              {/* Geopolitical Factors */}
              {data.geopoliticalFactors && data.geopoliticalFactors.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Globe className="w-3.5 h-3.5 text-accent" />
                    <span className="text-[10px] font-black text-white uppercase tracking-widest">Geopolitical Radar</span>
                  </div>
                  <div className="space-y-2">
                    {data.geopoliticalFactors.map((factor, idx) => (
                      <motion.div 
                        key={idx}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.3 + (idx * 0.1) }}
                        className="p-3 bg-white/[0.02] border border-border rounded-xl flex items-start gap-3 group/geo border-l-2 border-l-transparent hover:border-l-accent-alt transition-all"
                      >
                        <AlertTriangle className="w-3 h-3 text-accent-alt mt-1 shrink-0" />
                        <span className="text-[11px] text-text-muted font-bold group-hover/geo:text-white transition-colors">{factor}</span>
                      </motion.div>
                    ))}
                  </div>
                </div>
              )}

              {/* Risk Level */}
              <div className={cn(
                "p-4 rounded-2xl border flex items-center justify-between bg-clip-padding",
                data.riskLevel === 'Elevated' ? "bg-accent-alt/5 border-accent-alt/20" : 
                data.riskLevel === 'Normal' ? "bg-blue-500/5 border-blue-500/20" : "bg-accent/5 border-accent/20"
              )}>
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "w-2 h-2 rounded-full animate-pulse",
                    data.riskLevel === 'Elevated' ? "bg-accent-alt" : 
                    data.riskLevel === 'Normal' ? "bg-blue-500" : "bg-accent"
                  )} />
                  <span className="text-[10px] font-black text-white uppercase tracking-widest">Market Complexity</span>
                </div>
                <span className={cn(
                  "text-[10px] font-black uppercase tracking-widest",
                  data.riskLevel === 'Elevated' ? "text-accent-alt" : 
                  data.riskLevel === 'Normal' ? "text-blue-500" : "text-accent"
                )}>{data.riskLevel}</span>
              </div>
            </div>

            {/* Right: Upcoming Events Timeline */}
            <div className="lg:col-span-8 space-y-6">
               <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="w-3.5 h-3.5 text-accent" />
                    <span className="text-[10px] font-black text-white uppercase tracking-widest">Upcoming Signals</span>
                  </div>
                  <span className="text-[9px] font-bold text-text-muted uppercase tabular-nums">{data.events.length} Major Impacts Detected</span>
               </div>

               <div className="grid gap-3">
                 {data.events.map((event, idx) => (
                   <div 
                    key={event.id || idx}
                    className="bg-bg border border-border rounded-2xl overflow-hidden hover:border-accent/30 transition-all group/event"
                   >
                     <div 
                      onClick={() => setExpandedEvent(expandedEvent === event.id ? null : event.id)}
                      className="p-4 flex items-center gap-6 cursor-pointer"
                     >
                        <div className="flex flex-col items-center min-w-[50px] space-y-1">
                           <span className="text-[10px] font-black text-white tabular-nums">{format(parseISO(event.time), 'dd MMM')}</span>
                           <span className="text-[9px] font-bold text-accent tabular-nums">{format(parseISO(event.time), 'HH:mm')}</span>
                        </div>

                        <div className="flex-1 flex items-center gap-4">
                           <div className="w-10 h-10 bg-white/5 rounded-xl border border-border flex items-center justify-center font-black text-xs text-text group-hover/event:text-white group-hover/event:border-accent/40 transition-all shrink-0">
                              {event.currency}
                           </div>
                           <div className="space-y-0.5">
                              <h4 className="text-xs font-black text-text group-hover/event:text-white transition-colors">{event.name}</h4>
                              <div className="flex items-center gap-2">
                                <div className={cn(
                                  "px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-[0.1em] border flex items-center gap-1.5",
                                  event.impact === 'High' 
                                    ? "bg-red-500/10 border-red-500/30 text-red-400 shadow-[0_0_10px_rgba(239,68,68,0.1)]" 
                                    : event.impact === 'Medium' 
                                      ? "bg-amber-500/10 border-amber-500/30 text-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.1)]"
                                      : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.1)]"
                                )}>
                                   <div className={cn(
                                     "w-1 h-1 rounded-full",
                                     event.impact === 'High' ? "bg-red-500 animate-pulse" : 
                                     event.impact === 'Medium' ? "bg-amber-500" : "bg-emerald-500"
                                   )} />
                                   {event.impact} IMPACT
                                </div>
                                <span className="text-[9px] font-bold text-text-muted uppercase tabular-nums">Forecast: {event.forecast || 'N/A'}</span>
                              </div>
                           </div>
                        </div>

                        <div className="flex items-center gap-4">
                           <div className="hidden md:flex flex-col items-end">
                              <span className="text-[8px] font-black text-text-muted uppercase tracking-widest shrink-0">Historical Impact</span>
                              <span className="text-[10px] font-black text-white truncate max-w-[120px] shrink-0">{event.historicalImpact}</span>
                           </div>
                           <div className="p-2 bg-white/5 rounded-lg border border-border text-text-muted group-hover/event:text-accent group-hover/event:border-accent/20 transition-all">
                              {expandedEvent === event.id ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                           </div>
                        </div>
                     </div>

                     <AnimatePresence>
                        {expandedEvent === event.id && (
                          <motion.div 
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="bg-accent/5 border-t border-accent/10 px-6 py-6"
                          >
                             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                   <span className="text-[9px] font-black text-accent uppercase tracking-widest">Technical Brief</span>
                                   <p className="text-[11px] text-text leading-relaxed font-medium">{event.description}</p>
                                </div>
                                <div className="space-y-3">
                                   <span className="text-[9px] font-black text-accent uppercase tracking-widest">Market Context</span>
                                   <div className="bg-bg/40 border border-border p-3 rounded-xl flex items-center gap-3">
                                      <TrendingUp className="w-4 h-4 text-accent/60" />
                                      <span className="text-[10px] font-bold text-text-muted leading-normal italic">
                                         "Historically, this event triggers a {event.historicalImpact.toLowerCase()} volatility profile in {event.currency} related pairs."
                                      </span>
                                   </div>
                                </div>
                             </div>
                          </motion.div>
                        )}
                     </AnimatePresence>
                   </div>
                 ))}
               </div>
            </div>
          </div>
        )}
      </div>

      <div className="px-8 py-3 bg-accent/5 border-t border-border flex items-center justify-between text-[8px] font-black text-accent/40 uppercase tracking-[0.3em]">
         <span>System: Real-time analysis grounded via Google Search</span>
         <span>Version: Radar-Pro v3.1</span>
      </div>
    </div>
  );
}
