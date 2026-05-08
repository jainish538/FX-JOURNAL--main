/**
 * Market Service for providing historical and real-time market data
 */

export interface Candle {
  time: string | number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export class MarketService {
  /**
   * Generates realistic mock historical data for backtesting
   * @param symbol Trading pair
   * @param count Number of candles
   * @returns Array of candles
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
