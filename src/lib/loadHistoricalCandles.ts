import { supabase } from './supabase';
import { loadM1Candles, Candle } from './candleLoader';

export interface LoadCandlesResult {
  historicalCandles: any[];  // before session start — shown dimmed
  sessionCandles:    any[];  // from session start — the actual replay
  hasHistory:        boolean;
  historyMessage:    string | null;
  availableRange?: { from: string; to: string };
}

const LOOKBACK_BARS = 500; // default lookback

const TF_SECONDS: Record<string, number> = {
  M1: 60, M5: 300, M15: 900, M30: 1800, H1: 3600, H4: 14400, D1: 86400
};

export const DATA_RANGES: Record<string, Record<string, { from: string; to: string }>> = {
  XAUUSD: {
    M1:  { from: '2015-01-02', to: '2026-05-06' },
    M5:  { from: '2024-12-04', to: '2026-05-06' },
    M15: { from: '2022-02-09', to: '2026-05-06' },
    M30: { from: '2017-11-15', to: '2026-05-06' },
    H1:  { from: '2009-08-24', to: '2026-05-06' },
    H4:  { from: '2009-08-04', to: '2026-05-06' },
    D1:  { from: '2009-08-04', to: '2026-05-06' },
  },
  EURUSD: {
    H1: { from: '2010-04-23', to: '2026-05-06' },
    D1: { from: '2010-04-22', to: '2026-05-06' },
    M1: { from: '2015-01-01', to: '2025-12-31' },
  },
};

export async function loadCandlesWithHistory(
  symbol:     string,
  timeframe:  string,
  startDate:  string,
  endDate:    string,
  lookback:   number = LOOKBACK_BARS,
  onProgress: (msg: string, pct: number) => void
): Promise<LoadCandlesResult> {
  const normSymbol = symbol.toUpperCase();
  const normTF = timeframe.toUpperCase();

  onProgress(`Checking data availability...`, 5);

  // 1. Get first and last candle to show availability
  const { data: rangeData } = await supabase
    .from('candles')
    .select('time')
    .eq('symbol', normSymbol)
    .eq('timeframe', normTF)
    .order('time', { ascending: true })
    .limit(1);

  const { data: rangeDataEnd } = await supabase
    .from('candles')
    .select('time')
    .eq('symbol', normSymbol)
    .eq('timeframe', normTF)
    .order('time', { ascending: false })
    .limit(1);

  const dbEarliest = rangeData?.[0]?.time ?? null;
  const dbLatest   = rangeDataEnd?.[0]?.time ?? null;

  const availableRange = dbEarliest && dbLatest ? {
    from: new Date(dbEarliest).toISOString().split('T')[0],
    to: new Date(dbLatest).toISOString().split('T')[0]
  } : undefined;

  if (!dbEarliest) {
    return {
      historicalCandles: [],
      sessionCandles:    [],
      hasHistory:        false,
      historyMessage: `No data available for ${symbol} ${timeframe}.`,
      availableRange
    };
  }

  const sessionStart = new Date(startDate);
  const dataStart    = new Date(availableRange?.from || dbEarliest);

  let historicalCandles: any[] = [];
  let historyMessage: string | null = null;

  // 2. Load History
  if (sessionStart <= dataStart) {
    historyMessage = `No context available before ${startDate}. Data begins on ${availableRange?.from}.`;
  } else {
    onProgress(`Loading historical context...`, 15);
    
    // For M1, we might want to use storage-backed loader if it's very old
    if (normTF === 'M1') {
        // Using a 7-day window for history search (sufficient for 10,000 M1 candles)
        const histStart = new Date(sessionStart);
        histStart.setDate(histStart.getDate() - 7);
        const m1Hist = await loadM1Candles(normSymbol, histStart.toISOString(), startDate, (p) => onProgress(p.message, 15 + p.percent * 0.2));
       historicalCandles = m1Hist.slice(-lookback);
    } else {
      const { data: hist } = await supabase
        .from('candles')
        .select('time, open, high, low, close, volume')
        .eq('symbol', normSymbol)
        .eq('timeframe', normTF)
        .lt('time', startDate)
        .order('time', { ascending: false })
        .limit(lookback);
      
      historicalCandles = (hist ?? []).reverse();
    }
  }

  // 3. Load Session
  onProgress(`Loading session data...`, 40);
  let sessionCandles: any[] = [];

  const sessionEndStr = endDate.includes('T') ? endDate : `${endDate}T23:59:59Z`;

  if (normTF === 'M1') {
     sessionCandles = await loadM1Candles(normSymbol, startDate, sessionEndStr, (p) => onProgress(p.message, 40 + p.percent * 0.6));
  } else {
    const { data } = await supabase
      .from('candles')
      .select('time, open, high, low, close, volume')
      .eq('symbol', normSymbol)
      .eq('timeframe', normTF)
      .gte('time', startDate)
      .lte('time', sessionEndStr)
      .order('time', { ascending: true });
    sessionCandles = data ?? [];
  }

  onProgress(`Processing data...`, 95);

  return {
    historicalCandles,
    sessionCandles,
    hasHistory: historicalCandles.length > 0,
    historyMessage,
    availableRange
  };
}
