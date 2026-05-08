import { Candle } from '../types';

export function calculateSMA(data: number[], period: number): (number | null)[] {
  const sma: (number | null)[] = [];
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      sma.push(null);
    } else {
      const slice = data.slice(i - period + 1, i + 1);
      const sum = slice.reduce((a, b) => a + b, 0);
      sma.push(sum / period);
    }
  }
  return sma;
}

export function calculateEMA(data: number[], period: number): (number | null)[] {
  const ema: (number | null)[] = [];
  const k = 2 / (period + 1);
  let prevEma: number | null = null;
  
  for (let i = 0; i < data.length; i++) {
    if (i === 0) {
      prevEma = data[i];
      ema.push(prevEma);
    } else {
      prevEma = data[i] * k + (prevEma as number) * (1 - k);
      ema.push(prevEma);
    }
  }
  return ema;
}

export function calculateRSI(data: number[], period: number = 14): (number | null)[] {
  const rsi: (number | null)[] = [];
  let gains: number[] = [];
  let losses: number[] = [];

  for (let i = 1; i < data.length; i++) {
    const diff = data[i] - data[i - 1];
    gains.push(diff > 0 ? diff : 0);
    losses.push(diff < 0 ? Math.abs(diff) : 0);

    if (i < period) {
      rsi.push(null);
    } else if (i === period) {
      let avgGain = gains.reduce((a, b) => a + b, 0) / period;
      let avgLoss = losses.reduce((a, b) => a + b, 0) / period;
      const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
      rsi.push(100 - 100 / (1 + rs));
    } else {
      // Wilder's Smoothing
      const prevRsi = rsi[rsi.length - 1] as number;
      // This is a simplified RSI, there are multi-step smoothing methods
      let avgGain = (gains.slice(-period).reduce((a,b)=>a+b,0)) / period;
      let avgLoss = (losses.slice(-period).reduce((a,b)=>a+b,0)) / period;
      const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
      rsi.push(100 - 100 / (1 + rs));
    }
  }

  // Prepend null for first candle
  return [null, ...rsi];
}
