import { IChartApi, ISeriesApi } from 'lightweight-charts';

interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export function addPreviousDailyLevels(
  chart: IChartApi,
  candles: Candle[],
  series: ISeriesApi<any>
) {
  if (!candles || candles.length === 0) {
    return { remove: () => {} };
  }

  // Group candles by day
  const days: Record<string, Candle[]> = {};
  candles.forEach((c) => {
    const d = new Date(c.time * 1000).toISOString().slice(0, 10);
    if (!days[d]) days[d] = [];
    days[d].push(c);
  });

  const keys = Object.keys(days).sort();
  if (keys.length < 2) {
    return { remove: () => {} };
  }

  const prevKey = keys[keys.length - 2];
  const prev = days[prevKey];

  const prevHigh = Math.max(...prev.map((c) => c.high));
  const prevLow = Math.min(...prev.map((c) => c.low));

  const highLine = series.createPriceLine({
    price: prevHigh,
    color: 'rgba(156,163,175,0.6)',
    lineWidth: 1,
    lineStyle: 2, // dashed
    axisLabelVisible: true,
    title: 'Previous Daily High',
  });

  const lowLine = series.createPriceLine({
    price: prevLow,
    color: 'rgba(156,163,175,0.6)',
    lineWidth: 1,
    lineStyle: 2, // dashed
    axisLabelVisible: true,
    title: 'Previous Daily Low',
  });

  return {
    remove: () => {
      try {
        series.removePriceLine(highLine);
        series.removePriceLine(lowLine);
      } catch (err) {
        // Already removed or series destroyed
      }
    },
  };
}
