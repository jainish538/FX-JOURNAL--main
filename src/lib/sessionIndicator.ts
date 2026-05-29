// ============================================================
// sessionIndicator.ts
// TradingView-style Session Range Indicator
// Sessions: New York, London, Tokyo, Sydney
// Features:
//   - Colored range boxes (high to low) per session
//   - Dotted high/low/mean lines extending after session
//   - Session VWAP line
//   - Max/Min labels
//   - Daily divider lines
//   - Timezone offset support
//   - Fully configurable per session
// ============================================================

import {
  IChartApi,
  ISeriesApi,
  LineSeries,
  HistogramSeries,
} from "lightweight-charts";

import type { Candle } from "./indicators";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SessionConfig {
  name: string;
  startHour: number;   // UTC hour session starts
  endHour: number;     // UTC hour session ends
  color: string;       // hex color e.g. "#FF6800"
  enabled: boolean;
  showRange: boolean;
  showTrendline: boolean;
  showMean: boolean;
  showVWAP: boolean;
  showMaxMin: boolean;
}

export interface SessionIndicatorOptions {
  sessions?: Partial<SessionConfig>[];
  utcOffset?: number;          // e.g. +5.5 for IST
  rangeTransparency?: number;  // 0-100, higher = more transparent
  showRangeOutline?: boolean;
  showRangeLabel?: boolean;
  showSessionDivider?: boolean;
  showDailyDivider?: boolean;
}

export interface SessionIndicatorResult {
  series: ISeriesApi<any>[];
  remove: () => void;
}

// ─── Default Sessions ─────────────────────────────────────────────────────────

