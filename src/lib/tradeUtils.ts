export function getContractSize(symbol: string): number {
  const norm = symbol.toUpperCase().replace(/[^A-Z]/g, '');
  
  const CONTRACTS: Record<string, number> = {
    'XAUUSD': 100,    // 1 lot Gold = 100 troy oz
    'GOLD': 100,
    'XAGUSD': 5000,   // 1 lot Silver = 5000 oz
    'SILVER': 5000,
    'BTCUSD': 1,
    'ETHUSD': 1,
    'EURUSD': 100000, // 1 lot = 100k units
    'GBPUSD': 100000,
    'USDJPY': 100000,
  };

  if (norm.includes('XAU')) return 100;
  if (norm.includes('XAG')) return 5000;
  if (norm.includes('BTC') || norm.includes('ETH')) return 1;
  if (CONTRACTS[symbol.toUpperCase()]) return CONTRACTS[symbol.toUpperCase()];
  
  return 100000; // Default Standard Lot
}

/**
 * Calculates profit for a trade based on symbol contract sizes
 */
export function calcProfit(
  side: 'buy' | 'sell',
  entryPrice: number,
  exitPrice: number,
  quantity: number,
  symbol: string
): number {
  const diff = side === 'buy'
    ? exitPrice - entryPrice
    : entryPrice - exitPrice;

  return diff * quantity * getContractSize(symbol);
}
