import { FinageService, FinageCandle } from './finageService';

export interface Candle {
  time: string | number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export class MarketService {
  /**
   * Fetches real historical data from Finage
   */
  static async fetchFinageHistory(
    marketType: string,
    symbol: string,
    timeframe: string,
    from: number,
    to: number
  ): Promise<Candle[]> {
    const results = await FinageService.fetchHistory(marketType, symbol, timeframe, from, to);
    return results.map(c => ({
      time: c.t,
      open: c.o,
      high: c.h,
      low: c.l,
      close: c.c,
      volume: c.v
    }));
  }

  /**
   * Generates realistic mock historical data for backtesting
   */
  static generateMockHistory(symbol: string, count: number = 500): Candle[] {
    const candles: Candle[] = [];
    let currentPrice = symbol.includes('JPY') ? 148.50 : 1.0850;
    const volatility = currentPrice * 0.001; // 0.1% volatility per candle
    
    // Start date: 30 days ago
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 30);

    for (let i = 0; i < count; i++) {
      const time = new Date(startDate.getTime() + i * 15 * 60 * 1000); // 15m intervals
      
      const open = currentPrice;
      const change = (Math.random() - 0.5) * volatility;
      const close = open + change;
      const high = Math.max(open, close) + Math.random() * (volatility * 0.3);
      const low = Math.min(open, close) - Math.random() * (volatility * 0.3);
      
      candles.push({
        time: time.getTime() / 1000,
        open,
        high,
        low,
        close
      });
      
      currentPrice = close;
    }
    
    return candles;
  }
}
