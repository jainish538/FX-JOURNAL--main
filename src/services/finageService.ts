/**
 * Finage API Service
 * Documentation: https://finage.co.uk/docs/api
 */

const API_KEY = import.meta.env.VITE_FINAGE_API_KEY || '8cWCUH7EVAXYOQ11FIHZDF468GQK1AEC';
const BASE_URL = 'https://api.finage.co.uk';

export interface FinageCandle {
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
  t: number;
}

export interface FinageResponse {
  symbol: string;
  total: number;
  results: FinageCandle[];
}

export class FinageService {
  /**
   * Map app timeframe to Finage timeframe
   */
  static mapTimeframe(tf: string): string {
    const map: Record<string, string> = {
      'M1': '1m',
      'M5': '5m',
      'M15': '15m',
      'M30': '30m',
      'H1': '1h',
      'H4': '4h',
      'D1': '1d',
      'D': '1d'
    };
    return map[tf.toUpperCase()] || '1h';
  }

  /**
   * Fetch historical candles
   * @param marketType forex, crypto, stock, index
   * @param symbol Symbol (e.g. EURUSD)
   * @param timeframe Timeframe (e.g. M15)
   * @param from Start timestamp (ms)
   * @param to End timestamp (ms)
   */
  static async fetchHistory(
    marketType: string,
    symbol: string,
    timeframe: string,
    from: number,
    to: number
  ): Promise<FinageCandle[]> {
    const finageTf = this.mapTimeframe(timeframe);
    let type = marketType.toLowerCase();
    
    // Finage uses specific types
    if (type === 'indices') type = 'index';
    if (type === 'stocks') type = 'stock';
    if (type === 'commodities') type = 'forex'; // Most commodities are under forex/cfd in Finage or stock

    const url = `${BASE_URL}/history/${type}/candle/${symbol}/${finageTf}/${from}/${to}?apikey=${API_KEY}`;
    
    console.log(`Fetching from Finage: ${url.replace(API_KEY, 'REDACTED')}`);
    
    const response = await fetch(url);
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Finage API Error: ${response.statusText}`);
    }

    const data: FinageResponse = await response.json();
    return data.results || [];
  }
}
