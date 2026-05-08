import { Trade } from './types';
import { subDays, formatISO } from 'date-fns';

export const mockTrades: Trade[] = [
  {
    id: '1',
    symbol: 'XAUUSD',
    type: 'Long',
    entryPrice: 4817.91,
    exitPrice: 4817.97,
    quantity: 0.11,
    entryDate: formatISO(subDays(new Date(), 4)),
    exitDate: formatISO(subDays(new Date(), 4)),
    pnl: 0.66,
    status: 'Closed',
    notes: 'Strong support at 4815 level. Rejection candle on 1H.',
  },
  {
    id: '2',
    symbol: 'XAUUSD',
    type: 'Long',
    entryPrice: 4784.61,
    exitPrice: 4790.31,
    quantity: 0.1,
    entryDate: formatISO(subDays(new Date(), 5)),
    exitDate: formatISO(subDays(new Date(), 5)),
    pnl: 57.00,
    status: 'Closed',
  },
  {
    id: '3',
    symbol: 'XAUUSD',
    type: 'Short',
    entryPrice: 4819.95,
    exitPrice: 4825.20,
    quantity: 0.1,
    entryDate: formatISO(subDays(new Date(), 10)),
    exitDate: formatISO(subDays(new Date(), 10)),
    pnl: -32.48,
    status: 'Closed',
  },
  {
    id: '4',
    symbol: 'XAUUSD',
    type: 'Long',
    entryPrice: 4458.72,
    exitPrice: 4467.20,
    quantity: 0.1,
    entryDate: formatISO(subDays(new Date(), 15)),
    exitDate: formatISO(subDays(new Date(), 15)),
    pnl: 90.36,
    status: 'Closed',
  },
    {
    id: '5',
    symbol: 'GBPUSD',
    type: 'Long',
    entryPrice: 1.2540,
    exitPrice: 1.2580,
    quantity: 1.0,
    entryDate: formatISO(new Date()),
    status: 'Open',
  }
];

export const mockEconomicEvents = [];
