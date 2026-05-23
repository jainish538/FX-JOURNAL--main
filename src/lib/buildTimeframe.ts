import { Candle } from './candleLoader';

const TF_SECONDS: Record<string, number> = {
  M1:  60,
  M5:  300,
  M15: 900,
  M30: 1800,
  H1:  3600,
  H4:  14400,
  D1:  86400,
};

export function buildTimeframe(m1Candles: Candle[], tf: string, utcOffset = 0): Candle[] {
  if (tf === 'M1') return m1Candles;

  const tfSec = TF_SECONDS[tf];
  if (!tfSec) return m1Candles;

  const result: Candle[] = [];
  let bucketTime = -1;
  let bOpen = 0;
  let bHigh = 0;
  let bLow = Infinity;
  let bClose = 0;
  let bVolume = 0;

  for (let i = 0; i < m1Candles.length; i++) {
    const candle = m1Candles[i];
    const ts = typeof candle.time === 'number'
      ? candle.time
      : Math.floor(new Date(candle.time).getTime() / 1000);
    const offsetSeconds = Math.round(utcOffset * 3600);
    const bucket = Math.floor((ts + offsetSeconds) / tfSec) * tfSec - offsetSeconds;

    if (bucket !== bucketTime) {
      if (bucketTime >= 0) {
        result.push({
          time:   bucketTime,
          open:   bOpen,
          high:   bHigh,
          low:    bLow,
          close:  bClose,
          volume: bVolume,
        });
      }
      bucketTime = bucket;
      bOpen = candle.open;
      bHigh = candle.high;
      bLow = candle.low;
      bClose = candle.close;
      bVolume = candle.volume || 0;
    } else {
      bHigh = Math.max(bHigh, candle.high);
      bLow = Math.min(bLow, candle.low);
      bClose = candle.close;
      bVolume += candle.volume || 0;
    }
  }

  if (bucketTime >= 0) {
    result.push({
      time:   bucketTime,
      open:   bOpen,
      high:   bHigh,
      low:    bLow,
      close:  bClose,
      volume: bVolume,
    });
  }

  return result;
}
