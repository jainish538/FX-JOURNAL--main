import { supabase } from './supabase';
import { loadM1Candles, Candle } from './candleLoader';
import { buildTimeframe } from './buildTimeframe';

export interface LoadCandlesResult {
  historicalCandles: any[];  // before session start — shown dimmed
  sessionCandles:    any[];  // from session start — the actual replay
  hasHistory:        boolean;
  historyMessage:    string | null;
  availableRange?: { from: string; to: string };
}

const LOOKBACK_BARS = 5000; // Increased default lookback for better scrollback experience

const TF_SECONDS: Record<string, number> = {
  M1: 60, M5: 300, M15: 900, M30: 1800, H1: 3600, H4: 14400, D1: 86400
};

function sortCandles(candles: any[]): any[] {
  return [...candles]
    .sort((a, b) => {
      const ta = typeof a.time === 'number' ? a.time : Math.floor(new Date(a.time).getTime() / 1000);
      const tb = typeof b.time === 'number' ? b.time : Math.floor(new Date(b.time).getTime() / 1000);
      return ta - tb;
    })
    .filter((c, i, arr) => {
      if (i === 0) return true;
      const t = typeof c.time === 'number' ? c.time : Math.floor(new Date(c.time).getTime() / 1000);
      const prev = arr[i - 1];
      const pt = typeof prev.time === 'number' ? prev.time : Math.floor(new Date(prev.time).getTime() / 1000);
      return t !== pt;
    });
}

function splitHistoryAndSession(candles: any[], startDate: string, lookback: number) {
  const startUnix = Math.floor(new Date(startDate).getTime() / 1000);
  const sorted = sortCandles(candles);
  const historicalCandles = sorted.filter((c) => {
    const t = typeof c.time === 'number' ? c.time : Math.floor(new Date(c.time).getTime() / 1000);
    return t < startUnix;
  }).slice(-lookback);
  const sessionCandles = sorted.filter((c) => {
    const t = typeof c.time === 'number' ? c.time : Math.floor(new Date(c.time).getTime() / 1000);
    return t >= startUnix;
  });
  return { historicalCandles, sessionCandles };
}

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
  XAGUSD: {
    M1:  { from: '2015-01-02', to: '2026-05-06' },
    M5:  { from: '2024-12-04', to: '2026-05-06' },
    M15: { from: '2022-02-09', to: '2026-05-06' },
    M30: { from: '2017-11-15', to: '2026-05-06' },
    H1:  { from: '2009-08-24', to: '2026-05-06' },
    H4:  { from: '2009-08-04', to: '2026-05-06' },
    D1:  { from: '2009-08-04', to: '2026-05-06' },
  },
};


export async function loadCandlesWithHistory(
  symbol:     string,
  timeframe:  string,
  startDate:  string,
  endDate:    string,
  lookback:   number = LOOKBACK_BARS,
  onProgress: (msg: string, pct: number) => void,
  chartTimezone: string = 'UTC'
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
    const mappedRange = DATA_RANGES[normSymbol]?.[normTF] ?? DATA_RANGES[normSymbol]?.M1;
    if (!mappedRange) {
      return {
        historicalCandles: [],
        sessionCandles:    [],
        hasHistory:        false,
        historyMessage: `No data available for ${symbol} ${timeframe}.`,
        availableRange
      };
    }

    try {
      onProgress(`Loading storage-backed ${normSymbol} ${normTF} data...`, 10);
      const histStart = new Date(startDate);
      histStart.setUTCSeconds(histStart.getUTCSeconds() - lookback * (TF_SECONDS[normTF] ?? 60));
      const rawM1 = await loadM1Candles(normSymbol, histStart.toISOString(), endDate, (p) =>
        onProgress(p.message, 10 + p.percent * 0.8)
      );
      const candles = normTF === 'M1'
        ? rawM1
        : buildTimeframe(rawM1 as Candle[], normTF, chartTimezone) as unknown as Candle[];
      const split = splitHistoryAndSession(candles, startDate, lookback);
      return {
        ...split,
        hasHistory: split.historicalCandles.length > 0,
        historyMessage: split.historicalCandles.length ? null : `No context available before ${startDate}.`,
        availableRange: mappedRange,
      };
    } catch (error) {
      return {
        historicalCandles: [],
        sessionCandles:    [],
        hasHistory:        false,
        historyMessage: `No data available for ${symbol} ${timeframe}.`,
        availableRange: mappedRange
      };
    }
  }

  const sessionStart = new Date(startDate);
  const dataStart    = new Date(availableRange?.from || dbEarliest);

  // 2. Load History and Session in Parallel
  onProgress(`Fetching market snapshot...`, 15);

  const [historicalData, sessionData] = await Promise.all([
    (async () => {
      if (sessionStart <= dataStart) {
        return { candles: [], message: `No context available before ${startDate}. Data begins on ${availableRange?.from || dbEarliest}.` };
      }
      
      if (normTF === 'M1') {
        const histStart = new Date(sessionStart);
        histStart.setDate(histStart.getDate() - 30); // Load 30 days of context for M1
        const m1Hist = await loadM1Candles(normSymbol, histStart.toISOString(), startDate, (p) => {
           onProgress(p.message, 15 + p.percent * 0.15);
        });
        return { candles: m1Hist.slice(-lookback), message: null };
      } else {
        const { data: hist } = await supabase
          .from('candles')
          .select('time, open, high, low, close, volume')
          .eq('symbol', normSymbol)
          .eq('timeframe', normTF)
          .lt('time', startDate)
          .order('time', { ascending: false })
          .limit(lookback);
        return { candles: (hist ?? []).reverse(), message: null };
      }
    })(),

    (async () => {
      const sessionEndStr = endDate.includes('T') ? endDate : `${endDate}T23:59:59Z`;
      if (normTF === 'M1') {
        return await loadM1Candles(normSymbol, startDate, sessionEndStr, (p) => {
           onProgress(p.message, 30 + p.percent * 0.6);
        });
      } else {
        const { data } = await supabase
          .from('candles')
          .select('time, open, high, low, close, volume')
          .eq('symbol', normSymbol)
          .eq('timeframe', normTF)
          .gte('time', startDate)
          .lte('time', sessionEndStr)
          .order('time', { ascending: true });
        return data ?? [];
      }
    })()
  ]);

  onProgress(`Finalizing price action...`, 95);

  return {
    historicalCandles: historicalData.candles,
    sessionCandles:    sessionData,
    hasHistory:        historicalData.candles.length > 0,
    historyMessage:    historicalData.message,
    availableRange
  };
}
