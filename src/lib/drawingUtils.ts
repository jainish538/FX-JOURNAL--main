/** Normalize & remap chart drawings across timeframe changes */

export interface DrawingPoint {
  time: string | number;
  price: number;
}

export interface DrawingLike {
  id: string;
  type: string;
  points: DrawingPoint[];
  style?: {
    color?: string;
    lineWidth?: number;
    lineStyle?: string;
    widthBars?: number;
    [key: string]: unknown;
  };
  text?: string;
}

export function pointToUnix(time: string | number): number {
  if (typeof time === 'number' && Number.isFinite(time)) {
    return time > 1e12 ? Math.floor(time / 1000) : Math.floor(time);
  }
  const d = new Date(time);
  return Number.isNaN(d.getTime()) ? 0 : Math.floor(d.getTime() / 1000);
}

export function findNearestCandleIndex(candles: { time: string | number }[], unix: number): number {
  if (!candles.length) return 0;
  let best = 0;
  let bestDiff = Infinity;
  candles.forEach((c, i) => {
    const diff = Math.abs(pointToUnix(c.time) - unix);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = i;
    }
  });
  return best;
}

/** Snap point time to nearest candle on current timeframe (keeps absolute moment) */
export function snapPointToCandles(
  point: DrawingPoint,
  candles: { time: string | number }[]
): DrawingPoint {
  if (!candles.length) return point;
  const unix = pointToUnix(point.time);
  const idx = findNearestCandleIndex(candles, unix);
  return { time: candles[idx].time, price: point.price };
}

export function normalizeDrawing(drawing: DrawingLike, candles: { time: string | number }[]): DrawingLike {
  const widthBars = drawing.style?.widthBars ?? 8;
  const points = (drawing.points || []).map((p) => snapPointToCandles(p, candles));
  return {
    ...drawing,
    points,
    style: { ...drawing.style, widthBars },
  };
}

export function remapDrawingsForCandles(
  drawings: DrawingLike[],
  candles: { time: string | number }[]
): DrawingLike[] {
  return drawings.map((d) => normalizeDrawing(d, candles));
}

export function getDrawingWidthPx(
  drawing: DrawingLike,
  barSpacing: number,
  fallback = 80
): number {
  const bars = drawing.style?.widthBars ?? 8;
  return Math.max(40, Math.min(280, bars * (barSpacing || 6)));
}

export function barsFromWidthPx(widthPx: number, barSpacing: number): number {
  return Math.max(2, Math.min(40, Math.round(widthPx / Math.max(barSpacing, 4))));
}
