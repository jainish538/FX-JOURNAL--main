import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { 
  X, Play, Pause, ChevronRight, RotateCcw, Settings2, Activity, TrendingUp, TrendingDown, 
  Zap, BarChart, Loader2, Calendar, DollarSign, Target, Layout, Maximize2, MousePointer2, 
  Minus, Slash, Square, Trash2, RefreshCw, AlertTriangle, FastForward, Rewind, 
  ChevronLast, ChevronFirst, Trash, Info, CheckCircle2, MoreVertical, Edit2, 
  ArrowUpCircle, ArrowDownCircle, Move, ChevronDown
} from 'lucide-react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from 'recharts';
import { backtestSessionService } from '../../lib/sessionService';
import { supabase } from '../../lib/supabase';
import { cn, formatCurrency } from '../../lib/utils';
import { formatInTimeZone } from 'date-fns-tz';
import { BacktestSession, SessionTrade, Candle, EquitySnapshot, PositionToolState, Drawing } from '../../types';
import ChartView from './ChartView';
import SessionTradingPanel from './SessionTradingPanel';
import IndicatorPanel from './IndicatorPanel';
import SessionIndicatorSettings from './SessionIndicatorSettings';
import { applyIndicator } from '../../lib/indicators';
import { SessionIndicatorOptions, DEFAULT_SESSIONS } from '../../lib/sessionIndicator';
import { FinageService } from '../../services/finageService';
import PositionToolOverlay from './PositionToolOverlay';
import SessionOverlay from './SessionOverlay';
import DrawingEditToolbar from './DrawingEditToolbar';
import { loadM1Candles } from '../../lib/candleLoader';
import { buildTimeframe } from '../../lib/buildTimeframe';

interface WorkspaceLoadProgress {
  stage:       'downloading' | 'parsing' | 'building' | 'ready' | 'db' | 'storage';
  filesTotal?:  number;
  filesDone?:   number;
  currentFile?: string;
  bytesLoaded?: string;
  percent:     number;
  message?:    string;
}
import { CandleLoadingScreen } from '../CandleLoadingScreen';

interface BacktestSessionWorkspaceProps {
  user: any;
  sessionId: string;
  onClose: () => void;
}

interface SessionStats {
  balance: number;
  equity: number;
  totalTrades: number;
  winCount: number;
  lossCount: number;
  winRate: number;
  avgWin: number;
  avgLoss: number;
  bestTrade: number;
  worstTrade: number;
  maxDrawdown: number;
  profitFactor: number;
  avgR: number;
}

const TF_MINUTES: Record<string, number> = {
  'M1': 1, 'M5': 5, 'M15': 15, 'M30': 30,
  'H1': 60, 'H4': 240, 'D1': 1440,
};

function buildCandlesFromM1(m1Candles: Candle[], targetTF: string): Candle[] {
  if (targetTF === 'M1' || !m1Candles.length) return m1Candles;
  const tfMinutes = TF_MINUTES[targetTF];
  if (!tfMinutes) return m1Candles;

  const buckets: Record<string, Candle[]> = {};
  m1Candles.forEach(c => {
    const d = typeof c.time === 'number' ? new Date(c.time * 1000) : new Date(c.time);
    const totalMinutes = d.getUTCHours() * 60 + d.getUTCMinutes();
    const bucketMinute = Math.floor(totalMinutes / tfMinutes) * tfMinutes;
    const bucketDate = new Date(d);
    bucketDate.setUTCHours(Math.floor(bucketMinute / 60));
    bucketDate.setUTCMinutes(bucketMinute % 60);
    bucketDate.setUTCSeconds(0);
    bucketDate.setUTCMilliseconds(0);
    const key = bucketDate.toISOString();
    if (!buckets[key]) buckets[key] = [];
    buckets[key].push(c);
  });

  return Object.entries(buckets)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([time, candles]) => ({
      time: targetTF === 'D1' ? time.split('T')[0] : Math.floor(new Date(time).getTime() / 1000),
      open: Number(candles[0].open),
      high: Math.max(...candles.map(c => Number(c.high))),
      low: Math.min(...candles.map(c => Number(c.low))),
      close: Number(candles[candles.length - 1].close),
      volume: candles.reduce((sum, c) => sum + Number(c.volume || 0), 0)
    }));
}

function isDailyTimeframe(tf: string) {
  return ['D', 'D1', 'DAILY'].includes((tf || '').toUpperCase());
}

function normalizeChartTimeLocal(time: any, useBusinessDay: boolean) {
  if (!time) return null;
  if (useBusinessDay) return String(time).split('T')[0];
  const date = new Date(time);
  return isNaN(date.getTime()) ? null : Math.floor(date.getTime() / 1000);
}

