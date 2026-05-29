import { Candle } from './candleLoader';
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';

const TF_SECONDS: Record<string, number> = {
  M1:  60,
  M5:  300,
  M15: 900,
  M30: 1800,
  H1:  3600,
  H4:  14400,
  D1:  86400,
};

function timeToUnix(time: string | number): number {
  if (typeof time === 'number') return time > 1e12 ? Math.floor(time / 1000) : Math.floor(time);
  return Math.floor(new Date(time).getTime() / 1000);
}

function bucketUnixForTimezone(unix: number, tfSec: number, timezone: string): number {
  const date = new Date(unix * 1000);
  const localDate = formatInTimeZone(date, timezone, 'yyyy-MM-dd');

  if (tfSec >= TF_SECONDS.D1) {
    return Math.floor(fromZonedTime(`${localDate} 00:00:00`, timezone).getTime() / 1000);
  }

  const hour = Number(formatInTimeZone(date, timezone, 'H'));
  const minute = Number(formatInTimeZone(date, timezone, 'm'));
  const totalMinutes = hour * 60 + minute;
  const tfMinutes = tfSec / 60;
  const bucketMinutes = Math.floor(totalMinutes / tfMinutes) * tfMinutes;
  const bucketHour = Math.floor(bucketMinutes / 60);
  const bucketMinute = bucketMinutes % 60;
  const localBucket = `${localDate} ${String(bucketHour).padStart(2, '0')}:${String(bucketMinute).padStart(2, '0')}:00`;
  return Math.floor(fromZonedTime(localBucket, timezone).getTime() / 1000);
}

function bucketUnixForOffset(unix: number, tfSec: number, utcOffset: number): number {
  const offsetSeconds = Math.round(utcOffset * 3600);
  return Math.floor((unix + offsetSeconds) / tfSec) * tfSec - offsetSeconds;
}

export function buildTimeframe(m1Candles: Candle[], tf: string, chartTimezone: string | number = 'UTC'): Candle[] {
  if (tf === 'M1') return m1Candles.map(c => ({ ...c, time: timeToUnix(c.time as any) }));

  const tfSec = TF_SECONDS[tf];
  if (!tfSec) return m1Candles;

  const result: Candle[] = [];
  let bucketTime = -1;
  let bOpen = 0;
  let bHigh = 0;
  let bLow = Infinity;
  let bClose = 0;
  let bVolume = 0;

  // Pre-calculate numeric offset if string timezone is provided, to avoid expensive formatting in the loop
  let numericOffset: number | null = typeof chartTimezone === 'number' ? chartTimezone : null;
  if (numericOffset === null && m1Candles.length > 0) {
    try {
      const firstTs = timeToUnix(m1Candles[0].time as any);
      const date = new Date(firstTs * 1000);
      const tzStr = (chartTimezone as string) || 'UTC';
      // Get offset once for the first candle and assume it stays same (ignoring DST transitions within a single build)
      // This is a trade-off for massive performance gains.
      const formatted = formatInTimeZone(date, tzStr, 'XXX');
      if (formatted === 'Z') {
        numericOffset = 0;
      } else {
        const match = formatted.match(/^([+-])(\d{2}):?(\d{2})?$/);
        if (match) {
          const sign = match[1] === '-' ? -1 : 1;
          numericOffset = sign * (Number(match[2]) + (match[3] ? Number(match[3]) / 60 : 0));
        }
      }
    } catch (e) {
      numericOffset = 0;
    }
  }

  for (let i = 0; i < m1Candles.length; i++) {
    const candle = m1Candles[i];
    const ts = timeToUnix(candle.time as any);
    
    // Use the 100x faster numeric offset calculation
    const bucket = numericOffset !== null
      ? bucketUnixForOffset(ts, tfSec, numericOffset)
      : bucketUnixForTimezone(ts, tfSec, (chartTimezone as string) || 'UTC');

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
