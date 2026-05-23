import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  X, Play, Pause, ChevronRight, RotateCcw, Settings2, Activity, TrendingUp, TrendingDown,
  Zap, BarChart, Loader2, Calendar, DollarSign, Target, Layout, Maximize2, MousePointer2,
  Minus, Slash, Square, Trash2, RefreshCw, AlertTriangle, FastForward, Rewind,
  ChevronLast, ChevronFirst, Trash, Info, CheckCircle2, MoreVertical, Edit2,
  ArrowUpCircle, ArrowDownCircle, Move, ChevronDown, Type, ArrowUpRight, ArrowRight,
  GripVertical, Magnet, Layers, Plus, Search, Circle, Crosshair, BarChart2
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { LineSeries } from 'lightweight-charts';
import { backtestSessionService } from '../../lib/sessionService';
import { supabase } from '../../lib/supabase';
import { cn, formatCurrency } from '../../lib/utils';
import { formatInTimeZone } from 'date-fns-tz';
import { BacktestSession, SessionTrade, Candle, EquitySnapshot, PositionToolState, Drawing } from '../../types';
import ChartView from './ChartView';
import SessionTradingPanel from './SessionTradingPanel';
import { BacktestWorkspaceSkeleton } from './BacktestWorkspaceSkeleton';
import IndicatorPanel from './IndicatorPanel';
import SessionIndicatorSettings from './SessionIndicatorSettings';
import { applyIndicator } from '../../lib/indicators';
import { SessionIndicatorOptions, DEFAULT_SESSIONS } from '../../lib/sessionIndicator';
import { FinageService } from '../../services/finageService';
import PositionToolOverlay from './PositionToolOverlay';
import FxnSessionOverlay from './FxnSessionOverlay';
import ChartToolbar from './ChartToolbar';
import { getDefaultPositionLevels } from '../../lib/positionSizing';
import { FxnSessionRangeOptions, FXN_DEFAULT_OPTIONS } from '../../lib/fxnSessionRange';
import { normalizeDrawing, remapDrawingsForCandles } from '../../lib/drawingUtils';
import { lookbackBarsForTimeframe, visibleWindowBars } from '../../lib/lookbackUtils';
import DrawingEditToolbar from './DrawingEditToolbar';
import { loadM1Candles } from '../../lib/candleLoader';
import { buildTimeframe } from '../../lib/buildTimeframe';
import { calcProfit, getContractSize } from '../../lib/tradeUtils';
import { loadCandlesWithHistory, LoadCandlesResult } from '../../lib/loadHistoricalCandles';

interface WorkspaceLoadProgress {
  stage: 'downloading' | 'parsing' | 'building' | 'ready' | 'db' | 'storage';
  filesTotal?: number;
  filesDone?: number;
  currentFile?: string;
  bytesLoaded?: string;
  percent: number;
  message?: string;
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

const CHART_TIMEZONES = [
  'UTC',
  'Asia/Kolkata',
  'America/New_York',
  'Europe/London',
  'Asia/Tokyo',
  'Australia/Sydney',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Singapore',
  'America/Chicago',
  'America/Los_Angeles',
];

function timezoneOffsetHours(timezone: string, date = new Date()): number {
  try {
    const value = formatInTimeZone(date, timezone, 'XXX');
    if (value === 'Z') return 0;
    const match = value.match(/^([+-])(\d{2}):?(\d{2})?$/);
    if (!match) return 0;
    const sign = match[1] === '-' ? -1 : 1;
    return sign * (Number(match[2]) + Number(match[3] || 0) / 60);
  } catch {
    return 0;
  }
}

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
  if (typeof time === 'number') return time > 100000000000 ? Math.floor(time / 1000) : Math.floor(time);
  if (typeof time === 'string' && /^-?\d+(\.\d+)?$/.test(time)) return Math.floor(Number(time));
  const date = new Date(time);
  return isNaN(date.getTime()) ? null : Math.floor(date.getTime() / 1000);
}

function candleUnix(time: any): number | null {
  return normalizeChartTimeLocal(time, false) as number | null;
}

function findCandleIndexBySavedProgress(candles: Candle[], savedIndex: number, savedTime?: string | null): number {
  if (candles.length === 0) return 0;
  const savedUnix = savedTime ? candleUnix(savedTime) : null;
  if (savedUnix !== null) {
    const exact = candles.findIndex(c => candleUnix(c.time) === savedUnix);
    if (exact >= 0) return exact;
    const next = candles.findIndex(c => {
      const ts = candleUnix(c.time);
      return ts !== null && ts >= savedUnix;
    });
    if (next >= 0) return next;
  }
  return Math.min(Math.max(0, savedIndex), candles.length - 1);
}

function toISOTime(value: any): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') {
    const date = new Date(value > 100000000000 ? value : value * 1000);
    return isNaN(date.getTime()) ? null : date.toISOString();
  }
  if (typeof value === 'string') {
    const numeric = Number(value);
    if (!Number.isNaN(numeric) && String(numeric) === value) {
      return toISOTime(numeric);
    }
    const date = new Date(value);
    return isNaN(date.getTime()) ? null : date.toISOString();
  }
  return null;
}

function isPendingOrder(trade: SessionTrade) {
  return String(trade.status || '').toLowerCase() === 'open' && /\b(LIMIT|STOP)\b/i.test(String(trade.notes || ''));
}

function contractSizeForSymbol(symbol: string): number {
  const normalized = symbol.toUpperCase().replace(/[^A-Z]/g, '');
  if (normalized.includes('XAU')) return 100;
  if (normalized.includes('XAG')) return 5000;
  if (normalized.includes('BTC') || normalized.includes('ETH')) return 1;
  return 100000;
}

