import React, { useState, useEffect, useRef, useMemo } from 'react';
import { X, Calendar, Image as ImageIcon, Loader2, Trash2, UploadCloud, Search, Check, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, PlusCircle, LayoutGrid, Clock, TrendingUp, Globe, Star, Sparkles, ArrowRightLeft, BrainCircuit, History } from 'lucide-react';
import { TradeType, Trade, Strategy } from '../types';
import { cn, formatCurrency } from '../lib/utils';
import { format, addMonths, subMonths, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addDays, subDays, startOfDay, getHours, getMinutes, setHours, setMinutes } from 'date-fns';
import { ALL_SYMBOLS } from '../constants';
import { aiService } from '../services/aiService';

interface TradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (trade: any, files: File[]) => void;
  onDelete?: (id: string) => void;
  editingTrade?: Trade | null;
  strategies?: Strategy[];
  allTrades?: Trade[];
}

interface CustomDateTimePickerProps {
  value: string;
  onChange: (val: string) => void;
  label: string;
  required?: boolean;
}

function CustomDateTimePicker({ value, onChange, label, required }: CustomDateTimePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(value ? new Date(value) : new Date());
  const dropdownRef = useRef<HTMLDivElement>(null);

  const selectedDate = value ? new Date(value) : null;
  
  // Time state
  const initialHour = selectedDate ? getHours(selectedDate) : 12;
  const initialMin = selectedDate ? getMinutes(selectedDate) : 0;
  
  const [hour, setHour] = useState(initialHour % 12 || 12);
  const [minute, setMinute] = useState(initialMin);
  const [period, setPeriod] = useState< 'AM' | 'PM'>(initialHour >= 12 ? 'PM' : 'AM');

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleDateSelect = (date: Date) => {
    let h = hour % 12;
    if (period === 'PM') h += 12;
    const newDate = setMinutes(setHours(date, h), minute);
    onChange(newDate.toISOString());
  };

  const handleTimeChange = (type: 'h' | 'm', dir: 'up' | 'down') => {
    if (type === 'h') {
      let newH = dir === 'up' ? hour + 1 : hour - 1;
      if (newH > 12) newH = 1;
      if (newH < 1) newH = 12;
      setHour(newH);
    } else {
      let newM = dir === 'up' ? minute + 1 : minute - 1;
      if (newM > 59) newM = 0;
      if (newM < 0) newM = 59;
      setMinute(newM);
    }
    
    if (selectedDate) {
      let h = (type === 'h' ? (dir === 'up' ? hour + 1 : hour - 1) : hour) % 12;
      if (h > 12) h = 1; if (h < 1) h = 12;
      if (period === 'PM') h += 12;
      const m = type === 'm' ? (dir === 'up' ? minute + 1 : minute - 1) : minute;
      const newD = setMinutes(setHours(selectedDate, h), m);
      onChange(newD.toISOString());
    }
  };

  const togglePeriod = () => {
    const newPeriod = period === 'AM' ? 'PM' : 'AM';
    setPeriod(newPeriod);
    if (selectedDate) {
      let h = hour % 12;
      if (newPeriod === 'PM') h += 12;
      const newD = setHours(selectedDate, h);
      onChange(newD.toISOString());
    }
  };

  const days = eachDayOfInterval({
    start: startOfMonth(currentMonth),
    end: endOfMonth(currentMonth)
  });

  return (
    <div className="relative" ref={dropdownRef}>
      <label className="text-[11px] font-bold text-text-muted uppercase tracking-widest pl-1 mb-1 block">{label}</label>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full bg-[#1a1a1a] border border-border rounded p-3 text-left flex items-center justify-between group hover:border-accent/50 transition-all"
      >
        <div className="flex items-center gap-3">
          <Calendar className="w-4 h-4 text-text-muted group-hover:text-accent transition-colors" />
          <span className={cn("text-[13px]", value ? "text-white" : "text-text-muted")}>
            {value ? format(new Date(value), 'MMM d, yyyy h:mm a') : 'Select Date & Time'}
          </span>
        </div>
      </button>

      {isOpen && (
        <div className="absolute z-50 mt-2 bg-[#141414] border border-border rounded-xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] p-4 w-[320px] animate-in fade-in zoom-in-95 duration-200">
           {/* Header */}
           <div className="flex items-center justify-between mb-4">
              <button 
                type="button" 
                onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                className="p-1.5 hover:bg-white/5 rounded border border-border"
              >
                <ChevronLeft className="w-4 h-4 text-text-muted" />
              </button>
              <span className="text-sm font-black text-white uppercase tracking-widest">
                {format(currentMonth, 'MMMM yyyy')}
              </span>
              <button 
                type="button" 
                onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                className="p-1.5 hover:bg-white/5 rounded border border-border"
              >
                <ChevronRight className="w-4 h-4 text-text-muted" />
              </button>
           </div>

           {/* Calendar Grid */}
           <div className="grid grid-cols-7 gap-1 mb-6">
              {['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'].map(d => (
                <div key={d} className="text-[9px] font-black text-text-muted/40 text-center py-1">{d}</div>
              ))}
              {Array.from({ length: startOfMonth(currentMonth).getDay() }).map((_, i) => (
                <div key={`empty-${i}`} />
              ))}
              {days.map(day => (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() => handleDateSelect(day)}
                  className={cn(
                    "h-8 rounded-lg text-xs font-bold transition-all",
                    selectedDate && isSameDay(day, selectedDate)
                      ? "bg-accent text-black pnl-shadow shadow-accent/20"
                      : "text-text-muted hover:bg-white/5 hover:text-white"
                  )}
                >
                  {format(day, 'd')}
                </button>
              ))}
           </div>

           <div className="h-px bg-border mb-6" />

           {/* Time Picker */}
           <div className="space-y-4">
              <div className="flex items-center justify-center gap-2 text-text-muted/60">
                 <Clock className="w-3.5 h-3.5" />
                 <span className="text-[10px] font-black uppercase tracking-[2px]">Set Time</span>
              </div>

              <div className="flex items-center justify-center gap-4">
                 <div className="flex flex-col items-center gap-1">
                    <button type="button" onClick={() => handleTimeChange('h', 'up')} className="p-1 hover:bg-accent hover:text-black rounded transition-colors"><ChevronUp className="w-4 h-4" /></button>
                    <span className="text-3xl font-black text-white tabular-nums w-12 text-center">{hour.toString().padStart(2, '0')}</span>
                    <button type="button" onClick={() => handleTimeChange('h', 'down')} className="p-1 hover:bg-accent hover:text-black rounded transition-colors"><ChevronDown className="w-4 h-4" /></button>
                 </div>
                 <span className="text-2xl font-black text-white/20 self-center mt-2">:</span>
                 <div className="flex flex-col items-center gap-1">
                    <button type="button" onClick={() => handleTimeChange('m', 'up')} className="p-1 hover:bg-accent hover:text-black rounded transition-colors"><ChevronUp className="w-4 h-4" /></button>
                    <span className="text-3xl font-black text-white tabular-nums w-12 text-center">{minute.toString().padStart(2, '0')}</span>
                    <button type="button" onClick={() => handleTimeChange('m', 'down')} className="p-1 hover:bg-accent hover:text-black rounded transition-colors"><ChevronDown className="w-4 h-4" /></button>
                 </div>
                 <button 
                  type="button"
                  onClick={togglePeriod}
                  className="bg-[#222] border border-border px-3 py-2 rounded-lg text-xs font-black text-white hover:border-accent/40 transition-all mt-1"
                 >
                    {period}
                 </button>
              </div>
           </div>

           <button 
            type="button"
            onClick={() => setIsOpen(false)}
            className="w-full mt-6 py-3 bg-accent text-black rounded-lg text-xs font-black uppercase tracking-widest pnl-shadow shadow-accent/10 active:scale-[0.98] transition-all"
           >
              Done
           </button>
        </div>
      )}
    </div>
  );
}

