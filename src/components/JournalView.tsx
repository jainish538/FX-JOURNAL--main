import { useState, useMemo, useEffect } from 'react';
import { Trade } from '../types';
import { format } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';
import { aiService } from '../services/aiService';
import Markdown from 'react-markdown';
import { cn, formatCurrency } from '../lib/utils';

import { 
  BookOpen, 
  MessageSquare, 
  Tag, 
  TrendingUp, 
  TrendingDown, 
  Plus, 
  Search, 
  ChevronRight, 
  History,
  Target,
  Trash2,
  Thermometer,
  Lightbulb,
  CheckCircle2,
  Image as ImageIcon,
  BarChart2,
  Play,
  RotateCcw,
  Save,
  MoreVertical,
  Activity,
  Bot,
  Sparkles,
  Loader2
} from 'lucide-react';

interface JournalViewProps {
  trades: Trade[];
  timezone: string;
  onUpdateTrade: (trade: Trade) => void;
  onDeleteTrade?: (id: string) => Promise<void>;
}

const CHECKLIST_ITEMS = [
  'Checked higher timeframe',
  'Risk within limits',
  'Key levels identified',
  'Fits trading plan'
];

export default function JournalView({ trades, timezone, onUpdateTrade, onDeleteTrade }: JournalViewProps) {
  const [selectedTradeId, setSelectedTradeId] = useState<string | null>(trades[0]?.id || null);
  const [filter, setFilter] = useState<'All' | 'Journaled' | 'Pending'>('All');
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const selectedTrade = useMemo(() => 
    trades.find(t => t.id === selectedTradeId) || trades[0], 
  [trades, selectedTradeId]);

  // Local form state
  const [formData, setFormData] = useState<Partial<Trade>>({});
  const [aiLoading, setAiLoading] = useState(false);

  const generateAISummary = async () => {
    if (!selectedTrade) return;
    setAiLoading(true);
    try {
      const prompt = `Act as an expert trading performance analyst. Based on the following trade details, generate a concise, professional, and actionable summary.
      
      Trade Data:
      - Symbol: ${selectedTrade.symbol}
      - Direction: ${selectedTrade.type}
      - P&L: ${formatCurrency(selectedTrade.pnl || 0)}
      - Notes: ${formData.notes || 'N/A'}
      - Pre-Trade Analysis: ${formData.analysis?.preTrade || 'N/A'}
      - Post-Trade Review: ${formData.analysis?.postTrade || 'N/A'}
      - Lessons: ${formData.lessonsLearned?.join(', ') || 'N/A'}
      - Emotions: ${formData.emotions?.join(', ') || 'N/A'}
      - Rating: ${formData.rating}/10
      - Checklist: ${formData.executionChecklist?.join(', ') || 'N/A'}
      
      Focus on identifying the core reason for the outcome and provide 1 specific tip for future improvement. Keep it under 100 words. Use bullet points for insights.`;

      const summary = await aiService.generateContent(prompt);
      setFormData(prev => ({ ...prev, aiSummary: summary || "No summary generated." }));
    } catch (error) {
      console.error('AI Summary Error:', error);
    } finally {
      setAiLoading(false);
    }
  };

  useEffect(() => {
    if (selectedTrade) {
      setFormData({
        notes: selectedTrade.notes || '',
        analysis: {
          preTrade: selectedTrade.analysis?.preTrade || '',
          postTrade: selectedTrade.analysis?.postTrade || '',
        },
        emotions: selectedTrade.emotions || [],
        lessonsLearned: selectedTrade.lessonsLearned || [],
        rating: selectedTrade.rating || 5,
        riskReward: selectedTrade.riskReward || '1:2',
        tags: selectedTrade.tags || [],
        executionChecklist: selectedTrade.executionChecklist || [],
        aiSummary: selectedTrade.aiSummary || ''
      });
    }
  }, [selectedTrade]);

  const filteredTrades = useMemo(() => {
    return trades.filter(t => {
      const matchesSearch = t.symbol.toLowerCase().includes(search.toLowerCase());
      const hasJournal = !!(t.notes || t.analysis?.preTrade || t.analysis?.postTrade);
      if (filter === 'Journaled') return matchesSearch && hasJournal;
      if (filter === 'Pending') return matchesSearch && !hasJournal;
      return matchesSearch;
    });
  }, [trades, search, filter]);

  const handleSave = () => {
    if (selectedTrade) {
      onUpdateTrade({
        ...selectedTrade,
        ...formData
      } as Trade);
    }
  };

  const handleDelete = async () => {
    if (!selectedTrade || !onDeleteTrade) return;
    if (!confirm('ARCHIVE PURGE: Permanently remove this execution record? This action cannot be reversed.')) return;
    
    setDeletingId(selectedTrade.id);
    try {
      await onDeleteTrade(selectedTrade.id);
      setSelectedTradeId(trades.find(t => t.id !== selectedTrade.id)?.id || null);
    } catch (error) {
       console.error("Purge failure:", error);
    } finally {
      setDeletingId(null);
    }
  };

  const handleChecklistToggle = (item: string) => {
    const current = formData.executionChecklist || [];
    const updated = current.includes(item) 
      ? current.filter(i => i !== item)
      : [...current, item];
    setFormData({ ...formData, executionChecklist: updated });
  };

  return (
    <div className="flex bg-bg h-[calc(100vh-140px)] -m-8 border-t border-border overflow-hidden">
      {/* Sidebar Trades List */}
      <div className="w-[300px] border-r border-border flex flex-col bg-card/50">
        <div className="p-4 border-b border-border space-y-4">
           <div className="flex items-center justify-between mb-2">
              <h2 className="text-[11px] font-black text-text-muted uppercase tracking-widest flex items-center gap-2">
                 <BookOpen className="w-3.5 h-3.5 text-accent" />
                 Trade Journal
              </h2>
              <div className="flex items-center gap-1">
                 <span className="bg-white/5 px-2 py-0.5 rounded text-[9px] font-black text-text-muted">LIVE</span>
                 <span className="bg-accent/10 px-2 py-0.5 rounded text-[9px] font-black text-accent">{trades.length} ENTRIES</span>
              </div>
           </div>
           
           <div className="flex bg-bg p-0.5 rounded-lg border border-border">
              {['All', 'Journaled', 'Pending'].map((f) => (
                <button 
                  key={f}
                  onClick={() => setFilter(f as any)}
                  className={cn(
                    "flex-1 py-1.5 rounded-md text-[9px] font-black uppercase tracking-tighter transition-all",
                    filter === f ? "bg-accent text-black shadow-lg" : "text-text-muted hover:text-text"
                  )}
                >
                  {f} {f === 'All' ? trades.length : f === 'Journaled' ? trades.filter(t => t.notes).length : trades.filter(t => !t.notes).length}
                </button>
              ))}
           </div>

           <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-muted" />
              <input 
                type="text" 
                placeholder="Search symbol..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-bg border border-border rounded-lg py-2 pl-9 pr-3 text-xs focus:outline-none focus:border-accent/40"
              />
           </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
           {filteredTrades.map((trade) => (
             <button 
               key={trade.id}
               onClick={() => setSelectedTradeId(trade.id)}
               className={cn(
                 "w-full p-4 rounded-xl border transition-all text-left group relative overflow-hidden",
                 selectedTradeId === trade.id 
                   ? "bg-accent/5 border-accent/20" 
                   : "border-transparent hover:bg-white/5"
               )}
             >
               {selectedTradeId === trade.id && <div className="absolute left-0 top-0 bottom-0 w-1 bg-accent" />}
               <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center gap-3">
                     <span className="text-[13px] font-black text-text uppercase tracking-tight">{trade.symbol}</span>
                     <span className="bg-bg border border-border px-1.5 py-0.5 rounded-[4px] text-[8px] font-black text-text-muted">NEW</span>
                  </div>
                  <span className="text-[9px] font-bold text-text-muted">{formatInTimeZone(new Date(trade.entryDate), timezone, 'MMM d, HH:mm')}</span>
               </div>
               <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                     <span className={cn("text-[9px] font-black uppercase", trade.type === 'Long' ? 'text-blue-400' : 'text-orange-400')}>{trade.type}</span>
                     <span className="text-text-muted text-[10px] font-mono">${trade.entryPrice.toFixed(2)}</span>
                  </div>
                  <span className={cn("text-[11px] font-black tabular-nums", (trade.pnl || 0) >= 0 ? "text-accent" : "text-accent-alt")}>
                     {formatCurrency(trade.pnl || 0)}
                  </span>
               </div>
             </button>
           ))}
        </div>
      </div>

      {/* Main Journal Content */}
      <div className="flex-1 flex flex-col bg-bg overflow-y-auto custom-scrollbar">
        {!selectedTrade ? (
          <div className="flex-1 flex flex-col items-center justify-center space-y-4 opacity-30">
             <BookOpen className="w-16 h-16" />
             <span className="text-sm font-black uppercase tracking-widest">Select a trade to start journaling</span>
          </div>
        ) : (
          <div className="p-10 space-y-10 max-w-6xl mx-auto w-full">
             {/* Header */}
             <div className="flex items-center justify-between">
                <div className="flex items-center gap-6">
                   <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-white/5 border border-border rounded-xl flex items-center justify-center">
                         <Target className="w-6 h-6 text-accent" />
                      </div>
                      <div className="flex flex-col">
                         <div className="flex items-center gap-3">
                            <h2 className="text-2xl font-black text-text uppercase tracking-tighter">{selectedTrade.symbol}</h2>
                            <span className={cn(
                              "px-2 py-0.5 rounded text-[10px] font-black tracking-widest uppercase",
                              (selectedTrade.pnl || 0) > 0 ? "bg-accent text-black" : "bg-accent-alt text-white"
                            )}>
                              {(selectedTrade.pnl || 0) > 0 ? 'WINNER' : 'LOSER'}
                            </span>
                         </div>
                         <div className="flex items-center gap-4 text-[11px] font-bold text-text-muted">
                            <span className={selectedTrade.type === 'Long' ? 'text-blue-400' : 'text-orange-400'}>{selectedTrade.type}</span>
                            <span>Entry: ${selectedTrade.entryPrice}</span>
                            <span>Size: {selectedTrade.quantity}</span>
                            <span>{formatInTimeZone(new Date(selectedTrade.entryDate), timezone, 'MMM d, yyyy HH:mm')}</span>
                         </div>
                      </div>
                   </div>
                </div>
                <div className="flex items-center gap-3">
                   <button 
                     onClick={handleDelete}
                     disabled={deletingId === selectedTrade.id}
                     className="p-2 hover:bg-accent-alt/10 border border-accent-alt/20 rounded-lg transition-colors group/del"
                     title="Purge Record"
                   >
                      {deletingId === selectedTrade.id ? (
                        <Loader2 className="w-4 h-4 animate-spin text-accent-alt" />
                      ) : (
                        <Trash2 className="w-4 h-4 text-accent-alt group-hover/del:scale-110 transition-transform" />
                      )}
                   </button>
                   <button className="p-2 hover:bg-white/5 rounded-lg border border-border transition-colors">
                      <RotateCcw className="w-4 h-4 text-text-muted" />
                   </button>
                   <button className="flex items-center gap-2 px-4 py-2 hover:bg-accent/10 border border-accent/30 text-accent rounded-lg text-[11px] font-black uppercase transition-all">
                      <BarChart2 className="w-4 h-4" />
                      Analytics
                   </button>
                   <button 
                    onClick={handleSave}
                    className="flex items-center gap-2 px-6 py-2 bg-accent text-black rounded-lg text-[11px] font-black uppercase shadow-lg shadow-accent/10 hover:opacity-90 active:scale-95 transition-all"
                   >
                      <Save className="w-4 h-4" />
                      Save
                   </button>
                </div>
             </div>

             {/* Top Textareas Row */}
             <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-3">
                   <div className="flex items-center gap-2 text-[10px] font-black text-text-muted uppercase tracking-[2px]">
                      <History className="w-3.5 h-3.5 text-accent" />
                      Pre-Trade Analysis
                   </div>
                   <textarea 
                    value={formData.analysis?.preTrade ?? ''}
                    onChange={(e) => setFormData({ ...formData, analysis: { ...formData.analysis, preTrade: e.target.value } })}
                    placeholder="What did you see? Plan, thesis, levels, risk..."
                    className="w-full bg-card border border-border rounded-xl p-6 text-sm text-text-muted min-h-[160px] focus:outline-none focus:border-accent/40 placeholder:text-text-muted/30 leading-relaxed"
                   />
                </div>
                <div className="space-y-3">
                   <div className="flex items-center gap-2 text-[10px] font-black text-text-muted uppercase tracking-[2px]">
                      <MessageSquare className="w-3.5 h-3.5 text-accent" />
                      Post-Trade Review
                   </div>
                   <textarea 
                    value={formData.analysis?.postTrade ?? ''}
                    onChange={(e) => setFormData({ ...formData, analysis: { ...formData.analysis, postTrade: e.target.value } })}
                    placeholder="What happened? Execution, slippage, improvements..."
                    className="w-full bg-card border border-border rounded-xl p-6 text-sm text-text-muted min-h-[160px] focus:outline-none focus:border-accent/40 placeholder:text-text-muted/30 leading-relaxed"
                   />
                </div>
             </div>

             {/* Risk Reward Bar */}
             <div className="bg-accent/5 border border-accent/10 rounded-xl p-3 flex items-center gap-4">
                <div className="flex items-center gap-2 text-[10px] font-black text-accent uppercase tracking-[2px] ml-4">
                   <Activity className="w-4 h-4" />
                   Risk : Reward
                </div>
                <div className="flex items-center gap-2">
                   <input 
                    type="text" 
                    value={formData.riskReward ?? ''}
                    onChange={(e) => setFormData({ ...formData, riskReward: e.target.value })}
                    className="w-12 bg-bg border border-border rounded px-2 py-1 text-center text-xs font-bold focus:outline-none focus:border-accent/50" 
                   />
                </div>
             </div>

             {/* Middle Row: Notes & Lessons */}
             <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-3">
                   <div className="flex items-center gap-2 text-[10px] font-black text-text-muted uppercase tracking-[2px]">
                      <MessageSquare className="w-3.5 h-3.5 text-accent" />
                      Trade Notes
                   </div>
                   <textarea 
                    value={formData.notes ?? ''}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="General thoughts, market conditions, or strategy deviations..."
                    className="w-full bg-card border border-border rounded-xl p-6 text-sm text-text-muted min-h-[140px] focus:outline-none focus:border-accent/40 focus:bg-white/[0.01] transition-all leading-relaxed"
                   />
                </div>
                <div className="space-y-3">
                   <div className="flex items-center gap-2 text-[10px] font-black text-text-muted uppercase tracking-[2px]">
                      <Lightbulb className="w-3.5 h-3.5 text-accent" />
                      Lessons Learned
                   </div>
                   <textarea 
                    value={formData.lessonsLearned?.join('\n') ?? ''}
                    onChange={(e) => setFormData({ ...formData, lessonsLearned: e.target.value.split('\n').filter(s => s.trim() !== '') })}
                    placeholder="1. Bullet point insights\n2. Key takeaways to avoid or repeat..."
                    className="w-full bg-card border border-border rounded-xl p-6 text-sm text-text-muted min-h-[140px] focus:outline-none focus:border-accent/40 focus:bg-white/[0.01] transition-all leading-relaxed"
                   />
                </div>
             </div>

             {/* Bottom Options: Emotions, Tags, Rating */}
             <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="space-y-3">
                   <div className="flex items-center gap-2 text-[10px] font-black text-text-muted uppercase tracking-[2px]">
                      <Thermometer className="w-3.5 h-3.5 text-accent" />
                      Emotions
                   </div>
                   <input 
                    type="text" 
                    value={formData.emotions?.join(', ') ?? ''}
                    onChange={(e) => setFormData({ ...formData, emotions: e.target.value.split(',').map(s => s.trim()) })}
                    placeholder="Calm, anxious, FOMO, confident..."
                    className="w-full bg-card border border-border rounded-xl p-5 text-sm text-text-muted focus:outline-none focus:border-accent/40"
                   />
                </div>
                <div className="space-y-3">
                   <div className="flex items-center gap-2 text-[10px] font-black text-text-muted uppercase tracking-[2px]">
                      <Tag className="w-3.5 h-3.5 text-accent" />
                      Tags
                   </div>
                   <input 
                    type="text" 
                    value={formData.tags?.join(', ') ?? ''}
                    onChange={(e) => setFormData({ ...formData, tags: e.target.value.split(',').map(s => s.trim()) })}
                    placeholder="breakout, trend, news..."
                    className="w-full bg-card border border-border rounded-xl p-5 text-sm text-text-muted focus:outline-none focus:border-accent/40"
                   />
                </div>
                <div className="space-y-3">
                   <div className="flex items-center justify-between text-[10px] font-black text-text-muted uppercase tracking-[2px]">
                      <div className="flex items-center gap-2">
                         <TrendingUp className="w-3.5 h-3.5 text-accent" />
                         Rating
                      </div>
                      <span className="text-accent">{formData.rating}/10</span>
                   </div>
                   <div className="bg-card border border-border rounded-xl p-7 flex items-center h-[58px]">
                      <input 
                        type="range" 
                        min="1" 
                        max="10" 
                        value={formData.rating ?? 5}
                        onChange={(e) => setFormData({ ...formData, rating: parseInt(e.target.value) })}
                        className="w-full h-1 bg-bg rounded-lg appearance-none cursor-pointer accent-accent"
                      />
                   </div>
                </div>
             </div>

             {/* Execution Checklist */}
             <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-border pb-4">
                   <div className="flex items-center gap-2 text-[10px] font-black text-text-muted uppercase tracking-[2px]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-accent" />
                      Execution Checklist
                   </div>
                   <span className="text-[10px] text-text-muted font-bold">{formData.executionChecklist?.length || 0}/5</span>
                </div>
                <div className="flex flex-wrap gap-4">
                   {CHECKLIST_ITEMS.map((item) => (
                     <button 
                       key={item}
                       onClick={() => handleChecklistToggle(item)}
                       className={cn(
                        "flex items-center gap-3 px-6 py-4 border rounded-xl transition-all",
                        formData.executionChecklist?.includes(item) 
                          ? "bg-accent/10 border-accent/40 text-accent" 
                          : "bg-card border-border text-text-muted hover:border-text-muted"
                       )}
                     >
                       <div className={cn(
                        "w-4 h-4 rounded border flex items-center justify-center transition-all",
                        formData.executionChecklist?.includes(item) ? "bg-accent border-accent" : "bg-bg border-border"
                       )}>
                          {formData.executionChecklist?.includes(item) && <CheckCircle2 className="w-3 h-3 text-black" />}
                       </div>
                       <span className="text-xs font-bold uppercase tracking-tight">{item}</span>
                     </button>
                   ))}
                   <button className="flex items-center gap-2 px-6 py-4 bg-bg border border-dashed border-border rounded-xl hover:border-accent/40 transition-all text-text-muted text-xs font-bold uppercase uppercase tracking-tight">
                      <Plus className="w-3.5 h-3.5" />
                      Add custom item...
                   </button>
                </div>
             </div>

             {/* Screenshots */}
             <div className="space-y-4">
                <div className="flex items-center gap-2 text-[10px] font-black text-text-muted uppercase tracking-[2px] border-b border-border pb-4">
                   <ImageIcon className="w-3.5 h-3.5 text-accent" />
                   Screenshots & Charts
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6">
                   {selectedTrade.screenshots?.map((url, i) => (
                     <a 
                       key={i} 
                       href={url} 
                       target="_blank" 
                       rel="noopener noreferrer"
                       className="aspect-square bg-card border border-border rounded-xl overflow-hidden hover:border-accent/30 transition-all group relative"
                     >
                        <img src={url} alt={`Screenshot ${i+1}`} className="w-full h-full object-cover transition-transform group-hover:scale-110" />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                           <Plus className="w-5 h-5 text-white" />
                        </div>
                     </a>
                   ))}
                   <button className="aspect-square bg-bg border-2 border-dashed border-border rounded-xl flex flex-col items-center justify-center gap-2 hover:border-accent/40 transition-all group opacity-50 cursor-not-allowed">
                      <Plus className="w-5 h-5 text-text-muted group-hover:text-accent transition-colors" />
                      <span className="text-[9px] font-black text-text-muted uppercase tracking-widest">Add Image</span>
                   </button>
                </div>
             </div>

              {/* AI Summary Section */}
              <div className="space-y-4">
                 <div className="flex items-center justify-between border-b border-border pb-4">
                    <div className="flex items-center gap-2 text-[10px] font-black text-blue-400 uppercase tracking-[2px]">
                       <Bot className="w-3.5 h-3.5" />
                       AI Trade Insight
                    </div>
                    <button 
                      onClick={generateAISummary}
                      disabled={aiLoading}
                      className="flex items-center gap-2 px-3 py-1 bg-blue-400/10 border border-blue-400/30 text-blue-400 rounded-lg text-[9px] font-black uppercase transition-all hover:bg-blue-400/20"
                    >
                       {aiLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                       {formData.aiSummary ? 'Refresh Insight' : 'Generate Insight'}
                    </button>
                 </div>
                 
                 {formData.aiSummary ? (
                   <div className="bg-blue-400/5 border border-blue-400/20 rounded-xl p-6 relative overflow-hidden group">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-blue-400/5 rounded-full -mr-16 -mt-16 blur-2xl pointer-events-none" />
                      <div className="prose prose-invert max-w-none prose-p:text-text-muted prose-p:text-xs prose-p:leading-relaxed prose-li:text-text-muted prose-li:text-xs prose-strong:text-blue-400">
                        <Markdown>{formData.aiSummary}</Markdown>
                      </div>
                   </div>
                 ) : (
                   <div className="bg-card/30 border border-dashed border-border rounded-xl p-8 flex flex-col items-center justify-center text-center space-y-3">
                      <Bot className="w-8 h-8 text-text-muted opacity-20" />
                      <div className="space-y-1">
                         <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest">No Intelligence Data</p>
                         <p className="text-[9px] text-text-muted/50 max-w-[200px]">Click generate to get an AI-powered summary of your trade performance.</p>
                      </div>
                   </div>
                 )}
              </div>

             {/* Trade Details / Chart Area */}
             <div className="space-y-4">
                <div className="bg-card border border-border rounded-xl overflow-hidden">
                   <div className="p-4 border-b border-border bg-white/[0.02] flex items-center justify-between">
                      <div className="flex items-center gap-4">
                         <div className="bg-bg border border-border px-3 py-1 rounded text-[10px] font-black text-text uppercase">
                            {selectedTrade.symbol} <span className="text-blue-400">LONG</span>
                         </div>
                         <div className="flex gap-4 text-[11px] font-bold">
                            <div className="flex flex-col">
                               <span className="text-[8px] text-text-muted uppercase tracking-wider">Entry</span>
                               <span className="text-text tabular-nums">${selectedTrade.entryPrice}</span>
                            </div>
                            <div className="flex flex-col">
                               <span className="text-[8px] text-text-muted uppercase tracking-wider">Exit</span>
                               <span className="text-text tabular-nums">${selectedTrade.exitPrice || '-'}</span>
                            </div>
                            <div className="flex flex-col">
                               <span className="text-[8px] text-text-muted uppercase tracking-wider">P&L</span>
                               <span className={cn("tabular-nums", (selectedTrade.pnl || 0) >= 0 ? "text-accent" : "text-accent-alt")}>
                                  ${(selectedTrade.pnl || 0).toFixed(2)}
                               </span>
                            </div>
                         </div>
                      </div>
                      <div className="flex items-center gap-2">
                         <button className="flex items-center gap-2 px-3 py-1.5 hover:bg-white/5 border border-border rounded text-[9px] font-black text-text-muted uppercase tracking-widest transition-all">
                            <Activity className="w-3.5 h-3.5" />
                            Analyze
                         </button>
                         <button className="flex items-center gap-2 px-3 py-1.5 hover:bg-white/5 border border-border rounded text-[9px] font-black text-text-muted uppercase tracking-widest transition-all">
                            <Play className="w-3.5 h-3.5" />
                            Replay
                         </button>
                      </div>
                   </div>
                   <div className="h-80 bg-bg/30 flex flex-col items-center justify-center space-y-3 opacity-30">
                      <BarChart2 className="w-10 h-10" />
                      <div className="text-center">
                         <h4 className="text-[11px] font-black text-text uppercase tracking-widest">Chart Not Available</h4>
                         <p className="text-[10px] text-text-muted mt-1">This trade was added manually. Connect<br/>a trading account to view real-time<br/>charts for your trades.</p>
                      </div>
                   </div>
                </div>
             </div>
          </div>
        )}
      </div>
    </div>
  );
}