export default function BacktestSessionWorkspace({ user, sessionId, onClose }: BacktestSessionWorkspaceProps) {
  const [session, setSession] = useState<BacktestSession | null>(null);
  const [allCandles, setAllCandles] = useState<Candle[]>([]);
  const [visibleCandles, setVisibleCandles] = useState<Candle[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const currentIndexRef = useRef(0);
  const [currentUnixTime, setCurrentUnixTime] = useState<number | null>(null);
  const currentUnixTimeRef = useRef<number | null>(null);
  const m1CandlesRef = useRef<any[]>([]);
  const playbackRef = useRef<any>(null);
  
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadProgressData, setLoadProgressData] = useState<WorkspaceLoadProgress | null>(null);
  
  const [trades, setTrades] = useState<SessionTrade[]>([]);
  const [equityCurve, setEquityCurve] = useState<EquitySnapshot[]>([]);
  const [balance, setBalance] = useState(0);
  const [quickLotSize, setQuickLotSize] = useState(0.1);
  
  const [activeTab, setActiveTab] = useState<'open' | 'closed' | 'equity'>('open');
  const [showStats, setShowStats] = useState(true);
  const [activeDrawingTool, setActiveDrawingTool] = useState<string | null>(null);
  const [pendingDrawingPoints, setPendingDrawingPoints] = useState<any[]>([]);
  const [drawings, setDrawings] = useState<any[]>([]);
  const [timezone, setTimezone] = useState<string>(typeof window !== 'undefined' ? (window as any).__FX_TIMEZONE__ || 'UTC' : 'UTC');
  const [chartError, setChartError] = useState<string | null>(null);
  const [chartReady, setChartReady] = useState(false);
  const [chartInstance, setChartInstance] = useState<any>(null);
  const [chartSeries, setChartSeries] = useState<any>(null);
  const [chartContainer, setChartContainer] = useState<HTMLElement | null>(null);
  const [symbols, setSymbols] = useState<string[]>([]);
  const [isIndicatorPanelOpen, setIsIndicatorPanelOpen] = useState(false);
  const [isNewsPanelOpen, setIsNewsPanelOpen] = useState(false);
  const [isJournalPanelOpen, setIsJournalPanelOpen] = useState(false);
  const [isOrderPanelOpen, setIsOrderPanelOpen] = useState(false);
  const [isAnalyticsPanelOpen, setIsAnalyticsPanelOpen] = useState(false);
  const [hideToolbar, setHideToolbar] = useState(false);
  const [activeIndicatorNames, setActiveIndicatorNames] = useState<Set<string>>(new Set());
  const indicatorResultsRef = useRef<Map<string, any>>(new Map());
  const activeIndicatorsRef = indicatorResultsRef; 
  const [storedDrawingKey, setStoredDrawingKey] = useState<string>('');
  const [isSessionComplete, setIsSessionComplete] = useState(false);
  
  const allCandlesRef = useRef(allCandles);
  const visibleCandlesRef = useRef(visibleCandles);
  useEffect(() => { allCandlesRef.current = allCandles; }, [allCandles]);
  useEffect(() => { visibleCandlesRef.current = visibleCandles; }, [visibleCandles]);
  const [isSessionSettingsOpen, setIsSessionSettingsOpen] = useState(false);
  const [sessionIndicatorOptions, setSessionIndicatorOptions] = useState<SessionIndicatorOptions>({
    sessions: DEFAULT_SESSIONS,
    utcOffset: 0,
    rangeTransparency: 90,
    showRangeOutline: true,
    showRangeLabel: true,
    showDailyDivider: true,
    showSessionDivider: false
  });

  // Refs for stable playback logic
  const tradesRef = useRef<SessionTrade[]>([]);
  const balanceRef = useRef(0);
  const sessionRef = useRef<BacktestSession | null>(null);

  useEffect(() => { tradesRef.current = trades; }, [trades]);
  useEffect(() => { balanceRef.current = balance; }, [balance]);
  useEffect(() => { sessionRef.current = session; }, [session]);
  useEffect(() => {
    if (session?.id) {
      setStoredDrawingKey(`fx-journal-session-drawings-${session.id}`);
    }
  }, [session?.id]);

  useEffect(() => {
    const updateTimezone = () => setTimezone((window as any).__FX_TIMEZONE__ || 'UTC');
    window.addEventListener('fx-timezone-change', updateTimezone);
    return () => window.removeEventListener('fx-timezone-change', updateTimezone);
  }, []);

  const [isSyncingData, setIsSyncingData] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  const saveSessionProgress = useCallback(async (targetSession?: BacktestSession) => {
    const currentSession = targetSession || sessionRef.current;
    const index = currentIndexRef.current;
    const candles = allCandlesRef.current;
    if (!currentSession || !candles.length || index < 0 || index >= candles.length) return;

    const currentCandle = candles[index];
    const currentTime = String(currentCandle?.time || currentSession.current_candle_time || '');
    const updates: Partial<BacktestSession> = {
      current_candle_index: index,
      current_candle_time: currentTime,
      current_balance: balanceRef.current !== undefined ? balanceRef.current : currentSession.current_balance,
    };

    try {
      await backtestSessionService.updateSession(currentSession.id, updates);
    } catch (err) {
      console.error('Failed to persist session progress:', err);
    }
  }, []);

  useEffect(() => {
    return () => {
      saveSessionProgress();
    };
  }, [saveSessionProgress]);

  const [activePositionTool, setActivePositionTool] = useState<PositionToolState | null>(null);
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);
  const [drawingEditPosition, setDrawingEditPosition] = useState<{ x: number, y: number } | null>(null);
  const currentCandle = visibleCandles[visibleCandles.length - 1];
  const currentPrice = Number(currentCandle?.close || 0);
  const currentCandleTimeLabel = useMemo(() => {
    if (!currentCandle?.time) return '---';
    const timeValue = typeof currentCandle.time === 'number'
      ? new Date(currentCandle.time * 1000)
      : new Date(currentCandle.time);
    if (Number.isNaN(timeValue.getTime())) return String(currentCandle.time);
    return formatInTimeZone(timeValue, timezone, 'MMM d, yyyy HH:mm zzz');
  }, [currentCandle, timezone]);

  const isTradeOpen = useCallback((trade: SessionTrade) => String(trade.status || '').toLowerCase() === 'open', []);
  const isTradeClosed = useCallback((trade: SessionTrade) => String(trade.status || '').toLowerCase() === 'closed' || Boolean(trade.exit_time), []);

  const getOpenTradePnl = useCallback((trade: SessionTrade, price = currentPrice) => {
    if (!price || !trade?.entry_price) return 0;
    const diff = trade.side === 'buy'
      ? price - Number(trade.entry_price)
      : Number(trade.entry_price) - price;
    const spread = Number(sessionRef.current?.spread || 0);
    return (diff - spread) * (Number(trade.quantity || 0) * 100000);
  }, [currentPrice]);

  const stats = useMemo<SessionStats>(() => {
const closed = trades.filter(isTradeClosed);
    const wins = closed.filter(t => (t.profit || 0) > 0);
    const losses = closed.filter(t => (t.profit || 0) < 0);
    
    const winCount = wins.length;
    const lossCount = losses.length;
    const totalTrades = closed.length;
    const winRate = totalTrades > 0 ? (winCount / totalTrades) * 100 : 0;
    
    const totalWins = wins.reduce((acc, t) => acc + (t.profit || 0), 0);
    const totalLosses = Math.abs(losses.reduce((acc, t) => acc + (t.profit || 0), 0));
    
    const avgWin = winCount > 0 ? totalWins / winCount : 0;
    const avgLoss = lossCount > 0 ? totalLosses / lossCount : 0;
    
    const bestTrade = closed.reduce((max, t) => Math.max(max, t.profit || 0), 0);
    const worstTrade = closed.reduce((min, t) => Math.min(min, t.profit || 0), 0);
    
    const profitFactor = totalLosses > 0 ? totalWins / totalLosses : (totalWins > 0 ? 99 : 0);
    const avgR = 0;

    let maxDD = 0;
    let peak = session?.starting_balance || 0;
    equityCurve.forEach(snap => {
      if (snap.balance > peak) peak = snap.balance;
      const dd = peak > 0 ? ((peak - snap.balance) / peak) * 100 : 0;
      if (dd > maxDD) maxDD = dd;
    });

    const openPnL = trades.filter(isTradeOpen).reduce((acc, t) => {
      return acc + getOpenTradePnl(t, Number(currentCandle?.close || 0));
    }, 0);

    return {
      balance,
      equity: balance + openPnL,
      totalTrades,
      winCount,
      lossCount,
      winRate,
      avgWin,
      avgLoss,
      bestTrade,
      worstTrade,
      maxDrawdown: maxDD,
      profitFactor,
      avgR
    };
  }, [trades, balance, equityCurve, visibleCandles, session, currentCandle, getOpenTradePnl]);

  const chartMarkers = useMemo(() => {
    return trades.flatMap(trade => {
      const markers = [];
      const isDaily = isDailyTimeframe(session?.timeframe || '');
      const sideLabel = trade.side === 'sell' ? 'SELL' : 'BUY';
      
      markers.push({
        time: isDaily ? String(trade.entry_time).split('T')[0] : normalizeChartTimeLocal(trade.entry_time, false),
        position: trade.side === 'sell' ? 'aboveBar' as any : 'belowBar' as any,
        color: trade.side === 'sell' ? '#ef4444' : '#10b981',
        shape: trade.side === 'sell' ? 'arrowDown' : 'arrowUp' as any,
        text: `${sideLabel} ${Number(trade.quantity || 0).toFixed(2)}`,
      });

      if (isTradeClosed(trade) && trade.exit_time) {
        const pnlAmount = Number(trade.profit || 0);
        markers.push({
          time: isDaily ? String(trade.exit_time).split('T')[0] : normalizeChartTimeLocal(trade.exit_time, false),
          position: pnlAmount > 0 ? 'aboveBar' as any : 'belowBar' as any,
          color: pnlAmount > 0 ? '#10b981' : '#ef4444',
          shape: pnlAmount > 0 ? 'arrowUp' : 'arrowDown' as any,
          text: 'EXIT',
        });
      }
      return markers;
    }).filter(m => m.time !== null);
  }, [trades, session]);

  useEffect(() => {
    const fetchSessionData = async () => {
      setLoading(true);
      try {
        const sessionData = await backtestSessionService.getSession(sessionId);
        if (!sessionData) throw new Error('Session not found');

        setSession(sessionData);
        setBalance(Number(sessionData.current_balance));
        const savedIndex = Math.max(0, Number(sessionData.current_candle_index || 0));
        
        const normSymbol = sessionData.symbol.toUpperCase().replace("-", "").replace("/", "");
        const normTF = sessionData.timeframe.toUpperCase();

        const isMobile = window.innerWidth < 768;
        const maxMonths = isMobile ? 3 : 120; // 3 months mobile, 10 years desktop
        const sd = new Date(sessionData.start_date);
        let ed = new Date(sessionData.end_date);
        
        if ((ed.getTime() - sd.getTime()) > maxMonths * 30 * 24 * 60 * 60 * 1000) {
          ed = new Date(sd.getTime() + maxMonths * 30 * 24 * 60 * 60 * 1000);
        }

        // Prefer raw M1 candles for replay aggregation
        setLoadProgressData({ stage: 'downloading', filesTotal: 0, filesDone: 0, currentFile: '', bytesLoaded: '0 MB', percent: 0 });
        
        let sourceCandles = [];
        try {
          sourceCandles = await loadM1Candles(
            normSymbol,
            sd.toISOString().split('T')[0],
            ed.toISOString().split('T')[0],
            setLoadProgressData
          ) as unknown as Candle[];
        } catch (err: any) {
          throw new Error(`Failed to load candles: ${err.message}`);
        }

        if (sourceCandles.length === 0) {
          throw new Error(`No candles found for ${normSymbol} between ${sessionData.start_date} and ${sessionData.end_date}`);
        }

        m1CandlesRef.current = sourceCandles;

        // Build candles for the session timeframe
        setLoadProgressData({ stage: 'building', filesTotal: 0, filesDone: 0, currentFile: '', bytesLoaded: '0 MB', percent: 100 });
        let finalCandles: Candle[] = buildTimeframe(sourceCandles as any, normTF) as unknown as Candle[];

        setLoadProgressData({ stage: 'ready', filesTotal: 0, filesDone: 0, currentFile: '', bytesLoaded: '0 MB', percent: 100 });

        if (finalCandles.length > 0) {
          setAllCandles(finalCandles);

          const targetIndex = Math.min(savedIndex, finalCandles.length - 1);
          let visible: Candle[];
          if (targetIndex < 10) {
            visible = finalCandles.slice(0, Math.min(50, finalCandles.length));
          } else {
            const startIndex = Math.max(0, targetIndex - 120);
            visible = finalCandles.slice(startIndex, targetIndex + 1);
          }

          const currentC = finalCandles[targetIndex];
          const startUnix = typeof currentC.time === 'number' ? currentC.time : Math.floor(new Date(currentC.time).getTime() / 1000);

          currentUnixTimeRef.current = startUnix;
          setCurrentUnixTime(startUnix);
          currentIndexRef.current = targetIndex;
          setCurrentIndex(targetIndex);
          setVisibleCandles(visible);

          setTimeout(() => {
            if (chartInstance) chartInstance.timeScale().fitContent();
          }, 100);
        }

        const [tradesData, drawingsData, equityData] = await Promise.all([
          backtestSessionService.getTrades(sessionId),
          backtestSessionService.getDrawings(sessionId),
          backtestSessionService.getEquityCurve(sessionId)
        ]);

        setTrades(tradesData);
        const localDrawingsRaw = (() => {
          try {
            const raw = window.localStorage.getItem(`fx-journal-session-drawings-${sessionId}`);
            return raw ? JSON.parse(raw) : [];
          } catch {
            return [];
          }
        })();

        const loadedDrawings = (drawingsData || []).map((d: any) => ({
          id: d.id,
          type: d.type,
          points: d.points,
          style: d.style,
          text: d.text
        }));

        const savedIds = new Set(loadedDrawings.map(d => d.id));
        const mergedDrawings = [
          ...loadedDrawings,
          ...(Array.isArray(localDrawingsRaw) ? localDrawingsRaw.filter((d: any) => d?.id && !savedIds.has(d.id)) : [])
        ];

        setDrawings(mergedDrawings);
        setEquityCurve(equityData);

      } catch (err: any) {
        console.error('Session load error:', err);
        setChartError(err.message);
      } finally {
        setLoading(false);
      }
    };

    const fetchSymbols = async () => {
      const { data } = await supabase.from('candles').select('symbol');
      const dbSymbols = Array.from(new Set((data || []).map(d => d.symbol)));
      const majors = ['XAUUSD', 'EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'BTCUSD', 'ETHUSD'];
      setSymbols(Array.from(new Set([...dbSymbols, ...majors])).sort());
    };

    fetchSessionData();
    fetchSymbols();
  }, [sessionId]);

  const handleSyncMissingData = async () => {
    if (!session) return;
    setIsSyncingData(true);
    setSyncStatus('Connecting to Finage...');
    try {
      const from = new Date(session.start_date).getTime();
      const to = new Date(session.end_date).getTime();
      const normSymbol = session.symbol.toUpperCase().replace("-", "").replace("/", "");
      const normTimeframe = session.timeframe.toUpperCase();
      
      const candles = await FinageService.fetchHistory('forex', normSymbol, normTimeframe, from, to);
      if (candles.length === 0) throw new Error('No data found for this range.');

      setSyncStatus(`Storing ${candles.length} candles...`);
      const dbCandles = candles.map(c => ({
        user_id: user.id,
        symbol: normSymbol,
        timeframe: normTimeframe,
        market_type: 'forex',
        time: new Date(c.t).toISOString(),
        open: c.o, high: c.h, low: c.l, close: c.c, volume: c.v,
        source: 'finage_auto_sync'
      }));
      
      const { error } = await supabase.from('candles').upsert(dbCandles, { onConflict: 'user_id,symbol,timeframe,time' });
      if (error) throw error;
      
      setSyncStatus('Sync complete!');
      window.location.reload();
    } catch (err: any) {
      setSyncStatus(`Sync failed: ${err.message}`);
      setTimeout(() => setIsSyncingData(false), 3000);
    }
  };

  const handleExitSession = async () => {
    if (playRef.current) {
      clearInterval(playRef.current);
      playRef.current = null;
      setIsPlaying(false);
    }
    await saveSessionProgress();
    onClose();
  };

  const closeTrade = useCallback(async (tradeId: string, exitPrice: number, reason: string = 'MANUAL') => {
    const currentSession = sessionRef.current;
    const currentVisible = visibleCandlesRef.current;
    if (!currentSession || currentVisible.length === 0) return;

    const currentCandle = currentVisible[currentVisible.length - 1];
    const trade = tradesRef.current.find(t => t.id === tradeId);
    if (!trade || String(trade.status || '').toLowerCase() !== 'open') return;

    try {
      const sideFactor = trade.side === 'sell' ? -1 : 1;
      const priceDiff = sideFactor * (exitPrice - trade.entry_price) - (currentSession.spread || 0);
      const profit = priceDiff * (Number(trade.quantity || 0) * 100000);
      const exitTime = typeof currentCandle.time === 'number'
        ? new Date(currentCandle.time * 1000).toISOString()
        : new Date(currentCandle.time).toISOString();

      const updatedTrade = await backtestSessionService.updateTrade(tradeId, {
        status: 'closed',
        exit_time: exitTime,
        exit_price: exitPrice,
        profit,
        return_pct: profit / Math.max(1, Math.abs(trade.entry_price * Number(trade.quantity || 1) * 100000)) * 100,
        notes: `${reason} via playback`,
      });

      setTrades(prev => prev.map(t => t.id === tradeId ? updatedTrade : t));
      const newBalance = balanceRef.current + profit;
      setBalance(prev => {
        const nb = prev + profit;
        return nb;
      });

      if (currentSession) {
        backtestSessionService.updateSession(currentSession.id, {
          current_balance: newBalance,
          current_candle_index: currentIndexRef.current,
          current_candle_time: String(currentVisible[currentVisible.length - 1]?.time || exitTime)
        }).catch(err => console.error('Failed to update session after trade close:', err));
      }
      
      await backtestSessionService.saveEquitySnapshot({
        session_id: currentSession.id, trade_id: tradeId, time: exitTime,
        balance: newBalance, equity: newBalance
      });
      
      setEquityCurve(prev => [...prev, { time: exitTime, balance: newBalance, equity: newBalance } as any]);
    } catch (err) { console.error('Close trade error:', err); }
  }, []);

  const checkTradesClosure = useCallback(async (candle: Candle) => {
    const openTrades = tradesRef.current.filter(isTradeOpen);
    for (const trade of openTrades) {
      const stopLoss = Number(trade.stop_loss ?? NaN);
      const takeProfit = Number(trade.take_profit ?? NaN);
      if (trade.side === 'buy') {
        if (!Number.isNaN(stopLoss) && candle.low <= stopLoss) await closeTrade(trade.id, stopLoss, 'SL HIT');
        else if (!Number.isNaN(takeProfit) && candle.high >= takeProfit) await closeTrade(trade.id, takeProfit, 'TP HIT');
      } else {
        if (!Number.isNaN(stopLoss) && candle.high >= stopLoss) await closeTrade(trade.id, stopLoss, 'SL HIT');
        else if (!Number.isNaN(takeProfit) && candle.low <= takeProfit) await closeTrade(trade.id, takeProfit, 'TP HIT');
      }
    }
  }, [closeTrade, isTradeOpen]);

  useEffect(() => {
    setIsSessionComplete(!loading && allCandles.length > 0 && currentIndex >= allCandles.length - 1);
  }, [loading, allCandles.length, currentIndex]);

  const playbackSpeedRef = useRef(playbackSpeed);
  useEffect(() => { playbackSpeedRef.current = playbackSpeed; }, [playbackSpeed]);


  const handleNextCandle = useCallback(async () => {
    const candles = allCandlesRef.current;
    if (!sessionRef.current || candles.length === 0) return;
    
    const baseIndex = currentIndexRef.current;
    if (baseIndex < candles.length - 1) {
      const nextIndex = baseIndex + 1;
      const nextCandle = candles[nextIndex];
      const nextUnix = typeof nextCandle.time === 'number' ? nextCandle.time : Math.floor(new Date(nextCandle.time).getTime() / 1000);
      
      currentIndexRef.current = nextIndex;
      setCurrentIndex(nextIndex);
      currentUnixTimeRef.current = nextUnix;
      setCurrentUnixTime(nextUnix);
      
      setVisibleCandles(prev => {
        const next = [...prev, nextCandle];
        visibleCandlesRef.current = next;
        return next;
      });
      
      await checkTradesClosure(nextCandle);
      if (sessionRef.current) {
        backtestSessionService.updateSession(sessionRef.current.id, {
          current_candle_index: nextIndex,
          current_candle_time: String(nextCandle.time),
        }).catch(err => console.error('Failed to update session during playback:', err));
      }
    } else {
      setIsPlaying(false);
      setIsSessionComplete(true);
    }
  }, [checkTradesClosure]);

  // Sync index to database ONLY when playback stops or periodically, not every tick
  useEffect(() => {
    if (!isPlaying && session && currentIndex !== 0) {
      const currentC = allCandlesRef.current[currentIndex];
      if (currentC) {
        backtestSessionService.updateSession(session.id, { 
          current_candle_index: currentIndex, 
          current_candle_time: String(currentC.time) 
        });
      }
    }
  }, [isPlaying, session, currentIndex]);

  const playRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (isPlaying) {
      if (playRef.current) clearInterval(playRef.current);
      playRef.current = setInterval(() => {
        handleNextCandle();
      }, 1000 / playbackSpeedRef.current);
    } else {
      if (playRef.current) clearInterval(playRef.current);
      playRef.current = null;
    }
    return () => { if (playRef.current) clearInterval(playRef.current); };
  }, [isPlaying, handleNextCandle]);

  useEffect(() => {
    if (!chartInstance || visibleCandles.length === 0 || activeIndicatorNames.size === 0) return;
    
    // Refresh all active indicators when new candles arrive
    activeIndicatorNames.forEach(name => {
      // Remove old series first to avoid duplicates
      const oldResult = indicatorResultsRef.current.get(name);
      if (oldResult) oldResult.remove();

      const result = applyIndicator(chartInstance, visibleCandles as any, name, name === 'Session Range' ? sessionIndicatorOptions : {});
      if (result) indicatorResultsRef.current.set(name, result);
    });
  }, [visibleCandles, activeIndicatorNames, chartInstance, sessionIndicatorOptions]);

  const executeTrade = useCallback(async (params: any) => {
    const currentSession = sessionRef.current;
    if (!currentSession) {
      setChartError('Trade execution failed: session is not loaded yet.');
      return;
    }
    
    const currentData = visibleCandlesRef.current;
    if (currentData.length === 0) {
      setChartError('Trade execution failed: no candles are visible.');
      return;
    }

    try {
      if (!user?.id) throw new Error('User session is missing.');
      const currentCandle = currentData[currentData.length - 1];
      const direction: 'BUY' | 'SELL' = String(params.direction || '').toUpperCase() === 'SELL' ? 'SELL' : 'BUY';
      const entryPrice = Number(params.entryPrice || currentCandle.close);
      const lotSize = Math.max(0.01, Number(params.lotSize || 0.1));
      const stopLoss = params.stopLoss !== undefined && params.stopLoss !== null ? Number(params.stopLoss) : null;
      const takeProfit = params.takeProfit !== undefined && params.takeProfit !== null ? Number(params.takeProfit) : null;

      const isLong = direction === 'BUY';
      if (stopLoss !== null && stopLoss === entryPrice) throw new Error('Stop loss cannot equal entry price.');
      if (takeProfit !== null && takeProfit === entryPrice) throw new Error('Take profit cannot equal entry price.');
      if (stopLoss !== null && isLong && stopLoss >= entryPrice) throw new Error('Stop loss must be below entry for BUY trades.');
      if (stopLoss !== null && !isLong && stopLoss <= entryPrice) throw new Error('Stop loss must be above entry for SELL trades.');
      if (takeProfit !== null && isLong && takeProfit <= entryPrice) throw new Error('Take profit must be above entry for BUY trades.');
      if (takeProfit !== null && !isLong && takeProfit >= entryPrice) throw new Error('Take profit must be below entry for SELL trades.');
      if (stopLoss !== null && takeProfit !== null && stopLoss === takeProfit) throw new Error('Stop loss and take profit cannot be the same price.');

      const defaultSL = isLong ? entryPrice * 0.998 : entryPrice * 1.002;
      const defaultTP = isLong ? entryPrice * 1.003 : entryPrice * 0.997;
      const finalSL = stopLoss ?? parseFloat(defaultSL.toFixed(5));
      const finalTP = takeProfit ?? parseFloat(defaultTP.toFixed(5));

      const tradeData = {
        session_id: currentSession.id,
        user_id: user.id,
        symbol: currentSession.symbol,
        side: direction.toLowerCase() as 'buy' | 'sell',
        status: 'open',
        entry_time: typeof currentCandle.time === 'number' 
          ? new Date(currentCandle.time * 1000).toISOString()
          : new Date(currentCandle.time).toISOString(),
        entry_price: entryPrice,
        quantity: lotSize,
        stop_loss: finalSL,
        take_profit: finalTP,
        commission: 0,
        profit: 0,
        return_pct: 0,
        notes: ''
      };

      const newTrade = await backtestSessionService.createTrade(tradeData);
      setTrades(prev => [...prev, newTrade]);

      if (chartSeries) {
        chartSeries.createPriceLine({
          price: entryPrice,
          color: direction === 'BUY' ? '#26a69a' : '#ef5350',
          lineWidth: 2,
          lineStyle: 0,
          axisLabelVisible: true,
          title: `${direction} @ ${entryPrice.toFixed(5)}`,
        });
      }

      setChartError(null);
    } catch (err: any) { 
      console.error("Trade execution failed:", err);
      setChartError(`Trade execution failed: ${err.message}`);
    }
  }, [user?.id, chartSeries]);

  const handleChartPointClick = async (point: { time: any; price: number; direction?: 'BUY' | 'SELL' }) => {
    if (!session) return;
    
    // If no drawing tool, it might be a context menu execution or a position tool update
    if (!activeDrawingTool) {
      // If we don't have an active tool but clicked via context menu (time is null), 
      // we can trigger a Quick Trade or Position Tool
      if (point.time === null && point.direction) {
        const isLong = point.direction === 'BUY';
        setActivePositionTool({
          id: 'planning', type: isLong ? 'LONG' : 'SHORT',
          entryPrice: point.price, entryTime: currentCandle?.time || 0,
          tpPrice: isLong ? point.price * 1.02 : point.price * 0.98,
          slPrice: isLong ? point.price * 0.99 : point.price * 1.01,
          lotSize: 0.1, isActive: true
        });
      }
      return;
    }
    if (activeDrawingTool === 'Long Position' || activeDrawingTool === 'Short Position') {
      const isLong = activeDrawingTool === 'Long Position';
      setActivePositionTool({
        id: 'planning', type: isLong ? 'LONG' : 'SHORT',
        entryPrice: point.price, entryTime: point.time || (currentCandle?.time || 0),
        tpPrice: isLong ? point.price * 1.02 : point.price * 0.98,
        slPrice: isLong ? point.price * 0.99 : point.price * 1.01,
        lotSize: 0.1, isActive: true
      });
      setActiveDrawingTool(null);
      return;
    }

    const nextPoints = [...pendingDrawingPoints, point];
    const required = activeDrawingTool === 'Horizontal Line' ? 1 : 2;
    if (nextPoints.length < required) { setPendingDrawingPoints(nextPoints); return; }

    try {
      const newDrawing = await backtestSessionService.saveDrawing({
        session_id: session.id, user_id: user.id, type: activeDrawingTool,
        points: nextPoints, style: { color: '#f8fafc', lineWidth: 1 }, text: undefined
      });
      setDrawings(prev => [...prev, { id: newDrawing.id, type: newDrawing.type, points: newDrawing.points, style: newDrawing.style, text: newDrawing.text }]);
      setPendingDrawingPoints([]);
      setActiveDrawingTool(null);
    } catch (err) { console.error(err); }
  };

  const handleDeleteDrawing = async (id: string) => {
    try {
      await backtestSessionService.deleteDrawing(id);
      setDrawings(prev => prev.filter(d => d.id !== id));
    } catch (err) {
      console.error("Failed to delete drawing:", err);
    }
  };

  useEffect(() => {
    if (!storedDrawingKey) return;
    try {
      window.localStorage.setItem(storedDrawingKey, JSON.stringify(drawings));
    } catch {
      // ignore storage write failures
    }
  }, [drawings, storedDrawingKey]);

  const handleUpdateDrawing = useCallback((id: string, updates: any) => {
    const currentDrawing = drawings.find(d => d.id === id);
    if (!currentDrawing) return;
    const nextDrawing = { ...currentDrawing, ...updates };

    setDrawings(prev => prev.map(d => d.id === id ? nextDrawing : d));
      backtestSessionService.updateDrawing(id, {
        points: nextDrawing.points,
        style: nextDrawing.style,
        text: nextDrawing.text
      }).catch(err => console.error('Failed to update drawing:', err));
  }, [drawings]);

  const handleToggleIndicator = useCallback((name: string) => {
    setActiveIndicatorNames(prev => {
      const next = new Set(prev);
      if (next.has(name)) {
        next.delete(name);
        const oldResult = indicatorResultsRef.current.get(name);
        if (oldResult) {
          oldResult.remove();
          indicatorResultsRef.current.delete(name);
        }
      } else {
        next.add(name);
      }
      return next;
    });
  }, []);

  const updateTrade = useCallback(async (tradeId: string, updates: Partial<SessionTrade>) => {
    try {
      const currentTrade = tradesRef.current.find(t => t.id === tradeId);
      if (currentTrade) {
        const isLong = currentTrade.side === 'buy';
        const entryPrice = Number(currentTrade.entry_price);
        const newSL = updates.stop_loss !== undefined ? updates.stop_loss : currentTrade.stop_loss;
        const newTP = updates.take_profit !== undefined ? updates.take_profit : currentTrade.take_profit;
        if (newSL !== null && newSL !== undefined) {
          if (newSL === entryPrice) throw new Error('Stop loss cannot equal entry price.');
          if (isLong && newSL >= entryPrice) throw new Error('For BUY trades, stop loss must be below entry.');
          if (!isLong && newSL <= entryPrice) throw new Error('For SELL trades, stop loss must be above entry.');
        }
        if (newTP !== null && newTP !== undefined) {
          if (newTP === entryPrice) throw new Error('Take profit cannot equal entry price.');
          if (isLong && newTP <= entryPrice) throw new Error('For BUY trades, take profit must be above entry.');
          if (!isLong && newTP >= entryPrice) throw new Error('For SELL trades, take profit must be below entry.');
        }
        if (newSL !== null && newSL !== undefined && newTP !== null && newTP !== undefined && newSL === newTP) {
          throw new Error('Stop loss and take profit cannot be the same price.');
        }
      }
      const updated = await backtestSessionService.updateTrade(tradeId, updates);
      setTrades(prev => prev.map(t => t.id === tradeId ? updated : t));
      return updated;
    } catch (err: any) {
      console.error('Failed to update trade:', err);
      setChartError(`Trade update failed: ${err.message}`);
      return null;
    }
  }, []);

  const handleTimeframeChange = useCallback(async (newTF: string) => {
    if (!session || newTF === session.timeframe) return;
    try {
      await new Promise(resolve => setTimeout(resolve, 10)); // allow UI to reflect button press
      let nextCandles: Candle[] = [];
      const currentUnix = currentUnixTimeRef.current;
      
      if (m1CandlesRef.current.length > 0) {
        nextCandles = buildTimeframe(m1CandlesRef.current as any, newTF) as unknown as Candle[];
      }

      if (nextCandles.length > 0) {
        setAllCandles(nextCandles);
        
        // Find correct index based on current global Unix time
        let safeIndex = 0;
        if (currentUnix) {
          const foundIndex = nextCandles.findIndex(c => {
            const t = typeof c.time === 'number' ? c.time : Math.floor(new Date(c.time).getTime() / 1000);
            return t >= currentUnix;
          });
          safeIndex = foundIndex === -1 ? nextCandles.length - 1 : foundIndex;
        }
        
        const safeTime = nextCandles[safeIndex].time;
        const safeUnix = typeof safeTime === 'number'
          ? safeTime
          : Math.floor(new Date(safeTime).getTime() / 1000);

        currentIndexRef.current = safeIndex;
        setCurrentIndex(safeIndex);
        currentUnixTimeRef.current = safeUnix;
        setCurrentUnixTime(safeUnix);
        setVisibleCandles(nextCandles.slice(0, safeIndex + 1));
        setSession(prev => prev ? { ...prev, timeframe: newTF } : null);
      }
    } catch (err) {
      console.error("TF change error:", err);
    }
  }, [session]);

  if (loading) {
    if (loadProgressData) return <CandleLoadingScreen progress={loadProgressData} symbol={session?.symbol?.toUpperCase()} />;
    return <div className="fixed inset-0 z-[9999] bg-[#0a0a0f] flex items-center justify-center text-white">Loading session...</div>;
  }
  if (!session) return null;

  return (
    <div className="fixed inset-0 z-[9999] h-screen w-screen bg-[#050505] text-white overflow-hidden flex flex-col font-mono">
      {/* FX Journal top navbar */}
      <div className="h-[64px] shrink-0 bg-[#0a0a0b] border-b border-white/10 flex items-center justify-between px-4 gap-4">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-md bg-white text-black flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-black uppercase tracking-[0.18em]">{session.symbol} / {session.name || 'FX Journal replay'}</span>
              <span className="text-[9px] text-white/30 uppercase font-black">{session.timeframe} • BACKTEST</span>
            </div>
          </div>
          <div className="h-8 w-px bg-white/5" />
          <div className="flex items-center gap-2">
             {Object.keys(TF_MINUTES).map(tf => (
               <button
                 key={tf}
                 onClick={() => handleTimeframeChange(tf)}
                 className={cn(
                   "px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all",
                   session.timeframe === tf ? "bg-white text-black" : "bg-white/5 text-white/40 hover:bg-white/10 hover:text-white"
                 )}
               >
                 {tf}
               </button>
             ))}
          </div>
          <div className="h-8 w-px bg-white/5" />
          <div className="flex items-center gap-2">
             <button onClick={() => setIsIndicatorPanelOpen(!isIndicatorPanelOpen)} className={cn("h-9 px-4 rounded-md text-[10px] font-black uppercase tracking-wider flex items-center gap-2 transition-all", isIndicatorPanelOpen ? "bg-white text-black" : "bg-white/5 text-white/60 hover:bg-white/10")}>
               <Zap className="w-3.5 h-3.5" /> INDICATORS
             </button>
             <button onClick={() => setShowStats(!showStats)} className={cn("h-9 px-4 rounded-md text-[10px] font-black uppercase tracking-wider flex items-center gap-2 transition-all", showStats ? "bg-white text-black" : "bg-white/5 text-white/60 hover:bg-white/10")}>
               <BarChart className="w-3.5 h-3.5" /> STATS
             </button>
          </div>
        </div>
      </div>

      {!hideToolbar && (
        <>
          <div className="flex items-center bg-black/40 border border-white/5 rounded-2xl px-4 py-1 gap-4">
            <button onClick={() => setIsPlaying(!isPlaying)} className={cn("w-10 h-10 rounded-full flex items-center justify-center transition-all", isPlaying ? "bg-red-500/20 text-red-300" : "bg-white text-black hover:bg-zinc-200")}>
              {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current translate-x-0.5" />}
            </button>
            <button onClick={handleNextCandle} className="p-2 text-white/40 hover:text-white transition-colors"><ChevronRight className="w-4 h-4" /></button>
            <div className="flex items-center gap-2">
              {[1, 5, 10].map(s => (
                <button key={s} onClick={() => setPlaybackSpeed(s)} className={cn("w-8 h-8 rounded-lg text-[9px] font-black", playbackSpeed === s ? "bg-accent text-black" : "text-white/40 hover:bg-white/5")}>{s}x</button>
              ))}
            </div>
            <div className="flex items-center gap-3 px-2 border-l border-white/10">
               <Calendar className="w-3.5 h-3.5 text-white/30" />
               <span className="text-[10px] font-black text-white/70 uppercase tracking-widest">{currentCandleTimeLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button className="h-9 px-3 bg-white/5 hover:bg-white/10 text-white/70 rounded-xl text-[10px] font-black uppercase">Go to</button>
            <button onClick={() => setIsOrderPanelOpen(true)} className="h-9 px-3 bg-white text-black rounded-md text-[10px] font-black uppercase">Place Order</button>
            <button onClick={() => setIsNewsPanelOpen(true)} className="h-9 px-3 bg-white/5 hover:bg-white/10 text-white/70 rounded-xl text-[10px] font-black uppercase">News</button>
            <button onClick={() => setIsJournalPanelOpen(true)} className="h-9 px-3 bg-white/5 hover:bg-white/10 text-white/70 rounded-xl text-[10px] font-black uppercase">Journal</button>
            <button onClick={handleExitSession} className="h-9 px-4 bg-red-500/10 hover:bg-red-500/20 text-red-300 rounded-md text-[10px] font-black uppercase border border-red-500/20 flex items-center gap-2">
              <X className="w-4 h-4" /> EXIT
            </button>
          </div>
        </>
      )}

      <div className="h-0 shrink-0 overflow-hidden border-b border-white/0 flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <span className="text-white/40">⌕</span>
          <span className="text-[11px] font-black">{session.symbol}</span>
          <button className="w-7 h-7 rounded bg-white/5 text-accent">+</button>
          {Object.keys(TF_MINUTES).map(tf => (
            <button key={tf} onClick={() => handleTimeframeChange(tf)} className={cn("px-2 py-1 rounded text-[10px] font-black", session.timeframe === tf ? "bg-white/15 text-white" : "text-white/40 hover:text-white")}>
              {tf}
            </button>
          ))}
          <span className="px-2 py-1 bg-white/5 rounded text-[10px] font-black">30</span>
          <button onClick={() => setIsIndicatorPanelOpen(true)} className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded text-[10px] font-black">Indicators</button>
          <button onClick={() => setHideToolbar(prev => !prev)} className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded text-[10px] font-black">{hideToolbar ? 'Show Navbar' : 'Hide Navbar'}</button>
          <button className="px-2 py-1.5 bg-white/5 hover:bg-white/10 rounded text-[10px] font-black">↺</button>
        </div>
        <select className="bg-white/5 border border-white/10 rounded px-3 py-1.5 text-[11px] font-black text-white">
          <option>Silver Bullet</option>
          <option>ICT</option>
        </select>
      </div>

      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Toolbar */}
        <div className="w-[56px] shrink-0 bg-[#080809] border-r border-white/10 flex flex-col items-center py-6 gap-3">
          {[
            { id: null, icon: MousePointer2, label: 'Cursor' },
            { id: 'Trend Line', icon: Slash, label: 'Trendline' },
            { id: 'Horizontal Line', icon: Minus, label: 'H-Line' },
            { id: 'Rectangle', icon: Square, label: 'Rect' },
            { id: 'Long Position', icon: TrendingUp, label: 'Long' },
            { id: 'Short Position', icon: TrendingDown, label: 'Short' },
          ].map(item => (
            <button
              key={item.label}
              title={item.label}
              onClick={() => {
                setPendingDrawingPoints([]);
                setActiveDrawingTool(activeDrawingTool === item.id ? null : item.id);
              }}
              className={cn("w-10 h-10 rounded-md flex items-center justify-center transition-all group relative", activeDrawingTool === item.id ? "bg-white text-black" : "text-white/35 hover:bg-white/10 hover:text-white")}
            >
              <item.icon className="w-5 h-5" />
            </button>
          ))}
          <button title="Delete last drawing" onClick={() => drawings.length > 0 && handleDeleteDrawing(drawings[drawings.length-1].id)} className="w-10 h-10 rounded-md flex items-center justify-center text-white/35 hover:bg-white/10 hover:text-red-300 transition-all mt-auto"><Trash className="w-5 h-5" /></button>
        </div>

        {/* Main Chart Area */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#050505] relative">
          <ChartView 
            data={visibleCandles as any}
            equityCurve={equityCurve as any}
            drawings={drawings}
            markers={chartMarkers}
            activeDrawingTool={activeDrawingTool}
            pendingDrawingPoints={pendingDrawingPoints}
            onChartPointClick={handleChartPointClick}
            onChartReady={setChartReady}
            onChartInstance={(chart, series, container) => { 
              setChartInstance(chart); 
              setChartSeries(series);
              setChartContainer(container);
            }}
            onChartError={setChartError}
            selectedDrawingId={selectedDrawingId}
            onSelectDrawing={(id, pos) => { setSelectedDrawingId(id); setDrawingEditPosition(pos); }}
            onUpdateDrawingPoints={(id, points) => handleUpdateDrawing(id, { points })}
            activeTrades={trades.filter(isTradeOpen)}
            onCloseTrade={(id) => closeTrade(id, currentCandle?.close || 0, 'MANUAL')}
            onUpdateTrade={(tradeId, updates) => updateTrade(tradeId, updates)}
          />

          {chartError && (
            <div className="absolute left-20 top-5 z-50 max-w-xl rounded-md border border-red-500/30 bg-red-500/10 px-4 py-3 text-[11px] font-bold text-red-100 shadow-2xl">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
                <div className="leading-relaxed">{chartError}</div>
                <button onClick={() => setChartError(null)} className="ml-2 text-red-100/50 hover:text-white">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          <div className="absolute left-0 right-0 bottom-0 z-40 h-12 bg-[#0a0a0b]/95 backdrop-blur border-t border-white/10 flex items-center justify-between px-4 pointer-events-auto">
            <div className="flex items-center gap-2">
              <button className="h-8 w-8 rounded bg-white/5 text-white/60">🔇</button>
              <button onClick={() => executeTrade({ direction: 'BUY', type: 'MARKET', lotSize: quickLotSize, riskPercent: 1, entryPrice: currentCandle?.close || 0, stopLoss: null, takeProfit: null })} className="h-8 px-4 rounded bg-emerald-500 text-black text-[10px] font-black uppercase">Buy</button>
              <button onClick={() => executeTrade({ direction: 'SELL', type: 'MARKET', lotSize: quickLotSize, riskPercent: 1, entryPrice: currentCandle?.close || 0, stopLoss: null, takeProfit: null })} className="h-8 px-4 rounded bg-red-500 text-white text-[10px] font-black uppercase">Sell</button>
              <input type="number" step="0.01" value={quickLotSize} onChange={(e) => setQuickLotSize(Number(e.target.value) || 0.01)} className="h-8 w-24 rounded bg-white/5 border border-white/10 px-3 text-[11px] font-black text-white outline-none" />
              <button className="h-8 w-8 rounded bg-white/5 text-white/60">⋯</button>
            </div>
            <div className="flex items-center gap-5 text-[11px] font-black">
              <button onClick={() => setIsAnalyticsPanelOpen(true)} className="h-8 px-3 rounded bg-white/5 hover:bg-white/10 text-white/70 uppercase">Analytics</button>
              <span>Account Balance: {formatCurrency(balance)}</span>
              <span className="text-emerald-300">Realized PnL: {formatCurrency(balance - Number(session.starting_balance || 0))}</span>
              <span className="text-sky-300">Unrealized PnL: {formatCurrency(stats.equity - balance)}</span>
              <button className="h-8 w-8 rounded bg-white/5 text-white/60">↕</button>
            </div>
          </div>

          {chartInstance && chartReady && (
            <div className="absolute inset-0 pointer-events-none">
              {chartSeries && session && activeIndicatorNames.has('Session Range') && (
                <SessionOverlay chart={chartInstance} series={chartSeries} candles={allCandles} options={sessionIndicatorOptions} timeframe={session.timeframe} />
              )}
              {isSessionComplete && (
                <div className="absolute inset-x-6 top-6 z-50 rounded-3xl border border-accent/30 bg-black/70 p-4 text-sm text-white shadow-2xl backdrop-blur-xl">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="text-[11px] font-black uppercase tracking-[0.3em] text-accent/80">Session Complete</div>
                      <div className="mt-2 text-[13px] font-black">Replay reached the last candle.</div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => setIsAnalyticsPanelOpen(true)} className="rounded-full bg-accent px-4 py-2 text-[11px] font-black uppercase text-black hover:bg-accent/90 transition-all">Open Analytics</button>
                      <button onClick={() => onClose()} className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-[11px] font-black uppercase text-white hover:bg-white/10 transition-all">Leave Session</button>
                    </div>
                  </div>
                </div>
              )}
              {activePositionTool && chartSeries && chartContainer && (
                <PositionToolOverlay 
                  tool={activePositionTool} chart={chartInstance} series={chartSeries} container={chartContainer as HTMLDivElement} accountBalance={balance} currentPrice={currentCandle?.close || 0}
                  onUpdate={(updates) => setActivePositionTool(prev => prev ? { ...prev, ...updates } : null)}
                  onExecute={(tool) => { executeTrade({ direction: tool.type === 'LONG' ? 'BUY' : 'SELL', type: 'MARKET', lotSize: tool.lotSize, riskPercent: 1, entryPrice: tool.entryPrice, stopLoss: tool.slPrice, takeProfit: tool.tpPrice }); setActivePositionTool(null); }}
                  onClose={() => setActivePositionTool(null)}
                />
              )}
              {selectedDrawingId && drawingEditPosition && (
                <DrawingEditToolbar 
                  drawing={drawings.find(d => d.id === selectedDrawingId)} position={drawingEditPosition} onDelete={() => handleDeleteDrawing(selectedDrawingId!)}
                  onUpdate={(updates) => handleUpdateDrawing(selectedDrawingId!, updates)}
                  onDeselect={() => setSelectedDrawingId(null)}
                />
              )}
            </div>
          )}

          {/* Stats Overlay */}
          {showStats && (
            <div className="absolute top-6 right-6 z-40 w-[260px] bg-[#0a0a0b]/90 backdrop-blur-xl border border-white/10 rounded-lg p-5 shadow-2xl">
              <div className="flex items-center justify-between mb-4"><span className="text-[10px] font-black uppercase text-white/40">Core Stats</span><button onClick={() => setShowStats(false)}><X className="w-3.5 h-3.5 text-white/20" /></button></div>
              <div className="space-y-4">
                 <div className="p-4 bg-white/5 rounded-2xl"><div className="text-[8px] font-black text-white/30 uppercase mb-1">Equity</div><div className="text-xl font-black">{formatCurrency(stats.equity)}</div></div>
                 <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 bg-white/5 rounded-xl"><div className="text-[7px] font-black text-white/30 uppercase">Win Rate</div><div className="text-xs font-black text-accent">{stats.winRate.toFixed(1)}%</div></div>
                    <div className="p-3 bg-white/5 rounded-xl"><div className="text-[7px] font-black text-white/30 uppercase">Profit Factor</div><div className="text-xs font-black">{stats.profitFactor.toFixed(2)}</div></div>
                 </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar */}
        <div className="w-[340px] shrink-0 bg-[#080809] border-l border-white/10 flex flex-col p-5 space-y-6 overflow-y-auto custom-scrollbar">
          <SessionTradingPanel balance={balance} currentPrice={currentCandle?.close || 0} symbol={session.symbol} onExecute={executeTrade} riskPerTradePct={session.risk_per_trade_pct} />
          
          <div className="flex-1 flex flex-col gap-4 overflow-hidden">
             <div className="flex border-b border-white/5"><button onClick={() => setActiveTab('open')} className={cn("flex-1 py-3 text-[9px] font-black uppercase tracking-widest transition-all", activeTab === 'open' ? "text-accent border-b-2 border-accent" : "text-white/30")}>Open</button><button onClick={() => setActiveTab('closed')} className={cn("flex-1 py-3 text-[9px] font-black uppercase tracking-widest transition-all", activeTab === 'closed' ? "text-accent border-b-2 border-accent" : "text-white/30")}>History</button></div>
             <div className="flex-1 overflow-auto custom-scrollbar pt-4">
                {activeTab === 'open' ? (
                  <div className="space-y-4">
                    {trades.filter(isTradeOpen).map(t => (
                      <div key={t.id} className="p-4 bg-white/[0.02] border border-white/5 rounded-2xl flex flex-col gap-2">
                        <div className="flex justify-between items-center"><span className={cn("px-2 py-0.5 rounded text-[8px] font-black uppercase", t.side === 'buy' ? "bg-accent/20 text-accent" : "bg-red-500/20 text-red-500")}>{t.side?.toUpperCase()}</span><span className={cn("text-xs font-black", getOpenTradePnl(t) >= 0 ? "text-accent" : "text-red-500")}>{formatCurrency(getOpenTradePnl(t))}</span></div>
                        <div className="grid grid-cols-2 gap-2 text-[9px] font-bold text-white/35">
                          <span>Entry {Number(t.entry_price).toFixed(5)}</span>
                          <span className="text-right">Now {currentPrice.toFixed(5)}</span>
                        </div>
                        <button onClick={() => closeTrade(t.id, currentCandle.close)} className="w-full py-2 bg-red-500/10 text-red-500 rounded-lg text-[8px] font-black uppercase tracking-widest hover:bg-red-500 hover:text-white transition-all">Close Position</button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {trades.filter(isTradeClosed).reverse().slice(0, 10).map(t => (
                      <div key={t.id} className="flex items-center justify-between p-3 border-b border-white/5">
                        <span className="text-[8px] font-black text-white/30 uppercase">{t.id.slice(0,4)}</span>
                        <span className={cn("text-[10px] font-black", (t.profit || 0) >= 0 ? "text-accent" : "text-red-500")}>{formatCurrency(t.profit || 0)}</span>
                      </div>
                    ))}
                  </div>
                )}
             </div>
          </div>
        </div>
      </div>

      {isNewsPanelOpen && (
        <div className="fixed right-6 top-28 z-[10001] w-[380px] bg-[#11151d] border border-white/10 rounded-2xl shadow-2xl p-5">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-sm font-black uppercase tracking-widest">Economic Calendar</h3>
            <button onClick={() => setIsNewsPanelOpen(false)}><X className="w-4 h-4 text-white/50" /></button>
          </div>
          <div className="space-y-3 text-[11px] font-bold">
            <div className="flex justify-between text-white/50"><span>Show on chart: Past ○ Future ●</span><span>High ● Med ○ Low ○</span></div>
            <div className="text-white font-black pt-2">Monday, March 3, 2025</div>
            {[
              ['10:00 AM', 'ISM Manufacturing PMI', 'A:-- P:50.9 F:50.5', '🔴 US'],
              ['05:00 AM', 'Core Harmonized CPI MoM', 'A:-- P:-0.9 F:', '🔴 EU'],
              ['08:30 AM', 'Construction Spending MoM', 'A:-- P:0.5 F:0.2', '🟠 US'],
            ].map(row => (
              <div key={row[1]} className="grid grid-cols-[70px_1fr_auto] gap-3 p-3 bg-white/[0.03] rounded border border-white/5">
                <span className="text-white/40">{row[0]}</span>
                <span>{row[1]} <span className="block text-white/35">{row[2]}</span></span>
                <span>{row[3]}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {isOrderPanelOpen && (
        <div className="fixed right-[370px] top-32 z-[10001] w-[360px] bg-[#11151d] border border-white/10 rounded-2xl shadow-2xl p-5">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-sm font-black uppercase tracking-widest">Place Order</h3>
            <button onClick={() => setIsOrderPanelOpen(false)}><X className="w-4 h-4 text-white/50" /></button>
          </div>
          <div className="grid grid-cols-2 gap-3 text-[10px] font-black uppercase text-white/50">
            <label>Stop Loss<input className="mt-1 w-full bg-black/30 border border-white/10 rounded p-3 text-white" defaultValue={(Number(currentCandle?.close || 1) * 0.998).toFixed(5)} /></label>
            <label>Stop Loss in pips<input className="mt-1 w-full bg-black/30 border border-white/10 rounded p-3 text-white" defaultValue="17.9" /></label>
            <label>Take Profit<input className="mt-1 w-full bg-black/30 border border-white/10 rounded p-3 text-white" defaultValue={(Number(currentCandle?.close || 1) * 1.003).toFixed(5)} /></label>
            <label>Take Profit in pips<input className="mt-1 w-full bg-black/30 border border-white/10 rounded p-3 text-white" defaultValue="30.2" /></label>
            <button className="col-span-2 py-3 bg-white/5 rounded text-white">Add Partial +</button>
            <label className="col-span-2 flex items-center gap-2 text-white/70"><input type="checkbox" /> Auto Break-even</label>
            <label className="col-span-2">Tags<input className="mt-1 w-full bg-black/30 border border-white/10 rounded p-3 text-white" placeholder="Select tags" /></label>
          </div>
          <div className="flex justify-end gap-2 mt-5">
            <button onClick={() => setIsOrderPanelOpen(false)} className="px-4 py-2 bg-white/5 rounded text-[10px] font-black">Discard</button>
            <button
              onClick={() => {
                executeTrade({
                  direction: 'BUY',
                  type: 'MARKET',
                  lotSize: quickLotSize,
                  riskPercent: session.risk_per_trade_pct || 1,
                  entryPrice: currentCandle?.close || 0,
                  stopLoss: Number(currentCandle?.close || 0) * 0.998,
                  takeProfit: Number(currentCandle?.close || 0) * 1.003,
                });
                setIsOrderPanelOpen(false);
              }}
              className="px-4 py-2 bg-white/10 rounded text-[10px] font-black"
            >
              Place Buy
            </button>
            <button
              onClick={() => {
                executeTrade({
                  direction: 'SELL',
                  type: 'MARKET',
                  lotSize: quickLotSize,
                  riskPercent: session.risk_per_trade_pct || 1,
                  entryPrice: currentCandle?.close || 0,
                  stopLoss: Number(currentCandle?.close || 0) * 1.002,
                  takeProfit: Number(currentCandle?.close || 0) * 0.997,
                });
                setIsOrderPanelOpen(false);
                setIsJournalPanelOpen(true);
              }}
              className="px-4 py-2 bg-white text-black rounded text-[10px] font-black"
            >
              Sell & Journal
            </button>
          </div>
        </div>
      )}

      {isJournalPanelOpen && (
        <div className="fixed right-6 top-28 bottom-16 z-[10001] w-[390px] bg-[#11151d] border border-white/10 rounded-2xl shadow-2xl p-5 overflow-y-auto custom-scrollbar">
          <div className="flex items-center justify-between mb-5">
            <div className="flex gap-2"><button className="px-3 py-2 bg-accent/10 text-accent rounded text-[10px] font-black">My Notes</button><button className="px-3 py-2 bg-white/5 rounded text-[10px] font-black">Mar 4, 2025</button></div>
            <button onClick={() => setIsJournalPanelOpen(false)}><X className="w-4 h-4 text-white/50" /></button>
          </div>
          <input className="w-full bg-black/30 border border-white/10 rounded p-3 text-white text-sm font-black" defaultValue="Mar 4, 2025" />
          <div className="h-40 my-4 bg-[#131722] border border-white/10 rounded flex flex-col items-center justify-center text-white/40 text-xs">
            <span>Screenshot area - 0 out of 999</span>
            <button className="mt-3 px-4 py-2 bg-white/5 rounded text-white/70">Add screenshot</button>
          </div>
          <div className="space-y-2 text-xs text-white/60">
            <div>Entry price: {Number(currentCandle?.close || 1.05132).toFixed(5)}</div>
            <div>Stop price: {(Number(currentCandle?.close || 1.05132) * 0.998).toFixed(5)}</div>
            <div>Take profit price: {(Number(currentCandle?.close || 1.05132) * 1.004).toFixed(5)}</div>
            <div>Risk/Reward: 2.51</div>
          </div>
          <textarea className="mt-4 w-full h-28 bg-black/30 border border-white/10 rounded p-3 text-sm outline-none" placeholder="Details" />
          <div className="flex justify-end gap-2 mt-4"><button className="px-4 py-2 bg-white/5 rounded text-[10px] font-black">Cancel</button><button className="px-4 py-2 bg-accent text-black rounded text-[10px] font-black">Save</button></div>
        </div>
      )}

      {isAnalyticsPanelOpen && (
        <div className="fixed left-[90px] right-[360px] bottom-16 z-[10001] bg-[#11151d] border border-white/10 rounded-2xl shadow-2xl p-5">
          <div className="flex items-center justify-between mb-4"><h3 className="text-sm font-black uppercase tracking-widest">Analytics</h3><button onClick={() => setIsAnalyticsPanelOpen(false)}><X className="w-4 h-4 text-white/50" /></button></div>
          <div className="grid grid-cols-5 gap-3">
            {[
              ['Win Rate', `${stats.winRate.toFixed(1)}%`],
              ['Avg R', stats.avgR.toFixed(2)],
              ['Profit Factor', stats.profitFactor.toFixed(2)],
              ['Total trades', String(stats.totalTrades)],
              ['Equity', formatCurrency(stats.equity)],
            ].map(([label, value]) => <div key={label} className="bg-white/[0.03] border border-white/10 rounded-xl p-4"><div className="text-[9px] text-white/40 uppercase font-black">{label}</div><div className="mt-2 text-lg font-black">{value}</div></div>)}
          </div>
        </div>
      )}

      <IndicatorPanel activeIndicators={activeIndicatorNames} onToggle={handleToggleIndicator} onOpenSettings={(name) => name === 'Session Range' && setIsSessionSettingsOpen(true)} isOpen={isIndicatorPanelOpen} onTogglePanel={() => setIsIndicatorPanelOpen(!isIndicatorPanelOpen)} />
      <SessionIndicatorSettings isOpen={isSessionSettingsOpen} onClose={() => setIsSessionSettingsOpen(false)} onSave={(options) => setSessionIndicatorOptions(options)} initialOptions={sessionIndicatorOptions} />
    </div>
  );
}