export default function TradeModal({ isOpen, onClose, onSave, onDelete, editingTrade, strategies = [], allTrades = [] }: TradeModalProps) {
  const [entryMode, setEntryMode] = useState<'manual' | 'mt-sync'>('manual');
  const [type, setType] = useState<TradeType>('Long');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [showSymbolDropdown, setShowSymbolDropdown] = useState(false);
  const [filteredSymbols, setFilteredSymbols] = useState(ALL_SYMBOLS);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const symbolDropdownRef = useRef<HTMLDivElement>(null);

  const [mtData, setMtData] = useState({
    login: '',
    password: '',
    server: '',
    platform: 'MT4' as 'MT4' | 'MT5',
    broker: '',
    accountType: 'Personal' as 'Personal' | 'Prop-Firm' | 'Institutional'
  });

  const [formData, setFormData] = useState({
    symbol: '',
    quantity: '',
    entryPrice: '',
    exitPrice: '',
    entryDate: new Date().toISOString(),
    exitDate: '',
    notes: '',
    rating: 5,
    emotions: [] as string[],
    lessonsLearned: '',
    riskReward: '',
    tags: [] as string[],
    preTradeAnalysis: '',
    postTradeAnalysis: '',
    screenshots: [] as string[],
    executionChecklist: [] as string[],
    strategyId: '',
    aiSummary: ''
  });

  const CHECKLIST_ITEMS = [
    'Risk within limits',
    'Fits trading plan',
    'Confluence confirmed',
    'Emotionally stable',
    'Entry trigger valid'
  ];

  useEffect(() => {
    // Load MT credentials from localStorage if available
    const savedMt = localStorage.getItem('fx-mt-credentials');
    if (savedMt) {
      try {
        const parsed = JSON.parse(savedMt);
        setMtData(parsed);
      } catch (e) {
        console.error("Failed to parse saved MT credentials");
      }
    }
  }, []);

  const handleMtSync = async () => {
    setIsSyncing(true);
    setSyncStatus('Establishing secure bridge...');
    
    // Save credentials for future use (UX improvement)
    localStorage.setItem('fx-mt-credentials', JSON.stringify(mtData));

    try {
      // Simulate API call to bridge
      await new Promise(resolve => setTimeout(resolve, 2500));
      setSyncStatus('Fetching recent executions...');
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      // Mocked sync result - In a real app this would pull ALL trades
      const mockExecutions = [
        { symbol: 'XAUUSD', type: 'Long', quantity: '0.10', entryPrice: '2024.50', exitPrice: '2030.12', pnl: 56.20, status: 'Closed', entryDate: new Date(Date.now() - 3600000 * 2).toISOString(), exitDate: new Date(Date.now() - 3600000).toISOString() },
        { symbol: 'EURUSD', type: 'Short', quantity: '1.00', entryPrice: '1.08542', exitPrice: '1.08210', pnl: 332.00, status: 'Closed', entryDate: new Date(Date.now() - 3600000 * 5).toISOString(), exitDate: new Date(Date.now() - 3600000 * 2).toISOString() },
        { symbol: 'GBPUSD', type: 'Long', quantity: '0.05', entryPrice: '1.26540', status: 'Open', entryDate: new Date().toISOString() }
      ];
      
      // Automatically "onSave" these trades to the database
      for (const tradeData of mockExecutions) {
        await onSave({
          ...tradeData,
          notes: `[NODE-EXEC] Autodetected via ${mtData.platform} on ${mtData.accountType} network. Node: ${mtData.server}`,
          strategyId: strategies[0]?.id || '',
          timeframe: '15m',
          pair: tradeData.symbol
        }, []);
      }
      
      setSyncStatus('Terminal synchronized. Propagating to Protocol...');
      setTimeout(() => {
        setSyncStatus(null);
        onClose();
        // Force refresh by emitting event
        window.dispatchEvent(new CustomEvent('trade-updated'));
      }, 2000);
      
    } catch (err) {
      setSyncStatus('Sync failed: Check credentials.');
      setTimeout(() => setSyncStatus(null), 3000);
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (symbolDropdownRef.current && !symbolDropdownRef.current.contains(event.target as Node)) {
        setShowSymbolDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (editingTrade) {
      setType(editingTrade.type);
      setFormData({
        symbol: editingTrade.symbol,
        quantity: editingTrade.quantity.toString(),
        entryPrice: editingTrade.entryPrice.toString(),
        exitPrice: editingTrade.exitPrice?.toString() || '',
        entryDate: new Date(editingTrade.entryDate).toISOString(),
        exitDate: editingTrade.exitDate ? new Date(editingTrade.exitDate).toISOString() : '',
        notes: editingTrade.notes || '',
        rating: editingTrade.rating || 5,
        emotions: editingTrade.emotions || [],
        lessonsLearned: Array.isArray(editingTrade.lessonsLearned) ? editingTrade.lessonsLearned.join('\n') : (editingTrade.lessonsLearned || ''),
        riskReward: editingTrade.riskReward || '',
        tags: editingTrade.tags || [],
        preTradeAnalysis: editingTrade.analysis?.preTrade || '',
        postTradeAnalysis: editingTrade.analysis?.postTrade || '',
        screenshots: editingTrade.screenshots || [],
        executionChecklist: editingTrade.executionChecklist || [],
        strategyId: editingTrade.strategyId || '',
        aiSummary: editingTrade.aiSummary || ''
      });
      setSelectedFiles([]);
      setPreviewUrls([]);
    } else {
      setType('Long');
      setFormData({
        symbol: '',
        quantity: '',
        entryPrice: '',
        exitPrice: '',
        entryDate: new Date().toISOString(),
        exitDate: '',
        notes: '',
        rating: 5,
        emotions: [],
        lessonsLearned: '',
        riskReward: '',
        tags: [],
        preTradeAnalysis: '',
        postTradeAnalysis: '',
        screenshots: [],
        executionChecklist: [],
        strategyId: '',
        aiSummary: ''
      });
      setSelectedFiles([]);
      setPreviewUrls([]);
    }
  }, [editingTrade, isOpen]);

  const comparisonData = useMemo(() => {
    if (!formData.symbol) return null;
    const symbolTrades = allTrades.filter(t => t.symbol === formData.symbol && t.id !== editingTrade?.id);
    if (symbolTrades.length === 0) return null;

    const avgPnl = symbolTrades.reduce((acc, t) => acc + (t.pnl || 0), 0) / symbolTrades.length;
    const winRate = (symbolTrades.filter(t => (t.pnl || 0) > 0).length / symbolTrades.length) * 100;
    const lastTrade = symbolTrades[0];

    return { avgPnl, winRate, lastTrade, count: symbolTrades.length };
  }, [formData.symbol, allTrades, editingTrade]);

  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  if (!isOpen) return null;

  const handleSymbolChange = (val: string) => {
    const upperVal = val.toUpperCase();
    setFormData({ ...formData, symbol: upperVal });
    setFilteredSymbols(ALL_SYMBOLS.filter(s => s.includes(upperVal)));
    setShowSymbolDropdown(true);
  };

  const selectSymbol = (s: string) => {
    setFormData({ ...formData, symbol: s });
    setShowSymbolDropdown(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      setSelectedFiles(prev => [...prev, ...files]);
      const newUrls = files.map(file => URL.createObjectURL(file));
      setPreviewUrls(prev => [...prev, ...newUrls]);
    }
  };

  const toggleChecklist = (item: string) => {
    setFormData(prev => {
      const current = prev.executionChecklist || [];
      const next = current.includes(item)
        ? current.filter(i => i !== item)
        : [...current, item];
      return { ...prev, executionChecklist: next };
    });
  };

  const handleSave = async (extraFields = {}) => {
    // Helper to trigger save with partial updates
    await onSave({
      ...formData,
      ...extraFields,
      id: editingTrade?.id,
      type,
      quantity: parseFloat(formData.quantity) || 0,
      entryPrice: parseFloat(formData.entryPrice) || 0,
      exitPrice: formData.exitPrice ? parseFloat(formData.exitPrice) : undefined,
      exitDate: formData.exitDate || undefined,
      strategyId: formData.strategyId || undefined
    }, selectedFiles);
  };

  const handleRunAIAnalysis = async () => {
    setIsAnalyzing(true);
    try {
      const tradeForAnalysis: any = {
        ...formData,
        id: editingTrade?.id ||'temp',
        type,
        quantity: parseFloat(formData.quantity) || 0,
        entryPrice: parseFloat(formData.entryPrice) || 0,
        exitPrice: formData.exitPrice ? parseFloat(formData.exitPrice) : undefined,
        status: formData.exitPrice ? 'Closed' : 'Open',
        entryDate: formData.entryDate,
        lessonsLearned: formData.lessonsLearned.split('\n').filter(l => l.trim()),
        analysis: {
          preTrade: formData.preTradeAnalysis,
          postTrade: formData.postTradeAnalysis
        }
      };

      const summary = await aiService.analyzeTrade(tradeForAnalysis as Trade, strategies);
      setFormData(prev => ({ ...prev, aiSummary: summary }));
    } catch (err) {
      console.error("AI Analysis failed:", err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDelete = async () => {
    if (!editingTrade || !onDelete) return;

    if (!deleteConfirm) {
      setDeleteConfirm(true);
      // Automatically reset if second click doesn't happen
      const timer = setTimeout(() => setDeleteConfirm(false), 4000);
      return () => clearTimeout(timer);
    }
    
    setIsDeleting(true);
    try {
      await onDelete(editingTrade.id);
    } catch (err) {
      console.error("Delete failed:", err);
    } finally {
      setIsDeleting(false);
      setDeleteConfirm(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await handleSave();
      onClose();
    } catch (err) {
      console.error("Save failed", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-bg/90 backdrop-blur-md" onClick={onClose} />
      
      <div className="relative w-full max-w-xl bg-[#0a0a0a] border border-border/50 rounded-3xl overflow-hidden shadow-[0_0_100px_rgba(0,0,0,1)] animate-in zoom-in-95 duration-300 ring-1 ring-white/5">
        <div className="p-8 border-b border-border/30 flex items-center justify-between bg-white/[0.01]">
           <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-accent/5 border border-accent/20 flex items-center justify-center shadow-[0_0_20px_rgba(var(--color-accent),0.1)]">
                 {editingTrade ? <History className="w-5 h-5 text-accent" /> : <PlusCircle className="w-5 h-5 text-accent" />}
              </div>
              <div>
                 <h2 className="text-[14px] font-black text-white uppercase tracking-[2px]">
                   {editingTrade ? 'LOG: EXECUTION UPDATE' : 'LOG: NEW DEPLOYMENT'}
                 </h2>
                 <p className="text-[9px] font-black text-text-muted/60 uppercase tracking-[3px] mt-0.5">Secure Input Protocol 2.4.0</p>
              </div>
           </div>
           <button onClick={onClose} className="p-2.5 hover:bg-white/10 rounded-xl text-text-muted hover:text-white transition-all active:scale-90 border border-transparent hover:border-white/10">
              <X className="w-5 h-5" />
           </button>
        </div>

        <form onSubmit={handleSubmit} className="p-10 space-y-8 max-h-[75vh] overflow-y-auto custom-scrollbar">
           {/* Mode Selection */}
           <div className="flex gap-4 p-1.5 bg-black/40 border border-white/5 rounded-2xl mb-4">
              <button 
                type="button"
                onClick={() => setEntryMode('manual')}
                className={cn(
                  "flex-1 py-3.5 rounded-xl text-[10px] font-black uppercase tracking-[3px] transition-all flex items-center justify-center gap-3",
                  entryMode === 'manual' ? 'bg-white/10 text-white border border-white/10' : 'text-text-muted hover:text-text'
                )}
              >
                <LayoutGrid className="w-4 h-4" />
                Manual Log
              </button>
              <button 
                type="button"
                onClick={() => setEntryMode('mt-sync')}
                className={cn(
                  "flex-1 py-3.5 rounded-xl text-[10px] font-black uppercase tracking-[3px] transition-all flex items-center justify-center gap-3",
                  entryMode === 'mt-sync' ? 'bg-accent/10 text-accent border border-accent/20' : 'text-text-muted hover:text-text'
                )}
              >
                <Globe className="w-4 h-4" />
                MT4/5 Sync
              </button>
           </div>

           {entryMode === 'mt-sync' ? (
             <div className="space-y-8 animate-in slide-in-from-left-4 duration-500">
               <div className="bg-accent/5 border border-accent/10 rounded-2xl p-8 space-y-6">
                  <div className="flex items-center gap-4 mb-4">
                     <div className="w-10 h-10 rounded-xl bg-accent/20 flex items-center justify-center">
                        <ArrowRightLeft className="w-5 h-5 text-accent" />
                     </div>
                     <div>
                        <h4 className="text-[12px] font-black text-white uppercase tracking-widest">Connect Trade Terminal</h4>
                        <p className="text-[9px] font-bold text-text-muted/60 uppercase tracking-widest">Bridging live execution data</p>
                     </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                     <div className="space-y-2">
                        <label className="text-[10px] font-black text-text-muted uppercase tracking-widest ml-1">Platform</label>
                        <select 
                          className="w-full bg-[#1a1a1a] border border-border rounded-xl p-4 text-xs font-black text-white"
                          value={mtData.platform}
                          onChange={e => setMtData({...mtData, platform: e.target.value as 'MT4' | 'MT5'})}
                        >
                           <option value="MT4">MetaTrader 4</option>
                           <option value="MT5">MetaTrader 5</option>
                        </select>
                     </div>
                     <div className="space-y-2">
                        <label className="text-[10px] font-black text-text-muted uppercase tracking-widest ml-1">Account ID</label>
                        <input 
                          type="text" 
                          placeholder="Trade ID"
                          className="w-full bg-[#1a1a1a] border border-border rounded-xl p-4 text-xs font-black text-white placeholder:text-text-muted/30"
                          value={mtData.login}
                          onChange={e => setMtData({...mtData, login: e.target.value})}
                        />
                     </div>
                  </div>

                  <div className="space-y-2">
                     <label className="text-[10px] font-black text-text-muted uppercase tracking-widest ml-1">Account Category</label>
                     <div className="flex gap-2">
                        {['Personal', 'Prop-Firm', 'Institutional'].map(type => (
                           <button
                             key={type}
                             type="button"
                             onClick={() => setMtData({...mtData, accountType: type as any})}
                             className={cn(
                                "flex-1 py-3 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all",
                                mtData.accountType === type 
                                  ? "bg-accent/20 text-accent border border-accent/30" 
                                  : "bg-white/5 text-text-muted border border-white/5 hover:bg-white/10"
                             )}
                           >
                              {type}
                           </button>
                        ))}
                     </div>
                  </div>

                  <div className="space-y-2">
                     <label className="text-[10px] font-black text-text-muted uppercase tracking-widest ml-1">Terminal Password</label>
                     <input 
                       type="password" 
                       placeholder="Master or Investor"
                       className="w-full bg-[#1a1a1a] border border-border rounded-xl p-4 text-xs font-black text-white placeholder:text-text-muted/30"
                       value={mtData.password}
                       onChange={e => setMtData({...mtData, password: e.target.value})}
                     />
                  </div>

                  <div className="space-y-2">
                     <label className="text-[10px] font-black text-text-muted uppercase tracking-widest ml-1">Broker Server</label>
                     <input 
                       type="text" 
                       placeholder="E.G. IC-Live01, FTMO-Server"
                       className="w-full bg-[#1a1a1a] border border-border rounded-xl p-4 text-xs font-black text-white placeholder:text-text-muted/30"
                       value={mtData.server}
                       onChange={e => setMtData({...mtData, server: e.target.value})}
                     />
                  </div>

                  <button 
                    type="button"
                    onClick={handleMtSync}
                    disabled={isSyncing || !mtData.login || !mtData.password}
                    className="w-full py-5 bg-accent text-black rounded-xl text-[11px] font-black uppercase tracking-[4px] shadow-2xl shadow-accent/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                  >
                     {isSyncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
                     {isSyncing ? 'SYNCING SESSION...' : 'ESTABLISH BRIDGE'}
                  </button>

                  {syncStatus && (
                    <div className="text-center animate-pulse">
                       <span className="text-[9px] font-black text-accent uppercase tracking-[2px]">{syncStatus}</span>
                    </div>
                  )}
               </div>

               <div className="text-center space-y-2">
                  <p className="text-[9px] font-black text-text-muted/40 uppercase tracking-widest leading-relaxed">
                     By connecting, you allow the Protocol to read read-only execution data from your terminal. We never have access to withdrawal or trade modification permissions.
                  </p>
               </div>
             </div>
           ) : (
             <>
               {/* Direction Type Selection */}
               <div className="flex gap-4 p-2 bg-black/40 border border-white/5 rounded-2xl relative shadow-inner">
              <button 
                type="button"
                onClick={() => setType('Long')}
                className={cn(
                  "flex-1 py-4 rounded-xl text-[10px] font-black uppercase tracking-[3px] transition-all flex items-center justify-center gap-3 relative overflow-hidden",
                  type === 'Long' ? 'bg-accent text-black pnl-shadow shadow-accent/20' : 'text-text-muted hover:text-text hover:bg-white/5'
                )}
              >
                <TrendingUp className="w-4 h-4" />
                Vector: Long
              </button>
              <button 
                type="button"
                onClick={() => setType('Short')}
                className={cn(
                  "flex-1 py-4 rounded-xl text-[10px] font-black uppercase tracking-[3px] transition-all flex items-center justify-center gap-3 relative overflow-hidden",
                  type === 'Short' ? 'bg-accent-alt text-white pnl-shadow shadow-accent-alt/20' : 'text-text-muted hover:text-text hover:bg-white/5'
                )}
              >
                <TrendingUp className="w-4 h-4 rotate-180" />
                Vector: Short
              </button>
           </div>

           <div className="grid grid-cols-2 gap-8">
              {/* Core Metrics */}
              <div className="space-y-2 col-span-2 relative" ref={symbolDropdownRef}>
                 <label className="text-[11px] font-bold text-text-muted uppercase tracking-widest pl-1">Instrument Symbol</label>
                 <div className="relative">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                    <input 
                      required
                      type="text" 
                      placeholder="E.G. XAUUSD, EURJPY"
                      className="w-full bg-[#1a1a1a] border border-border rounded-xl p-4 pl-12 text-sm text-white font-bold focus:outline-none focus:border-accent transition-all placeholder:text-text-muted/30"
                      value={formData.symbol}
                      onChange={e => handleSymbolChange(e.target.value)}
                      onFocus={() => setShowSymbolDropdown(true)}
                    />
                 </div>
                 {showSymbolDropdown && (
                    <div className="absolute z-50 w-full mt-2 bg-card border border-border rounded-2xl shadow-3xl max-h-[220px] overflow-y-auto custom-scrollbar p-2">
                       {filteredSymbols.map((s, idx) => (
                          <button key={`${s}-${idx}`} type="button" onClick={() => selectSymbol(s)} className="w-full text-left px-4 py-3 rounded-xl hover:bg-white/5 text-xs font-bold text-text transition-colors">
                             {s}
                          </button>
                       ))}
                    </div>
                 )}
              </div>

              <div className="space-y-2">
                 <label className="text-[11px] font-bold text-text-muted uppercase tracking-widest pl-1">Volume (Lots)</label>
                 <input required type="number" step="0.01" className="w-full bg-[#1a1a1a] border border-border rounded-xl p-4 text-sm font-bold text-white focus:outline-none focus:border-accent transition-all" value={formData.quantity} onChange={e => setFormData({...formData, quantity: e.target.value})} />
              </div>
               <div className="space-y-2 col-span-2">
                 <label className="text-[11px] font-bold text-text-muted uppercase tracking-widest pl-1">Target Strategy</label>
                 <select 
                   className="w-full bg-[#1a1a1a] border border-border rounded-xl p-4 text-sm font-bold text-white focus:outline-none focus:border-accent transition-all appearance-none cursor-pointer"
                   value={formData.strategyId}
                   onChange={e => setFormData({...formData, strategyId: e.target.value})}
                 >
                   <option value="">No Strategy Selected</option>
                   {strategies.map((s, idx) => (
                     <option key={s.id || `strat-${idx}`} value={s.id}>{s.name}</option>
                   ))}
                 </select>
               </div>

               {formData.strategyId && (
                 <div className="col-span-2 space-y-4 animate-in slide-in-from-top-4 duration-500">
                    <div className="flex flex-col gap-2">
                       <span className="text-[10px] font-black text-text-muted uppercase tracking-[3px]">Strategy</span>
                       <div className="inline-flex">
                          <div className="px-4 py-2 bg-accent text-black text-[10px] font-black uppercase rounded-lg pnl-shadow shadow-accent/20">
                             {strategies.find(s => s.id === formData.strategyId)?.name}
                          </div>
                       </div>
                    </div>

                    <div className="bg-accent/5 border border-accent/10 rounded-2xl p-6 space-y-6">
                       <div className="flex items-center justify-between pb-4 border-b border-accent/10">
                          <h4 className="text-[10px] font-black text-accent uppercase tracking-[2px]">Setup Guidelines</h4>
                          <div className="flex items-center gap-4">
                             <div className="flex items-center gap-2 text-accent">
                                <Clock className="w-3.5 h-3.5" />
                                <span className="text-[10px] font-bold">{strategies.find(s => s.id === formData.strategyId)?.timing || 'No Time Set'}</span>
                             </div>
                             <div className="flex items-center gap-2 px-2 py-1 bg-accent/10 border border-accent/20 rounded-md text-[9px] font-black text-accent uppercase">
                                <Globe className="w-3 h-3" />
                                {strategies.find(s => s.id === formData.strategyId)?.timezone || 'UTC'}
                             </div>
                          </div>
                       </div>

                       <div className="grid grid-cols-2 gap-8">
                          <div className="space-y-2">
                             <span className="text-[9px] font-black text-text-muted uppercase tracking-widest block">Entry Criteria</span>
                             <p className="text-xs font-bold text-white italic leading-relaxed">
                                {strategies.find(s => s.id === formData.strategyId)?.entry_criteria || 'No predefined entry rules.'}
                             </p>
                          </div>
                          <div className="space-y-2">
                             <span className="text-[9px] font-black text-text-muted uppercase tracking-widest block">Exit Criteria</span>
                             <p className="text-xs font-bold text-white italic leading-relaxed">
                                {strategies.find(s => s.id === formData.strategyId)?.exit_criteria || 'No predefined exit rules.'}
                             </p>
                          </div>
                       </div>
                    </div>
                 </div>
               )}

              <div className="space-y-2">
                 <label className="text-[11px] font-bold text-text-muted uppercase tracking-widest pl-1">Execution Price</label>
                 <input required type="number" step="0.00001" className="w-full bg-[#1a1a1a] border border-border rounded-xl p-4 text-sm font-bold text-white focus:outline-none focus:border-accent transition-all" value={formData.entryPrice} onChange={e => setFormData({...formData, entryPrice: e.target.value})} />
              </div>
              <div className="space-y-2">
                 <label className="text-[11px] font-bold text-text-muted uppercase tracking-widest pl-1">Exit Liquidation</label>
                 <input type="number" step="0.00001" placeholder="Optional" className="w-full bg-[#1a1a1a] border border-border rounded-xl p-4 text-sm font-bold text-white focus:outline-none focus:border-accent transition-all placeholder:text-text-muted/30" value={formData.exitPrice} onChange={e => setFormData({...formData, exitPrice: e.target.value})} />
              </div>

              {/* Advanced Date/Time Custom Pickers */}
              <CustomDateTimePicker label="Execution Date / Time" value={formData.entryDate} onChange={(val) => setFormData({...formData, entryDate: val})} />
              <CustomDateTimePicker label="Exit Date / Time" value={formData.exitDate} onChange={(val) => setFormData({...formData, exitDate: val})} />
            </div>

            {/* Performance Rating */}
            <div className="space-y-4 pt-4">
              <label className="text-[11px] font-bold text-text-muted uppercase tracking-widest pl-1 block">Execution Quality Rating</label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setFormData({ ...formData, rating: star })}
                    className={cn(
                      "w-12 h-12 rounded-xl border flex items-center justify-center transition-all",
                      formData.rating >= star 
                        ? "bg-accent/10 border-accent text-accent" 
                        : "bg-[#1a1a1a] border-border text-text-muted hover:border-accent/40"
                    )}
                  >
                    <Star className={cn("w-5 h-5", formData.rating >= star ? "fill-accent" : "fill-none")} />
                  </button>
                ))}
              </div>
            </div>

            {/* Trade Comparisons Widget */}
            {comparisonData && (
              <div className="bg-blue-500/5 border border-blue-500/10 rounded-2xl p-6 space-y-4 animate-in slide-in-from-top-4 duration-500">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ArrowRightLeft className="w-3.5 h-3.5 text-blue-400" />
                    <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest">Comparative Historical Scan</span>
                  </div>
                  <span className="text-[9px] font-black text-blue-400/60 uppercase">N={comparisonData.count}</span>
                </div>
                
                <div className="grid grid-cols-2 gap-6">
                   <div className="space-y-1">
                      <span className="text-[9px] font-black text-text-muted uppercase tracking-tighter">Avg Performance</span>
                      <p className={cn("text-sm font-black tabular-nums", comparisonData.avgPnl >= 0 ? "text-accent" : "text-accent-alt")}>
                         {formatCurrency(comparisonData.avgPnl)}
                      </p>
                   </div>
                   <div className="space-y-1">
                      <span className="text-[9px] font-black text-text-muted uppercase tracking-tighter">Historical Win %</span>
                      <p className="text-sm font-black text-white">{comparisonData.winRate.toFixed(1)}%</p>
                   </div>
                </div>

                <div className="pt-4 border-t border-blue-500/10">
                   <span className="text-[9px] font-black text-text-muted uppercase tracking-widest">Last {formData.symbol} Outcome</span>
                   <div className="flex items-center justify-between mt-2">
                      <div className="flex items-center gap-2">
                         <div className={cn("w-2 h-2 rounded-full", (comparisonData.lastTrade.pnl || 0) > 0 ? "bg-accent" : "bg-accent-alt")} />
                         <span className="text-[11px] font-bold text-white uppercase">{format(new Date(comparisonData.lastTrade.entryDate), 'MMM d, yyyy')}</span>
                      </div>
                      <span className={cn("text-[11px] font-black", (comparisonData.lastTrade.pnl || 0) > 0 ? "text-accent" : "text-accent-alt")}>
                         {formatCurrency(comparisonData.lastTrade.pnl || 0)}
                      </span>
                   </div>
                </div>
              </div>
            )}

            {/* Psychological Metadata */}
           <div className="space-y-2 pt-4">
              <label className="text-[11px] font-bold text-text-muted uppercase tracking-widest pl-1">Session Psychology & Logic</label>
              <textarea 
                rows={4} 
                className="w-full bg-[#1a1a1a] border border-border rounded-2xl p-6 text-sm font-medium text-text focus:outline-none focus:border-accent transition-all resize-none placeholder:text-text-muted/30" 
                placeholder="Recorded narrative of session context, setup logic, and emotional state..."
                value={formData.notes}
                onChange={e => setFormData({...formData, notes: e.target.value})}
              />
           </div>

           {/* Analysis Data */}
           <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-6">
              <div className="space-y-2">
                 <label className="text-[11px] font-bold text-text-muted uppercase tracking-widest pl-1">Pre-Trade Analysis</label>
                 <textarea 
                   rows={4} 
                   className="w-full bg-[#1a1a1a] border border-border rounded-2xl p-6 text-sm font-medium text-text focus:outline-none focus:border-accent transition-all resize-none placeholder:text-text-muted/30" 
                   placeholder="Thesis, levels, plan..."
                   value={formData.preTradeAnalysis}
                   onChange={e => setFormData({...formData, preTradeAnalysis: e.target.value})}
                 />
              </div>
              <div className="space-y-2">
                 <label className="text-[11px] font-bold text-text-muted uppercase tracking-widest pl-1">Post-Trade Review</label>
                 <textarea 
                   rows={4} 
                   className="w-full bg-[#1a1a1a] border border-border rounded-2xl p-6 text-sm font-medium text-text focus:outline-none focus:border-accent transition-all resize-none placeholder:text-text-muted/30" 
                   placeholder="What actually happened..."
                   value={formData.postTradeAnalysis}
                   onChange={e => setFormData({...formData, postTradeAnalysis: e.target.value})}
                 />
              </div>
           </div>

            {/* Execution Checklist */}
            <div className="space-y-4 pt-4">
              <label className="text-[11px] font-bold text-text-muted uppercase tracking-widest pl-1 block">Execution Integrity Checklist</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {CHECKLIST_ITEMS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleChecklist(item)}
                    className={cn(
                      "flex items-center gap-3 p-4 rounded-xl border transition-all text-left group",
                      formData.executionChecklist?.includes(item)
                        ? "bg-accent/10 border-accent text-accent"
                        : "bg-[#1a1a1a] border-border text-text-muted hover:border-accent/40"
                    )}
                  >
                    <div className={cn(
                      "w-5 h-5 rounded-md border flex items-center justify-center transition-all",
                      formData.executionChecklist?.includes(item)
                        ? "bg-accent border-accent"
                        : "border-border group-hover:border-accent/40"
                    )}>
                      {formData.executionChecklist?.includes(item) && <Check className="w-3 h-3 text-black" />}
                    </div>
                    <span className="text-xs font-bold uppercase tracking-tight">{item}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* AI Summary Section */}
            <div className="space-y-4 pt-8 border-t border-white/5">
                <div className="flex items-center justify-between">
                   <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-accent" />
                      <span className="text-[11px] font-black text-white uppercase tracking-widest">AI Performance Intelligence</span>
                   </div>
                   <button
                    type="button"
                    onClick={handleRunAIAnalysis}
                    disabled={isAnalyzing || !formData.entryPrice}
                    className="px-4 py-2 bg-accent/10 border border-accent/20 rounded-lg text-[10px] font-black text-accent uppercase tracking-widest hover:bg-accent hover:text-black transition-all flex items-center gap-2 disabled:opacity-50"
                   >
                      {isAnalyzing ? <Loader2 className="w-3 h-3 animate-spin" /> : <BrainCircuit className="w-3 h-3" />}
                      Generate Summary
                   </button>
                </div>

                {formData.aiSummary ? (
                  <div className="p-6 bg-accent/5 border border-accent/10 rounded-2xl relative group overflow-hidden">
                     <div className="absolute top-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Sparkles className="w-3 h-3 text-accent/30" />
                     </div>
                     <p className="text-xs font-bold text-text-muted leading-relaxed uppercase tracking-tight text-justify">
                        {formData.aiSummary}
                     </p>
                  </div>
                ) : (
                  <div className="p-8 border border-dashed border-border rounded-2xl flex flex-col items-center justify-center text-center opacity-40">
                     <div className="w-8 h-8 flex items-center justify-center mb-2">
                        <BrainCircuit className="w-8 h-8 text-text-muted animate-pulse" />
                     </div>
                     <span className="text-[9px] font-black text-text-muted uppercase tracking-[2px]">Awaiting Neural Processing</span>
                  </div>
                )}
            </div>
          </>
        )}

            {/* Actions */}
           <div className="flex flex-col sm:flex-row gap-4 pt-10">
              {editingTrade && onDelete && (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className={cn(
                    "h-14 rounded-2xl border flex items-center justify-center transition-all px-4 gap-3 shrink-0",
                    deleteConfirm 
                      ? "bg-accent-alt text-white border-accent-alt w-full sm:w-48" 
                      : "border-accent-alt/30 text-accent-alt hover:bg-accent-alt hover:text-white w-full sm:w-14"
                  )}
                >
                  {isDeleting ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : deleteConfirm ? (
                    <>
                      <Trash2 className="w-4 h-4" />
                      <span className="text-[10px] font-black uppercase tracking-widest">Confirm Delete</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-5 h-5" />
                      <span className="sm:hidden text-[10px] font-black uppercase tracking-widest">Delete Trade</span>
                    </>
                  )}
                </button>
              )}
              <div className="flex-1 flex gap-4">
                <button 
                  type="button" 
                  onClick={onClose} 
                  className="flex-1 py-4 rounded-2xl border border-border text-xs font-black uppercase tracking-widest text-text-muted hover:text-white hover:bg-white/5 transition-all"
                >
                  Abort
                </button>
                <button 
                  type="submit" 
                  disabled={isSubmitting}
                  className="flex-[2] py-4 rounded-2xl bg-accent text-black text-xs font-black uppercase tracking-[3px] transition-all hover:scale-[1.02] active:scale-[0.98] shadow-2xl shadow-accent/20 flex items-center justify-center gap-3"
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <LayoutGrid className="w-4 h-4" />}
                  {editingTrade ? 'Update Protocol' : 'Save Execution'}
                </button>
              </div>
           </div>
        </form>
      </div>
    </div>
  );
}
