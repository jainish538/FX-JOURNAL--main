import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Target,
  Calendar,
  DollarSign,
  Clock,
  X,
  Activity,
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Search,
  TrendingUp,
  Zap,
  BarChart2,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { cn, formatCurrency } from '../../lib/utils';
import { DATA_RANGES } from '../../lib/loadHistoricalCandles';
import { supabase } from '../../lib/supabase';

interface NewSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (session: Record<string, unknown>) => Promise<void>;
  userId: string;
}

const TIMEFRAMES = [
  { id: 'M1', label: '1m', desc: 'Scalp' },
  { id: 'M5', label: '5m', desc: 'Intra' },
  { id: 'M15', label: '15m', desc: 'Intra' },
  { id: 'M30', label: '30m', desc: 'Swing' },
  { id: 'H1', label: '1H', desc: 'Swing' },
  { id: 'H4', label: '4H', desc: 'Pos' },
  { id: 'D1', label: '1D', desc: 'Daily' },
] as const;

const ASSET_CATEGORIES = [
  {
    id: 'metals',
    label: 'Metals',
    symbols: [
      { id: 'XAUUSD', label: 'Gold', color: 'text-yellow-400' },
      { id: 'XAGUSD', label: 'Silver', color: 'text-zinc-300' },
    ],
  },
  {
    id: 'forex',
    label: 'Forex',
    symbols: [
      { id: 'EURUSD', label: 'EUR/USD', color: 'text-blue-400' },
      { id: 'GBPUSD', label: 'GBP/USD', color: 'text-emerald-400' },
      { id: 'USDJPY', label: 'USD/JPY', color: 'text-rose-400' },
      { id: 'AUDUSD', label: 'AUD/USD', color: 'text-cyan-400' },
      { id: 'USDCAD', label: 'USD/CAD', color: 'text-indigo-400' },
      { id: 'NZDUSD', label: 'NZD/USD', color: 'text-violet-400' },
    ],
  },
  {
    id: 'crypto',
    label: 'Crypto',
    symbols: [
      { id: 'BTCUSD', label: 'Bitcoin', color: 'text-orange-400' },
      { id: 'ETHUSD', label: 'Ethereum', color: 'text-purple-400' },
      { id: 'SOLUSD', label: 'Solana', color: 'text-teal-400' },
    ],
  },
];

const currencies = ['USD', 'EUR', 'GBP', 'JPY'];

const DATE_PRESETS = [
  { id: '1m', label: '1 Month', months: 1 },
  { id: '3m', label: '3 Months', months: 3 },
  { id: '6m', label: '6 Months', months: 6 },
  { id: '1y', label: '1 Year', months: 12 },
  { id: 'full', label: 'Full Range', months: 0 },
] as const;

function toDateTimeLocal(dateStr: string, endOfDay = false): string {
  const base = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr;
  const time = endOfDay ? '17:00' : '09:00';
  return `${base}T${time}`;
}

function formatDisplayDate(value: string): string {
  return value.replace('T', ' ').slice(0, 16);
}

const backdropVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1 },
};

const modalVariants = {
  hidden: { opacity: 0, scale: 0.92, y: 24 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { type: 'spring' as const, stiffness: 380, damping: 32 },
  },
  exit: { opacity: 0, scale: 0.95, y: 16, transition: { duration: 0.2 } },
};

const stagger = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06, delayChildren: 0.08 } },
};

const item = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.25 } },
};