function createCustomIndicator(chart: any, candles: Candle[], name: string, source: string) {
  const plotMatch = source.match(/plot\s*\(\s*(open|high|low|close|hl2|hlc3|ohlc4)\s*/i);
  const field = (plotMatch?.[1] || 'close').toLowerCase();
  const valueFor = (c: Candle) => {
    if (field === 'hl2') return (Number(c.high) + Number(c.low)) / 2;
    if (field === 'hlc3') return (Number(c.high) + Number(c.low) + Number(c.close)) / 3;
    if (field === 'ohlc4') return (Number(c.open) + Number(c.high) + Number(c.low) + Number(c.close)) / 4;
    return Number((c as any)[field] ?? c.close);
  };
  const colorMatch = source.match(/color\s*=\s*(?:color\.)?([a-zA-Z_#0-9]+)/i);
  const colorMap: Record<string, string> = {
    red: '#ef4444',
    green: '#22c55e',
    blue: '#3b82f6',
    orange: '#f97316',
    yellow: '#eab308',
    purple: '#a855f7',
    white: '#f8fafc',
  };
  const rawColor = colorMatch?.[1]?.toLowerCase();
  const color = rawColor?.startsWith('#') ? rawColor : colorMap[rawColor || ''] || '#38bdf8';
  const customSeries = chart.addSeries(LineSeries, {
    color,
    lineWidth: 2,
    priceLineVisible: false,
    lastValueVisible: true,
    title: name,
  });
  customSeries.setData(candles.map(c => ({ time: c.time, value: valueFor(c) })).filter(p => Number.isFinite(p.value)) as any);
  return {
    series: [customSeries],
    remove: () => chart.removeSeries(customSeries),
  };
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
  const closingTradesRef = useRef(new Set<string>());

  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [loading, setLoading] = useState(true);
  const [isInitializing, setIsInitializing] = useState(false);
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
  const [chartTimezone, setChartTimezone] = useState<string>(typeof window !== 'undefined' ? (window as any).__FX_TIMEZONE__ || 'UTC' : 'UTC');
  const [showTimezoneSelector, setShowTimezoneSelector] = useState(false);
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
  const [activeIndicatorNames, setActiveIndicatorNames] = useState<Set<string>>(new Set(['Session Range', 'Volume']));
  const [showVolume, setShowVolume] = useState(true);
  const indicatorResultsRef = useRef<Map<string, any>>(new Map());
  const activeIndicatorsRef = indicatorResultsRef;
  const [storedDrawingKey, setStoredDrawingKey] = useState<string>('');
  const [isSessionComplete, setIsSessionComplete] = useState(false);
  const [bottomPanel, setBottomPanel] = useState<'trades' | 'pine' | 'analytics'>('trades');
  const [pineAccess, setPineAccess] = useState<'private' | 'public' | 'authorized'>('private');
  const [pineName, setPineName] = useState('My Indicator');
  const [pineSource, setPineSource] = useState("//@version=5\nindicator('My Indicator', overlay=true)\nplot(close)");
  const [customIndicators, setCustomIndicators] = useState<Array<{ id: string; name: string; access: string; source: string; enabled: boolean }>>([]);
  const [isSymbolSearchOpen, setIsSymbolSearchOpen] = useState(false);
  const [historicalCandles, setHistoricalCandles] = useState<Candle[]>([]);
  const [sessionStartTime, setSessionStartTime] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<{ message: string; availableRange?: { from: string; to: string } } | null>(null);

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
  const [fxnSessionOptions, setFxnSessionOptions] = useState<FxnSessionRangeOptions>(FXN_DEFAULT_OPTIONS);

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
    if (!session?.id) return;
    try {
      const raw = window.localStorage.getItem(`fx-journal-custom-indicators-${session.id}`);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        setCustomIndicators(parsed);
        setActiveIndicatorNames(prev => {
          const next = new Set(prev);
          parsed.filter((item: any) => item?.enabled).forEach((item: any) => next.add(item.name));
          return next;
        });
      }
    } catch {
      setCustomIndicators([]);
    }
  }, [session?.id]);

  useEffect(() => {
    if (!session?.id) return;
    try {
      window.localStorage.setItem(`fx-journal-custom-indicators-${session.id}`, JSON.stringify(customIndicators));
    } catch {
      // ignore storage write failures
    }
  }, [customIndicators, session?.id]);

  useEffect(() => {
    const updateTimezone = () => {
      const next = (window as any).__FX_TIMEZONE__ || 'UTC';
      setTimezone(next);
      setChartTimezone(next);
    };
    window.addEventListener('fx-timezone-change', updateTimezone);
    return () => window.removeEventListener('fx-timezone-change', updateTimezone);
  }, []);

  const [isSyncingData, setIsSyncingData] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  const saveSessionProgress = useCallback(async (targetSession?: BacktestSession) => {
    const currentSession = targetSession || sessionRef.current;
    const index = currentIndexRef.current;
    const candles = allCandlesRef.current;
    if (!currentSession) return;

    const currentTime = toISOTime(currentUnixTimeRef.current ?? currentSession.current_candle_time ?? '');
    const updates: Partial<BacktestSession> = {
      current_candle_index: Math.max(0, index),
      current_candle_time: currentTime ?? String(currentSession.current_candle_time || ''),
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
      saveSessionProgress().catch(console.error);
    };
  }, [saveSessionProgress]);

  useEffect(() => {
    const persist = () => {
      saveSessionProgress();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') persist();
    };
    window.addEventListener('beforeunload', persist);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('beforeunload', persist);
      document.removeEventListener('visibilitychange', handleVisibility);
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
    return formatInTimeZone(timeValue, chartTimezone, 'MMM d, yyyy HH:mm zzz');
  }, [currentCandle, chartTimezone]);
  const chartUtcOffset = useMemo(() => timezoneOffsetHours(chartTimezone, currentCandle?.time ? new Date((typeof currentCandle.time === 'number' ? currentCandle.time * 1000 : currentCandle.time)) : new Date()), [chartTimezone, currentCandle]);
  const chartStatus = useMemo(() => {
    if (!currentCandle) return null;
    const timeValue = typeof currentCandle.time === 'number' ? new Date(currentCandle.time * 1000) : new Date(currentCandle.time);
    return {
      time: Number.isNaN(timeValue.getTime()) ? String(currentCandle.time) : formatInTimeZone(timeValue, chartTimezone, 'EEE dd MMM yyyy HH:mm:ss zzz'),
      open: Number(currentCandle.open || 0),
      high: Number(currentCandle.high || 0),
      low: Number(currentCandle.low || 0),
      close: Number(currentCandle.close || 0),
    };
  }, [currentCandle, chartTimezone]);

  useEffect(() => {
    setSessionIndicatorOptions(prev => ({ ...prev, utcOffset: chartUtcOffset }));
  }, [chartUtcOffset]);

  const reloadHistoricalForTimeframe = useCallback(
    (candles: Candle[], tf: string, sessionStart: string, fromTf?: string) => {
      const baseLookback = (session?.settings as { lookback?: number })?.lookback ?? 500;
      const scaledLookback = lookbackBarsForTimeframe(baseLookback, fromTf || session?.timeframe || 'M1', tf);
      const startUnix = Math.floor(new Date(sessionStart).getTime() / 1000);
      const hist = candles.filter((c) => {
        const t = typeof c.time === 'number' ? c.time : Math.floor(new Date(c.time).getTime() / 1000);
        return t < startUnix;
      });
      setHistoricalCandles(hist.slice(-scaledLookback));
    },
    [session]
  );

  useEffect(() => {
    if (!session || m1CandlesRef.current.length === 0) return;
    const rebuilt = buildTimeframe(m1CandlesRef.current as any, session.timeframe.toUpperCase(), chartUtcOffset) as unknown as Candle[];
    if (rebuilt.length === 0) return;
    const currentTime = currentUnixTimeRef.current;
    let nextIndex = currentIndexRef.current;
    if (currentTime) {
      const found = rebuilt.findIndex(c => {
        const ts = typeof c.time === 'number' ? c.time : Math.floor(new Date(c.time).getTime() / 1000);
        return ts >= currentTime;
      });
      if (found >= 0) nextIndex = found;
    }
    nextIndex = Math.min(Math.max(0, nextIndex), rebuilt.length - 1);
    const startIndex = nextIndex < 10 ? 0 : Math.max(0, nextIndex - visibleWindowBars(session.timeframe));
    currentIndexRef.current = nextIndex;
    setCurrentIndex(nextIndex);
    setAllCandles(rebuilt);
    setVisibleCandles(rebuilt.slice(startIndex, nextIndex + 1));
    setDrawings((prev) => remapDrawingsForCandles(prev, rebuilt));
    if (session?.start_date) {
      reloadHistoricalForTimeframe(rebuilt, session.timeframe, session.start_date);
    }
  }, [chartTimezone, session?.timeframe, session?.start_date, reloadHistoricalForTimeframe]);

  const isTradeOpen = useCallback((trade: SessionTrade) => String(trade.status || '').toLowerCase() === 'open', []);
  const isTradeClosed = useCallback((trade: SessionTrade) => String(trade.status || '').toLowerCase() === 'closed' || Boolean(trade.exit_time), []);

  const getOpenTradePnl = useCallback((trade: SessionTrade, price = currentPrice) => {
    if (!price || !trade?.entry_price) return 0;
    const diff = trade.side === 'buy'
      ? price - Number(trade.entry_price)
      : Number(trade.entry_price) - price;
    const spread = Number(sessionRef.current?.spread || 0);
    return (diff - spread) * (Number(trade.quantity || 0) * contractSizeForSymbol(trade.symbol || sessionRef.current?.symbol || ''));
  }, [currentPrice]);

  const stats = useMemo<SessionStats>(() => {
    // Return empty stats if trades aren't loaded yet to prevent flickering
    if (loading && trades.length === 0) {
      return {
        balance: session?.starting_balance || 0,
        equity: session?.starting_balance || 0,
        totalTrades: 0, winCount: 0, lossCount: 0, winRate: 0,
        avgWin: 0, avgLoss: 0, bestTrade: 0, worstTrade: 0,
        maxDrawdown: 0, profitFactor: 0, avgR: 0
      };
    }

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

    // Correct equity calculation: Start from balance and add profits as they happened
    const historicalBalance = (() => {
      let b = session?.starting_balance || 0;
      const sorted = [...closed].sort((a, b) => new Date(a.exit_time!).getTime() - new Date(b.exit_time!).getTime());
      return sorted.map(t => {
        b += Number(t.profit);
        return { balance: b, time: t.exit_time };
      });
    })();

    historicalBalance.forEach(snap => {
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
  }, [trades, balance, loading, session, currentCandle, getOpenTradePnl]);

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
      setLoadError(null);
      try {
        const sessionData = await backtestSessionService.getSession(sessionId);
        if (!sessionData) throw new Error('Session not found');

        setSession(sessionData);
        setBalance(Number(sessionData.current_balance));

        const sd = sessionData.start_date;
        const ed = sessionData.end_date;
        const normSymbol = sessionData.symbol.toUpperCase().replace("-", "").replace("/", "");
        const normTF = sessionData.timeframe.toUpperCase();

        const result = await loadCandlesWithHistory(
          normSymbol,
          normTF,
          sd,
          ed,
          (sessionData.settings as any)?.lookback || 500,
          (msg, pct) => setLoadProgressData({ stage: 'db', percent: pct, message: msg })
        );

        if (result.sessionCandles.length === 0) {
          setLoadError({
            message: result.historyMessage || `No data found for ${normSymbol} ${normTF} in selected range.`,
            availableRange: result.availableRange
          });
          setLoading(false);
          setIsInitializing(true);
          setTimeout(() => setIsInitializing(false), 1500);
          return;
        }

        setHistoricalCandles(result.historicalCandles);

        if (normTF === 'M1') {
          m1CandlesRef.current = result.sessionCandles;
        } else {
          try {
            const m1Hist = await loadM1Candles(normSymbol, sd, ed, (p) =>
              setLoadProgressData({ stage: 'db', percent: 15 + p.percent * 0.1, message: p.message })
            );
            m1CandlesRef.current = m1Hist.length > 0 ? m1Hist : result.sessionCandles;
          } catch {
            m1CandlesRef.current = result.sessionCandles;
          }
        }

        // Build session candles (if timeframe is higher than M1, but result.sessionCandles might already be correct TF from loadCandlesWithHistory)
        // Adjust for chart timezone offset
        const chartOffset = timezoneOffsetHours(chartTimezone, new Date(sd));
        let finalCandles: Candle[] = result.sessionCandles;

        // If they were loaded from DB in higher TF, they are already correct. 
        // If from storage (M1), we need to aggregate them if TF > M1.
        if (normTF !== 'M1' && result.sessionCandles.some(c => typeof c.time === 'number')) {
          // Basic check: if it's M1 storage data, aggregate it
          // loadCandlesWithHistory already handles some of this, but let's be safe
        }

        setAllCandles(finalCandles);

        const savedIndex = Math.max(0, Number(sessionData.current_candle_index || 0));
        const targetIndex = findCandleIndexBySavedProgress(finalCandles, savedIndex, sessionData.current_candle_time);

        const startIndex = targetIndex < 10 ? 0 : Math.max(0, targetIndex - 120);

        const currentC = finalCandles[targetIndex];
        const startUnix = typeof currentC.time === 'number' ? currentC.time : Math.floor(new Date(currentC.time).getTime() / 1000);

        currentUnixTimeRef.current = startUnix;
        setCurrentUnixTime(startUnix);
        currentIndexRef.current = targetIndex;
        setCurrentIndex(targetIndex);
        setVisibleCandles(finalCandles.slice(startIndex, targetIndex + 1));

        const sessUnix = typeof finalCandles[0].time === 'number' ? finalCandles[0].time : Math.floor(new Date(finalCandles[0].time).getTime() / 1000);
        setSessionStartTime(sessUnix);

        setTimeout(() => {
          if (chartInstance) chartInstance.timeScale().fitContent();
        }, 100);

        const [tradesData, drawingsData, equityData, indicatorsData] = await Promise.all([
          backtestSessionService.getTrades(sessionId),
          backtestSessionService.getDrawings(sessionId),
          backtestSessionService.getEquityCurve(sessionId),
          backtestSessionService.getIndicators(sessionId)
        ]);

        setTrades(tradesData);
        setCustomIndicators(indicatorsData || []);

        const persistedCoreIndicators = Array.isArray(sessionData.settings?.activeCoreIndicators)
          ? new Set<string>(sessionData.settings.activeCoreIndicators)
          : new Set<string>();
        const persistedOptions = sessionData.settings?.indicatorOptions;
        if (persistedOptions) {
          setSessionIndicatorOptions(persistedOptions);
        }

        // Sync active indicator names
        const active = new Set<string>(['Session Range', 'Volume']);
        if (indicatorsData) {
          indicatorsData.forEach((ind: any) => {
            if (ind.visible) active.add(ind.indicator_type);
          });
        }
        persistedCoreIndicators.forEach(name => active.add(name));
        setActiveIndicatorNames(active.size > 0 ? active : new Set(['Session Range', 'Volume']));
        setShowVolume(active.has('Volume'));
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

        setDrawings(remapDrawingsForCandles(mergedDrawings, finalCandles));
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

  // Periodic Auto-Save
  useEffect(() => {
    if (!session || loading) return;
    const interval = setInterval(async () => {
      const currentCandle = visibleCandlesRef.current[visibleCandlesRef.current.length - 1];
      if (currentCandle) {
        await backtestSessionService.updateSession(session.id, {
          current_balance: balanceRef.current,
          current_candle_index: currentIndexRef.current,
          current_candle_time: String(currentCandle.time),
          updated_at: new Date().toISOString()
        });
      }
    }, 30000); // Auto-save every 30 seconds
    return () => clearInterval(interval);
  }, [session, loading]);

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
    if (sessionRef.current) {
      await backtestSessionService.updateSession(sessionRef.current.id, {
        status: 'active',
        current_balance: balanceRef.current,
        current_candle_index: currentIndexRef.current,
        current_candle_time: toISOTime(currentUnixTimeRef.current) ?? String(sessionRef.current.current_candle_time || ''),
      }).catch(err => console.error('Failed to save session on close:', err));
    }
    onClose();
  };

  const partialCloseTrade = useCallback(async (tradeId: string, closeQty: number, exitPrice: number) => {
    const currentSession = sessionRef.current;
    const currentVisible = visibleCandlesRef.current;
    if (!currentSession || currentVisible.length === 0) return;

    const trade = tradesRef.current.find(t => t.id === tradeId);
    if (!trade || !trade.quantity || trade.quantity <= closeQty) return;

    try {
      const exitTime = typeof currentVisible[currentVisible.length - 1].time === 'number'
        ? new Date((currentVisible[currentVisible.length - 1].time as number) * 1000).toISOString()
        : new Date(String(currentVisible[currentVisible.length - 1].time)).toISOString();

      const profit = calcProfit(
        trade.side,
        Number(trade.entry_price),
        exitPrice,
        closeQty,
        trade.symbol || currentSession.symbol
      );

      // 1. Create a new "Closed" record for the partial portion
      const partialRecord = await backtestSessionService.createTrade({
        session_id: currentSession.id,
        user_id: user.id,
        symbol: trade.symbol || currentSession.symbol,
        side: trade.side,
        status: 'closed',
        entry_time: trade.entry_time,
        entry_price: Number(trade.entry_price),
        quantity: closeQty,
        exit_time: exitTime,
        exit_price: exitPrice,
        profit,
        return_pct: (profit / (Math.abs(Number(trade.entry_price)) * closeQty * getContractSize(trade.symbol || currentSession.symbol))) * 100,
        notes: `Partial exit (${Math.round((closeQty / trade.quantity) * 100)}%)`
      });

      // 2. Update existing trade quantity
      const remainingQty = Number((Number(trade.quantity || 0) - closeQty).toFixed(2));
      const updatedOriginal = await backtestSessionService.updateTrade(tradeId, {
        quantity: remainingQty,
        notes: (trade.notes || '') + `\nPartial closed ${closeQty} @ ${exitPrice}`
      });

      // 3. Update local state
      setTrades(prev => {
        const next = [...prev.map(t => t.id === tradeId ? updatedOriginal : t), partialRecord];
        tradesRef.current = next;
        return next;
      });

      const newBalance = balanceRef.current + profit;
      setBalance(newBalance);

      await backtestSessionService.updateSession(currentSession.id, {
        current_balance: newBalance,
      });

      await backtestSessionService.saveEquitySnapshot({
        session_id: currentSession.id, trade_id: tradeId, time: exitTime,
        balance: newBalance, equity: newBalance
      });
      setEquityCurve(prev => [...prev, { time: exitTime, balance: newBalance, equity: newBalance } as any]);

    } catch (err) {
      console.error('Partial close error:', err);
    }
  }, [user.id]);

  const closeTrade = useCallback(async (tradeId: string, exitPrice: number, reason: string = 'MANUAL') => {
    // Prevent duplicate close executions
    if (closingTradesRef.current.has(tradeId)) return;

    const currentSession = sessionRef.current;
    const currentVisible = visibleCandlesRef.current;
    if (!currentSession || currentVisible.length === 0) return;

    const currentCandle = currentVisible[currentVisible.length - 1];
    const trade = tradesRef.current.find(t => t.id === tradeId);
    if (!trade || String(trade.status || '').toLowerCase() !== 'open') return;

    closingTradesRef.current.add(tradeId);

    try {
      const profit = calcProfit(
        trade.side,
        Number(trade.entry_price),
        exitPrice,
        Number(trade.quantity || 0),
        trade.symbol || currentSession.symbol
      );

      const exitTime = typeof currentCandle.time === 'number'
        ? new Date(currentCandle.time * 1000).toISOString()
        : new Date(currentCandle.time).toISOString();

      const updatedTrade = await backtestSessionService.updateTrade(tradeId, {
        status: 'closed',
        exit_time: exitTime,
        exit_price: exitPrice,
        profit,
        return_pct: (profit / (Math.abs(Number(trade.entry_price)) * Number(trade.quantity || 1) * getContractSize(trade.symbol || currentSession.symbol))) * 100,
        notes: `${reason} via playback`,
      });

      setTrades(prev => {
        const next = prev.map(t => t.id === tradeId ? updatedTrade : t);
        tradesRef.current = next;
        return next;
      });

      const newBalance = balanceRef.current + profit;
      setBalance(newBalance);

      if (currentSession) {
        await backtestSessionService.updateSession(currentSession.id, {
          current_balance: newBalance,
          current_candle_index: currentIndexRef.current,
          current_candle_time: String(currentVisible[currentVisible.length - 1]?.time || exitTime)
        });
      }

      await backtestSessionService.saveEquitySnapshot({
        session_id: currentSession.id, trade_id: tradeId, time: exitTime,
        balance: newBalance, equity: newBalance
      });

      setEquityCurve(prev => [...prev, { time: exitTime, balance: newBalance, equity: newBalance } as any]);
    } catch (err) {
      console.error('Close trade error:', err);
    } finally {
      closingTradesRef.current.delete(tradeId);
    }
  }, []);

  const checkTradesClosure = useCallback(async (candle: Candle) => {
    const pendingTrades = tradesRef.current.filter(isPendingOrder);
    for (const trade of pendingTrades) {
      const entryPrice = Number(trade.entry_price);
      const isLimit = /\bLIMIT\b/i.test(String(trade.notes || ''));
      const isBuy = trade.side === 'buy';
      const triggered = isLimit
        ? (isBuy ? candle.low <= entryPrice : candle.high >= entryPrice)
        : (isBuy ? candle.high >= entryPrice : candle.low <= entryPrice);
      if (triggered) {
        try {
          const updated = await backtestSessionService.updateTrade(trade.id, {
            status: 'open',
            entry_time: typeof candle.time === 'number' ? new Date(candle.time * 1000).toISOString() : new Date(candle.time).toISOString(),
            notes: String(trade.notes || '').replace(/pending/i, 'filled'),
          });
          setTrades(prev => {
            const next = prev.map(t => t.id === trade.id ? updated : t);
            tradesRef.current = next;
            return next;
          });
        } catch (err) {
          console.error('Failed to activate pending order:', err);
        }
      }
    }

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
    // Only mark as complete if we actually have a reasonable amount of data
    // and we've reached the end.
    const complete = !loading &&
      allCandles.length > 5 &&
      currentIndex >= allCandles.length - 1;
    setIsSessionComplete(complete);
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
    if (!chartInstance || visibleCandles.length === 0) return;

    indicatorResultsRef.current.forEach((result, name) => {
      if (!activeIndicatorNames.has(name)) {
        result.remove();
        indicatorResultsRef.current.delete(name);
      }
    });

    activeIndicatorNames.forEach(name => {
      if (name === 'Volume' || name === 'Session Range') return;
      const oldResult = indicatorResultsRef.current.get(name);
      if (oldResult) oldResult.remove();

      const custom = customIndicators.find(indicator => indicator.name === name);
      const result = custom
        ? createCustomIndicator(chartInstance, visibleCandles as any, custom.name, custom.source)
        : applyIndicator(chartInstance, visibleCandles as any, name, {});
      if (result) indicatorResultsRef.current.set(name, result);
    });
  }, [visibleCandles, activeIndicatorNames, chartInstance, customIndicators]);

  useEffect(() => {
    setShowVolume(activeIndicatorNames.has('Volume'));
  }, [activeIndicatorNames]);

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
      const orderType = String(params.type || 'MARKET').toUpperCase();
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
      if (orderType === 'LIMIT') {
        if (isLong && entryPrice >= Number(currentCandle.close)) throw new Error('BUY LIMIT entry must be below current price.');
        if (!isLong && entryPrice <= Number(currentCandle.close)) throw new Error('SELL LIMIT entry must be above current price.');
      }
      if (orderType === 'STOP') {
        if (isLong && entryPrice <= Number(currentCandle.close)) throw new Error('BUY STOP entry must be above current price.');
        if (!isLong && entryPrice >= Number(currentCandle.close)) throw new Error('SELL STOP entry must be below current price.');
      }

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
        notes: orderType === 'MARKET' ? '' : `${orderType} order pending`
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
          title: `${direction} @ ${Number(entryPrice || 0).toFixed(5)}`,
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
        const levels = getDefaultPositionLevels(point.price, session.symbol, isLong);
        setActivePositionTool({
          id: 'planning', type: isLong ? 'LONG' : 'SHORT',
          entryPrice: point.price, entryTime: currentCandle?.time || 0,
          tpPrice: levels.tpPrice,
          slPrice: levels.slPrice,
          lotSize: 0.1, isActive: true
        });
      }
      return;
    }
    if (activeDrawingTool === 'Long Position' || activeDrawingTool === 'Short Position') {
      const isLong = activeDrawingTool === 'Long Position';
      const { tpPrice, slPrice } = getDefaultPositionLevels(point.price, session.symbol, isLong);
      const tempId = `temp-${Date.now()}`;
      const newDrawing = {
        id: tempId,
        session_id: session.id,
        user_id: user.id,
        type: activeDrawingTool,
        points: [
          point,
          { time: point.time, price: tpPrice },
          { time: point.time, price: slPrice },
        ],
        style: { color: isLong ? '#10b981' : '#ef4444', widthBars: 8 }
      };
      setDrawings(prev => [...prev, newDrawing]);
      setActiveDrawingTool(null);

      backtestSessionService.saveDrawing({
        session_id: session.id,
        user_id: user.id,
        type: activeDrawingTool,
        points: newDrawing.points,
        style: newDrawing.style
      }).then(saved => {
        setDrawings(prev => prev.map(d => d.id === tempId ? saved : d));
      }).catch(err => {
        console.error('Failed to save drawing:', err);
        setDrawings(prev => prev.filter(d => d.id !== tempId));
      });
      return;
    }

    const nextPoints = [...pendingDrawingPoints, point];
    const isOnePointTool = ['Horizontal Line', 'Horizontal Ray', 'Vertical Line', 'Crosshair'].includes(activeDrawingTool!);
    const required = isOnePointTool ? 1 : 2;

    if (nextPoints.length < required) {
      setPendingDrawingPoints(nextPoints);
      return;
    }

    try {
      const savePoints =
        activeDrawingTool === 'Horizontal Ray'
          ? [point, { time: point.time, price: point.price }]
          : nextPoints;
      const newDrawing = await backtestSessionService.saveDrawing({
        session_id: session.id, user_id: user.id, type: activeDrawingTool,
        points: savePoints, style: { color: '#f8fafc', lineWidth: 1 },
        text: activeDrawingTool === 'Text' ? 'New Text' : undefined
      });
      setDrawings(prev => [...prev, {
        id: newDrawing.id,
        type: newDrawing.type,
        points: newDrawing.points,
        style: newDrawing.style,
        text: newDrawing.text
      }]);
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
    let nextDrawing = { ...currentDrawing, ...updates };
    if (updates.points) {
      const candleSource = allCandlesRef.current.length ? allCandlesRef.current : visibleCandles;
      nextDrawing = normalizeDrawing(nextDrawing, candleSource);
    }
    setDrawings(prev => prev.map(d => d.id === id ? nextDrawing : d));
    backtestSessionService.updateDrawing(id, {
      points: nextDrawing.points,
      style: nextDrawing.style,
      text: nextDrawing.text
    }).catch(err => console.error('Failed to update drawing:', err));
  }, [drawings, visibleCandles]);

  const handleToggleIndicator = useCallback(async (name: string) => {
    const indicator = customIndicators.find(i => i.name === name);
    if (indicator) {
      const nextVisible = !activeIndicatorNames.has(name);
      try {
        await backtestSessionService.updateIndicator(indicator.id, { visible: nextVisible });
        setActiveIndicatorNames(prev => {
          const next = new Set(prev);
          if (nextVisible) next.add(name);
          else next.delete(name);
          return next;
        });
        setCustomIndicators(prev => prev.map(i => i.id === indicator.id ? { ...i, visible: nextVisible } : i));
      } catch (err) {
        console.error('Failed to toggle indicator:', err);
      }
    } else {
      setActiveIndicatorNames(prev => {
        const next = new Set(prev);
        if (next.has(name)) next.delete(name);
        else next.add(name);
        return next;
      });
    }
  }, [customIndicators, activeIndicatorNames]);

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

  const handleTimeframeChange = useCallback(
    async (newTF: string) => {
      if (!session || newTF === session.timeframe) return;
      try {
        let nextCandles: Candle[] = [];
        const currentUnix = currentUnixTimeRef.current;

        if (m1CandlesRef.current.length > 0) {
          nextCandles = buildTimeframe(m1CandlesRef.current as any, newTF, chartUtcOffset) as unknown as Candle[];
        }

        if (nextCandles.length === 0) return;

        setAllCandles(nextCandles);
        reloadHistoricalForTimeframe(nextCandles, newTF, session.start_date, session.timeframe);

        let safeIndex = 0;
        if (currentUnix) {
          const foundIndex = nextCandles.findIndex((c, i) => {
            const t = typeof c.time === 'number' ? c.time : Math.floor(new Date(c.time).getTime() / 1000);
            const nextC = nextCandles[i + 1];
            if (!nextC) return t <= currentUnix;
            const nextT =
              typeof nextC.time === 'number' ? nextC.time : Math.floor(new Date(nextC.time).getTime() / 1000);
            return t <= currentUnix && nextT > currentUnix;
          });
          safeIndex =
            foundIndex === -1
              ? currentUnix < (typeof nextCandles[0].time === 'number' ? nextCandles[0].time : 0)
                ? 0
                : nextCandles.length - 1
              : foundIndex;
        }

        currentIndexRef.current = safeIndex;
        setCurrentIndex(safeIndex);

        const windowBars = visibleWindowBars(newTF);
        const startIndex = safeIndex < 10 ? 0 : Math.max(0, safeIndex - windowBars);
        setVisibleCandles(nextCandles.slice(startIndex, safeIndex + 1));

        setDrawings((prev) => remapDrawingsForCandles(prev, nextCandles));

        setSession((prev) => (prev ? { ...prev, timeframe: newTF } : null));
        await backtestSessionService.updateSession(session.id, { timeframe: newTF });
      } catch (err) {
        console.error('TF change error:', err);
      }
    },
    [session, chartUtcOffset, reloadHistoricalForTimeframe, visibleWindowBars]
  );

  if (loading) {
    if (loadProgressData) return <CandleLoadingScreen progress={loadProgressData} symbol={session?.symbol?.toUpperCase()} />;
    return <div className="fixed inset-0 z-[9999] bg-[#0a0a0f] flex items-center justify-center text-white">Loading session...</div>;
  }
  if (isInitializing) {
    return <div className="fixed inset-0 z-[9999] bg-[#0a0a0f] flex items-center justify-center text-white">Loading session...</div>;
  }
  if (loadError) {
    return (
      <div className="fixed inset-0 z-[9999] bg-[#050506] flex items-center justify-center p-6">
        <div className="w-full max-w-lg space-y-8 text-center bg-[#0a0b0d] border border-white/10 rounded-[3rem] p-12 shadow-3xl">
          <div className="mx-auto w-24 h-24 rounded-3xl bg-red-500/10 flex items-center justify-center border border-red-500/20 mb-4">
            <AlertTriangle className="w-12 h-12 text-red-500" />
          </div>
          <div className="space-y-4">
            <h2 className="text-2xl font-black uppercase tracking-widest text-zinc-100">Range Unavailable</h2>
            <p className="text-zinc-500 text-sm font-semibold leading-relaxed">
              {loadError.message}
            </p>
          </div>
          {loadError.availableRange && (
            <div className="bg-white/[0.03] border border-white/5 rounded-2xl p-6 space-y-3">
              <div className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Available Range for {session?.symbol} {session?.timeframe}</div>
              <div className="flex items-center justify-center gap-4 text-sm font-black text-white/90">
                <span className="text-accent">{loadError.availableRange.from}</span>
                <span className="text-zinc-700">TO</span>
                <span className="text-accent">{loadError.availableRange.to}</span>
              </div>
            </div>
          )}
          <button onClick={onClose} className="w-full h-14 bg-white text-black rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-zinc-200 transition-all shadow-xl shadow-white/5">
            RETURN TO SESSIONS
          </button>
        </div>
      </div>
    );
  }
  if (!session) return null;

  return (
    <div className="fixed inset-0 z-[9999] h-screen w-screen bg-[#050506] text-zinc-100 overflow-hidden flex flex-col font-sans selection:bg-accent/30">
      {/* Premium Top Navbar */}
      <header className="h-[64px] shrink-0 bg-[#0a0b0d] border-b border-white/5 flex items-center justify-between px-6 relative z-50">
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-3 group cursor-pointer" onClick={handleExitSession}>
            <div className="h-9 w-9 rounded-xl bg-accent text-black flex items-center justify-center shadow-[0_0_15px_rgba(34,197,94,0.3)] transition-transform group-hover:scale-110">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-[11px] font-black uppercase tracking-[0.2em] leading-tight text-white group-hover:text-accent transition-colors">
                {session.symbol}
                <span className="mx-2 text-zinc-600">/</span>
                {session.name || 'SESSION'}
              </span>
              <span className="text-[8px] text-zinc-500 uppercase font-black tracking-[0.3em] mt-0.5">FX JOURNAL ENGINE • {session.timeframe}</span>
            </div>
          </div>

          <nav className="flex items-center gap-2">
            <div className="flex items-center bg-white/[0.03] rounded-xl p-1 border border-white/5">
              {Object.keys(TF_MINUTES).map(tf => (
                <button
                  key={tf}
                  onClick={() => handleTimeframeChange(tf)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all",
                    session.timeframe === tf
                      ? "bg-white text-black shadow-lg shadow-white/5"
                      : "text-zinc-500 hover:text-white"
                  )}
                >
                  {tf}
                </button>
              ))}
            </div>
            <button
              onClick={() => setShowTimezoneSelector(!showTimezoneSelector)}
              className="h-10 px-3 rounded-lg text-[9px] font-black uppercase tracking-widest bg-white/[0.03] border border-white/5 text-zinc-400 hover:text-white hover:bg-white/[0.05] transition-all"
              title="Change chart timezone"
            >
              {chartTimezone.split('/')[1] || chartTimezone}
            </button>
          </nav>
        </div>

        <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-white/[0.03] border border-white/5 p-1 rounded-2xl">
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className={cn(
              "h-10 w-10 rounded-xl flex items-center justify-center transition-all",
              isPlaying
                ? "bg-red-500/10 text-red-500 hover:bg-red-500/20 shadow-[0_0_15px_rgba(239,68,68,0.2)]"
                : "bg-white text-black hover:scale-105 active:scale-95 shadow-xl shadow-white/5"
            )}
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current translate-x-0.5" />}
          </button>

          <button
            onClick={handleNextCandle}
            className="h-10 w-10 rounded-xl flex items-center justify-center text-zinc-500 hover:bg-white/5 hover:text-white transition-all group"
          >
            <ChevronRight className="w-5 h-5 group-hover:translate-x-0.5 transition-transform" />
          </button>

          <div className="w-px h-6 bg-white/10 mx-1" />

          <div className="flex bg-black/40 rounded-lg p-0.5">
            {[1, 5, 10].map(s => (
              <button
                key={s}
                onClick={() => setPlaybackSpeed(s)}
                className={cn(
                  "h-8 min-w-[32px] rounded-md text-[9px] font-black transition-all",
                  playbackSpeed === s ? "bg-white/10 text-white" : "text-zinc-600 hover:text-zinc-300"
                )}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-4 bg-white/[0.03] px-4 py-2 rounded-xl border border-white/5 mr-2">
            <Calendar className="w-3.5 h-3.5 text-zinc-500" />
            <span className="text-[10px] font-black text-zinc-300 uppercase tracking-[0.1em] tabular-nums whitespace-nowrap">
              {currentCandleTimeLabel}
            </span>
          </div>

          <button
            onClick={() => setShowStats(!showStats)}
            className={cn(
              "h-10 px-4 rounded-xl text-[9px] font-black uppercase tracking-widest flex items-center gap-2.5 transition-all border",
              showStats ? "bg-white text-black border-white" : "bg-white/[0.03] text-zinc-400 border-white/5 hover:bg-white/[0.08] hover:text-white"
            )}
          >
            <BarChart className="w-4 h-4" /> STATS
          </button>

          <button onClick={handleExitSession} className="h-10 w-10 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl transition-all border border-red-500/10 flex items-center justify-center">
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Professional Sidebar Toolbar */}
        <aside className="w-[60px] shrink-0 bg-[#0a0b0d] border-r border-white/5 flex flex-col items-center py-6 gap-3 relative z-50">
          <div className="mb-4 text-zinc-700">
            <GripVertical className="w-4 h-4" />
          </div>
          {[
            { id: null, icon: MousePointer2, label: 'Cursor', group: 'basic' },
            { id: 'Trend Line', icon: Slash, label: 'Trendline', group: 'draw' },
            { id: 'Arrow', icon: ArrowUpRight, label: 'Arrow', group: 'draw' },
            { id: 'Ray', icon: ArrowRight, label: 'Ray', group: 'draw' },
            { id: 'Horizontal Line', icon: Minus, label: 'H-Line', group: 'draw' },
            { id: 'Horizontal Ray', icon: ArrowRight, label: 'H-Ray', group: 'draw' },
            { id: 'Vertical Line', icon: Slash, label: 'V-Line', group: 'draw' },
            { id: 'Rectangle', icon: Square, label: 'Rectangle', group: 'draw' },
            { id: 'Circle', icon: Circle, label: 'Circle', group: 'draw' },
            { id: 'Crosshair', icon: Crosshair, label: 'Cross', group: 'draw' },
            { id: 'Fib Retracement', icon: Layers, label: 'Fibonacci', group: 'draw' },
            { id: 'Text', icon: Type, label: 'Text', group: 'draw' },
            { id: 'Long Position', icon: TrendingUp, label: 'Long Pos', group: 'trade' },
            { id: 'Short Position', icon: TrendingDown, label: 'Short Pos', group: 'trade' },
          ].map(item => (
            <button
              key={item.label}
              onClick={() => {
                setPendingDrawingPoints([]);
                setActiveDrawingTool(activeDrawingTool === item.id ? null : item.id);
              }}
              className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center transition-all group relative",
                activeDrawingTool === item.id
                  ? "bg-accent/20 text-accent ring-1 ring-accent/30 shadow-[0_0_15px_rgba(34,197,94,0.15)]"
                  : "text-zinc-500 hover:bg-white/[0.04] hover:text-white"
              )}
            >
              <item.icon className={cn("w-[18px] h-[18px]", activeDrawingTool === item.id ? "scale-110" : "group-hover:scale-110 transition-transform")} />

              <div className="absolute left-full ml-3 px-3 py-1.5 bg-zinc-900 border border-white/10 rounded-lg text-[9px] font-black uppercase text-white opacity-0 group-hover:opacity-100 pointer-events-none transition-all whitespace-nowrap z-50 shadow-2xl tracking-[0.2em] translate-x-2 group-hover:translate-x-0">
                {item.label}
              </div>
            </button>
          ))}

          <div className="mt-4 mb-4 w-8 h-px bg-white/5" />

          {/* New Search & Indicator Buttons */}
          <button
            onClick={() => setIsSymbolSearchOpen(true)}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-500 hover:bg-white/[0.04] hover:text-sky-400 transition-all group relative"
          >
            <Search className="w-5 h-5 group-hover:scale-110 transition-transform" />
            <div className="absolute left-full ml-3 px-3 py-1.5 bg-zinc-900 border border-white/10 rounded-lg text-[9px] font-black uppercase text-white opacity-0 group-hover:opacity-100 pointer-events-none transition-all whitespace-nowrap z-50 shadow-2xl tracking-[0.2em] translate-x-2 group-hover:translate-x-0">
              Symbol Search
            </div>
          </button>

          <button
            onClick={() => setIsIndicatorPanelOpen(true)}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-500 hover:bg-white/[0.04] hover:text-accent transition-all group relative"
          >
            <Zap className="w-5 h-5 group-hover:scale-110 transition-transform" />
            <div className="absolute left-full ml-3 px-3 py-1.5 bg-zinc-900 border border-white/10 rounded-lg text-[9px] font-black uppercase text-white opacity-0 group-hover:opacity-100 pointer-events-none transition-all whitespace-nowrap z-50 shadow-2xl tracking-[0.2em] translate-x-2 group-hover:translate-x-0">
              Indicators
            </div>
          </button>

          <div className="mt-4 mb-4 w-8 h-px bg-white/5" />

          <button className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-500 hover:bg-white/[0.04] hover:text-sky-400 transition-all">
            <Magnet className="w-4 h-4" />
          </button>

          <button
            onClick={() => drawings.length > 0 && handleDeleteDrawing(drawings[drawings.length - 1].id)}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-500 hover:bg-white/[0.04] hover:text-red-400 transition-all mt-auto"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={async () => {
              if (confirm('Remove all drawings?')) {
                for (const d of drawings) {
                  await backtestSessionService.deleteDrawing(d.id);
                }
                setDrawings([]);
              }
            }}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-500 hover:bg-white/[0.04] hover:text-red-500 transition-all mb-2"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </aside>

        {/* Main Chart Area */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#050505] relative">
          <div className="flex-1 min-h-0 relative">
            <ChartToolbar
              symbol={session?.symbol || ''}
              timeframe={session?.timeframe || 'H1'}
              activeIndicatorsCount={activeIndicatorNames.size}
              showVolume={showVolume}
              sessionRangeOn={activeIndicatorNames.has('Session Range')}
              onOpenIndicators={() => setIsIndicatorPanelOpen(true)}
              onToggleVolume={() => handleToggleIndicator('Volume')}
              onToggleSessionRange={() => handleToggleIndicator('Session Range')}
              onOpenSymbolSearch={() => setIsSymbolSearchOpen(true)}
            />
            <ChartView
              data={visibleCandles as any}
              historicalData={historicalCandles}
              sessionStartTime={sessionStartTime}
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
              onUpdateDrawing={(id, updates) => handleUpdateDrawing(id, updates)}
              activeTrades={trades.filter(isTradeOpen)}
              closedTrades={trades.filter(t => !isTradeOpen(t))}
              onCloseTrade={(id) => closeTrade(id, currentCandle?.close || 0, 'MANUAL')}
              onPartialCloseTrade={(id, qty) => partialCloseTrade(id, qty, currentCandle?.close || 0)}
              onUpdateTrade={(tradeId, updates) => updateTrade(tradeId, updates)}
              symbol={session?.symbol}
              showVolume={showVolume}
            />

            {chartInstance && chartReady && (
              <div className="absolute inset-0 pointer-events-none">
                {chartSeries && session && activeIndicatorNames.has('Session Range') && (
                  <FxnSessionOverlay
                    chart={chartInstance}
                    series={chartSeries}
                    candles={visibleCandles}
                    symbol={session.symbol}
                    timeframe={session.timeframe}
                    options={fxnSessionOptions}
                  />
                )}
                {isSessionComplete && (
                  <div className="absolute inset-x-8 top-8 z-50 rounded-3xl border border-accent/20 bg-black/60 p-6 text-sm text-white shadow-3xl backdrop-blur-2xl animate-in fade-in slide-in-from-top-4 duration-500">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="text-[10px] font-black uppercase tracking-[0.4em] text-accent">Analysis Ready</div>
                        <div className="mt-2 text-[14px] font-black text-zinc-100">Performance results converged. Leave or continue reviewing?</div>
                      </div>
                      <div className="flex flex-wrap gap-3">
                        <button onClick={() => setBottomPanel('analytics')} className="h-10 px-6 rounded-xl bg-accent text-black text-[10px] font-black uppercase tracking-widest hover:scale-105 transition-all">Review Stats</button>
                        <button onClick={handleExitSession} className="h-10 px-6 rounded-xl border border-white/10 bg-white/5 text-[10px] font-black uppercase tracking-widest hover:bg-white/10 transition-all">Exit Session</button>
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
          </div>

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

          <div className="hidden">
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

          {/* Redesigned Bottom Stats & Trading Bar */}
          <footer className="h-[210px] shrink-0 border-t border-white/5 bg-[#0a0b0d] flex flex-col">
            <div className="h-11 flex items-center justify-between border-b border-white/5 px-6">
              <div className="flex items-center gap-1.5">
                {(['trades', 'pine', 'analytics'] as const).map(tab => (
                  <button
                    key={tab}
                    onClick={() => setBottomPanel(tab)}
                    className={cn(
                      "h-8 px-4 rounded-lg text-[9px] font-black uppercase tracking-[0.2em] transition-all",
                      bottomPanel === tab
                        ? "bg-white text-black shadow-lg shadow-white/5"
                        : "text-zinc-500 hover:text-zinc-300 hover:bg-white/[0.03]"
                    )}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-6">
                <div className="flex items-center gap-4 text-[10px] font-black uppercase tracking-[0.1em] text-zinc-500 border-x border-white/5 px-6 h-11 tabular-nums">
                  {chartStatus ? (
                    <>
                      <span className="text-zinc-600">{chartStatus.time}</span>
                      <span className="text-emerald-500"><span className="text-zinc-700 mr-1.5">O</span>{Number(chartStatus.open ?? 0).toFixed(5)}</span>
                      <span className="text-zinc-300"><span className="text-zinc-700 mr-1.5">H</span>{Number(chartStatus.high ?? 0).toFixed(5)}</span>
                      <span className="text-zinc-300"><span className="text-zinc-700 mr-1.5">L</span>{Number(chartStatus.low ?? 0).toFixed(5)}</span>
                      <span className="text-sky-400"><span className="text-zinc-700 mr-1.5">C</span>{Number(chartStatus.close ?? 0).toFixed(5)}</span>
                    </>
                  ) : (
                    <span className="text-zinc-800 italic">No candle data</span>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 bg-black/40 border border-white/5 rounded-lg px-2 h-8">
                    <span className="text-[8px] font-black text-zinc-600 uppercase tracking-widest">LOTS</span>
                    <input
                      type="number"
                      step="0.01"
                      value={quickLotSize}
                      onChange={(e) => setQuickLotSize(Number(e.target.value) || 0.01)}
                      className="w-16 bg-transparent text-[10px] font-black text-white outline-none text-center"
                    />
                  </div>
                  <button
                    onClick={() => executeTrade({ direction: 'BUY', type: 'MARKET', lotSize: quickLotSize, riskPercent: 1, entryPrice: currentCandle?.close || 0, stopLoss: null, takeProfit: null })}
                    className="h-8 px-5 rounded-lg bg-emerald-500 text-black text-[9px] font-black uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-[0_0_15px_rgba(16,185,129,0.2)]"
                  >
                    BUY
                  </button>
                  <button
                    onClick={() => executeTrade({ direction: 'SELL', type: 'MARKET', lotSize: quickLotSize, riskPercent: 1, entryPrice: currentCandle?.close || 0, stopLoss: null, takeProfit: null })}
                    className="h-8 px-5 rounded-lg bg-red-500 text-white text-[9px] font-black uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-[0_0_15px_rgba(239,68,68,0.2)]"
                  >
                    SELL
                  </button>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-hidden flex flex-col">
              <div className="bg-black/20 px-6 py-2 border-b border-white/5 flex items-center justify-between text-[9px] font-black uppercase tracking-[0.2em] text-zinc-600">
                <div className="grid grid-cols-[100px_80px_140px_100px_140px_100px_80px_100px_80px] gap-4 w-full">
                  <span>Status</span>
                  <span>Side</span>
                  <span>Entry Time</span>
                  <span>Entry</span>
                  <span>Exit Time</span>
                  <span>Exit</span>
                  <span>Lots</span>
                  <span className="text-right">Profit</span>
                  <span className="text-right">RR</span>
                </div>
              </div>

              {bottomPanel === 'trades' && (
                <div className="flex-1 overflow-y-auto custom-scrollbar px-6">
                  {trades.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center gap-4 text-zinc-700 opacity-50">
                      <div className="w-12 h-12 rounded-full border-2 border-dashed border-zinc-800 flex items-center justify-center">
                        <TrendingUp className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-black uppercase tracking-widest">No trade activity recorded</span>
                    </div>
                  ) : (
                    <div className="divide-y divide-white/[0.03]">
                      {trades.slice().reverse().map(t => {
                        const openTime = formatInTimeZone(new Date(t.entry_time), chartTimezone, 'MMM d, HH:mm');
                        const closeTime = t.exit_time ? formatInTimeZone(new Date(t.exit_time), chartTimezone, 'MMM d, HH:mm') : '-';
                        const risk = t.stop_loss ? Math.abs(Number(t.entry_price) - Number(t.stop_loss)) : 0;
                        const reward = t.take_profit ? Math.abs(Number(t.take_profit) - Number(t.entry_price)) : 0;
                        const rr = risk > 0 ? (reward / risk).toFixed(2) : '-';
                        const isOpen = isTradeOpen(t);
                        const pnl = isOpen ? getOpenTradePnl(t) : Number(t.profit || 0);

                        return (
                          <div key={t.id} className="grid grid-cols-[100px_80px_140px_100px_140px_100px_80px_100px_80px_1fr] gap-4 py-3 text-[10px] items-center font-bold">
                            <span className={cn(
                              "uppercase text-[8px] font-black tracking-widest w-fit px-2 py-0.5 rounded",
                              isOpen ? "bg-emerald-500/10 text-emerald-500" : "bg-zinc-800/50 text-zinc-500"
                            )}>{t.status}</span>
                            <span className={cn("font-black uppercase tracking-widest", t.side === 'buy' ? "text-emerald-400" : "text-red-400")}>{t.side}</span>
                            <span className="text-zinc-500 tabular-nums">{openTime}</span>
                            <span className="text-zinc-200 tabular-nums">{Number(t.entry_price ?? 0).toFixed(5)}</span>
                            <span className="text-zinc-600 tabular-nums">{closeTime}</span>
                            <span className="text-zinc-500 tabular-nums">{t.exit_price ? Number(t.exit_price).toFixed(5) : '-'}</span>
                            <span className="text-zinc-400 tabular-nums">{Number(t.quantity || 0).toFixed(2)}</span>
                            <span className={cn("text-right font-black tabular-nums", pnl >= 0 ? "text-emerald-400" : "text-red-400")}>
                              {formatCurrency(pnl)}
                            </span>
                            <span className="text-right text-zinc-500 tabular-nums">{rr !== '-' ? `1:${rr}` : '-'}</span>
                            <div className="flex justify-end gap-2 px-4">
                              {isOpen && (
                                <button
                                  onClick={() => closeTrade(t.id, currentCandle?.close || 0, 'MANUAL')}
                                  className="text-red-500/40 hover:text-red-500 transition-colors"
                                  title="Close Trade"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {bottomPanel === 'pine' && (
                <div className="flex-1 grid grid-cols-[1fr_320px] gap-6 p-4">
                  <div className="relative group">
                    <textarea
                      value={pineSource}
                      onChange={(e) => setPineSource(e.target.value)}
                      className="w-full h-full resize-none rounded-xl border border-white/5 bg-black/40 p-4 text-[11px] font-mono leading-relaxed text-zinc-300 outline-none focus:border-accent/30 transition-all"
                      placeholder="// Enter indicator source code here..."
                    />
                    <div className="absolute right-4 bottom-4 text-[8px] font-black text-zinc-700 uppercase tracking-widest">Pine Editor</div>
                  </div>
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-[8px] font-black text-zinc-600 uppercase tracking-widest px-1">Indicator Name</label>
                      <input
                        value={pineName}
                        onChange={(e) => setPineName(e.target.value)}
                        className="h-10 w-full rounded-xl border border-white/5 bg-white/[0.02] px-4 text-[11px] font-black text-white outline-none focus:border-white/20 transition-all"
                        placeholder="Untitled Indicator"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[8px] font-black text-zinc-600 uppercase tracking-widest px-1">Permissions</label>
                      <select
                        value={pineAccess}
                        onChange={(e) => setPineAccess(e.target.value as any)}
                        className="h-10 w-full rounded-xl border border-white/5 bg-white/[0.02] px-4 text-[11px] font-black uppercase text-white outline-none appearance-none cursor-pointer"
                      >
                        <option className="bg-[#111]" value="private">Private</option>
                        <option className="bg-[#111]" value="public">Public</option>
                        <option className="bg-[#111]" value="authorized">Authorized</option>
                      </select>
                    </div>
                    <button
                      onClick={() => {
                        const name = (pineName || 'Untitled Indicator').trim();
                        const item = { id: crypto.randomUUID(), name, access: pineAccess, source: pineSource, enabled: true };
                        setCustomIndicators(prev => [item, ...prev.filter(ind => ind.name !== name)]);
                        setActiveIndicatorNames(prev => new Set(prev).add(item.name));
                        setIsIndicatorPanelOpen(true);
                      }}
                      className="h-11 w-full rounded-xl bg-white text-[10px] font-black uppercase tracking-[0.2em] text-black transition-all hover:scale-[1.02] active:scale-95 shadow-xl shadow-white/5 mt-2"
                    >
                      Apply Indicator
                    </button>
                  </div>
                </div>
              )}

              {bottomPanel === 'analytics' && (
                <div className="flex-1 grid grid-cols-5 gap-4 p-6">
                  {[
                    { label: 'EQUITY', value: formatCurrency(stats.equity), color: 'text-white' },
                    { label: 'WIN RATE', value: `${stats.winRate.toFixed(1)}%`, color: 'text-emerald-400' },
                    { label: 'PROFIT FACTOR', value: stats.profitFactor.toFixed(2), color: 'text-sky-400' },
                    { label: 'TOTAL TRADES', value: String(stats.totalTrades), color: 'text-zinc-300' },
                    { label: 'MAX DRAWDOWN', value: `${stats.maxDrawdown.toFixed(1)}%`, color: 'text-red-400' },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border border-white/5 bg-white/[0.02] p-5 flex flex-col justify-between hover:border-white/10 transition-all group">
                      <div className="text-[8px] font-black uppercase tracking-[0.2em] text-zinc-600 group-hover:text-zinc-400 transition-colors">{item.label}</div>
                      <div className={cn("text-xl font-black tabular-nums transition-transform group-hover:scale-105 origin-left", item.color)}>{item.value}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </footer>

          {/* Removed old overlay location */}
        </div>

        {/* Right Session Feed / Side-panel */}
        <aside className="w-[340px] shrink-0 bg-[#0a0b0d] border-l border-white/5 flex flex-col p-6 space-y-6 overflow-y-auto custom-scrollbar">
          <SessionTradingPanel balance={balance} currentPrice={currentCandle?.close || 0} symbol={session.symbol} onExecute={executeTrade} riskPerTradePct={session.risk_per_trade_pct} />

          <div className="flex-1 flex flex-col gap-5 overflow-hidden">
            <div className="flex bg-white/[0.03] p-1 rounded-xl border border-white/5">
              <button
                onClick={() => setActiveTab('open')}
                className={cn(
                  "flex-1 py-2 text-[9px] font-black uppercase tracking-[0.2em] transition-all rounded-lg",
                  activeTab === 'open' ? "bg-white text-black shadow-lg" : "text-zinc-500 hover:text-zinc-300"
                )}
              >
                OPEN
              </button>
              <button
                onClick={() => setActiveTab('closed')}
                className={cn(
                  "flex-1 py-2 text-[9px] font-black uppercase tracking-[0.2em] transition-all rounded-lg",
                  activeTab === 'closed' ? "bg-white text-black shadow-lg" : "text-zinc-500 hover:text-zinc-300"
                )}
              >
                HISTORY
              </button>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar pr-2">
              {activeTab === 'open' ? (
                <div className="space-y-4">
                  {trades.filter(isTradeOpen).length === 0 ? (
                    <div className="text-center py-12 text-[9px] font-black uppercase tracking-widest text-zinc-700">No active positions</div>
                  ) : trades.filter(isTradeOpen).map(t => (
                    <div key={t.id} className="p-5 bg-white/[0.02] border border-white/5 rounded-2xl flex flex-col gap-4 hover:border-white/10 transition-all group">
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-3">
                          <span className={cn(
                            "px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest",
                            t.side === 'buy' ? "bg-emerald-500/10 text-emerald-500" : "bg-red-500/10 text-red-500"
                          )}>
                            {t.side}
                          </span>
                          <span className="text-[10px] font-black text-zinc-400 tabular-nums">{Number(t.quantity).toFixed(2)} Lots</span>
                        </div>
                        <span className={cn("text-xs font-black tabular-nums", getOpenTradePnl(t) >= 0 ? "text-emerald-400" : "text-red-400")}>
                          {formatCurrency(getOpenTradePnl(t))}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-[9px] font-bold">
                        <div className="flex flex-col gap-1">
                          <span className="text-zinc-600 uppercase tracking-widest">Entry</span>
                          <span className="text-zinc-300 tabular-nums">{Number(t.entry_price ?? 0).toFixed(5)}</span>
                        </div>
                        <div className="flex flex-col gap-1 text-right">
                          <span className="text-zinc-600 uppercase tracking-widest">Mark</span>
                          <span className="text-zinc-300 tabular-nums">{(currentCandle?.close || 0).toFixed(5)}</span>
                        </div>
                      </div>
                      <button
                        onClick={() => closeTrade(t.id, currentCandle.close)}
                        className="w-full py-2.5 bg-red-500/10 text-red-500 rounded-xl text-[9px] font-black uppercase tracking-[0.2em] hover:bg-red-500 hover:text-white transition-all ring-1 ring-red-500/20"
                      >
                        FLATTEN POSITION
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  {trades.filter(isTradeClosed).length === 0 ? (
                    <div className="text-center py-12 text-[9px] font-black uppercase tracking-widest text-zinc-700">History empty</div>
                  ) : trades.filter(isTradeClosed).reverse().slice(0, 15).map(t => (
                    <div key={t.id} className="flex items-center justify-between p-4 bg-white/[0.01] border border-white/5 rounded-xl hover:bg-white/[0.03] transition-all">
                      <div className="flex flex-col gap-1">
                        <span className="text-[8px] font-black text-zinc-600 uppercase tracking-widest">{new Date(t.entry_time).toLocaleDateString()}</span>
                        <span className={cn("text-[10px] font-black uppercase", t.side === 'buy' ? "text-emerald-500" : "text-red-500")}>{t.side}</span>
                      </div>
                      <span className={cn("text-xs font-black tabular-nums", (t.profit || 0) >= 0 ? "text-emerald-400" : "text-red-400")}>
                        {formatCurrency(t.profit || 0)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {showStats && (
        <div className="fixed top-[80px] right-[360px] z-[10001] w-[280px] bg-[#0f1115]/95 backdrop-blur-2xl border border-white/10 rounded-2xl p-6 shadow-3xl animate-in fade-in zoom-in duration-300">
          <div className="flex items-center justify-between mb-6">
            <span className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-500">Live Diagnostics</span>
            <button onClick={() => setShowStats(false)} className="h-6 w-6 rounded-lg hover:bg-white/10 flex items-center justify-center transition-colors">
              <X className="w-3.5 h-3.5 text-zinc-500" />
            </button>
          </div>
          <div className="space-y-5">
            <div className="p-4 bg-white/[0.03] rounded-xl border border-white/5 group">
              <div className="text-[8px] font-black text-zinc-600 uppercase tracking-widest mb-1.5 group-hover:text-zinc-400 transition-colors">REAL-TIME EQUITY</div>
              <div className="text-2xl font-black text-white tabular-nums">{formatCurrency(stats.equity)}</div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 bg-white/[0.03] rounded-xl border border-white/5">
                <div className="text-[8px] font-black text-zinc-600 uppercase tracking-widest mb-1">WIN RATE</div>
                <div className="text-sm font-black text-emerald-400 tabular-nums">{stats.winRate.toFixed(1)}%</div>
              </div>
              <div className="p-4 bg-white/[0.03] rounded-xl border border-white/5">
                <div className="text-[8px] font-black text-zinc-600 uppercase tracking-widest mb-1">FACTOR</div>
                <div className="text-sm font-black text-sky-400 tabular-nums">{stats.profitFactor.toFixed(2)}</div>
              </div>
            </div>
            <div className="p-4 bg-white/[0.03] rounded-xl border border-white/5">
              <div className="text-[8px] font-black text-zinc-600 uppercase tracking-widest mb-1.5">MAX DRAWDOWN</div>
              <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden mt-2">
                <div className="h-full bg-red-500/50 transition-all duration-1000" style={{ width: `${Math.min(100, stats.maxDrawdown)}%` }} />
              </div>
              <div className="mt-2 text-[10px] font-black text-red-400 tabular-nums">{stats.maxDrawdown.toFixed(2)}%</div>
            </div>
          </div>
        </div>
      )}

      {isNewsPanelOpen && (
        <div className="fixed right-6 top-20 z-[10001] w-[400px] bg-[#0f1115] border border-white/10 rounded-2xl shadow-3xl p-6 animate-in slide-in-from-right-4 duration-300">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-sm font-black uppercase tracking-[0.2em] text-white">Event Horizon</h3>
            <button onClick={() => setIsNewsPanelOpen(false)}><X className="w-4 h-4 text-zinc-500" /></button>
          </div>
          <div className="space-y-4">
            {[
              ['10:00 AM', 'ISM Manufacturing PMI', 'A:-- P:50.9 F:50.5', 'HIGH', 'US'],
              ['05:00 AM', 'Core Harmonized CPI MoM', 'A:-- P:-0.9 F:', 'HIGH', 'EU'],
              ['08:30 AM', 'Construction Spending', 'A:-- P:0.5 F:0.2', 'MED', 'US'],
            ].map(row => (
              <div key={row[1]} className="p-4 bg-white/[0.02] rounded-xl border border-white/5 hover:border-white/10 transition-all">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[9px] font-black text-zinc-500 uppercase tracking-widest">{row[0]}</span>
                  <span className={cn(
                    "text-[8px] font-black px-2 py-0.5 rounded",
                    row[3] === 'HIGH' ? "bg-red-500/10 text-red-500" : "bg-orange-500/10 text-orange-500"
                  )}>{row[3]}</span>
                </div>
                <div className="text-[11px] font-black text-white">{row[1]}</div>
                <div className="mt-1.5 text-[9px] font-bold text-zinc-600 tabular-nums">{row[2]} <span className="ml-2 text-zinc-400">· {row[4]}</span></div>
              </div>
            ))}
          </div>
        </div>
      )}

      {isOrderPanelOpen && (
        <div className="fixed inset-0 z-[10002] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-[400px] bg-[#0f1115] border border-white/10 rounded-3xl shadow-3xl p-8 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-sm font-black uppercase tracking-[0.2em] text-white">Smart Execute</h3>
              <button onClick={() => setIsOrderPanelOpen(false)} className="text-zinc-500 hover:text-white transition-colors"><X className="w-5 h-5" /></button>
            </div>

            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[8px] font-black text-zinc-600 uppercase tracking-widest px-1">STOP LOSS</label>
                  <input className="w-full bg-black/40 border border-white/5 rounded-xl p-4 text-white font-mono text-sm outline-none focus:border-red-500/30 transition-all" defaultValue={(Number(currentCandle?.close || 1) * 0.998).toFixed(5)} />
                </div>
                <div className="space-y-2">
                  <label className="text-[8px] font-black text-zinc-600 uppercase tracking-widest px-1">TAKE PROFIT</label>
                  <input className="w-full bg-black/40 border border-white/5 rounded-xl p-4 text-white font-mono text-sm outline-none focus:border-emerald-500/30 transition-all" defaultValue={(Number(currentCandle?.close || 1) * 1.003).toFixed(5)} />
                </div>
              </div>

              <div className="p-4 bg-white/[0.02] border border-white/5 rounded-2xl">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[9px] font-black text-zinc-500 uppercase tracking-widest">Risk Allocation</span>
                  <span className="text-[10px] font-black text-accent uppercase tracking-widest">{session.risk_per_trade_pct}%</span>
                </div>
                <div className="h-1.5 w-full bg-black/40 rounded-full overflow-hidden">
                  <div className="h-full bg-accent/50" style={{ width: `${session.risk_per_trade_pct * 10}%` }} />
                </div>
              </div>

              <div className="flex flex-col gap-3 pt-4">
                <button
                  onClick={() => {
                    executeTrade({ direction: 'BUY', type: 'MARKET', lotSize: quickLotSize, riskPercent: session.risk_per_trade_pct || 1, entryPrice: currentCandle?.close || 0 });
                    setIsOrderPanelOpen(false);
                  }}
                  className="w-full py-4 bg-emerald-500 text-black rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:scale-[1.02] active:scale-95 transition-all shadow-xl shadow-emerald-500/10"
                >
                  Confirm Purchase
                </button>
                <button
                  onClick={() => setIsOrderPanelOpen(false)}
                  className="w-full py-4 bg-white/5 text-zinc-400 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-white/10 transition-all"
                >
                  Cancel Order
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isJournalPanelOpen && (
        <div className="fixed inset-0 z-[10002] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-[600px] h-[80vh] bg-[#0a0b0d] border border-white/10 rounded-[32px] shadow-3xl p-10 flex flex-col overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="flex items-center justify-between mb-8 shrink-0">
              <div>
                <h3 className="text-lg font-black uppercase tracking-[0.2em] text-white">Entry Log</h3>
                <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest mt-1">REPLICATE SUCCESS · ANALYZE FAILURE</p>
              </div>
              <button onClick={() => setIsJournalPanelOpen(false)} className="h-10 w-10 bg-white/5 rounded-full flex items-center justify-center hover:bg-white/10 transition-all"><X className="w-5 h-5 text-zinc-500" /></button>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar pr-4 space-y-8">
              <div className="grid grid-cols-3 gap-6">
                {[
                  { label: 'SYMBOL', value: session.symbol },
                  { label: 'PRICE', value: (currentCandle?.close || 0).toFixed(5) },
                  { label: 'DATE', value: new Date().toLocaleDateString() },
                ].map(i => (
                  <div key={i.label} className="p-4 bg-white/[0.02] border border-white/5 rounded-2xl">
                    <div className="text-[8px] font-black text-zinc-600 uppercase tracking-widest mb-1">{i.label}</div>
                    <div className="text-xs font-black text-white">{i.value}</div>
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <label className="text-[9px] font-black text-zinc-500 uppercase tracking-widest ml-1">Cognitive Analysis</label>
                <textarea className="w-full h-40 bg-black/40 border border-white/5 rounded-[24px] p-6 text-sm text-zinc-300 outline-none focus:border-accent/30 transition-all leading-relaxed" placeholder="Describe your psychological state and technical confluence..." />
              </div>

              <div className="h-48 border-2 border-dashed border-white/5 rounded-[24px] flex flex-col items-center justify-center gap-4 bg-white/[0.01] hover:bg-white/[0.02] transition-all cursor-pointer">
                <div className="h-12 w-12 rounded-full bg-white/5 flex items-center justify-center text-zinc-400"><Plus className="w-6 h-6" /></div>
                <span className="text-[9px] font-black text-zinc-600 uppercase tracking-widest">Attach Market Snapshot</span>
              </div>
            </div>

            <div className="pt-8 shrink-0 flex justify-end gap-4 border-t border-white/5 mt-8">
              <button onClick={() => setIsJournalPanelOpen(false)} className="px-8 py-3 bg-white/5 text-zinc-400 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-white/10 transition-all">Discard</button>
              <button className="px-10 py-3 bg-accent text-black rounded-xl text-[10px] font-black uppercase tracking-widest hover:scale-105 transition-all">Save Log</button>
            </div>
          </div>
        </div>
      )}

      {isSymbolSearchOpen && (
        <div className="fixed inset-0 z-[10005] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-[500px] bg-[#0f1115] border border-white/10 rounded-3xl shadow-3xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-white/5 flex items-center justify-between">
              <h3 className="text-sm font-black uppercase tracking-[0.2em] text-white">Symbol Search</h3>
              <button onClick={() => setIsSymbolSearchOpen(false)} className="text-zinc-500 hover:text-white transition-colors"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-4 bg-black/20">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                <input
                  autoFocus
                  className="w-full bg-white/5 border border-white/10 rounded-2xl pl-12 pr-4 py-4 text-white outline-none focus:border-sky-500/30 transition-all font-bold uppercase tracking-widest placeholder:text-zinc-700"
                  placeholder="Search pairs, metals, crypto..."
                  onChange={(e) => {
                    // Logic to filter symbols if needed
                  }}
                />
              </div>
            </div>
            <div className="max-h-[400px] overflow-y-auto custom-scrollbar p-2">
              {symbols.map(s => (
                <button
                  key={s}
                  onClick={async () => {
                    if (confirm(`Switch current session to ${s}? All progress will be saved.`)) {
                      await saveSessionProgress();
                      await backtestSessionService.updateSession(session.id, { symbol: s });
                      window.location.reload();
                    }
                  }}
                  className="w-full flex items-center justify-between p-4 rounded-2xl hover:bg-white/[0.03] transition-all group"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center text-xs font-black text-zinc-400 group-hover:bg-sky-500/20 group-hover:text-sky-400 transition-all">
                      {s.slice(0, 2)}
                    </div>
                    <div className="flex flex-col items-start">
                      <span className="text-sm font-black text-white group-hover:text-sky-400 transition-colors uppercase tracking-widest">{s}</span>
                      <span className="text-[10px] font-black text-zinc-600 uppercase tracking-widest mt-0.5">Market Pair</span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-700 group-hover:text-sky-400 group-hover:translate-x-1 transition-all" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <IndicatorPanel activeIndicators={activeIndicatorNames} customIndicators={customIndicators} onToggle={handleToggleIndicator} onOpenSettings={(name) => name === 'Session Range' && setIsSessionSettingsOpen(true)} isOpen={isIndicatorPanelOpen} onTogglePanel={() => setIsIndicatorPanelOpen(!isIndicatorPanelOpen)} />
      <SessionIndicatorSettings
        isOpen={isSessionSettingsOpen}
        onClose={() => setIsSessionSettingsOpen(false)}
        onSave={(options) => {
          setSessionIndicatorOptions(options);
          setFxnSessionOptions({
            showAsian: options.sessions?.[0]?.enabled ?? true,
            showLondon: options.sessions?.[1]?.enabled ?? true,
            showNY: options.sessions?.[2]?.enabled ?? true,
            showPrevDayHiLo: options.showDailyDivider ?? true,
            estUtcOffset: 5,
          });
        }}
        initialOptions={sessionIndicatorOptions}
      />
    </div>
  );
}
