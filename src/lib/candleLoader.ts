import { supabase } from './supabase';
import { getFileUrls } from './candleStorageMap';

export interface Candle {
  time:   number; // UNIX_TIMESTAMP
  open:   number;
  high:   number;
  low:    number;
  close:  number;
  volume: number;
}

const CACHE_VERSION = 'storage-v2';
const M1_CACHE = new Map<string, Candle[]>();

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('FXJournal_CandleCacheDB', 1);
    request.onupgradeneeded = (e: any) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('candles')) {
        db.createObjectStore('candles');
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getCachedCandles(key: string): Promise<Candle[] | null> {
  if (M1_CACHE.has(key)) return M1_CACHE.get(key)!;
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('candles', 'readonly');
      const store = tx.objectStore('candles');
      const request = store.get(key);
      request.onsuccess = () => {
        if (request.result) M1_CACHE.set(key, request.result);
        resolve(request.result || null);
      };
      request.onerror = () => reject(request.error);
    });
  } catch (e) {
    return null;
  }
}

async function setCachedCandles(key: string, candles: Candle[]): Promise<void> {
  M1_CACHE.set(key, candles);
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('candles', 'readwrite');
      const store = tx.objectStore('candles');
      const request = store.put(candles, key);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (e) {
    console.error('Failed to save to IndexedDB', e);
  }
}

export interface LoadProgress {
  stage:    'db' | 'storage' | 'building' | 'ready';
  percent:  number;
  message:  string;
}

function sliceByDate(candles: Candle[], start: string, end: string): Candle[] {
  const startUnix = Math.floor(new Date(start).getTime() / 1000);
  const endParse = end.includes('T') ? end : `${end}T23:59:59Z`;
  const endUnix = Math.floor(new Date(endParse).getTime() / 1000);

  if (candles.length === 0) return [];

  const firstTime = candles[0].time;
  const lastTime = candles[candles.length - 1].time;
  if (endUnix < firstTime || startUnix > lastTime) return [];

  const startIndex = binarySearch(candles, startUnix, true);
  const endIndex = binarySearch(candles, endUnix, false);
  
  if (startIndex < 0 || endIndex < 0 || startIndex > endIndex) return [];
  return candles.slice(startIndex, endIndex + 1);
}

function binarySearch(candles: Candle[], target: number, findFirst: boolean): number {
  let low = 0;
  let high = candles.length - 1;
  let result = findFirst ? candles.length : -1;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const value = candles[mid].time;
    if (value === target) {
      result = mid;
      if (findFirst) high = mid - 1;
      else low = mid + 1;
    } else if (value < target) {
      low = mid + 1;
    } else {
      high = mid - 1;
      if (findFirst) result = mid;
    }
  }

  if (findFirst) {
    return result === candles.length ? candles.length - 1 : result;
  }
  if (result === -1) result = high;
  return Math.max(0, result);
}

export async function loadM1Candles(
  symbol:     string,
  startDate:  string,
  endDate:    string,
  onProgress: (p: LoadProgress) => void
): Promise<Candle[]> {
  const normalizedSymbol = symbol.toUpperCase();
  const cacheKey = `${CACHE_VERSION}:${normalizedSymbol}`;

  const cached = await getCachedCandles(cacheKey);
  if (cached) {
    const filtered = sliceByDate(cached, startDate, endDate);
    if (filtered.length > 0) {
      onProgress({ stage: 'ready', percent: 100, message: 'Loaded from cache' });
      return filtered;
    }
  }

  try {
    return await loadFromStorage(normalizedSymbol, startDate, endDate, cacheKey, onProgress);
  } catch (storageError) {
    console.warn(`${normalizedSymbol} storage load failed, falling back to database:`, storageError);
  }

  return await loadFromDB(normalizedSymbol, startDate, endDate, cacheKey, onProgress);
}

