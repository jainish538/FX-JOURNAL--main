import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  X, 
  Play, 
  Pause, 
  ChevronRight, 
  RotateCcw, 
  Settings2, 
  Activity, 
  TrendingUp, 
  Zap, 
  BarChart, 
  Loader2,
  Calendar,
  DollarSign,
  Target,
  Layout,
  Maximize2,
  MousePointer2,
  Minus,
  Slash,
  Square,
  Trash2
} from 'lucide-react';
import { backtestSessionService } from '../../lib/sessionService';
import { supabase } from '../../lib/supabase';
import { cn, formatCurrency } from '../../lib/utils';
import { BacktestSession, SessionTrade, Candle } from '../../types';
import ChartView from './ChartView';
import SessionToolbar from './SessionToolbar';
import SessionTradingPanel from './SessionTradingPanel';
import SessionTradesTable from './SessionTradesTable';
import { calculateSMA, calculateEMA, calculateRSI } from '../../lib/indicators';

const HARDCODED_CHART_TEST_CANDLES = [
  { time: "2026-05-03", open: 4619.77, high: 4629.41, low: 4611.51, close: 4613.75 },
  { time: "2026-05-04", open: 4619.77, high: 4629.43, low: 4500.61, close: 4523.66 },
  { time: "2026-05-05", open: 4523.31, high: 4586.69, low: 4513.43, close: 4557.60 },
  { time: "2026-05-06", open: 4557.95, high: 4722.99, low: 4546.19, close: 4691.02 },
  { time: "2026-05-07", open: 4698.75, high: 4720.97, low: 4685.20, close: 4699.08 }
];

interface BacktestSessionWorkspaceProps {
  user: any;
  sessionId: string;
  onClose: () => void;
}