export default function NewSessionModal({ isOpen, onClose, onCreate, userId }: NewSessionModalProps) {
  const [formData, setFormData] = useState({
    name: '',
    symbol: 'XAUUSD',
    timeframe: 'H1',
    start_date: '2016-01-01T09:00',
    end_date: '2024-07-01T17:00',
    starting_balance: 10000,
    lookback: 5000,
    currency: 'USD',
    risk_per_trade_pct: 1,
    commission: 0,
    spread: 0.1,
    slippage: 0,
    mode: 'manual' as 'manual' | 'strategy',
    sessionType: 'standard' as 'standard' | 'propFirm',
    propFirmMaxDrawdownPct: 10,
    propFirmMaxDailyLossPct: 5,
    propFirmMinTradingDays: 3,
    propFirmMaxTradesPerDay: 4,
  });

  const [availability, setAvailability] = useState<{ from: string; to: string } | null>(null);
  const [dbSymbols, setDbSymbols] = useState<string[]>([]);
  const [checking, setChecking] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState('metals');
  const lastAssetPair = useRef('');

  const availableTimeframes = useMemo(() => {
    const local = DATA_RANGES[formData.symbol];
    if (local) return TIMEFRAMES.filter((tf) => local[tf.id]);
    return TIMEFRAMES;
  }, [formData.symbol]);

  const checkDbAvailability = useCallback(async () => {
    setChecking(true);
    try {
      const { data: startRow } = await supabase
        .from('candles')
        .select('time')
        .eq('symbol', formData.symbol)
        .eq('timeframe', formData.timeframe)
        .order('time', { ascending: true })
        .limit(1);

      const { data: endRow } = await supabase
        .from('candles')
        .select('time')
        .eq('symbol', formData.symbol)
        .eq('timeframe', formData.timeframe)
        .order('time', { ascending: false })
        .limit(1);

      if (startRow?.[0] && endRow?.[0]) {
        setAvailability({
          from: new Date(startRow[0].time).toISOString().split('T')[0],
          to: new Date(endRow[0].time).toISOString().split('T')[0],
        });
      } else {
        setAvailability(null);
      }
    } catch (err) {
      console.error('Availability check failed:', err);
      setAvailability(null);
    } finally {
      setChecking(false);
    }
  }, [formData.symbol, formData.timeframe]);

  useEffect(() => {
    if (!isOpen) return;
    supabase
      .from('candles')
      .select('symbol')
      .then(({ data }) => {
        const unique = Array.from(new Set((data || []).map((d) => d.symbol))).sort();
        setDbSymbols(unique);
      });
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const local = DATA_RANGES[formData.symbol]?.[formData.timeframe];
    if (local) {
      setAvailability(local);
      setChecking(false);
    } else {
      checkDbAvailability();
    }
  }, [formData.symbol, formData.timeframe, isOpen, checkDbAvailability]);

  useEffect(() => {
    if (!isOpen) lastAssetPair.current = '';
  }, [isOpen]);

  useEffect(() => {
    if (!availability || !isOpen) return;
    const pair = `${formData.symbol}-${formData.timeframe}`;
    const tfValid = availableTimeframes.some((t) => t.id === formData.timeframe);
    if (!tfValid && availableTimeframes.length > 0) {
      setFormData((prev) => ({ ...prev, timeframe: availableTimeframes[0].id }));
      return;
    }
    if (lastAssetPair.current !== pair) {
      lastAssetPair.current = pair;
      applyDatePreset('1y');
    }
  }, [availability?.from, availability?.to, formData.symbol, formData.timeframe, isOpen, availableTimeframes]);

  const applyDatePreset = (presetId: (typeof DATE_PRESETS)[number]['id']) => {
    if (!availability) return;
    const preset = DATE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;

    const availEnd = new Date(availability.to + 'T23:59:59');
    let start: Date;
    const end = availEnd;

    if (preset.months === 0) {
      start = new Date(availability.from + 'T09:00:00');
    } else {
      start = new Date(availEnd);
      start.setMonth(start.getMonth() - preset.months);
      const availStart = new Date(availability.from + 'T00:00:00');
      if (start < availStart) start = availStart;
    }

    setFormData((prev) => ({
      ...prev,
      start_date: toDateTimeLocal(start.toISOString().split('T')[0], false),
      end_date: toDateTimeLocal(end.toISOString().split('T')[0], true),
      name: prev.name || `${prev.symbol} ${prev.timeframe} Replay`,
    }));
  };

  const isRangeValid = () => {
    if (!availability) return false;
    const start = new Date(formData.start_date).getTime();
    const end = new Date(formData.end_date).getTime();
    const availStart = new Date(availability.from + 'T00:00:00').getTime();
    const availEnd = new Date(availability.to + 'T23:59:59').getTime();
    return start >= availStart && end <= availEnd && start < end;
  };

  const rangeProgress = useMemo(() => {
    if (!availability) return { startPct: 0, widthPct: 0 };
    const availStart = new Date(availability.from + 'T00:00:00').getTime();
    const availEnd = new Date(availability.to + 'T23:59:59').getTime();
    const total = availEnd - availStart || 1;
    const selStart = new Date(formData.start_date).getTime();
    const selEnd = new Date(formData.end_date).getTime();
    const startPct = Math.max(0, Math.min(100, ((selStart - availStart) / total) * 100));
    const endPct = Math.max(0, Math.min(100, ((selEnd - availStart) / total) * 100));
    return { startPct, widthPct: Math.max(2, endPct - startPct) };
  }, [availability, formData.start_date, formData.end_date]);

  const sessionDays = Math.max(
    1,
    Math.ceil((new Date(formData.end_date).getTime() - new Date(formData.start_date).getTime()) / (1000 * 3600 * 24))
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isRangeValid()) return;
    if (!userId) {
      setError('User identity lost. Please refresh.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onCreate({
        name: formData.name || `${formData.symbol} ${formData.timeframe} Replay`,
        symbol: formData.symbol,
        timeframe: formData.timeframe,
        start_date: formData.start_date,
        end_date: formData.end_date,
        starting_balance: formData.starting_balance,
        user_id: userId,
        current_balance: formData.starting_balance,
        status: 'active',
        current_candle_index: 0,
        settings: {
          lookback: formData.lookback,
          propFirm: {
            enabled: formData.sessionType === 'propFirm',
            maxDrawdownPct: formData.propFirmMaxDrawdownPct,
            maxDailyLossPct: formData.propFirmMaxDailyLossPct,
            minTradingDays: formData.propFirmMinTradingDays,
            maxTradesPerDay: formData.propFirmMaxTradesPerDay,
          },
        },
        mode: formData.mode,
        currency: formData.currency,
        risk_per_trade_pct: formData.risk_per_trade_pct,
        commission: formData.commission,
        spread: formData.spread,
        slippage: formData.slippage,
      });
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Session creation failed. Check network.';
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const openPicker = (e: React.MouseEvent<HTMLDivElement>) => {
    try {
      (e.currentTarget.querySelector('input') as HTMLInputElement)?.showPicker?.();
    } catch {
      (e.currentTarget.querySelector('input') as HTMLInputElement)?.focus();
    }
  };

  const selectSymbol = (symbolId: string) => {
    setFormData((prev) => ({
      ...prev,
      symbol: symbolId,
      name: prev.name && prev.name.includes(prev.symbol)
        ? `${symbolId} ${prev.timeframe} Replay`
        : prev.name || `${symbolId} ${prev.timeframe} Replay`,
    }));
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 backdrop-blur-2xl bg-black/85"
          variants={backdropVariants}
          initial="hidden"
          animate="visible"
          exit="hidden"
          onClick={onClose}
        >
          <motion.div
            className="w-full max-w-6xl max-h-[92vh] bg-[#0a0a0c] border border-white/10 rounded-[2rem] overflow-hidden flex flex-col lg:flex-row shadow-[0_0_120px_rgba(34,197,94,0.12)]"
            variants={modalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Left: Live summary */}
            <div className="lg:w-[420px] shrink-0 bg-gradient-to-b from-accent/[0.04] to-transparent border-b lg:border-b-0 lg:border-r border-white/5 p-8 lg:p-10 flex flex-col overflow-y-auto custom-scrollbar">
              <motion.div variants={item} initial="hidden" animate="visible" className="flex items-center gap-4 mb-8">
                <motion.div
                  className="w-14 h-14 rounded-2xl bg-gradient-to-br from-accent to-accent/60 text-black flex items-center justify-center shadow-2xl shadow-accent/25"
                  animate={{ boxShadow: ['0 0 20px rgba(34,197,94,0.2)', '0 0 40px rgba(34,197,94,0.35)', '0 0 20px rgba(34,197,94,0.2)'] }}
                  transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <Activity className="w-7 h-7" />
                </motion.div>
                <div>
                  <h3 className="text-xl font-black uppercase tracking-widest text-white">Session</h3>
                  <p className="text-[10px] font-black text-white/30 uppercase tracking-[0.3em]">Live Preview</p>
                </div>
              </motion.div>

              <motion.div variants={stagger} initial="hidden" animate="visible" className="flex-1 space-y-5">
                <motion.div variants={item} className="bg-black/40 rounded-2xl border border-white/5 p-5 space-y-3">
                  <div className="flex justify-between items-center pb-3 border-b border-white/5">
                    <span className="text-[10px] font-black text-white/40 uppercase">Asset</span>
                    <span className="text-sm font-black text-accent">{formData.symbol}</span>
                  </div>
                  <div className="flex justify-between items-center pb-3 border-b border-white/5">
                    <span className="text-[10px] font-black text-white/40 uppercase">Timeframe</span>
                    <span className="text-sm font-black text-white">{formData.timeframe}</span>
                  </div>
                  <div className="flex justify-between items-center pb-3 border-b border-white/5">
                    <span className="text-[10px] font-black text-white/40 uppercase">Duration</span>
                    <span className="text-sm font-black text-white">{sessionDays} days</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-black text-white/40 uppercase">Lookback</span>
                    <span className="text-sm font-black text-accent">{formData.lookback} bars</span>
                  </div>
                </motion.div>

                <motion.div variants={item} className="bg-black/40 rounded-2xl border border-white/5 p-5 space-y-3">
                  <div className="flex justify-between pb-3 border-b border-white/5">
                    <span className="text-[10px] font-black text-white/40 uppercase">Capital</span>
                    <span className="text-sm font-black text-accent">{formatCurrency(formData.starting_balance)}</span>
                  </div>
                  <div className="flex justify-between pb-3 border-b border-white/5">
                    <span className="text-[10px] font-black text-white/40 uppercase">Risk / Trade</span>
                    <span className="text-sm font-black text-white">{formData.risk_per_trade_pct}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[10px] font-black text-white/40 uppercase">Max Risk</span>
                    <span className="text-sm font-black text-red-400/90">
                      {formatCurrency((formData.starting_balance * formData.risk_per_trade_pct) / 100)}
                    </span>
                  </div>                  {formData.sessionType === 'propFirm' && (
                    <div className="space-y-2 pt-3 border-t border-white/5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black text-white/40 uppercase">Prop Firm Mode</span>
                        <span className="text-sm font-black text-accent">Enabled</span>
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-[9px] text-zinc-400">
                        <div className="rounded-2xl bg-white/[0.03] p-3">
                          <div className="font-black text-white uppercase tracking-[0.23em]">Max DD</div>
                          <div className="mt-2 text-sm font-black text-red-400">{formData.propFirmMaxDrawdownPct}%</div>
                        </div>
                        <div className="rounded-2xl bg-white/[0.03] p-3">
                          <div className="font-black text-white uppercase tracking-[0.23em]">Daily Loss</div>
                          <div className="mt-2 text-sm font-black text-amber-400">{formData.propFirmMaxDailyLossPct}%</div>
                        </div>
                      </div>
                    </div>
                  )}                </motion.div>

                <motion.div variants={item} className="space-y-2">
                  <label className="text-[9px] font-black text-white/40 uppercase tracking-[0.3em]">Available Data</label>
                  <div
                    className={cn(
                      'rounded-2xl border p-5 transition-colors duration-300',
                      checking ? 'border-white/5 bg-black/30' : isRangeValid() ? 'border-accent/30 bg-accent/[0.03]' : 'border-red-500/30 bg-red-500/[0.03]'
                    )}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <motion.div
                          className={cn('w-2 h-2 rounded-full', isRangeValid() ? 'bg-accent' : 'bg-red-500')}
                          animate={isRangeValid() ? { scale: [1, 1.4, 1], opacity: [1, 0.6, 1] } : {}}
                          transition={{ duration: 1.5, repeat: Infinity }}
                        />
                        <span className="text-[10px] font-black uppercase tracking-widest text-white/70">
                          {checking ? 'Scanning...' : isRangeValid() ? 'Range Valid' : 'Out of Range'}
                        </span>
                      </div>
                      {isRangeValid() ? (
                        <CheckCircle2 className="w-4 h-4 text-accent" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-red-500" />
                      )}
                    </div>

                    {availability ? (
                      <>
                        <div className="text-[10px] font-black text-zinc-400 space-y-2 mb-4">
                          <div className="flex justify-between">
                            <span className="text-white/30">FROM</span>
                            <span className="text-white tabular-nums">{availability.from}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-white/30">TO</span>
                            <span className="text-white tabular-nums">{availability.to}</span>
                          </div>
                        </div>
                        <div className="relative h-2 rounded-full bg-white/5 overflow-hidden">
                          <div className="absolute inset-0 bg-gradient-to-r from-white/5 via-white/10 to-white/5" />
                          <motion.div
                            className="absolute top-0 h-full rounded-full bg-gradient-to-r from-accent/60 to-accent"
                            initial={false}
                            animate={{ left: `${rangeProgress.startPct}%`, width: `${rangeProgress.widthPct}%` }}
                            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                          />
                        </div>
                        <p className="text-[8px] font-black text-white/20 uppercase tracking-widest mt-2 text-center">
                          Selected window on timeline
                        </p>
                      </>
                    ) : (
                      <p className="text-[10px] font-black text-red-400/80 text-center py-2 uppercase tracking-widest">
                        No candle data for this pair
                      </p>
                    )}
                  </div>
                </motion.div>
              </motion.div>

              <p className="pt-6 mt-6 border-t border-white/5 text-[9px] font-black text-white/15 uppercase tracking-[0.25em] text-center">
                FX Replay Engine
              </p>
            </div>

            {/* Right: Form */}
            <div className="flex-1 p-8 lg:p-10 overflow-y-auto custom-scrollbar">
              <div className="flex items-start justify-between mb-8">
                <div>
                  <h2 className="text-2xl lg:text-3xl font-black uppercase tracking-tight text-white leading-none">
                    New <span className="text-accent">Backtest</span>
                  </h2>
                  <p className="text-[10px] font-black text-white/30 uppercase tracking-[0.3em] mt-2">
                    Configure asset, timeframe & replay window
                  </p>
                </div>
                <motion.button
                  type="button"
                  onClick={onClose}
                  whileHover={{ scale: 1.05, rotate: 90 }}
                  whileTap={{ scale: 0.95 }}
                  className="w-10 h-10 rounded-xl bg-white/[0.03] border border-white/5 flex items-center justify-center hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/20 transition-colors"
                >
                  <X className="w-5 h-5" />
                </motion.button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-8">
                {/* Session name + capital */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] ml-1">Session Name</label>
                    <div className="relative group">
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20 group-focus-within:text-accent transition-colors" />
                      <input
                        type="text"
                        placeholder="e.g. Gold H1 Scalper"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="w-full bg-white/[0.03] border border-white/10 rounded-2xl p-4 pl-12 text-sm font-bold outline-none focus:border-accent/40 focus:bg-white/[0.05] transition-all placeholder:text-white/15"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] ml-1">Starting Capital</label>
                    <div className="relative group">
                      <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-accent/70" />
                      <input
                        type="number"
                        required
                        min={100}
                        value={formData.starting_balance}
                        onChange={(e) => setFormData({ ...formData, starting_balance: Number(e.target.value) })}
                        className="w-full bg-white/[0.03] border border-white/10 rounded-2xl p-4 pl-12 text-sm font-black outline-none focus:border-accent/40 transition-all tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                {/* Asset selection */}
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] ml-1 flex items-center gap-2">
                    <TrendingUp className="w-3.5 h-3.5 text-accent" />
                    Target Asset
                  </label>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {ASSET_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setActiveCategory(cat.id)}
                        className={cn(
                          'px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all',
                          activeCategory === cat.id
                            ? 'bg-accent/10 border-accent/40 text-accent'
                            : 'bg-white/[0.02] border-white/5 text-white/40 hover:text-white hover:border-white/15'
                        )}
                      >
                        {cat.label}
                      </button>
                    ))}
                    {dbSymbols.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveCategory('imported')}
                        className={cn(
                          'px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all flex items-center gap-1.5',
                          activeCategory === 'imported'
                            ? 'bg-accent/10 border-accent/40 text-accent'
                            : 'bg-white/[0.02] border-white/5 text-white/40 hover:text-white'
                        )}
                      >
                        <Sparkles className="w-3 h-3" />
                        Imported ({dbSymbols.length})
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {activeCategory === 'imported'
                      ? dbSymbols.map((sym) => (
                          <motion.button
                            key={sym}
                            type="button"
                            layout
                            onClick={() => selectSymbol(sym)}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            className={cn(
                              'h-14 rounded-xl text-[11px] font-black border transition-all flex flex-col items-center justify-center gap-0.5',
                              formData.symbol === sym
                                ? 'bg-accent/15 border-accent text-white shadow-lg shadow-accent/10'
                                : 'bg-white/[0.02] border-white/5 text-zinc-500 hover:border-white/15 hover:text-white'
                            )}
                          >
                            {sym}
                            {formData.symbol === sym && (
                              <motion.div layoutId="asset-dot" className="w-1 h-1 rounded-full bg-accent" />
                            )}
                          </motion.button>
                        ))
                      : ASSET_CATEGORIES.find((c) => c.id === activeCategory)?.symbols.map((s) => (
                          <motion.button
                            key={s.id}
                            type="button"
                            layout
                            onClick={() => selectSymbol(s.id)}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            className={cn(
                              'h-14 rounded-xl text-left px-4 border transition-all flex flex-col justify-center',
                              formData.symbol === s.id
                                ? 'bg-accent/15 border-accent shadow-lg shadow-accent/10'
                                : 'bg-white/[0.02] border-white/5 hover:border-white/15'
                            )}
                          >
                            <span className={cn('text-[11px] font-black', formData.symbol === s.id ? 'text-white' : s.color)}>
                              {s.id}
                            </span>
                            <span className="text-[9px] font-bold text-white/30 uppercase">{s.label}</span>
                          </motion.button>
                        ))}
                  </div>
                </div>

                {/* Timeframe */}
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] ml-1 flex items-center gap-2">
                    <BarChart2 className="w-3.5 h-3.5 text-accent" />
                    Candle Timeframe
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {TIMEFRAMES.map((tf) => {
                      const hasData = !DATA_RANGES[formData.symbol] || !!DATA_RANGES[formData.symbol]?.[tf.id];
                      const inAvailable = availableTimeframes.some((a) => a.id === tf.id);
                      const disabled = DATA_RANGES[formData.symbol] ? !hasData : false;
                      return (
                        <motion.button
                          key={tf.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => inAvailable && setFormData((prev) => ({ ...prev, timeframe: tf.id }))}
                          whileHover={!disabled ? { scale: 1.04 } : {}}
                          whileTap={!disabled ? { scale: 0.96 } : {}}
                          className={cn(
                            'min-w-[52px] h-12 px-3 rounded-xl text-[10px] font-black border flex flex-col items-center justify-center gap-0.5 transition-all',
                            formData.timeframe === tf.id
                              ? 'bg-accent text-black border-accent shadow-lg shadow-accent/20'
                              : disabled
                                ? 'bg-white/[0.01] border-white/5 text-white/15 cursor-not-allowed'
                                : 'bg-white/[0.03] border-white/5 text-zinc-500 hover:border-white/15 hover:text-white'
                          )}
                        >
                          <span>{tf.label}</span>
                          <span className="text-[8px] opacity-60">{tf.desc}</span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                {/* Date range + presets */}
                <div className="space-y-4 bg-white/[0.02] border border-white/5 rounded-2xl p-6">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-accent" />
                      Backtest Period
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {DATE_PRESETS.map((p) => (
                        <motion.button
                          key={p.id}
                          type="button"
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => applyDatePreset(p.id)}
                          disabled={!availability}
                          className="px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider bg-white/[0.04] border border-white/5 text-white/50 hover:text-accent hover:border-accent/30 disabled:opacity-30 transition-all"
                        >
                          {p.label}
                        </motion.button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <span className="text-[9px] font-black text-white/30 uppercase tracking-widest ml-1">Start</span>
                      <div
                        onClick={openPicker}
                        className="relative group cursor-pointer bg-white/[0.03] border border-white/10 rounded-2xl p-4 pl-12 hover:border-accent/40 transition-all"
                      >
                        <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/25 group-hover:text-accent transition-colors" />
                        <div className="text-[12px] font-black text-white tabular-nums">{formatDisplayDate(formData.start_date)}</div>
                        <input
                          type="datetime-local"
                          required
                          value={formData.start_date}
                          onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                          className="absolute inset-0 opacity-0 cursor-pointer"
                          style={{ colorScheme: 'dark' }}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <span className="text-[9px] font-black text-white/30 uppercase tracking-widest ml-1">End</span>
                      <div
                        onClick={openPicker}
                        className="relative group cursor-pointer bg-white/[0.03] border border-white/10 rounded-2xl p-4 pl-12 hover:border-accent/40 transition-all"
                      >
                        <Clock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/25 group-hover:text-accent transition-colors" />
                        <div className="text-[12px] font-black text-white tabular-nums">{formatDisplayDate(formData.end_date)}</div>
                        <input
                          type="datetime-local"
                          required
                          value={formData.end_date}
                          onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                          className="absolute inset-0 opacity-0 cursor-pointer"
                          style={{ colorScheme: 'dark' }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Currency + mode */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] ml-1">Account Currency</label>
                    <div className="grid grid-cols-4 gap-2">
                      {currencies.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setFormData({ ...formData, currency: c })}
                          className={cn(
                            'h-11 rounded-xl text-[10px] font-black border transition-all',
                            formData.currency === c
                              ? 'bg-white text-black border-white'
                              : 'bg-white/[0.03] border-white/5 text-zinc-500 hover:text-white'
                          )}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] ml-1">Replay Mode</label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'manual' as const, label: 'Manual', icon: Target },
                        { id: 'strategy' as const, label: 'Strategy', icon: Zap },
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setFormData({ ...formData, mode: m.id })}
                          className={cn(
                            'h-11 rounded-xl text-[10px] font-black border flex items-center justify-center gap-2 transition-all',
                            formData.mode === m.id
                              ? 'bg-accent/10 border-accent/40 text-accent'
                              : 'bg-white/[0.03] border-white/5 text-zinc-500 hover:text-white'
                          )}
                        >
                          <m.icon className="w-3.5 h-3.5" />
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] ml-1">Session Type</label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'standard' as const, label: 'Standard' },
                        { id: 'propFirm' as const, label: 'Prop Firm' },
                      ].map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setFormData({ ...formData, sessionType: item.id })}
                          className={cn(
                            'h-11 rounded-xl text-[10px] font-black border transition-all',
                            formData.sessionType === item.id
                              ? 'bg-accent/10 border-accent/40 text-accent'
                              : 'bg-white/[0.03] border-white/5 text-zinc-500 hover:text-white'
                          )}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Risk & costs */}
                <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-6 space-y-5">
                  <h3 className="text-xs font-black uppercase tracking-widest text-white/60">Risk & Market Costs</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                      { key: 'risk_per_trade_pct' as const, label: 'Risk %', step: 0.1 },
                      { key: 'spread' as const, label: 'Spread', step: 0.1 },
                      { key: 'commission' as const, label: 'Comm.', step: 0.01 },
                      { key: 'slippage' as const, label: 'Slip.', step: 0.1 },
                    ].map((field) => (
                      <div key={field.key} className="space-y-1.5">
                        <label className="text-[9px] font-black text-white/30 uppercase tracking-widest">{field.label}</label>
                        <input
                          type="number"
                          step={field.step}
                          min={0}
                          value={formData[field.key]}
                          onChange={(e) => setFormData({ ...formData, [field.key]: Number(e.target.value) })}
                          className="w-full bg-white/[0.03] border border-white/10 rounded-xl p-3 text-sm font-black outline-none focus:border-accent/40 tabular-nums"
                        />
                      </div>
                    ))}
                  </div>

                  {formData.sessionType === 'propFirm' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-white/5">
                      <div className="space-y-1.5">
                        <label className="text-[9px] font-black text-white/30 uppercase tracking-widest">Max Drawdown %</label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step={0.1}
                          value={formData.propFirmMaxDrawdownPct}
                          onChange={(e) => setFormData({ ...formData, propFirmMaxDrawdownPct: Number(e.target.value) })}
                          className="w-full bg-white/[0.03] border border-white/10 rounded-xl p-3 text-sm font-black outline-none focus:border-accent/40 tabular-nums"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[9px] font-black text-white/30 uppercase tracking-widest">Max Daily Loss %</label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step={0.1}
                          value={formData.propFirmMaxDailyLossPct}
                          onChange={(e) => setFormData({ ...formData, propFirmMaxDailyLossPct: Number(e.target.value) })}
                          className="w-full bg-white/[0.03] border border-white/10 rounded-xl p-3 text-sm font-black outline-none focus:border-accent/40 tabular-nums"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[9px] font-black text-white/30 uppercase tracking-widest">Min Trading Days</label>
                        <input
                          type="number"
                          min={1}
                          value={formData.propFirmMinTradingDays}
                          onChange={(e) => setFormData({ ...formData, propFirmMinTradingDays: Number(e.target.value) })}
                          className="w-full bg-white/[0.03] border border-white/10 rounded-xl p-3 text-sm font-black outline-none focus:border-accent/40 tabular-nums"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[9px] font-black text-white/30 uppercase tracking-widest">Max Trades / Day</label>
                        <input
                          type="number"
                          min={1}
                          value={formData.propFirmMaxTradesPerDay}
                          onChange={(e) => setFormData({ ...formData, propFirmMaxTradesPerDay: Number(e.target.value) })}
                          className="w-full bg-white/[0.03] border border-white/10 rounded-xl p-3 text-sm font-black outline-none focus:border-accent/40 tabular-nums"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Lookback */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em]">Historical Lookback</label>
                    <span className="text-sm font-black text-accent tabular-nums">{formData.lookback}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={2000}
                    step={50}
                    value={formData.lookback}
                    onChange={(e) => setFormData({ ...formData, lookback: Number(e.target.value) })}
                    className="w-full accent-accent h-1.5 rounded-full"
                  />
                  <p className="text-[9px] text-white/25 font-bold uppercase tracking-wider">
                    Pre-load candles before session start for indicators & context
                  </p>
                </div>

                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-red-500/10 border border-red-500/20 p-4 rounded-xl flex items-center gap-3"
                  >
                    <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                    <p className="text-[10px] font-black text-red-400 uppercase tracking-widest">{error}</p>
                  </motion.div>
                )}

                <motion.button
                  type="submit"
                  disabled={!isRangeValid() || isSubmitting || checking}
                  whileHover={isRangeValid() && !isSubmitting ? { scale: 1.01 } : {}}
                  whileTap={isRangeValid() && !isSubmitting ? { scale: 0.99 } : {}}
                  className={cn(
                    'w-full h-16 rounded-2xl text-xs font-black uppercase tracking-[0.4em] transition-all flex items-center justify-center gap-3 relative overflow-hidden',
                    isRangeValid() && !isSubmitting && !checking
                      ? 'bg-accent text-black shadow-2xl shadow-accent/25'
                      : 'bg-white/5 text-white/25 border border-white/5 cursor-not-allowed'
                  )}
                >
                  {isRangeValid() && !isSubmitting && (
                    <motion.div
                      className="absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent -skew-x-12"
                      initial={{ x: '-100%' }}
                      animate={{ x: '200%' }}
                      transition={{ duration: 2, repeat: Infinity, repeatDelay: 1, ease: 'easeInOut' }}
                    />
                  )}
                  {isSubmitting ? (
                    <>
                      <motion.div
                        className="w-5 h-5 border-2 border-black/20 border-t-black rounded-full"
                        animate={{ rotate: 360 }}
                        transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
                      />
                      <span>Creating Session...</span>
                    </>
                  ) : checking ? (
                    <span>Checking Data...</span>
                  ) : isRangeValid() ? (
                    <>
                      <span>Launch Backtest</span>
                      <ChevronRight className="w-5 h-5" />
                    </>
                  ) : (
                    <span>Adjust Date Range</span>
                  )}
                </motion.button>
              </form>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
