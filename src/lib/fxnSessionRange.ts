/**
 * FXN - Asian / London / New York Session Range
 * Port of TradingView "FXN - Asian Session Range" logic (EST-based sessions)
 */

import type { Candle } from './indicators';

export interface FxnSessionBlock {
  id: string;
  name: string;
  high: number;
  low: number;
  mid: number;
  startTime: number;
  endTime: number;
  extendUntilTime: number;
  color: string;
  fillColor: string;
  rangePips?: number;
  label?: string;
}

export interface FxnLevelLine {
  id: string;
  price: number;
  startTime: number;
  endTime: number;
  color: string;
  style: 'solid' | 'dashed' | 'dotted';
  label?: string;
}

export interface FxnSessionRangeOptions {
  showAsian?: boolean;
  showLondon?: boolean;
  showNY?: boolean;
  showPrevDayHiLo?: boolean;
  showLastWeekHiLo?: boolean;
  showADR?: boolean;
  asianColor?: string;
  londonColor?: string;
  nyColor?: string;
  /** Hours to subtract from UTC to get EST (5 = UTC-5) */
  estUtcOffset?: number;
}

export const FXN_DEFAULT_OPTIONS: Required<FxnSessionRangeOptions> = {
  showAsian: true,
  showLondon: true,
  showNY: true,
  showPrevDayHiLo: true,
  showLastWeekHiLo: true,
  showADR: true,
  asianColor: '#3b82f6',
  londonColor: '#14b8a6',
  nyColor: '#94a3b8',
  estUtcOffset: 5,
};

function toUnix(c: Candle): number | null {
  const t = c.time;
  if (typeof t === 'number' && Number.isFinite(t)) return t > 1e12 ? Math.floor(t / 1000) : Math.floor(t);
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? null : Math.floor(d.getTime() / 1000);
}

function estMinutes(unix: number, estUtcOffset: number): number {
  const d = new Date(unix * 1000);
  const utcMins = d.getUTCHours() * 60 + d.getUTCMinutes();
  const estMins = ((utcMins - estUtcOffset * 60) % (24 * 60) + 24 * 60) % (24 * 60);
  return estMins;
}

function inEstRange(unix: number, startH: number, startM: number, endH: number, endM: number, estUtcOffset: number): boolean {
  const m = estMinutes(unix, estUtcOffset);
  const start = startH * 60 + startM;
  const end = endH * 60 + endM;
  if (start <= end) return m >= start && m < end;
  return m >= start || m < end;
}

function mintick(symbol = 'EURUSD'): number {
  if (symbol.toUpperCase().includes('XAU')) return 0.1;
  if (symbol.toUpperCase().includes('JPY')) return 0.001;
  return 0.00001;
}

function toPips(range: number, symbol: string): number {
  const mt = mintick(symbol);
  return Math.round(range / mt / 10);
}

interface SessionDef {
  id: string;
  name: string;
  startH: number;
  startM: number;
  endH: number;
  endM: number;
  extendH: number;
  extendM: number;
  color: string;
}

const SESSION_DEFS: SessionDef[] = [
  { id: 'asian', name: 'Asian', startH: 20, startM: 0, endH: 2, endM: 0, extendH: 11, extendM: 30, color: '#3b82f6' },
  { id: 'london', name: 'London', startH: 3, startM: 0, endH: 7, endM: 0, extendH: 11, extendM: 30, color: '#14b8a6' },
  { id: 'ny', name: 'New York', startH: 8, startM: 0, endH: 12, endM: 0, extendH: 16, extendM: 0, color: '#94a3b8' },
];

