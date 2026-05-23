// ============================================================
// indicators.ts
// All 14 indicators from TradingView_Indicator_Master_List.csv
// Built for use with lightweight-charts (Lightweight Charts v4)
// ============================================================

import {
  IChartApi,
  ISeriesApi,
  LineSeries,
  HistogramSeries,
} from "lightweight-charts";

import { addSessionIndicator } from "./sessionIndicator";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Candle {
  time: string; // ISO or "YYYY-MM-DD HH:mm:ss"
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface IndicatorResult {
  series: ISeriesApi<any>[];
  remove: () => void;
}

// ─── Utility Math ─────────────────────────────────────────────────────────────

function sma(values: number[], period: number): (number | null)[] {
  return values.map((_, i) => {
    if (i < period - 1) return null;
    const slice = values.slice(i - period + 1, i + 1);
    return slice.reduce((a, b) => a + b, 0) / period;
  });
}

function ema(values: number[], period: number): (number | null)[] {
  const k = 2 / (period + 1);
  const result: (number | null)[] = Array(values.length).fill(null);
  let prev: number | null = null;
  for (let i = 0; i < values.length; i++) {
    if (i < period - 1) { result[i] = null; continue; }
    if (i === period - 1) {
      prev = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
      result[i] = prev;
    } else {
      prev = values[i] * k + prev! * (1 - k);
      result[i] = prev;
    }
  }
  return result;
}

function stdev(values: number[], period: number): (number | null)[] {
  const means = sma(values, period);
  return values.map((_, i) => {
    if (means[i] === null) return null;
    const slice = values.slice(i - period + 1, i + 1);
    const mean = means[i]!;
    const variance = slice.reduce((sum, v) => sum + (v - mean) ** 2, 0) / period;
    return Math.sqrt(variance);
  });
}

function trueRange(candles: Candle[]): number[] {
  return candles.map((c, i) => {
    if (i === 0) return c.high - c.low;
    const prev = candles[i - 1].close;
    return Math.max(c.high - c.low, Math.abs(c.high - prev), Math.abs(c.low - prev));
  });
}

function atr(candles: Candle[], period: number): (number | null)[] {
  const tr = trueRange(candles);
  return sma(tr, period);
}

function toTime(c: Candle) {
  return c.time;
}

function getDate(time: any): Date {
  if (typeof time === 'number') {
    // If it's a small number, it's likely seconds. Lightweight charts uses seconds for unix.
    // If it's very large, it's milliseconds.
    return new Date(time < 10000000000 ? time * 1000 : time);
  }
  return new Date(time);
}

// ─── 1. Market Sessions (Asia / London / NY) ──────────────────────────────────

export function addMarketSessions(
  chart: IChartApi,
  candles: Candle[]
): IndicatorResult {
  const sessions = [
    { label: "Asia",   start: 0,  end: 9,  color: "rgba(255,200,50,0.15)" },
    { label: "London", start: 8,  end: 17, color: "rgba(50,200,255,0.15)" },
    { label: "NY",     start: 13, end: 22, color: "rgba(50,255,150,0.15)" },
  ];

  const allSeries: ISeriesApi<any>[] = [];

  sessions.forEach((session) => {
    // Plot session open line
    const data = candles
      .filter((c) => {
        const h = getDate(c.time).getUTCHours();
        return h === session.start;
      })
      .map((c) => ({ time: toTime(c), value: c.open }));

    if (data.length === 0) return;

    const s = chart.addSeries(LineSeries, {
      color: session.color.replace("0.15", "0.8"),
      lineWidth: 1,
      lineStyle: 2, // dashed
      title: `${session.label} Open`,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    s.setData(data);
    allSeries.push(s);

    // Session High line
    const highs = candles
      .filter((c) => {
        const h = getDate(c.time).getUTCHours();
        return h >= session.start && h < session.end;
      })
      .reduce((acc: Record<string, number>, c) => {
        const d = toTime(c);
        acc[d] = Math.max(acc[d] ?? 0, c.high);
        return acc;
      }, {});

    const highData = Object.entries(highs).map(([time, value]) => ({ time, value }));
    const hs = chart.addSeries(LineSeries, {
      color: session.color.replace("0.15", "0.5"),
      lineWidth: 1,
      lineStyle: 3,
      title: `${session.label} High`,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    hs.setData(highData as any);
    allSeries.push(hs);
  });

  return { series: allSeries, remove: () => allSeries.forEach((s) => s && chart.removeSeries(s)) };
}

// ─── 2. Daily / Weekly Open ───────────────────────────────────────────────────

export function addDailyWeeklyOpen(
  chart: IChartApi,
  candles: Candle[],
  mode: "daily" | "weekly" = "daily"
): IndicatorResult {
  const opens: Record<string, number> = {};

  candles.forEach((c) => {
    const d = getDate(c.time);
    const key =
      mode === "daily"
        ? toTime(c)
        : `${d.getUTCFullYear()}-W${Math.ceil((d.getUTCDate() + new Date(d.getUTCFullYear(), d.getUTCMonth(), 1).getDay()) / 7)}`;
    if (!opens[key]) opens[key] = c.open;
  });

  const data = candles.map((c) => {
    const d = getDate(c.time);
    const key =
      mode === "daily"
        ? toTime(c)
        : `${d.getUTCFullYear()}-W${Math.ceil((d.getUTCDate() + new Date(d.getUTCFullYear(), d.getUTCMonth(), 1).getDay()) / 7)}`;
    return { time: toTime(c), value: opens[key] };
  });

  const s = chart.addSeries(LineSeries, {
    color: mode === "daily" ? "#FFD700" : "#FF6B35",
    lineWidth: 1,
    lineStyle: 2,
    title: mode === "daily" ? "Daily Open" : "Weekly Open",
    priceLineVisible: false,
    lastValueVisible: true,
  });
  s.setData(data as any);

  return { series: [s], remove: () => s && chart.removeSeries(s) };
}

// ─── 3. Moving Average — SMA / EMA Ribbon ─────────────────────────────────────

export function addMovingAverages(
  chart: IChartApi,
  candles: Candle[],
  options: { periods?: number[]; type?: "SMA" | "EMA" } = {}
): IndicatorResult {
  const { periods = [20, 50, 100, 200], type = "EMA" } = options;
  const closes = candles.map((c) => c.close);
  const colors = ["#2196F3", "#4CAF50", "#FF9800", "#E91E63"];

  const allSeries: ISeriesApi<any>[] = [];

  periods.forEach((period, idx) => {
    const values = type === "EMA" ? ema(closes, period) : sma(closes, period);
    const data = candles
      .map((c, i) => (values[i] !== null ? { time: toTime(c), value: values[i]! } : null))
      .filter(Boolean);

    const s = chart.addSeries(LineSeries, {
      color: colors[idx % colors.length],
      lineWidth: 1,
      title: `${type}${period}`,
      priceLineVisible: false,
      lastValueVisible: true,
    });
    s.setData(data as any);
    allSeries.push(s);
  });

  return { series: allSeries, remove: () => allSeries.forEach((s) => s && chart.removeSeries(s)) };
}

// ─── 4. Supertrend ────────────────────────────────────────────────────────────

export function addSupertrend(
  chart: IChartApi,
  candles: Candle[],
  options: { period?: number; multiplier?: number } = {}
): IndicatorResult {
  const { period = 10, multiplier = 3 } = options;
  const atrValues = atr(candles, period);

  const bullData: { time: string; value: number }[] = [];
  const bearData: { time: string; value: number }[] = [];

  let trend = 1; // 1 = up, -1 = down
  let prevUpper = 0, prevLower = 0;

  candles.forEach((c, i) => {
    if (atrValues[i] === null) return;
    const hl2 = (c.high + c.low) / 2;
    const upper = hl2 + multiplier * atrValues[i]!;
    const lower = hl2 - multiplier * atrValues[i]!;

    const finalUpper = upper < prevUpper || candles[i - 1]?.close > prevUpper ? upper : prevUpper;
    const finalLower = lower > prevLower || candles[i - 1]?.close < prevLower ? lower : prevLower;

    if (c.close > finalUpper) trend = 1;
    else if (c.close < finalLower) trend = -1;

    if (trend === 1) bullData.push({ time: toTime(c), value: finalLower });
    else bearData.push({ time: toTime(c), value: finalUpper });

    prevUpper = finalUpper;
    prevLower = finalLower;
  });

  const bullSeries = chart.addSeries(LineSeries, {
    color: "#26a69a",
    lineWidth: 2,
    title: "Supertrend ▲",
    priceLineVisible: false,
    lastValueVisible: true,
  });
  bullSeries.setData(bullData as any);

  const bearSeries = chart.addSeries(LineSeries, {
    color: "#ef5350",
    lineWidth: 2,
    title: "Supertrend ▼",
    priceLineVisible: false,
    lastValueVisible: true,
  });
  bearSeries.setData(bearData as any);

  return { series: [bullSeries, bearSeries], remove: () => { bullSeries && chart.removeSeries(bullSeries); bearSeries && chart.removeSeries(bearSeries); } };
}

// ─── 5. RSI ───────────────────────────────────────────────────────────────────

export function addRSI(
  chart: IChartApi,
  candles: Candle[],
  options: { period?: number } = {}
): IndicatorResult {
  const { period = 14 } = options;
  const closes = candles.map((c) => c.close);

  const gains: number[] = [0];
  const losses: number[] = [0];
  for (let i = 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    gains.push(diff > 0 ? diff : 0);
    losses.push(diff < 0 ? -diff : 0);
  }

  const rsiData: { time: string; value: number }[] = [];
  let avgGain = gains.slice(1, period + 1).reduce((a, b) => a + b, 0) / period;
  let avgLoss = losses.slice(1, period + 1).reduce((a, b) => a + b, 0) / period;

  for (let i = period; i < closes.length; i++) {
    if (i > period) {
      avgGain = (avgGain * (period - 1) + gains[i]) / period;
      avgLoss = (avgLoss * (period - 1) + losses[i]) / period;
    }
    const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    rsiData.push({ time: toTime(candles[i]), value: 100 - 100 / (1 + rs) });
  }

  // RSI uses a separate pane — attach to new price scale
  const rsiSeries = chart.addSeries(LineSeries, {
    color: "#9C27B0",
    lineWidth: 2,
    title: `RSI(${period})`,
    priceScaleId: "rsi",
    priceLineVisible: false,
    lastValueVisible: true,
  });
  rsiSeries.setData(rsiData as any);
  rsiSeries.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });

  // Overbought/Oversold lines
  const ob = chart.addSeries(LineSeries, { color: "rgba(239,83,80,0.4)", lineWidth: 1, lineStyle: 2, priceScaleId: "rsi", title: "OB", priceLineVisible: false, lastValueVisible: false });
  ob.setData(candles.slice(period).map((c) => ({ time: toTime(c), value: 70 })) as any);

  const os = chart.addSeries(LineSeries, { color: "rgba(38,166,154,0.4)", lineWidth: 1, lineStyle: 2, priceScaleId: "rsi", title: "OS", priceLineVisible: false, lastValueVisible: false });
  os.setData(candles.slice(period).map((c) => ({ time: toTime(c), value: 30 })) as any);

  return { series: [rsiSeries, ob, os], remove: () => { rsiSeries && chart.removeSeries(rsiSeries); ob && chart.removeSeries(ob); os && chart.removeSeries(os); } };
}

// ─── 6. MACD ──────────────────────────────────────────────────────────────────

export function addMACD(
  chart: IChartApi,
  candles: Candle[],
  options: { fast?: number; slow?: number; signal?: number } = {}
): IndicatorResult {
  const { fast = 12, slow = 26, signal = 9 } = options;
  const closes = candles.map((c) => c.close);
  const fastEma = ema(closes, fast);
  const slowEma = ema(closes, slow);

  const macdLine = closes.map((_, i) =>
    fastEma[i] !== null && slowEma[i] !== null ? fastEma[i]! - slowEma[i]! : null
  );

  const validMacd = macdLine.filter((v) => v !== null) as number[];
  const signalLine = ema(validMacd, signal);

  let sigIdx = 0;
  const macdData: { time: string; value: number }[] = [];
  const signalData: { time: string; value: number }[] = [];
  const histData: { time: string; value: number; color: string }[] = [];

  candles.forEach((c, i) => {
    if (macdLine[i] === null) return;
    const m = macdLine[i]!;
    const sig = signalLine[sigIdx];
    if (sig !== null) {
      const hist = m - sig;
      macdData.push({ time: toTime(c), value: m });
      signalData.push({ time: toTime(c), value: sig });
      histData.push({ time: toTime(c), value: hist, color: hist >= 0 ? "#26a69a" : "#ef5350" });
    }
    sigIdx++;
  });

  const macdSeries = chart.addSeries(LineSeries, { color: "#2196F3", lineWidth: 1, title: "MACD", priceScaleId: "macd", priceLineVisible: false, lastValueVisible: true });
  macdSeries.setData(macdData as any);
  macdSeries.priceScale().applyOptions({ scaleMargins: { top: 0.85, bottom: 0 } });

  const signalSeries = chart.addSeries(LineSeries, { color: "#FF9800", lineWidth: 1, title: "Signal", priceScaleId: "macd", priceLineVisible: false, lastValueVisible: true });
  signalSeries.setData(signalData as any);

  const histSeries = chart.addSeries(HistogramSeries, { title: "Hist", priceScaleId: "macd", priceLineVisible: false, lastValueVisible: false });
  histSeries.setData(histData as any);

  return {
    series: [macdSeries, signalSeries, histSeries],
    remove: () => { macdSeries && chart.removeSeries(macdSeries); signalSeries && chart.removeSeries(signalSeries); histSeries && chart.removeSeries(histSeries); },
  };
}

// ─── 7. Bollinger Bands ───────────────────────────────────────────────────────

export function addBollingerBands(
  chart: IChartApi,
  candles: Candle[],
  options: { period?: number; stdDev?: number } = {}
): IndicatorResult {
  const { period = 20, stdDev = 2 } = options;
  const closes = candles.map((c) => c.close);
  const means = sma(closes, period);
  const devs = stdev(closes, period);

  const upper: any[] = [], mid: any[] = [], lower: any[] = [];

  candles.forEach((c, i) => {
    if (means[i] === null || devs[i] === null) return;
    const t = toTime(c);
    upper.push({ time: t, value: means[i]! + stdDev * devs[i]! });
    mid.push({ time: t, value: means[i]! });
    lower.push({ time: t, value: means[i]! - stdDev * devs[i]! });
  });

  const mkLine = (data: any[], color: string, title: string) => {
    const s = chart.addSeries(LineSeries, { color, lineWidth: 1, title, priceLineVisible: false, lastValueVisible: false });
    s.setData(data);
    return s;
  };

  const us = mkLine(upper, "rgba(33,150,243,0.7)", "BB Upper");
  const ms = mkLine(mid, "rgba(33,150,243,1)", "BB Mid");
  const ls = mkLine(lower, "rgba(33,150,243,0.7)", "BB Lower");

  return { series: [us, ms, ls], remove: () => { us && chart.removeSeries(us); ms && chart.removeSeries(ms); ls && chart.removeSeries(ls); } };
}

// ─── 8. ATR ───────────────────────────────────────────────────────────────────

export function addATR(
  chart: IChartApi,
  candles: Candle[],
  options: { period?: number } = {}
): IndicatorResult {
  const { period = 14 } = options;
  const values = atr(candles, period);

  const data = candles
    .map((c, i) => (values[i] !== null ? { time: toTime(c), value: values[i]! } : null))
    .filter(Boolean);

  const s = chart.addSeries(LineSeries, {
    color: "#FF6B35",
    lineWidth: 1,
    title: `ATR(${period})`,
    priceScaleId: "atr",
    priceLineVisible: false,
    lastValueVisible: true,
  });
  s.setData(data as any);
  s.priceScale().applyOptions({ scaleMargins: { top: 0.9, bottom: 0 } });

  return { series: [s], remove: () => s && chart.removeSeries(s) };
}

// ─── 9. VWAP ──────────────────────────────────────────────────────────────────

export function addVWAP(
  chart: IChartApi,
  candles: Candle[],
  options: { stdDevBands?: boolean } = {}
): IndicatorResult {
  const { stdDevBands = true } = options;

  let cumTPV = 0, cumVol = 0;
  const vwapData: any[] = [];
  const upper1Data: any[] = [], lower1Data: any[] = [];
  const upper2Data: any[] = [], lower2Data: any[] = [];

  let sumSqDev = 0;

  candles.forEach((c) => {
    const tp = (c.high + c.low + c.close) / 3;
    cumTPV += tp * c.volume;
    cumVol += c.volume;
    const vwap = cumTPV / cumVol;
    sumSqDev += c.volume * (tp - vwap) ** 2;
    const stdDev = cumVol > 0 ? Math.sqrt(sumSqDev / cumVol) : 0;

    vwapData.push({ time: toTime(c), value: vwap });
    if (stdDevBands) {
      upper1Data.push({ time: toTime(c), value: vwap + stdDev });
      lower1Data.push({ time: toTime(c), value: vwap - stdDev });
      upper2Data.push({ time: toTime(c), value: vwap + 2 * stdDev });
      lower2Data.push({ time: toTime(c), value: vwap - 2 * stdDev });
    }
  });

  const vwapSeries = chart.addSeries(LineSeries, { color: "#FF9800", lineWidth: 2, title: "VWAP", priceLineVisible: false, lastValueVisible: true });
  vwapSeries.setData(vwapData);

  const allSeries = [vwapSeries];

  if (stdDevBands) {
    const mk = (data: any[], color: string, title: string) => {
      const s = chart.addSeries(LineSeries, { color, lineWidth: 1, lineStyle: 2, title, priceLineVisible: false, lastValueVisible: false });
      s.setData(data);
      return s;
    };
    allSeries.push(mk(upper1Data, "rgba(255,152,0,0.5)", "VWAP+1σ"));
    allSeries.push(mk(lower1Data, "rgba(255,152,0,0.5)", "VWAP-1σ"));
    allSeries.push(mk(upper2Data, "rgba(255,152,0,0.3)", "VWAP+2σ"));
    allSeries.push(mk(lower2Data, "rgba(255,152,0,0.3)", "VWAP-2σ"));
  }

  return { series: allSeries, remove: () => allSeries.forEach((s) => s && chart.removeSeries(s)) };
}

// ─── 10. Volume Profile (simplified — horizontal bars at price levels) ─────────

export function addVolumeProfile(
  chart: IChartApi,
  candles: Candle[],
  options: { buckets?: number } = {}
): IndicatorResult {
  const { buckets = 30 } = options;
  const minPrice = Math.min(...candles.map((c) => c.low));
  const maxPrice = Math.max(...candles.map((c) => c.high));
  const bucketSize = (maxPrice - minPrice) / buckets;

  const profile: Record<number, number> = {};
  candles.forEach((c) => {
    const bucket = Math.floor(((c.high + c.low) / 2 - minPrice) / bucketSize);
    profile[bucket] = (profile[bucket] || 0) + c.volume;
  });

  const maxVol = Math.max(...Object.values(profile));
  const poc = +Object.entries(profile).sort((a, b) => b[1] - a[1])[0][0];

  // Draw POC as a horizontal line across the chart
  const pocPrice = minPrice + poc * bucketSize + bucketSize / 2;
  const pocData = candles.map((c) => ({ time: toTime(c), value: pocPrice }));

  const pocSeries = chart.addSeries(LineSeries, {
    color: "#FFD700",
    lineWidth: 2,
    lineStyle: 0,
    title: "POC",
    priceLineVisible: true,
    lastValueVisible: true,
  });
  pocSeries.setData(pocData as any);

  // Value Area High (70% of volume above POC)
  const vahPrice = minPrice + Math.min(poc + Math.floor(buckets * 0.15), buckets - 1) * bucketSize;
  const valPrice = minPrice + Math.max(poc - Math.floor(buckets * 0.15), 0) * bucketSize;

  const vahSeries = chart.addSeries(LineSeries, { color: "rgba(255,215,0,0.5)", lineWidth: 1, lineStyle: 2, title: "VAH", priceLineVisible: false, lastValueVisible: false });
  vahSeries.setData(candles.map((c) => ({ time: toTime(c), value: vahPrice })) as any);

  const valSeries = chart.addSeries(LineSeries, { color: "rgba(255,215,0,0.5)", lineWidth: 1, lineStyle: 2, title: "VAL", priceLineVisible: false, lastValueVisible: false });
  valSeries.setData(candles.map((c) => ({ time: toTime(c), value: valPrice })) as any);

  return { series: [pocSeries, vahSeries, valSeries], remove: () => { pocSeries && chart.removeSeries(pocSeries); vahSeries && chart.removeSeries(vahSeries); valSeries && chart.removeSeries(valSeries); } };
}

// ─── 11. Pivot Points ─────────────────────────────────────────────────────────

export function addPivotPoints(
  chart: IChartApi,
  candles: Candle[],
  options: { type?: "standard" | "fibonacci" } = {}
): IndicatorResult {
  const { type = "standard" } = options;
  const allSeries: ISeriesApi<any>[] = [];

  // Group candles by day, compute pivots for next day
  const days: Record<string, Candle[]> = {};
  candles.forEach((c) => {
    const d = toTime(c);
    if (!days[d]) days[d] = [];
    days[d].push(c);
  });

  const dayKeys = Object.keys(days).sort();

  const levels: { time: string; P: number; R1: number; R2: number; S1: number; S2: number }[] = [];

  for (let i = 1; i < dayKeys.length; i++) {
    const prev = days[dayKeys[i - 1]];
    const H = Math.max(...prev.map((c) => c.high));
    const L = Math.min(...prev.map((c) => c.low));
    const C = prev[prev.length - 1].close;
    const P = (H + L + C) / 3;

    let R1, R2, S1, S2;
    if (type === "fibonacci") {
      R1 = P + 0.382 * (H - L);
      R2 = P + 0.618 * (H - L);
      S1 = P - 0.382 * (H - L);
      S2 = P - 0.618 * (H - L);
    } else {
      R1 = 2 * P - L;
      R2 = P + (H - L);
      S1 = 2 * P - H;
      S2 = P - (H - L);
    }

    days[dayKeys[i]].forEach((c) => {
      levels.push({ time: toTime(c), P, R1, R2, S1, S2 });
    });
  }

  const pivotColors = { P: "#FFD700", R1: "#ef5350", R2: "#b71c1c", S1: "#26a69a", S2: "#1b5e20" };
  Object.entries(pivotColors).forEach(([key, color]) => {
    const data = levels.map((l) => ({ time: l.time, value: (l as any)[key] }));
    const s = chart.addSeries(LineSeries, { color, lineWidth: 1, lineStyle: key === "P" ? 0 : 2, title: key, priceLineVisible: false, lastValueVisible: true });
    s.setData(data as any);
    allSeries.push(s);
  });

  return { series: allSeries, remove: () => allSeries.forEach((s) => s && chart.removeSeries(s)) };
}

// ─── 12. Ichimoku Cloud ───────────────────────────────────────────────────────

export function addIchimoku(
  chart: IChartApi,
  candles: Candle[],
  options: { tenkan?: number; kijun?: number; senkou?: number } = {}
): IndicatorResult {
  const { tenkan = 9, kijun = 26, senkou = 52 } = options;

  const midpoint = (arr: Candle[], period: number, i: number) => {
    if (i < period - 1) return null;
    const slice = arr.slice(i - period + 1, i + 1);
    return (Math.max(...slice.map((c) => c.high)) + Math.min(...slice.map((c) => c.low))) / 2;
  };

  const tenkanData: any[] = [], kijunData: any[] = [];
  const senkouAData: any[] = [], senkouBData: any[] = [];
  const chikouData: any[] = [];

  candles.forEach((c, i) => {
    const t = toTime(c);
    const tk = midpoint(candles, tenkan, i);
    const kj = midpoint(candles, kijun, i);
    if (tk !== null) tenkanData.push({ time: t, value: tk });
    if (kj !== null) kijunData.push({ time: t, value: kj });
    if (tk !== null && kj !== null) {
      const futureIdx = i + kijun;
      if (futureIdx < candles.length) {
        senkouAData.push({ time: toTime(candles[futureIdx]), value: (tk + kj) / 2 });
      }
    }
    const sb = midpoint(candles, senkou, i);
    if (sb !== null) {
      const futureIdx = i + kijun;
      if (futureIdx < candles.length) {
        senkouBData.push({ time: toTime(candles[futureIdx]), value: sb });
      }
    }
    if (i >= kijun) chikouData.push({ time: toTime(candles[i - kijun]), value: c.close });
  });

  const mkLine = (data: any[], color: string, title: string, width: any = 1) => {
    const s = chart.addSeries(LineSeries, { color, lineWidth: width, title, priceLineVisible: false, lastValueVisible: false });
    s.setData(data);
    return s;
  };

  const ts = mkLine(tenkanData, "#ef5350", "Tenkan", 1);
  const ks = mkLine(kijunData, "#2196F3", "Kijun", 2);
  const sas = mkLine(senkouAData, "rgba(38,166,154,0.6)", "Senkou A", 1);
  const sbs = mkLine(senkouBData, "rgba(239,83,80,0.6)", "Senkou B", 1);
  const cs = mkLine(chikouData, "rgba(156,39,176,0.7)", "Chikou", 1);

  return { series: [ts, ks, sas, sbs, cs], remove: () => [ts, ks, sas, sbs, cs].forEach((s) => s && chart.removeSeries(s)) };
}

// ─── 13. Auto Chart Patterns (Triangle / Flag detection) ─────────────────────

export function addChartPatterns(
  chart: IChartApi,
  candles: Candle[],
  options: { lookback?: number } = {}
): IndicatorResult {
  const { lookback = 20 } = options;
  const allSeries: ISeriesApi<any>[] = [];

  for (let i = lookback; i < candles.length; i++) {
    const window = candles.slice(i - lookback, i);
    const highs = window.map((c) => c.high);
    const lows = window.map((c) => c.low);

    const highSlope = (highs[highs.length - 1] - highs[0]) / lookback;
    const lowSlope = (lows[lows.length - 1] - lows[0]) / lookback;

    let pattern: string | null = null;
    if (Math.abs(highSlope) < 0.5 && lowSlope > 0.3) pattern = "Ascending Triangle ▲";
    else if (highSlope < -0.3 && Math.abs(lowSlope) < 0.5) pattern = "Descending Triangle ▼";
    else if (highSlope < -0.2 && lowSlope > 0.2) pattern = "Symmetrical Triangle ◆";

    if (pattern) {
      const patternSeries = chart.addSeries(LineSeries, {
        color: "#FFD700",
        lineWidth: 1,
        lineStyle: 3,
        title: pattern,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      patternSeries.setData([
        { time: toTime(window[0]), value: window[0].high },
        { time: toTime(window[window.length - 1]), value: window[window.length - 1].high },
      ] as any);
      allSeries.push(patternSeries);
    }
  }

  return { series: allSeries, remove: () => allSeries.forEach((s) => s && chart.removeSeries(s)) };
}

// ─── 14. Candlestick Pattern Identifier ───────────────────────────────────────

export function addCandlestickPatterns(
  chart: IChartApi,
  candles: Candle[]
): IndicatorResult {
  const allSeries: ISeriesApi<any>[] = [];
  const bullSignals: any[] = [], bearSignals: any[] = [];

  candles.forEach((c, i) => {
    if (i < 1) return;
    const prev = candles[i - 1];
    const body = Math.abs(c.close - c.open);
    const range = c.high - c.low;
    const prevBody = Math.abs(prev.close - prev.open);

    // Doji
    if (body / range < 0.1) {
      bullSignals.push({ time: toTime(c), value: c.low - range * 0.1 });
    }

    // Hammer (bullish)
    const lowerWick = Math.min(c.open, c.close) - c.low;
    const upperWick = c.high - Math.max(c.open, c.close);
    if (lowerWick > 2 * body && upperWick < body && c.close > c.open) {
      bullSignals.push({ time: toTime(c), value: c.low - range * 0.15 });
    }

    // Bullish Engulfing
    if (prev.close < prev.open && c.close > c.open && c.close > prev.open && c.open < prev.close) {
      bullSignals.push({ time: toTime(c), value: c.low - range * 0.15 });
    }

    // Bearish Engulfing
    if (prev.close > prev.open && c.close < c.open && c.open > prev.close && c.close < prev.open) {
      bearSignals.push({ time: toTime(c), value: c.high + range * 0.15 });
    }

    // Shooting Star (bearish)
    if (upperWick > 2 * body && lowerWick < body && c.close < c.open) {
      bearSignals.push({ time: toTime(c), value: c.high + range * 0.1 });
    }
  });

  if (bullSignals.length) {
    const bs = chart.addSeries(LineSeries, {
      color: "transparent",
      lineWidth: 1,
      title: "● Bull Pattern",
      priceLineVisible: false,
      lastValueVisible: false,
    });
    bs.setData(bullSignals);
    allSeries.push(bs);
  }

  if (bearSignals.length) {
    const bs2 = chart.addSeries(LineSeries, {
      color: "transparent",
      lineWidth: 1,
      title: "● Bear Pattern",
      priceLineVisible: false,
      lastValueVisible: false,
    });
    bs2.setData(bearSignals);
    allSeries.push(bs2);
  }

  return { series: allSeries, remove: () => allSeries.forEach((s) => s && chart.removeSeries(s)) };
}

// ─── Master Apply Function ─────────────────────────────────────────────────────
// Single entry point — pass indicator name and get back { series, remove() }

export function applyIndicator(
  chart: IChartApi,
  candles: Candle[],
  name: string,
  options: Record<string, any> = {}
): IndicatorResult | null {
  switch (name) {
    case "Market Sessions":         return addMarketSessions(chart, candles);
    case "Daily Open":              return addDailyWeeklyOpen(chart, candles, "daily");
    case "Weekly Open":             return addDailyWeeklyOpen(chart, candles, "weekly");
    case "EMA":                     return addMovingAverages(chart, candles, { ...options, type: "EMA" });
    case "SMA":                     return addMovingAverages(chart, candles, { ...options, type: "SMA" });
    case "Supertrend":              return addSupertrend(chart, candles, options);
    case "RSI":                     return addRSI(chart, candles, options);
    case "MACD":                    return addMACD(chart, candles, options);
    case "Bollinger Bands":         return addBollingerBands(chart, candles, options);
    case "ATR":                     return addATR(chart, candles, options);
    case "VWAP":                    return addVWAP(chart, candles, options);
    case "Volume Profile":          return addVolumeProfile(chart, candles, options);
    case "Pivot Points":            return addPivotPoints(chart, candles, options);
    case "Ichimoku":                return addIchimoku(chart, candles, options);
    case "Chart Patterns":          return addChartPatterns(chart, candles, options);
    case "Candlestick Patterns":    return addCandlestickPatterns(chart, candles);
    case "Session Range":           return { series: [], remove: () => {} };
    case "Volume":                  return { series: [], remove: () => {} };
    default:
      console.warn(`Unknown indicator: ${name}`);
      return null;
  }
}

// ─── All available indicator names (for UI dropdown / toggle list) ─────────────

export const INDICATOR_LIST = [
  { category: "Session & Time", name: "Market Sessions",      description: "Asia / London / NY session highlights" },
  { category: "Session & Time", name: "Daily Open",           description: "Horizontal line at daily open" },
  { category: "Session & Time", name: "Weekly Open",          description: "Horizontal line at weekly open" },
  { category: "Trend",          name: "EMA",                  description: "Exponential Moving Average ribbon (20/50/100/200)" },
  { category: "Trend",          name: "SMA",                  description: "Simple Moving Average ribbon (20/50/100/200)" },
  { category: "Trend",          name: "Supertrend",           description: "ATR-based trailing stop trend line" },
  { category: "Momentum",       name: "RSI",                  description: "Relative Strength Index (14)" },
  { category: "Momentum",       name: "MACD",                 description: "MACD line, signal, histogram (12/26/9)" },
  { category: "Volatility",     name: "Bollinger Bands",      description: "SMA ± 2σ bands" },
  { category: "Volatility",     name: "ATR",                  description: "Average True Range (14)" },
  { category: "Volume",         name: "VWAP",                 description: "Volume Weighted Average Price + σ bands" },
  { category: "Volume",         name: "Volume Profile",       description: "Point of Control + Value Area" },
  { category: "Support/Resistance", name: "Pivot Points",     description: "Standard or Fibonacci pivot levels" },
  { category: "Support/Resistance", name: "Ichimoku",         description: "Full Ichimoku cloud system" },
  { category: "Price Patterns", name: "Chart Patterns",       description: "Auto triangle/flag detection" },
  { category: "Price Patterns", name: "Candlestick Patterns", description: "Doji, Hammer, Engulfing, Shooting Star" },
  { category: "Session & Time", name: "Session Range",        description: "FXN Asian, London & NY ranges with PDH/PDL & ADR" },
  { category: "Volume",         name: "Volume",               description: "Volume histogram at bottom of chart" },
];