class ErrorBoundary extends React.Component<{children: React.ReactNode, onReset: () => void}, {hasError: boolean, error: Error | null, info: any}> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null, info: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }
  componentDidCatch(error: Error, info: any) {
    console.error("ErrorBoundary caught an error:", error, info);
    this.setState({ info });
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center bg-[#030303] h-full w-full gap-8 relative min-h-screen p-10">
           <div className="text-center space-y-4 max-w-2xl bg-red-500/10 border border-red-500/20 p-8 rounded-2xl">
             <h4 className="text-2xl font-black text-red-500 uppercase tracking-tight">Workspace Render Failed</h4>
              <p className="text-xs font-bold text-red-400 uppercase tracking-widest">{this.state.error?.message}</p>
              {process.env.NODE_ENV === 'development' && (
                <pre className="text-[10px] text-red-300 text-left overflow-auto max-h-64 mt-4 p-4 bg-black/50 rounded">
                  {this.state.error?.stack}
                  {this.state.info?.componentStack}
                </pre>
              )}
           </div>
           <button 
             onClick={this.props.onReset}
             className="px-10 py-5 bg-white/10 hover:bg-white/20 text-white rounded-2xl text-[11px] font-black uppercase tracking-[4px] transition-all"
           >
              RETURN TO BACKTESTS
           </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function BacktestSessionWorkspace({ user, sessionId, onClose }: BacktestSessionWorkspaceProps) {
  const [session, setSession] = useState<BacktestSession | null>(null);
  const [allCandles, setAllCandles] = useState<Candle[]>([]);
  const [visibleCandles, setVisibleCandles] = useState<Candle[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(500); // ms
  const [loading, setLoading] = useState(true);
  const [trades, setTrades] = useState<SessionTrade[]>([]);
  const [balance, setBalance] = useState(0);
  const [activeIndicators, setActiveIndicators] = useState<any[]>([]);
  const [drawings, setDrawings] = useState<any[]>([]);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [chartError, setChartError] = useState<string | null>(null);
  const [chartReady, setChartReady] = useState(false);
  const [activeDrawingTool, setActiveDrawingTool] = useState<string | null>(null);
  const [pendingDrawingPoints, setPendingDrawingPoints] = useState<any[]>([]);
  const [availableRange, setAvailableRange] = useState<{min: string, max: string} | null>(null);
  
  const playbackRef = useRef<NodeJS.Timeout | null>(null);
  const currentIndexRef = useRef(0);

  const isDailyTimeframe = (timeframe: string) => {
    const normalized = timeframe.toUpperCase();
    return normalized === 'D' || normalized === 'D1' || normalized === '1D' || normalized === 'DAILY';
  };

  useEffect(() => {
    console.log("workspace mounted");
  }, []);

  useEffect(() => {
    fetchSessionData();
  }, [sessionId]);

  const fetchSessionData = async () => {
    setLoading(true);
    setSessionError(null);
    setChartError(null);
    setChartReady(false);
    try {
      console.log('--- DEBUG BACKTESTING ---');
      console.log('Loading session ID:', sessionId);
      console.log("sessionId", sessionId);
      console.log("user", user);

      const sessionData = await backtestSessionService.getSession(sessionId);
      if (!sessionData || !sessionData.id) {
        throw new Error('Session not found');
      }

      console.log('Loaded Session:', sessionData);
      console.log("session", sessionData);

      setSession(sessionData);
      setBalance(Number(sessionData.current_balance));
      const savedIndex = Math.max(0, Number(sessionData.current_candle_index || 0));
      currentIndexRef.current = savedIndex;
      setCurrentIndex(savedIndex);

      const normSymbol = sessionData.symbol.toUpperCase().replace("-", "").replace("/", "");
      const normTimeframe = sessionData.timeframe.toUpperCase();

      console.log('Fetching candles with params:', {
        userId: user.id,
        symbol: normSymbol,
        timeframe: normTimeframe,
        start: sessionData.start_date,
        end: sessionData.end_date
      });

      const { data: candleData, error: candleError } = await supabase
        .from('candles')
        .select('*')
        .eq('user_id', user.id)
        .eq('symbol', normSymbol)
        .eq('timeframe', normTimeframe)
        .gte('time', sessionData.start_date)
        .lte('time', sessionData.end_date)
        .order('time', { ascending: true });

      if (candleError) throw candleError;
      
      console.log('Candles found:', candleData?.length || 0);
      console.log("candles count", candleData?.length || 0);
      console.log("first candle", candleData?.[0]);
      
      if (!candleData || candleData.length === 0) {
         setAllCandles([]);
         setVisibleCandles([]);
         
         const { data: minData } = await supabase
           .from('candles')
           .select('time')
           .eq('user_id', user.id)
           .eq('symbol', normSymbol)
           .eq('timeframe', normTimeframe)
           .order('time', { ascending: true })
           .limit(1);
           
         const { data: maxData } = await supabase
           .from('candles')
           .select('time')
           .eq('user_id', user.id)
           .eq('symbol', normSymbol)
           .eq('timeframe', normTimeframe)
           .order('time', { ascending: false })
           .limit(1);
           
         if (minData?.[0] && maxData?.[0]) {
            setAvailableRange({ min: minData[0].time, max: maxData[0].time });
         }
      } else {
         try {
           const useChartTestMode = new URLSearchParams(window.location.search).get('chartTest') === '1';
           const sourceCandles = useChartTestMode ? HARDCODED_CHART_TEST_CANDLES : candleData;

           const chartCandles = sourceCandles.map((c) => {
             const date = new Date(c.time);
             if (Number.isNaN(date.getTime())) {
               throw new Error('Invalid candle format');
             }

             return {
               time: isDailyTimeframe(sessionData.timeframe)
                 ? date.toISOString().split("T")[0]
                 : Math.floor(date.getTime() / 1000),
               open: Number(c.open),
               high: Number(c.high),
               low: Number(c.low),
               close: Number(c.close),
             };
           }).filter(c =>
             c.time &&
             Number.isFinite(c.open) &&
             Number.isFinite(c.high) &&
             Number.isFinite(c.low) &&
             Number.isFinite(c.close)
           );
           
           if (chartCandles.length === 0) {
             throw new Error('Invalid candle format');
           }

           console.log('First converted candle:', chartCandles[0]);
           
           const safeIndex = Math.min(savedIndex, chartCandles.length - 1);
           currentIndexRef.current = safeIndex;
           setCurrentIndex(safeIndex);
           setAllCandles(chartCandles as any);
           setVisibleCandles(chartCandles.slice(0, safeIndex + 1) as any);
         } catch (err) {
           console.error('Candle conversion error:', err);
           setAllCandles([]);
           setVisibleCandles([]);
           setChartError('Invalid candle format');
         }
      }

      try {
        const tradesData = await backtestSessionService.getTrades(sessionId);
        setTrades(tradesData);
      } catch (err) {
        console.warn('Trades load error (ignoring):', err);
      }

      // Fetch Indicators & Drawings
      try {
        const indicatorsData = await backtestSessionService.getIndicators(sessionId);
        setActiveIndicators(indicatorsData || []);
      } catch (err) {
        console.warn('Indicators load error (ignoring):', err);
      }
      
      try {
        const drawingsData = await backtestSessionService.getDrawings(sessionId);
        setDrawings(drawingsData || []);
      } catch (err) {
        console.warn('Drawings load error (ignoring):', err);
      }

    } catch (err: any) {
      console.error('Session load error:', err);
      setSessionError(err.message || 'Failed to load session workspace.');
    } finally {
      setLoading(false);
    }
  };

  const getComputedIndicators = () => {
    if (visibleCandles.length < 2) return [];
    const closes = visibleCandles.map(c => c.close);
    
    return activeIndicators.map(ind => {
      let data: any[] = [];
      if (ind.indicator_type === 'SMA') {
        const sma = calculateSMA(closes, ind.settings.period || 20);
        data = sma.map((v, i) => v !== null ? { time: visibleCandles[i].time, value: v } : null).filter(Boolean);
      } else if (ind.indicator_type === 'EMA') {
        const ema = calculateEMA(closes, ind.settings.period || 20);
        data = ema.map((v, i) => v !== null ? { time: visibleCandles[i].time, value: v } : null).filter(Boolean);
      } else if (ind.indicator_type === 'RSI') {
        const rsi = calculateRSI(closes, ind.settings.period || 14);
        data = rsi.map((v, i) => v !== null ? { time: visibleCandles[i].time, value: v } : null).filter(Boolean);
      }
      return { id: ind.id, type: ind.indicator_type, data, color: ind.settings.color || '#3b82f6' };
    });
  };

  const addHorizontalLine = async () => {
    if (!session || visibleCandles.length === 0) return;
    const currentPrice = visibleCandles[visibleCandles.length - 1].close;
    try {
      const newDrawing = await backtestSessionService.saveDrawing({
        session_id: session.id,
        user_id: user.id,
        type: 'Horizontal Line',
        points: [{ price: currentPrice }],
        style: { color: '#ffffff' }
      });
      setDrawings(prev => [...prev, newDrawing]);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDrawingToolSelect = (tool: string | null) => {
    setActiveDrawingTool(tool);
    setPendingDrawingPoints([]);
  };

  const handleChartPointClick = async (point: { time: any; price: number }) => {
    if (!activeDrawingTool || !session) return;

    const requiredPoints = activeDrawingTool === 'Horizontal Line' ? 1 : 2;
    const nextPoints = [...pendingDrawingPoints, point];
    setPendingDrawingPoints(nextPoints);

    if (nextPoints.length < requiredPoints) return;

    try {
      const style = activeDrawingTool === 'Rectangle'
        ? { color: '#38bdf8', fillColor: '#38bdf822', lineWidth: 2 }
        : activeDrawingTool === 'Horizontal Line'
          ? { color: '#f59e0b', lineWidth: 2 }
          : { color: '#f8fafc', lineWidth: 2 };

      const newDrawing = await backtestSessionService.saveDrawing({
        session_id: session.id,
        user_id: user.id,
        type: activeDrawingTool,
        points: nextPoints,
        style,
        text: activeDrawingTool === 'Horizontal Line' ? 'Level' : undefined
      });

      setDrawings(prev => [...prev, newDrawing]);
      setPendingDrawingPoints([]);
      setActiveDrawingTool(null);
    } catch (err) {
      console.error('Failed to save drawing:', err);
      setChartError('Failed to save drawing');
    }
  };

  const handleDeleteDrawing = async (drawingId: string) => {
    try {
      await backtestSessionService.deleteDrawing(drawingId);
      setDrawings(prev => prev.filter(d => d.id !== drawingId));
    } catch (err) {
      console.error('Failed to delete drawing:', err);
      setChartError('Failed to delete drawing');
    }
  };

  const persistProgress = useCallback(async (index: number) => {
    if (!session) return;
    const nextIndex = Math.max(index, currentIndexRef.current);
    try {
      await backtestSessionService.updateSession(session.id, {
        current_candle_index: nextIndex,
        current_candle_time: allCandles[nextIndex]?.time
      });
    } catch (err) {
      console.error("Failed to persist progress:", err);
    }
  }, [session, allCandles]);

  const handleNextCandle = useCallback(() => {
    const baseIndex = currentIndexRef.current;

    if (baseIndex < allCandles.length - 1) {
      const nextIndex = baseIndex + 1;
      const currentCandle = allCandles[nextIndex];
      
      currentIndexRef.current = nextIndex;
      setCurrentIndex(nextIndex);
      setVisibleCandles(allCandles.slice(0, nextIndex + 1));
      
      // Auto SL/TP Hit Detection
      const openTrades = trades.filter(t => t.status === 'open');
      openTrades.forEach(async (trade) => {
        let closed = false;
        let exitPrice = 0;
        let reason = '';

        if (trade.side === 'buy') {
          if (trade.stop_loss && currentCandle.low <= trade.stop_loss) {
            closed = true;
            exitPrice = trade.stop_loss;
            reason = 'SL Hit';
          } else if (trade.take_profit && currentCandle.high >= trade.take_profit) {
            closed = true;
            exitPrice = trade.take_profit;
            reason = 'TP Hit';
          }
        } else {
          if (trade.stop_loss && currentCandle.high >= trade.stop_loss) {
            closed = true;
            exitPrice = trade.stop_loss;
            reason = 'SL Hit';
          } else if (trade.take_profit && currentCandle.low <= trade.take_profit) {
            closed = true;
            exitPrice = trade.take_profit;
            reason = 'TP Hit';
          }
        }

        if (closed) {
          const priceDiff = trade.side === 'buy' 
            ? (exitPrice - trade.entry_price - (session?.spread || 0)) 
            : (trade.entry_price - exitPrice - (session?.spread || 0));
          
          const profit = priceDiff * trade.quantity;
          const returnPct = (profit / balance) * 100;

          const updatedTrade = await backtestSessionService.updateTrade(trade.id, {
            status: 'closed',
            exit_time: currentCandle.time,
            exit_price: exitPrice,
            profit,
            return_pct: returnPct,
            notes: reason
          });

          setTrades(prev => prev.map(t => t.id === trade.id ? updatedTrade : t));
          const newBalance = balance + profit;
          setBalance(newBalance);
          await backtestSessionService.updateSession(session!.id, { current_balance: newBalance });
        }
      });

      persistProgress(nextIndex);
    } else {
      setIsPlaying(false);
    }
  }, [allCandles, persistProgress, trades, balance, session]);

  useEffect(() => {
    if (isPlaying) {
      playbackRef.current = setInterval(handleNextCandle, playbackSpeed);
    } else {
      if (playbackRef.current) clearInterval(playbackRef.current);
    }
    return () => { if (playbackRef.current) clearInterval(playbackRef.current); };
  }, [isPlaying, playbackSpeed, handleNextCandle]);

  const handleReset = async () => {
    alert('Replay progress is locked forward for this session. Create a new session if you want to start from the first candle again.');
  };

  const placeTrade = async (side: 'buy' | 'sell', settings: any) => {
    if (!session || visibleCandles.length === 0) return;
    const currentCandle = visibleCandles[visibleCandles.length - 1];
    
    try {
      const newTrade = await backtestSessionService.createTrade({
        user_id: user.id,
        session_id: session.id,
        symbol: session.symbol,
        side,
        status: 'open',
        entry_time: currentCandle.time,
        entry_price: currentCandle.close,
        quantity: settings.quantity || 1,
        stop_loss: settings.stopLoss || null,
        take_profit: settings.takeProfit || null,
        commission: session.commission,
        profit: 0,
        return_pct: 0,
        notes: ''
      });
      setTrades(prev => [...prev, newTrade]);
    } catch (err) {
      console.error(err);
      alert('Failed to place execution signal.');
    }
  };

  const closeTrade = async (tradeId: string) => {
    if (!session || visibleCandles.length === 0) return;
    const currentCandle = visibleCandles[visibleCandles.length - 1];
    const trade = trades.find(t => t.id === tradeId);
    if (!trade) return;

    try {
      const exitPrice = currentCandle.close;
      const priceDiff = trade.side === 'buy' 
        ? (exitPrice - trade.entry_price - session.spread) 
        : (trade.entry_price - exitPrice - session.spread);
      
      const profit = priceDiff * trade.quantity;
      const returnPct = (profit / balance) * 100;

      const updatedTrade = await backtestSessionService.updateTrade(tradeId, {
        status: 'closed',
        exit_time: currentCandle.time,
        exit_price: exitPrice,
        profit,
        return_pct: returnPct
      });

      setTrades(prev => prev.map(t => t.id === tradeId ? updatedTrade : t));
      
      const newBalance = balance + profit;
      setBalance(newBalance);
      await backtestSessionService.updateSession(session.id, { current_balance: newBalance });

    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[#030303] h-full w-full relative min-h-screen">
         <div className="w-16 h-16 rounded-2xl bg-accent text-black flex items-center justify-center mb-6">
           <Zap className="w-8 h-8 fill-current" />
         </div>
         <h2 className="text-3xl font-black text-white uppercase tracking-tight mb-3">FX Journal</h2>
         <Loader2 className="w-8 h-8 text-accent animate-spin mb-5" />
         <span className="text-[10px] font-black text-accent uppercase tracking-[5px]">Loading workspace chart...</span>
      </div>
    );
  }

  if (sessionError) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[#030303] h-full w-full gap-8 relative min-h-screen">
         <div className="text-center space-y-4 max-w-md">
            <h4 className="text-2xl font-black text-red-500 uppercase tracking-tight">Initialization Failed</h4>
            <p className="text-xs font-bold text-red-400 uppercase tracking-widest">{sessionError}</p>
         </div>
         <button 
           onClick={onClose}
           className="px-10 py-5 bg-white/10 hover:bg-white/20 text-white rounded-2xl text-[11px] font-black uppercase tracking-[4px] transition-all"
         >
            RETURN TO BACKTESTS
         </button>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[#030303] h-full w-full gap-8 relative min-h-screen">
         <div className="text-center space-y-4 max-w-md">
            <h4 className="text-2xl font-black text-white uppercase tracking-tight">Session not found.</h4>
         </div>
         <button 
           onClick={onClose}
           className="px-10 py-5 bg-accent text-black rounded-2xl text-[11px] font-black uppercase tracking-[4px]"
         >
            RETURN TO BACKTESTS
         </button>
      </div>
    );
  }

  const latestVisibleCandle = visibleCandles[visibleCandles.length - 1];
  const chartMarkers = latestVisibleCandle ? trades.map(t => {
    const markers = [];
    markers.push({
      time: t.entry_time,
      position: t.side === 'buy' ? 'belowBar' : 'aboveBar',
      color: t.side === 'buy' ? '#10b981' : '#ef4444',
      shape: t.side === 'buy' ? 'arrowUp' : 'arrowDown',
      text: t.side.toUpperCase()
    });
    if (t.status === 'closed' && t.exit_time) {
      markers.push({
        time: t.exit_time,
        position: t.side === 'buy' ? 'aboveBar' : 'belowBar',
        color: '#ffffff',
        shape: 'circle',
        text: 'EXIT'
      });
    }
    return markers;
  }).flat().filter(m => {
     const markerDate = new Date(m.time).getTime();
     const currentDate = new Date(latestVisibleCandle.time).getTime();
     return markerDate <= currentDate;
  }) as any[] : [];

  const toggleIndicator = async (type: string) => {
    if (!session) return;
    const existing = activeIndicators.find(ind => ind.indicator_type === type);
    if (existing) {
      // For MVP, just remove it
      await backtestSessionService.deleteIndicator(existing.id);
      setActiveIndicators(prev => prev.filter(ind => ind.id !== existing.id));
    } else {
      const newInd = await backtestSessionService.upsertIndicator({
        session_id: session.id,
        user_id: user.id,
        indicator_type: type,
        settings: { period: type === 'RSI' ? 14 : 20, color: type === 'EMA' ? '#f59e0b' : '#3b82f6' }
      });
      setActiveIndicators(prev => [...prev, newInd]);
    }
  };

  const currentCandle = visibleCandles[visibleCandles.length - 1];
  const currentPrice = currentCandle?.close || 0;
  
  const openTrades = trades.filter(t => t.status === 'open');
  const openPnL = openTrades.reduce((acc, trade) => {
    const diff = trade.side === 'buy' ? (currentPrice - trade.entry_price) : (trade.entry_price - currentPrice);
    return acc + (diff * trade.quantity);
  }, 0);
  
  const equity = balance + openPnL;
  const closedPnL = session ? balance - session.starting_balance : 0;
  
  const winners = trades.filter(t => t.profit > 0);
  const losers = trades.filter(t => t.profit < 0);
  const grossProfit = winners.reduce((acc, t) => acc + t.profit, 0);
  const grossLoss = Math.abs(losers.reduce((acc, t) => acc + t.profit, 0));
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : (grossProfit > 0 ? 99.9 : 0);
  const priceChange = currentCandle ? currentCandle.close - currentCandle.open : 0;
  const priceChangePct = currentCandle && currentCandle.open ? (priceChange / currentCandle.open) * 100 : 0;
  const replayDisabled = isPlaying || currentIndex >= allCandles.length - 1;

  return (
    <ErrorBoundary onReset={onClose}>
      <div className="fixed inset-0 z-[9999] h-screen w-screen bg-[#0b0b0c] text-white overflow-hidden flex flex-col">
        <div className="h-[54px] shrink-0 bg-[#3a3a3a] border-b border-white/10 flex items-center justify-between px-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-7 h-7 rounded-full bg-[#f0b90b] text-black flex items-center justify-center">
              <Zap className="w-4 h-4 fill-current" />
            </div>
            <span className="text-lg font-black uppercase tracking-tight">{session.symbol}</span>
            <span className={cn("text-xs font-black", priceChange >= 0 ? "text-[#00c2a8]" : "text-[#ff4d5a]")}>
              {priceChange >= 0 ? "+" : ""}{priceChangePct.toFixed(2)}%
            </span>
            <span className="text-white/30 text-sm truncate">/ {session.name}</span>
          </div>
          <button onClick={onClose} className="text-white/60 hover:text-white transition-colors" title="Close workspace">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="h-[46px] shrink-0 bg-[#070707] border-b border-white/10 flex items-center justify-between pl-2 pr-4">
          <div className="flex items-center gap-1 overflow-hidden">
            <button className="h-8 px-3 rounded bg-white/10 text-xs font-black uppercase">{session.symbol}</button>
            {['1m', '5m', '15m', '30m', '1h', '4h', 'D'].map(tf => (
              <button key={tf} className={cn("h-8 px-2.5 text-xs font-bold", session.timeframe.toLowerCase() === tf.toLowerCase() ? "bg-white/15 rounded text-white" : "text-white/80 hover:text-white")}>
                {tf}
              </button>
            ))}
            <div className="h-7 w-px bg-white/10 mx-2" />
            {['SMA', 'EMA', 'RSI'].map(type => (
              <button key={type} onClick={() => toggleIndicator(type)} className={cn("h-8 px-3 text-xs font-bold", activeIndicators.some(i => i.indicator_type === type) ? "text-accent" : "text-white")}>
                {type}
              </button>
            ))}
            <div className="h-7 w-px bg-white/10 mx-2" />
            <button onClick={() => setIsPlaying(!isPlaying)} className={cn("h-8 px-3 rounded text-xs font-black flex items-center gap-2", isPlaying ? "bg-red-500/15 text-red-400" : "bg-white/5 text-white")}>
              {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              Replay
            </button>
            <button onClick={handleNextCandle} disabled={replayDisabled} className="h-8 px-3 rounded bg-white/5 text-white disabled:opacity-30" title="Next candle">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button disabled={!chartReady} onClick={() => placeTrade('buy', { quantity: 1 })} className="h-8 px-4 rounded-full border border-[#0094ff] text-[#57b8ff] text-xs font-black disabled:opacity-40">BUY</button>
            <button disabled={!chartReady} onClick={() => placeTrade('sell', { quantity: 1 })} className="h-8 px-4 rounded-full border border-[#ff3b4f] text-[#ff596b] text-xs font-black disabled:opacity-40">SELL</button>
          </div>
        </div>

        <div className="flex-1 min-h-0 flex bg-[#0b0b0c]">
          <div className="w-[56px] shrink-0 bg-[#0a0a0b] border-r border-white/10 flex flex-col items-center py-2 gap-2">
            {[
              { tool: null, icon: MousePointer2, label: 'Cursor' },
              { tool: 'Trend Line', icon: Slash, label: 'Trend line' },
              { tool: 'Horizontal Line', icon: Minus, label: 'Horizontal line' },
              { tool: 'Rectangle', icon: Square, label: 'Rectangle' },
            ].map(item => (
              <button key={item.label} title={item.label} onClick={() => handleDrawingToolSelect(item.tool)} className={cn("w-10 h-10 flex items-center justify-center rounded transition-all", activeDrawingTool === item.tool ? "bg-white/20 text-white" : "text-white/70 hover:text-white hover:bg-white/10")}>
                <item.icon className="w-5 h-5" />
              </button>
            ))}
            <div className="w-8 h-px bg-white/10 my-1" />
            <button onClick={addHorizontalLine} className="w-10 h-10 flex items-center justify-center rounded text-white/70 hover:text-white hover:bg-white/10" title="Add level at current price">
              <BarChart className="w-5 h-5" />
            </button>
            <div className="flex-1" />
            <button onClick={() => drawings[drawings.length - 1] && handleDeleteDrawing(drawings[drawings.length - 1].id)} disabled={drawings.length === 0} className="w-10 h-10 flex items-center justify-center rounded text-white/70 hover:text-red-300 hover:bg-white/10 disabled:opacity-30" title="Delete last drawing">
              <Trash2 className="w-5 h-5" />
            </button>
          </div>

          <div className="relative flex-1 min-w-0 min-h-0">
            <div className="absolute left-3 top-3 z-20 flex items-start gap-3 pointer-events-none">
              <div>
                <div className="flex items-center gap-2 text-sm font-black">
                  <span className="text-[#f0b90b]">●</span>
                  <span>Gold Spot / U.S. Dollar</span>
                  <span className="text-white/50">· {session.timeframe}</span>
                </div>
                {currentCandle && (
                  <div className="mt-1 flex items-center gap-2 text-xs font-bold text-[#ff4d5a]">
                    <span>O {currentCandle.open.toFixed(3)}</span>
                    <span>H {currentCandle.high.toFixed(3)}</span>
                    <span>L {currentCandle.low.toFixed(3)}</span>
                    <span>C {currentCandle.close.toFixed(3)}</span>
                    <span className={priceChange >= 0 ? "text-[#00c2a8]" : "text-[#ff4d5a]"}>{priceChange >= 0 ? "+" : ""}{priceChange.toFixed(3)} ({priceChangePct.toFixed(2)}%)</span>
                  </div>
                )}
              </div>
              {currentCandle && (
                <div className="flex gap-2 pointer-events-auto">
                  <button onClick={() => placeTrade('sell', { quantity: 1 })} disabled={!chartReady} className="px-4 py-2 rounded border border-[#ff3b4f] bg-[#140609] text-[#ff4d5a] text-[10px] font-black disabled:opacity-40">{currentCandle.close.toFixed(3)}<br />SELL</button>
                  <button onClick={() => placeTrade('buy', { quantity: 1 })} disabled={!chartReady} className="px-4 py-2 rounded border border-[#2979ff] bg-[#061121] text-[#59a6ff] text-[10px] font-black disabled:opacity-40">{(currentCandle.close + (session.spread || 0)).toFixed(3)}<br />BUY</button>
                </div>
              )}
            </div>

            <div className="absolute right-3 top-3 z-20 bg-black/70 border border-white/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-white/80">
              {visibleCandles.length} / {allCandles.length} · {drawings.length} drawings · {trades.filter(t => t.status === 'open').length} open
            </div>

            <ChartView
              key={activeIndicators.map(i => `${i.indicator_type}:${i.settings?.period || ''}:${i.settings?.color || ''}`).join('|')}
              data={visibleCandles as any}
              markers={chartMarkers}
              indicators={getComputedIndicators() as any}
              drawings={drawings as any}
              activeDrawingTool={activeDrawingTool}
              pendingDrawingPoints={pendingDrawingPoints}
              onChartPointClick={handleChartPointClick}
              height="100%"
              onChartReady={setChartReady}
              onChartError={setChartError}
            />

            {chartError && (
              <div className="absolute bottom-14 left-16 right-16 z-30 bg-red-500/10 border border-red-500/30 p-4 text-red-300 text-xs font-bold">
                <div className="text-red-500 uppercase tracking-widest text-[10px] font-black mb-1">Error Panel</div>
                {chartError}
              </div>
            )}

            <div className="absolute left-1/2 bottom-2 z-20 -translate-x-1/2 h-10 px-3 bg-[#1f1f21]/95 border border-white/10 rounded-md flex items-center gap-1">
              {[
                { tool: null, icon: MousePointer2, label: 'Cursor' },
                { tool: 'Trend Line', icon: Slash, label: 'Trend line' },
                { tool: 'Horizontal Line', icon: Minus, label: 'Horizontal line' },
                { tool: 'Rectangle', icon: Square, label: 'Rectangle' },
              ].map(item => (
                <button key={`bottom-${item.label}`} title={item.label} onClick={() => handleDrawingToolSelect(item.tool)} className={cn("w-8 h-8 flex items-center justify-center rounded", activeDrawingTool === item.tool ? "text-[#2979ff] bg-white/10" : "text-white/70 hover:text-white")}>
                  <item.icon className="w-4 h-4" />
                </button>
              ))}
            </div>
          </div>

          <div className="w-[48px] shrink-0 bg-[#0a0a0b] border-l border-white/10 flex flex-col items-center py-3 gap-3 text-white/70">
            <button className="w-9 h-9 rounded hover:bg-white/10 flex items-center justify-center" title="Layout"><Layout className="w-5 h-5" /></button>
            <button className="w-9 h-9 rounded hover:bg-white/10 flex items-center justify-center" title="Activity"><Activity className="w-5 h-5" /></button>
            <button className="w-9 h-9 rounded hover:bg-white/10 flex items-center justify-center" title="Trades"><Target className="w-5 h-5" /></button>
            <button className="w-9 h-9 rounded hover:bg-white/10 flex items-center justify-center" title="Performance"><TrendingUp className="w-5 h-5" /></button>
            <div className="flex-1" />
            <button className="w-9 h-9 rounded hover:bg-white/10 flex items-center justify-center" title="Maximize"><Maximize2 className="w-5 h-5" /></button>
          </div>
        </div>

        <div className="h-[40px] shrink-0 bg-[#080808] border-t border-white/10 flex items-center justify-between px-4">
          <div className="flex items-center gap-4 text-xs font-bold">
            {['1D', '5D', '1M', '3M', '6M', 'YTD', '1Y', '5Y', 'All'].map(range => (
              <button key={range} className="text-white/80 hover:text-white">{range}</button>
            ))}
          </div>
          <div className="flex items-center gap-5 text-xs font-black">
            <span className={closedPnL >= 0 ? "text-accent" : "text-red-500"}>Closed {formatCurrency(closedPnL)}</span>
            <span className={openPnL >= 0 ? "text-accent" : "text-red-500"}>Open {formatCurrency(openPnL)}</span>
            <span className="text-white">Equity {formatCurrency(equity)}</span>
            <span className="text-white/70">{new Date().toLocaleTimeString()} UTC+5:30</span>
          </div>
        </div>
      </div>
    </ErrorBoundary>
  );

  return (
    <ErrorBoundary onReset={onClose}>
      <div className="flex flex-col h-full bg-[#030303] overflow-hidden">
         {/* Session Frame Toolbar */}
       <SessionToolbar 
         session={session}
         balance={equity}
         currentIndex={currentIndex}
         totalCandles={allCandles.length}
         isPlaying={isPlaying}
         onTogglePlay={() => setIsPlaying(!isPlaying)}
         onStep={handleNextCandle}
         onReset={handleReset}
         onClose={onClose}
         playbackSpeed={playbackSpeed}
         onSetSpeed={setPlaybackSpeed}
         onAddHorizontalLine={addHorizontalLine}
         onToggleIndicator={toggleIndicator}
         activeIndicators={activeIndicators.map(i => i.indicator_type)}
       />

       <div className="flex-1 flex overflow-hidden">
          {/* Main Chart Area */}
          <div className="flex-1 flex flex-col min-w-0 p-4 gap-4">
             <div className="flex-1 relative bg-black/40 border border-white/5 rounded-[2.5rem] overflow-hidden">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-2 bg-black/80 border border-white/10 p-2">
                  {[
                    { tool: null, icon: MousePointer2, label: 'Cursor' },
                    { tool: 'Trend Line', icon: Slash, label: 'Trend line' },
                    { tool: 'Horizontal Line', icon: Minus, label: 'Horizontal line' },
                    { tool: 'Rectangle', icon: Square, label: 'Rectangle' },
                  ].map(item => (
                    <button
                      key={item.label}
                      title={item.label}
                      onClick={() => handleDrawingToolSelect(item.tool)}
                      className={cn(
                        "w-10 h-10 flex items-center justify-center border transition-all",
                        activeDrawingTool === item.tool
                          ? "bg-accent text-black border-accent"
                          : "bg-white/5 text-white/70 border-white/10 hover:text-white hover:bg-white/10"
                      )}
                    >
                      <item.icon className="w-4 h-4" />
                    </button>
                  ))}
                </div>
                <div className="flex-1 w-full" style={{ height: 'calc(100vh - 160px)', minHeight: '500px' }}>
                   <div className="absolute top-6 right-8 z-10 bg-black/70 border border-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white">
                     Candles: {visibleCandles.length} / {allCandles.length} · Drawings: {drawings.length}
                   </div>
                   <ChartView 
                     key={activeIndicators.map(i => `${i.indicator_type}:${i.settings?.period || ''}:${i.settings?.color || ''}`).join('|')}
                     data={visibleCandles as any} 
                     markers={chartMarkers}
                     indicators={getComputedIndicators() as any}
                     drawings={drawings as any}
                     activeDrawingTool={activeDrawingTool}
                     pendingDrawingPoints={pendingDrawingPoints}
                     onChartPointClick={handleChartPointClick}
                     height={600}
                     onChartReady={setChartReady}
                     onChartError={setChartError}
                   />
                </div>

                {chartError && (
                  <div className="absolute bottom-6 left-8 right-8 bg-red-500/10 border border-red-500/30 p-4 text-red-300 text-xs font-bold">
                    <div className="text-red-500 uppercase tracking-widest text-[10px] font-black mb-1">Error Panel</div>
                    {chartError}
                  </div>
                )}

                {drawings.length > 0 && (
                  <div className="absolute right-8 top-20 z-10 w-56 bg-black/75 border border-white/10 p-3 space-y-2">
                    <div className="text-[9px] font-black uppercase tracking-widest text-text-muted">Saved drawings</div>
                    <div className="max-h-40 overflow-y-auto custom-scrollbar space-y-1">
                      {drawings.map((drawing) => (
                        <div key={drawing.id} className="flex items-center justify-between gap-2 bg-white/5 px-3 py-2 text-[10px] font-bold text-white">
                          <span className="truncate">{drawing.type}</span>
                          <button
                            title="Delete drawing"
                            onClick={() => handleDeleteDrawing(drawing.id)}
                            className="text-red-400 hover:text-red-300"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                
                {currentCandle && (
                <div className="absolute top-8 left-8 flex flex-col gap-2 pointer-events-none">
                   <div className="flex items-center gap-3">
                      <span className="text-3xl font-black text-white tabular-nums tracking-tighter">
                         {currentCandle.close.toFixed(5)}
                      </span>
                      <div className={cn(
                        "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter",
                        currentCandle.close >= currentCandle.open
                          ? "bg-accent/10 text-accent border border-accent/20"
                          : "bg-red-500/10 text-red-500 border border-red-500/20"
                      )}>
                         {((currentCandle.close - currentCandle.open) / currentCandle.open * 100).toFixed(3)}%
                      </div>
                   </div>
                   <span className="text-[10px] font-black text-text-muted uppercase tracking-[3px]">
                      {session?.timeframe === 'D1' 
                        ? currentCandle.time 
                        : new Date(Number(currentCandle.time) * 1000).toLocaleString()}
                    </span>
                </div>
                )}
             </div>

             {/* Bottom Panel (Trades History) */}
             <div className="h-64 bg-white/[0.02] border border-white/5 rounded-[2.5rem] overflow-hidden flex flex-col">
                <SessionTradesTable 
                  trades={trades} 
                  onCloseTrade={closeTrade}
                  currentCandle={visibleCandles[visibleCandles.length - 1]}
                />
             </div>
          </div>

          {/* Right Control Panel */}
          <div className="w-96 p-4 flex flex-col gap-4">
             <div className="flex-1 bg-white/[0.02] border border-white/5 rounded-[2.5rem] overflow-hidden p-8 space-y-10">
                <SessionTradingPanel 
                  session={session}
                  balance={balance}
                  onTrade={placeTrade}
                  activeTradesCount={trades.filter(t => t.status === 'open').length}
                  disabled={!chartReady}
                />
                
                {/* Micro Stats */}
                <div className="space-y-6 pt-10 border-t border-white/5">
                   <h5 className="text-[10px] font-black text-white uppercase tracking-[4px]">WORKSPACE DIAGNOSTICS</h5>
                   <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                         <span className="text-[8px] font-black text-text-muted uppercase tracking-widest block">WIN RATE</span>
                         <span className="text-xl font-black text-white tabular-nums">
                            {trades.length > 0 ? (winners.length / trades.length * 100).toFixed(1) : '0.0'}%
                         </span>
                      </div>
                      <div className="space-y-1">
                         <span className="text-[8px] font-black text-text-muted uppercase tracking-widest block">PROFIT FACTOR</span>
                         <span className="text-xl font-black text-white tabular-nums">
                            {profitFactor.toFixed(2)}
                         </span>
                      </div>
                      <div className="space-y-1">
                         <span className="text-[8px] font-black text-text-muted uppercase tracking-widest block">CLOSED P/L</span>
                         <span className={cn(
                           "text-lg font-black tabular-nums",
                           closedPnL >= 0 ? "text-accent" : "text-red-500"
                         )}>
                            {closedPnL >= 0 ? '+' : ''}{formatCurrency(closedPnL)}
                         </span>
                      </div>
                      <div className="space-y-1">
                         <span className="text-[8px] font-black text-text-muted uppercase tracking-widest block">OPEN P/L</span>
                         <span className={cn(
                           "text-lg font-black tabular-nums",
                           openPnL >= 0 ? "text-accent" : "text-red-500"
                         )}>
                            {openPnL >= 0 ? '+' : ''}{formatCurrency(openPnL)}
                         </span>
                      </div>
                      <div className="space-y-1 col-span-2 mt-2 pt-4 border-t border-white/5">
                         <span className="text-[8px] font-black text-text-muted uppercase tracking-widest block">TOTAL EQUITY</span>
                         <span className="text-3xl font-black text-white tabular-nums tracking-tighter">
                            {formatCurrency(equity)}
                         </span>
                      </div>
                   </div>
                </div>
             </div>
          </div>
       </div>
      </div>
    </ErrorBoundary>
  );
}