function extractSessions(
  candles: Candle[],
  def: SessionDef,
  estUtcOffset: number,
  symbol: string
): FxnSessionBlock[] {
  const blocks: FxnSessionBlock[] = [];
  let bucket: Candle[] = [];
  let bucketStart: number | null = null;

  const flush = () => {
    if (bucket.length === 0 || bucketStart === null) return;
    const high = Math.max(...bucket.map((c) => c.high));
    const low = Math.min(...bucket.map((c) => c.low));
    const endUnix = toUnix(bucket[bucket.length - 1])!;
    const endMins = estMinutes(endUnix, estUtcOffset);
    const extendMins = def.extendH * 60 + def.extendM;
    const extendDeltaSec = Math.max(0, extendMins - endMins) * 60;
    const extendUntil = endUnix + (extendMins < endMins ? extendDeltaSec + 24 * 3600 : extendDeltaSec);

    blocks.push({
      id: `${def.id}-${bucketStart}`,
      name: def.name,
      high,
      low,
      mid: (high + low) / 2,
      startTime: bucketStart,
      endTime: endUnix,
      extendUntilTime: extendUntil,
      color: def.color,
      fillColor: def.color,
      rangePips: toPips(high - low, symbol),
      label: `${def.name[0]} = ${toPips(high - low, symbol)}`,
    });
    bucket = [];
    bucketStart = null;
  };

  for (const c of candles) {
    const u = toUnix(c);
    if (u === null) continue;
    const inside = inEstRange(u, def.startH, def.startM, def.endH, def.endM, estUtcOffset);
    if (inside) {
      if (bucket.length === 0) bucketStart = u;
      bucket.push(c);
    } else if (bucket.length > 0) {
      flush();
    }
  }
  flush();
  return blocks;
}

function dayKey(unix: number, estUtcOffset: number): string {
  const estMs = unix * 1000 - estUtcOffset * 3600 * 1000;
  const d = new Date(estMs);
  return `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}`;
}

export function computeFxnSessionData(
  candles: Candle[],
  symbol: string,
  userOptions: FxnSessionRangeOptions = {}
): { sessions: FxnSessionBlock[]; levels: FxnLevelLine[]; adr?: number } {
  const opts = { ...FXN_DEFAULT_OPTIONS, ...userOptions };
  const estUtcOffset = opts.estUtcOffset;
  const sessions: FxnSessionBlock[] = [];

  if (opts.showAsian) {
    sessions.push(...extractSessions(candles, { ...SESSION_DEFS[0], color: opts.asianColor }, estUtcOffset, symbol));
  }
  if (opts.showLondon) {
    sessions.push(...extractSessions(candles, { ...SESSION_DEFS[1], color: opts.londonColor }, estUtcOffset, symbol));
  }
  if (opts.showNY) {
    sessions.push(...extractSessions(candles, { ...SESSION_DEFS[2], color: opts.nyColor }, estUtcOffset, symbol));
  }

  const levels: FxnLevelLine[] = [];
  const byDay = new Map<string, { high: number; low: number; start: number; end: number }>();

  candles.forEach((c) => {
    const u = toUnix(c);
    if (u === null) return;
    const key = dayKey(u, estUtcOffset);
    const prev = byDay.get(key);
    if (!prev) {
      byDay.set(key, { high: c.high, low: c.low, start: u, end: u });
    } else {
      prev.high = Math.max(prev.high, c.high);
      prev.low = Math.min(prev.low, c.low);
      prev.end = u;
    }
  });

  const days = Array.from(byDay.entries()).sort((a, b) => a[1].start - b[1].start);

  if (opts.showPrevDayHiLo && days.length > 1) {
    for (let i = 1; i < days.length; i++) {
      const prev = days[i - 1][1];
      const cur = days[i][1];
      levels.push(
        { id: `yh-${i}`, price: prev.high, startTime: cur.start, endTime: cur.end, color: '#eab308', style: 'dashed', label: 'YH' },
        { id: `yl-${i}`, price: prev.low, startTime: cur.start, endTime: cur.end, color: '#eab308', style: 'dashed', label: 'YL' }
      );
    }
  }

  if (opts.showLastWeekHiLo && days.length >= 5) {
    const weekSlice = days.slice(-6, -1);
    const wh = Math.max(...weekSlice.map(([, d]) => d.high));
    const wl = Math.min(...weekSlice.map(([, d]) => d.low));
    const last = days[days.length - 1][1];
    levels.push(
      { id: 'pwh', price: wh, startTime: last.start, endTime: last.end, color: '#f97316', style: 'dashed', label: 'PWH' },
      { id: 'pwl', price: wl, startTime: last.start, endTime: last.end, color: '#f97316', style: 'dashed', label: 'PWL' }
    );
  }

  let adr: number | undefined;
  if (opts.showADR && days.length > 1) {
    const ranges = days.slice(-22).map(([, d]) => d.high - d.low);
    adr = ranges.reduce((a, b) => a + b, 0) / ranges.length;
  }

  return { sessions, levels, adr };
}
