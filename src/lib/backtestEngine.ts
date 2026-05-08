/**
 * Simplified Backtest Engine for Moving Average Crossover strategy
 */

export interface Candle {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface BacktestResult {
  stats: {
    totalNetProfit: number;
    returnPct: number;
    winRate: number;
    tradeCount: number;
    profitFactor: number;
    maxDrawdown: number;
    endingBalance: number;
  };
  trades: BacktestTrade[];
  equityCurve: { time: string; balance: number }[];
}

export interface BacktestTrade {
  symbol: string;
  side: 'buy' | 'sell';
  entryTime: string;
  exitTime: string;
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  profit: number;
  returnPct: number;
}

export interface BacktestParams {
  startingBalance: number;
  riskPerTradePct: number;
  fastPeriod: number;
  slowPeriod: number;
  spread: number;
}

export function runBacktest(candles: Candle[], params: BacktestParams): BacktestResult {
  if (candles.length < params.slowPeriod + 1) {
    throw new Error('Insufficient candle data for selected indicators');
  }

  let balance = params.startingBalance;
  const trades: BacktestTrade[] = [];
  const equityCurve: { time: string; balance: number }[] = [];
  
  // Calculate MAs
  const fastMA = calculateSMA(candles, params.fastPeriod);
  const slowMA = calculateSMA(candles, params.slowPeriod);

  let currentPosition: {
    side: 'buy' | 'sell';
    entryPrice: number;
    entryTime: string;
    quantity: number;
  } | null = null;

  // We start from the index where both MAs are available
  const startIndex = params.slowPeriod;

  for (let i = startIndex; i < candles.length; i++) {
    const candle = candles[i];
    const prevFast = fastMA[i - 1];
    const prevSlow = slowMA[i - 1];
    const currFast = fastMA[i];
    const currSlow = slowMA[i];

    // Signal logic: Fast crosses above Slow
    const longSignal = prevFast <= prevSlow && currFast > currSlow;
    // Signal logic: Fast crosses below Slow
    const shortSignal = prevFast >= prevSlow && currFast < currSlow;

    if (currentPosition) {
      // Close condition: Opposite signal or end of data
      const shouldClose = (currentPosition.side === 'buy' && shortSignal) || 
                          (currentPosition.side === 'sell' && longSignal) ||
                          (i === candles.length - 1);

      if (shouldClose) {
        const exitPrice = candle.close;
        const priceDiff = currentPosition.side === 'buy' 
          ? (exitPrice - currentPosition.entryPrice - params.spread)
          : (currentPosition.entryPrice - exitPrice - params.spread);
        
        const profit = priceDiff * currentPosition.quantity;
        balance += profit;
        
        trades.push({
          symbol: 'BACKTEST',
          side: currentPosition.side,
          entryTime: currentPosition.entryTime,
          exitTime: candle.time,
          entryPrice: currentPosition.entryPrice,
          exitPrice: exitPrice,
          quantity: currentPosition.quantity,
          profit: profit,
          returnPct: (profit / (balance - profit)) * 100
        });

        currentPosition = null;
      }
    }

    // Open logic
    if (!currentPosition) {
      if (longSignal) {
        const riskAmount = balance * (params.riskPerTradePct / 100);
        // Simplified quantity calculation: Assume 1 unit = $100 move for demonstration
        const quantity = riskAmount / 10; 
        
        currentPosition = {
          side: 'buy',
          entryPrice: candle.close,
          entryTime: candle.time,
          quantity
        };
      } else if (shortSignal) {
        const riskAmount = balance * (params.riskPerTradePct / 100);
        const quantity = riskAmount / 10;

        currentPosition = {
          side: 'sell',
          entryPrice: candle.close,
          entryTime: candle.time,
          quantity
        };
      }
    }

    equityCurve.push({ time: candle.time, balance });
  }

  // Calculate final stats
  const totalNetProfit = balance - params.startingBalance;
  const winners = trades.filter(t => t.profit > 0);
  const losers = trades.filter(t => t.profit <= 0);
  const winRate = trades.length > 0 ? (winners.length / trades.length) * 100 : 0;
  
  const grossProfit = winners.reduce((sum, t) => sum + t.profit, 0);
  const grossLoss = Math.abs(losers.reduce((sum, t) => sum + t.profit, 0));
  const profitFactor = grossLoss === 0 ? grossProfit : grossProfit / grossLoss;

  // Simple Max Drawdown calculation
  let peak = params.startingBalance;
  let maxDD = 0;
  for (const eq of equityCurve) {
    if (eq.balance > peak) peak = eq.balance;
    const dd = (peak - eq.balance) / peak * 100;
    if (dd > maxDD) maxDD = dd;
  }

  return {
    stats: {
      totalNetProfit,
      returnPct: (totalNetProfit / params.startingBalance) * 100,
      winRate,
      tradeCount: trades.length,
      profitFactor,
      maxDrawdown: maxDD,
      endingBalance: balance
    },
    trades,
    equityCurve
  };
}

function calculateSMA(candles: Candle[], period: number): number[] {
  const sma: number[] = new Array(candles.length).fill(0);
  let sum = 0;
  for (let i = 0; i < candles.length; i++) {
    sum += candles[i].close;
    if (i >= period) {
      sum -= candles[i - period].close;
      sma[i] = sum / period;
    } else if (i === period - 1) {
      sma[i] = sum / period;
    }
  }
  return sma;
}
