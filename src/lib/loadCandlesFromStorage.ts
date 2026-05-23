import Papa from 'papaparse';
import { getFileUrls } from './candleStorageMap';

export interface RawCandle {
  time:      string;
  open:      number;
  high:      number;
  low:       number;
  close:     number;
  volume:    number;
}

const candleCache = new Map<string, RawCandle[]>();

export async function loadCandlesFromStorage(
  symbol: string,
  startDate: string,
  endDate:   string,
  onProgress?: (pct: number, loaded: string) => void
): Promise<RawCandle[]> {
  const cacheKey = symbol;

  if (candleCache.has(cacheKey)) {
    const cached = candleCache.get(cacheKey)!;
    return filterByDateRange(cached, startDate, endDate);
  }

  const startYear = new Date(startDate).getUTCFullYear();
  const endYear   = new Date(endDate).getUTCFullYear();
  const urls      = getFileUrls(symbol, startYear, endYear);

  if (urls.length === 0) {
    throw new Error(`No storage paths configured for symbol: ${symbol}`);
  }

  const allCandles: RawCandle[] = [];
  let totalLoaded = 0;

  const BATCH_SIZE = 3;

  for (let i = 0; i < urls.length; i += BATCH_SIZE) {
    const batch = urls.slice(i, i + BATCH_SIZE);

    const batchResults = await Promise.all(
      batch.map(async (url, batchIdx) => {
        const fileName = decodeURIComponent(url.split('/').pop() || url);

        if (onProgress) {
          const pct = Math.round(((i + batchIdx) / urls.length) * 70);
          onProgress(pct, formatBytes(totalLoaded));
        }

        const response = await fetch(url);
        if (!response.ok) {
          console.warn(`Skipping missing storage file: ${fileName} (${response.status})`);
          return [] as RawCandle[];
        }

        const csvText = await response.text();
        totalLoaded += csvText.length;

        return parseCSV(csvText);
      })
    );

    for (const candles of batchResults) {
      appendCandles(allCandles, candles);
    }
  }

  if (onProgress) {
    onProgress(100, formatBytes(totalLoaded));
  }

  const sorted = allCandles
    .sort((a, b) => a.time.localeCompare(b.time))
    .filter((c, i, arr) => i === 0 || c.time !== arr[i - 1].time);

  candleCache.set(cacheKey, sorted);

  return filterByDateRange(sorted, startDate, endDate);
}

function appendCandles(target: RawCandle[], source: RawCandle[]): void {
  for (const candle of source) {
    target.push(candle);
  }
}

function parseCSV(text: string): RawCandle[] {
  const candles: RawCandle[] = [];

  Papa.parse(text, {
    header:         true,
    skipEmptyLines: true,
    step: (row: any) => {
      const d = row.data;
      const time   = d.time ?? d.Time ?? d.Date ?? d.datetime ?? d.date ?? d.timestamp;
      const open   = d.open ?? d.Open;
      const high   = d.high ?? d.High;
      const low    = d.low ?? d.Low;
      const close  = d.close ?? d.Close;
      const volume = d.volume ?? d.Volume ?? 0;

      if (!time || open == null || high == null || low == null || close == null) {
        return;
      }

      const parsedOpen  = parseFloat(String(open));
      const parsedHigh  = parseFloat(String(high));
      const parsedLow   = parseFloat(String(low));
      const parsedClose = parseFloat(String(close));
      const parsedVol   = parseFloat(String(volume)) || 0;

      if ([parsedOpen, parsedHigh, parsedLow, parsedClose].some(Number.isNaN)) {
        return;
      }

      candles.push({
        time:   normalizeTime(String(time)),
        open:   parsedOpen,
        high:   parsedHigh,
        low:    parsedLow,
        close:  parsedClose,
        volume: parsedVol,
      });
    },
    complete: () => {},
    error:    (err: any) => console.warn('CSV parse warning:', err?.message || err),
  });

  return candles;
}

function normalizeTime(t: string): string {
  if (t.includes('.') && t.includes(' ')) {
    const [datePart, timePart = '00:00'] = t.split(' ');
    const [y, m, d] = datePart.split('.');
    if (y && m && d) {
      return `${y}-${m}-${d} ${timePart}${timePart.includes(':') ? '' : ':00'}+00`;
    }
  }
  return t;
}

function filterByDateRange(candles: RawCandle[], startDate: string, endDate: string): RawCandle[] {
  const start = new Date(startDate).getTime();
  const end   = new Date(endDate).getTime();

  return candles.filter((c) => {
    const t = new Date(c.time).getTime();
    return t >= start && t <= end;
  });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function clearCandleCache() {
  candleCache.clear();
}