async function loadFromDB(
  symbol: string,
  startDate: string,
  endDate: string,
  cacheKey: string,
  onProgress: (p: LoadProgress) => void
): Promise<Candle[]> {
  onProgress({ stage: 'db', percent: 5, message: 'Connecting to database...' });

  const pageSize = 20000;
  const allCandles: Candle[] = [];
  let from = 0;

  const sessionEndStr = endDate.includes('T') ? endDate : `${endDate}T23:59:59Z`;

  const { count, error: countError } = await supabase
    .from('candles')
    .select('*', { count: 'exact', head: true })
    .eq('symbol', symbol)
    .eq('timeframe', 'M1')
    .gte('time', startDate)
    .lte('time', sessionEndStr);

  if (countError) throw new Error(`DB error: ${countError.message}`);
  const total = count ?? 0;

  while (true) {
    const { data, error } = await supabase
      .from('candles')
      .select('time,open,high,low,close,volume')
      .eq('symbol', symbol)
      .eq('timeframe', 'M1')
      .gte('time', startDate)
      .lte('time', sessionEndStr)
      .order('time', { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) throw new Error(`DB error: ${error.message}`);
    if (!data || data.length === 0) break;

    for (const row of data) {
      const unix = normalizeTimeToUnix(String(row.time));
      if (unix === null) continue;
      allCandles.push({
        time:   unix,
        open:   Number(row.open),
        high:   Number(row.high),
        low:    Number(row.low),
        close:  Number(row.close),
        volume: Number(row.volume || 0),
      });
    }

    from += pageSize;
    if (data.length < pageSize) break;

    const percent = Math.min(90, Math.round((allCandles.length / Math.max(total, 1)) * 90));
    onProgress({
      stage: 'db',
      percent,
      message: `Loading ${allCandles.length.toLocaleString()} / ${total.toLocaleString()} candles`,
    });
  }

  if (allCandles.length === 0) {
    throw new Error(`No candles found in database for ${symbol} ${startDate} → ${endDate}`);
  }

  onProgress({ stage: 'building', percent: 92, message: 'Building chart data...' });

  const sorted = allCandles.sort((a, b) => a.time - b.time);
  const deduped = sorted.filter((c, i, arr) => i === 0 || c.time !== arr[i - 1].time);
  await setCachedCandles(cacheKey, deduped);

  onProgress({ stage: 'ready', percent: 100, message: `${deduped.length.toLocaleString()} candles ready` });
  return sliceByDate(deduped, startDate, endDate);
}

async function loadFromStorage(
  symbol: string,
  startDate: string,
  endDate: string,
  cacheKey: string,
  onProgress: (p: LoadProgress) => void
): Promise<Candle[]> {
  const startYear = new Date(startDate).getFullYear();
  const endYear = new Date(endDate).getFullYear();
  const urls = getFileUrls(symbol, startYear, endYear);

  if (urls.length === 0) {
    throw new Error(`Unknown symbol: ${symbol}`);
  }

  const allCandles: Candle[] = [];
  let totalBytes = 0;

  onProgress({ stage: 'storage', percent: 0, message: 'Downloading storage files...' });

  const batchSize = 6;
  for (let i = 0; i < urls.length; i += batchSize) {
    const batch = urls.slice(i, i + batchSize);

    const results = await Promise.all(batch.map(async (url, bi) => {
      const fileName = decodeURIComponent(url.split('/').pop() ?? '');
      onProgress({
        stage: 'storage',
        percent: Math.min(88, Math.round(((i + bi) / urls.length) * 88)),
        message: `Downloading ${fileName}`,
      });

      try {
        const res = await fetch(url);
        if (!res.ok) {
          console.warn(`Skip ${fileName}: HTTP ${res.status}`);
          return [];
        }
        const text = await res.text();
        totalBytes += text.length;
        return parseCSVFast(text);
      } catch (error) {
        console.error(`Error ${fileName}:`, error);
        return [];
      }
    }));

    for (const rows of results) {
       for (const candle of rows) {
          allCandles.push(candle);
       }
    }
  }

  if (allCandles.length === 0) {
    throw new Error(`No data found for ${symbol}. Check storage files exist.`);
  }

  onProgress({ stage: 'building', percent: 92, message: 'Processing storage data...' });

  const sorted = allCandles.sort((a, b) => a.time - b.time);
  const deduped = sorted.filter((c, i, arr) => i === 0 || c.time !== arr[i - 1].time);
  await setCachedCandles(cacheKey, deduped);

  onProgress({ stage: 'ready', percent: 100, message: `${deduped.length.toLocaleString()} candles ready` });
  return sliceByDate(deduped, startDate, endDate);
}

function parseCSVFast(text: string): Candle[] {
  const rows: Candle[] = [];
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  if (lines.length === 0) return rows;

  const header = lines[0] ?? '';
  const delim = header.includes('\t') ? '\t' : ',';
  const cols = header.toLowerCase().split(delim).map(c => c.trim());
  const hasHeader = cols.some(c => ['open', 'high', 'low', 'close', 'datetime', 'timestamp'].includes(c));
  const hasSplitDateTime = !hasHeader && /^\d{4}[./-]\d{2}[./-]\d{2}$/.test((header.split(delim)[0] ?? '').trim());
  
  const timeIdx = hasHeader ? cols.findIndex(c => ['time', 'date', 'datetime', 'timestamp'].includes(c)) : 0;
  const openIdx = hasHeader ? cols.findIndex(c => c === 'open') : (hasSplitDateTime ? 2 : 1);
  const highIdx = hasHeader ? cols.findIndex(c => c === 'high') : (hasSplitDateTime ? 3 : 2);
  const lowIdx = hasHeader ? cols.findIndex(c => c === 'low') : (hasSplitDateTime ? 4 : 3);
  const closeIdx = hasHeader ? cols.findIndex(c => c === 'close') : (hasSplitDateTime ? 5 : 4);
  const volumeIdx = hasHeader ? cols.findIndex(c => c === 'volume') : (hasSplitDateTime ? 6 : 5);

  for (let i = hasHeader ? 1 : 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const parts = line.split(delim);
    if (parts.length < 5) continue;

    const rawTime = (timeIdx >= 0 ? parts[timeIdx] : parts[0])?.trim() ?? '';
    const timeStr = hasSplitDateTime ? `${rawTime} ${(parts[1] ?? '00:00').trim()}` : rawTime;
    const openStr = (openIdx >= 0 ? parts[openIdx] : parts[1])?.trim() ?? '';
    const highStr = (highIdx >= 0 ? parts[highIdx] : parts[2])?.trim() ?? '';
    const lowStr = (lowIdx >= 0 ? parts[lowIdx] : parts[3])?.trim() ?? '';
    const closeStr = (closeIdx >= 0 ? parts[closeIdx] : parts[4])?.trim() ?? '';
    const volumeStr = (volumeIdx >= 0 ? parts[volumeIdx]?.trim() ?? '0' : parts[5]?.trim() ?? '0');

    const ms = parseTime(timeStr);
    if (ms === null) continue;

    const o = parseFloat(openStr);
    const h = parseFloat(highStr);
    const l = parseFloat(lowStr);
    const c = parseFloat(closeStr);
    const v = parseFloat(volumeStr) || 0;

    if ([o, h, l, c].some(val => Number.isNaN(val))) continue;
    if (o <= 0 || h <= 0 || l <= 0 || c <= 0) continue;
    if (h < Math.max(o, l, c) || l > Math.min(o, h, c)) continue;

    rows.push({
      time: Math.floor(ms / 1000),
      open: o,
      high: h,
      low: l,
      close: c,
      volume: v,
    });
  }

  return rows;
}

function parseTime(s: string): number | null {
  if (!s) return null;
  const clean = s.trim();
  if (clean.includes('.')) {
    const normalized = clean.replace(/\./g, '-').replace(' ', 'T');
    const ms = new Date(normalized + 'Z').getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (clean.includes('+')) {
    const ms = new Date(clean).getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  const ms = new Date(clean + 'Z').getTime();
  return Number.isFinite(ms) ? ms : null;
}

function normalizeTimeToUnix(raw: string): number | null {
  if (!raw) return null;

  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(raw)) {
    const withTz = raw.endsWith('+00') ? raw : (raw.includes('+') ? raw : raw + '+00:00');
    return Math.floor(new Date(withTz.replace(' ', 'T')).getTime() / 1000);
  }

  if (/^\d{4}\.\d{2}\.\d{2}/.test(raw)) {
    const [datePart, timePart = '00:00'] = raw.split(' ');
    const [y, m, d] = datePart.split('.');
    const [hh, mm] = timePart.split(':');
    return Math.floor(new Date(`${y}-${m}-${d}T${hh}:${mm}:00+00:00`).getTime() / 1000);
  }

  if (raw.includes('T')) {
    return Math.floor(new Date(raw).getTime() / 1000);
  }

  if (/^\d{2}\/\d{2}\/\d{4}/.test(raw)) {
    const [datePart, timePart = '00:00'] = raw.split(' ');
    const [mm, dd, yyyy] = datePart.split('/');
    return Math.floor(new Date(`${yyyy}-${mm}-${dd}T${timePart}:00+00:00`).getTime() / 1000);
  }

  const fallback = new Date(raw).getTime();
  if (!isNaN(fallback)) return Math.floor(fallback / 1000);

  return null;
}
