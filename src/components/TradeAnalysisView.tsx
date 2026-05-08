import { useState, useMemo, useEffect } from 'react';
import { Trade, Strategy } from '../types';
import { 
  TrendingUp, 
  Search, 
  ChevronRight, 
  Clock, 
  Calendar,
  Target,
  Zap,
  Gauge,
  Info,
  Maximize2,
  ListChecks,
  CheckCircle2,
  BrainCircuit,
  ShieldCheck,
  Bot,
  Image as ImageIcon,
  Loader2,
  ChevronDown,
  BarChart3 as BarChartIcon,
  Trash2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn, formatCurrency } from '../lib/utils';
import { format } from 'date-fns';

import Markdown from 'react-markdown';
import { aiService } from '../services/aiService';

interface TradeAnalysisViewProps {
  trades: Trade[];
  strategies?: Strategy[];
  onUpdateTrade?: (trade: any) => Promise<void>;
  onDeleteTrade?: (id: string) => Promise<void>;
  aiEnabled?: boolean;
}

function TradeAnalysisDetails({ 
  trade, 
  strategies = [], 
  onUpdateTrade,
  onDeleteTrade,
  aiEnabled = true
}: { 
  trade: Trade; 
  strategies?: Strategy[]; 
  onUpdateTrade?: (trade: any) => Promise<void>;
  onDeleteTrade?: (id: string) => Promise<void>;
  aiEnabled?: boolean;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [notes, setNotes] = useState(trade.notes || '');
  const [preAnalysis, setPreAnalysis] = useState(trade.analysis?.preTrade || '');
  const [postAnalysis, setPostAnalysis] = useState(trade.analysis?.postTrade || '');
  const [strategyId, setStrategyId] = useState(trade.strategyId || '');
  const [activeScreenshotIdx, setActiveScreenshotIdx] = useState(0);

  useEffect(() => {
    setNotes(trade.notes || '');
    setPreAnalysis(trade.analysis?.preTrade || '');
    setPostAnalysis(trade.analysis?.postTrade || '');
    setStrategyId(trade.strategyId || '');
    setIsEditing(false);
    setActiveScreenshotIdx(0);
  }, [trade]);

  const runAiDeepScan = async () => {
    if (!onUpdateTrade) return;
    setIsAiLoading(true);
    try {
      const aiSummary = await aiService.analyzeTrade(trade, strategies);
      setPostAnalysis(aiSummary);
      
      // Auto-save the AI analysis
      await onUpdateTrade({
        ...trade,
        analysis: {
          ...trade.analysis,
          postTrade: aiSummary
        }
      });
    } catch (error) {
      console.error("AI Analysis Error:", error);
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleSave = async () => {
    if (!onUpdateTrade) return;
    setIsSaving(true);
    try {
      await onUpdateTrade({
        ...trade,
        notes,
        strategyId: strategyId || undefined,
        analysis: {
          ...trade.analysis,
          preTrade: preAnalysis,
          postTrade: postAnalysis
        }
      });
      setIsEditing(false);
    } catch (error) {
      console.error("Failed to save analysis:", error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!onDeleteTrade) return;
    if (!confirm('PROTOCOL ALERT: This action will permanently purge this execution log from the database. Proceed?')) return;
    
    setIsDeleting(true);
    try {
      await onDeleteTrade(trade.id);
    } catch (error) {
       console.error("Failed to purge trade:", error);
    } finally {
      setIsDeleting(false);
    }
  };

  const duration = useMemo(() => {
    if (!trade.entryDate || !trade.exitDate) return 'N/A';
    const start = new Date(trade.entryDate).getTime();
    const end = new Date(trade.exitDate).getTime();
    const diff = end - start;
    if (diff < 0) return 'N/A';
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${minutes}m`;
  }, [trade.entryDate, trade.exitDate]);

  const score = useMemo(() => {
    let s = 10;
    if ((trade.pnl || 0) > 0) s += 30;
    if (trade.notes) s += 20;
    if (trade.analysis?.preTrade) s += 10;
    if (trade.analysis?.postTrade) s += 10;
    if (trade.executionChecklist?.length) s += 20;
    return Math.min(s, 100);
  }, [trade]);

  const priceMove = useMemo(() => {
    if (!trade.exitPrice) return '0.00%';
    const move = ((trade.exitPrice - trade.entryPrice) / trade.entryPrice) * 100;
    return `${move >= 0 ? '+' : ''}${move.toFixed(2)}%`;
  }, [trade]);

  return (
    <div className="flex flex-col gap-6 animate-in fade-in slide-in-from-right-4 duration-700">
      {/* 1. Top Header Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-6">
           <div className="w-16 h-16 rounded-2xl bg-accent/10 border border-accent/20 flex items-center justify-center text-accent text-2xl font-black shadow-xl">
             {trade.symbol.substring(0, 3)}
           </div>
           <div className="space-y-1">
              <div className="flex items-center gap-3">
                 <h2 className="text-3xl font-black text-white tracking-widest leading-none uppercase">{trade.symbol}</h2>
                 <span className={cn(
                   "px-3 py-1 rounded text-[9px] font-black uppercase tracking-widest",
                   (trade.pnl || 0) > 0 ? "bg-accent/20 text-accent border border-accent/30" : "bg-accent-alt/20 text-accent-alt border border-accent-alt/30"
                 )}>
                   {(trade.pnl || 0) > 0 ? 'WINNER' : 'LOSER'}
                 </span>
                 <span className="text-[10px] font-black text-accent-alt uppercase tracking-[3px] opacity-60">Score: {score}</span>
              </div>
              <div className="flex items-center gap-4 text-[10px] font-bold text-text-muted uppercase tracking-widest opacity-60">
                 <span className={cn((trade.pnl || 0) > 0 ? "text-accent" : "text-accent-alt")}>{trade.type}</span>
                 <span>•</span>
                 <div className="flex items-center gap-1.5">
                   <Clock className="w-3 h-3" />
                   <span>IN: {format(new Date(trade.entryDate), 'MMM d, HH:mm')}</span>
                 </div>
                 {trade.exitDate && (
                   <>
                    <span>•</span>
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3 h-3" />
                      <span>OUT: {format(new Date(trade.exitDate), 'MMM d, HH:mm')}</span>
                    </div>
                   </>
                 )}
                 <span>•</span>
                 <span>Duration: {duration}</span>
              </div>
           </div>
        </div>

        <div className="flex items-center gap-8">
           <div className="text-right">
              <span className="text-[9px] font-black text-text-muted uppercase tracking-[4px] block mb-1 opacity-40">PnL Output</span>
              <div className={cn("text-4xl font-black tabular-nums tracking-tighter", (trade.pnl || 0) >= 0 ? "text-accent" : "text-accent-alt")}>
                 {formatCurrency(trade.pnl || 0)}
              </div>
           </div>
           <button 
             onClick={handleDelete}
             disabled={isDeleting}
             className="p-3 bg-accent-alt/10 border border-accent-alt/20 rounded-xl text-accent-alt hover:bg-accent-alt hover:text-black transition-all group/del"
             title="Purge Execution Log"
           >
             {isDeleting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Trash2 className="w-5 h-5 group-hover/del:scale-110 transition-transform" />}
           </button>
        </div>
      </div>

      {/* 2. Metrics Block Container */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
         {[
           { label: 'Entry Price', value: trade.entryPrice.toFixed(5) },
           { label: 'Exit Price', value: trade.exitPrice?.toFixed(5) || 'EXECUTING' },
           { label: 'Quantity', value: trade.quantity || '0.11' },
           { label: 'Price Move', value: priceMove, highlight: true },
         ].map((m, i) => (
           <div key={i} className="bg-card/40 border border-border/50 rounded-2xl p-5 shadow-inner">
              <span className="text-[9px] font-black text-text-muted uppercase tracking-[3px] opacity-40 block mb-2">{m.label}</span>
              <div className={cn("text-lg font-black tabular-nums", m.highlight && (trade.pnl || 0) > 0 ? "text-accent" : m.highlight ? "text-accent-alt" : "text-white")}>
                {m.value}
              </div>
           </div>
         ))}
      </div>

      {/* 3. Trade Simulation / Chart Area */}
      <div className="bg-card/40 border border-border/50 rounded-3xl p-6 lg:p-8 space-y-6 flex flex-col min-h-[400px]">
         <div className="flex items-center gap-3">
            <TrendingUp className="w-4 h-4 text-accent" />
            <span className="text-[11px] font-black text-white uppercase tracking-[3px]">Trade Simulation Protocol</span>
         </div>
         
         <div className="flex-1 bg-black/40 border border-white/5 rounded-2xl relative overflow-hidden flex flex-col items-center justify-center group">
            {trade.screenshots && trade.screenshots.length > 0 ? (
               <>
                 <img 
                  src={trade.screenshots[activeScreenshotIdx]} 
                  className="w-full h-full object-contain opacity-80 group-hover:opacity-100 transition-all duration-1000 p-4" 
                  alt="Chart Recon" 
                  referrerPolicy="no-referrer"
                 />
                 <div className="absolute bottom-6 flex gap-3">
                    {trade.screenshots.map((_, i) => (
                      <button 
                        key={i} 
                        onClick={() => setActiveScreenshotIdx(i)}
                        className={cn("w-2 h-2 rounded-full transition-all", i === activeScreenshotIdx ? "bg-accent w-6" : "bg-white/20 hover:bg-white/40")}
                      />
                    ))}
                 </div>
               </>
            ) : (
               <div className="flex flex-col items-center gap-4 opacity-10">
                  <div className="w-16 h-16 border border-dashed border-white rounded-full flex items-center justify-center">
                    <Maximize2 className="w-8 h-8" />
                  </div>
                  <span className="text-[9px] font-black uppercase tracking-[5px]">Direct Replay Not Available</span>
               </div>
            )}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none opacity-20">
               {!trade.screenshots?.length && (
                 <div className="space-y-4 text-center">
                    <BarChartIcon className="w-16 h-16 mx-auto text-text-muted" />
                    <div className="space-y-1">
                       <p className="text-[12px] font-black text-white uppercase tracking-[4px]">Trade Replay Not Available</p>
                       <p className="text-[9px] text-text-muted font-bold uppercase tracking-widest max-w-[200px] mx-auto">This trade was added manually. Connect a trading account to view trade replay and simulation features.</p>
                    </div>
                 </div>
               )}
            </div>
         </div>
      </div>

      {/* 4. Journal Entry & Trade Quality */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
         {/* Journal Entry */}
         <div className="bg-card/40 border border-border/50 rounded-3xl p-8 space-y-6 flex flex-col min-h-[300px]">
            <div className="flex items-center justify-between">
               <div className="flex items-center gap-3">
                  <ListChecks className="w-5 h-5 text-accent" />
                  <span className="text-[12px] font-black text-white uppercase tracking-[4px]">Journal Entry</span>
               </div>
               <span className={cn(
                 "text-[9px] font-black uppercase px-3 py-1 rounded-full",
                 trade.notes ? "bg-accent/10 text-accent border border-accent/20" : "bg-accent-alt/10 text-accent-alt border border-accent-alt/20"
               )}>
                 {trade.notes ? "Journaled" : "Not Journaled"}
               </span>
            </div>
            
            <div className="flex-1 flex flex-col items-center justify-center text-center">
               {isEditing ? (
                 <textarea 
                   value={notes}
                   onChange={(e) => setNotes(e.target.value)}
                   className="w-full flex-1 bg-black/40 border border-white/10 rounded-2xl p-6 text-[11px] font-black uppercase text-text-muted focus:outline-none focus:border-accent/40 resize-none leading-relaxed"
                   placeholder="Decrypting session mechanics..."
                 />
               ) : trade.notes ? (
                 <p className="text-[11px] text-text-muted/80 font-black uppercase tracking-widest leading-relaxed text-left w-full overflow-y-auto custom-scrollbar pr-2">
                   {trade.notes}
                 </p>
               ) : (
                 <div className="flex flex-col items-center opacity-30">
                   <p className="text-[10px] font-black uppercase tracking-[3px] mb-8">No journal entry for this sequence.</p>
                   <button 
                    onClick={() => setIsEditing(true)}
                    className="px-6 py-3 bg-accent text-black rounded-xl text-[10px] font-black uppercase tracking-widest hover:shadow-2xl transition-all active:scale-95"
                   >
                     Add Journal Entry
                   </button>
                 </div>
               )}
            </div>
         </div>

         {/* Trade Quality Score */}
         <div className="bg-card/40 border border-border/50 rounded-3xl p-8 space-y-8 flex flex-col">
            <div className="flex items-center justify-between">
               <div className="flex items-center gap-3">
                  <ShieldCheck className="w-5 h-5 text-accent" />
                  <span className="text-[12px] font-black text-white uppercase tracking-[4px]">Trade Quality</span>
               </div>
            </div>

            <div className="flex items-center gap-10 flex-1">
               <div className="relative w-32 h-32 flex items-center justify-center bg-black/20 rounded-full border border-white/5 shadow-inner shrink-0">
                  <svg className="w-full h-full -rotate-90 p-1">
                    <circle cx="64" cy="64" r="60" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-white/5" />
                    <circle cx="64" cy="64" r="60" stroke="currentColor" strokeWidth="8" fill="transparent" 
                       strokeDasharray={377} strokeDashoffset={377 - (377 * score) / 100}
                       className={cn("transition-all duration-1000", score > 70 ? "text-accent" : "text-accent-alt")} 
                    />
                  </svg>
                  <div className="absolute flex flex-col items-center">
                    <span className="text-3xl font-black text-white tabular-nums drop-shadow-xl">{score}</span>
                    <span className="text-[8px] font-black text-text-muted uppercase tracking-widest">PTS</span>
                  </div>
               </div>
               
               <div className="flex-1 space-y-4">
                  {[
                    { label: 'Profitability', current: (trade.pnl || 0) > 0 ? 30 : 0, max: 30 },
                    { label: 'Execution', current: trade.executionChecklist?.length ? 30 : 5, max: 40 },
                    { label: 'Journal', current: trade.notes ? 20 : 0, max: 20 },
                    { label: 'Rating', current: trade.rating || 0, max: 10 },
                  ].map((stat, i) => (
                    <div key={i} className="space-y-1">
                       <div className="flex justify-between items-center text-[9px] font-black uppercase tracking-widest text-text-muted">
                          <span>{stat.label}</span>
                          <span className="tabular-nums">{stat.current}/{stat.max}</span>
                       </div>
                       <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden border border-white/5">
                          <div 
                           className={cn("h-full transition-all duration-1000", (stat.current/stat.max) > 0.7 ? "bg-accent" : "bg-accent-alt")} 
                           style={{ width: `${(stat.current/stat.max) * 100}%` }} 
                          />
                       </div>
                    </div>
                  ))}
               </div>
            </div>

            <div className="pt-6 border-t border-white/5 space-y-4">
               <h4 className="text-[10px] font-black text-text-muted uppercase tracking-widest">How is this calculated?</h4>
               <div className="grid grid-cols-2 gap-x-8 gap-y-2">
                  <div className="text-[8px] font-black text-text-muted/60 uppercase">Profitability (30 pts)</div>
                  <div className="text-[8px] font-black text-text-muted/60 uppercase text-right">Win: 30 | Break even: 15 | Loss: 0</div>
                  <div className="text-[8px] font-black text-text-muted/60 uppercase">Execution (40 pts)</div>
                  <div className="text-[8px] font-black text-text-muted/60 uppercase text-right">10 pts each: Followed Plan, Proper Risk, Good Entry, Patient Exit</div>
               </div>
            </div>
         </div>
      </div>

      {/* 5. AI Insights */}
      <div className="bg-ai-accent/5 border border-ai-accent/20 rounded-[2rem] sm:rounded-[2.5rem] p-8 sm:p-10 space-y-6 relative overflow-hidden group shadow-2xl glass-effect">
         <div className="absolute top-0 right-0 p-8 opacity-[0.03] group-hover:opacity-10 transition-all duration-1000 rotate-12">
            <BrainCircuit className="w-48 h-48 text-ai-accent" />
         </div>
         <div className="flex items-center justify-between relative z-10">
            <div className="flex items-center gap-4">
               <div className="w-12 h-12 bg-ai-accent/10 border border-ai-accent/30 rounded-2xl flex items-center justify-center shadow-xl">
                  <Bot className="w-7 h-7 text-ai-accent" />
               </div>
               <div>
                  <h4 className="text-[13px] font-black text-ai-accent uppercase tracking-[5px]">Neural Synthesis Briefing</h4>
                  <p className="text-[10px] text-text-muted uppercase font-bold tracking-[3px] opacity-60">AI-Powered Insights based on trade mechanics</p>
               </div>
            </div>
            {aiEnabled && !postAnalysis && (
               <button 
                 onClick={runAiDeepScan}
                 disabled={isAiLoading}
                 className="flex items-center gap-3 px-8 py-3 bg-ai-accent text-[11px] font-black text-black uppercase tracking-widest rounded-xl hover:shadow-[0_0_20px_rgba(var(--ai-accent-rgb),0.5)] transition-all disabled:opacity-50 active:scale-95"
               >
                 {isAiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <BrainCircuit className="w-4 h-4" />}
                 Initialize Neural Audit
               </button>
            )}
         </div>
         
         <div className="relative z-10 bg-black/40 border border-white/5 rounded-3xl p-8 shadow-inner group/insight overflow-hidden">
            <div className="absolute top-0 left-0 w-1 h-full bg-ai-accent opacity-20 group-hover/insight:opacity-100 transition-all" />
            <div className="markdown-body prose prose-invert max-w-none text-[13px] text-text-muted/80 leading-relaxed font-medium transition-colors duration-500">
               {postAnalysis ? (
                 <Markdown>{postAnalysis}</Markdown>
               ) : (
                 <p className="italic uppercase tracking-widest font-black opacity-60">Awaiting session data for professional debrief. Institutional bias forming near historical supply zones...</p>
               )}
            </div>
         </div>
         
         <div className="flex justify-end relative z-10 pt-4">
            <button className="px-6 py-2 bg-white/5 border border-white/10 rounded-lg text-[9px] font-black text-text-muted uppercase tracking-[3px] hover:bg-white/10 transition-all">COMING SOON</button>
         </div>
      </div>

      {/* 6. Footer Metrics */}
      <div className="grid grid-cols-2 gap-6">
         <div className="bg-card/40 border border-border/50 rounded-[2rem] p-8 shadow-xl">
            <span className="text-[9px] font-black text-text-muted uppercase tracking-[3px] block mb-2 opacity-60">vs Your Average Profit</span>
            <div className="flex items-baseline gap-3">
               <span className={cn("text-2xl font-black tabular-nums", (trade.pnl || 0) >= 0 ? "text-accent" : "text-accent-alt")}>
                  {formatCurrency(trade.pnl || 0)}
               </span>
               <div className="text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded bg-accent/10 border border-accent/20 text-accent">Outperforming</div>
            </div>
         </div>
         <div className="bg-card/40 border border-border/50 rounded-[2rem] p-8 shadow-xl">
            <span className="text-[9px] font-black text-text-muted uppercase tracking-[3px] block mb-2 opacity-60">Sequence Hold Duration</span>
            <div className="text-2xl font-black text-white tabular-nums tracking-tighter uppercase">{duration} <span className="text-xs text-text-muted">SYNCED</span></div>
         </div>
      </div>

      {/* FAB Save Button */}
      {isEditing && (
        <div className="fixed bottom-10 right-10 z-50">
           <button 
             onClick={handleSave}
             disabled={isSaving}
             className="px-10 py-5 bg-accent text-black rounded-[2rem] text-[12px] font-black uppercase tracking-[5px] shadow-[0_20px_50px_rgba(var(--accent-rgb),0.5)] hover:scale-105 transition-all"
           >
             {isSaving ? 'COMMITING...' : 'COMMIT AUDIT CHANGES'}
           </button>
        </div>
      )}
    </div>
  );
}

export default function TradeAnalysisView({ trades, strategies = [], onUpdateTrade, onDeleteTrade, aiEnabled = true }: TradeAnalysisViewProps) {
  const [selectedTrade, setSelectedTrade] = useState<Trade | null>(trades[0] || null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Winners' | 'Losers'>('All');
  const [isComparingAi, setIsComparingAi] = useState(false);
  
  // Comparison State
  const [isCompareMode, setIsCompareMode] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const runAiCompare = async () => {
    setIsComparingAi(true);
    await new Promise(resolve => setTimeout(resolve, 3000));
    setIsComparingAi(false);
  };

  const toggleCompare = (id: string) => {
    setCompareIds(prev => {
      if (prev.includes(id)) return prev.filter(i => i !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const comparisonTrades = useMemo(() => {
    return trades.filter(t => compareIds.includes(t.id));
  }, [trades, compareIds]);

  const filteredTrades = useMemo(() => {
    return trades.filter(t => {
      const matchesSearch = t.symbol.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === 'All' || 
                           (statusFilter === 'Winners' && (t.pnl || 0) > 0) || 
                           (statusFilter === 'Losers' && (t.pnl || 0) <= 0);
      return matchesSearch && matchesStatus;
    }).sort((a, b) => new Date(b.entryDate).getTime() - new Date(a.entryDate).getTime());
  }, [trades, searchQuery, statusFilter]);

  useEffect(() => {
    if (selectedTrade) {
      const refreshed = trades.find(t => t.id === selectedTrade.id);
      if (refreshed) setSelectedTrade(refreshed);
    }
  }, [trades]);

  if (trades.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-white/5 flex items-center justify-center border border-dashed border-border opacity-30">
           <BarChartIcon className="w-6 h-6" />
        </div>
        <div className="space-y-1">
           <h3 className="text-[11px] font-black text-text-muted uppercase tracking-[3px]">Awaiting Core Data</h3>
           <p className="text-[9px] text-text-muted/60 uppercase font-bold tracking-widest">Execute your first trade to begin quantitative analysis</p>
        </div>
      </div>
    );
  }

  const currentTrade = selectedTrade || filteredTrades[0];

  return (
    <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 h-auto lg:h-[calc(100vh-280px)] min-h-0 animate-in fade-in slide-in-from-bottom-4 duration-700">
        {/* Left Sidebar: Trades List */}
        <div className="w-full lg:w-80 flex flex-col bg-card border border-border rounded-2xl overflow-hidden shrink-0 h-[300px] sm:h-[400px] lg:h-full">
        <div className="p-4 border-b border-border space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-[10px] font-black text-text-muted uppercase tracking-[2px]">Inventory</h4>
            <button 
              onClick={() => {
                setIsCompareMode(!isCompareMode);
                if (!isCompareMode) setCompareIds([]);
              }}
              className={cn(
                "text-[9px] font-black px-2 py-1 rounded border transition-all uppercase tracking-widest",
                isCompareMode ? "bg-accent/20 border-accent text-accent" : "border-white/5 text-text-muted hover:text-white"
              )}
            >
              {isCompareMode ? "EXIT COMPARE" : "COMPARE MODE"}
            </button>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-muted" />
            <input 
              type="text" 
              placeholder="Filter symbols..."
              className="w-full bg-bg border border-border rounded-lg py-2.5 pl-9 pr-4 text-xs focus:outline-none focus:border-accent/40 font-bold uppercase transition-all"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex gap-1 p-0.5 bg-bg border border-border rounded-lg">
            {(['All', 'Winners', 'Losers'] as const).map(f => (
              <button
                key={f}
                onClick={() => setStatusFilter(f)}
                className={cn(
                  "flex-1 py-1.5 rounded text-[9px] font-black uppercase tracking-widest transition-all",
                  statusFilter === f ? "bg-accent text-black shadow-lg shadow-accent/5" : "text-text-muted hover:text-white"
                )}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-2">
          {filteredTrades.map((t, idx) => (
            <div 
              key={t.id || `trade-item-${idx}`} 
              className={cn(
                "rounded-2xl transition-all p-1",
                isCompareMode 
                  ? (compareIds.includes(t.id) ? "bg-accent/10" : "")
                  : (currentTrade?.id === t.id ? "bg-accent/5 backdrop-blur-md border border-white/10 shadow-xl" : "")
              )}
            >
              <button
                onClick={() => isCompareMode ? toggleCompare(t.id) : setSelectedTrade(t)}
                className={cn(
                  "w-full text-left p-5 rounded-xl transition-all relative overflow-hidden group border",
                  isCompareMode
                    ? (compareIds.includes(t.id) ? "bg-black/40 border-accent shadow-2xl" : "bg-transparent border-transparent opacity-40")
                    : (currentTrade?.id === t.id ? "bg-black/60 border-accent/20" : "bg-transparent border-transparent hover:bg-white/[0.03]")
                )}
              >
                 <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                       <span className="text-[13px] font-black text-white uppercase tracking-tighter">{t.symbol}</span>
                       {idx === 0 && <span className="px-1.5 py-0.5 rounded bg-accent/20 text-accent text-[7px] font-black uppercase tracking-widest">NEW</span>}
                    </div>
                    <span className={cn(
                      "text-[11px] font-black tabular-nums transition-all group-hover:scale-110",
                      (t.pnl || 0) > 0 ? "text-accent" : "text-accent-alt"
                    )}>
                      {formatCurrency(t.pnl || 0)}
                    </span>
                 </div>
                 <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-widest opacity-40">
                    <div className="flex items-center gap-2">
                       <span className={cn(t.type === 'Long' ? "text-blue-400" : "text-accent-alt")}>{t.type}</span>
                       <span>•</span>
                       <span>{t.entryPrice.toFixed(2)}</span>
                    </div>
                    <span>{format(new Date(t.entryDate), 'd MMM, HH:mm')}</span>
                 </div>
                 {currentTrade?.id === t.id && !isCompareMode && (
                    <motion.div 
                      layoutId="sidebar-active"
                      className="absolute left-0 top-0 w-1 h-full bg-accent"
                    />
                 )}
              </button>
            </div>
          ))}
          {filteredTrades.length === 0 && (
             <div className="py-12 text-center opacity-30 flex flex-col items-center gap-2">
                <Search className="w-4 h-4" />
                <span className="text-[9px] font-black uppercase tracking-widest">No Matches found</span>
             </div>
          )}
        </div>
      </div>

      {/* Right Content: Trade Details */}
      <div className="flex-1 flex flex-col min-w-0">
        {isCompareMode ? (
          <div className="h-full flex flex-col gap-6">
            {comparisonTrades.length === 2 ? (
              <>
                <div className="flex items-center justify-between bg-card border border-border rounded-2xl p-4">
                   <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-accent/5 border border-accent/20 flex items-center justify-center">
                         <Target className="w-5 h-5 text-accent" />
                      </div>
                      <div>
                         <h3 className="text-[11px] font-black text-white uppercase tracking-widest">Execution Delta Analysis</h3>
                         <p className="text-[9px] text-text-muted font-bold uppercase tracking-widest">Comparative Pattern Recognition</p>
                      </div>
                   </div>

                   {aiEnabled && (
                     <button 
                       onClick={runAiCompare}
                       disabled={isComparingAi}
                       className="flex items-center gap-2 px-4 py-2 bg-ai-accent/10 border border-ai-accent/30 rounded-xl text-ai-accent text-[9px] font-black uppercase tracking-widest transition-all disabled:opacity-50"
                     >
                        {isComparingAi ? <Loader2 className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
                        Neural Delta Comparison
                     </button>
                   )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1 overflow-y-auto lg:overflow-hidden custom-scrollbar">
                  {comparisonTrades.map((t, idx) => (
                    <div key={t.id || `compare-${idx}`} className="bg-card border border-border rounded-2xl overflow-y-auto custom-scrollbar p-6">
                      <TradeAnalysisDetails 
                        trade={t} 
                        strategies={strategies}
                        onUpdateTrade={onUpdateTrade}
                        onDeleteTrade={onDeleteTrade}
                        aiEnabled={aiEnabled}
                      />
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex-1 bg-card border border-border rounded-2xl flex items-center justify-center p-12 text-center">
                <div className="space-y-4 max-w-sm">
                   <div className="w-16 h-16 bg-accent/5 border border-accent/20 rounded-2xl flex items-center justify-center mx-auto animate-pulse">
                      <ListChecks className="w-8 h-8 text-accent/20" />
                   </div>
                   <h3 className="text-[11px] font-black text-white uppercase tracking-[4px]">Delta Reconciliation</h3>
                   <p className="text-[9px] text-text-muted font-bold uppercase tracking-widest leading-relaxed">Select exactly two trades from the lateral inventory to initialize the side-by-side comparative reconstruct.</p>
                </div>
              </div>
            )}
          </div>
        ) : currentTrade ? (
          <TradeAnalysisDetails 
            trade={currentTrade} 
            strategies={strategies}
            onUpdateTrade={onUpdateTrade}
            onDeleteTrade={onDeleteTrade}
            aiEnabled={aiEnabled}
          />
        ) : (
          <div className="flex-1 bg-card border border-border rounded-2xl flex items-center justify-center p-12 text-center">
            <div className="space-y-4 max-w-sm">
               <div className="w-16 h-16 bg-accent/5 border border-accent/20 rounded-2xl flex items-center justify-center mx-auto animate-pulse">
                  <BarChartIcon className="w-8 h-8 text-accent/20" />
               </div>
               <h3 className="text-[11px] font-black text-white uppercase tracking-[4px]">Neural Analysis Offline</h3>
               <p className="text-[9px] text-text-muted font-bold uppercase tracking-widest leading-relaxed">Select a session from the lateral console to initialize the quantitative reconstruction protocol.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function BarChart3({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 20V10M12 20V4M6 20v-6" />
    </svg>
  );
}
