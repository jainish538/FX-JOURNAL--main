import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Calculator, 
  Globe, 
  ListChecks, 
  Zap, 
  CheckCircle2, 
  Info, 
  Clock, 
  ChevronLeft, 
  RefreshCw,
  Sun,
  Moon,
  ArrowRight,
  Target,
  ShieldCheck,
  TrendingUp,
  History
} from 'lucide-react';
import { cn, formatCurrency } from '../lib/utils';
import { formatInTimeZone } from 'date-fns-tz';
import { Strategy } from '../types';

interface Session {
  name: string;
  city: string;
  open: number; // UTC hour
  close: number; // UTC hour
  color: string;
  timezone: string;
  flag: string;
}

const FORX_SESSIONS: Session[] = [
  { name: 'Sydney', city: 'Sydney', open: 22, close: 7, color: 'bg-emerald-500', timezone: 'Australia/Sydney', flag: '🇦🇺' },
  { name: 'Tokyo', city: 'Tokyo', open: 0, close: 9, color: 'bg-rose-500', timezone: 'Asia/Tokyo', flag: '🇯🇵' },
  { name: 'London', city: 'London', open: 8, close: 17, color: 'bg-blue-500', timezone: 'Europe/London', flag: '🇬🇧' },
  { name: 'New York', city: 'New York', open: 13, close: 22, color: 'bg-green-500', timezone: 'America/New_York', flag: '🇺🇸' },
];

interface ToolsViewProps {
  timezone?: string;
  strategies: Strategy[];
}