export const DEFAULT_SESSIONS: SessionConfig[] = [
  {
    name: "New York",
    startHour: 13,
    endHour: 24, // midnight UTC = end of NY
    color: "#FF6800",
    enabled: true,
    showRange: true,
    showTrendline: false,
    showMean: false,
    showVWAP: false,
    showMaxMin: false,
  },
  {
    name: "London",
    startHour: 7,
    endHour: 16,
    color: "#2962FF",
    enabled: true,
    showRange: true,
    showTrendline: false,
    showMean: false,
    showVWAP: false,
    showMaxMin: false,
  },
  {
    name: "Tokyo",
    startHour: 0,
    endHour: 9,
    color: "#FF1744",
    enabled: true,
    showRange: true,
    showTrendline: false,
    showMean: false,
    showVWAP: false,
    showMaxMin: false,
  },
  {
    name: "Sydney",
    startHour: 21,
    endHour: 30, // wraps past midnight: 21:00 - 06:00 next day
    color: "#FFD600",
    enabled: true,
    showRange: true,
    showTrendline: false,
    showMean: false,
    showVWAP: false,
    showMaxMin: false,
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function toTime(c: Candle): any {
  return c.time;
}

function getUTCHour(c: Candle, utcOffset = 0): number {
  const d = typeof c.time === 'string' ? new Date(c.time) : new Date((c.time as number) * 1000);
  return (d.getUTCHours() + utcOffset + 24) % 24;
}

function alphaFromTransparency(t: number): number {
  // transparency 90 => alpha 0.10, transparency 0 => alpha 1.0
  return 1 - t / 100;
}

// ─── Core: group candles into session windows ──────────────────────────────────

interface SessionWindow {
  candles: Candle[];
  high: number;
  low: number;
  mean: number;
  vwap: number;
  startTime: any;
  endTime: any;
  date: string;
}

function extractSessionWindows(
  candles: Candle[],
  session: SessionConfig,
  utcOffset: number
): SessionWindow[] {
  const windows: SessionWindow[] = [];
  let current: Candle[] = [];

  const inSession = (c: Candle): boolean => {
    const h = getUTCHour(c, utcOffset);
    if (session.endHour <= 24) {
      return h >= session.startHour && h < session.endHour;
    } else {
      // wraps midnight e.g. Sydney 21:00-06:00
      return h >= session.startHour || h < session.endHour - 24;
    }
  };

  candles.forEach((c) => {
    const inside = inSession(c);
    if (inside) {
      current.push(c);
    } else if (current.length > 0) {
      // flush window
      const high = Math.max(...current.map((x) => x.high));
      const low = Math.min(...current.map((x) => x.low));
      const mean = (high + low) / 2;

      let cumTPV = 0, cumVol = 0;
      current.forEach((x) => {
        const tp = (x.high + x.low + x.close) / 3;
        cumTPV += tp * x.volume;
        cumVol += x.volume;
      });
      const vwap = cumVol > 0 ? cumTPV / cumVol : mean;

      windows.push({
        candles: current,
        high,
        low,
        mean,
        vwap,
        startTime: current[0].time,
        endTime: current[current.length - 1].time,
        date: toTime(current[0]),
      });
      current = [];
    }
  });

  // flush last window
  if (current.length > 0) {
    const high = Math.max(...current.map((x) => x.high));
    const low = Math.min(...current.map((x) => x.low));
    const mean = (high + low) / 2;
    let cumTPV = 0, cumVol = 0;
    current.forEach((x) => {
      const tp = (x.high + x.low + x.close) / 3;
      cumTPV += tp * x.volume;
      cumVol += x.volume;
    });
    windows.push({
      candles: current,
      high,
      low,
      mean,
      vwap: cumVol > 0 ? cumTPV / cumVol : mean,
      startTime: current[0].time,
      endTime: current[current.length - 1].time,
      date: toTime(current[0]),
    });
  }

  return windows;
}

// ─── Draw a session's range box (high line + low line filled between) ──────────

function drawSessionRange(
  chart: IChartApi,
  window: SessionWindow,
  allCandles: Candle[],
  session: SessionConfig,
  options: Required<SessionIndicatorOptions>
): ISeriesApi<any>[] {
  const alpha = alphaFromTransparency(options.rangeTransparency);
  const lineColor = hexToRgba(session.color, 0.85);
  const dottedColor = hexToRgba(session.color, 0.6);

  const allSeries: ISeriesApi<any>[] = [];

  const sessionEnd = window.endTime;
  const afterSession = allCandles.filter((c) => c.time > sessionEnd);
  const nextSessionStart = afterSession.length > 0
    ? afterSession.find((c) => {
        const h = getUTCHour(c, options.utcOffset);
        return h === session.startHour;
      })?.time ?? afterSession[afterSession.length - 1]?.time
    : null;

  const extendUntil = nextSessionStart ?? sessionEnd;

  // Session candles range (solid outline box)
  if (session.showRange && options.showRangeOutline) {
    // Top line
    const topData = window.candles.map((c) => ({ time: c.time, value: window.high }));
    const topSeries = chart.addSeries(LineSeries, {
      color: lineColor,
      lineWidth: 1,
      lineStyle: 0,
      priceLineVisible: false,
      lastValueVisible: false,
      title: "",
      autoscaleInfoProvider: () => null,
    });
    topSeries.setData(topData as any);
    allSeries.push(topSeries);

    // Bottom line
    const botData = window.candles.map((c) => ({ time: c.time, value: window.low }));
    const botSeries = chart.addSeries(LineSeries, {
      color: lineColor,
      lineWidth: 1,
      lineStyle: 0,
      priceLineVisible: false,
      lastValueVisible: false,
      title: "",
      autoscaleInfoProvider: () => null,
    });
    botSeries.setData(botData as any);
    allSeries.push(botSeries);
  }

  // Dotted extension lines after session ends
  const buildExtension = (value: number, style: number, title: string) => {
    // Only extend AFTER the session's last candle, not including the session itself
    const extCandles = allCandles.filter(
      (c) => c.time > sessionEnd && c.time <= extendUntil
    );
    if (extCandles.length === 0) return;
    const data = extCandles.map((c) => ({ time: c.time, value }));
    const s = chart.addSeries(LineSeries, {
      color: dottedColor,
      lineWidth: 1,
      lineStyle: style,
      priceLineVisible: false,
      lastValueVisible: false,
      title,
      autoscaleInfoProvider: () => null,
    });
    s.setData(data as any);
    allSeries.push(s);
  };

  if (session.showRange) {
    buildExtension(window.high, 3, `${session.name} H`);  // dotted
    buildExtension(window.low, 3, `${session.name} L`);   // dotted
  }
  if (session.showMean) {
    buildExtension(window.mean, 2, `${session.name} Mean`); // dashed
  }
  if (session.showVWAP) {
    buildExtension(window.vwap, 2, `${session.name} VWAP`); // dashed
  }

  return allSeries;
}

// ─── Daily Divider ────────────────────────────────────────────────────────────

function drawDailyDividers(
  chart: IChartApi,
  candles: Candle[],
  utcOffset: number
): ISeriesApi<any>[] {
  const allSeries: ISeriesApi<any>[] = [];

  const midnightCandles = candles.filter((c) => {
    const h = getUTCHour(c, utcOffset);
    return h === 0;
  });

  if (midnightCandles.length === 0) return allSeries;

  const maxPrice = Math.max(...candles.map((c) => c.high));
  const minPrice = Math.min(...candles.map((c) => c.low));

  midnightCandles.forEach((c) => {
    const s = chart.addSeries(HistogramSeries, {
      color: "rgba(150,150,150,0.1)",
      priceLineVisible: false,
      lastValueVisible: false,
      title: "",
      autoscaleInfoProvider: () => null,
    });
    // Use a single point at midnight. Histogram will draw a bar from 0 to maxPrice,
    // which effectively creates a vertical line across the visible chart area.
    s.setData([
      { time: c.time, value: maxPrice * 1.5 },
    ] as any);
    allSeries.push(s);
  });

  return allSeries;
}

// ─── Main Export ──────────────────────────────────────────────────────────────

export function addSessionIndicator(
  chart: IChartApi,
  candles: Candle[],
  userOptions: SessionIndicatorOptions = {}
): SessionIndicatorResult {

  const options: Required<SessionIndicatorOptions> = {
    sessions: DEFAULT_SESSIONS,
    utcOffset: 0,
    rangeTransparency: 90,
    showRangeOutline: true,
    showRangeLabel: true,
    showSessionDivider: false,
    showDailyDivider: true,
    ...userOptions,
  };

  const sessions: SessionConfig[] = DEFAULT_SESSIONS.map((def, i) => ({
    ...def,
    ...(userOptions.sessions?.[i] ?? {}),
  }));

  const allSeries: ISeriesApi<any>[] = [];

  // Check if we are on a Daily timeframe (more than 23 hours between candles on average)
  const isIntraday = candles.length > 1 
    ? (() => {
        const t0 = typeof candles[0].time === 'number' ? candles[0].time * 1000 : new Date(candles[0].time).getTime();
        const t1 = typeof candles[1].time === 'number' ? candles[1].time * 1000 : new Date(candles[1].time).getTime();
        return (t1 - t0) < 23 * 60 * 60 * 1000;
      })()
    : true;

  if (isIntraday) {
    sessions.forEach((session) => {
      if (!session.enabled) return;

      const windows = extractSessionWindows(candles, session, options.utcOffset);

      windows.forEach((win) => {
        const series = drawSessionRange(chart, win, candles, session, options);
        allSeries.push(...series);
      });
    });
  }

  // Only show daily dividers on intraday charts
  if (options.showDailyDivider && isIntraday) {
    const divSeries = drawDailyDividers(chart, candles, options.utcOffset);
    allSeries.push(...divSeries);
  }

  return {
    series: allSeries,
    remove: () => allSeries.forEach((s) => s && chart.removeSeries(s)),
  };
}