export default function ToolsView({ timezone = 'UTC', strategies }: ToolsViewProps) {
  const [activeTab, setActiveTab] = useState<'calculator' | 'hours' | 'pov'>('calculator');

  return (
    <div className="space-y-12 animate-in fade-in slide-in-from-bottom-8 duration-1000 max-w-[1400px] mx-auto pb-24">
      {/* Header & Internal Nav */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-10 border-b border-white/5 pb-12">
        <div className="space-y-4">
          <div className="flex items-center gap-4 text-accent">
            <div className="w-14 h-14 bg-accent/10 border border-accent/20 rounded-2xl flex items-center justify-center shadow-[0_0_30px_rgba(var(--accent-rgb),0.2)]">
               <Zap className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-4xl font-black text-white uppercase tracking-tighter leading-none mb-1">
                System <span className="text-accent">Armory</span>
              </h1>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-text-muted font-black uppercase tracking-[4px]">Operational Vanguard Protocol</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex p-1.5 bg-black/40 backdrop-blur-xl rounded-[1.5rem] border border-white/5 shadow-inner">
          {[
            { id: 'calculator', label: 'Lot Dynamics', icon: Calculator },
            { id: 'hours', label: 'Chronometer', icon: Globe },
            { id: 'pov', label: 'Elite POV', icon: ListChecks },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={cn(
                "flex items-center gap-4 px-8 py-3.5 text-[11px] font-black uppercase tracking-widest transition-all rounded-[1rem] relative overflow-hidden group",
                activeTab === tab.id ? "bg-accent text-black shadow-2xl" : "text-text-muted hover:text-white"
              )}
            >
              <tab.icon className="w-4 h-4 relative z-10" />
              <span className="relative z-10">{tab.label}</span>
              {activeTab === tab.id && (
                <div className="absolute inset-0 bg-gradient-to-tr from-white/20 to-transparent opacity-50" />
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -30 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            {activeTab === 'calculator' && <PositionCalculator />}
            {activeTab === 'hours' && <MarketHours timezone={timezone} />}
            {activeTab === 'pov' && <TraderPOV />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function PositionCalculator() {
  const [balance, setBalance] = useState<number>(10000);
  const [riskPercent, setRiskPercent] = useState<number>(1);
  const [stopLoss, setStopLoss] = useState<number>(20);
  const [instrument, setInstrument] = useState('XAUUSD');
  const [customPipValue, setCustomPipValue] = useState(false);
  const [manualPipValue, setManualPipValue] = useState(10);
  const [isCalculated, setIsCalculated] = useState(false);

  const assets = {
    'EURUSD': { pip: 0.0001, contract: 100000, valuePerPip: 10 },
    'GBPUSD': { pip: 0.0001, contract: 100000, valuePerPip: 10 },
    'USDJPY': { pip: 0.01, contract: 100000, valuePerPip: 9.2 },
    'XAUUSD': { pip: 0.01, contract: 100, valuePerPip: 1 },
    'BTCUSD': { pip: 1, contract: 1, valuePerPip: 1 },
    'US30': { pip: 1, contract: 1, valuePerPip: 1 },
  };

  const calculate = () => {
    setIsCalculated(true);
  };

  const reset = () => {
    setBalance(10000);
    setRiskPercent(1);
    setStopLoss(20);
    setIsCalculated(false);
  };

  const results = useMemo(() => {
    const riskAmount = balance * (riskPercent / 100);
    const asset = assets[instrument as keyof typeof assets] || assets['XAUUSD'];
    const pVal = customPipValue ? manualPipValue : asset.valuePerPip;
    
    const lots = riskAmount / (stopLoss * pVal);
    
    return {
      lots: lots.toFixed(2),
      riskAmount,
      units: Math.floor(lots * asset.contract).toLocaleString()
    };
  }, [balance, riskPercent, stopLoss, instrument, customPipValue, manualPipValue]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 space-y-6">
        <div className="bg-card border border-border rounded-3xl p-8 space-y-10 shadow-2xl relative overflow-hidden group">
          <div className="flex items-center gap-4">
             <div className="w-12 h-12 bg-accent/10 border border-accent/20 rounded-2xl flex items-center justify-center">
                <Calculator className="w-6 h-6 text-accent" />
             </div>
             <div>
                <h2 className="text-xl font-black text-white uppercase tracking-tighter">Lot Dynamics</h2>
                <p className="text-[10px] text-text-muted font-bold uppercase tracking-widest">Calculated Capital Allocation</p>
             </div>
          </div>

          <div className="space-y-8">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-blue-500">
                <ShieldCheck className="w-4 h-4" />
                <span className="text-[10px] font-black uppercase tracking-[0.2em]">Account Liquidity</span>
              </div>
              <div className="relative">
                <span className="absolute left-6 top-1/2 -translate-y-1/2 text-xl font-black text-white/30">$</span>
                <input 
                  type="number"
                  value={balance}
                  onChange={(e) => setBalance(Number(e.target.value))}
                  className="w-full bg-bg/50 border border-border rounded-2xl p-6 pl-12 text-2xl font-black text-white focus:outline-none focus:border-blue-500/50 transition-all focus:ring-4 focus:ring-blue-500/10"
                />
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-accent">
                  <Target className="w-4 h-4" />
                  <span className="text-[10px] font-black uppercase tracking-[0.2em]">Risk Exposure</span>
                </div>
                <span className="text-2xl font-black text-white">{riskPercent}% <span className="text-xs text-text-muted font-bold ml-1 tracking-tighter">({formatCurrency(balance * (riskPercent / 100))})</span></span>
              </div>
              
              <div className="space-y-6">
                <input 
                  type="range"
                  min="0.1"
                  max="10"
                  step="0.1"
                  value={riskPercent}
                  onChange={(e) => setRiskPercent(Number(e.target.value))}
                  className="w-full h-2 bg-bg rounded-lg appearance-none cursor-pointer accent-accent"
                />
                <div className="grid grid-cols-5 gap-2">
                  {[0.5, 1, 2, 3, 5].map((val) => (
                    <button
                      key={val}
                      onClick={() => setRiskPercent(val)}
                      className={cn(
                        "py-3 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all",
                        riskPercent === val ? "bg-accent text-black border-accent" : "bg-bg/40 border-border text-text-muted hover:border-accent/40"
                      )}
                    >
                      {val}%
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-2 text-rose-500">
                <ArrowRight className="w-4 h-4 rotate-45" />
                <span className="text-[10px] font-black uppercase tracking-[0.2em]">Stop Distance</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="relative">
                  <input 
                    type="number"
                    value={stopLoss}
                    onChange={(e) => setStopLoss(Math.max(0.1, Number(e.target.value)))}
                    className="w-full bg-bg/50 border border-border rounded-2xl p-6 text-xl font-black text-white focus:outline-none focus:border-rose-500/50 transition-all"
                  />
                  <span className="absolute right-6 top-1/2 -translate-y-1/2 text-[10px] font-black text-text-muted uppercase tracking-widest">Pips</span>
                </div>
                
                <select 
                  value={instrument}
                  onChange={(e) => setInstrument(e.target.value)}
                  className="w-full bg-bg/50 border border-border rounded-2xl p-6 text-xl font-black text-white focus:outline-none focus:border-accent/50 appearance-none cursor-pointer"
                >
                  {Object.keys(assets).map(asset => (
                    <option key={asset} value={asset} className="bg-card text-white">{asset}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pt-6 flex gap-4">
              <button 
                onClick={calculate}
                className="flex-1 bg-accent text-black py-6 rounded-2xl text-[11px] font-black uppercase tracking-[0.3em] flex items-center justify-center gap-4 hover:shadow-[0_0_30px_rgba(46,204,113,0.4)] transition-all active:scale-[0.98]"
              >
                <RefreshCw className="w-5 h-5" />
                Initialize Calculations
              </button>
              <button 
                onClick={reset}
                className="p-6 rounded-2xl border border-border text-text-muted hover:text-white transition-all bg-bg/40"
              >
                <RefreshCw className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7">
         {isCalculated ? (
            <div className="bg-[#0a0a0a] border border-border rounded-3xl p-12 h-full flex flex-col justify-center space-y-16 relative overflow-hidden group animate-in zoom-in-95 duration-500">
               <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-accent/5 rounded-full -mr-64 -mt-64 blur-[140px] transition-all group-hover:bg-accent/10" />
               
               <div className="space-y-6 relative z-10 text-center">
                  <div className="inline-flex items-center gap-3 px-5 py-2 bg-accent/10 border border-accent/20 rounded-full mb-4">
                     <Zap className="w-4 h-4 text-accent" />
                     <span className="text-[12px] font-black text-accent uppercase tracking-[0.4em]">Execution payload optimized</span>
                  </div>
                  <div className="text-9xl font-black text-white tracking-tighter tabular-nums flex items-baseline justify-center gap-6">
                     {results.lots} <span className="text-3xl text-accent/40 uppercase tracking-[0.3em] font-black">LOTS</span>
                  </div>
                  <p className="text-sm text-text-muted font-bold uppercase tracking-[0.5em] opacity-60">System Sizing Requirement</p>
               </div>
               
               <div className="grid grid-cols-2 gap-12 relative z-10 max-w-2xl mx-auto w-full">
                 <div className="bg-bg/40 border-l-4 border-l-rose-500 border border-border/40 p-8 rounded-2xl space-y-3 backdrop-blur-md hover:translate-y-[-4px] transition-all">
                   <span className="text-[10px] font-black text-text-muted uppercase tracking-[0.3em] block mb-2">Max Capital Void</span>
                   <div className="text-4xl font-black text-white">{formatCurrency(results.riskAmount)}</div>
                   <div className="text-[9px] font-black text-rose-500 uppercase tracking-widest opacity-60">Hard Exit Limit</div>
                 </div>
                 <div className="bg-bg/40 border-l-4 border-l-accent border border-border/40 p-8 rounded-2xl space-y-3 backdrop-blur-md hover:translate-y-[-4px] transition-all">
                   <span className="text-[10px] font-black text-text-muted uppercase tracking-[0.3em] block mb-2">Total Exposure units</span>
                   <div className="text-4xl font-black text-white">{results.units}</div>
                   <div className="text-[9px] font-black text-accent uppercase tracking-widest opacity-60">Contract Volume</div>
                 </div>
               </div>

               <div className="flex items-center justify-center gap-4 relative z-10">
                 <div className="w-10 h-10 rounded-2xl bg-accent/10 flex items-center justify-center">
                   <Info className="w-5 h-5 text-accent" />
                 </div>
                 <div className="flex flex-col">
                   <span className="text-[10px] text-white font-black uppercase tracking-widest">Protocol Insight</span>
                   <p className="text-[9px] text-text-muted uppercase font-bold tracking-tight opacity-60">
                     Based on institutional standard contracts ($10/pip). Verify broker-specific tick values.
                   </p>
                 </div>
               </div>
            </div>
         ) : (
           <div className="bg-card/50 border border-dashed border-border rounded-3xl p-12 h-full flex flex-col items-center justify-center text-center space-y-8">
              <div className="w-24 h-24 bg-accent/5 border border-accent/10 rounded-[2.5rem] flex items-center justify-center">
                 <Calculator className="w-10 h-10 text-accent/30" />
              </div>
              <div className="space-y-4 max-w-sm">
                 <h3 className="text-2xl font-black text-white uppercase tracking-tighter">Initialize Sizing</h3>
                 <p className="text-sm text-text-muted font-bold uppercase tracking-widest leading-relaxed opacity-60">
                    Input your capital base and risk parameters to generate a high-fidelity execution payload.
                 </p>
              </div>
              <div className="grid grid-cols-1 gap-4 w-full max-w-xs">
                {[
                  'Professional traders risk < 2% per session',
                  'Always define hard SL before entry triggers',
                  'Lot sizing is the ultimate survival protocol'
                ].map((text, i) => (
                  <div key={i} className="flex items-center gap-3 text-left p-4 rounded-2xl bg-bg/30 border border-border/40">
                     <CheckCircle2 className="w-4 h-4 text-white/40" />
                     <span className="text-[10px] font-bold text-text-muted uppercase tracking-tighter">{text}</span>
                  </div>
                ))}
              </div>
           </div>
         )}
      </div>
    </div>
  );
}

function MarketHours({ timezone }: { timezone: string }) {
  const [now, setNow] = useState(new Date());
  const [is24h, setIs24h] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const currentUTCString = formatInTimeZone(now, 'UTC', 'HH:mm:ss');
  const currentTimeString = formatInTimeZone(now, timezone, is24h ? 'HH:mm:ss' : 'hh:mm:ss a');

  const [hUTC, mUTC, sUTC] = currentUTCString.split(':').map(Number);
  const currentUTCFloat = hUTC + mUTC / 60 + sUTC / 3600;

  const volumePoints = useMemo(() => {
    return Array.from({ length: 48 }).map((_, i) => {
      const h = i / 2;
      const tokyo = Math.exp(-Math.pow(h - 2, 2) / 4) * 0.4;
      const london = Math.exp(-Math.pow(h - 10, 2) / 4) * 0.8;
      const overlap = Math.exp(-Math.pow(h - 15, 2) / 4) * 1.5;
      const ny = Math.exp(-Math.pow(h - 19, 2) / 4) * 0.7;
      return (tokyo + london + overlap + ny) / 2;
    });
  }, []);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="bg-card border border-border rounded-3xl p-10 space-y-12 shadow-2xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
           <div className="flex items-center gap-6">
              <div className="w-16 h-16 bg-accent border border-accent/20 rounded-[2rem] flex items-center justify-center shadow-[0_0_40px_rgba(46,204,113,0.3)]">
                 <Globe className="w-8 h-8 text-black" />
              </div>
              <div className="flex flex-col">
                 <h2 className="text-3xl font-black text-white uppercase tracking-tighter">Market Chronometer</h2>
                 <div className="flex items-center gap-3">
                   <div className="w-2 h-2 rounded-full bg-accent animate-pulse shadow-[0_0_10px_rgba(46,204,113,1)]" />
                   <span className="text-[11px] text-accent font-black uppercase tracking-[4px]">Global Session Stream</span>
                 </div>
              </div>
           </div>
           
           <div className="flex items-center gap-6">
              <div className="flex bg-bg/50 border border-border p-1 rounded-2xl">
                <button 
                  onClick={() => setIs24h(false)}
                  className={cn("px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all", !is24h ? "bg-accent text-black" : "text-text-muted hover:text-white")}
                >12h</button>
                <button 
                  onClick={() => setIs24h(true)}
                  className={cn("px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all", is24h ? "bg-accent text-black" : "text-text-muted hover:text-white")}
                >24h</button>
              </div>
              <div className="bg-accent/10 border border-accent/20 px-8 py-5 rounded-[2rem] flex items-center gap-6 shadow-xl backdrop-blur-md">
                  <Clock className="w-6 h-6 text-accent" />
                  <div className="flex flex-col">
                    <span className="text-[10px] font-black text-accent/60 uppercase tracking-[4px] mb-1">Local Vanguard Time</span>
                    <span className="text-4xl font-black text-white font-mono tabular-nums tracking-tighter">
                    {currentTimeString}
                    </span>
                  </div>
              </div>
           </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-24 gap-4 relative mt-16 pt-12 min-h-[500px]">
          <div className="hidden md:flex flex-col gap-6 md:col-span-5 relative z-10">
            {FORX_SESSIONS.map((s) => {
              const localTime = formatInTimeZone(now, s.timezone, is24h ? 'HH:mm' : 'hh:mm a');
              const isOpen = s.open <= s.close 
                ? hUTC >= s.open && hUTC < s.close
                : hUTC >= s.open || hUTC < s.close;

              return (
                <div key={s.name} className={cn("group flex flex-col gap-1 transition-all", isOpen ? "opacity-100" : "opacity-30")}>
                  <div className="flex items-center gap-3">
                    <span className="text-xl">{s.flag}</span>
                    <span className={cn("text-sm font-black uppercase tracking-tighter", isOpen ? "text-white" : "text-text-muted")}>{s.name}</span>
                  </div>
                  <div className="flex flex-col pl-[34px]">
                    <span className="text-xl font-black text-white tabular-nums tracking-tighter">{localTime}</span>
                    <span className="text-[9px] font-bold text-text-muted uppercase tracking-widest">{s.timezone.split('/')[1].replace('_', ' ')} / UTC{isOpen ? ' (OPEN)' : ''}</span>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="md:col-span-19 relative">
             <div className="absolute top-[-40px] left-0 w-full flex justify-between px-2 text-[10px] font-black text-text-muted/40 uppercase tracking-widest pb-4 border-b border-white/5">
                {[6, 9, 12, 15, 18, 21, 0, 3].map(h => (
                  <span key={h} className="flex flex-col items-center gap-1">
                    {h === 12 ? <Sun className="w-3 h-3 text-orange-400" /> : h === 0 ? <Moon className="w-3 h-3 text-blue-400" /> : null}
                    {h === 0 ? 'Midnight' : h === 12 ? 'Midday' : `${h > 12 ? h - 12 : h}${h >= 12 ? 'pm' : 'am'}`}
                  </span>
                ))}
             </div>

             <div className="mt-8 space-y-6 relative h-full">
                {FORX_SESSIONS.map((s) => {
                   const duration = s.close > s.open ? s.close - s.open : (24 - s.open) + s.close;
                   const width = (duration / 24) * 100;
                   const left = (s.open / 24) * 100;
                   const isOpen = s.open <= s.close ? hUTC >= s.open && hUTC < s.close : hUTC >= s.open || hUTC < s.close;
                   const sColor = s.color.split('-')[1];

                   return (
                     <div key={s.name} className="relative h-12 bg-white/[0.02] border border-white/5 rounded-2xl overflow-hidden">
                        <div 
                           className={cn(
                             "absolute top-0 h-full transition-all border-l-4",
                             isOpen ? `bg-${sColor}-500/20 border-${sColor}-500 shadow-[0_0_20px_rgba(0,0,0,0.5)]` : "bg-white/5 border-transparent opacity-20"
                           )}
                           style={{ left: `${left}%`, width: `${width}%` }}
                        />
                        {s.close < s.open && (
                          <div 
                           className={cn(
                             "absolute top-0 h-full transition-all border-l-4",
                             isOpen ? `bg-${sColor}-500/20 border-${sColor}-500 shadow-[0_0_20px_rgba(0,0,0,0.5)]` : "bg-white/5 border-transparent opacity-20"
                           )}
                           style={{ left: `0%`, width: `${(s.close / 24) * 100}%` }}
                          />
                        )}
                     </div>
                   )
                })}

                <div className="pt-8 mt-12 pb-16">
                  <div className="flex items-center gap-3 mb-6 text-accent">
                    <TrendingUp className="w-4 h-4" />
                    <span className="text-[10px] font-black uppercase tracking-[0.4em]">Integrated Volume Dynamics</span>
                  </div>
                  <div className="relative h-32 flex items-end gap-[2px]">
                    {volumePoints.map((v, i) => (
                       <div 
                          key={i} 
                          className={cn(
                            "flex-1 bg-accent/20 rounded-t-sm transition-all relative group",
                            i >= hUTC * 2 && i < (hUTC + 0.5) * 2 ? "bg-accent shadow-[0_0_20px_rgba(46,204,113,0.5)] h-[100%]" : ""
                          )}
                          style={{ height: `${v * 100}%` }}
                       >
                          <div className="absolute top-[-25px] left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap bg-white text-black text-[8px] font-black px-1.5 py-0.5 rounded-sm">
                             {Math.round(v * 100)}% LIQ
                          </div>
                       </div>
                    ))}
                  </div>
                </div>

                <div 
                  className="absolute top-0 h-full w-[2px] bg-accent z-20 pointer-events-none transition-all duration-300"
                  style={{ left: `${(currentUTCFloat / 24) * 100}%` }}
                >
                  <div className="absolute top-[-8px] left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-accent animate-ping opacity-50" />
                  <div className="absolute top-[-8px] left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-accent shadow-[0_0_15px_rgba(46,204,113,0.8)] border-2 border-white/20" />
                  
                  <div className="absolute bottom-[-10px] left-1/2 -translate-x-1/2 bg-accent text-black text-[10px] font-black px-3 py-1 rounded-full whitespace-nowrap shadow-lg">
                     {currentTimeString}
                  </div>
                </div>
             </div>
          </div>
        </div>

        <div className="pt-12 border-t border-white/5 space-y-8">
           <div className="flex items-center gap-4">
              <div className="p-2 rounded-lg bg-orange-500/10 border border-orange-500/20">
                 <ArrowRight className="w-4 h-4 text-orange-500 rotate-[-45deg]" />
              </div>
              <h3 className="text-[12px] font-black text-white uppercase tracking-[4px]">Peak Opportunity Windows</h3>
           </div>

           <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                { 
                  title: 'London + NY Overlap', 
                  time: '6:30 PM - 10:30 PM', 
                  label: 'HIGHEST VOLUME', 
                  desc: 'Maximum liquidity and tightest spreads. Peak volatility window.', 
                  color: 'accent',
                  pairs: 'EUR/USD, GBP/USD, USD/JPY'
                },
                { 
                  title: 'London Open', 
                  time: '1:30 PM - 3:30 PM', 
                  label: 'VOLATILITY SURGE', 
                  desc: 'Day\'s first major expansion in volatility. Sets directional bias.', 
                  color: 'blue-500',
                  pairs: 'EUR/GBP Crosses'
                },
                { 
                  title: 'Tokyo Open', 
                  time: '5:30 AM - 8:30 AM', 
                  label: 'ASIA ANCHOR', 
                  desc: 'Strongest Asian session activity. Best for USD/JPY, AUD/USD.', 
                  color: 'orange-500',
                  pairs: 'AUD/USD, NZD/USD'
                },
              ].map((card, i) => (
                <div key={i} className="group p-8 rounded-3xl bg-[#0a0a0a]/50 border border-border/60 hover:border-accent/40 transition-all space-y-6 relative overflow-hidden">
                   <div className={cn("absolute top-0 right-0 py-1.5 px-6 rounded-bl-2xl text-[9px] font-black uppercase tracking-widest text-black", `bg-${card.color}`)}>
                      {card.label}
                   </div>
                   
                   <div className="space-y-4">
                      <div className="space-y-1">
                        <span className="text-[10px] font-black text-text-muted uppercase tracking-[0.2em]">{card.title}</span>
                        <div className="text-3xl font-black text-white tracking-tighter">{card.time}</div>
                      </div>
                      <p className="text-[11px] text-text-muted font-bold uppercase leading-relaxed tracking-tight opacity-70">
                        {card.desc}
                      </p>
                      
                      <div className="pt-4 flex items-center gap-3 border-t border-white/5">
                        <span className="text-[9px] font-black text-accent uppercase tracking-widest">Target:</span>
                        <span className="text-[10px] font-black text-white/40 tracking-wider font-mono">{card.pairs}</span>
                      </div>
                   </div>
                </div>
              ))}
           </div>
        </div>
      </div>
    </div>
  );
}

function TraderPOV() {
  const [checks, setChecks] = useState<Record<string, boolean>>({});

  const rules = [
    { id: 'risk', text: 'Am I risking more than 2% of equity?', category: 'Risk' },
    { id: 'plan', text: 'Does this setup exist in my verified trading plan?', category: 'Strategy' },
    { id: 'state', text: 'Am I trading from a state of FOMO or revenge?', category: 'Psychology' },
    { id: 'news', text: 'Is there a high-impact news event in the next 30 mins?', category: 'Market' },
    { id: 'htf', text: 'Have I checked the HTF (Higher Time Frame) bias?', category: 'Context' },
    { id: 'narrative', text: 'What is the narrative? Are we trending or ranging?', category: 'Context' },
    { id: 'confluence', text: 'Do I have at least 3 distinct confluence factors?', category: 'Technical' },
    { id: 'stop', text: 'Is my stop loss at a structural invalidation point?', category: 'Risk' },
  ];

  const handleToggle = (id: string) => {
    setChecks(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const progress = (Object.values(checks).filter(Boolean).length / rules.length) * 100;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-10 animate-in fade-in slide-in-from-bottom-4 duration-1000">
      <div className="xl:col-span-8 space-y-8">
        <div className="bg-card border border-border rounded-[2.5rem] p-10 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 p-10 opacity-[0.03] pointer-events-none">
             <ListChecks className="w-64 h-64" />
          </div>

          <div className="flex items-center justify-between mb-12">
            <div className="flex items-center gap-6">
               <div className="w-16 h-16 bg-accent border border-accent/20 rounded-3xl flex items-center justify-center shadow-[0_0_30px_rgba(46,204,113,0.2)]">
                  <ListChecks className="w-8 h-8 text-black" />
               </div>
               <div className="flex flex-col">
                  <h2 className="text-3xl font-black text-white uppercase tracking-tighter">Elite Filter Protocol</h2>
                  <p className="text-[10px] text-accent font-black uppercase tracking-[0.4em] mt-1">Pre-Flight Consciousness Check</p>
               </div>
            </div>
            <div className="bg-bg/40 border border-border p-5 rounded-3xl flex flex-col items-center min-w-[120px]">
               <div className="text-4xl font-black text-accent font-mono">{Math.round(progress)}%</div>
               <span className="text-[9px] font-black text-text-muted uppercase tracking-[0.2em] mt-1">System Load</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rules.map((rule) => (
              <button
                key={rule.id}
                onClick={() => handleToggle(rule.id)}
                className={cn(
                  "group relative overflow-hidden flex items-center gap-6 p-6 rounded-3xl border transition-all text-left",
                  checks[rule.id] 
                    ? "bg-accent/5 border-accent/40 text-white" 
                    : "bg-bg/30 border-border/50 text-text-muted hover:border-accent/30 hover:bg-bg/50"
                )}
              >
                <div className={cn(
                  "w-10 h-10 rounded-2xl border-2 flex items-center justify-center transition-all flex-shrink-0",
                  checks[rule.id] ? "bg-accent border-accent shadow-[0_0_15px_rgba(46,204,113,0.3)]" : "border-border/50"
                )}>
                  {checks[rule.id] && <CheckCircle2 className="w-5 h-5 text-black" />}
                </div>
                <div className="flex flex-col">
                   <span className={cn("text-[9px] font-black uppercase tracking-[0.3em] mb-1.5 transition-colors", checks[rule.id] ? "text-accent" : "opacity-30")}>{rule.category}</span>
                   <span className="text-sm font-black leading-tight uppercase tracking-tight">{rule.text}</span>
                </div>
              </button>
            ))}
          </div>
          
          <div className="mt-12 p-8 bg-[#0a0a0a] border border-border rounded-3xl flex flex-col md:flex-row items-center gap-8 relative overflow-hidden">
             <div className="absolute inset-0 bg-gradient-to-r from-accent/5 to-transparent pointer-events-none" />
             <div className="w-20 h-20 bg-accent/10 border border-accent/20 rounded-[2rem] flex items-center justify-center flex-shrink-0 animate-pulse">
                <Zap className="w-10 h-10 text-accent" />
             </div>
             <div className="space-y-3 relative z-10 text-center md:text-left">
                <p className="text-xl font-black text-white uppercase tracking-tighter">The Unflinching Execution Mindset</p>
                <p className="text-[12px] text-text-muted font-bold uppercase leading-relaxed tracking-wide opacity-80 max-w-2xl">
                   If all markers are GREEN, execute without hesitation. If any marker is RED, walk away.
                </p>
             </div>
          </div>
        </div>
      </div>

      <div className="xl:col-span-4 space-y-8">
         <div className="bg-[#0a0a0a] border border-border rounded-[2.5rem] p-10 h-full space-y-12 shadow-2xl">
            <div className="flex items-center gap-4 border-b border-white/5 pb-8">
              <Target className="w-6 h-6 text-accent" />
              <h3 className="text-sm font-black text-white uppercase tracking-[4px]">Psychological Latency</h3>
            </div>
            <div className="space-y-10">
               {[
                 { title: 'The P&L Delusion', text: 'Stop looking at dollar amounts. Focus on process and R-multiples.' },
                 { title: 'Market Neutrality', text: 'The market owes you zero. Treat every session as a fresh data set.' },
                 { title: 'Probability Dominance', text: 'A single trade is noise. Only the variance over 100 defines edge.' },
                 { title: 'Identity Liquidation', text: 'Being "Right" is for the ego. Being profitable is for the bank.' },
               ].map((anchor, i) => (
                 <div key={i} className="space-y-4 group">
                    <div className="flex items-center justify-between">
                       <span className="text-[10px] font-black text-accent/30 tracking-[0.5em]">0{i + 1}</span>
                       <h4 className="text-[11px] font-black text-white uppercase tracking-widest group-hover:text-accent transition-colors">{anchor.title}</h4>
                    </div>
                    <p className="text-[11px] text-text-muted font-bold uppercase tracking-tight leading-relaxed opacity-50 group-hover:opacity-100 transition-opacity">
                       {anchor.text}
                    </p>
                 </div>
               ))}
            </div>
         </div>
      </div>
    </div>
  );
}
